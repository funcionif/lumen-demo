// ============================================================
// JS/PC-BRIDGE-BOOT.JS — AISLAMIENTO RAM-ONLY EN NAVEGADOR PC
// Se ejecuta antes de security.js cuando index.html opera como
// receptor de Lumen en PC (HTTP LAN Android o WebRTC P2P iOS).
// ============================================================
(function () {
    'use strict';
    if (globalThis.__lumenPcBootInitialized) return;
    const isMetaClient = Boolean(document.querySelector('meta[name="lumen-pc-client"][content="1"]'));
    const isMetaWebRtc = Boolean(document.querySelector('meta[name="lumen-pc-webrtc"][content="1"]'));
    const isDemoPage = Boolean(globalThis.LUMEN_IS_WEB_DEMO || document.querySelector('script[src*="demo-data.js"]'));
    let isWebRtcQuery = false;
    try {
        isWebRtcQuery = !isDemoPage
            && !globalThis.Capacitor?.isNativePlatform?.()
            && new URLSearchParams(globalThis.location?.search || '').get('pc') === 'webrtc';
    } catch (_) {}

    if (!isMetaClient && !isMetaWebRtc && !isWebRtcQuery) return;

    globalThis.__lumenPcBootInitialized = true;
    globalThis.LUMEN_IS_PC_CLIENT = true;
    globalThis.LUMEN_PC_TRANSPORT = isMetaClient ? 'http' : 'webrtc';

    const ramLocal = new Map();
    const ramSession = new Map();
    const subscribers = new Set();
    let hydrating = false;

    // Semillas en RAM para evitar pantallas de bienvenida o avisos legales antes de hidratar
    ramLocal.set('myFinancesAuth', JSON.stringify({ name: 'Lumen en PC', pinEnabled: false }));
    ramLocal.set('myFinancesTermsAcceptedVersion', '2.3.2');
    ramLocal.set('myFinancesLastSeenVersion', '2.3.2');
    ramLocal.set('myFinancesCoachmarksDone', 'true');
    ramLocal.set('lumen_lumi_release_v1', '1');
    ramLocal.set('lumen_release_lumi_v1', '1');

    const pickMap = (target) => (target === globalThis.sessionStorage ? ramSession : ramLocal);

    const notifyMutation = (key, value) => {
        if (hydrating) return;
        subscribers.forEach((fn) => {
            try { fn(key, value); } catch (_) {}
        });
    };

    Storage.prototype.getItem = function (key) {
        const m = pickMap(this);
        const k = String(key ?? '');
        return m.has(k) ? m.get(k) : null;
    };

    Storage.prototype.setItem = function (key, value) {
        const m = pickMap(this);
        const k = String(key ?? '');
        const v = String(value ?? '');
        const prev = m.get(k);
        m.set(k, v);
        if (m === ramLocal && prev !== v) {
            notifyMutation(k, v);
        }
    };

    Storage.prototype.removeItem = function (key) {
        const m = pickMap(this);
        const k = String(key ?? '');
        const existed = m.delete(k);
        if (m === ramLocal && existed) {
            notifyMutation(k, null);
        }
    };

    Storage.prototype.clear = function () {
        const m = pickMap(this);
        m.clear();
        if (m === ramLocal) notifyMutation('*', null);
    };

    Storage.prototype.key = function (index) {
        const keys = Array.from(pickMap(this).keys());
        return keys[index] ?? null;
    };

    try {
        Object.defineProperty(Storage.prototype, 'length', {
            configurable: true,
            get: function () {
                return pickMap(this).size;
            }
        });
    } catch (_) {}

    try {
        if (navigator.serviceWorker) {
            navigator.serviceWorker.register = () => Promise.resolve({
                installing: null,
                waiting: null,
                active: null,
                addEventListener: () => {},
                update: () => Promise.resolve()
            });
        }
    } catch (_) {}

    const preAuthStyle = document.createElement('style');
    preAuthStyle.id = 'lumen-pc-preauth-style';
    preAuthStyle.textContent = 'body > *:not(#pc-bridge-pairing-overlay):not(#pc-bridge-closed-overlay):not(#lumen-qr-scan-modal) { visibility: hidden !important; pointer-events: none !important; }';
    document.head.appendChild(preAuthStyle);

    globalThis.__lumenPcRamStore = Object.freeze({
        isHydrating: () => hydrating,
        hydrate: (entriesObj = {}) => {
            hydrating = true;
            try {
                Object.keys(entriesObj || {}).forEach((k) => {
                    const val = entriesObj[k];
                    if (val === null || val === undefined) {
                        ramLocal.delete(k);
                        try { globalThis.localStorage.removeItem(k); } catch (_) {}
                    } else {
                        const strVal = typeof val === 'string' ? val : JSON.stringify(val);
                        ramLocal.set(k, strVal);
                        try { globalThis.localStorage.setItem(k, strVal); } catch (_) {}
                    }
                });
            } finally {
                hydrating = false;
            }
        },
        getRaw: (key) => (ramLocal.has(String(key)) ? ramLocal.get(String(key)) : null),
        subscribe: (fn) => {
            if (typeof fn === 'function') subscribers.add(fn);
            return () => subscribers.delete(fn);
        },
        wipeAll: () => {
            hydrating = true;
            ramLocal.clear();
            ramSession.clear();
            subscribers.clear();
        }
    });
})();