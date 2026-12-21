// ============================================================
// JS/PC-BRIDGE-WEBRTC.JS — TRANSPORTE P2P SIN SERVIDOR (iOS PWA)
// SDP binario ultracompacto LW2 (~100 chars para QR vectorial),
// escáner QR con cámara, auto-enlace local BroadcastChannel,
// fragmentación 14 KB, Wake Lock y heartbeat Fail-Closed.
// ============================================================
(function () {
    'use strict';
    if (globalThis.LumenPcWebRtc) return;

    const CHUNK_SIZE = 14000;
    const MAX_MSG_CHARS = 12 * 1024 * 1024;
    const RPC_TIMEOUT_MS = 25000;
    const HB_INTERVAL_MS = 4000;
    const HB_WATCHDOG_MS = 13000;
    const LOCAL_BC_NAME = 'lumen_webrtc_local_v1';

    let pc = null;
    let dc = null;
    let role = '';
    let wakeLockSentinel = null;
    let hbTimer = null;
    let watchdogTimer = null;
    let lastRxAt = 0;
    let reqCounter = 0;
    let hostRpcHandler = null;
    let listeners = { onOpen: null, onDisconnect: null, onRemoteRevision: null };
    let localBc = null;
    let latestLocalOfferOnBus = '';
    let lastAcceptedAnswerToken = '';

    const pendingReqs = new Map();
    const rxBuffers = new Map();

    const isSupported = () => typeof RTCPeerConnection === 'function';
    const isQrCameraSupported = () => Boolean(
        (typeof BarcodeDetector === 'function' || typeof globalThis.jsQR === 'function')
        && navigator.mediaDevices
        && typeof navigator.mediaDevices.getUserMedia === 'function'
    );

    const detectBridgePlatform = () => {
        const capPlat = globalThis.Capacitor?.getPlatform?.() || '';
        if (capPlat === 'android' && globalThis.Capacitor?.Plugins?.LumenPcBridge) {
            return { kind: 'android-native', label: 'Android', isStandalonePwa: true };
        }
        const ua = navigator.userAgent || '';
        const isIpadTouch = navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1;
        const isIos = /iPhone|iPad|iPod/i.test(ua) || isIpadTouch;
        const isStandalone = Boolean(
            navigator.standalone === true
            || globalThis.matchMedia?.('(display-mode: standalone)')?.matches
        );
        if (isIos) {
            return { kind: 'ios', label: /iPad/i.test(ua) || isIpadTouch ? 'iPad (iOS)' : 'iPhone (iOS)', isStandalonePwa: isStandalone };
        }
        if (/Android/i.test(ua)) {
            return { kind: 'android-web', label: 'Navegador Android', isStandalonePwa: isStandalone };
        }
        return { kind: 'desktop-web', label: 'Computador', isStandalonePwa: isStandalone };
    };

    const toB64Url = (u8) => {
        let bin = '';
        for (let i = 0; i < u8.length; i += 0x4000) {
            bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x4000));
        }
        return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };

    const fromB64Url = (str) => {
        const clean = String(str || '').trim().replace(/-/g, '+').replace(/_/g, '/');
        const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
        const bin = atob(clean + pad);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return out;
    };

    // Empaquetado binario LW2 (~75-95 bytes -> cabe en QR SVG local sin librerías)
    const tryPackBinaryLw2 = (desc) => {
        try {
            const sdp = String(desc?.sdp || '');
            const uM = /a=ice-ufrag:([^\r\n]+)/.exec(sdp);
            const pM = /a=ice-pwd:([^\r\n]+)/.exec(sdp);
            const fM = /a=fingerprint:sha-256\s+([0-9A-Fa-f:]+)/i.exec(sdp);
            const sM = /a=setup:([^\r\n]+)/.exec(sdp);
            const midM = /a=mid:([^\r\n]+)/.exec(sdp);
            const portM = /a=sctp-port:(\d+)/.exec(sdp) || /m=application\s+\d+\s+UDP\/DTLS\/SCTP\s+(\d+)/.exec(sdp);
            if (!uM || !pM || !fM) return '';

            const enc = new TextEncoder();
            const uBytes = enc.encode(uM[1].trim());
            const pBytes = enc.encode(pM[1].trim());
            const midBytes = enc.encode((midM ? midM[1].trim() : '0'));
            const fpHex = fM[1].replace(/:/g, '').trim();
            if (uBytes.length < 1 || uBytes.length > 31 || pBytes.length < 1 || pBytes.length > 63 || fpHex.length !== 64 || midBytes.length < 1 || midBytes.length > 15) {
                return '';
            }
            const fpBytes = new Uint8Array(32);
            for (let i = 0; i < 32; i++) fpBytes[i] = parseInt(fpHex.slice(i * 2, i * 2 + 2), 16);

            const setupStr = (sM ? sM[1].trim().toLowerCase() : (desc.type === 'answer' ? 'active' : 'actpass'));
            const setupCode = setupStr === 'active' ? 1 : (setupStr === 'passive' ? 2 : 0);
            const sctpPort = Math.min(65535, Math.max(1, parseInt(portM ? portM[1] : '5000', 10) || 5000));

            const scoredCands = [];
            const seenEndpoints = new Set();
            const candLines = sdp.split(/\r?\n/).filter((l) => l.startsWith('a=candidate:') && /\budp\b/i.test(l) && /\styp\s+(?:host|srflx)\b/i.test(l));
            for (const line of candLines) {
                const parts = line.trim().split(/\s+/);
                if (parts.length < 8) continue;
                const addr = parts[4];
                const port = parseInt(parts[5], 10);
                if (!Number.isFinite(port) || port <= 0 || port > 65535) continue;
                const epKey = `${addr.toLowerCase()}:${port}`;
                if (seenEndpoints.has(epKey)) continue;
                seenEndpoints.add(epKey);

                const ip4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(addr);
                if (ip4) {
                    const o1 = Number(ip4[1]) & 255;
                    const o2 = Number(ip4[2]) & 255;
                    const o3 = Number(ip4[3]) & 255;
                    const o4 = Number(ip4[4]) & 255;
                    if (o1 === 0 || o1 === 127) continue;
                    if (o1 === 169 && o2 === 254) continue;
                    if (o1 === 100 && o2 >= 64 && o2 <= 127) continue;

                    let score = 60;
                    if (o1 === 192 && o2 === 168) {
                        score = (o3 === 56 || o3 === 137) ? 52 : 100;
                    } else if (o1 === 10) {
                        score = 85;
                    } else if (o1 === 172 && o2 >= 16 && o2 <= 31) {
                        score = (o4 === 1) ? 45 : 75;
                    }
                    const b = new Uint8Array([1, o1, o2, o3, o4, (port >>> 8) & 255, port & 255]);
                    scoredCands.push({ score, idx: scoredCands.length, bytes: b });
                } else {
                    const mdns = /^([0-9a-fA-F]{8})-([0-9a-fA-F]{4})-([0-9a-fA-F]{4})-([0-9a-fA-F]{4})-([0-9a-fA-F]{12})\.local$/i.exec(addr);
                    if (mdns) {
                        const hex32 = mdns.slice(1).join('');
                        const b = new Uint8Array(19);
                        b[0] = 2;
                        for (let i = 0; i < 16; i++) b[1 + i] = parseInt(hex32.slice(i * 2, i * 2 + 2), 16);
                        b[17] = (port >>> 8) & 255;
                        b[18] = port & 255;
                        scoredCands.push({ score: 40, idx: scoredCands.length, bytes: b });
                    }
                }
            }
            scoredCands.sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
            const chosen = scoredCands.slice(0, 4).map((item) => item.bytes);
            if (chosen.length === 0) return '';

            const candLen = chosen.reduce((s, c) => s + c.length, 0);
            const totalLen = 1 + uBytes.length + 1 + pBytes.length + 32 + 2 + 1 + midBytes.length + candLen;
            const out = new Uint8Array(totalLen);
            let o = 0;
            out[o++] = (desc.type === 'answer' ? 0x80 : 0x00) | ((setupCode & 0x03) << 5) | (uBytes.length & 0x1F);
            out.set(uBytes, o); o += uBytes.length;
            out[o++] = pBytes.length & 0x7F;
            out.set(pBytes, o); o += pBytes.length;
            out.set(fpBytes, o); o += 32;
            out[o++] = (sctpPort >>> 8) & 255;
            out[o++] = sctpPort & 255;
            out[o++] = ((chosen.length & 0x07) << 4) | (midBytes.length & 0x0F);
            out.set(midBytes, o); o += midBytes.length;
            chosen.forEach((c) => { out.set(c, o); o += c.length; });

            return 'LW2:' + toB64Url(out);
        } catch (_) {
            return '';
        }
    };

    const unpackBinaryLw2 = (b64Body) => {
        const buf = fromB64Url(b64Body);
        const dec = new TextDecoder();
        let o = 0;
        const head = buf[o++];
        const isAnswer = Boolean(head & 0x80);
        const setupCode = (head >>> 5) & 0x03;
        const uLen = head & 0x1F;
        const ufrag = dec.decode(buf.subarray(o, o + uLen)); o += uLen;
        const pLen = buf[o++] & 0x7F;
        const pwd = dec.decode(buf.subarray(o, o + pLen)); o += pLen;
        const fpParts = [];
        for (let i = 0; i < 32; i++) fpParts.push(buf[o++].toString(16).padStart(2, '0').toUpperCase());
        const sctpPort = (buf[o++] << 8) | buf[o++];
        const cm = buf[o++];
        const candCount = (cm >>> 4) & 0x07;
        const midLen = cm & 0x0F;
        const mid = dec.decode(buf.subarray(o, o + midLen)) || '0'; o += midLen;

        const candLines = [];
        for (let idx = 0; idx < candCount && o < buf.length; idx++) {
            const kind = buf[o++];
            let addr = '';
            let port = 0;
            if (kind === 1 && o + 6 <= buf.length) {
                addr = `${buf[o]}.${buf[o + 1]}.${buf[o + 2]}.${buf[o + 3]}`;
                o += 4;
                port = (buf[o++] << 8) | buf[o++];
            } else if (kind === 2 && o + 18 <= buf.length) {
                const h = Array.from(buf.subarray(o, o + 16)).map((b) => b.toString(16).padStart(2, '0')).join('');
                o += 16;
                addr = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}.local`;
                port = (buf[o++] << 8) | buf[o++];
            } else {
                break;
            }
            const prio = 2122260223 - idx * 100;
            candLines.push(`a=candidate:${idx + 1} 1 udp ${prio} ${addr} ${port} typ host generation 0`);
        }

        const setupStr = setupCode === 1 ? 'active' : (setupCode === 2 ? 'passive' : 'actpass');
        const sdpLines = [
            'v=0',
            'o=- 4611731400430051336 2 IN IP4 127.0.0.1',
            's=-',
            't=0 0',
            `a=group:BUNDLE ${mid}`,
            'a=msid-semantic: WMS',
            'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
            'c=IN IP4 0.0.0.0',
            `a=ice-ufrag:${ufrag}`,
            `a=ice-pwd:${pwd}`,
            `a=fingerprint:sha-256 ${fpParts.join(':')}`,
            `a=setup:${setupStr}`,
            `a=mid:${mid}`,
            `a=sctp-port:${sctpPort}`,
            'a=max-message-size:262144',
            ...candLines,
            ''
        ];
        return { type: isAnswer ? 'answer' : 'offer', sdp: sdpLines.join('\r\n') };
    };

    const trimSdpForLan = (rawSdp) => {
        const lines = String(rawSdp || '').split(/\r?\n/).filter(Boolean);
        const out = [];
        const candLines = [];
        for (const line of lines) {
            if (line.startsWith('a=candidate:')) {
                if (/\styp\s+(?:host|srflx)\b/i.test(line)) candLines.push(line);
                continue;
            }
            if (line.startsWith('a=extmap') || line.startsWith('a=msid-semantic')) continue;
            out.push(line);
        }
        candLines.sort((a, b) => {
            const score = (c) => (/\budp\b/i.test(c) ? 10 : 0) + (/\b(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(c) ? 20 : 0) + (/\.local\b/i.test(c) ? 5 : 0);
            return score(b) - score(a);
        });
        out.push(...candLines.slice(0, 6));
        return out.join('\r\n') + '\r\n';
    };

    const encodeSignalToken = async (desc) => {
        const lw2 = tryPackBinaryLw2(desc);
        if (lw2) return lw2;

        const payload = JSON.stringify({
            t: desc.type === 'answer' ? 'a' : 'o',
            s: trimSdpForLan(desc.sdp || '')
        });
        const rawBytes = new TextEncoder().encode(payload);
        if (typeof CompressionStream === 'function') {
            try {
                const cs = new CompressionStream('deflate-raw');
                const writer = cs.writable.getWriter();
                writer.write(rawBytes);
                writer.close();
                const compBuf = await new Response(cs.readable).arrayBuffer();
                return 'LW1:' + toB64Url(new Uint8Array(compBuf));
            } catch (_) {}
        }
        return 'LW0:' + toB64Url(rawBytes);
    };

    const extractCleanSignalToken = (rawInput) => {
        const str = String(rawInput || '').trim();
        const m = /(LW[012]:[A-Za-z0-9_-]+)/.exec(str.replace(/\s+/g, ''));
        return m ? m[1] : str.replace(/\s+/g, '');
    };

    const decodeSignalToken = async (rawToken) => {
        const clean = extractCleanSignalToken(rawToken);
        if (clean.startsWith('LW2:')) {
            return unpackBinaryLw2(clean.slice(4));
        }
        if (!clean.startsWith('LW1:') && !clean.startsWith('LW0:')) {
            throw new Error('Código inválido. Escanea el QR o copia el código completo desde el inicio (LW2: o LW1:).');
        }
        const bytes = fromB64Url(clean.slice(4));
        let jsonStr = '';
        if (clean.startsWith('LW1:')) {
            if (typeof DecompressionStream !== 'function') {
                throw new Error('Este navegador no soporta descompresión WebRTC.');
            }
            const ds = new DecompressionStream('deflate-raw');
            const writer = ds.writable.getWriter();
            writer.write(bytes);
            writer.close();
            const plainBuf = await new Response(ds.readable).arrayBuffer();
            jsonStr = new TextDecoder().decode(plainBuf);
        } else {
            jsonStr = new TextDecoder().decode(bytes);
        }
        const parsed = JSON.parse(jsonStr);
        if (!parsed || (parsed.t !== 'o' && parsed.t !== 'a') || typeof parsed.s !== 'string' || !parsed.s.includes('v=0')) {
            throw new Error('El código de conexión está cortado o incompleto.');
        }
        return { type: parsed.t === 'a' ? 'answer' : 'offer', sdp: parsed.s };
    };

    // Escáner QR con cámara local (0 dependencias externas)
    const openQrCameraScanner = ({ title = 'Escanear código QR', subtitle = 'Apunta la cámara al código QR de la otra pantalla', preferFrontCamera = false, onDetect }) => {
        return new Promise((resolve) => {
            if (!isQrCameraSupported()) {
                window.showLumenToast?.('Este navegador no tiene lector QR nativo habilitado; usa AirDrop o Pegar en 1 toque.', 'info');
                resolve(false);
                return;
            }
            document.getElementById('lumen-qr-scan-modal')?.remove();
            const modal = document.createElement('div');
            modal.id = 'lumen-qr-scan-modal';
            modal.style.cssText = 'position:fixed; inset:0; z-index:100020; background:rgba(11,15,25,0.82); display:flex; align-items:center; justify-content:center; padding:18px;';
            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            modal.innerHTML = `
                <div style="width:100%; max-width:390px; background:var(--surface-card, #131722); border:1px solid var(--border-color); border-radius:24px; padding:18px; text-align:center; color:var(--text-main);">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                        <strong style="font-size:0.9688rem; font-weight:800;">${esc(title)}</strong>
                        <button type="button" id="btn-close-lumen-qr-scan" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                    <small style="display:block; font-size:0.75rem; color:var(--text-muted); margin-bottom:12px;">${esc(subtitle)}</small>
                    <div style="position:relative; width:100%; aspect-ratio:1/1; border-radius:18px; overflow:hidden; background:#0B0F19; border:2px solid var(--accent);">
                        <video id="lumen-qr-video" autoplay playsinline muted style="width:100%; height:100%; object-fit:cover;"></video>
                    </div>
                    <small id="lumen-qr-scan-status" style="display:block; font-size:0.7188rem; color:var(--text-muted); margin-top:10px;">Iniciando cámara local...</small>
                </div>
            `;
            document.body.appendChild(modal);

            let stream = null;
            let stopped = false;
            let rafId = 0;

            const cleanup = (ok = false) => {
                if (stopped) return;
                stopped = true;
                if (rafId) cancelAnimationFrame(rafId);
                const activeStream = stream;
                stream = null;
                modal.remove();
                const releaseTracks = () => {
                    try { activeStream?.getTracks?.().forEach((t) => t.stop()); } catch (_) {}
                };
                if (ok) {
                    setTimeout(releaseTracks, 1600);
                } else {
                    releaseTracks();
                }
                resolve(ok);
            };

            modal.querySelector('#btn-close-lumen-qr-scan')?.addEventListener('click', () => cleanup(false));
            modal.addEventListener('click', (ev) => { if (ev.target === modal) cleanup(false); });

            (async () => {
                try {
                    let detector = null;
                    if (typeof BarcodeDetector === 'function') {
                        try {
                            detector = new BarcodeDetector({ formats: ['qr_code'] });
                        } catch (_) {
                            detector = null;
                        }
                    }
                    const useJsQr = !detector && typeof globalThis.jsQR === 'function';
                    if (!detector && !useJsQr) {
                        throw new Error('NO_QR_ENGINE');
                    }

                    const primaryConstraints = {
                        video: {
                            facingMode: preferFrontCamera ? 'user' : { ideal: 'environment' },
                            width: { ideal: 1280 },
                            height: { ideal: 720 }
                        },
                        audio: false
                    };
                    try {
                        stream = await navigator.mediaDevices.getUserMedia(primaryConstraints);
                    } catch (_) {
                        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
                    }

                    if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
                    const videoEl = modal.querySelector('#lumen-qr-video');
                    const stEl = modal.querySelector('#lumen-qr-scan-status');
                    if (videoEl) {
                        videoEl.setAttribute('playsinline', '');
                        videoEl.setAttribute('webkit-playsinline', '');
                        videoEl.muted = true;
                        videoEl.srcObject = stream;
                        await videoEl.play().catch(() => {});
                    }
                    if (stEl) stEl.textContent = 'Buscando código QR de Lumen...';

                    let scanCanvas = null;
                    let scanCtx = null;
                    let lastJsQrAt = 0;

                    const scanLoop = async () => {
                        if (stopped || !videoEl) return;
                        if (videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0) {
                            try {
                                if (detector) {
                                    const codes = await detector.detect(videoEl);
                                    for (const c of (codes || [])) {
                                        const tok = extractCleanSignalToken(c?.rawValue || '');
                                        if (/^LW[012]:/.test(tok)) {
                                            onDetect?.(tok);
                                            cleanup(true);
                                            return;
                                        }
                                    }
                                } else if (useJsQr) {
                                    const now = Date.now();
                                    if (now - lastJsQrAt >= 130) {
                                        lastJsQrAt = now;
                                        const maxSide = 640;
                                        const vw = videoEl.videoWidth;
                                        const vh = videoEl.videoHeight;
                                        const scale = Math.min(1, maxSide / Math.max(vw, vh));
                                        const cw = Math.max(160, Math.round(vw * scale));
                                        const ch = Math.max(160, Math.round(vh * scale));
                                        if (!scanCanvas) scanCanvas = document.createElement('canvas');
                                        if (scanCanvas.width !== cw || scanCanvas.height !== ch) {
                                            scanCanvas.width = cw;
                                            scanCanvas.height = ch;
                                            scanCtx = scanCanvas.getContext('2d', { willReadFrequently: true });
                                        }
                                        if (scanCtx) {
                                            scanCtx.drawImage(videoEl, 0, 0, cw, ch);
                                            const imgData = scanCtx.getImageData(0, 0, cw, ch);
                                            const hit = globalThis.jsQR(imgData.data, cw, ch, { inversionAttempts: 'attemptBoth' });
                                            if (hit && hit.data) {
                                                const tok = extractCleanSignalToken(hit.data);
                                                if (/^LW[012]:/.test(tok)) {
                                                    onDetect?.(tok);
                                                    cleanup(true);
                                                    return;
                                                }
                                            }
                                        }
                                    }
                                }
                            } catch (_) {}
                        }
                        rafId = requestAnimationFrame(scanLoop);
                    };
                    rafId = requestAnimationFrame(scanLoop);
                } catch (_) {
                    const stEl = modal.querySelector('#lumen-qr-scan-status');
                    if (stEl) stEl.textContent = 'No se pudo acceder a la cámara. Usa Copiar / AirDrop.';
                    setTimeout(() => cleanup(false), 1800);
                }
            })();
        });
    };

    // Bus local solo para pruebas en localhost (desactivado en Demo y en receptor dedicado Lumen-PC)
    const ensureLocalBus = (onBusMsg) => {
        if (typeof BroadcastChannel !== 'function') return null;
        if (globalThis.LUMEN_IS_WEB_DEMO) return null;
        if (document.querySelector?.('meta[name="lumen-pc-webrtc"][content="1"]')) return null;
        const host = globalThis.location?.hostname || '';
        if (!/^(?:localhost|127\.0\.0\.1)$/i.test(host)) return null;
        try {
            if (!localBc) localBc = new BroadcastChannel(LOCAL_BC_NAME);
            if (onBusMsg) localBc.onmessage = (ev) => { onBusMsg(ev?.data || {}); };
            return localBc;
        } catch (_) {
            return null;
        }
    };

    const waitForIceGathering = (peer, maxWaitMs = 2400) => new Promise((resolve) => {
        if (!peer || peer.iceGatheringState === 'complete') { resolve(); return; }
        let done = false;
        let softTimer = null;
        const finish = () => {
            if (done) return;
            done = true;
            clearTimeout(hardTimer);
            clearTimeout(softTimer);
            peer.removeEventListener('icegatheringstatechange', onState);
            peer.removeEventListener('icecandidate', onCand);
            resolve();
        };
        const hardTimer = setTimeout(finish, maxWaitMs);
        const onState = () => { if (peer.iceGatheringState === 'complete') finish(); };
        const onCand = (ev) => {
            if (ev.candidate) {
                if (!softTimer) softTimer = setTimeout(finish, 800);
            } else {
                finish();
            }
        };
        peer.addEventListener('icegatheringstatechange', onState);
        peer.addEventListener('icecandidate', onCand);
    });

    const requestWakeLock = async () => {
        try {
            if ('wakeLock' in navigator && navigator.wakeLock?.request && document.visibilityState === 'visible') {
                wakeLockSentinel = await navigator.wakeLock.request('screen');
                wakeLockSentinel.addEventListener?.('release', () => { wakeLockSentinel = null; });
            }
        } catch (_) {}
    };

    const releaseWakeLock = async () => {
        try { if (wakeLockSentinel) { await wakeLockSentinel.release(); wakeLockSentinel = null; } } catch (_) { wakeLockSentinel = null; }
    };

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && role === 'host' && pc && pc.connectionState !== 'closed') {
            requestWakeLock();
        }
    });

    const stopTimers = () => {
        if (hbTimer) { clearInterval(hbTimer); hbTimer = null; }
        if (watchdogTimer) { clearInterval(watchdogTimer); watchdogTimer = null; }
    };

    const rejectAllPending = (msg) => {
        pendingReqs.forEach((entry) => {
            clearTimeout(entry.timer);
            try { entry.reject(new Error(msg)); } catch (_) {}
        });
        pendingReqs.clear();
        rxBuffers.clear();
    };

    const waitForBufferDrain = (channel) => new Promise((resolve, reject) => {
        if (!channel || channel.readyState !== 'open') { reject(new Error('CHANNEL_CLOSED')); return; }
        if (channel.bufferedAmount <= 262144) { resolve(); return; }
        const onLow = () => { cleanup(); resolve(); };
        const onClose = () => { cleanup(); reject(new Error('CHANNEL_CLOSED')); };
        const timer = setTimeout(() => { cleanup(); resolve(); }, 3000);
        const cleanup = () => {
            clearTimeout(timer);
            channel.removeEventListener('bufferedamountlow', onLow);
            channel.removeEventListener('close', onClose);
        };
        channel.addEventListener('bufferedamountlow', onLow);
        channel.addEventListener('close', onClose);
    });

    const sendChunkedPayload = async (rid, dir, payloadStr) => {
        if (!dc || dc.readyState !== 'open') throw new Error('CHANNEL_CLOSED');
        if (payloadStr.length > MAX_MSG_CHARS) throw new Error('PAYLOAD_TOO_LARGE');
        const total = Math.max(1, Math.ceil(payloadStr.length / CHUNK_SIZE));
        for (let i = 0; i < total; i++) {
            if (!dc || dc.readyState !== 'open') throw new Error('CHANNEL_CLOSED');
            if (dc.bufferedAmount > 262144) await waitForBufferDrain(dc);
            const slice = payloadStr.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
            dc.send(JSON.stringify({ k: 'c', rid, dir, i, n: total, d: slice }));
        }
    };

    const handleReassembledMessage = async (rid, dir, fullStr) => {
        if (dir === 'req' && role === 'host' && typeof hostRpcHandler === 'function') {
            let res;
            try { res = await hostRpcHandler(fullStr); } catch (_) { res = { status: 500, payload: { ok: false, error: 'HOST_ERROR' } }; }
            if (dc && dc.readyState === 'open') {
                const resStr = JSON.stringify({ status: Number(res?.status) || 200, data: res?.payload || { ok: false } });
                await sendChunkedPayload(rid, 'res', resStr).catch(() => {});
            }
            return;
        }
        if (dir === 'res' && role === 'client') {
            const pending = pendingReqs.get(rid);
            if (!pending) return;
            pendingReqs.delete(rid);
            clearTimeout(pending.timer);
            try {
                const parsed = JSON.parse(fullStr);
                pending.resolve({ status: Number(parsed?.status) || 200, data: parsed?.data || { ok: false } });
            } catch (_) {
                pending.reject(new Error('INVALID_RESPONSE'));
            }
        }
    };

    const wireDataChannel = (channel) => {
        dc = channel;
        try { dc.bufferedAmountLowThreshold = 65536; } catch (_) {}

        dc.onopen = () => {
            lastRxAt = Date.now();
            stopTimers();
            hbTimer = setInterval(() => {
                if (dc && dc.readyState === 'open') {
                    try { dc.send(JSON.stringify({ k: 'hb', ts: Date.now() })); } catch (_) {}
                }
            }, HB_INTERVAL_MS);

            if (role === 'client') {
                watchdogTimer = setInterval(() => {
                    if (lastRxAt > 0 && (Date.now() - lastRxAt) > HB_WATCHDOG_MS) {
                        const cb = listeners.onDisconnect;
                        close('Tu teléfono dejó de responder (pantalla apagada o red Wi-Fi interrumpida).', false);
                        cb?.('Tu teléfono dejó de responder (pantalla apagada o red Wi-Fi interrumpida).');
                    }
                }, 3000);
            }
            listeners.onOpen?.();
        };

        dc.onmessage = (ev) => {
            lastRxAt = Date.now();
            let frame;
            try { frame = JSON.parse(String(ev.data || '')); } catch (_) { return; }
            if (!frame || typeof frame !== 'object') return;
            if (frame.k === 'hb') return;
            if (frame.k === 'rev' && role === 'client') {
                listeners.onRemoteRevision?.(Number(frame.r) || 0);
                return;
            }
            if (frame.k === 'bye') {
                const reason = frame.reason === 'VAULT_LOCKED'
                    ? 'Tu teléfono bloqueó la bóveda o detuvo la conexión con PC.'
                    : 'El teléfono cerró la sesión de Lumen en PC.';
                const cb = listeners.onDisconnect;
                close(reason, false);
                cb?.(reason);
                return;
            }
            if (frame.k === 'c') {
                const rid = String(frame.rid || '');
                const dir = frame.dir === 'res' ? 'res' : 'req';
                const idx = parseInt(frame.i, 10);
                const total = parseInt(frame.n, 10);
                if (!rid || !Number.isFinite(idx) || !Number.isFinite(total) || total < 1 || total > 1024 || idx < 0 || idx >= total) return;
                if (total === 1) {
                    handleReassembledMessage(rid, dir, String(frame.d || ''));
                    return;
                }
                let entry = rxBuffers.get(rid);
                if (!entry) {
                    if (rxBuffers.size > 32) {
                        const firstK = rxBuffers.keys().next().value;
                        if (firstK) rxBuffers.delete(firstK);
                    }
                    entry = { total, count: 0, parts: new Array(total), dir, createdAt: Date.now() };
                    rxBuffers.set(rid, entry);
                }
                if (entry.parts[idx] === undefined) {
                    entry.parts[idx] = String(frame.d || '');
                    entry.count += 1;
                }
                if (entry.count === entry.total) {
                    rxBuffers.delete(rid);
                    const fullStr = entry.parts.join('');
                    if (fullStr.length <= MAX_MSG_CHARS) handleReassembledMessage(rid, entry.dir, fullStr);
                }
            }
        };

        dc.onclose = () => {
            const cb = listeners.onDisconnect;
            close('Conexión P2P finalizada.', false);
            cb?.('Conexión P2P finalizada.');
        };
        dc.onerror = () => {
            const cb = listeners.onDisconnect;
            close('Se interrumpió el canal local P2P.', false);
            cb?.('Se interrumpió el canal local P2P.');
        };
    };

    const close = (reason = 'CLOSED', sendBye = true) => {
        stopTimers();
        if (sendBye && dc && dc.readyState === 'open') {
            try { dc.send(JSON.stringify({ k: 'bye', reason })); } catch (_) {}
        }
        try { if (dc) { dc.onopen = dc.onmessage = dc.onclose = dc.onerror = null; dc.close(); } } catch (_) {}
        try { if (pc) { pc.oniceconnectionstatechange = pc.ondatachannel = null; pc.close(); } } catch (_) {}
        dc = null; pc = null; role = ''; lastRxAt = 0; lastAcceptedAnswerToken = '';
        rejectAllPending(reason || 'CHANNEL_CLOSED');
        releaseWakeLock();
    };

    const createClientOffer = async (cbs = {}) => {
        if (!isSupported()) throw new Error('Tu navegador no soporta conexiones P2P WebRTC.');
        close('RESET', false);
        role = 'client';
        listeners = { onOpen: cbs.onOpen || null, onDisconnect: cbs.onDisconnect || null, onRemoteRevision: cbs.onRemoteRevision || null };

        pc = new RTCPeerConnection({ iceServers: [] });
        pc.oniceconnectionstatechange = () => {
            if (!pc) return;
            if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
                const cb = listeners.onDisconnect;
                close('No se pudo mantener el enlace Wi-Fi P2P con el teléfono.', false);
                cb?.('No se pudo mantener el enlace Wi-Fi P2P con el teléfono.');
            }
        };

        const channel = pc.createDataChannel('lumen-rpc', { ordered: true });
        wireDataChannel(channel);

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await waitForIceGathering(pc);
        const token = await encodeSignalToken(pc.localDescription);

        // Publicar en bus del mismo navegador para enlace en 1 clic si están en el mismo equipo
        const bc = ensureLocalBus((msg) => {
            if (msg?.op === 'host_probe' && role === 'client' && (!dc || dc.readyState !== 'open')) {
                bc?.postMessage({ op: 'client_offer', offerToken: token });
            } else if (msg?.op === 'host_answer' && msg.answerToken && role === 'client' && pc && pc.signalingState === 'have-local-offer' && (!dc || dc.readyState !== 'open')) {
                cbs.onAutoLocalAnswer?.(msg.answerToken);
            }
        });
        bc?.postMessage({ op: 'client_offer', offerToken: token });

        return token;
    };

    const acceptHostAnswer = async (answerToken) => {
        if (!pc || role !== 'client') {
            const err = new Error('La oferta de conexión expiró. Se generó un nuevo código QR.');
            err.code = 'OFFER_ALREADY_USED';
            throw err;
        }
        if (dc && dc.readyState === 'open') {
            return { status: 'already_open' };
        }
        const clean = extractCleanSignalToken(answerToken);
        const desc = await decodeSignalToken(clean);
        if (desc.type !== 'answer') {
            throw new Error('Escaneaste el código QR de oferta del PC en lugar del código QR de respuesta que muestra tu iPhone.');
        }
        if (pc.signalingState !== 'have-local-offer') {
            if (clean && clean === lastAcceptedAnswerToken && pc.iceConnectionState !== 'failed' && pc.iceConnectionState !== 'closed') {
                return { status: 'already_connecting' };
            }
            const err = new Error('Este código QR ya fue utilizado en un intento anterior. Escanea el nuevo QR desde tu iPhone.');
            err.code = 'OFFER_ALREADY_USED';
            throw err;
        }
        lastAcceptedAnswerToken = clean;
        await pc.setRemoteDescription(new RTCSessionDescription(desc));
        return { status: 'connecting' };
    };

    const acceptClientOfferAsHost = async (offerToken, rpcHandlerFn, cbs = {}) => {
        if (!isSupported()) throw new Error('Navegador sin soporte WebRTC.');
        close('RESET', false);
        role = 'host';
        hostRpcHandler = rpcHandlerFn;
        listeners = { onOpen: cbs.onOpen || null, onDisconnect: cbs.onDisconnect || null, onRemoteRevision: null };

        await requestWakeLock();
        pc = new RTCPeerConnection({ iceServers: [] });
        pc.ondatachannel = (ev) => { if (ev.channel) wireDataChannel(ev.channel); };
        pc.oniceconnectionstatechange = () => {
            if (!pc) return;
            if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
                const cb = listeners.onDisconnect;
                close('Se desconectó el computador.', false);
                cb?.('Se desconectó el computador.');
            }
        };

        const offerDesc = await decodeSignalToken(offerToken);
        if (offerDesc.type !== 'offer') throw new Error('Ese código no es una oferta generada por el PC.');
        await pc.setRemoteDescription(new RTCSessionDescription(offerDesc));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await waitForIceGathering(pc);
        const answerToken = await encodeSignalToken(pc.localDescription);

        if (cbs.autoBroadcastToSameBrowser) {
            ensureLocalBus()?.postMessage({ op: 'host_answer', answerToken });
        }
        return answerToken;
    };

    const probeSameBrowserClientOffer = (onFound) => {
        latestLocalOfferOnBus = '';
        const bc = ensureLocalBus((msg) => {
            if (msg?.op === 'client_offer' && msg.offerToken) {
                latestLocalOfferOnBus = String(msg.offerToken);
                onFound?.(latestLocalOfferOnBus);
            }
        });
        bc?.postMessage({ op: 'host_probe' });
    };

    const sendRpcRequest = (bodyObj) => new Promise((resolve, reject) => {
        if (!dc || dc.readyState !== 'open') { reject(new Error('CHANNEL_CLOSED')); return; }
        const rid = `w${++reqCounter}_${Date.now().toString(36)}`;
        const timer = setTimeout(() => { pendingReqs.delete(rid); reject(new Error('RPC_TIMEOUT')); }, RPC_TIMEOUT_MS);
        pendingReqs.set(rid, { resolve, reject, timer });
        sendChunkedPayload(rid, 'req', JSON.stringify(bodyObj)).catch((err) => {
            pendingReqs.delete(rid);
            clearTimeout(timer);
            reject(err);
        });
    });

    const notifyRevision = (rev) => {
        if (role === 'host' && dc && dc.readyState === 'open') {
            try { dc.send(JSON.stringify({ k: 'rev', r: Number(rev) || 0 })); } catch (_) {}
        }
    };

        // Codificador QR Vectorial ISO/IEC 18004 Nivel L (Versiones 1..14, multi-bloque, hasta 458 bytes)
    const buildQrSvg = (() => {
        const enc = new TextEncoder();
        const EXP = new Uint8Array(512);
        const LOG = new Uint8Array(256);
        let x = 1;
        for (let i = 0; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11D;
        }
        for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
        const gfMul = (a, b) => (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];

        const rsCompute = (data, ecLen) => {
            let gen = [1];
            for (let i = 0; i < ecLen; i++) {
                const next = new Array(gen.length + 1).fill(0);
                for (let j = 0; j < gen.length; j++) {
                    next[j] ^= gen[j];
                    next[j + 1] ^= gfMul(gen[j], EXP[i]);
                }
                gen = next;
            }
            const rem = new Uint8Array(ecLen);
            for (let i = 0; i < data.length; i++) {
                const factor = data[i] ^ rem[0];
                rem.copyWithin(0, 1);
                rem[ecLen - 1] = 0;
                if (factor !== 0) {
                    for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
                }
            }
            return rem;
        };

        const SPECS_L = [
            { v: 1, size: 21, align: [], blocks: [[1, 19, 7]] },
            { v: 2, size: 25, align: [6, 18], blocks: [[1, 34, 10]] },
            { v: 3, size: 29, align: [6, 22], blocks: [[1, 55, 15]] },
            { v: 4, size: 33, align: [6, 26], blocks: [[1, 80, 20]] },
            { v: 5, size: 37, align: [6, 30], blocks: [[1, 108, 26]] },
            { v: 6, size: 41, align: [6, 34], blocks: [[2, 68, 18]] },
            { v: 7, size: 45, align: [6, 22, 38], blocks: [[2, 78, 20]] },
            { v: 8, size: 49, align: [6, 24, 42], blocks: [[2, 97, 24]] },
            { v: 9, size: 53, align: [6, 26, 46], blocks: [[2, 116, 30]] },
            { v: 10, size: 57, align: [6, 28, 50], blocks: [[2, 68, 18], [2, 69, 18]] },
            { v: 11, size: 61, align: [6, 30, 54], blocks: [[4, 81, 20]] },
            { v: 12, size: 65, align: [6, 32, 58], blocks: [[2, 92, 24], [2, 93, 24]] },
            { v: 13, size: 69, align: [6, 34, 62], blocks: [[4, 107, 26]] },
            { v: 14, size: 73, align: [6, 26, 46, 66], blocks: [[3, 115, 30], [1, 116, 30]] }
        ];

        const writeFormatBits = (grid, N, maskId) => {
            const data = (0b01 << 3) | (maskId & 7);
            let rem = data << 10;
            for (let i = 14; i >= 10; i--) {
                if ((rem >>> i) & 1) rem ^= (0x537 << (i - 10));
            }
            const bits = ((data << 10) | (rem & 0x3FF)) ^ 0x5412;
            const c1 = [[0,8],[1,8],[2,8],[3,8],[4,8],[5,8],[7,8],[8,8],[8,7],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0]];
            const c2 = [[8,N-1],[8,N-2],[8,N-3],[8,N-4],[8,N-5],[8,N-6],[8,N-7],[8,N-8],[N-7,8],[N-6,8],[N-5,8],[N-4,8],[N-3,8],[N-2,8],[N-1,8]];
            for (let k = 0; k < 15; k++) {
                const bit = (bits >>> k) & 1;
                grid[c1[k][0]][c1[k][1]] = bit;
                grid[c2[k][0]][c2[k][1]] = bit;
            }
        };

        const scoreGrid = (g, N) => {
            let s = 0;
            for (let r = 0; r < N; r++) {
                let run = 1;
                for (let c = 1; c < N; c++) {
                    if (g[r][c] === g[r][c - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s += 1; } else run = 1;
                }
            }
            for (let c = 0; c < N; c++) {
                let run = 1;
                for (let r = 1; r < N; r++) {
                    if (g[r][c] === g[r - 1][c]) { run++; if (run === 5) s += 3; else if (run > 5) s += 1; } else run = 1;
                }
            }
            for (let r = 0; r < N - 1; r++) {
                for (let c = 0; c < N - 1; c++) {
                    const v = g[r][c];
                    if (v === g[r][c + 1] && v === g[r + 1][c] && v === g[r + 1][c + 1]) s += 3;
                }
            }
            return s;
        };

        return (text, pixelSize = 176) => {
            const fastSvg = globalThis.LumenPcCrypto?.buildQrSvg?.(text, pixelSize);
            if (fastSvg) return fastSvg;

            const utf8 = enc.encode(String(text || ''));
            if (!utf8.length) return '';
            const spec = SPECS_L.find((sp) => {
                const totalData = sp.blocks.reduce((acc, b) => acc + b[0] * b[1], 0);
                const countBits = sp.v <= 9 ? 8 : 16;
                return (4 + countBits + utf8.length * 8) <= totalData * 8;
            });
            if (!spec) return '';

            const totalDataBytes = spec.blocks.reduce((acc, b) => acc + b[0] * b[1], 0);
            const countBits = spec.v <= 9 ? 8 : 16;
            const bits = [];
            const pushBits = (val, cnt) => { for (let i = cnt - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
            pushBits(0b0100, 4);
            pushBits(utf8.length, countBits);
            for (let i = 0; i < utf8.length; i++) pushBits(utf8[i], 8);
            const term = Math.min(4, totalDataBytes * 8 - bits.length);
            pushBits(0, term);
            while (bits.length % 8 !== 0) bits.push(0);

            const dataWords = new Uint8Array(totalDataBytes);
            for (let i = 0; i < bits.length / 8; i++) {
                let v = 0;
                for (let b = 0; b < 8; b++) v = (v << 1) | bits[i * 8 + b];
                dataWords[i] = v;
            }
            for (let i = bits.length / 8, p = 0; i < totalDataBytes; i++, p++) {
                dataWords[i] = p % 2 === 0 ? 0xEC : 0x11;
            }

            const dataBlocks = [];
            const ecBlocks = [];
            let offset = 0;
            let maxDataLen = 0;
            let ecLen = 0;
            spec.blocks.forEach(([count, dLen, eLen]) => {
                ecLen = eLen;
                if (dLen > maxDataLen) maxDataLen = dLen;
                for (let i = 0; i < count; i++) {
                    const slice = dataWords.subarray(offset, offset + dLen);
                    offset += dLen;
                    dataBlocks.push(slice);
                    ecBlocks.push(rsCompute(slice, eLen));
                }
            });

            const interleaved = [];
            for (let col = 0; col < maxDataLen; col++) {
                for (let b = 0; b < dataBlocks.length; b++) {
                    if (col < dataBlocks[b].length) interleaved.push(dataBlocks[b][col]);
                }
            }
            for (let col = 0; col < ecLen; col++) {
                for (let b = 0; b < ecBlocks.length; b++) interleaved.push(ecBlocks[b][col]);
            }

            const fullBits = [];
            for (let i = 0; i < interleaved.length; i++) {
                for (let b = 7; b >= 0; b--) fullBits.push((interleaved[i] >>> b) & 1);
            }

            const N = spec.size;
            const base = Array.from({ length: N }, () => new Uint8Array(N));
            const reserved = Array.from({ length: N }, () => new Uint8Array(N));
            const setFn = (r, c, dark) => {
                if (r < 0 || c < 0 || r >= N || c >= N) return;
                base[r][c] = dark ? 1 : 0;
                reserved[r][c] = 1;
            };

            const placeFinder = (tr, lc) => {
                for (let dr = -1; dr <= 7; dr++) {
                    for (let dc = -1; dc <= 7; dc++) {
                        const inBox = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                        const border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                        const core = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                        setFn(tr + dr, lc + dc, inBox && (border || core));
                    }
                }
            };
            placeFinder(0, 0);
            placeFinder(0, N - 7);
            placeFinder(N - 7, 0);

            for (let i = 8; i < N - 8; i++) {
                setFn(6, i, i % 2 === 0);
                setFn(i, 6, i % 2 === 0);
            }

            const ac = spec.align;
            for (let i = 0; i < ac.length; i++) {
                for (let j = 0; j < ac.length; j++) {
                    const ar = ac[i], cc = ac[j];
                    if ((ar <= 8 && cc <= 8) || (ar <= 8 && cc >= N - 9) || (ar >= N - 9 && cc <= 8)) continue;
                    for (let dr = -2; dr <= 2; dr++) {
                        for (let dc = -2; dc <= 2; dc++) {
                            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                            setFn(ar + dr, cc + dc, dark);
                        }
                    }
                }
            }

            for (let i = 0; i <= 8; i++) {
                if (i !== 6) {
                    if (!reserved[8][i]) setFn(8, i, false);
                    if (!reserved[i][8]) setFn(i, 8, false);
                }
            }
            for (let i = 0; i < 8; i++) {
                if (!reserved[8][N - 1 - i]) setFn(8, N - 1 - i, false);
                if (!reserved[N - 1 - i][8]) setFn(N - 1 - i, 8, false);
            }
            setFn(N - 8, 8, true);

            if (spec.v >= 7) {
                let rem = spec.v << 12;
                for (let i = 17; i >= 12; i--) {
                    if ((rem >>> i) & 1) rem ^= (0x1F25 << (i - 12));
                }
                const vBits = (spec.v << 12) | (rem & 0xFFF);
                for (let i = 0; i < 18; i++) {
                    const bit = ((vBits >>> i) & 1) === 1;
                    const r = Math.floor(i / 3);
                    const c = N - 11 + (i % 3);
                    setFn(r, c, bit);
                    setFn(c, r, bit);
                }
            }

            let bitIdx = 0;
            let upward = true;
            for (let right = N - 1; right >= 1; right -= 2) {
                if (right === 6) right = 5;
                for (let vert = 0; vert < N; vert++) {
                    const r = upward ? (N - 1 - vert) : vert;
                    for (let j = 0; j < 2; j++) {
                        const c = right - j;
                        if (!reserved[r][c]) {
                            base[r][c] = bitIdx < fullBits.length ? fullBits[bitIdx++] : 0;
                        }
                    }
                }
                upward = !upward;
            }

            const maskFns = [
                (r, c) => (r + c) % 2 === 0,
                (r, c) => r % 2 === 0,
                (r, c) => c % 3 === 0,
                (r, c) => (r + c) % 3 === 0,
                (r, c) => ((Math.floor(r / 2) + Math.floor(c / 3)) % 2) === 0,
                (r, c) => ((r * c) % 2 + (r * c) % 3) === 0,
                (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0,
                (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0
            ];

            let bestGrid = null;
            let bestPenalty = Infinity;
            for (let m = 0; m < 8; m++) {
                const cand = base.map((row) => new Uint8Array(row));
                const fn = maskFns[m];
                for (let r = 0; r < N; r++) {
                    for (let c = 0; c < N; c++) {
                        if (!reserved[r][c] && fn(r, c)) cand[r][c] ^= 1;
                    }
                }
                writeFormatBits(cand, N, m);
                const pen = scoreGrid(cand, N);
                if (pen < bestPenalty) { bestPenalty = pen; bestGrid = cand; }
            }

            const quiet = 2;
            const total = N + quiet * 2;
            let d = '';
            for (let r = 0; r < N; r++) {
                for (let c = 0; c < N; c++) {
                    if (bestGrid[r][c]) d += `M${c + quiet},${r + quiet}h1v1h-1z`;
                }
            }
            return `<svg width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" style="border-radius:12px; background:#FFFFFF; padding:6px; box-shadow:0 2px 10px rgba(15,23,42,0.08);" aria-label="Código QR de enlace local"><rect width="${total}" height="${total}" fill="#FFFFFF"/><path d="${d}" fill="#0B0F19"/></svg>`;
        };
    })();

    globalThis.LumenPcWebRtc = Object.freeze({
        buildQrSvg,
        isSupported,
        isQrCameraSupported,
        detectBridgePlatform,
        createClientOffer,
        acceptHostAnswer,
        acceptClientOfferAsHost,
        probeSameBrowserClientOffer,
        openQrCameraScanner,
        extractCleanSignalToken,
        sendRpcRequest,
        notifyRevision,
        isConnected: () => Boolean(dc && dc.readyState === 'open'),
        getRole: () => role,
        close,
        encodeSignalToken,
        decodeSignalToken
    });
})();