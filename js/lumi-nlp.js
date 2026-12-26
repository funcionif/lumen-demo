// ============================================================
// js/lumi-nlp.js - MOTOR LINGUISTICO DE EXCLUSIONES, NEGACIONES Y PROCEDENCIA
// Arquitectura Local-First | Modulo puro sin dependencias DOM
// ============================================================
(function () {
    'use strict';

    const normalizeText = (str) => {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[¿?¡!.,;:()]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    };

    const cleanRawLabel = (str) => {
        if (typeof stripLeadingEmoji === 'function') return stripLeadingEmoji(str);
        return String(str || '').replace(/^[\s️‍\p{Extended_Pictographic}]+/gu, '').trim();
    };

    const CATEGORY_EXCLUSION_SYNONYMS = [
        { targetRe: /aliment|comida|mercado/i, triggers: ['mercado', 'supermercado', 'comida', 'restaurante', 'almuerzo', 'domicilio', 'rappi'] },
        { targetRe: /vivienda|servicio|arriendo|hogar/i, triggers: ['arriendo', 'alquiler', 'administracion', 'servicios', 'energia', 'agua', 'internet', 'luz', 'gas'] },
        { targetRe: /transporte|vehiculo|movilidad/i, triggers: ['gasolina', 'uber', 'didi', 'taxi', 'pasaje', 'peaje', 'parqueadero', 'soat'] },
        { targetRe: /entretenimiento|ocio|diversion/i, triggers: ['cine', 'salidas', 'ocio', 'streaming', 'netflix', 'spotify'] },
        { targetRe: /salud|medic/i, triggers: ['farmacia', 'drogueria', 'medico', 'eps', 'prepagada', 'gym', 'gimnasio'] },
        { targetRe: /compra|ropa|personal/i, triggers: ['ropa', 'zapatos', 'tecnologia'] }
    ];

    const EXCLUSION_STOPWORDS = new Set([
        'el', 'la', 'los', 'las', 'un', 'una', 'mi', 'mis', 'de', 'del', 'en', 'con',
        'tarjeta', 'cuenta', 'categoria', 'rubro', 'gasto', 'gastos', 'pagos', 'pago',
        'este', 'esta', 'mes', 'ano', 'pasado', 'actual'
    ]);

    const EXCLUSION_CLAUSE_RE = /(?:,?\s+|^)\b(?:sin\s+contar|sin\s+incluir|excluyendo|excepto|salvo)\s+([^?!.;]+)/i;

    const matchNameScore = (segNorm, segTokens, rawLabel) => {
        const cNorm = normalizeText(cleanRawLabel(rawLabel));
        if (!cNorm || cNorm.length < 2) return 0;
        const escaped = cNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`(?:^|\\s)${escaped}(?:\\s|$)`).test(segNorm)) return 1.0;
        const sig = cNorm.split(/\s+/).filter((w) => w.length >= 3 && !EXCLUSION_STOPWORDS.has(w));
        if (sig.length === 0) return 0;
        let hits = 0;
        sig.forEach((tk) => { if (segTokens.includes(tk)) hits++; });
        if (hits === 0) return 0;
        return hits === sig.length ? 0.92 : (hits / sig.length) * 0.8;
    };

    const extractExclusionClauses = (rawText, data = null) => {
        const raw = String(rawText || '');
        const match = EXCLUSION_CLAUSE_RE.exec(raw);
        if (!match) {
            return { mainText: raw, hasExclusions: false, exclusions: null };
        }

        const fullSpan = match[0];
        const rawClause = String(match[1] || '').trim();
        // Cortar la clausula si aparece una nueva pregunta o conjuncion de periodo ("en diciembre")
        const cleanClause = rawClause.replace(/\s+(?:en\s+(?:este\s+mes|el\s+mes\s+pasado|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b.*)$/i, '').trim();
        if (!cleanClause || cleanClause.length < 2) {
            return { mainText: raw, hasExclusions: false, exclusions: null };
        }

        const categories = [];
        const accounts = [];
        const tags = [];
        const seenCat = new Set();
        const seenAcc = new Set();
        const seenTag = new Set();

        const tagHits = cleanClause.match(/#([a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ-]+)/g);
        if (tagHits) {
            tagHits.forEach((tg) => {
                const c = tg.slice(1).toLowerCase();
                if (c && !seenTag.has(c)) { seenTag.add(c); tags.push(c); }
            });
        }

        const segments = cleanClause
            .replace(/#[a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ-]+/g, ' ')
            .split(/,|\s+(?:ni|y|e|o)\s+/i)
            .map((s) => s.trim())
            .filter((s) => s.length >= 2);

        const expCats = Array.isArray(data?.categories?.expense)
            ? data.categories.expense.filter((c) => c && !c.isArchived)
            : [];
        const accList = Array.isArray(data?.customAccounts)
            ? data.customAccounts.filter((a) => a && !String(a.id).startsWith('CxC_'))
            : [];

        for (const seg of segments) {
            const segNorm = normalizeText(seg);
            const segTokens = segNorm.split(/\s+/).filter(Boolean);
            if (segTokens.length === 0) continue;

            // 1. Buscar coincidencia en cuentas/tarjetas del usuario
            let bestAcc = null;
            let bestAccScore = 0;
            for (const acc of accList) {
                const sc = matchNameScore(segNorm, segTokens, acc.name);
                if (sc >= 0.72 && sc > bestAccScore) {
                    bestAccScore = sc;
                    bestAcc = acc;
                }
            }

            // 2. Buscar coincidencia en categorias del usuario (directa o por sinonimo)
            let bestCat = null;
            let bestCatScore = 0;
            for (const cat of expCats) {
                const sc = matchNameScore(segNorm, segTokens, cat.name);
                if (sc >= 0.72 && sc > bestCatScore) {
                    bestCatScore = sc;
                    bestCat = cat;
                }
            }
            if (!bestCat) {
                for (const syn of CATEGORY_EXCLUSION_SYNONYMS) {
                    if (syn.triggers.some((tr) => segTokens.includes(tr))) {
                        const hit = expCats.find((c) => syn.targetRe.test(normalizeText(cleanRawLabel(c.name))));
                        if (hit) { bestCat = hit; bestCatScore = 0.8; break; }
                    }
                }
            }

            if (bestAcc && bestAccScore >= bestCatScore) {
                const idKey = String(bestAcc.id);
                if (!seenAcc.has(idKey)) {
                    seenAcc.add(idKey);
                    accounts.push({ id: bestAcc.id, name: cleanRawLabel(bestAcc.name), category: bestAcc.category });
                }
            } else if (bestCat) {
                const cClean = cleanRawLabel(bestCat.name);
                const cKey = normalizeText(cClean);
                if (!seenCat.has(cKey)) {
                    seenCat.add(cKey);
                    categories.push({ name: bestCat.name, cleanName: cClean });
                }
            }
        }

        const hasExclusions = categories.length > 0 || accounts.length > 0 || tags.length > 0;
        if (!hasExclusions) {
            return { mainText: raw, hasExclusions: false, exclusions: null };
        }

        // Retirar solo el fragmento de la clausula de exclusion (conservando cualquier periodo posterior)
        const periodTailMatch = rawClause.match(/(\s+en\s+(?:este\s+mes|el\s+mes\s+pasado|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b.*)$/i);
        const tailToKeep = periodTailMatch ? periodTailMatch[1] : '';
        const mainText = (raw.slice(0, match.index) + ' ' + tailToKeep + ' ' + raw.slice(match.index + fullSpan.length))
            .replace(/\s+/g, ' ')
            .trim();

        const labels = [
            ...categories.map((c) => c.cleanName),
            ...accounts.map((a) => a.name),
            ...tags.map((t) => '#' + t)
        ];

        return {
            mainText,
            hasExclusions: true,
            exclusions: { categories, accounts, tags, labels, rawClause: cleanClause }
        };
    };

    const PROVENANCE_QUERY_RE = /\b(?:de\s+donde\s+(?:salio|sacaste|viene|vienen)\s+(?:ese|esa|eso|el|la|los|las)?\s*(?:numero|cifra|dato|valor|resultado|monto|calculo)|como\s+(?:calculaste|sacaste|obtuviste|hiciste)\s+(?:eso|ese\s+calculo|ese\s+numero|esa\s+cifra|ese\s+resultado)|que\s+(?:supuestos|datos|formula|fuente)\s+(?:usaste|utilizaste|tomaste)|explicame\s+(?:ese\s+calculo|de\s+donde\s+salio))\b/;

    const isProvenanceQuery = (normQuery) => {
        const q = normalizeText(normQuery);
        return Boolean(q && PROVENANCE_QUERY_RE.test(q));
    };

    const api = Object.freeze({
        normalizeText,
        cleanRawLabel,
        extractExclusionClauses,
        isProvenanceQuery
    });

    try {
        Object.defineProperty(globalThis, 'LumiNlpCore', {
            value: api, writable: false, configurable: false, enumerable: true
        });
    } catch {
        globalThis.LumiNlpCore = api;
    }
})();
