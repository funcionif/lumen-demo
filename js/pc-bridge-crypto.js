// ============================================================
// JS/PC-BRIDGE-CRYPTO.JS — CRIPTOGRAFÍA LAN Y QR VECTORIAL LOCAL
// X25519 (RFC 7748) + ChaCha20-Poly1305 (RFC 8439) + HMAC-SHA256
// Operativo en WebView y en contextos HTTP LAN sin crypto.subtle.
// ============================================================
(function () {
    'use strict';
    if (globalThis.LumenPcCrypto) return;

    const enc = new TextEncoder();
    const dec = new TextDecoder();

    const randomBytes = (len) => {
        const out = new Uint8Array(len);
        if (!globalThis.crypto || typeof globalThis.crypto.getRandomValues !== 'function') {
            throw new Error('CSPRNG no disponible en este navegador.');
        }
        globalThis.crypto.getRandomValues(out);
        return out;
    };

    const toB64 = (u8) => {
        const bytes = u8 instanceof Uint8Array ? u8 : new Uint8Array(u8);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 0x4000) {
            bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x4000));
        }
        return typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
    };

    const fromB64 = (b64) => {
        const str = String(b64 || '');
        if (typeof atob === 'function') {
            const bin = atob(str);
            const out = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
            return out;
        }
        return new Uint8Array(Buffer.from(str, 'base64'));
    };

    const concatBytes = (...arrays) => {
        const total = arrays.reduce((s, a) => s + (a ? a.length : 0), 0);
        const out = new Uint8Array(total);
        let off = 0;
        arrays.forEach((a) => {
            if (a && a.length) {
                out.set(a, off);
                off += a.length;
            }
        });
        return out;
    };

    const ctEqual = (a, b) => {
        if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) return false;
        let diff = 0;
        for (let i = 0; i < a.length; i++) diff |= (a[i] ^ b[i]);
        return diff === 0;
    };

    // --- 1. SHA-256 & HMAC-SHA256 (RFC 6234 / RFC 2104) ---
    const SHA256_K = new Uint32Array([
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
        0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
        0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
        0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
        0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ]);

    const rotr32 = (x, n) => ((x >>> n) | (x << (32 - n))) >>> 0;

    const sha256 = (msgBytes) => {
        const msg = msgBytes instanceof Uint8Array ? msgBytes : enc.encode(String(msgBytes || ''));
        const bitLenHi = Math.floor((msg.length * 8) / 0x100000000);
        const bitLenLo = (msg.length * 8) >>> 0;
        const padLen = ((msg.length + 9 + 63) & ~63);
        const buf = new Uint8Array(padLen);
        buf.set(msg);
        buf[msg.length] = 0x80;
        const dv = new DataView(buf.buffer);
        dv.setUint32(padLen - 8, bitLenHi, false);
        dv.setUint32(padLen - 4, bitLenLo, false);

        let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
        let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
        const w = new Uint32Array(64);

        for (let off = 0; off < padLen; off += 64) {
            for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
            for (let i = 16; i < 64; i++) {
                const s0 = rotr32(w[i - 15], 7) ^ rotr32(w[i - 15], 18) ^ (w[i - 15] >>> 3);
                const s1 = rotr32(w[i - 2], 17) ^ rotr32(w[i - 2], 19) ^ (w[i - 2] >>> 10);
                w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
            }
            let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
            for (let i = 0; i < 64; i++) {
                const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
                const ch = (e & f) ^ ((~e) & g);
                const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
                const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
                const maj = (a & b) ^ (a & c) ^ (b & c);
                const temp2 = (S0 + maj) >>> 0;
                h = g; g = f; f = e; e = (d + temp1) >>> 0;
                d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
            }
            h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
            h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
        }

        const out = new Uint8Array(32);
        const outDv = new DataView(out.buffer);
        [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, idx) => outDv.setUint32(idx * 4, v, false));
        return out;
    };

    const hmacSha256 = (keyInput, dataInput) => {
        let key = keyInput instanceof Uint8Array ? keyInput : enc.encode(String(keyInput || ''));
        const data = dataInput instanceof Uint8Array ? dataInput : enc.encode(String(dataInput || ''));
        if (key.length > 64) key = sha256(key);
        const kPad = new Uint8Array(64);
        kPad.set(key);
        const oKey = new Uint8Array(64);
        const iKey = new Uint8Array(64);
        for (let i = 0; i < 64; i++) {
            oKey[i] = kPad[i] ^ 0x5c;
            iKey[i] = kPad[i] ^ 0x36;
        }
        return sha256(concatBytes(oKey, sha256(concatBytes(iKey, data))));
    };

    // --- 2. X25519 / CURVE25519 ECDH (RFC 7748) ---
    const gf = (init) => {
        const r = new Float64Array(16);
        if (init) for (let i = 0; i < init.length; i++) r[i] = init[i];
        return r;
    };
    const _121665 = gf([0xDB41, 1]);

    const car25519 = (o) => {
        for (let i = 0; i < 16; i++) {
            o[i] += 65536;
            const c = Math.floor(o[i] / 65536);
            o[(i + 1) * (i < 15 ? 1 : 0)] += c - 1 + 37 * (c - 1) * (i === 15 ? 1 : 0);
            o[i] -= c * 65536;
        }
    };

    const sel25519 = (p, q, b) => {
        const c = ~(b - 1);
        for (let i = 0; i < 16; i++) {
            const t = c & (p[i] ^ q[i]);
            p[i] ^= t;
            q[i] ^= t;
        }
    };

    const pack25519 = (o, n) => {
        const m = gf(), t = gf();
        for (let i = 0; i < 16; i++) t[i] = n[i];
        car25519(t); car25519(t); car25519(t);
        for (let j = 0; j < 2; j++) {
            m[0] = t[0] - 0xffed;
            for (let i = 1; i < 15; i++) {
                m[i] = t[i] - 0xffff - ((m[i - 1] >> 16) & 1);
                m[i - 1] &= 0xffff;
            }
            m[15] = t[15] - 0x7fff - ((m[14] >> 16) & 1);
            const b = (m[15] >> 16) & 1;
            m[14] &= 0xffff;
            sel25519(t, m, 1 - b);
        }
        for (let i = 0; i < 16; i++) {
            o[2 * i] = t[i] & 0xff;
            o[2 * i + 1] = t[i] >> 8;
        }
    };

    const unpack25519 = (o, n) => {
        for (let i = 0; i < 16; i++) o[i] = n[2 * i] + (n[2 * i + 1] << 8);
        o[15] &= 0x7fff;
    };

    const gfAdd = (o, a, b) => { for (let i = 0; i < 16; i++) o[i] = a[i] + b[i]; };
    const gfSub = (o, a, b) => { for (let i = 0; i < 16; i++) o[i] = a[i] - b[i]; };
    const gfMul = (o, a, b) => {
        const t = new Float64Array(31);
        for (let i = 0; i < 16; i++) {
            for (let j = 0; j < 16; j++) t[i + j] += a[i] * b[j];
        }
        for (let i = 0; i < 15; i++) t[i] += 38 * t[i + 16];
        for (let i = 0; i < 16; i++) o[i] = t[i];
        car25519(o);
        car25519(o);
    };
    const gfSqr = (o, a) => gfMul(o, a, a);

    const inv25519 = (o, i) => {
        const c = gf();
        for (let a = 0; a < 16; a++) c[a] = i[a];
        for (let a = 253; a >= 0; a--) {
            gfSqr(c, c);
            if (a !== 2 && a !== 4) gfMul(c, c, i);
        }
        for (let a = 0; a < 16; a++) o[a] = c[a];
    };

    const x25519 = (scalar32, point32) => {
        if (!(scalar32 instanceof Uint8Array) || !(point32 instanceof Uint8Array) || scalar32.length !== 32 || point32.length !== 32) {
            throw new Error('Parametros X25519 invalidos.');
        }
        const z = new Uint8Array(scalar32);
        z[0] &= 248;
        z[31] = (z[31] & 127) | 64;

        const x = gf(), a = gf(), b = gf(), c = gf(), d = gf(), e = gf(), f = gf();
        unpack25519(x, point32);
        for (let i = 0; i < 16; i++) b[i] = x[i];
        a[0] = 1;
        d[0] = 1;

        for (let i = 254; i >= 0; --i) {
            const r = (z[i >>> 3] >>> (i & 7)) & 1;
            sel25519(a, b, r);
            sel25519(c, d, r);
            gfAdd(e, a, c);
            gfSub(a, a, c);
            gfAdd(c, b, d);
            gfSub(b, b, d);
            gfSqr(d, e);
            gfSqr(f, a);
            gfMul(a, c, a);
            gfMul(c, b, e);
            gfAdd(e, a, c);
            gfSub(a, a, c);
            gfSqr(b, a);
            gfSub(c, d, f);
            gfMul(a, c, _121665);
            gfAdd(a, a, d);
            gfMul(c, c, a);
            gfMul(a, d, f);
            gfMul(d, b, x);
            gfSqr(b, e);
            sel25519(a, b, r);
            sel25519(c, d, r);
        }

        const out = new Uint8Array(32);
        inv25519(c, c);
        gfMul(a, a, c);
        pack25519(out, a);
        return out;
    };

    const generateX25519KeyPair = () => {
        const priv = randomBytes(32);
        const base9 = new Uint8Array(32);
        base9[0] = 9;
        const pub = x25519(priv, base9);
        return { privateKey: priv, publicKey: pub };
    };

    const computeX25519Shared = (privBytes, peerPubBytes) => {
        const shared = x25519(privBytes, peerPubBytes);
        let nonZero = 0;
        for (let i = 0; i < 32; i++) nonZero |= shared[i];
        if (nonZero === 0) throw new Error('Clave publica X25519 de bajo orden rechazada.');
        return shared;
    };

    // --- 3. CHACHA20-POLY1305 AEAD (RFC 8439) ---
    const rotl32 = (v, c) => ((v << c) | (v >>> (32 - c))) >>> 0;

    const quarterRound = (x, a, b, c, d) => {
        x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl32(x[d] ^ x[a], 16);
        x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl32(x[b] ^ x[c], 12);
        x[a] = (x[a] + x[b]) >>> 0; x[d] = rotl32(x[d] ^ x[a], 8);
        x[c] = (x[c] + x[d]) >>> 0; x[b] = rotl32(x[b] ^ x[c], 7);
    };

    const chacha20Block = (key32, counter, nonce12) => {
        const st = new Uint32Array(16);
        const kDv = new DataView(key32.buffer, key32.byteOffset, 32);
        const nDv = new DataView(nonce12.buffer, nonce12.byteOffset, 12);
        st[0] = 0x61707865; st[1] = 0x3320646e; st[2] = 0x79622d32; st[3] = 0x6b206574;
        for (let i = 0; i < 8; i++) st[4 + i] = kDv.getUint32(i * 4, true);
        st[12] = counter >>> 0;
        for (let i = 0; i < 3; i++) st[13 + i] = nDv.getUint32(i * 4, true);

        const wk = new Uint32Array(st);
        for (let i = 0; i < 10; i++) {
            quarterRound(wk, 0, 4, 8, 12); quarterRound(wk, 1, 5, 9, 13);
            quarterRound(wk, 2, 6, 10, 14); quarterRound(wk, 3, 7, 11, 15);
            quarterRound(wk, 0, 5, 10, 15); quarterRound(wk, 1, 6, 11, 12);
            quarterRound(wk, 2, 7, 8, 13); quarterRound(wk, 3, 4, 9, 14);
        }

        const out = new Uint8Array(64);
        const oDv = new DataView(out.buffer);
        for (let i = 0; i < 16; i++) oDv.setUint32(i * 4, (wk[i] + st[i]) >>> 0, true);
        return out;
    };

    const chacha20Xor = (key32, initialCounter, nonce12, inputBytes) => {
        const out = new Uint8Array(inputBytes.length);
        let ctr = initialCounter >>> 0;
        for (let off = 0; off < inputBytes.length; off += 64) {
            const ks = chacha20Block(key32, ctr, nonce12);
            ctr = (ctr + 1) >>> 0;
            const rem = Math.min(64, inputBytes.length - off);
            for (let j = 0; j < rem; j++) out[off + j] = inputBytes[off + j] ^ ks[j];
        }
        return out;
    };

    const POLY_P = (1n << 130n) - 5n;
    const POLY_MASK_128 = (1n << 128n) - 1n;

    const leBytesToBigInt = (bytes) => {
        let v = 0n;
        for (let i = bytes.length - 1; i >= 0; i--) {
            v = (v << 8n) + BigInt(bytes[i]);
        }
        return v;
    };

    const poly1305Mac = (msgBytes, key32) => {
        const rBytes = new Uint8Array(key32.subarray(0, 16));
        rBytes[3] &= 15; rBytes[7] &= 15; rBytes[11] &= 15; rBytes[15] &= 15;
        rBytes[4] &= 252; rBytes[8] &= 252; rBytes[12] &= 252;

        const r = leBytesToBigInt(rBytes);
        const s = leBytesToBigInt(key32.subarray(16, 32));
        let acc = 0n;

        for (let off = 0; off < msgBytes.length; off += 16) {
            const slice = msgBytes.subarray(off, Math.min(off + 16, msgBytes.length));
            const hiBit = 1n << (8n * BigInt(slice.length));
            acc = ((acc + leBytesToBigInt(slice) + hiBit) * r) % POLY_P;
        }

        let tagVal = (acc + s) & POLY_MASK_128;
        const tag = new Uint8Array(16);
        for (let i = 0; i < 16; i++) {
            tag[i] = Number(tagVal & 0xffn);
            tagVal >>= 8n;
        }
        return tag;
    };

    const buildPoly1305AeadData = (aadBytes, ctBytes) => {
        const pad16 = (len) => (len % 16 === 0 ? 0 : 16 - (len % 16));
        const aadPad = pad16(aadBytes.length);
        const ctPad = pad16(ctBytes.length);
        const total = aadBytes.length + aadPad + ctBytes.length + ctPad + 16;
        const buf = new Uint8Array(total);
        buf.set(aadBytes, 0);
        buf.set(ctBytes, aadBytes.length + aadPad);
        const dv = new DataView(buf.buffer);
        const lenOff = total - 16;
        dv.setUint32(lenOff, aadBytes.length >>> 0, true);
        dv.setUint32(lenOff + 4, Math.floor(aadBytes.length / 0x100000000), true);
        dv.setUint32(lenOff + 8, ctBytes.length >>> 0, true);
        dv.setUint32(lenOff + 12, Math.floor(ctBytes.length / 0x100000000), true);
        return buf;
    };

    const encryptAeadJson = (key32, objPayload, aadStr = '') => {
        if (!(key32 instanceof Uint8Array) || key32.length !== 32) throw new Error('Llave AEAD invalida.');
        const nonce12 = randomBytes(12);
        const ptBytes = enc.encode(JSON.stringify(objPayload));
        const aadBytes = enc.encode(String(aadStr || ''));
        const polyKey = chacha20Block(key32, 0, nonce12).subarray(0, 32);
        const ctBytes = chacha20Xor(key32, 1, nonce12, ptBytes);
        const tagBytes = poly1305Mac(buildPoly1305AeadData(aadBytes, ctBytes), polyKey);
        return {
            n: toB64(nonce12),
            c: toB64(ctBytes),
            t: toB64(tagBytes)
        };
    };

    const decryptAeadJson = (key32, envelope, aadStr = '') => {
        if (!(key32 instanceof Uint8Array) || key32.length !== 32) throw new Error('Llave AEAD invalida.');
        if (!envelope || typeof envelope.n !== 'string' || typeof envelope.c !== 'string' || typeof envelope.t !== 'string') {
            throw new Error('Sobre cifrado incompleto.');
        }
        const nonce12 = fromB64(envelope.n);
        const ctBytes = fromB64(envelope.c);
        const tagBytes = fromB64(envelope.t);
        if (nonce12.length !== 12 || tagBytes.length !== 16) throw new Error('Nonce o etiqueta AEAD corruptos.');

        const aadBytes = enc.encode(String(aadStr || ''));
        const polyKey = chacha20Block(key32, 0, nonce12).subarray(0, 32);
        const expectedTag = poly1305Mac(buildPoly1305AeadData(aadBytes, ctBytes), polyKey);
        if (!ctEqual(tagBytes, expectedTag)) {
            throw new Error('Fallo de autenticacion AEAD.');
        }
        const ptBytes = chacha20Xor(key32, 1, nonce12, ctBytes);
        return JSON.parse(dec.decode(ptBytes));
    };

    // PBKDF2-HMAC-SHA256 (RFC 2898, dkLen=32) con precomputo de pads para resistir ataques de diccionario LAN en HTTP/HTTPS
    const pbkdf2HmacSha256Sync = (passwordInput, saltInput, iterations = 25000) => {
        let key = passwordInput instanceof Uint8Array ? passwordInput : enc.encode(String(passwordInput || ''));
        const salt = saltInput instanceof Uint8Array ? saltInput : enc.encode(String(saltInput || ''));
        if (key.length > 64) key = sha256(key);
        const oKey = new Uint8Array(64);
        const iKey = new Uint8Array(64);
        for (let i = 0; i < 64; i++) {
            const kb = i < key.length ? key[i] : 0;
            oKey[i] = kb ^ 0x5c;
            iKey[i] = kb ^ 0x36;
        }
        const inner1 = new Uint8Array(64 + salt.length + 4);
        inner1.set(iKey, 0);
        inner1.set(salt, 64);
        inner1[64 + salt.length + 3] = 1;
        const outerBuf = new Uint8Array(96);
        outerBuf.set(oKey, 0);
        outerBuf.set(sha256(inner1), 64);
        let u = sha256(outerBuf);
        const out = new Uint8Array(u);
        const innerLoop = new Uint8Array(96);
        innerLoop.set(iKey, 0);
        const iters = Math.max(1, Number(iterations) || 25000);
        for (let c = 1; c < iters; c++) {
            innerLoop.set(u, 64);
            outerBuf.set(sha256(innerLoop), 64);
            u = sha256(outerBuf);
            for (let j = 0; j < 32; j++) out[j] ^= u[j];
        }
        return out;
    };

    const deriveHandshakeKeys = ({ sharedSecret, code6, challengeId, clientPubB64, hostPubB64, clientNonceB64, hostNonceB64 }) => {
        const cleanCode = String(code6 || '').replace(/\D/g, '');
        const transcript = `LUMEN-PC-V1|${challengeId}|${clientPubB64}|${hostPubB64}|${clientNonceB64}|${hostNonceB64}`;
        const prk = pbkdf2HmacSha256Sync(`LUMEN-PIN:${cleanCode}`, concatBytes(sharedSecret, enc.encode(transcript)), 25000);
        const sessionKey = hmacSha256(prk, 'AEAD-KEY-CHACHA20-256');
        const clientProofB64 = toB64(hmacSha256(prk, 'CLIENT-MUTUAL-AUTH'));
        const hostProofB64 = toB64(hmacSha256(prk, 'HOST-MUTUAL-AUTH'));
        return { sessionKey, clientProofB64, hostProofB64 };
    };

    // --- 4. GENERADOR LOCAL DE CÓDIGO QR VECTORIAL SVG (ISO/IEC 18004 · BYTE MODE · ECC L) ---
    const QR_SPECS_L = [
        null,
        { ver: 1, size: 21, dataBytes: 19, ecBytes: 7, align: [] },
        { ver: 2, size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
        { ver: 3, size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
        { ver: 4, size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] }
    ];

    const GF_EXP = new Uint8Array(512);
    const GF_LOG = new Uint8Array(256);
    (() => {
        let x = 1;
        for (let i = 0; i < 255; i++) {
            GF_EXP[i] = x;
            GF_LOG[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11d;
        }
        for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
    })();

    const gfMulByte = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

    const rsComputeEcc = (data, ecLen) => {
        let gen = [1];
        for (let i = 0; i < ecLen; i++) {
            const next = new Array(gen.length + 1).fill(0);
            const root = GF_EXP[i];
            for (let j = 0; j < gen.length; j++) {
                next[j] ^= gen[j];
                next[j + 1] ^= gfMulByte(gen[j], root);
            }
            gen = next;
        }
        const rem = new Uint8Array(ecLen);
        for (let i = 0; i < data.length; i++) {
            const factor = data[i] ^ rem[0];
            rem.copyWithin(0, 1);
            rem[ecLen - 1] = 0;
            for (let j = 0; j < ecLen; j++) {
                rem[j] ^= gfMulByte(gen[j + 1], factor);
            }
        }
        return rem;
    };

    const qrMaskCondition = (mask, r, c) => {
        switch (mask) {
            case 0: return (r + c) % 2 === 0;
            case 1: return r % 2 === 0;
            case 2: return c % 3 === 0;
            case 3: return (r + c) % 3 === 0;
            case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
            case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
            case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
            default: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
        }
    };

    const qrFormatBitsL = (mask) => {
        const data = (0b01 << 3) | (mask & 7);
        let rem = data << 10;
        for (let i = 14; i >= 10; i--) {
            if ((rem >> i) & 1) rem ^= (0x537 << (i - 10));
        }
        return ((data << 10) | rem) ^ 0x5412;
    };

    const qrPenaltyScore = (grid, size) => {
        let score = 0;
        for (let r = 0; r < size; r++) {
            let run = 1;
            for (let c = 1; c < size; c++) {
                if (grid[r][c] === grid[r][c - 1]) {
                    run++;
                    if (run === 5) score += 3;
                    else if (run > 5) score += 1;
                } else run = 1;
            }
        }
        for (let c = 0; c < size; c++) {
            let run = 1;
            for (let r = 1; r < size; r++) {
                if (grid[r][c] === grid[r - 1][c]) {
                    run++;
                    if (run === 5) score += 3;
                    else if (run > 5) score += 1;
                } else run = 1;
            }
        }
        for (let r = 0; r < size - 1; r++) {
            for (let c = 0; c < size - 1; c++) {
                const v = grid[r][c];
                if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
            }
        }
        return score;
    };

    const buildQrSvg = (text, pixelSize = 168) => {
        const utf8 = enc.encode(String(text || ''));
        const spec = QR_SPECS_L.find((s) => s && utf8.length + 2 <= s.dataBytes);
        if (!spec) return '';

        const bits = [];
        const pushBits = (val, count) => {
            for (let i = count - 1; i >= 0; i--) bits.push((val >>> i) & 1);
        };
        pushBits(0b0100, 4);
        pushBits(utf8.length, 8);
        utf8.forEach((b) => pushBits(b, 8));

        const maxDataBits = spec.dataBytes * 8;
        const term = Math.min(4, maxDataBits - bits.length);
        pushBits(0, term);
        while (bits.length % 8 !== 0) bits.push(0);

        const dataWords = new Uint8Array(spec.dataBytes);
        for (let i = 0; i < bits.length / 8; i++) {
            let byteVal = 0;
            for (let b = 0; b < 8; b++) byteVal = (byteVal << 1) | bits[i * 8 + b];
            dataWords[i] = byteVal;
        }
        for (let i = bits.length / 8, p = 0; i < spec.dataBytes; i++, p++) {
            dataWords[i] = p % 2 === 0 ? 0xEC : 0x11;
        }

        const ecWords = rsComputeEcc(dataWords, spec.ecBytes);
        const allWords = concatBytes(dataWords, ecWords);
        const streamBits = [];
        allWords.forEach((w) => pushBits.call(null, w, 8));
        const fullStream = [];
        allWords.forEach((w) => {
            for (let i = 7; i >= 0; i--) fullStream.push((w >>> i) & 1);
        });

        const N = spec.size;
        const base = Array.from({ length: N }, () => new Uint8Array(N));
        const reserved = Array.from({ length: N }, () => new Uint8Array(N));

        const setFn = (r, c, dark) => {
            if (r < 0 || c < 0 || r >= N || c >= N) return;
            base[r][c] = dark ? 1 : 0;
            reserved[r][c] = 1;
        };

        const placeFinder = (topR, leftC) => {
            for (let dr = -1; dr <= 7; dr++) {
                for (let dc = -1; dc <= 7; dc++) {
                    const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                    const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                    const isCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                    setFn(topR + dr, leftC + dc, inOuter && (isBorder || isCore));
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

        if (spec.align.length > 0) {
            for (let ar of spec.align) {
                for (let ac of spec.align) {
                    if (reserved[ar][ac]) continue;
                    for (let dr = -2; dr <= 2; dr++) {
                        for (let dc = -2; dc <= 2; dc++) {
                            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                            setFn(ar + dr, ac + dc, dark);
                        }
                    }
                }
            }
        }

        // Reservar módulos de formato + módulo oscuro fijo
        for (let i = 0; i <= 8; i++) {
            if (i !== 6) { reserved[8][i] = 1; reserved[i][8] = 1; }
        }
        for (let i = 0; i < 8; i++) {
            reserved[8][N - 1 - i] = 1;
            if (i < 7) reserved[N - 1 - i][8] = 1;
        }
        setFn(N - 8, 8, true);

        let bitIdx = 0;
        let upward = true;
        for (let right = N - 1; right >= 1; right -= 2) {
            if (right === 6) right = 5;
            for (let step = 0; step < N; step++) {
                const r = upward ? (N - 1 - step) : step;
                for (let dx = 0; dx < 2; dx++) {
                    const c = right - dx;
                    if (!reserved[r][c]) {
                        base[r][c] = bitIdx < fullStream.length ? fullStream[bitIdx++] : 0;
                    }
                }
            }
            upward = !upward;
        }

        const writeFormatBits = (grid, mask) => {
            const fmt = qrFormatBitsL(mask);
            const bit = (i) => (fmt >>> i) & 1;
            const tlCols = [0, 1, 2, 3, 4, 5, 7, 8];
            for (let k = 0; k < 8; k++) grid[8][tlCols[k]] = bit(14 - k);
            const tlRows = [7, 5, 4, 3, 2, 1, 0];
            for (let k = 0; k < 7; k++) grid[tlRows[k]][8] = bit(6 - k);
            for (let k = 0; k < 7; k++) grid[N - 1 - k][8] = bit(14 - k);
            for (let k = 0; k < 8; k++) grid[8][N - 8 + k] = bit(7 - k);
        };

        let bestGrid = null;
        let bestScore = Infinity;
        for (let mask = 0; mask < 8; mask++) {
            const cand = base.map((row, r) => {
                const copy = new Uint8Array(row);
                for (let c = 0; c < N; c++) {
                    if (!reserved[r][c] && qrMaskCondition(mask, r, c)) copy[c] ^= 1;
                }
                return copy;
            });
            writeFormatBits(cand, mask);
            const sc = qrPenaltyScore(cand, N);
            if (sc < bestScore) {
                bestScore = sc;
                bestGrid = cand;
            }
        }

        const quiet = 3;
        const viewDim = N + quiet * 2;
        let pathD = '';
        for (let r = 0; r < N; r++) {
            for (let c = 0; c < N; c++) {
                if (bestGrid[r][c]) {
                    pathD += `M${c + quiet},${r + quiet}h1v1h-1z`;
                }
            }
        }
        const px = Math.max(120, Math.min(320, Number(pixelSize) || 168));
        return `<svg width="${px}" height="${px}" viewBox="0 0 ${viewDim} ${viewDim}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges" role="img" aria-label="Código QR de conexión local"><rect width="${viewDim}" height="${viewDim}" rx="2.2" fill="#FFFFFF"/><path d="${pathD}" fill="#0B0F19"/></svg>`;
    };

    globalThis.LumenPcCrypto = Object.freeze({
        randomBytes,
        toB64,
        fromB64,
        ctEqual,
        sha256,
        hmacSha256,
        pbkdf2HmacSha256Sync,
        generateX25519KeyPair,
        computeX25519Shared,
        deriveHandshakeKeys,
        encryptAeadJson,
        decryptAeadJson,
        buildQrSvg
    });
})();