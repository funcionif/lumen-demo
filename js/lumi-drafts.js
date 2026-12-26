// ============================================================
// js/lumi-drafts.js - MOTOR DE BORRADORES FINANCIEROS PRELLENADOS (SOLO RAM)
// Arquitectura Local-First | Nunca guarda ni modifica saldos automaticamente
// ============================================================
(function () {
    'use strict';
    const __wrappedDraftApis = new WeakMap();
    const isLumiDraftsPrefDisabled = (...args) => {
        for (let i = 0; i < args.length; i++) {
            const a = args[i];
            if (a && typeof a === "object") {
                if (a.preferences?.enableLumiDrafts === false) return true;
                if (a.data?.preferences?.enableLumiDrafts === false) return true;
            }
        }
        if (globalThis.financeData?.preferences?.enableLumiDrafts === false) return true;
        if (typeof globalThis.isLumiPrefEnabled === "function" && !globalThis.isLumiPrefEnabled("drafts")) return true;
        return false;
    };
    const __wrapLumiDraftApi = (rawApi) => {
        if (!rawApi || typeof rawApi !== "object") return rawApi;
        if (__wrappedDraftApis.has(rawApi)) return __wrappedDraftApis.get(rawApi);
        const out = {};
        Object.keys(rawApi).forEach((k) => {
            const fn = rawApi[k];
            if (typeof fn === "function" && !/^(?:consume|purge|clear|reset|storeInternal)/i.test(k)) {
                out[k] = function (...callArgs) {
                    if (isLumiDraftsPrefDisabled(...callArgs)) {
                        return /^is|^has/i.test(k) ? false : null;
                    }
                    return fn.apply(this, callArgs);
                };
            } else {
                out[k] = fn;
            }
        });
        const frozen = Object.freeze(out);
        __wrappedDraftApis.set(rawApi, frozen);
        __wrappedDraftApis.set(frozen, frozen);
        return frozen;
    };

    const DRAFT_TTL_MS = 5 * 60 * 1000;
    const MAX_DRAFTS_IN_RAM = 6;
    const DRAFT_ID_RE = /^ld_[a-z0-9_]{4,24}$/;

    const draftStore = new Map();
    let draftSeq = 0;

    const r2 = (v) => (typeof round2 === 'function' ? round2(v) : Math.round((Number(v) || 0) * 100) / 100);
    const esc = (v) => (typeof globalThis.escapeHtml === 'function'
        ? globalThis.escapeHtml(v)
        : String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const norm = (s) => (globalThis.LumiNlpCore?.normalizeText
        ? globalThis.LumiNlpCore.normalizeText(s)
        : String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,;:()]/g, ' ').replace(/\s+/g, ' ').trim());
    const cleanLbl = (s) => (globalThis.LumiNlpCore?.cleanRawLabel
        ? globalThis.LumiNlpCore.cleanRawLabel(s)
        : (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(s) : String(s || '').trim()));
    const fmt = (v) => {
        const rawFormatted = typeof formatMoney === 'function' ? formatMoney(v) : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`;
        return `<span class="privacy-sensitive">${esc(rawFormatted)}</span>`;
    };

    const DRAFT_LEAD_RE = /^(?:por\s+favor\s+|porfa\s+|lumi\s+|ayudame\s+a\s+|quiero\s+|necesito\s+)?(?:registra(?:me|r)?|anota(?:me|r)?|apunta(?:me|r)?|agrega(?:me|r)?|ingresa(?:me|r)?|guarda(?:me|r)?|carga(?:me|r)?|crea(?:me)?\s+(?:un|una)|mete(?:me)?\s+(?:un|una)|nuevo\s+(?:gasto|ingreso|egreso)|nueva\s+(?:compra|transferencia))\b/;
    const HOWTO_OR_QUESTION_RE = /^(?:como\s+|donde\s+|cuando\s+|cuanto\s+|cuanta\s+|cual\s+|que\s+(?:es|son|pasa|significa)|puedo\s+|debo\s+|me\s+alcanza|si\s+)/;
    const DESTRUCTIVE_RE = /\b(?:borra(?:r|me)?|elimina(?:r|me)?|edita(?:r|me)?|modifica(?:r|me)?|cambia\s+mi\s+saldo|transfiere\s+ya|haz\s+el\s+pago)\b/;
    const NON_TX_DOMAIN_RE = /\b(?:bolsillo|bolsillos|cdt|cdts|cdat|cdats|certificado|presupuesto|meta\s+de\s+ahorro|nueva\s+cuenta|una\s+cuenta|mi\s+salario|mi\s+nomina|copia\s+de\s+seguridad|backup|pin)\b/;

    const isDraftRegistrationQuery = (rawText) => {
        const q = norm(rawText);
        if (!q || q.length < 6) return false;
        if (HOWTO_OR_QUESTION_RE.test(q)) return false;
        if (DESTRUCTIVE_RE.test(q)) return false;
        if (NON_TX_DOMAIN_RE.test(q) && !/\b(?:gasto|compra|egreso|ingreso|transferencia|abono)\b/.test(q)) return false;
        if (/\b(?:bolsillo|bolsillos|cdt|cdat|certificado)\b/.test(q) && /\b(?:crear|creo|nuevo|nueva|abrir|registrar)\b/.test(q)) return false;
        return DRAFT_LEAD_RE.test(q);
    };

    const detectDraftType = (qNorm) => {
        if (/\b(?:transferencia|transferir|pasar\s+plata|mover\s+plata|abono\s+a\s+(?:mi\s+)?(?:tarjeta|deuda|credito)|pago\s+(?:a|de)\s+(?:mi\s+)?(?:tarjeta|credito|prestamo))\b/.test(qNorm)) {
            return 'transfer';
        }
        if (/\b(?:ingreso|entrada|salario|nomina|sueldo|me\s+pagaron|recibi|cobre|venta|dividendo|dividendos|honorarios|bono|prima)\b/.test(qNorm) && !/\b(?:gasto|compra|egreso)\b/.test(qNorm)) {
            return 'income';
        }
        return 'expense';
    };

    const ACCOUNT_STOPWORDS = new Set(['el', 'la', 'los', 'las', 'mi', 'mis', 'un', 'una', 'cuenta', 'tarjeta', 'credito', 'debito', 'banco', 'de', 'del']);

    const scoreAccountSegment = (segNorm, accName) => {
        const cNorm = norm(cleanLbl(accName));
        if (!cNorm) return 0;
        if (segNorm === cNorm || segNorm.includes(cNorm) || (segNorm.length >= 3 && cNorm.includes(segNorm))) return 1.0;
        const segTokens = segNorm.split(/\s+/).filter((w) => w.length >= 2 && !ACCOUNT_STOPWORDS.has(w));
        const accTokens = cNorm.split(/\s+/).filter((w) => w.length >= 2 && !ACCOUNT_STOPWORDS.has(w));
        if (segTokens.length === 0 || accTokens.length === 0) return 0;
        let hits = 0;
        segTokens.forEach((t) => { if (accTokens.includes(t)) hits++; });
        return hits > 0 ? hits / Math.max(segTokens.length, accTokens.length) : 0;
    };

    const findBestAccountInText = (segmentText, accounts, excludeId = null) => {
        const segNorm = norm(segmentText);
        if (!segNorm) return { match: null, ambiguous: [] };
        const scored = accounts
            .filter((a) => a && String(a.id) !== String(excludeId))
            .map((a) => ({ acc: a, score: scoreAccountSegment(segNorm, a.name) }))
            .filter((x) => x.score >= 0.5)
            .sort((a, b) => b.score - a.score);
        if (scored.length === 0) return { match: null, ambiguous: [] };
        if (scored.length > 1 && (scored[0].score - scored[1].score) < 0.1) {
            return {
                match: null,
                ambiguous: scored.filter((x) => scored[0].score - x.score < 0.1).slice(0, 4).map((x) => ({
                    id: x.acc.id, name: cleanLbl(x.acc.name), category: x.acc.category
                }))
            };
        }
        return { match: scored[0].acc, ambiguous: [] };
    };

    const resolveTransferAccounts = (rawText, data) => {
        const accounts = Array.isArray(data?.customAccounts)
            ? data.customAccounts.filter((a) => a && !String(a.id).startsWith('CxC_'))
            : [];
        const cleanRaw = String(rawText || '').replace(/#[a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ-]+/g, ' ');
        const m = cleanRaw.match(/\b(?:de|desde)\s+([^,.;?!]+?)\s+(?:a|hacia|para)\s+([^,.;?!]+)$/i);
        if (!m) return { fromAcc: null, toAcc: null, ambiguousFrom: [], ambiguousTo: [] };
        const resFrom = findBestAccountInText(m[1], accounts, null);
        const resTo = findBestAccountInText(m[2], accounts, resFrom.match?.id || null);
        return {
            fromAcc: resFrom.match,
            toAcc: resTo.match,
            ambiguousFrom: resFrom.ambiguous,
            ambiguousTo: resTo.ambiguous
        };
    };

    const resolveCategorySelection = (draftType, ctx) => {
        if (draftType === 'transfer') return { value: '', label: '' };
        const pool = Array.isArray(ctx.data?.categories?.[draftType])
            ? ctx.data.categories[draftType].filter((c) => c && !c.isArchived)
            : [];
        if (pool.length === 0) return { value: '', label: '' };

        const qNorm = ctx.q || norm(ctx.raw);
        const qTokens = qNorm.split(/\s+/).filter(Boolean);

        // 1. Buscar coincidencia exacta de subcategoria en las categorias del tipo correcto
        for (const cat of pool) {
            const subs = Array.isArray(cat.subcategories) ? cat.subcategories.filter((s) => s && !s.isArchived) : [];
            for (const sub of subs) {
                const sNorm = norm(cleanLbl(sub.name));
                if (sNorm.length >= 3 && (qTokens.includes(sNorm) || qNorm.includes(sNorm))) {
                    return {
                        value: `${cat.name}::${sub.name}`,
                        label: `${cleanLbl(cat.name)} › ${cleanLbl(sub.name)}`
                    };
                }
            }
        }

        // 2. Usar entidad categoria ya resuelta por extractLumiEntities si coincide con el tipo
        const entCat = ctx.entities?.categoria;
        if (entCat && entCat.type === draftType) {
            const realCat = pool.find((c) => c.name === entCat.name || norm(cleanLbl(c.name)) === norm(entCat.cleanName));
            if (realCat) {
                const subName = ctx.entities?.subcategoria || 'General';
                const hasSub = subName !== 'General' && Array.isArray(realCat.subcategories) &&
                    realCat.subcategories.some((s) => s && !s.isArchived && s.name === subName);
                const finalSub = hasSub ? subName : 'General';
                return {
                    value: `${realCat.name}::${finalSub}`,
                    label: finalSub !== 'General' ? `${cleanLbl(realCat.name)} › ${cleanLbl(finalSub)}` : cleanLbl(realCat.name)
                };
            }
        }

        // 3. Fallback directo por nombre de categoria del tipo esperado
        for (const cat of pool) {
            const cNorm = norm(cleanLbl(cat.name));
            if (cNorm.length >= 3 && (qTokens.includes(cNorm) || qNorm.includes(cNorm))) {
                return { value: `${cat.name}::General`, label: cleanLbl(cat.name) };
            }
        }

        return { value: '', label: '' };
    };

    const resolveDraftDate = (ctx) => {
        const ref = ctx.now instanceof Date && !Number.isNaN(ctx.now.getTime()) ? ctx.now : new Date();
        const hz = ctx.entities?.horizonteTemporal;
        if (hz && hz.startDate && (hz.kind === 'yesterday' || hz.kind === 'yesterday_prev' || hz.kind === 'today')) {
            const [y, m, d] = hz.startDate.split('-').map(Number);
            if (y && m && d) {
                const dt = new Date(y, m - 1, d, 12, 0, 0);
                return { dateMs: dt.getTime(), dateIso: hz.startDate };
            }
        }
        const raw = String(ctx.raw || '');
        const isoM = raw.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
        if (isoM) {
            const dt = new Date(parseInt(isoM[1], 10), parseInt(isoM[2], 10) - 1, parseInt(isoM[3], 10), 12, 0, 0);
            if (!Number.isNaN(dt.getTime())) {
                return { dateMs: dt.getTime(), dateIso: dt.toLocaleDateString('en-CA') };
            }
        }
        const dmyM = raw.match(/\b(\d{1,2})\/(\d{1,2})\/(20\d{2})\b/);
        if (dmyM) {
            const dt = new Date(parseInt(dmyM[3], 10), parseInt(dmyM[2], 10) - 1, parseInt(dmyM[1], 10), 12, 0, 0);
            if (!Number.isNaN(dt.getTime())) {
                return { dateMs: dt.getTime(), dateIso: dt.toLocaleDateString('en-CA') };
            }
        }
        const today = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate(), ref.getHours(), ref.getMinutes(), 0);
        return { dateMs: today.getTime(), dateIso: today.toLocaleDateString('en-CA') };
    };

    const MERCHANT_BLOCKLIST = new Set([
        'efectivo', 'cuotas', 'cuota', 'pesos', 'cop', 'usd', 'eur', 'hoy', 'ayer', 'anteayer',
        'este mes', 'mes pasado', 'compras', 'alimentacion', 'transporte', 'vivienda', 'entretenimiento',
        'salud', 'salario', 'nomina', 'mi cuenta', 'mi tarjeta'
    ]);

    const extractMerchantAndDescription = (rawText, draftType, accountNames, catObj, tags) => {
        let work = String(rawText || '').trim();
        work = work.replace(/#[a-zA-Z0-9_\u00e1\u00e9\u00ed\u00f3\u00fa\u00c1\u00c9\u00cd\u00d3\u00da\u00f1\u00d1-]+/g, ' ');
        work = work.replace(/^(?:por\s+favor\s+|porfa\s+|lumi\s+|ayudame\s+a\s+|quiero\s+|necesito\s+)?(?:registra(?:me|r)?|anota(?:me|r)?|apunta(?:me|r)?|agrega(?:me|r)?|ingresa(?:me|r)?|guarda(?:me|r)?|carga(?:me|r)?|crea(?:me)?|mete(?:me)?)\s+/i, '');
        work = work.replace(/^(?:un|una|el|la|este|esta)\s+(?:nuevo\s+|nueva\s+)?(?:gasto|egreso|compra|ingreso|transferencia|movimiento|pago)\s*(?:de\s+|por\s+)?/i, '');
        work = work.replace(/\$?\s*\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?\s*(?:pesos|cop|mil|k|millones?|m)?/gi, ' ');
        work = work.replace(/\$?\s*\d+(?:[.,]\d+)?\s*(?:pesos|cop|mil|k|millones?|palos?|lucas?)\b/gi, ' ');
        work = work.replace(/\b(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscient[oa]s|trescient[oa]s|cuatrocient[oa]s|quinient[oa]s|seiscient[oa]s|setecient[oa]s|ochocient[oa]s|novecient[oa]s|medio|media)(?:\s+(?:y\s+)?(?:un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscient[oa]s|trescient[oa]s|cuatrocient[oa]s|quinient[oa]s|seiscient[oa]s|setecient[oa]s|ochocient[oa]s|novecient[oa]s|medio|media))*\s+(?:millones|millon|palos|palo|mil|lucas)\b(?:\s+pesos)?/gi, ' ');
        work = work.replace(/\b(?:a|en)\s+\d{1,2}\s+cuotas?\b/gi, ' ');
        work = work.replace(/\b(?:sin\s+interes(?:es)?|de\s+contado|hoy|ayer|anteayer)\b/gi, ' ');

        // 1. Retirar primero los nombres completos de cuentas/tarjetas y clausulas de medio de pago
        const accNorms = accountNames.map((n) => norm(n)).filter(Boolean);
        const accSigTokens = new Set();
        accNorms.forEach((an) => {
            an.split(/\s+/).forEach((tk) => {
                if (tk.length >= 3 && !ACCOUNT_STOPWORDS.has(tk)) accSigTokens.add(tk);
            });
        });

        for (const nm of [...accountNames].sort((a, b) => b.length - a.length)) {
            const escNm = nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            work = work.replace(new RegExp(`\\b(?:con|desde|hacia|para|en|de|a)?\\s*(?:la|el|mi)?\\s*(?:tarjeta|cuenta)?\\s*${escNm}\\b`, 'gi'), ' ');
        }
        // Limpiar menciones parciales de cuenta tras "con/desde/hacia" (ej. "con la Visa" cuando la cuenta se llama "Visa Clasica")
        work = work.replace(/\b(?:con|desde|hacia)\s+(?:la\s+|el\s+|mi\s+)?(?:tarjeta\s+|cuenta\s+)?([A-Za-z0-9\u00c0-\u024f]+(?:\s+[A-Za-z0-9\u00c0-\u024f]+){0,2})/gi, (frag, captured) => {
            const capTokens = norm(captured).split(/\s+/).filter(Boolean);
            if (capTokens.some((tk) => accSigTokens.has(tk))) return ' ';
            return frag;
        });

        // 2. Extraer comercio de "en <Comercio>" deteniendose en cualquier preposicion o delimitador
        let merchant = '';
        const enMatches = [...work.matchAll(/\ben\s+(?:el\s+|la\s+)?([A-Za-z0-9\u00c0-\u024f&.'-]+(?:\s+[A-Za-z0-9\u00c0-\u024f&.'-]+){0,2})/gi)];
        for (const em of enMatches) {
            let cand = String(em[1] || '').trim();
            cand = cand.split(/\s+(?:con|desde|hacia|para|por|sin|a\s+\d|hoy|ayer|anteayer)\b/i)[0].trim();
            while (/\s+(?:con|por|para|a|de|del|el|la|los|las)$/i.test(cand)) {
                cand = cand.replace(/\s+(?:con|por|para|a|de|del|el|la|los|las)$/i, '').trim();
            }
            const cNorm = norm(cand);
            if (!cNorm || cNorm.length < 2) continue;
            if (MERCHANT_BLOCKLIST.has(cNorm)) continue;
            if (accNorms.some((an) => an === cNorm || an.includes(cNorm) || cNorm.includes(an))) continue;
            if (catObj?.cleanName && norm(catObj.cleanName) === cNorm) continue;
            merchant = cand;
            const escCand = cand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            work = work.replace(new RegExp(`\\ben\\s+(?:el\\s+|la\\s+)?${escCand}\\b`, 'i'), ' ');
            break;
        }

        work = work
            .replace(/^[\s,.;:]+|[\s,.;:]+$/g, '')
            .replace(/^(?:de|por|en|para)\s+/i, '')
            .replace(/\s+(?:de|por|en|con|a|para)$/i, '')
            .replace(/\s+/g, ' ')
            .trim();

        let desc = work;
        if (!desc) {
            if (merchant) desc = merchant;
            else if (draftType === 'income') desc = 'Ingreso registrado con Lumi';
            else if (draftType === 'transfer') desc = 'Transferencia';
            else desc = catObj?.cleanName || 'Gasto';
        }
        desc = desc.charAt(0).toUpperCase() + desc.slice(1);

        const tagSuffix = Array.isArray(tags) && tags.length > 0
            ? ' ' + tags.map((t) => '#' + String(t).replace(/^#/, '')).join(' ')
            : '';
        const finalDesc = (desc + tagSuffix).trim().slice(0, 120);

        return { merchant: merchant.slice(0, 60), description: finalDesc };
    };

    const pruneExpiredDrafts = () => {
        const now = Date.now();
        draftStore.forEach((entry, key) => {
            if ((now - entry.createdAt) > DRAFT_TTL_MS) draftStore.delete(key);
        });
    };

    const storeDraftInRam = (payload) => {
        pruneExpiredDrafts();
        const id = `ld_${++draftSeq}_${Math.random().toString(36).slice(2, 8)}`;
        draftStore.set(id, { createdAt: Date.now(), payload });
        while (draftStore.size > MAX_DRAFTS_IN_RAM) {
            const firstKey = draftStore.keys().next().value;
            draftStore.delete(firstKey);
        }
        return id;
    };

    const consumeDraft = (draftId) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) {
            draftStore.clear();
            return null;
        }
        const id = String(draftId || '').trim();
        if (!DRAFT_ID_RE.test(id)) return null;
        pruneExpiredDrafts();
        const entry = draftStore.get(id);
        if (!entry) return null;
        draftStore.delete(id); // Un solo uso
        return { ...entry.payload };
    };

    const clearDrafts = () => {
        draftStore.clear();
    };

    const peekDraftCount = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) {
            draftStore.clear();
            return 0;
        }
        pruneExpiredDrafts();
        return draftStore.size;
    };

    const tryBuildDraftResponse = (ctx, SVG) => {
        SVG = SVG || { info: "", ok: "" };
        if (typeof isLumiDraftsPrefDisabled === "function" && isLumiDraftsPrefDisabled(ctx?.data)) return null;
        globalThis.LumiEvolution?.setInternalStoreTokenFn?.(storeDraftInRam);
        if (globalThis.LumiEvolution?.tryBuildAdvancedDraftResponse) {
            const adv = globalThis.LumiEvolution.tryBuildAdvancedDraftResponse(ctx, SVG, { storeDraftInRam, resolveCategorySelection, resolveDraftDate, findBestAccountInText, extractMerchantAndDescription });
            if (adv) return adv;
        }
        if (!ctx || !isDraftRegistrationQuery(ctx.raw)) return null;

        const qNorm = ctx.canonicalQ || ctx.q || norm(ctx.raw);
        const draftType = detectDraftType(qNorm);
        const amount = r2(ctx.extAmt || ctx.entities?.monto || 0);

        // 1. Validar monto obligatorio antes de preparar borrador
        if (!(amount > 0)) {
            return {
                title: 'Falta el valor para preparar tu borrador',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Entendí que quieres preparar un borrador de <b>${draftType === 'income' ? 'ingreso' : (draftType === 'transfer' ? 'transferencia' : 'gasto')}</b>, pero necesito el monto exacto. Escríbelo o díctalo así: <i>"Registra $ 45.000 de almuerzo en D1 con la Visa"</i>.`,
                intentId: 'H-DRAFT-INCOMPLETE',
                confidenceLevel: 'INSUFFICIENT_DATA',
                actions: []
            };
        }

        // 2. Resolver cuentas (con soporte de origen + destino en transferencias)
        let fromAcc = null;
        let toAcc = null;
        if (draftType === 'transfer') {
            const tr = resolveTransferAccounts(ctx.raw, ctx.data);
            if (tr.ambiguousFrom.length > 1) {
                const opts = tr.ambiguousFrom.map((a) => `<b>${esc(a.name)}</b>`).join(', ');
                return {
                    title: '¿Desde cuál cuenta sale la transferencia?',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Enconté varias cuentas coincidentes para el origen: ${opts}. Elige una para preparar tu borrador de <b>${fmt(amount)}</b>.`,
                    intentId: 'H-DRAFT-DISAMBIG',
                    needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: tr.ambiguousFrom, originalQuery: ctx.raw },
                    actions: []
                };
            }
            if (tr.ambiguousTo.length > 1) {
                const opts = tr.ambiguousTo.map((a) => `<b>${esc(a.name)}</b>`).join(', ');
                return {
                    title: '¿A cuál cuenta destino va la transferencia?',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Enconté varias cuentas destino coincidentes: ${opts}. Indícame cuál prefieres.`,
                    intentId: 'H-DRAFT-DISAMBIG',
                    needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: tr.ambiguousTo, originalQuery: ctx.raw },
                    actions: []
                };
            }
            fromAcc = tr.fromAcc;
            toAcc = tr.toAcc;
            if (!fromAcc && !toAcc && ctx.entities?.cuentaOCard && ctx.entities.cuentaOCard.category !== 'pocket') {
                if (ctx.entities.cuentaOCard.category === 'credit_card' || ctx.entities.cuentaOCard.category === 'debt') {
                    toAcc = ctx.entities.cuentaOCard;
                } else {
                    fromAcc = ctx.entities.cuentaOCard;
                }
            }
        } else {
            const ambAccs = ctx.entities?.ambiguities?.cuentaOCard;
            if (Array.isArray(ambAccs) && ambAccs.length > 1) {
                const opts = ambAccs.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                return {
                    title: '¿Con cuál cuenta o tarjeta preparo el borrador?',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Enconté varias opciones que coinciden: ${opts}. Dime cuál quieres usar para preparar el borrador de <b>${fmt(amount)}</b> sin equivocarme.`,
                    intentId: 'H-DRAFT-DISAMBIG',
                    needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: ambAccs, originalQuery: ctx.raw },
                    actions: []
                };
            }
            if (ctx.entities?.cuentaOCard && ctx.entities.cuentaOCard.category !== 'pocket') {
                fromAcc = ctx.entities.cuentaOCard;
            }
        }

        // 3. Resolver ambiguedad de categoria en gastos/ingresos
        if (draftType !== 'transfer') {
            const ambCats = ctx.entities?.ambiguities?.categoria;
            if (Array.isArray(ambCats) && ambCats.length > 1) {
                const opts = ambCats.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                return {
                    title: '¿En cuál categoría clasificamos este borrador?',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Enconté varias categorías posibles: ${opts}. Elige una para prellenar tu formulario.`,
                    intentId: 'H-DRAFT-DISAMBIG',
                    needsDisambiguation: { kind: 'entity', entityKey: 'categoria', options: ambCats, originalQuery: ctx.raw },
                    actions: []
                };
            }
        }

        const catSel = resolveCategorySelection(draftType, ctx);
        const dateInfo = resolveDraftDate(ctx);
        const accNames = [fromAcc?.name, toAcc?.name].filter(Boolean).map((n) => cleanLbl(n));
        const textFields = extractMerchantAndDescription(ctx.raw, draftType, accNames, ctx.entities?.categoria, ctx.entities?.etiquetas || []);

        const isCardOrRevolving = Boolean(fromAcc && (fromAcc.category === 'credit_card' || fromAcc.debtType === 'revolving'));
        const installments = (draftType === 'expense' && isCardOrRevolving && Number(ctx.entities?.cuotas) > 1)
            ? Math.max(1, Math.min(72, Math.round(Number(ctx.entities.cuotas))))
            : 1;

        const typeLabel = draftType === 'income' ? 'Ingreso' : (draftType === 'transfer' ? 'Transferencia' : 'Gasto');
        const payload = {
            type: draftType,
            modalTitle: `Revisar borrador de ${typeLabel}`,
            amount,
            account: fromAcc ? String(fromAcc.id) : '',
            accountName: fromAcc ? cleanLbl(fromAcc.name) : '',
            toAccount: toAcc ? String(toAcc.id) : '',
            toAccountName: toAcc ? cleanLbl(toAcc.name) : '',
            category: catSel.value,
            categoryLabel: catSel.label,
            merchant: textFields.merchant,
            description: textFields.description,
            dateMs: dateInfo.dateMs,
            dateIso: dateInfo.dateIso,
            installments,
            tags: Array.isArray(ctx.entities?.etiquetas) ? [...ctx.entities.etiquetas] : []
        };

        const draftId = storeDraftInRam(payload);

        const summaryRows = [
            `• <b>Tipo y monto:</b> ${typeLabel} por <b>${fmt(amount)}</b>`,
            catSel.label ? `• <b>Categoría:</b> ${esc(catSel.label)}` : '',
            textFields.merchant ? `• <b>Comercio:</b> ${esc(textFields.merchant)}` : '',
            textFields.description ? `• <b>Descripción:</b> ${esc(textFields.description)}` : '',
            draftType === 'transfer'
                ? `• <b>Ruta:</b> ${payload.accountName ? esc(payload.accountName) : '<i>Elegir origen</i>'} → ${payload.toAccountName ? esc(payload.toAccountName) : '<i>Elegir destino</i>'}`
                : (payload.accountName ? `• <b>Cuenta / Medio:</b> ${esc(payload.accountName)}${installments > 1 ? ` (${installments} cuotas)` : ''}` : '• <b>Cuenta / Medio:</b> <i>Confirmar en el formulario</i>'),
            `• <b>Fecha:</b> ${esc(dateInfo.dateIso)}`
        ].filter(Boolean).join('<br>');

        const __stdDraftOut = {
            title: `Borrador listo: ${typeLabel}`,
            answer: `<span style="color:var(--positive);">${SVG.ok}</span> <b>[Borrador en RAM — aún sin guardar]</b> Preparé los campos para que los revises y confirmes en el formulario oficial de Lumen:<br><br>${summaryRows}<br><br><small style="color:var(--text-muted);">No se ha modificado ningún saldo ni movimiento. Toca el botón para abrir el formulario prellenado, ajustar cualquier campo y guardar con todas las validaciones activas.</small>`,
            intentId: 'H-DRAFT-READY',
            draftMeta: { draftId, type: draftType, amount },
            actions: [
                { cmd: 'openLumiDraftTxFlow', args: [draftId], label: 'Revisar borrador (+)', icon: 'plus', variant: 'primary' }
            ],
            provenance: {
                epistemicClass: 'Borrador local pendiente de autorización',
                sourceFunctions: ['LumiDraftCore.tryBuildDraftResponse'],
                period: dateInfo.dateIso,
                filters: [],
                exclusions: [],
                assumptions: ['Requiere revisión y confirmación manual en el formulario oficial (+) de Lumen.'],
                limitations: ['El borrador expira en 5 minutos o al bloquear la bóveda.']
            }
        };
        return globalThis.LumiEvolution?.enrichStandardDraftWithGmfShield ? globalThis.LumiEvolution.enrichStandardDraftWithGmfShield(__stdDraftOut, payload) : __stdDraftOut;
    };

    const api = Object.freeze({
        isDraftRegistrationQuery,
        tryBuildDraftResponse,
        storeInternalToken: storeDraftInRam,
        consumeDraft,
        clearDrafts,
        peekDraftCount
    });

    try {
        Object.defineProperty(globalThis, 'LumiDraftCore', {
            value: __wrapLumiDraftApi(api), writable: false, configurable: false, enumerable: true
        });
    } catch {
        globalThis.LumiDraftCore = __wrapLumiDraftApi(api);
    }
})();
