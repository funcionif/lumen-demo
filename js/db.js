// ============================================================
// JS/DB.JS — MOTOR DE PERSISTENCIA INDEXEDDB DE LUMEN
// Espejo transparente + Escudo >5MB + Compatible con bóveda AES
// ============================================================

(() => {
    'use strict';

    const DB_NAME = 'LumenStorageDB';
    const DB_VERSION = 1;
    const STORE_KV = 'kv';
    const STORE_ATTACHMENTS = 'attachments';
    const STORE_META = 'meta';

    const IDB_ONLY_SENTINEL = '__LUMEN_IDB_ONLY__';
    const MIRROR_DEBOUNCE_MS = 120;
    const VAULT_SYNC_DELAY_MS = 250;
    const MAX_LS_MIRROR_BYTES = 4 * 1024 * 1024; // 4 MB margen de seguridad en localStorage

    const SENSITIVE_KEYS = new Set([
        'myFinances',
        'myFinancesSalary',
        'myFinancesTaxParams',
        'myFinancesTaxParamsByYear',
        'lumen_cdts_v1',
        'lumenPayrollQuincenaAlert',
        'lumen_tx_last_acc_by_type_v1'
    ]);

    const IGNORED_KEYS = new Set([
        'IsThisFirstTime_Log_From_LiveServer'
    ]);

    const rawStorage = globalThis.localStorage;
    const prevGetItem = Storage.prototype.getItem;
    const prevSetItem = Storage.prototype.setItem;
    const prevRemoveItem = Storage.prototype.removeItem;
    const prevClear = Storage.prototype.clear;

    const overflowCache = new Map();
    const pendingWrites = new Map(); // key -> string | null (null = borrar)
    const preBootRawSnapshot = new Map();
    const deferredBootWrites = new Map();
    const bootExplicitRemovals = new Set();
    let bootHydrationComplete = false;
    let flushTimer = null;
    let vaultMirrorTimer = null;
    let dbPromise = null;
    let isPersisted = false;

    try {
        for (let i = 0; i < rawStorage.length; i++) {
            const k = rawStorage.key(i);
            if (k) preBootRawSnapshot.set(k, prevGetItem.call(rawStorage, k));
        }
    } catch (_) {}

    const byteSize = (str) => {
        try {
            return new Blob([String(str ?? '')]).size;
        } catch {
            return String(str ?? '').length * 2;
        }
    };

    const isQuotaError = (err) => {
        if (!err) return false;
        return err.name === 'QuotaExceededError' ||
            err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
            err.code === 22 ||
            err.code === 1014;
    };

    const isDemoRamOnlyMode = () => Boolean(globalThis.LUMEN_IS_WEB_DEMO === true || globalThis.LUMEN_IS_PC_CLIENT === true);

    const isEncryptedVaultMode = () => {
        try {
            if (overflowCache.has('lumen_vault_v1')) return true;
            const vaultBlob = prevGetItem.call(rawStorage, 'lumen_vault_v1');
            if (vaultBlob) return true;
            const authRaw = overflowCache.get('myFinancesAuth') || prevGetItem.call(rawStorage, 'myFinancesAuth');
            if (authRaw && authRaw !== IDB_ONLY_SENTINEL) {
                const parsed = JSON.parse(authRaw);
                if (parsed && parsed.pinEnabled && Number(parsed.vaultVersion || 0) >= 2) return true;
            }
        } catch (_) {}
        return false;
    };

    const shouldSkipPlaintextIDB = (key, forcedEncryptedMode = null) => {
        if (!key || IGNORED_KEYS.has(key)) return true;
        const encActive = typeof forcedEncryptedMode === 'boolean' ? forcedEncryptedMode : isEncryptedVaultMode();
        if (SENSITIVE_KEYS.has(key) && encActive) return true;
        return false;
    };

    // --- APERTURA DE INDEXEDDB ---
    const openDB = () => {
        if (isDemoRamOnlyMode()) {
            return Promise.resolve(null);
        }
        if (dbPromise) return dbPromise;
        if (typeof indexedDB === 'undefined') {
            return Promise.resolve(null);
        }
        dbPromise = new Promise((resolve) => {
            try {
                const req = indexedDB.open(DB_NAME, DB_VERSION);
                req.onupgradeneeded = (ev) => {
                    const db = ev.target.result;
                    if (!db.objectStoreNames.contains(STORE_KV)) {
                        db.createObjectStore(STORE_KV, { keyPath: 'key' });
                    }
                    if (!db.objectStoreNames.contains(STORE_ATTACHMENTS)) {
                        const att = db.createObjectStore(STORE_ATTACHMENTS, { keyPath: 'id' });
                        att.createIndex('txId', 'txId', { unique: false });
                    }
                    if (!db.objectStoreNames.contains(STORE_META)) {
                        db.createObjectStore(STORE_META, { keyPath: 'key' });
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => {
                    console.warn('[LumenDB] No se pudo abrir IndexedDB:', req.error);
                    resolve(null);
                };
            } catch (err) {
                console.warn('[LumenDB] IndexedDB no disponible:', err);
                resolve(null);
            }
        });
        return dbPromise;
    };

    const withStore = async (storeName, mode, runner) => {
        const db = await openDB();
        if (!db) return null;
        return new Promise((resolve, reject) => {
            try {
                const tx = db.transaction(storeName, mode);
                const store = tx.objectStore(storeName);
                let result;
                const req = runner(store, tx);
                if (req && typeof req === 'object' && 'onsuccess' in req) {
                    req.onsuccess = () => { result = req.result; };
                } else {
                    result = req;
                }
                tx.oncomplete = () => resolve(result);
                tx.onerror = () => reject(tx.error || new Error('Error en transacción IndexedDB'));
                tx.onabort = () => reject(tx.error || new Error('Transacción IndexedDB abortada'));
            } catch (err) {
                reject(err);
            }
        });
    };

    // --- OPERACIONES KV ---
    const getKV = async (key) => {
        const rec = await withStore(STORE_KV, 'readonly', (s) => s.get(String(key)));
        return rec ? rec.value : null;
    };

    const getAllKV = async () => {
        const rows = await withStore(STORE_KV, 'readonly', (s) => s.getAll());
        return Array.isArray(rows) ? rows : [];
    };

    const putKV = async (key, value) => {
        const strVal = String(value);
        await withStore(STORE_KV, 'readwrite', (s) => s.put({
            key: String(key),
            value: strVal,
            sizeBytes: byteSize(strVal),
            updatedAt: Date.now()
        }));
    };

    const deleteKV = async (key) => {
        await withStore(STORE_KV, 'readwrite', (s) => s.delete(String(key)));
    };

    const putMeta = async (key, data) => {
        await withStore(STORE_META, 'readwrite', (s) => s.put({
            key: String(key),
            ...data,
            updatedAt: Date.now()
        }));
    };

    // --- COLA DE ESCRITURA CON DEBOUNCE Y FLUSH ---
    const flushPendingWrites = async () => {
        if (flushTimer) {
            clearTimeout(flushTimer);
            flushTimer = null;
        }
        if (pendingWrites.size === 0) return;

        const batch = Array.from(pendingWrites.entries());
        pendingWrites.clear();

        try {
            await withStore(STORE_KV, 'readwrite', (store) => {
                for (const [k, v] of batch) {
                    if (v === null) {
                        store.delete(k);
                    } else {
                        store.put({
                            key: k,
                            value: v,
                            sizeBytes: byteSize(v),
                            updatedAt: Date.now()
                        });
                    }
                }
            });
        } catch (err) {
            console.warn('[LumenDB] Error guardando lote en IndexedDB:', err);
        }
    };

    const queueWrite = (key, value) => {
        pendingWrites.set(String(key), value === null ? null : String(value));
        if (flushTimer) clearTimeout(flushTimer);
        flushTimer = setTimeout(() => { flushPendingWrites(); }, MIRROR_DEBOUNCE_MS);
    };

    const flushVaultMirrorNow = () => {
        if (vaultMirrorTimer) {
            clearTimeout(vaultMirrorTimer);
            vaultMirrorTimer = null;
        }
        if (isDemoRamOnlyMode() || !isEncryptedVaultMode()) return;
        try {
            const cipher = overflowCache.get('lumen_vault_v1') || prevGetItem.call(rawStorage, 'lumen_vault_v1');
            if (cipher && cipher !== IDB_ONLY_SENTINEL) {
                overflowCache.set('lumen_vault_v1', cipher);
                pendingWrites.set('lumen_vault_v1', String(cipher));
            }
        } catch (_) {}
    };

    const scheduleVaultCipherMirror = () => {
        if (vaultMirrorTimer) clearTimeout(vaultMirrorTimer);
        vaultMirrorTimer = setTimeout(() => {
            vaultMirrorTimer = null;
            try {
                const cipher = overflowCache.get('lumen_vault_v1') || prevGetItem.call(rawStorage, 'lumen_vault_v1');
                if (cipher && cipher !== IDB_ONLY_SENTINEL) {
                    overflowCache.set('lumen_vault_v1', cipher);
                    queueWrite('lumen_vault_v1', cipher);
                }
            } catch (_) {}
        }, VAULT_SYNC_DELAY_MS);
    };

    // --- INTERCEPTOR TRANSPARENTE SOBRE Storage.prototype ---
    // Se instala DESPUÉS de security.js para respetar el cifrado AES-GCM
    Storage.prototype.getItem = function (key) {
        if (this === rawStorage) {
            const k = String(key);
            if (overflowCache.has(k) && !shouldSkipPlaintextIDB(k)) {
                return overflowCache.get(k);
            }
            const val = prevGetItem.call(this, k);
            if (val === IDB_ONLY_SENTINEL) {
                return overflowCache.has(k) ? overflowCache.get(k) : null;
            }
            return val;
        }
        return prevGetItem.call(this, key);
    };

    Storage.prototype.setItem = function (key, value) {
        if (this !== rawStorage) {
            return prevSetItem.call(this, key, value);
        }
        const k = String(key);
        const strVal = String(value);

        // En modo bóveda cifrada, delega el cifrado a security.js y espeja solo el ciphertext
        if (SENSITIVE_KEYS.has(k) && isEncryptedVaultMode()) {
            const res = prevSetItem.call(this, k, strVal);
            scheduleVaultCipherMirror();
            return res;
        }

        // Escudo anti-carrera de arranque (AUD-01): no pisar claves ausentes o con centinela >4MB antes de leer IDB
        if (!bootHydrationComplete && !IGNORED_KEYS.has(k)) {
            const bootRaw = preBootRawSnapshot.has(k) ? preBootRawSnapshot.get(k) : null;
            if (bootRaw === null || bootRaw === IDB_ONLY_SENTINEL) {
                bootExplicitRemovals.delete(k);
                deferredBootWrites.set(k, strVal);
                if (bootRaw === null) {
                    overflowCache.set(k, strVal);
                }
                return;
            }
        }

        if (!IGNORED_KEYS.has(k)) {
            overflowCache.set(k, strVal);
            queueWrite(k, strVal);
        }

        try {
            if (byteSize(strVal) > MAX_LS_MIRROR_BYTES) {
                prevSetItem.call(this, k, IDB_ONLY_SENTINEL);
                flushPendingWrites();
                return;
            }
            prevSetItem.call(this, k, strVal);
        } catch (err) {
            if (isQuotaError(err)) {
                // Escudo >5MB: localStorage se llenó, pero IndexedDB conserva el dato íntegro
                try {
                    prevSetItem.call(this, k, IDB_ONLY_SENTINEL);
                } catch (_) {
                    try { prevRemoveItem.call(this, k); } catch (__) {}
                }
                flushPendingWrites();
                return;
            }
            throw err;
        }
    };

    Storage.prototype.removeItem = function (key) {
        if (this === rawStorage) {
            const k = String(key);
            overflowCache.delete(k);
            deferredBootWrites.delete(k);
            if (!bootHydrationComplete) bootExplicitRemovals.add(k);
            if (!IGNORED_KEYS.has(k)) queueWrite(k, null);
        }
        return prevRemoveItem.call(this, key);
    };

    Storage.prototype.clear = function () {
        if (this === rawStorage) {
            if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
            if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
            if (vaultMirrorTimer) { clearTimeout(vaultMirrorTimer); vaultMirrorTimer = null; }
            overflowCache.clear();
            pendingWrites.clear();
            deferredBootWrites.clear();
            preBootRawSnapshot.clear();
            bootExplicitRemovals.clear();
            withStore(STORE_KV, 'readwrite', (s) => s.clear()).catch(() => {});
        }
        return prevClear.call(this);
    };

    // --- ADJUNTOS BINARIOS (CIFRADO AES-256-GCM FAIL-CLOSED CON BÓVEDA ACTIVA) ---
    const MAX_ATTACHMENT_BYTES = 1800 * 1024;

    const assertAttachmentAccessAllowed = () => {
        if (isDemoRamOnlyMode()) {
            throw new Error('Adjuntos deshabilitados en modo demostración.');
        }
        if (globalThis.LumenSecurity?.isVaultLocked?.()) {
            throw new Error('Bóveda bloqueada: acceso a adjuntos denegado.');
        }
    };

    const putAttachment = async (id, blob, meta = {}) => {
        if (globalThis.LUMEN_IS_PC_CLIENT && globalThis.__lumenPcAttachmentBridge) {
            return globalThis.__lumenPcAttachmentBridge.putAttachment(id, blob, meta);
        }
        assertAttachmentAccessAllowed();
        if (!id || !blob) throw new Error('Se requiere id y blob para guardar adjunto.');
        if ((blob.size || 0) > MAX_ATTACHMENT_BYTES) {
            throw new Error('El comprobante supera el tamaño máximo optimizado (1,8 MB).');
        }

        const mimeType = blob.type || meta.mimeType || 'image/jpeg';
        const baseRec = {
            id: String(id),
            mimeType,
            name: String(meta.name || id).slice(0, 120),
            txId: meta.txId ? String(meta.txId) : null,
            sizeBytes: blob.size || 0,
            createdAt: Number(meta.createdAt) || Date.now()
        };

        if (isEncryptedVaultMode()) {
            if (typeof globalThis.LumenSecurity?.encryptAttachmentBytes !== 'function') {
                throw new Error('Cifrado de adjuntos no disponible: escritura abortada (Fail-Closed).');
            }
            const ab = await blob.arrayBuffer();
            const enc = await globalThis.LumenSecurity.encryptAttachmentBytes(new Uint8Array(ab));
            await withStore(STORE_ATTACHMENTS, 'readwrite', (s) => s.put({
                ...baseRec,
                _encrypted: true,
                iv: enc.iv,
                ct: enc.ct
            }));
            return true;
        }

        await withStore(STORE_ATTACHMENTS, 'readwrite', (s) => s.put({
            ...baseRec,
            _encrypted: false,
            blob
        }));
        return true;
    };

    const getAttachment = async (id) => {
        if (globalThis.LUMEN_IS_PC_CLIENT && globalThis.__lumenPcAttachmentBridge) {
            return globalThis.__lumenPcAttachmentBridge.getAttachment(id);
        }
        assertAttachmentAccessAllowed();
        const rec = await withStore(STORE_ATTACHMENTS, 'readonly', (s) => s.get(String(id)));
        if (!rec) return null;
        if (rec._encrypted) {
            if (typeof globalThis.LumenSecurity?.decryptAttachmentBytes !== 'function') {
                throw new Error('No se pudo descifrar el comprobante.');
            }
            const plainBytes = await globalThis.LumenSecurity.decryptAttachmentBytes(rec);
            if (!plainBytes) return null;
            const blob = new Blob([plainBytes], { type: rec.mimeType || 'image/jpeg' });
            return {
                id: rec.id,
                blob,
                mimeType: rec.mimeType || 'image/jpeg',
                name: rec.name || rec.id,
                txId: rec.txId || null,
                sizeBytes: rec.sizeBytes || plainBytes.byteLength,
                createdAt: rec.createdAt || 0,
                _encrypted: true
            };
        }
        return rec;
    };

    const deleteAttachment = async (id) => {
        if (globalThis.LUMEN_IS_PC_CLIENT && globalThis.__lumenPcAttachmentBridge) {
            return globalThis.__lumenPcAttachmentBridge.deleteAttachment(id);
        }
        assertAttachmentAccessAllowed();
        await withStore(STORE_ATTACHMENTS, 'readwrite', (s) => s.delete(String(id)));
        return true;
    };

    const deleteAttachmentsByTxId = async (txId) => {
        if (globalThis.LUMEN_IS_PC_CLIENT && globalThis.__lumenPcAttachmentBridge) {
            return globalThis.__lumenPcAttachmentBridge.deleteAttachmentsByTxId(txId);
        }
        if (!txId || isDemoRamOnlyMode() || globalThis.LumenSecurity?.isVaultLocked?.()) return 0;
        const target = String(txId);
        const rows = await withStore(STORE_ATTACHMENTS, 'readonly', (s) => s.getAll()).catch(() => []);
        const toDelete = (Array.isArray(rows) ? rows : []).filter((r) => r && String(r.txId) === target);
        if (toDelete.length === 0) return 0;
        await withStore(STORE_ATTACHMENTS, 'readwrite', (s) => {
            toDelete.forEach((r) => s.delete(String(r.id)));
        });
        return toDelete.length;
    };

    const listAttachments = async () => {
        if (globalThis.LUMEN_IS_PC_CLIENT && globalThis.__lumenPcAttachmentBridge) {
            return globalThis.__lumenPcAttachmentBridge.listAttachments();
        }
        assertAttachmentAccessAllowed();
        const rows = await withStore(STORE_ATTACHMENTS, 'readonly', (s) => s.getAll());
        return Array.isArray(rows)
            ? rows.map(({ id, name, mimeType, txId, sizeBytes, createdAt, _encrypted }) => ({
                id, name, mimeType, txId, sizeBytes, createdAt, _encrypted: Boolean(_encrypted)
            }))
            : [];
    };

    const migrateAttachmentsEncryption = async (mode = 'encrypt') => {
        if (isDemoRamOnlyMode()) return 0;
        const rows = await withStore(STORE_ATTACHMENTS, 'readonly', (s) => s.getAll()).catch(() => []);
        if (!Array.isArray(rows) || rows.length === 0) return 0;

        const updatedRows = [];
        if (mode === 'encrypt') {
            if (typeof globalThis.LumenSecurity?.encryptAttachmentBytes !== 'function') return 0;
            for (const r of rows) {
                if (!r || r._encrypted || !r.blob) continue;
                const ab = await r.blob.arrayBuffer();
                const enc = await globalThis.LumenSecurity.encryptAttachmentBytes(new Uint8Array(ab));
                updatedRows.push({
                    id: String(r.id),
                    mimeType: r.mimeType || r.blob.type || 'image/jpeg',
                    name: String(r.name || r.id).slice(0, 120),
                    txId: r.txId ? String(r.txId) : null,
                    sizeBytes: r.sizeBytes || ab.byteLength,
                    createdAt: Number(r.createdAt) || Date.now(),
                    _encrypted: true,
                    iv: enc.iv,
                    ct: enc.ct
                });
            }
        } else if (mode === 'decrypt') {
            if (typeof globalThis.LumenSecurity?.decryptAttachmentBytes !== 'function') {
                throw new Error('No se pudo descifrar los comprobantes almacenados.');
            }
            for (const r of rows) {
                if (!r || !r._encrypted) continue;
                const plainBytes = await globalThis.LumenSecurity.decryptAttachmentBytes(r);
                if (!plainBytes) continue;
                const mimeType = r.mimeType || 'image/jpeg';
                updatedRows.push({
                    id: String(r.id),
                    mimeType,
                    name: String(r.name || r.id).slice(0, 120),
                    txId: r.txId ? String(r.txId) : null,
                    sizeBytes: r.sizeBytes || plainBytes.byteLength,
                    createdAt: Number(r.createdAt) || Date.now(),
                    _encrypted: false,
                    blob: new Blob([plainBytes], { type: mimeType })
                });
            }
        }

        if (updatedRows.length === 0) return 0;
        await withStore(STORE_ATTACHMENTS, 'readwrite', (s) => {
            updatedRows.forEach((nr) => s.put(nr));
        });
        return updatedRows.length;
    };

    // --- LIMPIEZA TOTAL (RESET DE FÁBRICA) ---
    const clearAll = async () => {
        overflowCache.clear();
        pendingWrites.clear();
        deferredBootWrites.clear();
        preBootRawSnapshot.clear();
        bootExplicitRemovals.clear();
        if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
        if (vaultMirrorTimer) { clearTimeout(vaultMirrorTimer); vaultMirrorTimer = null; }
        await Promise.allSettled([
            withStore(STORE_KV, 'readwrite', (s) => s.clear()),
            withStore(STORE_ATTACHMENTS, 'readwrite', (s) => s.clear()),
            withStore(STORE_META, 'readwrite', (s) => s.clear())
        ]);
    };

    // --- REPORTE DE ALMACENAMIENTO ---
    const getStorageReport = async () => {
        let lsBytes = 0;
        let lsKeys = 0;
        try {
            lsKeys = rawStorage.length;
            for (let i = 0; i < rawStorage.length; i++) {
                const k = rawStorage.key(i);
                lsBytes += byteSize(prevGetItem.call(rawStorage, k) || '');
            }
        } catch (_) {}

        const idbRows = await getAllKV();
        const idbBytes = idbRows.reduce((s, r) => s + (Number(r.sizeBytes) || byteSize(r.value)), 0);

        let estimate = { quotaMB: null, usageMB: null };
        if (navigator.storage?.estimate) {
            try {
                const est = await navigator.storage.estimate();
                estimate = {
                    quotaMB: est.quota ? +(est.quota / (1024 * 1024)).toFixed(1) : null,
                    usageMB: est.usage ? +(est.usage / (1024 * 1024)).toFixed(2) : null
                };
            } catch (_) {}
        }

        return {
            dbName: DB_NAME,
            encryptedVaultMode: isEncryptedVaultMode(),
            persisted: isPersisted,
            localStorageKeys: lsKeys,
            localStorageKB: +(lsBytes / 1024).toFixed(2),
            idbRecords: idbRows.length,
            idbKB: +(idbBytes / 1024).toFixed(2),
            browserQuotaMB: estimate.quotaMB,
            browserUsageMB: estimate.usageMB
        };
    };

    const releaseDeferredBootWritesToStorage = () => {
        if (bootHydrationComplete) return;
        bootHydrationComplete = true;
        const remaining = Array.from(deferredBootWrites.entries());
        deferredBootWrites.clear();
        bootExplicitRemovals.clear();
        for (const [dk, dVal] of remaining) {
            try { rawStorage.setItem(dk, dVal); } catch (_) {}
        }
    };

    const applyRecoveredDataToRuntime = () => {
        if (typeof window.reloadFinanceDataFromStorage === 'function') {
            try { window.reloadFinanceDataFromStorage(); } catch (_) {}
        }
        if (typeof window.renderAccountSelects === 'function') {
            try { window.renderAccountSelects(false); } catch (_) {}
        }
        if (typeof window.renderCategoryOptions === 'function') {
            try { window.renderCategoryOptions(document.getElementById('type')?.value || 'expense'); } catch (_) {}
        }
        if (typeof window.renderCDTList === 'function') {
            try { window.renderCDTList(); } catch (_) {}
        }
        if (typeof window.syncUserUI === 'function') {
            try { window.syncUserUI(); } catch (_) {}
        }
    };

    // --- INICIALIZACIÓN, PERSISTENCIA Y MIGRACIÓN BIDIRECCIONAL ---
    const init = async () => {
        const db = await openDB();
        if (!db) {
            releaseDeferredBootWritesToStorage();
            return { ok: false, reason: 'indexeddb_unavailable' };
        }

        // Solicitar persistencia al navegador (evita purga automática en móviles)
        if (navigator.storage?.persisted) {
            try {
                isPersisted = await navigator.storage.persisted();
                if (!isPersisted && navigator.storage.persist) {
                    isPersisted = await navigator.storage.persist();
                }
            } catch (_) {}
        }

        const existingRows = await getAllKV();
        const idbMap = new Map(existingRows.map(r => [r.key, r.value]));
        const preBootHadVault = Boolean(preBootRawSnapshot.get('lumen_vault_v1'));
        const encryptedMode = isEncryptedVaultMode() || (
            !bootExplicitRemovals.has('lumen_vault_v1') && idbMap.has('lumen_vault_v1')
        );

        let restoredCount = 0;
        let migratedCount = 0;
        let needsAppReload = false;

        // Si el usuario activó bóveda cifrada, limpiar cualquier residuo en texto plano de IDB
        if (encryptedMode) {
            for (const sk of SENSITIVE_KEYS) {
                if (idbMap.has(sk)) {
                    await deleteKV(sk);
                    idbMap.delete(sk);
                }
            }
        }

        // 1. Recuperación: IDB -> memoria / localStorage (si Safari purgó localStorage o superó 4-5 MB)
        for (const [k, idbVal] of idbMap.entries()) {
            if (bootExplicitRemalsCheck(k) || shouldSkipPlaintextIDB(k, encryptedMode)) continue;
            const lsVal = preBootRawSnapshot.has(k)
                ? preBootRawSnapshot.get(k)
                : prevGetItem.call(rawStorage, k);
            if (lsVal === null || lsVal === IDB_ONLY_SENTINEL) {
                deferredBootWrites.delete(k);
                overflowCache.set(k, idbVal);
                restoredCount++;
                if (k === 'myFinances' || k === 'myFinancesSalary' || k === 'myFinancesTaxParams' || k === 'lumen_cdts_v1') {
                    needsAppReload = true;
                }
                try {
                    if (byteSize(idbVal) <= MAX_LS_MIRROR_BYTES) {
                        prevSetItem.call(rawStorage, k, idbVal);
                    } else {
                        prevSetItem.call(rawStorage, k, IDB_ONLY_SENTINEL);
                    }
                } catch (err) {
                    if (isQuotaError(err)) {
                        try { prevSetItem.call(rawStorage, k, IDB_ONLY_SENTINEL); } catch (_) {}
                    }
                }
            }
        }

        function bootExplicitRemalsCheck(keyName) {
            return bootExplicitRemovals.has(keyName);
        }

        // Liberar escrituras de arranque solo para claves que realmente no existían en IDB
        releaseDeferredBootWritesToStorage();

        // Si Safari purgó localStorage en un perfil con bóveda cifrada, recargar una vez para activar bloqueo PIN
        if (!preBootHadVault && encryptedMode && idbMap.has('lumen_vault_v1')) {
            try {
                if (sessionStorage.getItem('lumen_vault_idb_rehydrated') !== '1') {
                    sessionStorage.setItem('lumen_vault_idb_rehydrated', '1');
                    await flushPendingWrites();
                    window.location.reload();
                    return { ok: true, migratedCount, restoredCount, persisted: isPersisted, vaultRehydrated: true };
                }
            } catch (_) {}
        }

        // 2. Migración / sincronización: localStorage -> IDB
        const toSync = [];
        for (let i = 0; i < rawStorage.length; i++) {
            const k = rawStorage.key(i);
            if (!k || shouldSkipPlaintextIDB(k, encryptedMode)) continue;
            const lsVal = prevGetItem.call(rawStorage, k);
            if (lsVal === null || lsVal === IDB_ONLY_SENTINEL) continue;
            if (idbMap.get(k) !== lsVal) {
                toSync.push([k, lsVal]);
                migratedCount++;
            }
        }

        if (toSync.length > 0) {
            await withStore(STORE_KV, 'readwrite', (store) => {
                for (const [k, v] of toSync) {
                    store.put({
                        key: k,
                        value: v,
                        sizeBytes: byteSize(v),
                        updatedAt: Date.now()
                    });
                }
            });
        }

        await flushPendingWrites();

        await putMeta('migration', {
            version: DB_VERSION,
            migratedCount,
            restoredCount,
            encryptedMode,
            lastBootAt: Date.now()
        });

        if (needsAppReload) {
            applyRecoveredDataToRuntime();
            if (document.readyState !== 'complete') {
                window.addEventListener('load', applyRecoveredDataToRuntime, { once: true });
            }
        }

        return { ok: true, migratedCount, restoredCount, persisted: isPersisted };
    };

    // Asegurar guardado inmediato (incluyendo espejo de bóveda) antes de cerrar o cambiar de app
    const flushAllPending = async () => {
        flushVaultMirrorNow();
        await flushPendingWrites();
    };

    window.addEventListener('pagehide', () => { flushAllPending(); });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') flushAllPending();
    });

    const readyPromise = init().catch((err) => {
        releaseDeferredBootWritesToStorage();
        console.warn('[LumenDB] Fallo en inicialización:', err);
        return { ok: false, error: String(err?.message || err) };
    });

    const getVaultCipherSync = () => {
        if (overflowCache.has('lumen_vault_v1')) return overflowCache.get('lumen_vault_v1');
        try {
            const raw = prevGetItem.call(rawStorage, 'lumen_vault_v1');
            return (raw && raw !== IDB_ONLY_SENTINEL) ? raw : null;
        } catch (_) {
            return null;
        }
    };

    const persistVaultCipher = (serialized) => {
        const str = String(serialized ?? '');
        if (!str) return false;
        if (vaultMirrorTimer) { clearTimeout(vaultMirrorTimer); vaultMirrorTimer = null; }
        overflowCache.set('lumen_vault_v1', str);
        queueWrite('lumen_vault_v1', str);
        flushPendingWrites();
        try {
            if (byteSize(str) > MAX_LS_MIRROR_BYTES) {
                prevSetItem.call(rawStorage, 'lumen_vault_v1', IDB_ONLY_SENTINEL);
            } else {
                prevSetItem.call(rawStorage, 'lumen_vault_v1', str);
            }
        } catch (err) {
            if (isQuotaError(err)) {
                try { prevSetItem.call(rawStorage, 'lumen_vault_v1', IDB_ONLY_SENTINEL); } catch (_) {}
            } else {
                throw err;
            }
        }
        return true;
    };

    const clearVaultCipher = () => {
        if (vaultMirrorTimer) { clearTimeout(vaultMirrorTimer); vaultMirrorTimer = null; }
        overflowCache.delete('lumen_vault_v1');
        queueWrite('lumen_vault_v1', null);
        flushPendingWrites();
    };

    window.LumenDB = Object.freeze({
        DB_NAME,
        IDB_ONLY_SENTINEL,
        ready: readyPromise,
        get: getKV,
        set: async (key, value) => {
            if (isDemoRamOnlyMode()) return false;
            const strVal = typeof value === 'string' ? value : JSON.stringify(value);
            if (!shouldSkipPlaintextIDB(key)) {
                overflowCache.set(String(key), strVal);
                await putKV(key, strVal);
            }
            return true;
        },
        remove: async (key) => {
            overflowCache.delete(String(key));
            if (isDemoRamOnlyMode()) return true;
            await deleteKV(key);
            return true;
        },
        getAll: getAllKV,
        clear: clearAll,
        flush: flushAllPending,
        getVaultCipherSync,
        persistVaultCipher,
        clearVaultCipher,
        putAttachment,
        getAttachment,
        deleteAttachment,
        deleteAttachmentsByTxId,
        listAttachments,
        migrateAttachmentsEncryption,
        getStorageReport
    });

    if (!globalThis._lumenNativePauseFlushBound) {
        globalThis._lumenNativePauseFlushBound = true;
        const flushAllOnBackground = () => {
            try { globalThis.LumenSecurity?.flushVault?.(); } catch (_) {}
            try { globalThis.LumenDB?.flush?.(); } catch (_) {}
        };
        document.addEventListener('pause', flushAllOnBackground, false);
        try {
            const capApp = globalThis.Capacitor?.Plugins?.App;
            if (capApp && typeof capApp.addListener === 'function') {
                capApp.addListener('appStateChange', (st) => {
                    if (st && st.isActive === false) flushAllOnBackground();
                });
            }
        } catch (_) {}
    }
})();