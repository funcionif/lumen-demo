// ============================================================
// JS/PC-BRIDGE-CLIENT.JS — CLIENTE WEB "LUMEN EN PC" (CERO DISCO)
// Soporta HTTP LAN (Android) y WebRTC P2P con QR + Webcam (iOS PWA).
// ============================================================
(function () {
    'use strict';
    if (!globalThis.LUMEN_IS_PC_CLIENT || globalThis.__lumenPcClientInitialized) return;
    globalThis.__lumenPcClientInitialized = true;

    const SYNCED_KEYS = new Set([
        'myFinances',
        'myFinancesAuth',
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
    ]);

    let sessionId = '';
    let sessionKey = null;
    let seqOut = 0;
    let lastHostSeq = 0;
    let knownRevision = 0;
    let dirtyKeys = new Set();
    let pushTimer = null;
    let pollTimer = null;
    let rpcInFlight = Promise.resolve();
    let pendingRemoteSnapshot = null;
    let sessionTerminated = false;

    const postBridgeRpc = async (bodyObj) => {
        if (globalThis.LUMEN_PC_TRANSPORT === 'webrtc' && window.LumenPcWebRtc) {
            return window.LumenPcWebRtc.sendRpcRequest(bodyObj);
        }
        const resp = await fetch('/api/bridge/rpc', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Lumen-Bridge': '1' },
            cache: 'no-store',
            credentials: 'omit',
            body: JSON.stringify(bodyObj)
        });
        const data = await resp.json().catch(() => ({ ok: false, error: 'INVALID_RESPONSE' }));
        return { status: resp.status, data };
    };

    const sendEncryptedAction = (actionObj) => {
        const run = async () => {
            if (sessionTerminated || !sessionId || !sessionKey) throw new Error('SESSION_CLOSED');
            const cryptoApi = window.LumenPcCrypto;
            const mySeq = ++seqOut;
            const cipher = cryptoApi.encryptAeadJson(sessionKey, actionObj, `${sessionId}|c2h|${mySeq}`);
            const { status, data } = await postBridgeRpc({ op: 'rpc_enc', sessionId, seq: mySeq, cipher });

            if (status === 401 || status === 423 || data?.error === 'SESSION_EXPIRED' || data?.error === 'VAULT_LOCKED') {
                terminateClientSession('Tu teléfono bloqueó la bóveda o detuvo la conexión con PC.');
                throw new Error(data?.error || 'SESSION_EXPIRED');
            }
            if (!data || !data.ok) throw new Error(data?.error || 'RPC_FAILED');
            if (data.disconnected) return { ok: true };

            const rSeq = Number(data.seq) || 0;
            if (rSeq <= lastHostSeq) throw new Error('HOST_REPLAY');
            const plain = cryptoApi.decryptAeadJson(sessionKey, data.cipher, `${sessionId}|h2c|${rSeq}`);
            lastHostSeq = rSeq;
            return plain;
        };

        const next = rpcInFlight.then(run, run);
        rpcInFlight = next.catch(() => {});
        return next;
    };

    const refreshAllClientViews = () => {
        document.querySelectorAll('.sw-toast').forEach((t) => t.remove());
        document.getElementById('app-coachmark-overlay')?.remove();
        document.getElementById('lumi-release-banner-overlay')?.remove();
        window.reloadFinanceDataFromStorage?.();

        const privOn = localStorage.getItem('myFinancesPrivacyMode') === 'true';
        if (typeof isPrivacyMode !== 'undefined') isPrivacyMode = privOn;
        document.body?.classList.toggle('privacy-mode-active', privOn);
        document.querySelector('#toggle-privacy-btn .privacy-icon-open')?.classList.toggle('hidden', privOn);
        document.querySelector('#toggle-privacy-btn .privacy-icon-closed')?.classList.toggle('hidden', !privOn);

        if (typeof window.getLumenMode === 'function' && typeof window.applyLumenMode === 'function') {
            try { window.applyLumenMode(window.getLumenMode(), { source: 'pc_sync', silent: false }); } catch (_) {}
        }
        window.applyColorModeUI?.(localStorage.getItem('myFinancesColorMode') || 'auto');
        window.applyThemeUI?.(localStorage.getItem('myFinancesTheme') || 'lumen');
        window.LumenTheme?.apply?.();

        if (typeof applyWidgetOrder === 'function') applyWidgetOrder(); else window.applyWidgetOrder?.();
        if (typeof syncCycleStartDayUI === 'function') syncCycleStartDayUI(); else window.syncCycleStartDayUI?.();
        if (typeof updateCycleRangeBadge === 'function') updateCycleRangeBadge(); else window.updateCycleRangeBadge?.();
        if (typeof updateTrashBadge === 'function') updateTrashBadge(); else window.updateTrashBadge?.();
        if (typeof renderAccountSelects === 'function') renderAccountSelects(); else window.renderAccountSelects?.();
        if (typeof renderCategoryOptions === 'function') {
            renderCategoryOptions(document.getElementById('type')?.value || 'expense');
        } else {
            window.renderCategoryOptions?.(document.getElementById('type')?.value || 'expense');
        }
        if (typeof renderTaxParamsUI === 'function') renderTaxParamsUI(); else window.LumenViewNomina?.renderTaxParamsUI?.();
        if (typeof renderSalaryUI === 'function') renderSalaryUI(false); else window.LumenViewNomina?.renderSalaryUI?.(false);

        if (typeof syncUserUI === 'function') syncUserUI(); else window.LumenAppAuthModals?.syncUserUI?.();
        window.LumenViewPerfil?.syncProfileAccountUI?.();
        window.renderTripModeBanner?.();
        window.updateDashboard?.();
    };

    const isUserEditingModalNow = () => {
        const ae = document.activeElement;
        const typing = Boolean(ae && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName));
        const txOpen = !document.getElementById('transaction-modal')?.classList.contains('hidden');
        return typing || txOpen;
    };

    const applyIncomingSnapshot = (snap) => {
        if (!snap || typeof snap.entries !== 'object') return;
        globalThis.__lumenPcRamStore?.hydrate({
            ...snap.entries,
            myFinancesTermsAcceptedVersion: '2.3.2',
            myFinancesLastSeenVersion: '2.3.2',
            myFinancesCoachmarksDone: 'true',
            lumen_lumi_release_v1: '1',
            lumen_release_lumi_v1: '1'
        });
        knownRevision = Number(snap.revision) || knownRevision;
        refreshAllClientViews();
        lockDownSecurityPinFormOnPc();
    };

    const flushDirtyPush = async () => {
        if (sessionTerminated || !sessionId || dirtyKeys.size === 0) return;
        const keysPayload = {};
        dirtyKeys.forEach((k) => { keysPayload[k] = globalThis.__lumenPcRamStore?.getRaw(k) ?? null; });
        dirtyKeys.clear();

        try {
            setTopPillStatus('Guardando en teléfono...');
            const res = await sendEncryptedAction({ action: 'push', baseRevision: knownRevision, keys: keysPayload });
            if (res?.conflict && res.entries) {
                if (isUserEditingModalNow()) pendingRemoteSnapshot = res;
                else applyIncomingSnapshot(res);
                window.showLumenToast?.('Se sincronizaron cambios recientes de tu teléfono', 'info');
            } else if (res?.ok && Number(res.revision) > 0) {
                knownRevision = Number(res.revision);
            }
            setTopPillStatus('Sincronizado en vivo');
        } catch (_) {
            if (!sessionTerminated) setTopPillStatus('Reconectando...');
        }
    };

    const scheduleOutboundPush = (key) => {
        if (sessionTerminated || !sessionId || !SYNCED_KEYS.has(key)) return;
        dirtyKeys.add(key);
        if (pushTimer) clearTimeout(pushTimer);
        pushTimer = setTimeout(flushDirtyPush, 160);
    };

    const pollFromPhone = async () => {
        if (sessionTerminated || !sessionId || dirtyKeys.size > 0) return;
        try {
            const res = await sendEncryptedAction({ action: 'poll', knownRevision });
            if (res?.ok && res.changed && res.entries) {
                if (isUserEditingModalNow()) pendingRemoteSnapshot = res;
                else applyIncomingSnapshot(res);
            }
            setTopPillStatus('Sincronizado en vivo');
        } catch (_) {
            if (!sessionTerminated) terminateClientSession('Se perdió la comunicación local con tu teléfono.');
        }
    };

    const registerProxiesForAttachmentsAndArchive = () => {
        const cryptoApi = window.LumenPcCrypto;
        globalThis.__lumenPcAttachmentBridge = Object.freeze({
            listAttachments: async () => {
                const res = await sendEncryptedAction({ action: 'att_list' });
                return Array.isArray(res?.items) ? res.items : [];
            },
            getAttachment: async (id) => {
                const res = await sendEncryptedAction({ action: 'att_get', id: String(id) });
                if (!res?.ok || !res.item || typeof res.item.dataB64 !== 'string') return null;
                const bytes = cryptoApi.fromB64(res.item.dataB64);
                const blob = new Blob([bytes], { type: res.item.mimeType || 'image/jpeg' });
                return { id: res.item.id, name: res.item.name, mimeType: res.item.mimeType, txId: res.item.txId, sizeBytes: res.item.sizeBytes || bytes.byteLength, createdAt: res.item.createdAt, blob };
            },
            putAttachment: async (id, blob, meta = {}) => {
                const ab = await blob.arrayBuffer();
                const res = await sendEncryptedAction({
                    action: 'att_put',
                    item: { id: String(id), name: meta.name || String(id), mimeType: blob.type || meta.mimeType || 'image/jpeg', txId: meta.txId ? String(meta.txId) : null, createdAt: Number(meta.createdAt) || Date.now(), dataB64: cryptoApi.toB64(new Uint8Array(ab)) }
                });
                if (!res?.ok) throw new Error('No se pudo enviar el comprobante al teléfono.');
                return true;
            },
            deleteAttachment: async (id) => { await sendEncryptedAction({ action: 'att_del', id: String(id) }); return true; },
            deleteAttachmentsByTxId: async (txId) => { await sendEncryptedAction({ action: 'att_del', txId: String(txId) }); return 1; }
        });

        globalThis.getArchivedTransactions = async (targetYear = null) => {
            const res = await sendEncryptedAction({ action: 'archive_get', targetYear });
            return Array.isArray(res?.items) ? res.items : [];
        };
    };

    const lockDownSecurityPinFormOnPc = () => {
        const pinForm = document.getElementById('profile-pin-form');
        if (!pinForm || pinForm.dataset.pcGuarded === '1') return;
        pinForm.dataset.pcGuarded = '1';
        const note = document.createElement('div');
        note.className = 'glass-sub-box';
        note.style.cssText = 'margin:0 0 10px 0; padding:10px 12px; font-size:0.75rem; color:var(--text-muted); line-height:1.4;';
        note.innerHTML = '<strong style="color:var(--text-main);">Protegido por la bóveda de tu teléfono:</strong> el PIN, la Clave Maestra y la biometría se gestionan directamente en tu celular. Este navegador opera solo en RAM sin guardar datos locales.';
        pinForm.prepend(note);
        pinForm.querySelectorAll('input, button, select').forEach((el) => { el.disabled = true; });
    };

    const mountDesktopConnectedBadge = () => {
        const rightSide = document.querySelector('.top-bar-row-main > .top-bar-side:last-child');
        if (rightSide && !document.getElementById('pc-client-live-bar')) {
            const wrap = document.createElement('div');
            wrap.id = 'pc-client-live-bar';
            wrap.style.cssText = 'display:inline-flex; align-items:center; gap:6px; margin-right:4px;';
            wrap.innerHTML = `
                <span id="pc-client-live-status" style="font-size:0.6875rem; font-weight:800; padding:4px 10px; border-radius:999px; background:var(--sem-income-soft); color:var(--sem-income); white-space:nowrap;">● Sincronizado en vivo</span>
                <button type="button" class="mini-action-btn" data-lumen-cmd="disconnectPcClientSession" data-lumen-args="[]" style="padding:4px 10px; font-size:0.6875rem; color:var(--sem-danger); font-weight:800;">Desconectar</button>
            `;
            rightSide.insertBefore(wrap, rightSide.firstChild);
        }
        const drBtn = document.getElementById('drawer-pc-bridge');
        if (drBtn) {
            drBtn.setAttribute('data-lumen-cmd', 'disconnectPcClientSession');
            const spanTxt = drBtn.querySelector('.drawer-item-left > span:last-child');
            if (spanTxt) spanTxt.textContent = 'Desconectar este PC';
        }
    };

    const setTopPillStatus = (txt) => {
        const el = document.getElementById('pc-client-live-status');
        if (el) el.textContent = txt.startsWith('●') ? txt : `● ${txt}`;
    };

    const terminateClientSession = (reasonText = 'Sesión finalizada.') => {
        if (sessionTerminated) return;
        sessionTerminated = true;
        if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; }
        if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
        window.LumenPcWebRtc?.close?.('CLIENT_CLOSED', false);
        if (sessionKey instanceof Uint8Array) { try { sessionKey.fill(0); } catch (_) {} }
        sessionKey = null; sessionId = ''; pendingRemoteSnapshot = null;
        globalThis.__lumenPcRamStore?.wipeAll();
        try { if (typeof financeData === 'object' && financeData) Object.keys(financeData).forEach((k) => delete financeData[k]); } catch (_) {}

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        document.body.innerHTML = `
            <div id="pc-bridge-closed-overlay" style="position:fixed; inset:0; background:var(--bg-canvas, #0B0F19); color:var(--text-main, #F8FAFC); display:flex; align-items:center; justify-content:center; padding:24px; z-index:99999;">
                <div style="width:100%; max-width:410px; background:var(--surface-card, #131722); border:1px solid var(--border-color, rgba(255,255,255,0.1)); border-radius:24px; padding:26px 22px; text-align:center;">
                    <strong style="display:block; font-size:1.125rem; font-weight:800; margin-bottom:6px;">Sesión de Lumen en PC cerrada</strong>
                    <p style="font-size:0.8125rem; color:var(--text-muted, #94A3B8); line-height:1.45; margin-bottom:16px;">${esc(reasonText)}<br><b>0 datos</b> quedaron guardados en este computador.</p>
                    <button type="button" id="btn-pc-client-reconnect" class="btn btn-primary" style="width:100%;">Volver a conectar</button>
                </div>
            </div>
        `;
        document.getElementById('btn-pc-client-reconnect')?.addEventListener('click', () => window.location.reload());
    };

    window.disconnectPcClientSession = async () => {
        if (sessionId && sessionKey && !sessionTerminated) {
            try { await sendEncryptedAction({ action: 'disconnect' }); } catch (_) {}
        }
        terminateClientSession('Te desconectaste de forma segura.');
    };

    const mountPairingOverlay = () => {
        const isWebRtc = globalThis.LUMEN_PC_TRANSPORT === 'webrtc';
        const canCam = isWebRtc && Boolean(window.LumenPcWebRtc?.isQrCameraSupported?.());
        const ov = document.createElement('div');
        ov.id = 'pc-bridge-pairing-overlay';
        ov.style.cssText = 'position:fixed; inset:0; z-index:99999; background:var(--bg-canvas, #F8FAFC); display:flex; align-items:center; justify-content:center; padding:20px; overflow-y:auto;';
        ov.innerHTML = `
            <div class="auth-card" style="max-width:435px; width:100%; padding:24px 22px; border-radius:24px; background:var(--surface-card); border:1px solid var(--border-color); text-align:center;">
                <div style="display:inline-flex; align-items:center; gap:9px; margin-bottom:8px;">
                    <svg width="28" height="28" viewBox="0 0 100 100" fill="none" aria-hidden="true">
                        <path d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="var(--accent)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    <strong style="font-size:1.3125rem; font-weight:800; letter-spacing:-0.4px; color:var(--text-main);">Lumen en PC</strong>
                </div>
                ${isWebRtc ? `
                <div id="pc-webrtc-step-box" style="text-align:center; margin-bottom:10px;">
                    <p style="font-size:0.7812rem; color:var(--text-muted); line-height:1.42; margin:0 0 12px 0;">
                        En tu <b>iPhone / iPad</b> abre Lumen, entra a <b>Menú › Lumen en PC</b> y toca <b>Escanear QR del PC</b> (no uses la app Cámara de iOS).
                    </p>
                    <div id="pc-webrtc-qr-slot" style="min-height:168px; display:flex; align-items:center; justify-content:center; margin-bottom:10px; padding:10px; border-radius:16px; background:var(--surface-subtle); border:1px solid var(--border-color);">
                        <small style="font-size:0.75rem; color:var(--text-muted);">Preparando código QR local...</small>
                    </div>
                    <div style="display:grid; grid-template-columns:${canCam ? '1fr 1fr' : '1fr'}; gap:8px; margin-bottom:8px;">
                        ${canCam ? `<button type="button" id="btn-pc-webrtc-scan-ans" class="btn btn-primary" style="padding:10px; font-size:0.7812rem;">Escanear QR del iPhone</button>` : ''}
                        <button type="button" id="btn-pc-webrtc-paste-ans" class="btn ${canCam ? 'btn-secondary' : 'btn-primary'}" style="padding:10px; font-size:0.7812rem;">Pegar respuesta</button>
                    </div>
                    <small id="pc-webrtc-step-err" class="hidden" style="display:block; color:var(--sem-danger); font-size:0.7188rem; font-weight:700; margin-bottom:8px;"></small>
                    <details id="pc-webrtc-manual-details" style="text-align:left; margin-top:6px;">
                        <summary style="font-size:0.7188rem; font-weight:700; color:var(--text-muted); cursor:pointer; text-align:center;">¿Sin cámara? Copiar o pegar código manual</summary>
                        <div style="margin-top:8px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                                <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted);">1. Oferta de este PC</small>
                                <button type="button" id="btn-pc-webrtc-copy-offer" class="mini-action-btn" style="padding:2px 8px; font-size:0.6562rem; color:var(--accent); font-weight:800;">Copiar oferta</button>
                            </div>
                            <textarea id="pc-webrtc-offer-out" readonly rows="2" style="width:100%; font-family:monospace; font-size:max(16px, 1rem) !important; padding:7px; border-radius:9px; border:1px solid var(--border-color); background:var(--surface-subtle); color:var(--text-muted); resize:none; margin-bottom:7px;"></textarea>
                            <textarea id="pc-webrtc-answer-in" rows="2" placeholder="2. Pega aquí la respuesta LW2:... o LW1:... del iPhone" style="width:100%; font-family:monospace; font-size:max(16px, 1rem) !important; padding:7px; border-radius:9px; border:1px solid var(--border-color); background:var(--surface-subtle); color:var(--text-main); resize:none; margin-bottom:7px;"></textarea>
                            <button type="button" id="btn-pc-webrtc-connect" class="btn btn-secondary" style="width:100%; font-size:0.7812rem;">Abrir túnel con código pegado</button>
                        </div>
                    </details>
                </div>` : ''}
                <p id="pc-bridge-code-lead" class="${isWebRtc ? 'hidden' : ''}" style="font-size:0.8125rem; color:var(--text-muted); line-height:1.45; margin-bottom:14px;">
                    Ingresa el código temporal de <b>6 dígitos</b> que muestra Lumen en tu teléfono para sincronizar en vivo.
                </p>
                <form id="pc-bridge-pair-form" class="${isWebRtc ? 'hidden' : ''}" autocomplete="off">
                    <input type="text" id="pc-bridge-code-input" inputmode="numeric" maxlength="7" placeholder="000 000" autofocus
                        style="width:100%; text-align:center; font-size:1.625rem !important; font-weight:800; letter-spacing:4px; padding:12px; border-radius:14px; border:1.5px solid var(--border-color); background:var(--surface-subtle); color:var(--text-main); margin-bottom:10px; font-variant-numeric:tabular-nums;">
                    <small id="pc-bridge-pair-error" class="hidden" style="display:block; color:var(--sem-danger); font-size:0.75rem; font-weight:700; margin-bottom:10px;"></small>
                    <button type="submit" id="btn-pc-bridge-pair-submit" class="btn btn-primary" style="width:100%;">Conectar de forma segura</button>
                </form>
                <small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:12px; line-height:1.35;">
                    Túnel directo teléfono ↔ navegador (X25519 · 256-bit).<br>Cero servidores externos · Cero datos guardados en este PC.
                </small>
            </div>
        `;
        document.body.appendChild(ov);

        const inp = ov.querySelector('#pc-bridge-code-input');
        const errEl = ov.querySelector('#pc-bridge-pair-error');
        const btn = ov.querySelector('#btn-pc-bridge-pair-submit');

        if (isWebRtc && window.LumenPcWebRtc) {
            const qrSlot = ov.querySelector('#pc-webrtc-qr-slot');
            const offerOut = ov.querySelector('#pc-webrtc-offer-out');
            const answerIn = ov.querySelector('#pc-webrtc-answer-in');
            const stepErr = ov.querySelector('#pc-webrtc-step-err');
            const connBtn = ov.querySelector('#btn-pc-webrtc-connect');
            const copyBtn = ov.querySelector('#btn-pc-webrtc-copy-offer');
            const scanBtn = ov.querySelector('#btn-pc-webrtc-scan-ans');
            const pasteBtn = ov.querySelector('#btn-pc-webrtc-paste-ans');
            const stepBox = ov.querySelector('#pc-webrtc-step-box');
            const codeLead = ov.querySelector('#pc-bridge-code-lead');
            const pairForm = ov.querySelector('#pc-bridge-pair-form');

            let connectWatchdog = null;
            let isApplyingAnswer = false;
            const clearConnectWatchdog = () => {
                if (connectWatchdog) {
                    clearTimeout(connectWatchdog);
                    connectWatchdog = null;
                }
            };
            const setStepButtonsDisabled = (disabled) => {
                if (scanBtn) scanBtn.disabled = disabled;
                if (pasteBtn) pasteBtn.disabled = disabled;
                if (connBtn) connBtn.disabled = disabled;
            };

            const startFreshOffer = (noticeMsg = '') => {
                clearConnectWatchdog();
                isApplyingAnswer = false;
                setStepButtonsDisabled(false);
                if (answerIn) answerIn.value = '';
                if (noticeMsg && stepErr) {
                    stepErr.textContent = noticeMsg;
                    stepErr.classList.remove('hidden');
                } else {
                    stepErr?.classList.add('hidden');
                }
                if (qrSlot) {
                    qrSlot.innerHTML = `<small style="font-size:0.75rem; color:var(--text-muted);">Generando código QR local...</small>`;
                }

                window.LumenPcWebRtc.createClientOffer({
                    onOpen: () => {
                        clearConnectWatchdog();
                        isApplyingAnswer = false;
                        stepBox?.classList.add('hidden');
                        codeLead?.classList.remove('hidden');
                        pairForm?.classList.remove('hidden');
                        inp?.focus?.();
                    },
                    onDisconnect: (reason) => {
                        clearConnectWatchdog();
                        if (!sessionTerminated) terminateClientSession(reason);
                    },
                    onRemoteRevision: () => { pollFromPhone(); },
                    onAutoLocalAnswer: (ansTok) => { applyAnswerToken(ansTok); }
                }).then((offerToken) => {
                    if (offerOut) offerOut.value = offerToken;
                    const qrBuilder = window.LumenPcWebRtc?.buildQrSvg || window.LumenPcCrypto?.buildQrSvg;
                    const qrHtml = qrBuilder ? qrBuilder(offerToken, 176) : '';
                    if (qrSlot) {
                        qrSlot.innerHTML = qrHtml
                            ? `<div style="display:flex; flex-direction:column; align-items:center; gap:5px;">${qrHtml}<small style="font-size:0.6562rem; font-weight:700; color:var(--text-muted);">1. Escanéalo dentro de Lumen (Menú › Lumen en PC)</small></div>`
                            : `<small style="font-size:0.75rem; color:var(--text-muted);">Usa "Copiar oferta" o AirDrop abajo para enviar el enlace a tu iPhone.</small>`;
                    }
                }).catch((err) => {
                    if (stepErr) { stepErr.textContent = err?.message || 'No se pudo iniciar WebRTC local.'; stepErr.classList.remove('hidden'); }
                });
            };

            const showConnectingFeedback = () => {
                setStepButtonsDisabled(true);
                if (qrSlot) {
                    qrSlot.innerHTML = `
                        <div style="display:flex; flex-direction:column; align-items:center; gap:8px; padding:14px 8px;">
                            <strong style="font-size:0.8438rem; color:var(--accent);">Conectando con tu iPhone por Wi-Fi...</strong>
                            <small style="font-size:0.7188rem; color:var(--text-muted); line-height:1.4; max-width:290px;">
                                Mantén Lumen abierta en pantalla en tu iPhone mientras se abre el túnel directo (1 a 8 s).
                            </small>
                            <button type="button" id="btn-pc-webrtc-reset-qr" class="mini-action-btn" style="margin-top:4px; padding:5px 11px; font-size:0.6875rem; font-weight:800;">↻ Cancelar y generar nuevo QR</button>
                        </div>
                    `;
                    qrSlot.querySelector('#btn-pc-webrtc-reset-qr')?.addEventListener('click', () => {
                        startFreshOffer('');
                    });
                }
                clearConnectWatchdog();
                connectWatchdog = setTimeout(() => {
                    if (!window.LumenPcWebRtc?.isConnected?.()) {
                        startFreshOffer('No hubo respuesta directa en la red local. Verifica que tu iPhone y este PC estén en el mismo Wi-Fi (sin VPN ni red de invitados) y escanea este nuevo QR.');
                    }
                }, 10000);
            };

            const applyAnswerToken = async (rawAns) => {
                if (isApplyingAnswer) return;
                const clean = window.LumenPcWebRtc.extractCleanSignalToken(rawAns);
                if (!clean) {
                    if (stepErr) { stepErr.textContent = 'Escanea o pega la respuesta generada en tu teléfono.'; stepErr.classList.remove('hidden'); }
                    return;
                }
                stepErr?.classList.add('hidden');
                isApplyingAnswer = true;
                try {
                    const res = await window.LumenPcWebRtc.acceptHostAnswer(clean);
                    if (res?.status === 'already_open') {
                        clearConnectWatchdog();
                        stepBox?.classList.add('hidden');
                        codeLead?.classList.remove('hidden');
                        pairForm?.classList.remove('hidden');
                        inp?.focus?.();
                        return;
                    }
                    showConnectingFeedback();
                } catch (err) {
                    setStepButtonsDisabled(false);
                    const msg = String(err?.message || '');
                    if (err?.code === 'OFFER_ALREADY_USED' || /wrong state:\s*stable/i.test(msg)) {
                        startFreshOffer('La oferta anterior ya había sido usada. Escanea este nuevo QR desde tu iPhone.');
                        return;
                    }
                    if (stepErr) { stepErr.textContent = msg || 'Respuesta inválida o cortada.'; stepErr.classList.remove('hidden'); }
                } finally {
                    isApplyingAnswer = false;
                }
            };

            startFreshOffer('');

            scanBtn?.addEventListener('click', () => {
                window.LumenPcWebRtc.openQrCameraScanner({
                    title: 'Escanear QR de tu iPhone',
                    subtitle: 'Acerca la pantalla de tu iPhone a la cámara de este PC',
                    preferFrontCamera: true,
                    onDetect: (tok) => { applyAnswerToken(tok); }
                });
            });

            pasteBtn?.addEventListener('click', async () => {
                try {
                    const clip = await navigator.clipboard.readText();
                    const tok = window.LumenPcWebRtc.extractCleanSignalToken(clip);
                    if (/^LW[012]:/.test(tok)) {
                        await applyAnswerToken(tok);
                    } else {
                        const det = ov.querySelector('#pc-webrtc-manual-details');
                        if (det) det.open = true;
                        answerIn?.focus();
                    }
                } catch (_) {
                    const det = ov.querySelector('#pc-webrtc-manual-details');
                    if (det) det.open = true;
                    answerIn?.focus();
                }
            });

            copyBtn?.addEventListener('click', async () => {
                const txt = offerOut?.value || '';
                if (!txt) return;
                try {
                    await navigator.clipboard.writeText(txt);
                    copyBtn.textContent = '¡Copiado!';
                    setTimeout(() => { copyBtn.textContent = 'Copiar oferta'; }, 1600);
                } catch (_) { offerOut?.select?.(); }
            });

            connBtn?.addEventListener('click', () => applyAnswerToken(answerIn?.value || ''));
        }

        inp?.addEventListener('input', () => {
            const digits = inp.value.replace(/\D/g, '').slice(0, 6);
            inp.value = digits.length > 3 ? `${digits.slice(0, 3)} ${digits.slice(3)}` : digits;
            errEl?.classList.add('hidden');
        });

        ov.querySelector('#pc-bridge-pair-form')?.addEventListener('submit', async (ev) => {
            ev.preventDefault();
            const code6 = String(inp?.value || '').replace(/\D/g, '');
            if (code6.length !== 6) {
                if (errEl) { errEl.textContent = 'Ingresa los 6 dígitos del código.'; errEl.classList.remove('hidden'); }
                return;
            }

            if (btn) { btn.disabled = true; btn.textContent = 'Sincronizando bóveda...'; }
            const cryptoApi = window.LumenPcCrypto;
            let clientKp = null;

            try {
                clientKp = cryptoApi.generateX25519KeyPair();
                const clientNonce = cryptoApi.randomBytes(16);
                const clientPubB64 = cryptoApi.toB64(clientKp.publicKey);
                const clientNonceB64 = cryptoApi.toB64(clientNonce);

                const hello = await postBridgeRpc({ op: 'hello', clientPub: clientPubB64, clientNonce: clientNonceB64 });
                if (!hello.data?.ok) {
                    throw new Error(hello.data?.error === 'VAULT_LOCKED' ? 'Desbloquea primero Lumen en tu teléfono.' : 'No se pudo iniciar el saludo seguro.');
                }

                const { challengeId, hostPub, hostNonce } = hello.data;
                const shared = cryptoApi.computeX25519Shared(clientKp.privateKey, cryptoApi.fromB64(hostPub));
                const derived = cryptoApi.deriveHandshakeKeys({ sharedSecret: shared, code6, challengeId, clientPubB64, hostPubB64: hostPub, clientNonceB64, hostNonceB64: hostNonce });
                shared.fill(0);

                const auth = await postBridgeRpc({ op: 'auth', challengeId, proof: derived.clientProofB64 });
                if (!auth.data?.ok) {
                    derived.sessionKey.fill(0);
                    if (auth.data?.error === 'CODE_ROTATED') throw new Error(auth.data.message || 'Se generó un nuevo código en tu teléfono.');
                    if (auth.data?.error === 'INVALID_CODE') {
                        const rem = Number(auth.data.remainingAttempts) || 0;
                        throw new Error(`Código incorrecto (${rem} ${rem === 1 ? 'intento restante' : 'intentos restantes'}).`);
                    }
                    throw new Error('No se pudo autenticar la sesión.');
                }

                const hostOk = cryptoApi.ctEqual(cryptoApi.fromB64(auth.data.hostProof), cryptoApi.fromB64(derived.hostProofB64));
                if (!hostOk) {
                    derived.sessionKey.fill(0);
                    throw new Error('Verificación mutua del teléfono rechazada.');
                }

                const initSnap = cryptoApi.decryptAeadJson(derived.sessionKey, auth.data.cipher, `${auth.data.sessionId}|init|1`);

                sessionId = auth.data.sessionId;
                sessionKey = derived.sessionKey;
                seqOut = 1;
                lastHostSeq = 1;

                registerProxiesForAttachmentsAndArchive();
                applyIncomingSnapshot(initSnap);

                document.getElementById('lumen-pc-preauth-style')?.remove();
                ov.remove();
                mountDesktopConnectedBadge();

                // Re-render en el siguiente frame tras quitar visibility:hidden para ajustar tamaños de fuentes Hero y gráficas
                requestAnimationFrame(() => { refreshAllClientViews(); });

                globalThis.__lumenPcRamStore?.subscribe((k) => scheduleOutboundPush(k));
                pollTimer = setInterval(pollFromPhone, 2200);
                window.addEventListener('focus', () => { pollFromPhone(); });

                document.addEventListener('click', () => {
                    if (pendingRemoteSnapshot && !isUserEditingModalNow()) {
                        const snapToApply = pendingRemoteSnapshot;
                        pendingRemoteSnapshot = null;
                        applyIncomingSnapshot(snapToApply);
                    }
                });
            } catch (err) {
                if (errEl) { errEl.textContent = err?.message || 'Error al conectar con el teléfono.'; errEl.classList.remove('hidden'); }
                if (btn) { btn.disabled = false; btn.textContent = 'Conectar de forma segura'; }
                inp?.select?.();
            } finally {
                if (clientKp?.privateKey) clientKp.privateKey.fill(0);
            }
        });
    };

    window.addEventListener('pagehide', () => {
        if (sessionKey instanceof Uint8Array) { try { sessionKey.fill(0); } catch (_) {} }
        globalThis.__lumenPcRamStore?.wipeAll();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountPairingOverlay, { once: true });
    } else {
        mountPairingOverlay();
    }
})();