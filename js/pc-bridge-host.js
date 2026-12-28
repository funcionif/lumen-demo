// ============================================================
// JS/PC-BRIDGE-HOST.JS — ANFITRIÓN "LUMEN EN PC" (ANDROID + iOS PWA)
// Android: Servidor local Wi-Fi / Hotspot (1 QR + 6 dígitos).
// iOS PWA / Web: WebRTC P2P con QR por cámara, AirDrop y Auto-Link.
// ============================================================
(function () {
    'use strict';
    if (globalThis.LUMEN_IS_PC_CLIENT) return;

    const SYNCED_KEYS = [
        'myFinances',
        'myFinancesUiMode',
        'myFinancesSalary',
        'myFinancesTaxParams',
        'myFinancesTaxParamsByYear',
        'lumen_cdts_v1',
        'lumenPayrollQuincenaAlert',
        'myFinancesTheme',
        'myFinancesColorMode',
        'myFinancesHarmonyV1',
        'myFinancesPrivacyMode',
        'myFinancesNavConfig',
        'myFinancesWidgetOrder',
        'myFinancesAnalyticsOrder'
    ];

    const MAX_CODE_ATTEMPTS = 5;
    const CHALLENGE_TTL_MS = 30000;

    let pairingCode = '';
    let failedCodeAttempts = 0;
    let pendingChallenges = new Map();
    let activeSession = null;
    let serverStatus = { running: false, port: 0, primaryUrl: '', networkLabel: '', interfaces: [] };
    let selectedIfaceIdx = 0;
    let hostRevision = 1;
    let isApplyingRemotePush = false;
    let hostWriteQueue = Promise.resolve();
    let pluginListenersBound = false;
    let webrtcState = { active: false, connected: false, answerToken: '', error: '', sameBrowserOffer: '' };
    let lastLiveSig = '';

    const getBridgePlugin = () => window.Capacitor?.Plugins?.LumenPcBridge || null;
    const isAndroidNative = () => Boolean(window.Capacitor?.getPlatform?.() === 'android' && getBridgePlugin());

    const getPlatformMeta = () => window.LumenPcWebRtc?.detectBridgePlatform?.() || {
        kind: isAndroidNative() ? 'android-native' : 'desktop-web',
        label: isAndroidNative() ? 'Android' : 'Navegador',
        isStandalonePwa: false
    };

    const getWebRtcReceiverUrl = () => {
        const publicUrl = 'https://funcionif.co/lumen-pc';
        try {
            const loc = window.location;
            if (loc && /^(?:localhost|127\.0\.0\.1)$/i.test(loc.hostname || '')) {
                const u = new URL(loc.href);
                u.search = '?pc=webrtc';
                u.hash = '';
                return u.toString();
            }
        } catch (_) {}
        return publicUrl;
    };

    const generateSixDigitCode = () => {
        const cryptoApi = window.LumenPcCrypto;
        if (!cryptoApi) throw new Error('Motor criptográfico local no disponible.');
        let num = 0;
        do {
            const b = cryptoApi.randomBytes(4);
            num = (((b[0] << 24) >>> 0) + (b[1] << 16) + (b[2] << 8) + b[3]) >>> 0;
        } while (num >= 4294000000);
        return String(100000 + (num % 900000));
    };

    const wipeActiveSession = () => {
        if (activeSession?.key32 instanceof Uint8Array) {
            try { activeSession.key32.fill(0); } catch (_) {}
        }
        activeSession = null;
        pendingChallenges.clear();
    };

    const bumpHostRevision = () => {
        hostRevision += 1;
        window.LumenPcWebRtc?.notifyRevision?.(hostRevision);
    };

    const rotatePairingCodeInternal = (notifyUser = false) => {
        wipeActiveSession();
        pairingCode = generateSixDigitCode();
        failedCodeAttempts = 0;
        if (serverStatus.running) {
            const urlTxt = getSelectedEndpointUrl();
            getBridgePlugin()?.updateNotificationStatus?.({
                text: urlTxt ? `Esperando conexión en ${urlTxt}` : 'Esperando conexión local'
            }).catch?.(() => {});
        }
        renderPcBridgeModalState();
        if (notifyUser) {
            window.showLumenToast?.('Nuevo código de 6 dígitos generado', 'success');
        }
    };

    // Observar escrituras en localStorage + vigilante ligero en vivo para cambios en memoria
    (() => {
        const origSet = Storage.prototype.setItem;
        const origRem = Storage.prototype.removeItem;
        const syncedSet = new Set([...SYNCED_KEYS, 'myFinancesAuth']);

        Storage.prototype.setItem = function (key, value) {
            const res = origSet.call(this, key, value);
            if (!isApplyingRemotePush && this === window.localStorage && syncedSet.has(String(key))) {
                bumpHostRevision();
            }
            return res;
        };

        Storage.prototype.removeItem = function (key) {
            const res = origRem.call(this, key);
            if (!isApplyingRemotePush && this === window.localStorage && syncedSet.has(String(key))) {
                bumpHostRevision();
            }
            return res;
        };

        setInterval(() => {
            if (!activeSession || isApplyingRemotePush || window.LumenSecurity?.isVaultLocked?.()) return;
            try {
                const txLen = typeof financeData === 'object' && Array.isArray(financeData?.transactions) ? financeData.transactions.length : -1;
                const lastTxId = txLen > 0 ? financeData.transactions[txLen - 1]?.id : 0;
                const modeNow = typeof window.getLumenMode === 'function' ? window.getLumenMode() : '';
                const sig = `${txLen}|${lastTxId}|${modeNow}|${(localStorage.getItem('myFinances') || '').length}|${(localStorage.getItem('lumen_cdts_v1') || '').length}`;
                if (lastLiveSig && sig !== lastLiveSig) {
                    bumpHostRevision();
                }
                lastLiveSig = sig;
            } catch (_) {}
        }, 1200);
    })();

    const buildSafeSnapshotForPc = () => {
        const entries = {};
        const sentinel = window.LumenDB?.IDB_ONLY_SENTINEL || '__LUMEN_IDB_ONLY__';
        SYNCED_KEYS.forEach((k) => {
            const val = localStorage.getItem(k);
            entries[k] = (val !== null && val !== sentinel) ? val : null;
        });

        // Garantizar que siempre viaje el financeData real y vivo en memoria del teléfono
        try {
            if (typeof financeData === 'object' && financeData && Array.isArray(financeData.customAccounts)) {
                const liveJson = JSON.stringify(financeData);
                if (!entries.myFinances || entries.myFinances.length < 40 || liveJson.length >= entries.myFinances.length) {
                    entries.myFinances = liveJson;
                }
            }
        } catch (_) {}

        if (!entries.myFinancesUiMode && typeof window.getLumenMode === 'function') {
            entries.myFinancesUiMode = window.getLumenMode();
        }

        let safeProfile = { name: 'Usuario', pinEnabled: false };
        try {
            const rawAuth = JSON.parse(localStorage.getItem('myFinancesAuth') || 'null')
                || (typeof authData === 'object' && authData ? authData : null);
            if (rawAuth && typeof rawAuth === 'object') {
                safeProfile = {
                    name: String(rawAuth.name || 'Usuario').slice(0, 80),
                    ...(typeof rawAuth.avatar === 'string' && rawAuth.avatar.length <= 280000 ? { avatar: rawAuth.avatar } : {}),
                    pinEnabled: false
                };
            }
        } catch (_) {}
        entries.myFinancesAuth = JSON.stringify(safeProfile);

        return {
            revision: hostRevision,
            entries
        };
    };

    const applyRemotePushFromPc = async (incomingKeys = {}) => {
        if (window.LumenSecurity?.isVaultLocked?.()) throw new Error('VAULT_LOCKED');
        if (!incomingKeys || typeof incomingKeys !== 'object' || Array.isArray(incomingKeys)) throw new Error('INVALID_PAYLOAD');

        const allowed = new Set(SYNCED_KEYS);
        const validatedPairs = [];

        if (typeof incomingKeys.myFinancesAuth === 'string' && incomingKeys.myFinancesAuth.length <= 320000) {
            try {
                const incAuth = JSON.parse(incomingKeys.myFinancesAuth);
                const curAuth = JSON.parse(localStorage.getItem('myFinancesAuth') || 'null')
                    || (typeof authData === 'object' && authData ? { ...authData } : null);
                if (incAuth && typeof incAuth === 'object' && curAuth && typeof curAuth === 'object') {
                    const cleanName = String(incAuth.name || '').trim().slice(0, 80);
                    if (cleanName && cleanName !== 'Lumen en PC') curAuth.name = cleanName;
                    if (typeof incAuth.avatar === 'string' && /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(incAuth.avatar) && incAuth.avatar.length <= 280000) {
                        curAuth.avatar = incAuth.avatar;
                    } else if (!incAuth.avatar && curAuth.avatar) {
                        delete curAuth.avatar;
                    }
                    validatedPairs.push(['myFinancesAuth', JSON.stringify(curAuth)]);
                }
            } catch (_) {}
        }

        Object.keys(incomingKeys).forEach((k) => {
            if (!allowed.has(k)) return;
            const rawVal = incomingKeys[k];
            if (rawVal === null) { validatedPairs.push([k, null]); return; }
            if (typeof rawVal !== 'string' || rawVal.length > 14 * 1024 * 1024) {
                throw new Error(`Valor invalido en llave ${k}`);
            }
            if (k === 'myFinances') {
                const parsedFin = JSON.parse(rawVal);
                const cleanFin = window.LumenSecurity?.sanitizeFinancePayload
                    ? window.LumenSecurity.sanitizeFinancePayload(parsedFin, false)
                    : parsedFin;
                validatedPairs.push([k, JSON.stringify(cleanFin)]);
            } else if (['myFinancesSalary', 'myFinancesTaxParams', 'myFinancesTaxParamsByYear', 'lumen_cdts_v1', 'myFinancesHarmonyV1', 'myFinancesNavConfig', 'myFinancesWidgetOrder', 'myFinancesAnalyticsOrder'].includes(k)) {
                const parsedAux = JSON.parse(rawVal);
                const cleanAux = window.LumenSecurity?.deepCleanObject
                    ? window.LumenSecurity.deepCleanObject(parsedAux)
                    : parsedAux;
                validatedPairs.push([k, JSON.stringify(cleanAux)]);
            } else {
                validatedPairs.push([k, String(rawVal).slice(0, 120)]);
            }
        });

        isApplyingRemotePush = true;
        try {
            validatedPairs.forEach(([k, val]) => {
                if (val === null) localStorage.removeItem(k);
                else localStorage.setItem(k, val);
            });
            hostRevision += 1;

            window.reloadFinanceDataFromStorage?.();
            window.applyColorModeUI?.(localStorage.getItem('myFinancesColorMode') || 'auto');
            window.applyThemeUI?.(localStorage.getItem('myFinancesTheme') || 'lumen');
            window.LumenTheme?.apply?.();
            if (typeof renderAccountSelects === 'function') renderAccountSelects(); else window.renderAccountSelects?.();
            if (typeof renderCategoryOptions === 'function') renderCategoryOptions(document.getElementById('type')?.value || 'expense');
            if (typeof renderTaxParamsUI === 'function') renderTaxParamsUI(); else window.LumenViewNomina?.renderTaxParamsUI?.();
            if (typeof renderSalaryUI === 'function') renderSalaryUI(false); else window.LumenViewNomina?.renderSalaryUI?.(false);
            if (typeof updateTrashBadge === 'function') updateTrashBadge(); else window.updateTrashBadge?.();
            if (typeof syncUserUI === 'function') syncUserUI(); else window.LumenAppAuthModals?.syncUserUI?.();
            window.LumenViewPerfil?.syncProfileAccountUI?.();
            window.renderTripModeBanner?.();
            window.updateDashboard?.();

            await window.LumenSecurity?.flushVault?.();
            await window.LumenDB?.flush?.();
            window.syncAndroidHomeWidgets?.();
            window.syncNativeLocalNotifications?.();
        } finally {
            isApplyingRemotePush = false;
        }
        return hostRevision;
    };

    const handleInnerEncryptedAction = async (msg) => {
        const action = String(msg?.action || '');
        if (action === 'poll') {
            const knownRev = Number(msg?.knownRevision) || 0;
            if (knownRev !== hostRevision) {
                return { ok: true, changed: true, ...buildSafeSnapshotForPc() };
            }
            return { ok: true, changed: false, revision: hostRevision };
        }
        if (action === 'push') {
            const keys = msg?.keys || {};
            const baseRev = Number(msg?.baseRevision) || 0;
            const pushOutcome = await new Promise((resolve, reject) => {
                hostWriteQueue = hostWriteQueue.then(async () => {
                    if (baseRev > 0 && baseRev < hostRevision) {
                        return { conflict: true, ...buildSafeSnapshotForPc() };
                    }
                    const rev = await applyRemotePushFromPc(keys);
                    return { conflict: false, revision: rev };
                }).then(resolve, reject);
            });
            if (pushOutcome.conflict) {
                return { ok: false, conflict: true, revision: pushOutcome.revision, entries: pushOutcome.entries };
            }
            return { ok: true, revision: pushOutcome.revision };
        }
        if (action === 'att_list') {
            const items = (await window.LumenDB?.listAttachments?.()) || [];
            return { ok: true, items };
        }
        if (action === 'att_get') {
            const rec = await window.LumenDB?.getAttachment?.(String(msg?.id || ''));
            if (!rec || !rec.blob) return { ok: false, error: 'NOT_FOUND' };
            const ab = await rec.blob.arrayBuffer();
            return {
                ok: true,
                item: {
                    id: String(rec.id),
                    name: rec.name || rec.id,
                    mimeType: rec.mimeType || rec.blob.type || 'image/jpeg',
                    txId: rec.txId || null,
                    sizeBytes: ab.byteLength,
                    createdAt: rec.createdAt || Date.now(),
                    dataB64: window.LumenPcCrypto.toB64(new Uint8Array(ab))
                }
            };
        }
        if (action === 'att_put') {
            const att = msg?.item;
            if (!att || !att.id || typeof att.dataB64 !== 'string') return { ok: false, error: 'INVALID_ATTACHMENT' };
            const bytes = window.LumenPcCrypto.fromB64(att.dataB64);
            const safeMime = /^image\/(?:jpeg|jpg|png|webp)$/i.test(String(att.mimeType || '')) ? att.mimeType : 'image/jpeg';
            const blob = new Blob([bytes], { type: safeMime });
            await window.LumenDB?.putAttachment?.(String(att.id), blob, {
                name: att.name || att.id,
                mimeType: safeMime,
                txId: att.txId ? String(att.txId) : null,
                createdAt: Number(att.createdAt) || Date.now()
            });
            return { ok: true };
        }
        if (action === 'att_del') {
            if (msg?.id) await window.LumenDB?.deleteAttachment?.(String(msg.id));
            if (msg?.txId) await window.LumenDB?.deleteAttachmentsByTxId?.(String(msg.txId));
            return { ok: true };
        }
        if (action === 'archive_get') {
            const yr = msg?.targetYear !== undefined ? msg.targetYear : null;
            const items = typeof globalThis.getArchivedTransactions === 'function' ? await globalThis.getArchivedTransactions(yr) : [];
            return { ok: true, items };
        }
        if (action === 'disconnect') {
            wipeActiveSession();
            if (serverStatus.running) {
                const urlTxt = getSelectedEndpointUrl();
                getBridgePlugin()?.updateNotificationStatus?.({
                    text: urlTxt ? `Esperando conexión en ${urlTxt}` : 'Esperando conexión local'
                }).catch?.(() => {});
            }
            renderPcBridgeModalState();
            return { ok: true };
        }
        return { ok: false, error: 'UNKNOWN_ACTION' };
    };

    const processIncomingRpcJson = async (rawBodyStr) => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            return { status: 423, payload: { ok: false, error: 'VAULT_LOCKED' } };
        }
        const cryptoApi = window.LumenPcCrypto;
        if (!cryptoApi) return { status: 500, payload: { ok: false, error: 'CRYPTO_UNAVAILABLE' } };

        let req;
        try { req = JSON.parse(String(rawBodyStr || '{}')); } catch { return { status: 400, payload: { ok: false, error: 'INVALID_JSON' } }; }

        const now = Date.now();
        pendingChallenges.forEach((ch, id) => { if (now - ch.createdAt > CHALLENGE_TTL_MS) pendingChallenges.delete(id); });

        const op = String(req?.op || '');
        if (op === 'hello') {
            const clientPubB64 = String(req?.clientPub || '');
            const clientNonceB64 = String(req?.clientNonce || '');
            if (!clientPubB64 || !clientNonceB64) return { status: 400, payload: { ok: false, error: 'BAD_HELLO' } };
            if (pendingChallenges.size >= 16) {
                const firstKey = pendingChallenges.keys().next().value;
                if (firstKey) pendingChallenges.delete(firstKey);
            }
            if (!pairingCode) pairingCode = generateSixDigitCode();

            const hostKp = cryptoApi.generateX25519KeyPair();
            const hostNonce = cryptoApi.randomBytes(16);
            const challengeId = cryptoApi.toB64(cryptoApi.randomBytes(12));
            const hostPubB64 = cryptoApi.toB64(hostKp.publicKey);
            const hostNonceB64 = cryptoApi.toB64(hostNonce);

            pendingChallenges.set(challengeId, {
                createdAt: now,
                hostPriv: hostKp.privateKey,
                hostPubB64,
                hostNonceB64,
                clientPubB64,
                clientNonceB64
            });

            return { status: 200, payload: { ok: true, challengeId, hostPub: hostPubB64, hostNonce: hostNonceB64 } };
        }

        if (op === 'auth') {
            const challengeId = String(req?.challengeId || '');
            const clientProof = String(req?.proof || '');
            const ch = pendingChallenges.get(challengeId);
            pendingChallenges.delete(challengeId);

            if (!ch || (now - ch.createdAt > CHALLENGE_TTL_MS)) {
                return { status: 401, payload: { ok: false, error: 'CHALLENGE_EXPIRED' } };
            }

            let derived;
            try {
                const shared = cryptoApi.computeX25519Shared(ch.hostPriv, cryptoApi.fromB64(ch.clientPubB64));
                derived = cryptoApi.deriveHandshakeKeys({
                    sharedSecret: shared,
                    code6: pairingCode,
                    challengeId,
                    clientPubB64: ch.clientPubB64,
                    hostPubB64: ch.hostPubB64,
                    clientNonceB64: ch.clientNonceB64,
                    hostNonceB64: ch.hostNonceB64
                });
                shared.fill(0);
            } catch {
                return { status: 400, payload: { ok: false, error: 'HANDSHAKE_FAILED' } };
            } finally {
                ch.hostPriv.fill(0);
            }

            const proofOk = cryptoApi.ctEqual(cryptoApi.fromB64(clientProof), cryptoApi.fromB64(derived.clientProofB64));
            if (!proofOk) {
                derived.sessionKey.fill(0);
                failedCodeAttempts += 1;
                if (failedCodeAttempts >= MAX_CODE_ATTEMPTS) {
                    rotatePairingCodeInternal(false);
                    return { status: 429, payload: { ok: false, error: 'CODE_ROTATED', message: 'Se superaron los 5 intentos. Revisa el nuevo código de 6 dígitos en tu teléfono.' } };
                }
                return { status: 401, payload: { ok: false, error: 'INVALID_CODE', remainingAttempts: MAX_CODE_ATTEMPTS - failedCodeAttempts } };
            }

            failedCodeAttempts = 0;
            wipeActiveSession();
            const sessionId = cryptoApi.toB64(cryptoApi.randomBytes(16));
            activeSession = { id: sessionId, key32: derived.sessionKey, connectedAt: now, lastSeenAt: now, seqIn: 0, seqOut: 1 };

            const initBundle = buildSafeSnapshotForPc();
            const cipher = cryptoApi.encryptAeadJson(activeSession.key32, initBundle, `${sessionId}|init|1`);

            getBridgePlugin()?.updateNotificationStatus?.({ text: 'Conectado con tu PC · Sincronización cifrada activa' }).catch?.(() => {});
            renderPcBridgeModalState();

            return { status: 200, payload: { ok: true, sessionId, hostProof: derived.hostProofB64, cipher } };
        }

        if (op === 'rpc_enc') {
            const sid = String(req?.sessionId || '');
            const seq = Number(req?.seq) || 0;
            if (!activeSession || sid !== activeSession.id) return { status: 401, payload: { ok: false, error: 'SESSION_EXPIRED' } };
            if (seq <= activeSession.seqIn) return { status: 409, payload: { ok: false, error: 'REPLAY_REJECTED' } };

            let plainReq;
            try { plainReq = cryptoApi.decryptAeadJson(activeSession.key32, req.cipher, `${sid}|c2h|${seq}`); } catch { return { status: 401, payload: { ok: false, error: 'DECRYPT_FAILED' } }; }

            activeSession.seqIn = seq;
            activeSession.lastSeenAt = now;

            let innerRes;
            try { innerRes = await handleInnerEncryptedAction(plainReq); } catch (err) { innerRes = { ok: false, error: String(err?.message || 'EXEC_ERROR') }; }

            if (!activeSession) return { status: 200, payload: { ok: true, disconnected: true } };

            const outSeq = ++activeSession.seqOut;
            const outCipher = cryptoApi.encryptAeadJson(activeSession.key32, innerRes, `${sid}|h2c|${outSeq}`);
            return { status: 200, payload: { ok: true, seq: outSeq, cipher: outCipher } };
        }

        return { status: 400, payload: { ok: false, error: 'UNKNOWN_OP' } };
    };

    const bindNativePluginListeners = () => {
        if (pluginListenersBound) return;
        const plugin = getBridgePlugin();
        if (!plugin || typeof plugin.addListener !== 'function') return;
        pluginListenersBound = true;

        plugin.addListener('pcRpcRequest', async (ev) => {
            const reqId = String(ev?.reqId || '');
            if (!reqId) return;
            const res = await processIncomingRpcJson(ev?.body || '{}');
            plugin.respondRpc({ reqId, status: res.status, body: JSON.stringify(res.payload) }).catch(() => {});
        });

        plugin.addListener('pcServiceStopped', () => {
            wipeActiveSession();
            serverStatus = { running: false, port: 0, primaryUrl: '', networkLabel: '', interfaces: [] };
            renderPcBridgeModalState();
        });
    };

    const getSelectedEndpoint = () => {
        const list = Array.isArray(serverStatus.interfaces) ? serverStatus.interfaces : [];
        if (list.length === 0) return null;
        return list[Math.max(0, Math.min(list.length - 1, selectedIfaceIdx))] || list[0];
    };
    const getSelectedEndpointUrl = () => getSelectedEndpoint()?.url || serverStatus.primaryUrl || '';

    const acceptWebRtcOfferAndRender = async (offerStr, autoBroadcastToSameBrowser = false) => {
        if (!offerStr) {
            window.showLumenToast?.('Escanea el QR del PC o pega el código de oferta primero', 'warning');
            return;
        }
        if (!pairingCode) pairingCode = generateSixDigitCode();
        failedCodeAttempts = 0;
        webrtcState.error = '';
        try {
            const ansToken = await window.LumenPcWebRtc.acceptClientOfferAsHost(
                offerStr,
                processIncomingRpcJson,
                {
                    autoBroadcastToSameBrowser,
                    onOpen: () => {
                        webrtcState.connected = true;
                        renderPcBridgeModalState();
                    },
                    onDisconnect: () => {
                        wipeActiveSession();
                        webrtcState = { active: false, connected: false, answerToken: '', error: '', sameBrowserOffer: '' };
                        renderPcBridgeModalState();
                    }
                }
            );
            webrtcState = { ...webrtcState, active: true, connected: false, answerToken: ansToken, error: '' };
            renderPcBridgeModalState();
        } catch (err) {
            webrtcState.error = err?.message || 'No se pudo procesar la oferta del PC.';
            renderPcBridgeModalState();
        }
    };

    const ensurePcBridgeModalDom = () => {
        let modalEl = document.getElementById('pc-bridge-modal');
        if (modalEl) return modalEl;

        modalEl = document.createElement('div');
        modalEl.id = 'pc-bridge-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2675;';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell" style="max-width:455px;">
                <div class="sim-sheet-head">
                    <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                    <div class="sim-sheet-head-copy">
                        <h3>Lumen en PC</h3>
                        <small id="pc-bridge-modal-sub">Pantalla completa en tu computador · 100% red local</small>
                    </div>
                    <button type="button" id="close-pc-bridge-modal-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
                </div>
                <div class="sim-sheet-body" id="pc-bridge-modal-body" style="gap:11px;"></div>
            </div>
        `;
        document.body.appendChild(modalEl);

        modalEl.querySelector('#close-pc-bridge-modal-btn')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.addEventListener('click', async (ev) => {
            if (ev.target === modalEl) { modalEl.classList.add('hidden'); return; }
            const ifaceBtn = ev.target.closest('[data-pc-iface-idx]');
            if (ifaceBtn) {
                selectedIfaceIdx = parseInt(ifaceBtn.getAttribute('data-pc-iface-idx'), 10) || 0;
                renderPcBridgeModalState();
                return;
            }
            if (ev.target.closest('#btn-webrtc-autolink-local')) {
                const tok = webrtcState.sameBrowserOffer;
                if (tok) await acceptWebRtcOfferAndRender(tok, true);
                return;
            }
            if (ev.target.closest('#btn-webrtc-scan-pc-qr')) {
                await window.LumenPcWebRtc?.openQrCameraScanner?.({
                    title: 'Escanear QR del PC',
                    subtitle: 'Apunta la cámara al QR que muestra tu computador',
                    preferFrontCamera: false,
                    onDetect: (tok) => { acceptWebRtcOfferAndRender(tok, false); }
                });
                return;
            }
            if (ev.target.closest('#btn-webrtc-paste-clipboard')) {
                try {
                    const clip = await navigator.clipboard.readText();
                    const tok = window.LumenPcWebRtc?.extractCleanSignalToken?.(clip) || '';
                    if (/^LW[012]:/.test(tok)) {
                        await acceptWebRtcOfferAndRender(tok, false);
                    } else {
                        window.showLumenToast?.('El portapapeles aún no contiene un código LW2:/LW1: del PC', 'info');
                    }
                } catch (_) {
                    const det = modalEl.querySelector('#webrtc-manual-offer-details');
                    if (det) det.open = true;
                    modalEl.querySelector('#webrtc-host-offer-input')?.focus();
                }
                return;
            }
            if (ev.target.closest('#btn-webrtc-host-accept')) {
                const inp = modalEl.querySelector('#webrtc-host-offer-input');
                const btn = modalEl.querySelector('#btn-webrtc-host-accept');
                if (btn) { btn.disabled = true; btn.textContent = 'Generando enlace...'; }
                await acceptWebRtcOfferAndRender(String(inp?.value || '').trim(), false);
                return;
            }
            if (ev.target.closest('#btn-webrtc-host-copy-answer')) {
                await window.copyPcBridgeUrl?.(webrtcState.answerToken);
                return;
            }
            if (ev.target.closest('#btn-webrtc-host-share-answer')) {
                if (navigator.share && webrtcState.answerToken) {
                    try { await navigator.share({ text: webrtcState.answerToken }); return; } catch (_) {}
                }
                await window.copyPcBridgeUrl?.(webrtcState.answerToken);
                return;
            }
            if (ev.target.closest('#btn-webrtc-host-stop')) {
                wipeActiveSession();
                window.LumenPcWebRtc?.close?.('HOST_STOPPED', true);
                webrtcState = { active: false, connected: false, answerToken: '', error: '', sameBrowserOffer: '' };
                renderPcBridgeModalState();
                window.showLumenToast?.('Conexión con PC detenida', 'info');
                return;
            }
            if (ev.target.closest('#btn-webrtc-open-receiver-here')) {
                window.open(getWebRtcReceiverUrl(), '_blank', 'noopener');
            }
        });
        return modalEl;
    };

    const renderPcBridgeModalState = () => {
        const modalEl = document.getElementById('pc-bridge-modal');
        const bodyEl = modalEl?.querySelector('#pc-bridge-modal-body');
        const subEl = modalEl?.querySelector('#pc-bridge-modal-sub');
        if (!bodyEl) return;

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const plat = getPlatformMeta();

        if (!isAndroidNative()) {
            if (subEl) {
                subEl.textContent = plat.kind === 'ios'
                    ? `${plat.label} · Enlace directo Wi-Fi sin servidor`
                    : (plat.kind === 'desktop-web' ? 'Escritorio Bento activo · Receptor P2P' : `${plat.label} · Enlace P2P local`);
            }
            const canWebRtc = !window.LUMEN_IS_WEB_DEMO && Boolean(window.LumenPcWebRtc?.isSupported?.());
            if (!canWebRtc) {
                bodyEl.innerHTML = `<div class="glass-sub-box" style="margin:0; padding:14px;"><strong style="display:block; font-size:0.875rem; color:var(--text-main); margin-bottom:4px;">Lumen en PC</strong><small style="font-size:0.7812rem; color:var(--text-muted);">Disponible en tu app instalada (deshabilitado en Demo).</small></div>`;
                return;
            }

            const receiverUrl = getWebRtcReceiverUrl();
            if (!webrtcState.active) {
                const isIos = plat.kind === 'ios';
                const isDesktop = plat.kind === 'desktop-web' && window.innerWidth >= 1024;
                const canCam = Boolean(window.LumenPcWebRtc?.isQrCameraSupported?.());

                bodyEl.innerHTML = `
                    ${webrtcState.sameBrowserOffer ? `
                    <div class="glass-sub-box" style="margin:0; padding:12px 14px; border-color:var(--accent); background:var(--accent-soft);">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:4px;">Pestaña receptora detectada en este equipo</strong>
                        <small style="display:block; font-size:0.7188rem; color:var(--text-muted); margin-bottom:8px;">Conecta ambas pestañas al instante sin copiar ni pegar ningún código.</small>
                        <button type="button" id="btn-webrtc-autolink-local" class="btn btn-primary" style="width:100%;">Conectar en 1 clic aquí mismo</button>
                    </div>` : ''}

                    <div class="glass-sub-box" style="margin:0; padding:12px 14px;">
                        <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:3px;">${isIos ? `Conectar tu ${esc(plat.label)} al PC (directo en tu Wi-Fi)` : (isDesktop ? 'Ya estás en vista de Computador' : 'Conexión P2P Wi-Fi sin servidor')}</strong>
                        <small style="display:block; font-size:0.75rem; color:var(--text-muted); line-height:1.42;">
                            ${isIos
                                ? 'Ambos equipos deben estar en la <b>misma red Wi-Fi</b>. Escanea el QR de la pantalla del PC (o usa Portapapeles Universal / AirDrop entre iPhone y Mac).'
                                : (isDesktop
                                    ? 'En esta pantalla ya disfrutas <b>Lumen Bento Desktop</b>. Si quieres proyectar aquí los datos que tienes en tu celular iPhone, abre el receptor:'
                                    : 'Conecta por la misma red Wi-Fi escaneando el QR del computador (0 servidores externos).')}
                        </small>
                    </div>

                    <div class="glass-sub-box" style="margin:0; padding:12px 14px;">
                        <small style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); margin-bottom:4px;">1. Abre esta dirección en el navegador de tu PC</small>
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                            <strong style="font-size:0.7812rem; font-weight:800; color:var(--accent); word-break:break-all;">${esc(receiverUrl)}</strong>
                            <button type="button" class="mini-action-btn" data-lumen-cmd="copyPcBridgeUrl" data-lumen-args="${escA(JSON.stringify([receiverUrl]))}" style="padding:5px 10px; font-size:0.6875rem; flex-shrink:0;">Copiar</button>
                        </div>
                        ${isDesktop ? `<button type="button" id="btn-webrtc-open-receiver-here" class="mini-action-btn" style="margin-top:8px; width:100%; justify-content:center; color:var(--accent); font-weight:800;">Abrir receptor en nueva pestaña</button>` : ''}
                    </div>

                    <div class="glass-sub-box" style="margin:0; padding:12px 14px;">
                        <small style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); margin-bottom:8px;">2. Enlaza con el código que muestra tu PC</small>
                        <div style="display:grid; grid-template-columns:${canCam ? '1fr 1fr' : '1fr'}; gap:8px;">
                            ${canCam ? `<button type="button" id="btn-webrtc-scan-pc-qr" class="btn btn-primary" style="padding:9px 10px; font-size:0.7812rem;">Escanear QR del PC</button>` : ''}
                            <button type="button" id="btn-webrtc-paste-clipboard" class="btn ${canCam ? 'btn-secondary' : 'btn-primary'}" style="padding:9px 10px; font-size:0.7812rem;">Pegar en 1 toque</button>
                        </div>
                        ${webrtcState.error ? `<small style="display:block; color:var(--sem-danger); font-size:0.7188rem; font-weight:700; margin-top:8px;">${esc(webrtcState.error)}</small>` : ''}
                        <details id="webrtc-manual-offer-details" style="margin-top:9px;">
                            <summary style="font-size:0.7188rem; font-weight:700; color:var(--text-muted); cursor:pointer;">Escribir o pegar código manualmente</summary>
                            <textarea id="webrtc-host-offer-input" rows="2" placeholder="Pega aquí el código LW2:... o LW1:... del PC" style="width:100%; margin-top:7px; font-family:monospace; font-size:max(16px, 1rem) !important; padding:8px; border-radius:10px; border:1px solid var(--border-color); background:var(--card-bg); color:var(--text-main); resize:none;"></textarea>
                            <button type="button" id="btn-webrtc-host-accept" class="btn btn-secondary" style="width:100%; margin-top:7px; font-size:0.7812rem;">Generar respuesta</button>
                        </details>
                    </div>
                `;
                return;
            }

            if (!pairingCode) pairingCode = generateSixDigitCode();
            const formattedCode = `${pairingCode.slice(0, 3)} ${pairingCode.slice(3)}`;
            const ansQrSvg = (!activeSession && webrtcState.answerToken && (window.LumenPcWebRtc?.buildQrSvg || window.LumenPcCrypto?.buildQrSvg))
                ? (window.LumenPcWebRtc?.buildQrSvg || window.LumenPcCrypto?.buildQrSvg)(webrtcState.answerToken, 176)
                : '';
            const canNativeShare = typeof navigator.share === 'function';

            const statusHtml = activeSession
                ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 12px; border-radius:12px; background:var(--sem-income-soft); border:1px solid color-mix(in srgb, var(--sem-income) 34%, transparent);">
                        <span style="font-size:0.75rem; font-weight:800; color:var(--sem-income);">● Sincronizado con tu PC en vivo</span>
                        <small style="font-size:0.6875rem; color:var(--text-muted);">P2P · 256-bit</small>
                   </div>`
                : `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 12px; border-radius:12px; background:var(--surface-subtle); border:1px solid var(--border-color);">
                        <span style="font-size:0.75rem; font-weight:700; color:var(--text-main);">${webrtcState.connected ? 'Túnel P2P abierto · Ingresa los 6 dígitos en el PC' : 'Muestra este QR a la cámara de tu PC (o AirDrop)'}</span>
                   </div>`;

            bodyEl.innerHTML = `
                ${statusHtml}
                ${(!activeSession && !webrtcState.connected) ? `
                <div class="glass-sub-box" style="margin:0; padding:12px 14px; text-align:center;">
                    <small style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); margin-bottom:6px;">3. Escanea esta respuesta con la cámara del PC</small>
                    ${ansQrSvg ? `<div style="display:flex; justify-content:center; margin:6px 0 10px 0;">${ansQrSvg}</div>` : ''}
                    <div style="display:flex; gap:8px; justify-content:center;">
                        ${canNativeShare ? `<button type="button" id="btn-webrtc-host-share-answer" class="mini-action-btn" style="flex:1; justify-content:center; padding:6px 10px; font-size:0.7188rem; color:var(--accent); font-weight:800;">AirDrop / Compartir</button>` : ''}
                        <button type="button" id="btn-webrtc-host-copy-answer" class="mini-action-btn" style="flex:1; justify-content:center; padding:6px 10px; font-size:0.7188rem; font-weight:700;">Copiar código</button>
                    </div>
                </div>` : ''}

                <div class="glass-sub-box" style="margin:0; padding:13px 14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <div>
                            <small style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); margin-bottom:2px;">Código de seguridad temporal</small>
                            <strong style="font-size:1.4375rem; font-weight:800; letter-spacing:2.5px; color:var(--text-main); font-variant-numeric:tabular-nums;">${esc(formattedCode)}</strong>
                        </div>
                        <button type="button" class="mini-action-btn" data-lumen-cmd="regeneratePcBridgeCode" data-lumen-args="[]" style="padding:6px 11px; font-size:0.7188rem; font-weight:800;">↻ Regenerar</button>
                    </div>
                </div>

                <small style="display:block; font-size:0.6875rem; color:var(--text-muted); line-height:1.4;">
                    Mantén Lumen abierta en pantalla mientras trabajas en el PC. Al bloquear la bóveda o pulsar <b>Detener</b>, la sesión del computador se borra al instante.
                </small>

                <button type="button" id="btn-webrtc-host-stop" class="btn btn-danger" style="width:100%;">Detener conexión con PC</button>
            `;
            return;
        }

        // RAMA ANDROID NATIVA (Servidor directo Wi-Fi / Hotspot — Cero códigos LW1/LW2)
        if (subEl) subEl.textContent = 'Android · Servidor directo Wi-Fi o Hotspot';

        if (!serverStatus.running) {
            bodyEl.innerHTML = `
                <div class="glass-sub-box" style="margin:0; padding:14px;">
                    <strong style="display:block; font-size:0.9062rem; color:var(--text-main); margin-bottom:5px;">Conexión directa en 1 paso (sin códigos largos)</strong>
                    <small style="display:block; font-size:0.7812rem; color:var(--text-muted); line-height:1.45;">
                        En Android tu teléfono crea el puente local directamente por <b>Wi-Fi</b> o <b>Hotspot del celular</b> (sin internet ni apps externas). Solo abres la dirección en tu PC e ingresas 6 dígitos.
                    </small>
                </div>
                <button type="button" class="btn btn-primary" data-lumen-cmd="togglePcBridgeServer" data-lumen-args="[]" style="width:100%;">Activar Lumen en PC</button>
            `;
            return;
        }

        if (!pairingCode) pairingCode = generateSixDigitCode();
        const formattedCode = `${pairingCode.slice(0, 3)} ${pairingCode.slice(3)}`;
        const ifaces = Array.isArray(serverStatus.interfaces) ? serverStatus.interfaces : [];
        const ep = getSelectedEndpoint();
        const activeUrl = ep?.url || serverStatus.primaryUrl || '';
        const netLabel = ep?.label || serverStatus.networkLabel || 'Red local';
        const qrSvgHtml = (activeUrl && window.LumenPcCrypto?.buildQrSvg) ? window.LumenPcCrypto.buildQrSvg(activeUrl, 152) : '';

        const ifaceTabsHtml = ifaces.length > 1
            ? `<div class="filter-pills-row" style="margin:0; padding:0;">${ifaces.map((it, idx) => `<button type="button" class="pill-btn${idx === selectedIfaceIdx ? ' active' : ''}" data-pc-iface-idx="${idx}" style="font-size:0.6875rem; padding:4px 10px;">${esc(it.label)} (${esc(it.ip)})</button>`).join('')}</div>`
            : '';

        const connPillHtml = activeSession
            ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 12px; border-radius:12px; background:var(--sem-income-soft); border:1px solid color-mix(in srgb, var(--sem-income) 34%, transparent);"><span style="font-size:0.75rem; font-weight:800; color:var(--sem-income);">● Conectado con tu PC en vivo</span><small style="font-size:0.6875rem; color:var(--text-muted);">X25519 · 256-bit</small></div>`
            : `<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 12px; border-radius:12px; background:var(--surface-subtle); border:1px solid var(--border-color);"><span style="font-size:0.75rem; font-weight:700; color:var(--text-main);">Esperando conexión en ${esc(netLabel)}...</span><small style="font-size:0.6875rem; color:var(--text-muted);">Puerto ${serverStatus.port}</small></div>`;

        bodyEl.innerHTML = `
            ${connPillHtml}
            ${ifaceTabsHtml}
            <div class="glass-sub-box" style="margin:0; padding:13px 14px;">
                <small style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); margin-bottom:4px;">1. Abre esta dirección en el navegador de tu PC</small>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                    <strong style="font-size:0.9688rem; font-weight:800; color:var(--accent); font-variant-numeric:tabular-nums; word-break:break-all;">${esc(activeUrl)}</strong>
                    <button type="button" class="mini-action-btn" data-lumen-cmd="copyPcBridgeUrl" data-lumen-args="${escA(JSON.stringify([activeUrl]))}" style="padding:5px 10px; font-size:0.6875rem; flex-shrink:0;">Copiar</button>
                </div>
                ${qrSvgHtml ? `<div style="display:flex; justify-content:center; margin-top:11px;">${qrSvgHtml}</div>` : ''}
            </div>
            <div class="glass-sub-box" style="margin:0; padding:13px 14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div>
                        <small style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); margin-bottom:2px;">2. Código de seguridad temporal</small>
                        <strong style="font-size:1.4375rem; font-weight:800; letter-spacing:2.5px; color:var(--text-main); font-variant-numeric:tabular-nums;">${esc(formattedCode)}</strong>
                    </div>
                    <button type="button" class="mini-action-btn" data-lumen-cmd="regeneratePcBridgeCode" data-lumen-args="[]" style="padding:6px 11px; font-size:0.7188rem; font-weight:800;">↻ Regenerar</button>
                </div>
            </div>
            <small style="display:block; font-size:0.6875rem; color:var(--text-muted); line-height:1.4;">
                Mantén Lumen desbloqueada en tu teléfono mientras usas el PC. Al bloquear la bóveda o pulsar <b>Detener</b>, la sesión del computador se cierra y limpia al instante.
            </small>
            <button type="button" class="btn btn-danger" data-lumen-cmd="togglePcBridgeServer" data-lumen-args="[]" style="width:100%;">Detener conexión con PC</button>
        `;
    };

    window.openPcBridgeModal = async () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        window.closeSideDrawer?.();
        bindNativePluginListeners();
        const modalEl = ensurePcBridgeModalDom();

        if (isAndroidNative()) {
            try {
                const st = await getBridgePlugin().getStatus();
                if (st) serverStatus = st;
            } catch (_) {}
        } else if (!webrtcState.active) {
            window.LumenPcWebRtc?.probeSameBrowserClientOffer?.((offerTok) => {
                webrtcState.sameBrowserOffer = offerTok;
                if (!modalEl.classList.contains('hidden') && !webrtcState.active) {
                    renderPcBridgeModalState();
                }
            });
        }
        renderPcBridgeModalState();
        modalEl.classList.remove('hidden');
    };

    window.togglePcBridgeServer = async () => {
        if (window.LumenSecurity?.isVaultLocked?.() || !isAndroidNative()) return;
        bindNativePluginListeners();
        const plugin = getBridgePlugin();

        if (serverStatus.running) {
            wipeActiveSession();
            await plugin.stopServer().catch(() => {});
            serverStatus = { running: false, port: 0, primaryUrl: '', networkLabel: '', interfaces: [] };
            renderPcBridgeModalState();
            window.showLumenToast?.('Conexión con PC detenida', 'info');
            return;
        }

        if (!pairingCode) pairingCode = generateSixDigitCode();
        failedCodeAttempts = 0;
        selectedIfaceIdx = 0;

        try {
            const st = await plugin.startServer();
            if (!st || !st.running) {
                window.showLumenToast?.(
                    st?.error === 'NO_LAN_INTERFACE'
                        ? 'Conéctate a una red Wi-Fi o activa el Hotspot del teléfono e inténtalo de nuevo'
                        : 'No se pudo iniciar el puente local en este momento',
                    'warning'
                );
                return;
            }
            serverStatus = st;
            renderPcBridgeModalState();
        } catch (err) {
            window.showLumenToast?.(err?.message || 'Error al activar Lumen en PC', 'warning');
        }
    };

    window.regeneratePcBridgeCode = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        rotatePairingCodeInternal(true);
    };

    window.copyPcBridgeUrl = async (urlText = '') => {
        const target = String(urlText || getSelectedEndpointUrl() || '').trim();
        if (!target) return;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(target);
                window.showLumenToast?.('Copiado al portapapeles', 'success');
                return;
            }
        } catch (_) {}
        window.showLumenToast?.(target, 'info');
    };

    window.addEventListener('lumen:vault-locked', () => {
        wipeActiveSession();
        pairingCode = '';
        serverStatus = { running: false, port: 0, primaryUrl: '', networkLabel: '', interfaces: [] };
        webrtcState = { active: false, connected: false, answerToken: '', error: '', sameBrowserOffer: '' };
        window.LumenPcWebRtc?.close?.('VAULT_LOCKED', true);
        document.getElementById('pc-bridge-modal')?.classList.add('hidden');
        if (isAndroidNative()) {
            getBridgePlugin()?.stopServer?.().catch?.(() => {});
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindNativePluginListeners, { once: true });
    } else {
        bindNativePluginListeners();
    }
})();