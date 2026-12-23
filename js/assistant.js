// ============================================================
// LUMI - TU COPILOTO LOCAL (assistant.js) - EDICIÓN OMNISCIENTE
// Personalidad: Amigo Experto y Empático | 100% Offline | Cero Emojis
// Incluye System Prompt embebido y guías de uso local-first.
// ============================================================

// Lumi opera 100% offline sobre datos locales sin prompts externos en el ámbito global.

(function () {
    const normalizeText = (str) => {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[¿?¡!.,;:()]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    };

    const esc = (v) => (typeof window.escapeHtml === 'function'
        ? window.escapeHtml(v)
        : String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

    const cleanRawLabel = (str) => {
        if (typeof stripLeadingEmoji === 'function') return stripLeadingEmoji(str);
        return String(str || '').replace(/^[\s\uFE0F\u200D\p{Extended_Pictographic}]+/gu, '').trim();
    };

    const cleanLabel = (str) => esc(cleanRawLabel(str));

    const r2 = (v) => (typeof round2 === 'function' ? round2(v) : Math.round((Number(v) || 0) * 100) / 100);
    const fmt = (v) => {
        const rawFormatted = typeof formatMoney === 'function' ? formatMoney(v) : `$ ${v}`;
        return `<span class="privacy-sensitive">${esc(rawFormatted)}</span>`;
    };
    const pluralWord = (n, singular, pluralForm) => (Math.abs(Number(n) || 0) === 1 ? singular : pluralForm);
    const plural = (n, singular, pluralForm) => `${n} ${pluralWord(n, singular, pluralForm)}`;
    const isRefundTx = (t) => Boolean(t && ((typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) || t.isRefund));
    const txMonthId = (t) => (typeof getTxMonthId === 'function' ? getTxMonthId(t) : (t?.monthId || ''));
    const isCompanionTx = (t) => Boolean(t && t.isSharedTrip && t.paidBy === 'companion');
    const safeParseLocal = (key, fallback = null) => {
        try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; }
    };
    let lumiSessionEpoch = 0;

    const SVG = {
        ok: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px; margin-right:5px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
        warn: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px; margin-right:5px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
        info: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px; margin-right:5px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
        card: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px; margin-right:5px;"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`,
        flame: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px; margin-right:5px;"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>`,
        chart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:-2px; margin-right:5px;"><line x1="12" y1="20" x2="12" y2="10"/><line x1="18" y1="20" x2="18" y2="4"/><line x1="6" y1="20" x2="6" y2="16"/></svg>`,
        tip: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px; color:var(--accent);"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`
    };

    const renderTip = (text) => `
        <div style="margin-top:12px; padding:9px 12px; border-radius:12px; background:color-mix(in srgb, var(--accent) 11%, transparent); border:1px solid color-mix(in srgb, var(--accent) 25%, transparent); display:flex; align-items:flex-start; gap:8px; color:color-mix(in srgb, var(--accent) 75%, var(--text-main)); font-size:0.7188rem; font-weight:600; line-height:1.45;">
            ${SVG.tip}
            <span>${text}</span>
        </div>
    `;

    const getUserFirstName = () => {
        try {
            const rawAuth = typeof authData !== 'undefined' && authData
                ? authData
                : JSON.parse(localStorage.getItem('myFinancesAuth') || 'null');
            if (rawAuth && rawAuth.name) return String(rawAuth.name).trim().split(/\s+/)[0];
        } catch (e) {}
        return '';
    };

    const getLiveSnapshot = (monthId) => {
        if (typeof computeBalancesUpTo === 'function') return computeBalancesUpTo(monthId);
        return { bals: typeof currentBalances !== 'undefined' ? currentBalances : {}, assetsTotal: 0, liabilitiesTotal: 0 };
    };

    const parseTokenAsCOP = (tokenStr) => {
        const s = String(tokenStr || '').trim();
        if (!s) return 0;
        if (typeof parseMoneyInput === 'function') {
            return Math.max(0, r2(parseMoneyInput(s)));
        }
        if (/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(s)) {
            return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
        }
        if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(s)) {
            return parseFloat(s.replace(/,/g, '')) || 0;
        }
        return parseFloat(s.replace(',', '.')) || 0;
    };

    const isWithinEditDistance1 = (a, b) => {
        if (a === b) return true;
        const la = a.length;
        const lb = b.length;
        if (Math.abs(la - lb) > 1) return false;
        let i = 0;
        let j = 0;
        let edits = 0;
        while (i < la && j < lb) {
            if (a[i] === b[j]) {
                i++;
                j++;
            } else if (i + 1 < la && j + 1 < lb && a[i] === b[j + 1] && a[i + 1] === b[j]) {
                edits++;
                if (edits > 1) return false;
                i += 2;
                j += 2;
            } else {
                edits++;
                if (edits > 1) return false;
                if (la > lb) i++;
                else if (lb > la) j++;
                else { i++; j++; }
            }
        }
        if (i < la || j < lb) edits++;
        return edits <= 1;
    };

    const MONTHS_ES_MAP = {
        enero: 0, ene: 0,
        febrero: 1, feb: 1,
        marzo: 2, mar: 2,
        abril: 3, abr: 3,
        mayo: 4, may: 4,
        junio: 5, jun: 5,
        julio: 6, jul: 6,
        agosto: 7, ago: 7,
        septiembre: 8, setiembre: 8, sep: 8, sept: 8,
        octubre: 9, oct: 9,
        noviembre: 10, nov: 10,
        diciembre: 11, dic: 11
    };

    const MONTHS_ES_NAMES = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];

    const SPANISH_NUM_WORDS = {
        un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5,
        seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
        trece: 13, catorce: 14, quince: 15, dieciseis: 16, dieciocho: 18,
        veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50,
        sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
        cien: 100, ciento: 100, doscientos: 200, trescientos: 300,
        cuatrocientos: 400, quinientos: 500, seiscientos: 600,
        setecientos: 700, ochocientos: 800, novecientos: 900
    };

    const ENTITY_STOPWORDS = new Set([
        'tc', 'de', 'la', 'el', 'los', 'las', 'mi', 'mis', 'un', 'una', 'unos', 'unas',
        'cuenta', 'cuentas', 'tarjeta', 'tarjetas', 'credito', 'debito', 'banco',
        'bolsillo', 'bolsillos', 'prestamo', 'prestamos', 'deuda', 'deudas', 'cupo',
        'pago', 'pagar', 'con', 'en', 'por', 'para', 'del', 'al', 'y', 'o', 'a', 'me', 'debe', 'deben'
    ]);

    const CATEGORY_SYNONYMS_ES = [
        { targetRe: /aliment|comida|mercado/i, triggers: ['mercado', 'supermercado', 'comida', 'restaurante', 'almuerzo', 'desayuno', 'cena', 'cafe', 'domicilio', 'rappi', 'fruver'] },
        { targetRe: /vivienda|servicio|arriendo|hogar/i, triggers: ['arriendo', 'alquiler', 'administracion', 'servicios', 'energia', 'agua', 'internet', 'luz', 'gas'] },
        { targetRe: /transporte|vehiculo|movilidad/i, triggers: ['gasolina', 'uber', 'didi', 'taxi', 'transmilenio', 'metro', 'pasaje', 'peaje', 'parqueadero', 'soat'] },
        { targetRe: /entretenimiento|ocio|diversion/i, triggers: ['cine', 'salidas', 'ocio', 'streaming', 'netflix', 'spotify', 'juegos', 'concierto'] },
        { targetRe: /salud|medic/i, triggers: ['farmacia', 'drogueria', 'medico', 'eps', 'prepagada', 'gym', 'gimnasio', 'odontologo'] },
        { targetRe: /compra|ropa|personal/i, triggers: ['ropa', 'zapatos', 'tenis', 'tienda', 'tecnologia'] },
        { targetRe: /cuota|interes/i, triggers: ['cuotas', 'intereses', 'manejo', 'comision'] }
    ];

    const parseSpanishWordQuantity = (phrase) => {
        const parts = String(phrase || '').trim().split(/\s+/).filter((p) => p && p !== 'y');
        if (parts.length === 0) return 0;
        let total = 0;
        for (let i = 0; i < parts.length; i++) {
            const w = parts[i];
            if (w === 'medio' || w === 'media') {
                total += 0.5;
            } else if (SPANISH_NUM_WORDS[w] !== undefined) {
                total += SPANISH_NUM_WORDS[w];
            } else if (/^\d+(?:[.,]\d+)?$/.test(w)) {
                total += parseFloat(w.replace(',', '.')) || 0;
            } else {
                return 0;
            }
        }
        return total;
    };

    const formatLocalIso = (d) => {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    };

    const scoreCandidateTokens = (qNorm, qTokens, candidateName, extraStopwords = ENTITY_STOPWORDS) => {
        const cNorm = normalizeText(cleanRawLabel(candidateName));
        if (!cNorm) return 0;
        if (cNorm.length >= 3 && new RegExp(`(?:^|\\s)${cNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`).test(qNorm)) {
            return 1.0;
        }
        const rawTokens = cNorm.split(/\s+/).filter((w) => w.length >= 2);
        const sigTokens = rawTokens.filter((w) => !extraStopwords.has(w));
        if (sigTokens.length === 0) return 0;

        let matchedWeight = 0;
        let bestSingle = 0;
        sigTokens.forEach((tok) => {
            if (qTokens.includes(tok)) {
                matchedWeight += 1;
                bestSingle = Math.max(bestSingle, 0.92);
            } else if (tok.length >= 5) {
                const fuzzy = qTokens.some((qt) => qt.length >= 5 && isWithinEditDistance1(qt, tok));
                if (fuzzy) {
                    matchedWeight += 0.75;
                    bestSingle = Math.max(bestSingle, 0.72);
                }
            }
        });
        if (matchedWeight <= 0) return 0;
        const coverage = matchedWeight / sigTokens.length;
        return Math.min(0.98, r2(bestSingle * (0.65 + 0.35 * coverage)));
    };

    const extractLumiEntities = (rawText, data = null, refDate = null) => {
        const raw = String(rawText || '').trim();
        const now = refDate instanceof Date && !Number.isNaN(refDate.getTime())
            ? new Date(refDate.getTime())
            : (typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date());
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);

        const entities = {
            monto: 0,
            montos: [],
            moneda: 'COP',
            cuotas: null,
            sinInteres: false,
            tasa: null,
            plazoDias: null,
            cuentaOCard: null,
            categoria: null,
            subcategoria: null,
            personaCxC: null,
            mesOAnio: null,
            horizonteTemporal: null,
            etiqueta: null,
            etiquetas: [],
            confidence: {},
            ambiguities: {},
            raw
        };

        if (!raw) return entities;

        // 1. Etiquetas explícitas (#tag)
        const tagMatches = raw.match(/#([a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ-]+)/g);
        if (tagMatches) {
            const seenTags = new Set();
            tagMatches.forEach((m) => {
                const cleanTg = m.slice(1).toLowerCase();
                if (cleanTg && !seenTags.has(cleanTg)) {
                    seenTags.add(cleanTg);
                    entities.etiquetas.push(cleanTg);
                }
            });
            if (entities.etiquetas.length > 0) {
                entities.etiqueta = entities.etiquetas[0];
                entities.confidence.etiqueta = 1.0;
            }
        }

        // Copia de trabajo sin acentos conservando $ y % para extracción secuencial con enmascarado
        let work = raw
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/#[a-z0-9_-]+/g, ' ');

        // 2. Proteger expresiones fijas que contienen números (no son montos ni cuotas)
        work = work
            .replace(/\b4\s*x\s*1000\b/g, ' __GMF__ ')
            .replace(/\b50\s*[\/ ]\s*30\s*[\/ ]\s*20\b/g, ' __REGLA503020__ ')
            .replace(/\b[12]q\b/g, ' __QUINCENA__ ')
            .replace(/\b\d+(?:[.,]\d+)?\s*uvt\b/g, ' __UVT__ ')
            .replace(/\b\d+(?:[.,]\d+)?\s*smmlv\b/g, ' __SMMLV__ ');

        // 3. Moneda
        if (/\b(?:usd|us\$|dolar(?:es)?)\b|us\$/i.test(work)) {
            entities.moneda = 'USD';
            entities.confidence.moneda = 0.95;
        } else if (/\b(?:eur|euro(?:s)?)\b|€/i.test(work)) {
            entities.moneda = 'EUR';
            entities.confidence.moneda = 0.95;
        } else {
            entities.confidence.moneda = 0.8;
        }

        // 4. Tasas porcentuales (% / E.A. / M.V.) y 0% interés
        if (/\b(?:sin\s+interes(?:es)?|cero\s+interes(?:es)?|0\s*%)\b/.test(work)) {
            entities.sinInteres = true;
            entities.confidence.sinInteres = 0.95;
        }

        work = work.replace(/(\d+(?:[.,]\d+)?)\s*%\s*(?:(e\.?\s*a\.?|anual|m\.?\s*v\.?|mensual))?/g, (full, numStr, tipoRaw) => {
            const val = parseFloat(String(numStr).replace(',', '.'));
            if (Number.isFinite(val)) {
                let tipo = 'unknown';
                if (tipoRaw) {
                    const tClean = tipoRaw.replace(/[\s.]/g, '');
                    tipo = (tClean === 'ea' || tClean === 'anual') ? 'annual' : 'monthly';
                }
                if (entities.tasa === null) {
                    entities.tasa = { valor: r2(val), tipo };
                    entities.confidence.tasa = tipo !== 'unknown' ? 1.0 : 0.9;
                    if (val === 0) {
                        entities.sinInteres = true;
                        entities.confidence.sinInteres = 0.95;
                    }
                }
            }
            return ' __TASA__ ';
        });

        // 5. Horizonte temporal relativo y fechas explícitas (antes de montos para no leer años/días)
        const setHorizon = (kind, startDt, endDt, days, conf = 0.9) => {
            if (entities.horizonteTemporal) return;
            entities.horizonteTemporal = {
                kind,
                startDate: formatLocalIso(startDt),
                endDate: formatLocalIso(endDt),
                days
            };
            entities.confidence.horizonteTemporal = conf;
        };

        work = work.replace(/\bhace\s+(un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\d{1,2})\s+(dias?|semanas?|mes(?:es)?)\b/g, (full, qtyRaw, unit) => {
            const qty = parseSpanishWordQuantity(qtyRaw) || parseInt(qtyRaw, 10) || 1;
            const days = unit.startsWith('semana') ? qty * 7 : (unit.startsWith('mes') ? qty * 30 : qty);
            const startDt = new Date(todayStart.getTime());
            startDt.setDate(startDt.getDate() - days);
            setHorizon(unit.startsWith('semana') ? 'last_n_weeks' : (unit.startsWith('mes') ? 'last_n_months' : 'last_n_days'), startDt, todayStart, days, 0.95);
            return ' __HORIZON__ ';
        });

        work = work.replace(/\bultim[oa]s?\s+(\d{1,3}|dos|tres|seis)\s+(dias?|semanas?|mes(?:es)?)\b/g, (full, qtyRaw, unit) => {
            const qty = parseSpanishWordQuantity(qtyRaw) || parseInt(qtyRaw, 10) || 1;
            const days = unit.startsWith('semana') ? qty * 7 : (unit.startsWith('mes') ? qty * 30 : qty);
            const startDt = new Date(todayStart.getTime());
            startDt.setDate(startDt.getDate() - days);
            setHorizon(unit.startsWith('semana') ? 'last_n_weeks' : (unit.startsWith('mes') ? 'last_n_months' : 'last_n_days'), startDt, todayStart, days, 0.95);
            return ' __HORIZON__ ';
        });

        if (/\banteayer\b/.test(work)) {
            const d = new Date(todayStart.getTime()); d.setDate(d.getDate() - 2);
            setHorizon('yesterday_prev', d, d, 1, 0.95);
        } else if (/\bayer\b/.test(work)) {
            const d = new Date(todayStart.getTime()); d.setDate(d.getDate() - 1);
            setHorizon('yesterday', d, d, 1, 0.95);
        } else if (/\besta\s+semana\b/.test(work)) {
            const d = new Date(todayStart.getTime());
            const dow = d.getDay() === 0 ? 6 : d.getDay() - 1;
            d.setDate(d.getDate() - dow);
            setHorizon('this_week', d, todayStart, dow + 1, 0.9);
        } else if (/\bsemana\s+pasada\b/.test(work)) {
            const endD = new Date(todayStart.getTime());
            const dow = endD.getDay() === 0 ? 6 : endD.getDay() - 1;
            endD.setDate(endD.getDate() - dow - 1);
            const startD = new Date(endD.getTime());
            startD.setDate(startD.getDate() - 6);
            setHorizon('last_week', startD, endD, 7, 0.9);
        } else if (/\bhoy\b/.test(work)) {
            setHorizon('today', todayStart, todayStart, 1, 0.85);
        }

        // Fechas completas DD/MM/YYYY o YYYY-MM-DD
        work = work.replace(/\b(?:\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/g, ' __FECHA__ ');

        // 6. Mes o Año (relativos y explícitos)
        const buildMonthEntity = (year, mIdx, isRelative, yearInferred = false) => ({
            year,
            monthIndex: mIdx,
            monthId: `${year}-${String(mIdx + 1).padStart(2, '0')}`,
            label: `${MONTHS_ES_NAMES[mIdx]} de ${year}`,
            isRelative,
            yearInferred
        });

        const baseMonthId = typeof getMonthId === 'function' ? getMonthId(now) : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const [baseY, baseM] = baseMonthId.split('-').map(Number);

        if (/\b(?:mes\s+pasado|mes\s+anterior)\b/.test(work)) {
            const d = new Date(baseY, baseM - 2, 1);
            entities.mesOAnio = buildMonthEntity(d.getFullYear(), d.getMonth(), true, false);
            entities.confidence.mesOAnio = 0.95;
        } else if (/\b(?:proximo\s+mes|mes\s+que\s+viene|siguiente\s+mes|mes\s+siguiente)\b/.test(work)) {
            const d = new Date(baseY, baseM, 1);
            entities.mesOAnio = buildMonthEntity(d.getFullYear(), d.getMonth(), true, false);
            entities.confidence.mesOAnio = 0.95;
        } else if (/\b(?:este\s+mes|mes\s+actual)\b/.test(work)) {
            entities.mesOAnio = buildMonthEntity(baseY, baseM - 1, true, false);
            entities.confidence.mesOAnio = 0.95;
        }

        const monthNamesPattern = Object.keys(MONTHS_ES_MAP).sort((a, b) => b.length - a.length).join('|');
        const monthRegex = new RegExp(`\\b(${monthNamesPattern})(?:\\s+(?:de\\s+|del\\s+)?(20\\d{2}))?\\b`, 'g');
        work = work.replace(monthRegex, (full, mToken, yearStr) => {
            const mIdx = MONTHS_ES_MAP[mToken];
            if (mIdx !== undefined && (!entities.mesOAnio || entities.mesOAnio.isRelative)) {
                const yr = yearStr ? parseInt(yearStr, 10) : now.getFullYear();
                entities.mesOAnio = buildMonthEntity(yr, mIdx, false, !yearStr);
                entities.confidence.mesOAnio = yearStr ? 1.0 : 0.9;
            }
            return yearStr ? ' __MESANIO__ ' : full;
        });

        // Enmascarar años sueltos (2020-2039) que no lleven $ ni escala monetaria
        work = work.replace(/(?<![$\d.,])\b(20[2-3]\d)\b(?!\s*(?:k|mil|m|millon|millones|cop|usd|eur)\b)/g, (full, yrStr) => {
            if (!entities.mesOAnio) {
                const yr = parseInt(yrStr, 10);
                entities.mesOAnio = { year: yr, monthIndex: null, monthId: null, label: String(yr), isRelative: false, yearInferred: false };
                entities.confidence.mesOAnio = 0.85;
            }
            return ' __ANIO__ ';
        });

        // 7. Plazo en días (CDT/CDAT) y Cuotas
        const isCdtContext = /\b(?:cdt|cdat|renta\s+fija|certificado)\b/.test(work);
        work = work.replace(/\b(\d{1,4})\s*dias?\b/g, (full, dStr) => {
            const dVal = parseInt(dStr, 10);
            if (dVal >= 1 && dVal <= 3650 && entities.plazoDias === null) {
                entities.plazoDias = dVal;
                entities.confidence.plazoDias = 0.95;
            }
            return ' __DIAS__ ';
        });

        work = work.replace(/\b(?:a\s+|en\s+)?(\d{1,2}|una|un|dos|tres|cuatro|cinco|seis|doce|veinticuatro|treinta\s+y\s+seis)\s*cuotas?\b/g, (full, qStr) => {
            const qVal = parseInt(qStr, 10) || parseSpanishWordQuantity(qStr);
            if (qVal >= 1 && qVal <= 72 && entities.cuotas === null) {
                entities.cuotas = Math.round(qVal);
                entities.confidence.cuotas = 1.0;
            }
            return ' __CUOTAS__ ';
        });

        if (/\b(?:de\s+contado|un\s+solo\s+pago|una\s+sola\s+cuota)\b/.test(work) && entities.cuotas === null) {
            entities.cuotas = 1;
            entities.confidence.cuotas = 0.95;
        }

        work = work.replace(/\b(?:a|en)\s+(\d{1,2}|dos|tres|seis|doce)\s+(meses|pagos?)\b/g, (full, nStr, unit) => {
            const nVal = parseInt(nStr, 10) || parseSpanishWordQuantity(nStr);
            if (nVal >= 1 && nVal <= 72) {
                if (isCdtContext && unit === 'meses' && entities.plazoDias === null) {
                    entities.plazoDias = Math.round(nVal * 30);
                    entities.confidence.plazoDias = 0.85;
                } else if (entities.cuotas === null) {
                    entities.cuotas = Math.round(nVal);
                    entities.confidence.cuotas = 0.9;
                }
            }
            return ' __PLAZO__ ';
        });

        // 8. Montos colombianos (en palabras y numéricos)
        const foundAmounts = [];
        const pushAmount = (val, conf, rawMatch) => {
            const clean = r2(val);
            if (clean > 0 && Number.isFinite(clean)) {
                foundAmounts.push({ value: clean, confidence: conf, raw: String(rawMatch || '').trim() });
            }
        };

        // 8A. Fracciones/palabras: "medio millon", "un millon y medio", "dos millones", "trescientos cincuenta mil"
        work = work.replace(/\bmedio\s+millon\b/g, (m) => {
            pushAmount(500000, 0.98, m);
            return ' __MONTO__ ';
        });

        const wordNumAlt = Object.keys(SPANISH_NUM_WORDS).sort((a, b) => b.length - a.length).join('|');
        const wordMillionRe = new RegExp(`\\b((?:${wordNumAlt})(?:\\s+(?:y\\s+)?(?:${wordNumAlt}))?)\\s+(millon(?:es)?)(\\s+y\\s+medio)?(?:\\s+((?:${wordNumAlt})(?:\\s+(?:y\\s+)?(?:${wordNumAlt}))?)\\s+mil)?\\b`, 'g');
        work = work.replace(wordMillionRe, (full, qtyWords, _unit, halfSuffix, extraThousandsWords) => {
            const base = parseSpanishWordQuantity(qtyWords);
            if (base > 0) {
                const extraThousands = extraThousandsWords ? parseSpanishWordQuantity(extraThousandsWords) * 1000 : 0;
                const total = (base + (halfSuffix ? 0.5 : 0)) * 1000000 + extraThousands;
                pushAmount(total, 0.96, full);
                return ' __MONTO__ ';
            }
            return full;
        });

        const wordThousandRe = new RegExp(`\\b((?:${wordNumAlt})(?:\\s+(?:y\\s+)?(?:${wordNumAlt}))?)\\s+mil\\b`, 'g');
        work = work.replace(wordThousandRe, (full, qtyWords) => {
            const base = parseSpanishWordQuantity(qtyWords);
            if (base > 0) {
                pushAmount(base * 1000, 0.95, full);
                return ' __MONTO__ ';
            }
            return full;
        });

        // 8B. Numéricos con escala: "1.2 millones", "1,2 millones", "350 mil", "50k", "$2m"
        work = work.replace(/\$?\s*(\d+(?:[.,]\d+)?)\s*(k|mil|m|millon|millones)\b/g, (full, numStr, unit) => {
            const isThousandsSep = /^\d{1,3}(?:\.\d{3})+$/.test(numStr);
            const numVal = isThousandsSep
                ? parseFloat(numStr.replace(/\./g, ''))
                : parseFloat(numStr.replace(',', '.'));
            if (Number.isFinite(numVal) && numVal > 0) {
                const mult = (unit === 'm' || unit.startsWith('millon')) ? 1000000 : 1000;
                pushAmount(numVal * mult, 0.98, full);
                return ' __MONTO__ ';
            }
            return full;
        });

        // 8C. Numéricos estándar colombianos: "$350000", "350.000", "1.250.000,50"
        work = work.replace(/(\$)?\s*(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/g, (full, hasDollar, numToken) => {
            const val = parseTokenAsCOP(numToken);
            if (val >= 100 || (hasDollar && val > 0)) {
                pushAmount(val, hasDollar ? 0.98 : 0.9, full);
                return ' __MONTO__ ';
            }
            return full;
        });

        if (foundAmounts.length > 0) {
            entities.montos = foundAmounts;
            const bestAmt = [...foundAmounts].sort((a, b) => b.confidence - a.confidence || b.value - a.value)[0];
            entities.monto = bestAmt.value;
            entities.confidence.monto = bestAmt.confidence;
        }

        // 9. Entidades del catálogo real del usuario (sin inventar datos)
        const qNorm = normalizeText(raw);
        const qTokens = qNorm.split(/\s+/).filter(Boolean);

        if (data && typeof data === 'object') {
            // 9A. Cuentas, Tarjetas, Préstamos y Bolsillos
            const accountPool = [
                ...(Array.isArray(data.customAccounts) ? data.customAccounts.filter((a) => a && !String(a.id).startsWith('CxC_')) : []),
                ...(Array.isArray(data.pockets) ? data.pockets.map((p) => ({ id: p.id, name: p.name, category: 'pocket' })) : [])
            ];

            const accScored = accountPool
                .map((acc) => ({
                    id: acc.id,
                    name: cleanRawLabel(acc.name),
                    category: acc.category || 'asset',
                    debtType: acc.debtType || null,
                    score: scoreCandidateTokens(qNorm, qTokens, acc.name)
                }))
                .filter((item) => item.score >= 0.65)
                .sort((a, b) => b.score - a.score);

            if (accScored.length === 1) {
                entities.cuentaOCard = accScored[0];
                entities.confidence.cuentaOCard = accScored[0].score;
            } else if (accScored.length > 1) {
                const [first, second] = accScored;
                if (first.score - second.score >= 0.1) {
                    entities.cuentaOCard = first;
                    entities.confidence.cuentaOCard = first.score;
                } else {
                    const tied = accScored.filter((c) => first.score - c.score < 0.1).slice(0, 4);
                    entities.ambiguities.cuentaOCard = tied.map((c) => ({ id: c.id, name: c.name, category: c.category }));
                    entities.confidence.cuentaOCard = 0.45;
                }
            }

            // 9B. Personas CxC_ y acompañante de viaje
            const cxcPool = (Array.isArray(data.customAccounts) ? data.customAccounts : [])
                .filter((a) => a && String(a.id).startsWith('CxC_') && a.id !== 'CxC_Gastos_Acompanante')
                .map((a) => ({
                    id: a.id,
                    name: cleanRawLabel(a.name).replace(/^Me debe:\s*/i, '').trim()
                }))
                .filter((a) => a.name.length >= 2);

            if (data.tripMode?.active && data.tripMode?.companionName) {
                const compName = cleanRawLabel(data.tripMode.companionName);
                if (compName && !cxcPool.some((c) => normalizeText(c.name) === normalizeText(compName))) {
                    cxcPool.push({ id: 'CxC_Gastos_Acompanante', name: compName });
                }
            }

            const personScored = cxcPool
                .map((p) => ({ ...p, score: scoreCandidateTokens(qNorm, qTokens, p.name) }))
                .filter((p) => p.score >= 0.7)
                .sort((a, b) => b.score - a.score);

            if (personScored.length === 1) {
                entities.personaCxC = personScored[0];
                entities.confidence.personaCxC = personScored[0].score;
            } else if (personScored.length > 1) {
                const [p1, p2] = personScored;
                if (p1.score - p2.score >= 0.1) {
                    entities.personaCxC = p1;
                    entities.confidence.personaCxC = p1.score;
                } else {
                    entities.ambiguities.personaCxC = personScored.filter((p) => p1.score - p.score < 0.1).slice(0, 4);
                    entities.confidence.personaCxC = 0.45;
                }
            }

            // 9C. Categorías y Subcategorías reales del usuario
            const catCandidates = [];
            ['expense', 'income'].forEach((catType) => {
                (data.categories?.[catType] || []).forEach((cat) => {
                    if (!cat || cat.isArchived) return;
                    const catScore = scoreCandidateTokens(qNorm, qTokens, cat.name);
                    if (catScore >= 0.7) {
                        catCandidates.push({ name: cat.name, cleanName: cleanRawLabel(cat.name), type: catType, subcategoria: null, score: catScore });
                    }
                    (cat.subcategories || []).forEach((sub) => {
                        if (!sub || sub.isArchived) return;
                        const subScore = scoreCandidateTokens(qNorm, qTokens, sub.name);
                        if (subScore >= 0.7) {
                            catCandidates.push({
                                name: cat.name,
                                cleanName: cleanRawLabel(cat.name),
                                type: catType,
                                subcategoria: sub.name,
                                score: Math.min(1.0, r2(subScore + 0.04))
                            });
                        }
                    });
                });
            });

            if (catCandidates.length === 0) {
                const expCats = (data.categories?.expense || []).filter((c) => c && !c.isArchived);
                for (const syn of CATEGORY_SYNONYMS_ES) {
                    if (syn.triggers.some((tr) => qTokens.includes(tr))) {
                        const realCat = expCats.find((c) => syn.targetRe.test(normalizeText(cleanRawLabel(c.name))));
                        if (realCat) {
                            catCandidates.push({ name: realCat.name, cleanName: cleanRawLabel(realCat.name), type: 'expense', subcategoria: null, score: 0.78 });
                            break;
                        }
                    }
                }
            }

            catCandidates.sort((a, b) => b.score - a.score);
            if (catCandidates.length > 0) {
                const topCat = catCandidates[0];
                const runnerUp = catCandidates.find((c) => c.name !== topCat.name);
                if (!runnerUp || topCat.score - runnerUp.score >= 0.1) {
                    entities.categoria = { name: topCat.name, cleanName: topCat.cleanName, type: topCat.type };
                    entities.confidence.categoria = topCat.score;
                    if (topCat.subcategoria) {
                        entities.subcategoria = topCat.subcategoria;
                        entities.confidence.subcategoria = topCat.score;
                    }
                } else {
                    entities.ambiguities.categoria = [topCat, runnerUp].map((c) => ({ name: c.cleanName, type: c.type }));
                    entities.confidence.categoria = 0.45;
                }
            }

            // 9D. Etiquetas existentes mencionadas sin '#' cuando se pregunta por etiqueta/proyecto
            if (!entities.etiqueta && /\b(?:etiqueta|tag|proyecto)\b/.test(qNorm) && typeof getAllUsedTags === 'function') {
                const usedTags = getAllUsedTags();
                const hitTag = usedTags.find((item) => qTokens.includes(normalizeText(item.tag)));
                if (hitTag) {
                    entities.etiqueta = hitTag.tag;
                    entities.etiquetas = [hitTag.tag];
                    entities.confidence.etiqueta = 0.85;
                }
            }
        }

        return entities;
    };

    const extractAmountFromText = (rawText) => {
        return extractLumiEntities(rawText, null).monto || 0;
    };

    const getGreetingHtml = () => {
        const firstName = esc(getUserFirstName());
        return `
            <strong style="display:block; font-size:0.9375rem; font-weight:800; color:var(--text-main); margin-bottom:6px; letter-spacing:-0.2px;">
                ¡Hola${firstName ? `, ${firstName}` : ''}! Soy Lumi, tu copiloto financiero.
            </strong>
            <span style="color:var(--text-muted); display:block; font-size:0.8125rem; line-height:1.48;">
                Estoy aquí para ayudarte a tomar decisiones tranquilas con tu plata, sin enredos ni regaños. Puedes preguntarme si te alcanza para un gusto, qué tarjeta te conviene usar hoy, cómo vas a cerrar el mes o cómo hacer cosas específicas en la app.
            </span>
        `;
    };

    document.addEventListener('DOMContentLoaded', () => {
        const respBox = document.getElementById('lumen-assistant-response');
        if (respBox && !respBox.innerHTML.trim()) respBox.innerHTML = getGreetingHtml();
    });

    // ============================================================
    // MOTOR DE INTENCIONES POR PUNTAJE Y REGISTRO DE HABILIDADES
    // ============================================================
    const LUMI_SCORING_CONFIG = Object.freeze({
        PHRASE_WEIGHT: 52,
        KEYWORD_WEIGHT: 22,
        KEYWORD_CAP: 50,
        FUZZY_WEIGHT: 14,
        FUZZY_CAP: 28,
        ENTITY_WEIGHT: 18,
        CONTEXT_BOOST: 35,
        PENALTY_WEIGHT: 45,
        MIN_CONFIDENCE: 40,
        AMBIGUITY_MARGIN: 12
    });

    const LUMI_SKILLS = [];
    const registerLumiSkills = (defs) => {
        if (!Array.isArray(defs)) return;
        defs.forEach((skill) => {
            if (!skill || !skill.id || typeof skill.execute !== 'function') return;
            const idx = LUMI_SKILLS.findIndex((s) => s.id === skill.id);
            if (idx !== -1) LUMI_SKILLS[idx] = skill;
            else LUMI_SKILLS.push(skill);
        });
    };

    const INTRO_GREETING_RE = /^(?:hola|buenos\s+dias|buenas\s+tardes|buenas\s+noches|buenas|hey|saludos|que\s+tal)(?:\s+lumi)?(?:\s+(?:por\s+favor|porfa|dime|cuentame|ayudame|me\s+puedes\s+decir))?\s+/;

    const stripIntroGreeting = (qNorm) => {
        const clean = String(qNorm || '').trim();
        if (!clean) return { query: '', hadGreeting: false, isPureGreeting: true };
        const pureRe = /^(?:hola|buenos\s+dias|buenas\s+tardes|buenas\s+noches|buenas|hey|saludos|que\s+tal)(?:\s+lumi)?$/;
        if (pureRe.test(clean)) return { query: clean, hadGreeting: true, isPureGreeting: true };
        if (INTRO_GREETING_RE.test(clean)) {
            const stripped = clean.replace(INTRO_GREETING_RE, '').trim();
            if (stripped.length >= 2) {
                return { query: stripped, hadGreeting: true, isPureGreeting: false };
            }
        }
        return { query: clean, hadGreeting: false, isPureGreeting: false };
    };

    const getDebtMonthlyRateDecShared = (acc) => {
        if (!acc) return 0;
        const isCard = acc.category === 'credit_card';
        const rawR = parseFloat(isCard ? acc.rate : acc.debtRate) || 0;
        const rawT = String(isCard ? (acc.rateType || 'monthly') : (acc.debtRateType || 'monthly')).toLowerCase();
        if (rawR <= 0) return 0;
        return (rawT === 'annual' || rawT === 'ea')
            ? (Math.pow(1 + rawR / 100, 1 / 12) - 1)
            : (rawR / 100);
    };

    const getCycleProgressShared = (targetMonthId, refDt) => {
        const [cy, cm] = String(targetMonthId || '').split('-').map(Number);
        const sDay = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
        const cycleStart = sDay > 1 ? new Date(cy, cm - 2, sDay, 0, 0, 0, 0) : new Date(cy, cm - 1, 1, 0, 0, 0, 0);
        const cycleEnd = sDay > 1 ? new Date(cy, cm - 1, sDay - 1, 23, 59, 59, 999) : new Date(cy, cm, 0, 23, 59, 59, 999);
        const cleanRef = new Date(refDt.getFullYear(), refDt.getMonth(), refDt.getDate(), 12, 0, 0, 0);
        const totalDays = Math.max(1, Math.round((new Date(cycleEnd.getFullYear(), cycleEnd.getMonth(), cycleEnd.getDate()) - cycleStart) / 86400000) + 1);
        const rawElapsed = Math.floor((cleanRef - cycleStart) / 86400000) + 1;
        const elapsedDays = Math.max(1, Math.min(totalDays, rawElapsed));
        const remainingDays = Math.max(0, totalDays - elapsedDays);
        const elapsedPct = Math.min(100, Math.max(1, Math.round((elapsedDays / totalDays) * 100)));
        return { cycleStart, cycleEnd, totalDays, elapsedDays, remainingDays, elapsedPct, sDay };
    };

    const getLiquidAssetsTotal = (data, balances) => {
        let total = 0;
        (data?.customAccounts || []).forEach((a) => {
            if (a && a.category === 'asset' && !String(a.id).startsWith('CxC_') && !a.excludeFromLiquidity) {
                total = r2(total + r2(balances[a.id] || 0));
            }
        });
        return total;
    };

    const buildLumiSkillContext = (rawText, data, now, entitiesOverride = null) => {
        const raw = String(rawText || '').trim();
        const qFull = normalizeText(raw);
        const greetInfo = stripIntroGreeting(qFull);
        const q = greetInfo.query;
        const qTokens = q ? q.split(/\s+/).filter(Boolean) : [];
        const refNow = now instanceof Date && !Number.isNaN(now.getTime())
            ? now
            : (typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date());
        const monthId = typeof getMonthId === 'function' ? getMonthId(refNow) : refNow.toISOString().slice(0, 7);
        const entities = entitiesOverride || extractLumiEntities(raw, data, refNow);
        const targetMonthId = (entities?.mesOAnio?.monthId) ? entities.mesOAnio.monthId : monthId;
        const snap = getLiveSnapshot(targetMonthId);
        const firstName = esc(getUserFirstName());
        return {
            raw,
            q,
            qFull,
            qTokens,
            isPureGreeting: greetInfo.isPureGreeting,
            hadGreeting: greetInfo.hadGreeting,
            data,
            now: refNow,
            monthId,
            targetMonthId,
            snap,
            balances: snap.bals || {},
            entities,
            extAmt: entities?.monto || 0,
            firstName,
            nameTag: firstName ? `${firstName}, ` : ''
        };
    };

    const matchKeywordWithTypo = (q, qTokens, kw) => {
        const cleanKw = normalizeText(kw);
        if (!cleanKw) return 'none';
        if (cleanKw.includes(' ')) {
            return q.includes(cleanKw) ? 'exact' : 'none';
        }
        const boundaryRe = new RegExp(`(?:^|\\s)${cleanKw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`);
        if (boundaryRe.test(q) || qTokens.includes(cleanKw)) return 'exact';
        if (cleanKw.length >= 5 && qTokens.some((tok) => tok.length >= 5 && isWithinEditDistance1(tok, cleanKw))) {
            return 'fuzzy';
        }
        return 'none';
    };

    const scoreLumiSkill = (skill, ctx, sessionCtx = null) => {
        let score = 0;
        let phraseHits = 0;
        let entityHits = 0;
        const q = ctx.q;
        const qTokens = ctx.qTokens;

        if (typeof skill.precondition === 'function' && !skill.precondition(ctx)) {
            return { skill, score: -999, phraseHits: 0, entityHits: 0 };
        }

        // 1. Frases y patrones de alta señal
        let bestPhraseBonus = 0;
        if (Array.isArray(skill.phrases)) {
            for (const p of skill.phrases) {
                const matched = (p instanceof RegExp) ? p.test(q) : q.includes(normalizeText(p));
                if (matched) {
                    phraseHits++;
                    bestPhraseBonus = Math.max(bestPhraseBonus, skill.phraseWeight || LUMI_SCORING_CONFIG.PHRASE_WEIGHT);
                }
            }
        }
        score += bestPhraseBonus;

        // 2. Palabras clave y sinónimos (exactos y con tolerancia leve a errores de escritura)
        let exactHits = 0;
        let fuzzyHits = 0;
        if (Array.isArray(skill.keywords)) {
            for (const kw of skill.keywords) {
                const hit = matchKeywordWithTypo(q, qTokens, kw);
                if (hit === 'exact') exactHits += 1;
                else if (hit === 'fuzzy') fuzzyHits += 1;
            }
        }
        if (exactHits > 0) {
            score += Math.min(64, 42 + (exactHits - 1) * 14);
        } else if (fuzzyHits > 0) {
            score += Math.min(52, 40 + (fuzzyHits - 1) * 10);
        }

        // 3. Refuerzo por entidades relevantes
        if (typeof skill.entityBoost === 'function') {
            const eb = Number(skill.entityBoost(ctx.entities, ctx)) || 0;
            if (eb > 0) {
                score += eb;
                entityHits++;
            }
        } else if (skill.entityBoosts && typeof skill.entityBoosts === 'object') {
            Object.entries(skill.entityBoosts).forEach(([eKey, weight]) => {
                const val = ctx.entities?.[eKey];
                const present = (typeof val === 'number') ? val > 0 : Boolean(val);
                if (present) {
                    score += Number(weight) || LUMI_SCORING_CONFIG.ENTITY_WEIGHT;
                    entityHits++;
                }
            });
        }

        // 4. Bonus personalizado de la habilidad (ej. reglas combinadas específicas)
        if (typeof skill.customScore === 'function') {
            score += Number(skill.customScore(ctx)) || 0;
        }

        // 5. Continuidad de contexto multi-turno (si aplica)
        if (sessionCtx && sessionCtx.activeIntent === skill.id && skill.supportsFollowUp) {
            const isElliptic = /^(?:y\b|ahora\b|ponle\b|cambiale\b|con\s+|a\s+\d|en\s+)/.test(q) || qTokens.length <= 4;
            const hasInheritable = Array.isArray(skill.inheritableEntities) && skill.inheritableEntities.some((ek) => {
                const v = ctx.entities?.[ek];
                return typeof v === 'number' ? v > 0 : Boolean(v);
            });
            if (isElliptic && hasInheritable) {
                score += LUMI_SCORING_CONFIG.CONTEXT_BOOST;
            }
        }

        // 6. Penalizaciones por contradicción
        if (Array.isArray(skill.penalties)) {
            for (const pen of skill.penalties) {
                let hit = false;
                if (typeof pen === 'function') hit = Boolean(pen(ctx));
                else if (pen instanceof RegExp) hit = pen.test(q);
                else if (typeof pen === 'string') hit = q.includes(normalizeText(pen));
                else if (pen && pen.test) {
                    hit = (pen.test instanceof RegExp) ? pen.test.test(q) : (typeof pen.test === 'function' ? Boolean(pen.test(ctx)) : q.includes(normalizeText(pen.test)));
                }
                if (hit) {
                    const w = (pen && typeof pen === 'object' && !(pen instanceof RegExp) && pen.weight) ? pen.weight : LUMI_SCORING_CONFIG.PENALTY_WEIGHT;
                    score -= w;
                }
            }
        }

        return { skill, score: r2(score), phraseHits, entityHits };
    };

    const evaluateLumiIntent = (rawText, data, now = null, sessionCtx = null, entitiesOverride = null) => {
        const ctx = buildLumiSkillContext(rawText, data, now, entitiesOverride);
        const scored = LUMI_SKILLS
            .map((sk) => scoreLumiSkill(sk, ctx, sessionCtx))
            .filter((item) => item.score >= (item.skill.minThreshold || LUMI_SCORING_CONFIG.MIN_CONFIDENCE))
            .sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                if (b.entityHits !== a.entityHits) return b.entityHits - a.entityHits;
                if (b.phraseHits !== a.phraseHits) return b.phraseHits - a.phraseHits;
                return (b.skill.priority || 0) - (a.skill.priority || 0);
            });

        const winner = scored[0] || null;
        const runnerUp = scored[1] || null;
        const ambiguous = Boolean(
            winner &&
            runnerUp &&
            winner.skill.family !== runnerUp.skill.family &&
            (winner.score - runnerUp.score) < LUMI_SCORING_CONFIG.AMBIGUITY_MARGIN
        );

        return {
            ctx,
            winner,
            runnerUp,
            ambiguous,
            candidates: scored.slice(0, 4)
        };
    };

    // ============================================================
    // HABILIDAD LUMI: DETECCIÓN, CONSULTA Y SIMULACIÓN DE CDT / CDAT
    // ============================================================
    function handleLumiCDTIntent(rawText) {
        const q = String(rawText || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (!/\b(cdt|cdat|renta fija|certificado de deposito|certificados de deposito|rendimiento|rendimientos)\b/.test(q)) return null;
        if (/\b(bolsillo|bolsillos|cajita|cajitas)\b/.test(q) && !/\b(cdt|cdat|renta fija|certificado)\b/.test(q)) return null;

        const fmtCOP = (n) => `<span class="privacy-sensitive">${esc(new Intl.NumberFormat('es-CO', {
            style: 'currency', currency: 'COP', maximumFractionDigits: 0
        }).format(Math.round(Number(n) || 0)))}</span>`;

        if (/\b(liquidar|vencio|vencido|pasar|transferir|cuenta principal|retirar)\b/.test(q)) {
            return {
                title: 'Cómo liquidar tu CDT vencido',
                answer: `<span style="color:var(--info);">${SVG.info}</span> Para que tus saldos y topes tributarios cuadren exactos, usa el botón <b>Liquidar</b> directo del módulo:<br><br>1. Abre <b>Menú lateral › Ahorro › CDT y CDAT</b>.<br>2. Toca <b>Liquidar</b> en el título vencido.<br>3. Elige tu cuenta bancaria destino y confirma el monto neto total recibido.<br><br>Lumen abonará tu capital recuperado como ajuste (sin inflar tus ingresos del mes ni tu tope DIAN) y registrará únicamente la ganancia neta en <b>Rendimientos</b>.${renderTip('Así tu flujo del mes refleja la ganancia real y el capital vuelve limpio a tu disponible diario.')}`
            };
        }

        const simCapitalProbe = extractAmountFromText(rawText);
        if (/\b(abrir|abre|ir a|mostrar|ver|simulador|modal|registrar|crear|nuevo)\b/.test(q) && simCapitalProbe < 10000) {
            return {
                title: 'Simulador de Renta Fija',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Puedes abrir el módulo de <b>CDT y CDAT</b> en <b>Menú lateral › Mi Dinero › Ahorro › CDT y CDAT</b>.<br><br>Allí simulas tasas Efectivas Anuales (E.A.), el descuento de retención en la fuente (4%) y el avance diario de tus títulos.`
            };
        }

        if (/\b(diferencia|cual conviene|mejor|que es|endos|vender|explica)\b/.test(q)) {
            return {
                title: '¿CDT o CDAT?',
                answer: `Ambos son ahorros a plazo fijo con tasa garantizada, pero cambian en liquidez y plazo:<br><br>• <b>CDT (Desde 30 días):</b> Si tienes una emergencia, <b>puedes cederlo o venderlo</b> a otra persona antes del vencimiento para recuperar tu dinero.<br>• <b>CDAT (Desde 5 días):</b> Versión 100% digital para plazos cortos y montos bajos, pero <b>no se puede ceder ni vender</b>; tu dinero queda quieto hasta cumplir el plazo.${renderTip('Usa CDAT para excedentes de pocos días y CDT si buscas tasas a varios meses con opción de respaldo.')}`
            };
        }

        const simCapital = extractAmountFromText(rawText);
        const rateMatch = q.match(/(\d+(?:[.,]\d+)?)\s*%/);
        const daysMatch = q.match(/(\d+)\s*dias?/);

        if (simCapital >= 10000 && (rateMatch || daysMatch) && typeof calculateCDTReturns === 'function') {
            const capital = simCapital;
            const tasaEA = rateMatch ? parseFloat(rateMatch[1].replace(',', '.')) : 10.5;
            const plazoDias = daysMatch ? Math.max(1, parseInt(daysMatch[1], 10)) : 90;

            const sim = calculateCDTReturns({ capital, tasaEA, plazoDias, baseDias: 360, retefuentePct: 4 });
            return {
                title: 'Simulación rápida de Renta Fija',
                answer: `Simulación a <b>${plazoDias} días</b> con tasa del <b>${esc(String(tasaEA).replace('.', ','))}% E.A.</b> sobre <b>${fmtCOP(capital)}</b>:<br><br>• Rendimiento bruto: <b>${fmtCOP(sim.rendimientoBruto)}</b><br>• Retención en la fuente (4%): <b style="color:var(--negative);">-${fmtCOP(sim.retefuente)}</b><br>• <b>Ganancia neta:</b> <b style="color:var(--positive);">+${fmtCOP(sim.rendimientoNeto)}</b><br>• <b>Total a recibir:</b> <b style="color:var(--text-main);">${fmtCOP(sim.totalAcumulado)}</b>${renderTip('Para guardarlo en tu portafolio, abre Menú lateral › Ahorro › CDT y CDAT.')}`
            };
        }

        if (typeof getCDTPortfolioInsights === 'function') {
            const info = getCDTPortfolioInsights();
            if (info.cantidadActivos === 0) {
                return {
                    title: 'Sin CDTs activos',
                    answer: `Aún no tienes <b>CDT ni CDAT</b> registrados. Este dinero suma a tu Patrimonio Neto sin comprometer tu Disponible diario.${renderTip('Abre el módulo de CDT y CDAT en el menú lateral para simular cuánto te rendiría tu dinero.')}`
                };
            }

            const detalle = info.titulos.map(t =>
                `• <b>${esc(t.tipo)} ${esc(t.entidad)}:</b> ${fmtCOP(t.capital)} al ${esc(String(t.tasaEA).replace('.', ','))}% E.A. (${t.status.estaVencido ? '¡Vencido!' : `vence ${esc(t.status.fechaVencimiento)}, faltan ${Number(t.status.diasRestantes) || 0}d`}) → <b style="color:var(--positive);">+${fmtCOP(t.status.proyeccionTotal.rendimientoNeto)}</b> netos.`
            ).join('<br>');

            return {
                title: 'Tu Portafolio de Renta Fija',
                answer: `Tienes <b>${plural(info.cantidadActivos, 'título activo', 'títulos activos')}</b> por un capital de <b>${fmtCOP(info.capitalTotal)}</b> (rendimiento causado a hoy: <b style="color:var(--positive);">+${fmtCOP(info.rendimientoCausadoTotal)}</b>):<br><br>${detalle}`
            };
        }

        return null;
    }

    // ============================================================
    // REGISTRO DE HABILIDADES PARTE A (H-01 A H-29)
    // ============================================================
    registerLumiSkills([
        // H-01: Capacidades y ayuda
        {
            id: 'H-01',
            label: 'Qué puede hacer Lumi',
            family: 'soporte',
            phrases: ['que puedes hacer', 'que sabes hacer', 'en que me puedes ayudar', 'en que me ayudas', 'para que sirves', 'tus funciones', 'tus habilidades', 'como funcionas', 'como te uso', 'quien eres'],
            keywords: ['ayuda', 'funciones', 'capacidades'],
            penalties: [/\b(deuda|tarjeta|cdt|bolsillo|nomina|presupuesto|4x1000|renta)\b/],
            minThreshold: 40,
            execute: (ctx) => ({
                title: ctx.firstName ? `${ctx.firstName}, esto es todo lo que puedo hacer por ti` : 'Esto es todo lo que puedo hacer por ti',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Analizo tus datos reales de Lumen 100% sin conexión para ayudarte con:<br><br>` +
                    `• <b>Tu día a día:</b> Darte tu briefing del día, calcular tu <i>Libre Seguro Hoy</i>, proyectar cómo vas a cerrar el mes o decirte si te alcanza para una compra.<br>` +
                    `• <b>Tarjetas y deudas:</b> Decirte qué tarjeta te conviene usar hoy según su fecha de corte, simular compras a cuotas, calcular abonos extra a capital o armar tu plan Avalancha / Bola de Nieve.<br>` +
                    `• <b>Ahorro e inversión:</b> Revisar tus bolsillos, medir tu colchón de emergencia y simular o consultar tus <b>CDT y CDAT</b>.<br>` +
                    `• <b>Nómina e impuestos (Colombia):</b> Proyectar tu prima, cesantías, retefuente, topes de renta DIAN, simular un bono y guiarte con el <b>4x1000</b>.<br>` +
                    `• <b>Diagnósticos y rastreo:</b> Detectar gastos hormiga, revisar tus suscripciones, comparar ciclos o sumar cualquier <b>#etiqueta</b>.<br>` +
                    `• <b>Soporte en Lumen:</b> Guiarte para liquidar un CDT vencido, recuperar algo de la Papelera, recalcular saldos o manejar el Modo Viaje.` +
                    renderTip('Escribe tu pregunta con tus propias palabras o toca cualquiera de las sugerencias.')
            })
        },
        // H-02: Saludo puro
        {
            id: 'H-02',
            label: 'Saludo',
            family: 'saludo',
            precondition: (ctx) => ctx.isPureGreeting,
            customScore: (ctx) => (ctx.isPureGreeting ? 80 : 0),
            minThreshold: 40,
            execute: (ctx) => ({
                title: ctx.firstName ? `Hola de nuevo, ${ctx.firstName}` : 'Hola, soy Lumi',
                answer: `Soy tu copiloto financiero dentro de Lumen. Traduzco tus números a explicaciones claras para que tomes buenas decisiones sin enredos.<br><br>Puedes preguntarme cosas como:<br>• <i>"¿Qué puedes hacer?"</i><br>• <i>"Dame mi briefing del día"</i><br>• <i>"¿Cómo voy a cerrar el mes?"</i><br>• <i>"¿Qué pasa si abono 1 millón a mi tarjeta?"</i><br>• <i>"¿Tengo gasto hormiga?"</i>`
            })
        },
        // H-03: Educación Avalancha
        {
            id: 'H-03',
            label: 'Qué es el Método Avalancha',
            family: 'educacion',
            phrases: ['que es avalancha', 'que es el metodo avalancha', 'como funciona avalancha', 'explica avalancha'],
            keywords: ['metodo avalancha'],
            penalties: ['plan', 'mis deudas', 'salir'],
            minThreshold: 44,
            execute: () => ({
                title: '¿Qué es el Método Avalancha?',
                answer: `Es la estrategia matemática más barata para salir de deudas:<br><br>1. Pagas el mínimo obligatorio en todas tus deudas.<br>2. Todo el dinero extra que consigas lo abonas a la deuda con la <b>tasa de interés más alta</b>.<br>3. Cuando la apagas, pasas todo ese dinero a la segunda más cara.${renderTip('Es ideal si quieres pagarle la menor cantidad posible de intereses a los bancos.')}`
            })
        },
        // H-04: Educación Bola de Nieve
        {
            id: 'H-04',
            label: 'Qué es el Método Bola de Nieve',
            family: 'educacion',
            phrases: ['que es bola de nieve', 'que es el metodo bola', 'como funciona bola de nieve', 'explica bola de nieve'],
            keywords: ['metodo bola'],
            penalties: ['plan', 'mis deudas', 'salir'],
            minThreshold: 44,
            execute: () => ({
                title: '¿Qué es el Método Bola de Nieve?',
                answer: `Es una estrategia pensada para darte motivación rápida:<br><br>1. Ordenas tus deudas de la <b>más pequeña a la más grande</b> (sin mirar intereses).<br>2. Atacas con todo la deuda más chiquita para cancelarla pronto.<br>3. Al eliminarla, sumas esa cuota liberada a la siguiente deuda.${renderTip('Ver cómo desaparecen deudas rápido te da impulso y libera flujo de caja mensual.')}`
            })
        },
        // H-05: Guía crear bolsillo
        {
            id: 'H-05',
            label: 'Cómo crear un bolsillo',
            family: 'soporte',
            phrases: ['como creo un bolsillo', 'crear bolsillo', 'crear un bolsillo', 'nuevo bolsillo'],
            keywords: ['bolsillo', 'crear'],
            minThreshold: 46,
            execute: () => ({
                title: 'Paso a paso: Crear un Bolsillo',
                answer: `1. Abre el menú lateral principal.<br>2. Entra a <b>Bolsillos de Ahorro</b>.<br>3. Toca <b>+ Crear Nuevo Bolsillo</b>, ponle un nombre (ej. <i>Emergencias</i>) y una meta opcional.<br>4. Abona dinero desde tus cuentas cuando quieras protegerlo.${renderTip('La plata que metas en un bolsillo no sumará en tu disponible para gastar hoy.')}`
            })
        },
        // H-06: Educación Patrimonio Neto
        {
            id: 'H-06',
            label: 'Qué es Patrimonio Neto',
            family: 'educacion',
            phrases: ['que es patrimonio neto', 'que es el patrimonio neto', 'formula patrimonio', 'formula del patrimonio'],
            minThreshold: 48,
            execute: () => ({
                title: '¿Qué es el Patrimonio Neto?',
                answer: `Es el termómetro real de tu riqueza: <b>Todo lo que tienes (cuentas, ahorros, inversiones, bienes) MENOS todo lo que debes (tarjetas y créditos).</b><br><br>Ganar un buen sueldo no siempre significa tener patrimonio si todo se va en deudas; el patrimonio crece cuando ahorras o pagas capital de tus créditos.`
            })
        },
        // H-07: Soporte recalcular saldos
        {
            id: 'H-07',
            label: 'Reparar o recalcular saldos',
            family: 'soporte',
            phrases: ['no cuadran', 'suma mal', 'saldos mal', 'recalcular saldos', 'reparar saldos'],
            keywords: ['descuadre', 'recalcular', 'matematica'],
            minThreshold: 40,
            execute: () => ({
                title: 'Cómo reparar tus saldos',
                answer: `<span style="color:var(--info);">${SVG.info}</span> Si notas que tus saldos están desajustados, puedes reconstruirlos usando la herramienta de mantenimiento:<br><br>1. Toca tu avatar arriba a la derecha (<b>Mi Perfil</b>).<br>2. Entra a <b>Seguridad y PIN</b>.<br>3. Busca el bloque <b>Sincronización y Recálculo</b>.<br>4. Presiona <b>Realizar Mantenimiento</b>.<br><br>Eso reconstruirá tus saldos leyendo tu historial completo.`
            })
        },
        // H-08: Soporte papelera
        {
            id: 'H-08',
            label: 'Recuperar de Papelera',
            family: 'soporte',
            phrases: ['borre por error', 'restaurar movimiento', 'recuperar gasto', 'recuperar movimiento', 'elimine por error'],
            keywords: ['papelera'],
            customScore: (ctx) => (/\b(recuperar|elimine|borre)\b/.test(ctx.q) && /\b(movimiento|gasto|ingreso|registro|transaccion|error)\b/.test(ctx.q) ? 55 : 0),
            minThreshold: 40,
            execute: () => ({
                title: 'Recuperar movimientos eliminados',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> No te preocupes, no tienes que volver a registrarlo a mano. Lumen tiene una papelera:<br><br>1. Abre el <b>Menú principal</b> (las tres rayas arriba a la izquierda).<br>2. Baja hasta Sistema y Ayuda y toca <b>Papelera</b>.<br>3. Busca el movimiento y presiona <b>Restaurar</b>.`
            })
        },
        // H-09: Soporte privacidad y backup
        {
            id: 'H-09',
            label: 'Privacidad y Copia de Seguridad',
            family: 'soporte',
            phrases: ['donde se guarda', 'copia de seguridad', 'cambiar de celular', 'otro dispositivo', 'respaldo cifrado'],
            keywords: ['privacidad', 'backup', 'respaldo'],
            minThreshold: 40,
            execute: () => ({
                title: 'Privacidad y Copias de Seguridad',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Lumen es 100% <b>Local-First</b>. No usa servidores externos ni nubes; todo vive únicamente en la memoria interna de este dispositivo.<br><br><span style="color:var(--negative);">${SVG.warn}</span> <b>Importante:</b> Si cambias de teléfono o borras los datos de la app sin respaldo, <b>perderás tu información</b>.<br><br>Ve a <b>Perfil › Copia de Seguridad</b> y exporta tu archivo cifrado <code>.lumen</code> para llevar tus datos protegidos.`
            })
        },
        // H-10: Soporte seguridad PIN y biometría
        {
            id: 'H-10',
            label: 'Seguridad, PIN y Biometría',
            family: 'soporte',
            phrases: ['face id', 'touch id', 'clave maestra', 'desbloqueo automatico'],
            keywords: ['pin', 'huella', 'biometria', 'boveda'],
            minThreshold: 40,
            execute: () => ({
                title: 'Seguridad, Bóveda Cifrada y Biometría',
                answer: `Protege Lumen desde <b>Perfil › Seguridad y PIN</b>:<br><br>• <b>PIN o Clave Maestra:</b> Cifra tus datos locales con AES-256-GCM.<br>• <b>Desbloqueo Automático:</b> Entra al instante al completar tu PIN.<br>• <b>Biometría:</b> Integra Face ID, Touch ID o huella nativa de tu dispositivo.`
            })
        },
        // H-11 (a-e): CDT y CDAT (Renta Fija)
        {
            id: 'H-11',
            label: 'CDT y CDAT (Renta Fija)',
            family: 'ahorro_cdt',
            phrases: ['renta fija', 'certificado de deposito', 'certificados de deposito', 'cdt vencido', 'diferencia entre un cdt', 'liquidar un cdt', 'liquidar mi cdt'],
            keywords: ['cdt', 'cdts', 'cdat', 'cdats', 'rendimiento', 'rendimientos'],
            entityBoost: (ent, ctx) => (/\b(cdt|cdts|cdat|cdats|renta fija)\b/.test(ctx.q) && (ent.monto >= 10000 || ent.tasa || ent.plazoDias) ? 28 : 0),
            penalties: [(ctx) => /\b(bolsillo|bolsillos|cajita|cajitas)\b/.test(ctx.q) && !/\b(cdt|cdts|cdat|cdats|renta fija|certificado)\b/.test(ctx.q)],
            inheritableEntities: ['monto', 'tasa', 'plazoDias'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const ent = ctx.entities || {};
                const hasSimData = ent.monto >= 10000 && (ent.tasa || ent.plazoDias) && typeof calculateCDTReturns === 'function';
                if (hasSimData && !/\b(liquidar|vencio|vencido|diferencia|explica)\b/.test(ctx.q)) {
                    const tasaEA = ent.tasa?.valor > 0 ? ent.tasa.valor : 10.5;
                    const plazoDias = ent.plazoDias > 0 ? ent.plazoDias : 90;
                    const sim = calculateCDTReturns({ capital: ent.monto, tasaEA, plazoDias, baseDias: 360, retefuentePct: 4 });
                    const fmtInt = (n) => `<span class="privacy-sensitive">${esc(new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0)))}</span>`;
                    return {
                        title: 'Simulación rápida de Renta Fija',
                        answer: `Simulación a <b>${plural(plazoDias, 'día', 'días')}</b> con tasa del <b>${esc(String(tasaEA).replace('.', ','))}% E.A.</b> sobre <b>${fmtInt(ent.monto)}</b>:<br><br>• Rendimiento bruto: <b>${fmtInt(sim.rendimientoBruto)}</b><br>• Retención en la fuente (4%): <b style="color:var(--negative);">-${fmtInt(sim.retefuente)}</b><br>• <b>Ganancia neta:</b> <b style="color:var(--positive);">+${fmtInt(sim.rendimientoNeto)}</b><br>• <b>Total a recibir:</b> <b style="color:var(--text-main);">${fmtInt(sim.totalAcumulado)}</b>${renderTip('Para guardarlo en tu portafolio, abre Menú lateral › Ahorro › CDT y CDAT.')}`
                    };
                }
                return handleLumiCDTIntent(ctx.raw) || {
                    title: 'Sin CDTs activos',
                    answer: `Aún no tienes <b>CDT ni CDAT</b> registrados. Abre <b>Menú lateral › Ahorro › CDT y CDAT</b> para simular o registrar tus títulos.`
                };
            }
        },
        // H-12: Rastreador de etiquetas (#tags)
        {
            id: 'H-12',
            label: 'Balance por etiqueta (#tag)',
            family: 'presupuesto_gasto',
            precondition: (ctx) => Boolean(ctx.entities?.etiqueta),
            customScore: (ctx) => (ctx.entities?.etiqueta ? 72 : 0),
            inheritableEntities: ['etiqueta', 'mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const tag = String(ctx.entities.etiqueta || '').toLowerCase();
                const safeTag = esc(tag);
                const filterMonth = ctx.entities?.mesOAnio?.monthId || null;
                const taggedTxs = (ctx.data.transactions || []).filter((t) =>
                    !t.isDeleted && !t.isAdjustment && !isCompanionTx(t) &&
                    (!filterMonth || txMonthId(t) === filterMonth) &&
                    (String(t.description || '').toLowerCase().includes(`#${tag}`) ||
                     (Array.isArray(t.tags) && t.tags.some((tg) => String(tg).toLowerCase().replace(/^#/, '') === tag)))
                );
                if (taggedTxs.length === 0) {
                    const periodHint = filterMonth ? ` en ${esc(ctx.entities.mesOAnio.label)}` : '';
                    return {
                        title: `Sin registros para #${safeTag}`,
                        answer: `No encontré movimientos etiquetados con <b>#${safeTag}</b>${periodHint}.${renderTip(`Cuando registres un movimiento, escribe #${safeTag} para agrupar todos los costos de ese proyecto.`)}`
                    };
                }
                let totExp = 0, totInc = 0, totPendingCxc = 0;
                taggedTxs.forEach((t) => {
                    const effAmt = t.status === 'pending' ? r2(t.budgetedAmount || t.amount) : r2(t.amount);
                    if (t.type === 'expense') {
                        if (!t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) totExp = r2(totExp + effAmt);
                    } else if (t.type === 'income') {
                        if ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_')) totPendingCxc = r2(totPendingCxc + effAmt);
                        else totInc = r2(totInc + effAmt);
                    } else if (t.type === 'transfer' && t.status !== 'pending' && r2(t.realizedIncomeAmt || 0) > 0) {
                        totInc = r2(totInc + r2(t.realizedIncomeAmt));
                    }
                });
                const netCost = r2(totExp - totInc);
                const pendingCxcLine = totPendingCxc > 0 ? `• <b>Ventas por cobrar etiquetadas:</b> <b>${fmt(totPendingCxc)}</b><br>` : '';
                const periodSuffix = filterMonth ? ` (${esc(ctx.entities.mesOAnio.label)})` : '';
                return {
                    title: `Balance de etiqueta #${safeTag}${periodSuffix}`,
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Encontré <b>${plural(taggedTxs.length, 'movimiento marcado', 'movimientos marcados')}</b> con <b>#${safeTag}</b>:<br><br>• <b>Total que ha salido:</b> <strong style="color:var(--negative);">${fmt(totExp)}</strong><br>• <b>Ingresos o cobros recibidos:</b> <strong style="color:var(--positive);">${fmt(totInc)}</strong><br>${pendingCxcLine}• <b>Costo real neto:</b> <b>${fmt(netCost)}</b>${renderTip('El costo neto resta cualquier dinero o cobro efectivo que ya haya entrado bajo esta misma etiqueta.')}`
                };
            }
        },
        // H-13: Briefing / Pulso financiero del día (sincronizado con evaluateDailyPulse de core.js)
        {
            id: 'H-13',
            label: 'Briefing del día',
            family: 'resumen',
            phrases: ['briefing', 'pulso de hoy', 'pulso del dia', 'pulso financiero', 'resumen del dia', 'panorama general', 'estado general', 'como estoy hoy', 'resumen de hoy'],
            keywords: ['briefing', 'panorama', 'pulso'],
            penalties: ['tarjeta', 'tarjetas', 'deuda', 'nomina'],
            minThreshold: 40,
            execute: (ctx) => {
                const pulse = typeof evaluateDailyPulse === 'function'
                    ? evaluateDailyPulse({ refDate: ctx.now, monthId: ctx.monthId, snap: ctx.snap, urgentStripActive: false })
                    : null;
                const liquid = getLiquidAssetsTotal(ctx.data, ctx.balances);
                const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
                const safeVal = safe ? r2(safe.safeToSpend) : liquid;
                const reserved = safe ? r2(safe.obligations || 0) : 0;
                const margin = typeof computeDailyMarginUntilNextPayday === 'function' ? computeDailyMarginUntilNextPayday(ctx.monthId, ctx.snap, ctx.now) : null;
                const upcoming = typeof computeUpcoming7DaysCommitments === 'function' ? computeUpcoming7DaysCommitments(ctx.now) : null;
                const proj30 = typeof computeCashProjectionData === 'function' ? computeCashProjectionData('30d') : null;
                const surplus = typeof computeUnassignedPreviousSurplus === 'function' ? computeUnassignedPreviousSurplus(ctx.now) : null;

                const renderPulseParts = (parts) => (Array.isArray(parts) ? parts : []).map((p) => {
                    if (!p) return '';
                    if (p.t === 'money') return fmt(p.v);
                    return esc(p.v);
                }).join('');

                let pulseLeadBlock = '';
                const pulseActions = [];
                if (pulse && pulse.status === 'ready' && pulse.primarySignal) {
                    const sig = pulse.primarySignal;
                    const sigColor = sig.tone === 'critical'
                        ? 'var(--negative)'
                        : (sig.tone === 'warn' ? '#d97706' : 'var(--positive)');
                    const extraThemes = pulse.secondaryCount > 0 && pulse.secondaryPreview
                        ? `<div style="margin-top:4px; font-size:0.6875rem; color:var(--text-muted);">También activo hoy: <b>${esc(pulse.secondaryPreview)}</b></div>`
                        : '';
                    pulseLeadBlock = `<div style="margin:8px 0 11px 0; padding:9px 11px; border-radius:12px; background:var(--card-inner-bg); border:1px solid var(--border-color); border-left:3px solid ${sigColor};">` +
                        `<strong style="display:block; font-size:0.6875rem; text-transform:uppercase; letter-spacing:0.04em; color:${sigColor}; margin-bottom:2px;">Foco de hoy • ${esc(sig.badge)}</strong>` +
                        `<strong style="display:block; font-size:0.7812rem; color:var(--text-main); margin-bottom:2px;">${renderPulseParts(sig.titleParts)}</strong>` +
                        `<span style="font-size:0.75rem; color:var(--text-muted);">${renderPulseParts(sig.bodyParts)}</span>` +
                        `${extraThemes}</div>`;

                    const pushPulseAction = (act, forceSecondary = false) => {
                        if (!act || !act.cmd || act.cmd === 'openLumiPulseTopic' || act.cmd === 'dismissDailyPulseSignal') return;
                        if (pulseActions.length >= 2 || pulseActions.some((existing) => existing.cmd === act.cmd)) return;
                        pulseActions.push({
                            ...act,
                            variant: forceSecondary ? 'secondary' : act.variant
                        });
                    };

                    (sig.actions || []).forEach((act) => pushPulseAction(act, false));

                    if (pulseActions.length < 2 && Array.isArray(pulse.signals) && pulse.signals.length > 1) {
                        for (let i = 1; i < pulse.signals.length && pulseActions.length < 2; i++) {
                            const secActs = pulse.signals[i]?.actions || [];
                            for (const sa of secActs) {
                                pushPulseAction(sa, true);
                                if (pulseActions.length >= 2) break;
                            }
                        }
                    }
                }

                if (pulseActions.length < 2) {
                    const hasVisibleNotifs = (Array.isArray(window._lumenActiveSmartAlerts) && window._lumenActiveSmartAlerts.length > 0)
                        || Boolean(localStorage.getItem('lumenPayrollQuincenaAlert'));
                    const fallbackActs = [
                        { cmd: 'openCashProjectionFlow', args: ['15d'], label: 'Ver proyección', icon: 'trending-up', variant: pulseActions.length === 0 ? 'primary' : 'secondary' },
                        hasVisibleNotifs
                            ? { cmd: 'openNotificationsCenter', args: [], label: 'Centro de avisos', icon: 'bell', variant: 'secondary' }
                            : { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'secondary' }
                    ];
                    fallbackActs.forEach((fa) => {
                        if (pulseActions.length < 2 && !pulseActions.some((existing) => existing.cmd === fa.cmd)) {
                            pulseActions.push(fa);
                        }
                    });
                }

                const marginNote = (margin && safeVal > 0)
                    ? ` (${fmt(margin.dailyAllowance)}/día por ${plural(margin.daysUntil, 'día', 'días')} hasta ${esc(margin.targetLabel)})`
                    : '';

                let upcomingLine = '• <b>Próximos 7 días:</b> Sin vencimientos pendientes en agenda.';
                if (upcoming && upcoming.count > 0) {
                    const nextIt = upcoming.items[0];
                    const whenLbl = nextIt.diffDays < 0
                        ? `vencido hace ${plural(Math.abs(nextIt.diffDays), 'día', 'días')}`
                        : (nextIt.diffDays === 0 ? 'vence hoy' : (nextIt.diffDays === 1 ? 'vence mañana' : `en ${nextIt.diffDays} días`));
                    upcomingLine = `• <b>Próximos 7 días:</b> <b>${plural(upcoming.count, 'compromiso', 'compromisos')}</b> por <strong style="color:var(--negative);">${fmt(upcoming.totalAmount)}</strong> (sigue <b>${cleanLabel(nextIt.title)}</b>: ${fmt(nextIt.amount)}, ${whenLbl}).`;
                }

                let valleyLine = '';
                if (proj30) {
                    const mIso = String(proj30.lowestDateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
                    const lowDateTxt = mIso ? `${parseInt(mIso[3], 10)} ${(MONTHS_ES_NAMES[parseInt(mIso[2], 10) - 1] || '').slice(0, 3)}.` : 'este mes';
                    valleyLine = `<br>• <b>Piso de caja a 30 días:</b> <strong style="color:${proj30.lowestBalance >= 0 ? 'var(--text-main)' : 'var(--negative)'};">${fmt(proj30.lowestBalance)}</strong>${proj30.lowestDateStr !== proj30.todayStr ? ` (punto más bajo el ${esc(lowDateTxt)})` : ''}.`;
                }

                let tipText = 'Tu Libre Seguro ya aparta cuotas, recibos pendientes y presupuesto restante para que no cuentes dos veces la misma plata.';
                if (surplus && surplus.available) {
                    const dest = surplus.topDebt ? `abonar a ${cleanLabel(surplus.topDebt.name)}` : (surplus.targetPocket ? `moverlo a tu bolsillo ${cleanLabel(surplus.targetPocket.name)}` : 'llevarlo a ahorro');
                    tipText = `Tienes ${fmt(surplus.suggestedAmount)} de excedente de ${esc(surplus.prevMonthCap)} sin asignar: considera ${dest}.`;
                } else if (proj30 && proj30.lowestBalance < 0) {
                    tipText = 'Tu proyección a 30 días muestra un bache temporal de liquidez antes de un ingreso; evita gastos de contado no esenciales esta semana.';
                }

                return {
                    title: 'Tu pulso financiero de hoy',
                    answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${ctx.nameTag}así está tu caja real cruzando saldos, agenda y próximos 30 días:${pulseLeadBlock}` +
                        `${pulseLeadBlock ? '' : '<br><br>'}• <b>Liquidez en cuentas:</b> ${fmt(liquid)}${reserved > 0 ? ` <small style="color:var(--text-muted);">(${fmt(reserved)} ya reservados este ciclo)</small>` : ''}<br>` +
                        `• <b>Libre Seguro Hoy:</b> <strong style="color:${safeVal > 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(safeVal)}</strong>${marginNote}<br>` +
                        `${upcomingLine}${valleyLine}${renderTip(tipText)}`,
                    actions: pulseActions
                };
            }
        },
        // H-14: Simulador de abono extra a capital (reutiliza simulateExtraPaymentCardOrRevolving y calculateAmortization de core.js)
        {
            id: 'H-14',
            label: 'Simulador de abono extra a capital',
            family: 'simulacion',
            phrases: ['abono extra', 'pago extra', 'pago adicional', 'abonar a capital', 'si abono', 'abono a mi tarjeta', 'abono a mi deuda'],
            keywords: ['abono', 'abonar', 'abonaria', 'inyecto', 'inyectar'],
            entityBoosts: { monto: 22, cuentaOCard: 16 },
            penalties: ['bolsillo', 'cdt', 'cdat'],
            inheritableEntities: ['monto', 'cuentaOCard'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const extAmt = ctx.extAmt;
                if (!extAmt) {
                    return {
                        title: 'Dime el valor del abono',
                        answer: 'Cuéntame cuánto dinero extra quieres abonar (por ejemplo: <i>"¿Qué pasa si abono 1 millón a mi tarjeta?"</i>) y te muestro cuánto tiempo e intereses te ahorras.'
                    };
                }
                const ambCards = ctx.entities?.ambiguities?.cuentaOCard;
                if (Array.isArray(ambCards) && ambCards.length > 1) {
                    const opts = ambCards.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                    return {
                        title: '¿A cuál cuenta aplico el abono?',
                        answer: `Encontré varias cuentas coincidentes: ${opts}. Dime cuál prefieres para simular tu abono de <b>${fmt(extAmt)}</b>.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: ambCards }
                    };
                }

                let debts = (ctx.data.customAccounts || []).filter((a) => (a.category === 'debt' || a.category === 'credit_card') && r2(ctx.balances[a.id] || 0) > 0);
                if (debts.length === 0) {
                    return { title: 'Sin deudas activas', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Excelente noticia! No tienes saldos pendientes en tarjetas ni préstamos para abonar.` };
                }

                const entAcc = ctx.entities?.cuentaOCard;
                const matchedAcc = entAcc ? debts.find((d) => String(d.id) === String(entAcc.id)) : null;
                if (matchedAcc) {
                    debts = [matchedAcc];
                } else if (/\b(tarjeta|tc)\b/.test(ctx.q) && !/\b(deuda|prestamo)\b/.test(ctx.q)) {
                    const onlyCards = debts.filter((a) => a.category === 'credit_card');
                    if (onlyCards.length > 0) debts = onlyCards;
                }

                const target = debts.sort((a, b) => getDebtMonthlyRateDecShared(b) - getDebtMonthlyRateDecShared(a) || r2(ctx.balances[b.id] || 0) - r2(ctx.balances[a.id] || 0))[0];
                const bal = r2(ctx.balances[target.id]);
                const newBal = r2(bal - extAmt);
                const safeTargetName = cleanLabel(target.name);

                if (newBal <= 0) {
                    return {
                        title: '¡Liquidas la deuda por completo!',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> Con ese abono de <b>${fmt(extAmt)}</b> apagas por completo el saldo de <b>${safeTargetName}</b> (que estaba en ${fmt(bal)}) y todavía te sobran <strong style="color:var(--positive);">${fmt(Math.abs(newBal))}</strong>.${renderTip('Al dejarla en ceros, liberas esa cuota mensual para tus ahorros u otra meta.')}`
                    };
                }

                // Reutilizar motor oficial simulateExtraPaymentCardOrRevolving para Tarjetas y Cupos Rotativos
                if ((target.category === 'credit_card' || target.debtType === 'revolving') && typeof simulateExtraPaymentCardOrRevolving === 'function') {
                    const sim = simulateExtraPaymentCardOrRevolving(target.id, extAmt, ctx.now);
                    if (sim && sim.valid && sim.hasPromptInput) {
                        const savedM = sim.termPlan.monthsSaved;
                        const termLine = savedM > 0
                            ? `Terminas <b>${plural(savedM, 'mes', 'meses')} antes</b> (${sim.termPlan.months} vs. ${sim.basePlan.months}) y ahorras <strong style="color:var(--positive);">${fmt(sim.termPlan.interestSaved)}</strong> en intereses.`
                            : `Bajas tu costo financiero en <strong style="color:var(--positive);">${fmt(sim.termPlan.interestSaved)}</strong> manteniendo tus cuotas vigentes.`;
                        const quotaLine = sim.quotaPlan.quotaSavedMonthly > 0
                            ? `<br>• <b>Reduciendo cuota:</b> Tu cuota baja <strong style="color:var(--positive);">${fmt(sim.quotaPlan.quotaSavedMonthly)} al mes</strong> (queda en ${fmt(sim.quotaPlan.monthlyQuota)}) con ahorro de ${fmt(sim.quotaPlan.interestSaved)} en intereses.`
                            : '';
                        return {
                            title: `Simulación de Abono: ${safeTargetName}`,
                            answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${ctx.nameTag}si abonas <b>${fmt(extAmt)}</b> a capital hoy en <b>${safeTargetName}</b>:<br><br>• <b>Nuevo saldo:</b> Baja de ${fmt(bal)} a <strong style="color:var(--positive);">${fmt(sim.newBalance)}</strong>.<br>• <b>Reduciendo plazo:</b> ${termLine}${quotaLine}${renderTip('Al pagar en la entidad, solicita abono a capital con reducción de plazo para maximizar el ahorro en intereses.')}`
                        };
                    }
                }

                // Préstamos fijos: reutilizar calculateAmortization de core.js
                const remQ = Math.max(1, (parseInt(target.debtTotalQuotes, 10) || 12) - (parseInt(target.debtPaidQuotes, 10) || 0));
                const dRate = parseFloat(target.debtRate) || 0;
                const dRateType = target.debtRateType || 'monthly';
                const baseAmort = typeof calculateAmortization === 'function' ? calculateAmortization(bal, remQ, dRate, dRateType) : null;
                const quotaAmort = typeof calculateAmortization === 'function' ? calculateAmortization(newBal, remQ, dRate, dRateType) : null;
                const intSavedQuota = baseAmort && quotaAmort ? Math.max(0, r2(baseAmort.totalInterest - quotaAmort.totalInterest)) : 0;
                const quotaDrop = baseAmort && quotaAmort ? Math.max(0, r2(baseAmort.payment - quotaAmort.payment)) : 0;

                return {
                    title: `Simulación de Abono: ${safeTargetName}`,
                    answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${ctx.nameTag}si abonas <b>${fmt(extAmt)}</b> a capital hoy en <b>${safeTargetName}</b>:<br><br>• <b>Nuevo saldo:</b> Baja de ${fmt(bal)} a <strong style="color:var(--positive);">${fmt(newBal)}</strong>.<br>• <b>Impacto en cuota (${plural(remQ, 'cuota restante', 'cuotas restantes')}):</b> Tu cuota bajaría aprox. <strong style="color:var(--positive);">${fmt(quotaDrop)} al mes</strong> y ahorrarías <strong style="color:var(--positive);">${fmt(intSavedQuota)}</strong> en intereses.${renderTip('Si mantienes tu cuota original pidiendo reducción de plazo, el ahorro en intereses será todavía mayor.')}`
                };
            }
        },
        // H-15: Simulador de compra diferida a cuotas (soporta monto, cuotas, sinInteres, cuentaOCard y mesOAnio)
        {
            id: 'H-15',
            label: 'Simulador de compra a cuotas',
            family: 'simulacion',
            phrases: ['cuanto pago si difiero', 'si difiero', 'diferir una compra', 'comprar a cuotas', 'simular cuotas'],
            keywords: ['cuotas', 'diferir', 'difiero', 'financiar'],
            entityBoosts: { cuotas: 26, monto: 16, cuentaOCard: 12 },
            penalties: ['abono', 'abonar', 'cdt', 'cdat', 'termino de pagar', 'ultima cuota'],
            inheritableEntities: ['monto', 'cuotas', 'sinInteres', 'tasa', 'cuentaOCard', 'mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const extAmt = ctx.extAmt;
                if (!extAmt) {
                    return {
                        title: 'Dime el monto de la compra',
                        answer: 'Cuéntame cuánto vale lo que quieres comprar (ej. <i>"¿Cuánto pago si difiero 600.000 a 6 cuotas?"</i>) y hacemos las cuentas.'
                    };
                }

                const ambCards = ctx.entities?.ambiguities?.cuentaOCard;
                if (Array.isArray(ambCards) && ambCards.length > 1) {
                    const opts = ambCards.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                    return {
                        title: '¿Con cuál tarjeta simulamos?',
                        answer: `Tienes varias tarjetas que coinciden: ${opts}. Dime cuál quieres usar para simular <b>${fmt(extAmt)}</b>.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: ambCards }
                    };
                }

                const months = Math.max(1, ctx.entities?.cuotas || 6);
                const allCards = (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card');
                const entAcc = ctx.entities?.cuentaOCard;
                const namedCard = entAcc ? allCards.find((c) => String(c.id) === String(entAcc.id)) : null;
                const refCard = namedCard || allCards.find((c) => c.isDefault) || allCards.find((c) => parseFloat(c.rate) > 0) || allCards[0] || null;

                let periodNote = '';
                if (ctx.entities?.mesOAnio && ctx.entities.mesOAnio.monthIndex !== null) {
                    const startM = ctx.entities.mesOAnio;
                    const endDate = new Date(startM.year, startM.monthIndex + months - 1, 1);
                    const endLabel = `${MONTHS_ES_NAMES[endDate.getMonth()]} de ${endDate.getFullYear()}`;
                    periodNote = `<br>• <b>Horizonte de pago:</b> Iniciando en <b>${esc(startM.label)}</b>, terminarías en <b>${esc(endLabel)}</b>.`;
                }

                if (months === 1) {
                    return {
                        title: 'Compra a 1 cuota (sin intereses)',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> Si lo pasas a <b>1 sola cuota</b>${refCard ? ` con <b>${cleanLabel(refCard.name)}</b>` : ''} y pagas el total antes de la fecha límite, pagas exactamente <b>${fmt(extAmt)}</b> sin intereses.${periodNote}`
                    };
                }

                const zeroIntMax = parseInt(refCard?.zeroInterestMax, 10) || 0;
                const isZeroInt = Boolean(ctx.entities?.sinInteres || (refCard && zeroIntMax > 0 && months <= zeroIntMax));
                if (isZeroInt) {
                    const quotaZero = r2(extAmt / months);
                    const zeroWhy = ctx.entities?.sinInteres
                        ? 'sin interés (0%)'
                        : `con tu tarjeta <b>${cleanLabel(refCard.name)}</b> (0% hasta ${plural(zeroIntMax, 'cuota', 'cuotas')})`;
                    return {
                        title: `Simulación a ${plural(months, 'cuota', 'cuotas')} (0% interés)`,
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> Diferir <b>${fmt(extAmt)}</b> a <b>${plural(months, 'cuota', 'cuotas')}</b> ${zeroWhy} te queda en:<br><br>• <b>Cuota mensual:</b> <b>${fmt(quotaZero)}</b><br>• <b>Total a pagar:</b> ${fmt(extAmt)} (<b>$ 0</b> en intereses).${periodNote}`
                    };
                }

                const customRate = ctx.entities?.tasa?.valor > 0 ? ctx.entities.tasa : null;
                const cardRate = parseFloat(refCard?.rate || 0);
                const cardRateType = String(refCard?.rateType || 'monthly').toLowerCase() === 'annual' ? 'annual' : 'monthly';
                const effRate = customRate ? customRate.valor : (cardRate > 0 ? cardRate : 2.2);
                const effType = customRate ? (customRate.tipo === 'annual' ? 'annual' : 'monthly') : (cardRate > 0 ? cardRateType : 'monthly');

                const amort = typeof calculateAmortization === 'function'
                    ? calculateAmortization(extAmt, months, effRate, effType)
                    : null;
                const monthlyRate = amort ? amort.monthlyRate : (effType === 'annual' ? Math.pow(1 + effRate / 100, 1 / 12) - 1 : effRate / 100);
                const quota = amort ? amort.payment : r2((extAmt * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months)));
                const totalPaid = amort ? amort.totalWithInterest : r2(quota * months);
                const interestPaid = amort ? amort.totalInterest : r2(totalPaid - extAmt);
                const ratePctLabel = (monthlyRate * 100).toFixed(2).replace('.', ',');
                const rateSourceLabel = customRate
                    ? `tasa ingresada del ${ratePctLabel}% mensual`
                    : (refCard && cardRate > 0 ? `con la tasa de tu <b>${cleanLabel(refCard.name)}</b>: ${ratePctLabel}% mensual` : `tasa promedio de referencia del 2,20% mensual`);

                return {
                    title: `Simulación a ${plural(months, 'cuota', 'cuotas')}`,
                    answer: `<span style="color:var(--warning);">${SVG.card}</span> Si difieres <b>${fmt(extAmt)}</b> a <b>${plural(months, 'cuota', 'cuotas')}</b> (${rateSourceLabel}):<br><br>• <b>Pagarías cada mes:</b> <b>${fmt(quota)}</b> aprox.<br>• <b>Total real al terminar:</b> ${fmt(totalPaid)}<br>• <b>Costo extra por financiar:</b> <strong style="color:var(--negative);">${fmt(interestPaid)}</strong> sobre el precio original.${periodNote}${renderTip('Si puedes pagarlo a 1 cuota o aprovechar una promoción sin interés, te quedas con esos intereses en tu bolsillo.')}`
                };
            }
        },
        // H-16: Proyección de cierre de mes (simulación día a día + ritmo variable puro sin inflar gastos fijos)
        {
            id: 'H-16',
            label: 'Proyección de cierre de mes',
            family: 'presupuesto_gasto',
            phrases: ['cerrar el mes', 'cierro el mes', 'fin de mes', 'proyeccion del mes', 'terminar el mes'],
            minThreshold: 44,
            execute: (ctx) => {
                const cycProg = getCycleProgressShared(ctx.monthId, ctx.now);
                const projEom = typeof computeCashProjectionData === 'function' ? computeCashProjectionData('eom') : null;

                let fixedSpent = 0, varSpent = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending' || txMonthId(t) !== ctx.monthId) return;
                    if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
                    const amt = r2(t.amount);
                    const isFix = typeof isTxFixedExpense === 'function' && isTxFixedExpense(t);
                    if (t.type === 'expense') {
                        if (isFix) fixedSpent = r2(fixedSpent + amt);
                        else varSpent = r2(varSpent + amt);
                    } else if (isRefundTx(t)) {
                        const refFix = t.refundCategory && typeof isTxFixedExpense === 'function' && isTxFixedExpense({ category: t.refundCategory, subcategory: t.refundSubcategory });
                        if (refFix) fixedSpent = Math.max(0, r2(fixedSpent - amt));
                        else varSpent = Math.max(0, r2(varSpent - amt));
                    }
                });

                const dailyVarBurn = r2(varSpent / cycProg.elapsedDays);
                const estRemVar = r2(dailyVarBurn * cycProg.remainingDays);
                const startCash = projEom ? r2(projEom.startBalance) : getLiquidAssetsTotal(ctx.data, ctx.balances);
                const schedIn = projEom ? r2(projEom.totalIn) : 0;
                const schedOut = projEom ? r2(projEom.totalOut) : 0;
                const committedEndCash = projEom ? r2(projEom.endBalance) : startCash;
                const realisticEndCash = r2(committedEndCash - estRemVar);

                const proj15 = typeof computeCashProjectionData === 'function' ? computeCashProjectionData('15d') : null;
                let valleyWarn = '';
                let next15dGapDateLbl = '';
                if (projEom && projEom.lowestBalance < Math.min(0, committedEndCash)) {
                    const mIso = String(projEom.lowestDateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
                    const lowLbl = mIso ? `${parseInt(mIso[3], 10)} ${(MONTHS_ES_NAMES[parseInt(mIso[2], 10) - 1] || '').slice(0, 3)}.` : 'antes de cerrar';
                    valleyWarn = `<br>• <b>Alerta de valle intermedio:</b> El <b>${esc(lowLbl)}</b> tu caja tocaría <strong style="color:var(--negative);">${fmt(projEom.lowestBalance)}</strong> antes de recibir ingresos.`;
                } else if (proj15 && proj15.lowestBalance < -100) {
                    const firstDefDay = (proj15.sortedDays || []).find((g) => g.endBalance < -100);
                    const defIso = firstDefDay ? firstDefDay.dateStr : proj15.lowestDateStr;
                    const mIso = String(defIso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
                    next15dGapDateLbl = mIso ? `${parseInt(mIso[3], 10)} ${(MONTHS_ES_NAMES[parseInt(mIso[2], 10) - 1] || '').slice(0, 3)}.` : 'los próximos días';
                    valleyWarn = `<br>• <b>Alerta próximos 15 días:</b> Aunque cierras este mes en positivo, el <b>${esc(next15dGapDateLbl)}</b> tu caja proyectada caería a <strong style="color:var(--negative);">${fmt(proj15.lowestBalance)}</strong> por compromisos programados.`;
                }

                const verdictHtml = realisticEndCash >= 0
                    ? `<span style="color:var(--positive);">${SVG.ok}</span> Cerrarías el mes con una liquidez estimada de <strong style="color:var(--positive);">${fmt(realisticEndCash)}</strong> en cuentas.`
                    : `<span style="color:var(--negative);">${SVG.warn}</span> A este ritmo variable terminarías con un faltante de caja de <strong style="color:var(--negative);">${fmt(Math.abs(realisticEndCash))}</strong>.`;

                const maxSafeDailyVar = cycProg.remainingDays > 0 && committedEndCash > 0
                    ? r2(committedEndCash / cycProg.remainingDays)
                    : 0;
                const tipText = realisticEndCash < 0 && cycProg.remainingDays > 0
                    ? `Para no cerrar en rojo, mantén tus gastos variables diarios por debajo de ${fmt(maxSafeDailyVar)}/día durante los ${plural(cycProg.remainingDays, 'día restante', 'días restantes')}.`
                    : (next15dGapDateLbl
                        ? `Reserva tu liquidez actual para absorber el bache estimado del ${esc(next15dGapDateLbl)} y revisa tu proyección a 15 días antes de hacer gastos no esenciales.`
                        : `Separé tus gastos fijos (${fmt(fixedSpent)}) de tus variables (${fmt(varSpent)}) para no distorsionar tu promedio diario real.`);

                return {
                    title: 'Proyección inteligente de cierre de mes',
                    answer: `${verdictHtml}<br><br>` +
                        `• <b>Caja tras compromisos e ingresos restantes:</b> ${fmt(committedEndCash)} <small style="color:var(--text-muted);">(hoy ${fmt(startCash)}${schedIn > 0 ? ` + entradas ${fmt(schedIn)}` : ''}${schedOut > 0 ? ` − pagos fijos/cuotas ${fmt(schedOut)}` : ''})</small><br>` +
                        `• <b>Ritmo variable real:</b> <b>${fmt(dailyVarBurn)}/día</b> → en ${plural(cycProg.remainingDays, 'día restante', 'días restantes')} gastarías aprox. <b>${fmt(estRemVar)}</b>.${valleyWarn}${renderTip(tipText)}`
                };
            }
        },
        // H-17: Simulador de bono ocasional
        {
            id: 'H-17',
            label: 'Simulador de bono ocasional',
            family: 'nomina',
            phrases: ['simular bono', 'bono extra', 'si recibo un bono', 'cuanto me llega de bono'],
            keywords: ['bono', 'bonificacion'],
            entityBoosts: { monto: 22 },
            inheritableEntities: ['monto'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                if (!ctx.extAmt) return { title: 'Falta el monto', answer: 'Cuéntame de cuánto es el bono (ej. <i>"Si recibo un bono de 2 millones"</i>) para calcular cuánto te llega libre.' };
                const salaryConf = safeParseLocal('myFinancesSalary', null);
                if (!salaryConf || typeof simulateExtraBonus !== 'function') return { title: 'Falta configurar tu nómina', answer: 'Configura tu salario en <b>Perfil › Mi Salario y Proyecciones</b> para calcular los descuentos exactos de un bono.' };
                const res = simulateExtraBonus(salaryConf, ctx.extAmt, 'non_salary');
                return {
                    title: 'Simulador de Bono Extra',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Si recibes un bono no salarial de <b>${fmt(ctx.extAmt)}</b>, te llegarían libres a tu cuenta <strong style="color:var(--positive);">${fmt(res.netBonus)}</strong> (se descontarían ${fmt(res.totalDeductions)}).${renderTip('En Colombia, cuando los bonos no salariales superan el 40% de tu ingreso total del mes, la ley exige aportar salud y pensión sobre ese excedente.')}`
                };
            }
        },
        // H-18: Evaluación inteligente de compra («¿Me alcanza?»)
        {
            id: 'H-18',
            label: 'Validación de compra (¿Me alcanza?)',
            family: 'simulacion',
            phrases: ['me alcanza', 'puedo comprar', 'me puedo gastar', 'puedo gastar este'],
            keywords: ['alcanza'],
            entityBoosts: { monto: 22, categoria: 10 },
            penalties: ['cuotas', 'diferir', 'difiero', 'tarjeta me conviene', 'con que tarjeta'],
            inheritableEntities: ['monto', 'categoria'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const amt = ctx.extAmt;
                if (!amt) {
                    return {
                        title: 'Dime el valor para evaluar el impacto',
                        answer: 'Cuéntame cuánto cuesta lo que quieres comprar (ej. <i>"¿Me alcanza para 350 mil?"</i>) y cruzo tu Libre Seguro, tus compromisos de los próximos 30 días y tu esfuerzo laboral.'
                    };
                }

                const fmtShortIso = (iso) => {
                    const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
                    if (!m) return esc(iso || 'pronto');
                    return `${parseInt(m[3], 10)} ${(MONTHS_ES_NAMES[parseInt(m[2], 10) - 1] || '').slice(0, 3)}.`;
                };

                const liquid = getLiquidAssetsTotal(ctx.data, ctx.balances);
                const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
                const proj30 = typeof computeCashProjectionData === 'function' ? computeCashProjectionData('30d') : null;
                const margin = typeof computeDailyMarginUntilNextPayday === 'function' ? computeDailyMarginUntilNextPayday(ctx.monthId, ctx.snap, ctx.now) : null;
                const smart = typeof simulateSmartPurchase === 'function' ? simulateSmartPurchase({ amount: amt, installments: 1, paymentMethod: 'cash' }) : null;
                const cardEval = typeof evaluateBestCreditCardForPurchase === 'function' ? evaluateBestCreditCardForPurchase(amt, 1, ctx.now) : null;

                const safeBefore = safe ? r2(safe.safeToSpend) : Math.max(0, liquid);
                const reserved = safe ? r2(safe.obligations || 0) : 0;
                const reservedParts = [];
                if (safe) {
                    if (safe.monthlyDebtPayments > 0) reservedParts.push(`cuotas ${fmt(safe.monthlyDebtPayments)}`);
                    if (safe.pendingExp > 0) reservedParts.push(`pendientes ${fmt(safe.pendingExp)}`);
                    const recFees = r2((safe.unbudgetedRecurringDue || 0) + (safe.unpaidAccountMgmtFees || 0));
                    if (recFees > 0) reservedParts.push(`fijos ${fmt(recFees)}`);
                    if (safe.budgetRemaining > 0) reservedParts.push(`presupuesto ${fmt(safe.budgetRemaining)}`);
                }
                const reservedDetail = reservedParts.length > 0 ? ` (${reservedParts.join(' + ')})` : '';

                const lowestAfter = proj30 ? r2(proj30.lowestBalance - amt) : r2(liquid - amt);
                const lowestDateLbl = proj30 ? fmtShortIso(proj30.lowestDateStr) : 'este mes';
                const end30After = proj30 ? r2(proj30.endBalance - amt) : lowestAfter;

                let nextIncome = null;
                if (proj30 && Array.isArray(proj30.sortedDays)) {
                    for (const dg of proj30.sortedDays) {
                        const incEv = (dg.items || []).find((it) => it.type === 'income' && it.amount > 0);
                        if (incEv) {
                            nextIncome = { dateLbl: fmtShortIso(dg.dateStr), label: cleanLabel(incEv.label), amount: r2(incEv.amount), balAfterDay: r2(dg.endBalance) };
                            break;
                        }
                    }
                }

                let effortLine = '';
                if (smart && smart.hasSalary && smart.workHoursCost >= 0.5) {
                    const effortTxt = smart.workDaysCost >= 1
                        ? `<b>${String(r2(smart.workDaysCost)).replace('.', ',')} días</b> de tu trabajo neto (${Math.round(smart.workHoursCost)} h)`
                        : `<b>${String(r2(smart.workHoursCost)).replace('.', ',')} horas</b> de tu trabajo neto`;
                    effortLine = `<br>• <b>Costo en tiempo de trabajo:</b> Equivale a ${effortTxt}.`;
                }

                let catLine = '';
                if (ctx.entities?.categoria?.type === 'expense' && typeof getRemainingBudgetForSelection === 'function') {
                    const cInfo = getRemainingBudgetForSelection('expense', ctx.entities.categoria.name, ctx.entities.subcategoria || 'General', ctx.monthId);
                    if (cInfo && cInfo.hasBudget) {
                        const cAfter = r2(cInfo.remaining - amt);
                        catLine = `<br>• <b>Tope en ${esc(ctx.entities.categoria.cleanName)}:</b> ${cAfter >= 0 ? `Quedarían <strong style="color:var(--positive);">${fmt(cAfter)}</strong> disponibles` : `Superaría el tope por <strong style="color:var(--negative);">${fmt(Math.abs(cAfter))}</strong>`}.`;
                    }
                }

                const bestCard = cardEval?.bestCard?.hasEnoughCredit ? cardEval.bestCard : null;

                // CASO 1: No alcanza la liquidez inmediata
                if (liquid < amt) {
                    const cashGap = r2(amt - Math.max(0, liquid));
                    const safeGap = r2(amt - safeBefore);
                    const realGapLine = reserved > 0
                        ? `<br>• <b>Brecha real sin desproteger pagos:</b> Como tienes ${fmt(reserved)} apartados este ciclo${reservedDetail}, el faltante real frente a tu Libre Seguro (${fmt(safeBefore)}) es de <strong style="color:var(--negative);">${fmt(safeGap)}</strong>.`
                        : '';
                    const nextIncLine = nextIncome
                        ? `<br>• <b>Próxima entrada en agenda (${nextIncome.dateLbl}):</b> Entra <b>${nextIncome.label}</b> por <strong style="color:var(--positive);">+${fmt(nextIncome.amount)}</strong>; tras los movimientos de los próximos 30 días tu caja proyectada antes de esta compra sería ${fmt(proj30.endBalance)}.`
                        : `<br>• <b>Flujo a 30 días:</b> No tienes ingresos programados en los próximos 30 días que cubran el faltante.`;

                    let tipNoCash = 'Evita financiar gustos a cuotas con interés; prográmalo como meta en un bolsillo para comprarlo de contado.';
                    if (bestCard && end30After >= 0 && nextIncome) {
                        tipNoCash = `Si es urgente y no puede esperar al ${nextIncome.dateLbl}, ${cleanLabel(bestCard.name)} tiene cupo y te da ${plural(bestCard.daysToPayment, 'día', 'días')} a 1 cuota (0% interés, pago el ${esc(bestCard.payDateStr)}), respaldado por tu próximo ingreso.`;
                    } else if (end30After < 0) {
                        tipNoCash = `Incluso sumando tus ingresos y pagos de los próximos 30 días quedarías en ${fmt(end30After)}; lo más sano es posponer esta compra.`;
                    }

                    return {
                        title: 'Hoy desajustaría tu caja',
                        answer: `<span style="color:var(--negative);">${SVG.warn}</span> ${ctx.nameTag}de contado hoy te faltan <strong style="color:var(--negative);">${fmt(cashGap)}</strong> frente a tu liquidez actual, pero miremos el panorama completo:${realGapLine}${nextIncLine}${effortLine}${catLine}${renderTip(tipNoCash)}`
                    };
                }

                // CASO 2: Hay liquidez hoy, pero provoca déficit en los próximos 30 días por cruce de fechas
                if (proj30 && lowestAfter < 0) {
                    const bridgeTip = (bestCard && end30After >= 0)
                        ? `Para no quedar descubierto el ${lowestDateLbl}, puedes diferir el desembolso pagando a 1 cuota (0% interés) con ${cleanLabel(bestCard.name)}, que vence el ${esc(bestCard.payDateStr)}.`
                        : `Espera a que pase el bache del ${lowestDateLbl}${nextIncome ? ` o a recibir ${nextIncome.label} (${nextIncome.dateLbl})` : ''} antes de hacer el gasto.`;
                    return {
                        title: 'Cuidado: bache de flujo en los próximos 30 días',
                        answer: `<span style="color:var(--negative);">${SVG.warn}</span> Aunque hoy el saldo está en cuentas, sacar <b>${fmt(amt)}</b> de contado te dejaría en <strong style="color:var(--negative);">${fmt(lowestAfter)}</strong> el <b>${lowestDateLbl}</b> cuando se crucen tus próximos cobros programados (${fmt(proj30.totalOut)} en salidas próximas).${effortLine}${catLine}${renderTip(bridgeTip)}`
                    };
                }

                // CASO 3: Supera el Libre Seguro del ciclo actual (muerde plata reservada de presupuestos/compromisos)
                if (amt > safeBefore) {
                    const invadeAmt = r2(amt - safeBefore);
                    return {
                        title: 'Viable en bancos, pero muerde tus reservas del mes',
                        answer: `<span style="color:var(--warning);">${SVG.info}</span> No quedas en rojo, pero de tu disponible actual tienes <b>${fmt(reserved)}</b> reservados este ciclo${reservedDetail}:<br><br>` +
                            `• <b>Libre Seguro Hoy:</b> ${fmt(safeBefore)} → estarías tomando <strong style="color:var(--negative);">${fmt(invadeAmt)}</strong> de tus presupuestos o reservas.<br>` +
                            `• <b>Piso de caja a 30 días:</b> Tu punto más bajo sería <b>${fmt(lowestAfter)}</b> (${proj30?.lowestDateStr === proj30?.todayStr ? 'hoy' : `el ${lowestDateLbl}`}).${effortLine}${catLine}` +
                            renderTip('Si decides hacerlo, reasigna ese mismo monto desde otra categoría con holgura en Presupuesto para mantener cuadrado el mes.')
                    };
                }

                // CASO 4: Compra saludable en liquidez, Libre Seguro y flujo a 30 días
                const safeAfter = r2(safeBefore - amt);
                let marginLine = '';
                if (margin && margin.daysUntil >= 1) {
                    const newDaily = r2(safeAfter / margin.daysUntil);
                    marginLine = `<br>• <b>Margen diario hasta ${esc(margin.targetLabel)}:</b> Pasa de ${fmt(margin.dailyAllowance)}/día a <strong style="color:var(--positive);">${fmt(newDaily)}/día</strong> (${plural(margin.daysUntil, 'día', 'días')}).`;
                }
                const reservedNote = reserved > 0
                    ? `después de respetar tus <b>${fmt(reserved)}</b> en compromisos del ciclo${reservedDetail}`
                    : `con tus compromisos registrados del ciclo ya cubiertos`;

                let smartTip = 'Tus compromisos del ciclo y tu flujo de los próximos 30 días quedan protegidos.';
                if (bestCard && bestCard.wouldUnlockWaiver && bestCard.waiverSavedAmt > 0) {
                    smartTip = `Jugada maestra: si la pagas a 1 cuota con ${cleanLabel(bestCard.name)} (0% interés) exoneras ${fmt(bestCard.waiverSavedAmt)} de cuota de manejo y guardas tu efectivo hasta el ${esc(bestCard.payDateStr)}.`;
                } else if (bestCard && bestCard.daysToPayment >= 20) {
                    smartTip = `Tip de tesorería: pagándola a 1 cuota con ${cleanLabel(bestCard.name)} conservas el dinero rindiendo ${bestCard.daysToPayment} días gratis hasta el ${esc(bestCard.payDateStr)}.`;
                }

                return {
                    title: 'Compra viable sin comprometer tu flujo',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> ${ctx.nameTag}puedes asumir esos <b>${fmt(amt)}</b> ${reservedNote}:<br><br>` +
                        `• <b>Libre Seguro real:</b> Pasa de ${fmt(safeBefore)} a <strong style="color:var(--positive);">${fmt(safeAfter)}</strong>.<br>` +
                        `• <b>Piso de caja a 30 días:</b> Aun descontando tus pagos programados próximos${proj30 && proj30.totalOut > 0 ? ` (${fmt(proj30.totalOut)})` : ''}, tu punto mínimo sería <b>${fmt(lowestAfter)}</b> (${proj30?.lowestDateStr === proj30?.todayStr ? 'hoy' : `el ${lowestDateLbl}`}).${marginLine}${effortLine}${catLine}` +
                        renderTip(smartTip)
                };
            }
        },
        // H-19: Plan de pagos por Quincena (1Q/2Q) o Mensual
        {
            id: 'H-19',
            label: 'Plan de pagos por Quincena / Mensual',
            family: 'nomina',
            phrases: ['plan de pagos del mes', 'plan quincenal', 'plan de quincena', 'saldito libre'],
            keywords: ['quincena', '1q', '2q', 'saldito'],
            minThreshold: 40,
            execute: (ctx) => {
                const salaryConf = safeParseLocal('myFinancesSalary', null);
                const savedFreq = String(salaryConf?.frequency || '').toLowerCase().trim();
                const isExplicitMonthly = savedFreq === 'monthly' || savedFreq === 'mensual' || salaryConf?.isBiweekly === false;
                const isExplicitBiweekly = savedFreq === 'biweekly' || savedFreq === 'quincenal' || savedFreq === 'semi-monthly' || salaryConf?.isBiweekly === true;
                let netMonthly = 0, d1 = 15, d2 = 30, payDayMonthly = 30;
                const rawDays = String(salaryConf?.payDays || salaryConf?.paymentDays || '');
                const nums = (rawDays.match(/\d+/g) || []).map(Number).filter((n) => n >= 1 && n <= 31);
                const isMonthly = isExplicitMonthly || (!isExplicitBiweekly && nums.length === 1);
                if (nums.length >= 2) { d1 = Math.min(nums[0], nums[1]); d2 = Math.max(nums[0], nums[1]); }
                if (nums.length === 1) payDayMonthly = nums[0];

                const pStatus = (salaryConf && typeof getPayrollMonthStatus === 'function') ? getPayrollMonthStatus(ctx.monthId, salaryConf) : null;
                if (pStatus && pStatus.hasSalary) {
                    netMonthly = pStatus.netAfterAdvances;
                    if (pStatus.isBiweekly) {
                        if (pStatus.d1) d1 = pStatus.d1;
                        if (pStatus.d2) d2 = pStatus.d2;
                    } else if (pStatus.d1) payDayMonthly = pStatus.d1;
                } else if (salaryConf && typeof calculateLaborMetrics === 'function') {
                    netMonthly = r2(calculateLaborMetrics(salaryConf, ctx.now)?.net || 0);
                }

                const classifyToQ = (dayNum) => {
                    const day = Math.max(1, Math.min(31, Number(dayNum) || 1));
                    return (day >= d1 && day < d2) ? '1Q' : '2Q';
                };
                const q1Items = [], q2Items = [], allItems = [];
                let q1Sum = 0, q2Sum = 0;
                const pushItem = (targetQ, label, day, amt) => {
                    if (amt <= 0) return;
                    const entry = `• <b>${cleanLabel(label)}</b> (día ${day}): ${fmt(amt)}`;
                    allItems.push({ day, entry });
                    if (targetQ === '1Q') { q1Items.push(entry); q1Sum = r2(q1Sum + amt); }
                    else { q2Items.push(entry); q2Sum = r2(q2Sum + amt); }
                };

                const [planY, planM] = ctx.monthId.split('-').map(Number);
                const maxPlanDays = new Date(planY, planM, 0).getDate();

                (ctx.data.subscriptions || []).filter((s) => s.status === 'active' && s.type !== 'income' && !s.isPatrimonialOnly).forEach((sub) => {
                    if (sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && isRecurringPaidInMonth(sub, ctx.monthId)) return;
                    const isDue = typeof isRecurringDueInMonth === 'function' ? (isRecurringDueInMonth(sub, ctx.monthId) || sub.cycle === 'monthly' || sub.cycle === 'weekly') : true;
                    if (!isDue) return;
                    const day = sub.nextBillingDate ? Number(sub.nextBillingDate.split('-')[2]) : 1;
                    const rawAmt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : r2(sub.amount || 0);
                    pushItem(classifyToQ(day), sub.name, day, sub.cycle === 'weekly' ? r2(rawAmt * 4) : rawAmt);
                });

                (ctx.data.transactions || []).filter((t) => !t.isDeleted && !isCompanionTx(t) && t.type === 'expense' && t.status === 'pending' && txMonthId(t) === ctx.monthId).forEach((tx) => {
                    const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(tx, ctx.now) : new Date(tx.id);
                    pushItem(classifyToQ(effDt.getDate()), tx.description || tx.category || 'Pago programado', effDt.getDate(), r2(tx.budgetedAmount || tx.amount || 0));
                });

                (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card' && a.paymentDay).forEach((c) => {
                    const bal = r2(ctx.balances[c.id] || 0);
                    if (bal <= 0) return;
                    const pDay = Math.max(1, Math.min(31, Number(c.paymentDay) || 30));
                    const dueDt = new Date(planY, planM - 1, Math.min(pDay, maxPlanDays), 12, 0, 0);
                    const cycSt = typeof getLiabilityDueCycleState === 'function' ? getLiabilityDueCycleState(c, bal, dueDt, ctx.now) : null;
                    if (cycSt && cycSt.isPaid) return;
                    const remQ = cycSt ? r2(cycSt.remainingQuota || 0) : r2((typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(c, bal, ctx.now).totalMinPayment : 0) || 0);
                    pushItem(classifyToQ(pDay), `TC ${cleanRawLabel(c.name)}`, pDay, remQ);
                });

                (ctx.data.customAccounts || []).filter((a) => a.category === 'debt' && !a.payrollDeduction).forEach((d) => {
                    const bal = r2(ctx.balances[d.id] || 0);
                    if (bal <= 0) return;
                    const payDay = Number(d.paymentDay) || d2;
                    if (d.paymentDay && typeof getLiabilityDueCycleState === 'function') {
                        const dueDt = new Date(planY, planM - 1, Math.min(payDay, maxPlanDays), 12, 0, 0);
                        const cycSt = getLiabilityDueCycleState(d, bal, dueDt, ctx.now);
                        if (cycSt.isPaid) return;
                        pushItem(classifyToQ(payDay), d.name, payDay, r2(cycSt.remainingQuota || 0));
                    } else {
                        const qInfo = typeof getDebtMonthlyQuotaBreakdown === 'function' ? getDebtMonthlyQuotaBreakdown(d, bal) : { totalQuota: r2(d.debtMonthlyPayment || 0) };
                        pushItem(classifyToQ(payDay), d.name, payDay, r2(qInfo.totalQuota || 0));
                    }
                });

                if (isMonthly) {
                    const totalMonthSum = r2(q1Sum + q2Sum);
                    const monthFree = r2(netMonthly - totalMonthSum);
                    const sortedList = allItems.sort((a, b) => a.day - b.day).map((i) => i.entry).join('<br>') || '• Sin pagos fijos programados este mes.';
                    return {
                        title: 'Tu Plan de Pagos Mensual',
                        answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${ctx.nameTag}con tu nómina <b>mensual</b> (día ${payDayMonthly}):<br><br>${netMonthly > 0 ? `<b>Ingreso neto mensual:</b> ${fmt(netMonthly)}<br><br>` : ''}<b>Compromisos del mes:</b><br>${sortedList}<br><br>Total compromisos: <b>${fmt(totalMonthSum)}</b>${netMonthly > 0 ? `<br>Saldo libre del mes: <strong style="color:${monthFree >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(monthFree)}</strong>` : ''}${renderTip(netMonthly <= 0 ? 'Configura tu salario en Perfil › Nómina y Liquidación para calcular tu saldo libre.' : 'Aparta primero el total de compromisos y protege tu saldo libre.')}`
                    };
                }

                const q1Income = (pStatus && pStatus.hasSalary && pStatus.isBiweekly) ? r2(pStatus.effNet1Q) : r2(netMonthly / 2);
                const q2Income = (pStatus && pStatus.hasSalary && pStatus.isBiweekly) ? r2(pStatus.effNet2Q) : r2(netMonthly - q1Income);
                const q1Free = r2(q1Income - q1Sum);
                const q2Free = r2(q2Income - q2Sum);
                return {
                    title: 'Tu Plan de Pagos por Quincena (1Q / 2Q)',
                    answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${ctx.nameTag}así te recomiendo distribuir tus compromisos:<br><br><b>Quincena 1 (1Q • Día ${d1}):</b>${q1Income > 0 ? ` Ingreso est. ${fmt(q1Income)}` : ''}<br>${q1Items.join('<br>') || '• Sin pagos fijos programados.'}<br>Total 1Q: <b>${fmt(q1Sum)}</b>${q1Income > 0 ? ` • Libre: <strong style="color:${q1Free >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(q1Free)}</strong>` : ''}<br><br><b>Quincena 2 (2Q • Día ${d2}):</b>${q2Income > 0 ? ` Ingreso est. ${fmt(q2Income)}` : ''}<br>${q2Items.join('<br>') || '• Sin pagos fijos programados.'}<br>Total 2Q: <b>${fmt(q2Sum)}</b>${q2Income > 0 ? ` • Libre: <strong style="color:${q2Free >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(q2Free)}</strong>` : ''}${renderTip('Este reparto protege tus fechas de corte y evita recargos por mora.')}`
                };
            }
        },
        // H-20: Retefuente
        {
            id: 'H-20',
            label: 'Retención en la fuente',
            family: 'impuestos',
            phrases: ['retencion en la fuente', 'renta exenta', 'cuanto me descuentan de retefuente'],
            keywords: ['retefuente', 'retencion', 'impuesto'],
            penalties: ['declarar renta', 'declaracion de renta', 'topes dian', '4x1000'],
            minThreshold: 40,
            execute: (ctx) => {
                const salaryConf = safeParseLocal('myFinancesSalary', null);
                if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Nómina sin configurar', answer: 'Configura tu salario en <b>Perfil › Mi Salario y Proyecciones</b> para calcular tu retención.' };
                const m = calculateLaborMetrics(salaryConf, ctx.now);
                return {
                    title: 'Análisis de Retefuente',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Según tu salario configurado, cada mes te descuentan aprox. <strong style="color:var(--negative);">${fmt(m.ret || 0)}</strong> por Retención en la Fuente.<br><br>Por ley, el <b>25% de tu ingreso</b> ya es Renta Exenta (hasta el tope anual de 790 UVT).${renderTip('Puedes bajar ese descuento mensual ahorrando en una cuenta AFC o en un Fondo Voluntario de Pensión (FPV).')}`
                };
            }
        },
        // H-21: Prima de servicios
        {
            id: 'H-21',
            label: 'Proyección de Prima',
            family: 'nomina',
            phrases: ['prima de junio', 'prima de diciembre', 'prima de mitad de ano', 'prima de servicios'],
            keywords: ['prima', 'primas'],
            minThreshold: 40,
            execute: (ctx) => {
                const salaryConf = safeParseLocal('myFinancesSalary', null);
                if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu sueldo en <b>Perfil › Mi Salario y Proyecciones</b>.' };
                const m = calculateLaborMetrics(salaryConf, ctx.now);
                const asksJun = ctx.q.includes('junio');
                const asksDec = ctx.q.includes('diciembre');
                const isJun = asksJun ? true : (asksDec ? false : ctx.now.getMonth() <= 5);
                const primaVal = isJun ? m.halfPrimaJunNeta : m.halfPrimaDecNeta;
                return {
                    title: `Proyección Prima de ${isJun ? 'Junio' : 'Diciembre'}`,
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tu prima de ${isJun ? 'junio' : 'diciembre'} te llegará libre por aproximadamente <strong style="color:var(--positive);">${fmt(primaVal)}</strong>.${renderTip('Una regla sencilla para aprovecharla: usa la mitad para bajar deudas o subir tus ahorros, y disfruta la otra mitad sin culpa.')}`
                };
            }
        },
        // H-22: Vacaciones laborales
        {
            id: 'H-22',
            label: 'Vacaciones laborales acumuladas',
            family: 'nomina',
            phrases: ['dias de vacaciones', 'vacaciones acumuladas', 'vacaciones pendientes', 'mis vacaciones'],
            keywords: ['vacaciones'],
            penalties: ['modo viaje', 'viaje', 'acompanante', '50 50'],
            precondition: () => Boolean(safeParseLocal('myFinancesSalary', null) && typeof calculateLaborMetrics === 'function'),
            minThreshold: 40,
            execute: (ctx) => {
                const rawSal = safeParseLocal('myFinancesSalary', null);
                const compDays = r2(rawSal.vacDaysCompensated ?? rawSal.vacDaysComp ?? 0);
                const salaryConf = { ...rawSal, _combinedVacDays: true, vacDaysComp: compDays, vacDaysTaken: r2((rawSal.vacDaysTaken || 0) + compDays) };
                const m = calculateLaborMetrics(salaryConf, ctx.now);
                const pendDays = r2(m.vacDaysPending || 0);
                return {
                    title: 'Tus Vacaciones Acumuladas',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Según tu fecha de inicio y salario configurado:<br><br>• <b>Días pendientes disponibles:</b> <b>${plural(pendDays, 'día hábil', 'días hábiles')}</b><br>• <b>Equivalente en liquidación hoy:</b> <strong style="color:var(--positive);">${fmt(m.liqVacaciones || 0)}</strong>${renderTip('En Colombia causas 15 días hábiles de vacaciones por cada año trabajado sobre tu salario básico.')}`
                };
            }
        },
        // H-23: Cesantías e intereses
        {
            id: 'H-23',
            label: 'Cesantías e Intereses',
            family: 'nomina',
            phrases: ['intereses de cesantias'],
            keywords: ['cesantias', 'cesantia'],
            minThreshold: 40,
            execute: (ctx) => {
                const salaryConf = safeParseLocal('myFinancesSalary', null);
                if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu sueldo en <b>Perfil › Mi Salario y Proyecciones</b>.' };
                const m = calculateLaborMetrics(salaryConf, ctx.now);
                const annualCes = r2(m.projCesantiasBase || m.cesantiasBase || 0);
                const annualInt = r2(annualCes * 0.12);
                return {
                    title: 'Tus Cesantías e Intereses',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Al año completo tu empresa consigna a tu fondo aprox. <b>${fmt(annualCes)}</b> (acumulado a hoy: <b>${fmt(m.liqCesantias || 0)}</b>).<br><br>Además, en enero te corresponden aprox. <b>${fmt(annualInt)}</b> por intereses de cesantías (12% anual).`
                };
            }
        },
        // H-24: Liquidación laboral a hoy
        {
            id: 'H-24',
            label: 'Liquidación laboral a hoy',
            family: 'nomina',
            phrases: ['liquidacion laboral', 'liquidacion a hoy', 'liquidacion hoy', 'mi liquidacion'],
            keywords: ['liquidacion', 'liquidar'],
            penalties: ['cdt', 'cdat', 'tarjeta', 'tc', 'deuda', 'credito', 'este mes', 'viaje'],
            minThreshold: 40,
            execute: (ctx) => {
                const rawSal = safeParseLocal('myFinancesSalary', null);
                if (!rawSal || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu salario y fecha de ingreso en <b>Perfil › Mi Salario y Proyecciones</b> para calcular tu liquidación.' };
                const compDays = r2(rawSal.vacDaysCompensated ?? rawSal.vacDaysComp ?? 0);
                const salaryConf = { ...rawSal, _combinedVacDays: true, vacDaysComp: compDays, vacDaysTaken: r2((rawSal.vacDaysTaken || 0) + compDays) };
                const m = calculateLaborMetrics(salaryConf, ctx.now);
                const totalLiq = r2((m.liqPrima || 0) + (m.liqCesantias || 0) + (m.liqIntereses || 0) + (m.liqVacaciones || 0));
                return {
                    title: 'Tu Liquidación Causada a Hoy',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Si hoy cerraras contrato, tus prestaciones proporcionales acumuladas suman <strong style="color:var(--positive);">${fmt(totalLiq)}</strong>:<br><br>• <b>Prima proporcional (${plural(m.daysSemester, 'día', 'días')}):</b> ${fmt(m.liqPrima || 0)}<br>• <b>Cesantías (${plural(m.daysYear, 'día', 'días')}):</b> ${fmt(m.liqCesantias || 0)}<br>• <b>Intereses de cesantías:</b> ${fmt(m.liqIntereses || 0)}<br>• <b>Vacaciones pendientes (${plural(r2(m.vacDaysPending || 0), 'día', 'días')}):</b> ${fmt(m.liqVacaciones || 0)}${renderTip('Este valor excluye el sueldo de los días trabajados del mes actual y posibles indemnizaciones.')}`
                };
            }
        },
        // H-25: Resumen de Nómina / Salario
        {
            id: 'H-25',
            label: 'Resumen de Nómina',
            family: 'nomina',
            phrases: ['resumen de nomina', 'cuanto gano', 'mi salario', 'mi sueldo', 'mi nomina'],
            keywords: ['nomina', 'sueldo', 'salario'],
            penalties: ['prima', 'cesantias', 'vacaciones', 'liquidacion', 'bono', 'retefuente', 'quincena'],
            minThreshold: 40,
            execute: (ctx) => {
                const salaryConf = safeParseLocal('myFinancesSalary', null);
                if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu salario en <b>Perfil › Mi Salario y Proyecciones</b>.' };
                const m = calculateLaborMetrics(salaryConf, ctx.now);
                const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(ctx.monthId, salaryConf, m) : null;
                const totalDevengado = r2((m.basic || 0) + (m.nonSalary || 0) + (m.effectiveTransport || 0));
                const totalDeductions = Math.max(0, r2(totalDevengado - (m.net || 0)));
                const advLine = (pSt && pSt.advancesTotal > 0)
                    ? `<br>• <b>Anticipos de este mes:</b> <span style="color:var(--negative);">-${fmt(pSt.advancesTotal)}</span> → <b>Restante por recibir:</b> <strong style="color:var(--positive);">${fmt(pSt.netAfterAdvances)}</strong>`
                    : '';
                return {
                    title: 'Tu Resumen de Nómina',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> • <b>Total devengado (antes de descuentos):</b> ${fmt(totalDevengado)}<br>• <b>Descuentos de ley y libranzas:</b> -${fmt(totalDeductions)}<br>• <b>Salario neto base mensual:</b> <strong style="color:var(--positive);">${fmt(m.net)}</strong>${advLine}${renderTip('Organiza siempre tu presupuesto mensual usando tu salario neto, nunca el bruto.')}`
                };
            }
        },
        // H-26: 4x1000 / GMF
        {
            id: 'H-26',
            label: 'Cupo y regla 4x1000 (GMF)',
            family: 'impuestos',
            phrases: ['4x1000', '4 x 1000', 'evitar pagar el 4x1000', 'cuenta exenta'],
            keywords: ['gravamen', 'gmf', 'exenta'],
            minThreshold: 40,
            execute: (ctx) => {
                const bankAccs = (ctx.data.customAccounts || []).filter((a) => a.category === 'asset' && a.id !== 'Efectivo' && !String(a.id).startsWith('CxC_') && a.accountSubType !== 'cash');
                const uvtVal = r2((typeof getTaxParams === 'function' ? getTaxParams().uvt : 52374) || 52374);
                const cap350 = r2(350 * uvtVal);
                const cap65 = r2(65 * uvtVal);
                const exemptAcc = bankAccs.find((a) => a.gmfExempt);
                let exemptLine = '';
                if (exemptAcc && typeof getGmfAccountInfo === 'function' && typeof getMonthlyGmfUsedOutflows === 'function') {
                    const info = getGmfAccountInfo(exemptAcc);
                    const used = getMonthlyGmfUsedOutflows(exemptAcc.id, ctx.monthId);
                    const remCap = Math.max(0, r2((info.monthlyCapCop || cap350) - used));
                    exemptLine = `<br><br>• <b>Tu cuenta exenta activa:</b> <b>${cleanLabel(exemptAcc.name)}</b> (te quedan <strong style="color:var(--positive);">${fmt(remCap)}</strong> libres de 4x1000 este mes).`;
                }
                return {
                    title: 'Cómo evitar pagar el 4x1000',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> El 4x1000 cobra $4 por cada $1.000 que mueves (0,4%). Actualmente tienes <b>${plural(bankAccs.length, 'cuenta financiera registrada', 'cuentas financieras registradas')}</b>.<br><br>En Colombia puedes marcar <b>1 cuenta de ahorros</b> exenta hasta <b>350 UVT/mes</b> (${fmt(cap350)}), y billeteras de bajo monto tienen exención propia hasta <b>65 UVT/mes</b> (${fmt(cap65)}).${exemptLine}${renderTip('Concentra tus pagos grandes y transferencias en tu cuenta exenta para evitar ese 0,4%.')}`
                };
            }
        },
        // H-27: Fondo de emergencia
        {
            id: 'H-27',
            label: 'Colchón / Fondo de emergencia',
            family: 'ahorro_cdt',
            phrases: ['fondo de emergencia', 'colchon de emergencia', 'cuantos meses puedo vivir'],
            keywords: ['emergencia', 'supervivencia', 'colchon'],
            minThreshold: 40,
            execute: (ctx) => {
                const liquid = getLiquidAssetsTotal(ctx.data, ctx.balances);
                const pocketSum = r2((ctx.data.pockets || []).reduce((s, p) => s + r2((p.principal || 0) + (p.yields || 0)), 0));
                const totalReserve = r2(Math.max(0, liquid) + pocketSum);
                const monthExp = typeof getMonthlyFlow === 'function' ? r2(getMonthlyFlow(ctx.monthId, false).exp) : 0;
                if (monthExp <= 0) {
                    return { title: 'Tu Fondo de Emergencia', answer: `Hoy tienes <b>${fmt(totalReserve)}</b> disponibles entre tus cuentas positivas y bolsillos. Registra tus gastos del mes para calcular cuántos meses de tranquilidad te cubre ese respaldo.` };
                }
                const monthsCovered = (totalReserve / monthExp).toFixed(1).replace('.', ',');
                return {
                    title: 'Tu Colchón de Emergencia',
                    answer: `<span style="color:var(--chart);">${SVG.chart}</span> Si hoy dejaras de recibir ingresos, con tus <b>${fmt(totalReserve)}</b> actuales (cuentas + bolsillos) y tu ritmo de gasto de ${fmt(monthExp)}/mes, cubrirías tus gastos durante <b>${monthsCovered} meses</b>.${renderTip('Un buen colchón de emergencia cubre entre 3 y 6 meses de gastos básicos, evitando endeudarte ante un imprevisto.')}`
                };
            }
        },
        // H-28: Liquidez y saldos por cuenta
        {
            id: 'H-28',
            label: 'Dónde tengo mi plata (Liquidez)',
            family: 'resumen',
            phrases: ['donde tengo mi plata', 'cuanto tengo', 'cuanta plata tengo', 'en cada cuenta', 'saldo de mis cuentas', 'mis cuentas'],
            keywords: ['liquidez', 'disponible'],
            penalties: ['puedo gastar', 'me alcanza', 'libre seguro', 'bolsillo', 'ahorrado', 'tarjeta', 'debo'],
            minThreshold: 40,
            execute: (ctx) => {
                const assets = (ctx.data.customAccounts || [])
                    .filter((a) => a.category === 'asset' && !String(a.id).startsWith('CxC_'))
                    .map((a) => ({ id: a.id, name: cleanLabel(a.name), bal: r2(ctx.balances[a.id] || 0) }))
                    .sort((a, b) => b.bal - a.bal);
                if (assets.length === 0) return { title: 'Sin cuentas', answer: 'No tienes cuentas de activo registradas.' };

                const ambAccs = ctx.entities?.ambiguities?.cuentaOCard;
                if (Array.isArray(ambAccs) && ambAccs.length > 1) {
                    const opts = ambAccs.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                    return {
                        title: '¿Cuál cuenta quieres consultar?',
                        answer: `Encontré varias cuentas que coinciden: ${opts}. Elige cuál prefieres revisar.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: ambAccs }
                    };
                }

                const entAcc = ctx.entities?.cuentaOCard;
                if (entAcc && entAcc.category === 'asset') {
                    const hit = assets.find((a) => String(a.id) === String(entAcc.id));
                    if (hit) {
                        return {
                            title: `Saldo de ${hit.name}`,
                            answer: `<span style="color:var(--accent);">${SVG.info}</span> Hoy tienes <strong style="color:${hit.bal >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(hit.bal)}</strong> en <b>${hit.name}</b>.`
                        };
                    }
                }
                const list = assets.map((a) => `• <b>${a.name}</b>: <strong style="color:${a.bal >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(a.bal)}</strong>`).join('<br>');
                const overdraft = assets.find((a) => a.bal < 0);
                const tipMsg = overdraft
                    ? `Ojo: tu cuenta ${overdraft.name} tiene saldo negativo (${fmt(overdraft.bal)}), lo que resta plata disponible al total de tu liquidez.`
                    : 'Esta es tu plata líquida: dinero disponible para usar o transferir de inmediato.';
                return { title: 'Dónde está tu plata hoy', answer: `<span style="color:var(--accent);">${SVG.info}</span> Así está repartido tu dinero entre tus cuentas:<br><br>${list}${renderTip(tipMsg)}` };
            }
        },
        // H-29: Bolsillos y ahorros protegidos (penalizado ante tasa/porcentaje para no colisionar con H-42)
        {
            id: 'H-29',
            label: 'Ahorros en Bolsillos',
            family: 'ahorro_cdt',
            phrases: ['cuanto tengo ahorrado', 'mis bolsillos', 'en bolsillos', 'mis metas de ahorro', 'dinero guardado'],
            keywords: ['bolsillo', 'bolsillos', 'ahorrado', 'metas', 'alcancia', 'guardado'],
            penalties: ['tasa de ahorro', 'porcentaje de ahorro', 'cuanto ahorro al mes', 'como creo', 'crear bolsillo', 'crear un bolsillo'],
            minThreshold: 40,
            execute: (ctx) => {
                const pockets = ctx.data.pockets || [];
                const cdtInfo = typeof getCDTPortfolioInsights === 'function' ? getCDTPortfolioInsights() : { capitalTotal: 0, rendimientoCausadoTotal: 0 };
                let totalPockets = 0, pocketList = '';
                pockets.forEach((p) => {
                    const s = r2((p.principal || 0) + (p.yields || 0));
                    if (s > 0) {
                        totalPockets = r2(totalPockets + s);
                        const goal = r2(p.goal || p.goalAmount || 0);
                        const goalText = goal > 0 ? ` de ${fmt(goal)} (${Math.min(100, Math.round((s / goal) * 100))}%)` : '';
                        pocketList += `• <b>${cleanLabel(p.name)}</b>: ${fmt(s)}${goalText}<br>`;
                    }
                });
                const totalInv = r2((cdtInfo.capitalTotal || 0) + (cdtInfo.rendimientoCausadoTotal || 0));
                const grandTotal = r2(totalPockets + totalInv);
                if (grandTotal === 0) {
                    return { title: 'Ahorros en $ 0', answer: `Tus bolsillos e inversiones están en <b>$ 0,00</b> en este momento.${renderTip('Separar aunque sea un monto pequeño apenas recibes ingresos evita que se diluya en gastos diarios.')}` };
                }
                let answerHtml = `<span style="color:var(--positive);">${SVG.ok}</span> ${ctx.nameTag}llevas <strong style="color:var(--positive);">${fmt(grandTotal)}</strong> guardados en total`;
                if (totalPockets > 0) answerHtml += `:<br><br><b>En tus bolsillos (${fmt(totalPockets)}):</b><br>${pocketList}`;
                else answerHtml += `.`;
                if (totalInv > 0) answerHtml += `<br><b>En inversiones / CDTs:</b> ${fmt(totalInv)} adicionales generando rendimientos.`;
                answerHtml += renderTip('El dinero en bolsillos está protegido: Lumen no lo cuenta como plata de bolsillo para gastos diarios.');
                return { title: 'Tus Ahorros Protegidos', answer: answerHtml };
            }
        },
        // H-30: Crédito puente (prestar tarjeta, cupo Addi o crédito a un tercero)
        {
            id: 'H-30',
            label: 'Prestar tarjeta, cupo o crédito',
            family: 'cxc',
            phrases: [
                /\b(prestar|prestarle|preste|prestando|prestamo\s+de)\s+(?:(?:mi|una|la|el|un|su|plata\s+a)\s+)?(?:(?:alguien|persona)\s+(?:con\s+(?:mi\s+)?)?)?(?:cupo\s+de\s+)?(tarjeta|tc|cupo|addi|sistecredito|credito)\b/,
                'cupo prestado',
                'tarjeta prestada',
                'addi prestado',
                'prestarle plata a alguien'
            ],
            phraseWeight: 60,
            penalties: ['cuanto debo en mi prestamo', 'cuanto debo en addi'],
            minThreshold: 44,
            execute: (ctx) => {
                const summary = typeof getAllActiveReceivablesSummary === 'function'
                    ? getAllActiveReceivablesSummary(ctx.snap, ctx.now)
                    : null;
                const activeBridges = summary ? summary.items.filter((it) => it.bridgeInfo?.hasActiveBridge) : [];
                const activeBlock = activeBridges.length > 0
                    ? `<br><br><b>Cupos o tarjetas prestadas vigentes (${activeBridges.length}):</b><br>` + activeBridges.map((it) => {
                        const b = it.bridgeInfo;
                        const modeLbl = b.defaultRepaymentMode === 'direct_to_lender' ? 'Paga directo' : 'Te transfiere';
                        const waiveLbl = b.anyWaiveInterest ? ' • Solo capital' : '';
                        const riskTag = b.isUrgentCreditRisk ? ` • <b style="color:var(--negative);">Verifica pago pronto</b>` : '';
                        return `• <b>${esc(it.name)}</b> (${esc(b.primaryLiabilityName)}): ${fmt(it.balance)} <small style="color:var(--text-muted);">(${esc(b.installmentsProgressLabel)} • Próx.: ${fmt(b.suggestedCollectAmount)} • ${modeLbl}${waiveLbl}${riskTag})</small>`;
                    }).join('<br>')
                    : '';

                return {
                    title: 'Prestar Tarjeta, Cupo Rotativo o Crédito',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Puedes registrarlo por dos vías conectadas (Patrimonio Neto $0 y $0 gasto personal):<br><br>• <b>Desde A Favor (Por Cobrar):</b> abre <b>+ Registrar Deuda a Favor</b> y en <i>¿De dónde salió el dinero?</i> elige tu <b>Cupo Rotativo / BNPL</b>, <b>Tarjeta de Crédito</b> o <b>Préstamo</b>. Ahí defines cuotas, fianza, si paga directo o te transfiere y (en TC con intereses) si cobras <b>solo el capital</b>.<br>• <b>Desde el botón +:</b> registra el gasto con tu Tarjeta o Cupo, activa <b>Compartido</b> y toca <b>100%</b>.${activeBlock}${renderTip('Ojo con la DIAN: prestar una Tarjeta de Crédito suma a tu tope de Consumos TC (1.400 UVT) aunque te paguen directo; y si te pasan la plata a tu cuenta bancaria, suma a tu tope de Consignaciones.')}`
                };
            }
        },
        // H-31: Radar BNPL (Addi / Sistecrédito)
        {
            id: 'H-31',
            label: 'Radar de Cupos Rotativos y BNPL',
            family: 'deudas',
            phrases: ['cuanto debo en addi', 'cuanto debo en sistecredito', 'como voy con addi', 'como voy con sistecredito', 'saldo en addi', 'saldo en sistecredito'],
            keywords: ['addi', 'sistecredito', 'bnpl', 'microcredito'],
            customScore: (ctx) => (/\b(addi|sistecredito|bnpl)\b/.test(ctx.q) ? 26 : 0),
            penalties: ['prestar', 'prestarle', 'preste', 'prestando', 'prestado'],
            inheritableEntities: ['cuentaOCard'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const bnplAccs = (ctx.data.customAccounts || []).filter((a) =>
                    (a.category === 'debt' || a.category === 'credit_card') &&
                    /addi|sistecredito|kueski|su\+/i.test(a.name)
                );
                const bnplTxs = (ctx.data.transactions || []).filter((t) =>
                    !t.isDeleted &&
                    !t.isAdjustment &&
                    !t.isTripIsolated &&
                    !t.isCxcWriteOff &&
                    !isCompanionTx(t) &&
                    t.type === 'expense' &&
                    t.status !== 'pending' &&
                    !String(t.account || '').startsWith('CxC_') &&
                    txMonthId(t) === ctx.targetMonthId &&
                    /addi|sistecredito/i.test(`${t.description} ${t.category} ${t.account}`)
                );
                let msg = '';
                if (bnplAccs.length > 0) {
                    msg += bnplAccs.map((a) => `• <b>${cleanLabel(a.name)}</b>: Saldo pendiente de <b>${fmt(Math.abs(r2(ctx.balances[a.id] || 0)))}</b>`).join('<br>') + '<br><br>';
                }
                if (bnplTxs.length > 0) {
                    const sumTx = r2(bnplTxs.reduce((s, t) => s + r2(t.amount), 0));
                    msg += `En este periodo registras <b>${plural(bnplTxs.length, 'movimiento asociado', 'movimientos asociados')}</b> por <b>${fmt(sumTx)}</b>.`;
                }
                if (!msg) return { title: 'Sin registros en Cupos / BNPL', answer: 'No encontré cuentas ni compras activas en cupos rotativos o BNPL en este periodo.' };
                return {
                    title: 'Radar de compras a cuotas sin tarjeta',
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> ${msg}${renderTip('Aunque estas plataformas dividen compras pequeñas, juntar varias al tiempo puede apretar tu flujo quincenal.')}`
                };
            }
        },
        // H-32: Calendario de cortes y fechas de pago de TC
        {
            id: 'H-32',
            label: 'Calendario de cortes y pagos de TC',
            family: 'tarjetas',
            phrases: ['cuando corta', 'cuando cortan', 'proximo corte', 'fecha de pago', 'fechas de corte', 'cuando pago tarjeta', 'vencimiento de tarjetas', 'cuando vencen mis tarjetas'],
            keywords: ['corte', 'cortes', 'vencimiento'],
            penalties: ['conviene', 'mejor tarjeta', 'con que tarjeta', 'cdt', 'cdat'],
            minThreshold: 42,
            execute: (ctx) => {
                const cards = (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card');
                if (cards.length === 0) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };
                const cleanNow = new Date(ctx.now.getFullYear(), ctx.now.getMonth(), ctx.now.getDate());
                const y = cleanNow.getFullYear();
                const m = cleanNow.getMonth();
                const daysInCurr = new Date(y, m + 1, 0).getDate();
                const list = cards.map((c) => {
                    const cut = Math.max(1, Math.min(31, Number(c.cutoffDay) || 1));
                    const pay = Math.max(1, Math.min(31, Number(c.paymentDay || c.payDay) || 15));
                    const cutThisM = Math.min(cut, daysInCurr);
                    const nextCut = cleanNow.getDate() <= cutThisM
                        ? new Date(y, m, cutThisM)
                        : new Date(y, m + 1, Math.min(cut, new Date(y, m + 2, 0).getDate()));
                    const daysToCut = Math.max(0, Math.round((nextCut - cleanNow) / 86400000));
                    const whenTxt = daysToCut === 0 ? 'hoy' : `en ${plural(daysToCut, 'día', 'días')}`;
                    return `• <b>${cleanLabel(c.name)}</b>: Corta el día <b>${cut}</b> (${whenTxt}) y tu fecha límite de pago es el <b>${pay}</b>.`;
                }).join('<br>');
                return {
                    title: 'Calendario de Cortes y Pagos',
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> Estas son las fechas clave de tus tarjetas:<br><br>${list}<br><br><b>¿Qué significa cada fecha?</b> El <b>corte</b> es el día que el banco cierra la cuenta del mes; la <b>fecha de pago</b> es tu plazo máximo para pagar sin mora.${renderTip('Si compras justo al día siguiente del corte, ganas hasta 45 días para pagar sin intereses (a 1 cuota).')}`
                };
            }
        },
        // H-33: Obligaciones y cuotas que terminan este mes
        {
            id: 'H-33',
            label: 'Qué termino de pagar este mes',
            family: 'deudas',
            phrases: ['termino de pagar', 'termino pagar', 'ultima cuota', 'ultimas cuotas', 'liquido este mes', 'libero este mes', 'obligaciones termino de pagar'],
            minThreshold: 44,
            execute: (ctx) => {
                const cards = (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card');
                const debts = (ctx.data.customAccounts || []).filter((a) => a.category === 'debt');
                const fullFinishing = [], lastQuotas = [], debtsFinishing = [];

                cards.forEach((c) => {
                    const bal = r2(ctx.balances[c.id] || 0);
                    if (bal <= 0) return;
                    const pend = typeof getPendingCardPurchases === 'function' ? getPendingCardPurchases(c.id) : [];
                    const est = typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(c, bal, ctx.now) : { deferredQuota: 0, initialQuotaApplied: 0 };
                    if (bal <= r2(est.deferredQuota + est.initialQuotaApplied) + 1) {
                        fullFinishing.push(`• <b>${cleanLabel(c.name)}</b>: queda completamente en ceros pagando <b>${fmt(bal)}</b>.`);
                    } else {
                        const last = pend.filter((p) => p.remainingInstallments === 1);
                        if (last.length > 0) {
                            const sumL = r2(last.reduce((s, p) => s + p.nextQuota, 0));
                            lastQuotas.push(`• <b>${cleanLabel(c.name)}</b>: terminas ${plural(last.length, 'compra', 'compras')} por <b>${fmt(sumL)}</b>.`);
                        }
                    }
                });

                debts.forEach((d) => {
                    const bal = r2(ctx.balances[d.id] || 0);
                    if (bal <= 0) return;
                    if (d.debtType !== 'revolving' && Math.max(0, (d.debtTotalQuotes || 1) - (d.debtPaidQuotes || 0)) === 1) {
                        debtsFinishing.push(`• <b>${cleanLabel(d.name)}</b>: última cuota por <b>${fmt(bal)}</b>.`);
                    }
                    if (typeof getPendingRevolvingPurchases === 'function') {
                        const lastRev = getPendingRevolvingPurchases(d.id).filter((p) => p.remainingInstallments === 1);
                        if (lastRev.length > 0) {
                            const sumR = r2(lastRev.reduce((s, p) => s + p.nextQuota, 0));
                            lastQuotas.push(`• <b>${cleanLabel(d.name)}</b>: terminas ${plural(lastRev.length, 'compra', 'compras')} por <b>${fmt(sumR)}</b>.`);
                        }
                    }
                });

                if (fullFinishing.length === 0 && lastQuotas.length === 0 && debtsFinishing.length === 0) {
                    return { title: 'Ninguna obligación cierra en $ 0 este mes', answer: `<span style="color:var(--accent);">${SVG.card}</span> ${ctx.nameTag}revisé tus cuotas activas y ninguna termina por completo este mes con el pago normal.` };
                }

                const parts = [];
                if (fullFinishing.length > 0) parts.push(`<b>Tarjetas que dejas en $ 0:</b><br>${fullFinishing.join('<br>')}`);
                if (lastQuotas.length > 0) parts.push(`<b>Compras en su última cuota:</b><br>${lastQuotas.join('<br>')}`);
                if (debtsFinishing.length > 0) parts.push(`<b>Créditos en su última cuota:</b><br>${debtsFinishing.join('<br>')}`);

                return {
                    title: 'Lo que terminas de pagar este mes',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Buenas noticias! Al pagar estas cuotas este mes, liberas ese dinero para los meses siguientes:<br><br>${parts.join('<br><br>')}`
                };
            }
        },
        // H-34: Asesor de mejor tarjeta hoy
        {
            id: 'H-34',
            label: '¿Con qué tarjeta me conviene pagar hoy?',
            family: 'tarjetas',
            phrases: ['con que tarjeta', 'tarjeta me conviene', 'mejor tarjeta', 'cual tarjeta uso', 'que tarjeta uso', 'cual uso para comprar', 'comprar con mi tarjeta'],
            customScore: (ctx) => (/\b(tarjeta|tarjetas)\b/.test(ctx.q) && /\b(conviene|mejor|cual\s+uso|usar|pagar\s+hoy|comprar)\b/.test(ctx.q) ? 35 : 0),
            entityBoosts: { monto: 12 },
            penalties: ['cuotas', 'diferir', 'difiero', 'cuanto debo', 'prestar', 'prestarle'],
            inheritableEntities: ['monto'],
            supportsFollowUp: true,
            minThreshold: 42,
            execute: (ctx) => {
                if (typeof evaluateBestCreditCardForPurchase !== 'function') {
                    return { title: 'Asesor de Tarjetas', answer: 'Abre <b>Menú lateral › Asesores Inteligentes › ¿Con qué tarjeta pago?</b> para comparar tus tarjetas.' };
                }
                const evalRes = evaluateBestCreditCardForPurchase(ctx.extAmt, 1, ctx.now);
                if (!evalRes.bestCard) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };
                const best = evalRes.bestCard;
                if (!best.hasEnoughCredit && ctx.extAmt > 0) {
                    return { title: 'Cupo insuficiente', answer: `<span style="color:var(--negative);">${SVG.warn}</span> Ninguna tarjeta cubre <b>${fmt(ctx.extAmt)}</b>. La de mayor cupo libre es <b>${cleanLabel(best.name)}</b> (${fmt(best.available)}).` };
                }
                const detailBullets = (best.reasons || [])
                    .map((r) => `• ${esc(String(r || '').replace(/\(corte en (\d+)d\)/i, (_, n) => `(tu próximo corte es en ${plural(Number(n), 'día', 'días')})`))}`)
                    .join('<br>');
                const cupoLine = (typeof best.available === 'number' && best.available > 0)
                    ? `<br>• <b>Cupo libre:</b> Tienes <strong style="color:var(--positive);">${fmt(best.available)}</strong> disponibles.`
                    : '';
                const safeBestName = cleanLabel(best.name);
                const safePayDate = esc(best.payDateStr);
                return {
                    title: `Mejor opción hoy: ${safeBestName}`,
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> ${ctx.nameTag}si vas a pagar con tarjeta hoy${ctx.extAmt > 0 ? ` por <b>${fmt(ctx.extAmt)}</b>` : ''}, tu mejor jugada es <b>${safeBestName}</b> porque es la que más tiempo te da antes de pagarla:<br><br>${detailBullets}${cupoLine}<br><br><b>¿Por qué te conviene?</b> Como su fecha de corte está más lejos, la compra entra hasta el extracto del próximo ciclo (${safePayDate}).${renderTip(`Si la pasas a 1 sola cuota y pagas antes del ${safePayDate}, usas el dinero del banco sin pagar intereses.`)}`
                };
            }
        },
        // H-35: Plan estratégico de salida de deudas
        {
            id: 'H-35',
            label: 'Plan de salida de deudas',
            family: 'deudas',
            phrases: ['plan de salida', 'salir de deuda', 'salir de deudas', 'pagar mis deudas', 'estrategia para deudas', 'estrategia de deudas', 'plan avalancha', 'plan bola de nieve'],
            keywords: ['estrategia', 'avalancha', 'bola de nieve'],
            penalties: ['que es avalancha', 'que es el metodo avalancha', 'que es bola de nieve', 'que es el metodo bola', 'explica avalancha', 'explica bola de nieve'],
            minThreshold: 42,
            execute: (ctx) => {
                const debts = (ctx.data.customAccounts || []).filter((a) => (a.category === 'debt' || a.category === 'credit_card') && r2(ctx.balances[a.id] || 0) > 0);
                if (debts.length === 0) return { title: '¡Libre de deudas!', answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes saldos pendientes en tarjetas ni créditos. ¡Disfruta esa tranquilidad!` };
                const totalDebt = r2(debts.reduce((s, d) => s + Math.abs(r2(ctx.balances[d.id] || 0)), 0));
                const avalanche = [...debts].sort((a, b) => getDebtMonthlyRateDecShared(b) - getDebtMonthlyRateDecShared(a) || Math.abs(r2(ctx.balances[b.id] || 0)) - Math.abs(r2(ctx.balances[a.id] || 0)))[0];
                const snowball = [...debts].sort((a, b) => Math.abs(r2(ctx.balances[a.id] || 0)) - Math.abs(r2(ctx.balances[b.id] || 0)))[0];
                return {
                    title: 'Tu Plan Estratégico de Deudas',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Tienes <b>${fmt(totalDebt)}</b> en deuda total. Te propongo dos caminos probados (pagando el mínimo en todas y concentrando cualquier extra en una sola):<br><br>• <b>Camino 1 — Avalancha (Ahorras más plata):</b> Ataca primero <b>${cleanLabel(avalanche.name)}</b> porque es la que más intereses te cobra.<br>• <b>Camino 2 — Bola de Nieve (Ves resultados rápido):</b> Liquida primero <b>${cleanLabel(snowball.name)}</b> porque tiene el saldo más pequeño (${fmt(Math.abs(r2(ctx.balances[snowball.id] || 0)))}).${renderTip('Abre Plan Salida de Deudas en el menú lateral para simular cuánto abonar y ver tu fecha exacta de libertad.')}`
                };
            }
        },
        // H-64: Evaluador conversacional de Refinanciación, Rediferido y Compra de Cartera
        {
            id: 'H-64',
            label: 'Evaluar refinanciación o compra de cartera',
            family: 'deudas',
            phrases: [
                'refinanciar', 'rediferir', 'rediferido', 'renegociar deuda', 'reestructurar deuda',
                'compra de cartera', 'comprar cartera', 'unificar compras', 'unificar deudas',
                'me conviene refinanciar', 'me conviene rediferir', 'me conviene compra de cartera'
            ],
            keywords: ['refinanciar', 'rediferir', 'rediferido', 'cartera', 'renegociar', 'reestructurar'],
            minThreshold: 38,
            execute: (ctx) => {
                const debts = typeof getRefinanceEligibleDebts === 'function' ? getRefinanceEligibleDebts() : [];
                if (debts.length === 0) {
                    return {
                        title: 'Sin deudas activas para refinanciar',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> ${ctx.nameTag}no tienes tarjetas ni préstamos con saldo pendiente en este momento.`,
                        actions: []
                    };
                }

                const qNorm = String(ctx.q || '');
                const isBuyout = /compra\s+de\s+cartera|comprar\s+cartera|otro\s+banco|otra\s+tarjeta|trasladar\s+deuda/i.test(qNorm);
                const destIsCard = isBuyout && /\btarjeta\b/i.test(qNorm);

                // Extraer plazo (meses/cuotas) y tasa (% E.A. o % M.V.) explícitos de la pregunta del usuario
                const mMatch = qNorm.match(/\b(\d{1,3})\s*(?:mes(?:es)?|cuota(?:s)?)\b/i);
                const parsedMonths = mMatch ? Math.max(1, Math.min(240, parseInt(mMatch[1], 10))) : null;
                const rMatch = qNorm.match(/(?:al|a\s+una\s+tasa(?:\s+de)?|tasa(?:\s+de)?|interes(?:\s+de)?)\s*(\d+(?:[.,]\d+)?)\s*%?|\b(\d+(?:[.,]\d+)?)\s*%/i);
                const rawRateStr = rMatch ? (rMatch[1] || rMatch[2] || '') : '';
                const parsedRate = rawRateStr ? parseFloat(rawRateStr.replace(',', '.')) : null;
                const parsedRateType = /\bm\.?v\.?|mensual/i.test(qNorm) ? 'monthly' : 'annual';

                // Detectar si mencionó una tarjeta o crédito específico por nombre
                const matchedDebt = debts.find(d => {
                    const cleanN = normalizeText(d.name || '');
                    return cleanN.length >= 2 && qNorm.includes(cleanN);
                }) || debts[0];

                if (parsedMonths && parsedRate !== null && Number.isFinite(parsedRate) && typeof simulateDebtRestructure === 'function') {
                    const sim = isBuyout
                        ? simulatePortfolioBuyout({
                            selectedIds: debts.map(d => d.id),
                            newRate: parsedRate,
                            newRateType: parsedRateType,
                            newMonths: parsedMonths,
                            destinationType: destIsCard ? 'credit_card' : 'loan'
                        })
                        : simulateDebtRestructure({
                            mode: 'refinance',
                            selectedIds: [matchedDebt.id],
                            destinationType: 'same',
                            newRate: parsedRate,
                            newRateType: parsedRateType,
                            newMonths: parsedMonths
                        });

                    if (sim && sim.valid) {
                        const targetLbl = isBuyout ? `tus ${sim.selectedCount} deuda(s) (${fmt(sim.totalBalance)})` : `<b>${esc(matchedDebt.name)}</b> (${fmt(sim.totalBalance)})`;
                        const rateLbl = `${String(parsedRate).replace('.', ',')}% ${parsedRateType === 'annual' ? 'E.A.' : 'M.V.'}`;
                        const verdictTxt = sim.verdict === 'ideal'
                            ? 'Conviene en flujo y en costo total.'
                            : (sim.verdict === 'cheaper_higher_quota'
                                ? 'Ahorras en costo total, pero tu cuota mensual sube.'
                                : (sim.verdict === 'cashflow_only'
                                    ? 'Alivia tu caja mensual, pero cuesta más en intereses totales.'
                                    : 'Sube tanto tu cuota mensual como el costo total.'));
                        const cashDiffLine = sim.monthlyCashflowSavings >= 0
                            ? `Liberarías <b>${fmt(sim.monthlyCashflowSavings)}/mes</b> en flujo de caja.`
                            : `Tu cuota subiría <b>${fmt(Math.abs(sim.monthlyCashflowSavings))}/mes</b>.`;
                        const costDiffLine = sim.totalCostSavings >= 0
                            ? `Ahorro total estimado: <b>${fmt(sim.totalCostSavings)}</b>.`
                            : `Sobrecosto total estimado: <b>${fmt(Math.abs(sim.totalCostSavings))}</b>.`;

                        const openAction = isBuyout
                            ? { cmd: 'openPortfolioBuyoutFlow', args: [parsedMonths, String(parsedRate).replace('.', ','), destIsCard ? 'credit_card' : 'loan'], label: 'Abrir con estos datos', icon: 'repeat', variant: 'primary' }
                            : { cmd: 'openDebtRefinanceFlow', args: [String(matchedDebt.id), parsedMonths, String(parsedRate).replace('.', ',')], label: 'Abrir con estos datos', icon: 'sliders', variant: 'primary' };

                        return {
                            title: isBuyout ? 'Evaluación Compra de Cartera' : `Evaluación Refinanciación · ${esc(matchedDebt.name)}`,
                            answer: `<span style="color:var(--accent);">${SVG.info}</span> Evaluando ${targetLbl} a <b>${parsedMonths} cuotas</b> al <b>${rateLbl}</b>:<br><br>• <b>Veredicto:</b> ${verdictTxt}<br>• <b>Cuota solo capital:</b> ${fmt(sim.purePrincipalQuota)}/mes (sin intereses).<br>• <b>Cuota real estimada:</b> <b>${fmt(sim.newMonthlyQuota)}/mes</b> frente a ${fmt(sim.currentMonthlyQuota)}/mes actuales. ${cashDiffLine}<br>• <b>Costo total:</b> ${costDiffLine}<br><br><small style="color:var(--text-muted);">Proyección referencial con los saldos registrados manualmente en Lumen. Abre el asesor para ajustar amortización, seguros o aplicar el acuerdo sin cuentas puente.</small>`,
                            actions: [
                                openAction,
                                isBuyout
                                    ? { cmd: 'openDebtRefinanceFlow', args: [], label: 'Refinanciar 1 deuda', icon: 'sliders', variant: 'secondary' }
                                    : { cmd: 'openPortfolioBuyoutFlow', args: [], label: 'Compra de cartera', icon: 'repeat', variant: 'secondary' }
                            ]
                        };
                    }
                }

                // Sin tasa o plazo completos en el mensaje: resumen real y acceso directo al asesor adecuado
                const topDebt = matchedDebt;
                return {
                    title: isBuyout ? 'Asesor de Compra de Cartera' : 'Asesor de Refinanciación y Rediferido',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> ${ctx.nameTag}tienes <b>${debts.length} obligación(es)</b> con saldo activo (la de mayor tasa es <b>${esc(topDebt.name)}</b> con <b>${fmt(topDebt.balance)}</b> al <b>${String(topDebt.eaRate).replace('.', ',')}% E.A.</b>).<br><br>• Si vas a renegociar plazo o rediferir compras dentro de <b>una sola obligación</b>, usa <b>Refinanciación y Rediferido</b>.<br>• Si <b>otro banco u otra tarjeta</b> recoge una o varias deudas, usa <b>Compra de Cartera</b> (soporta destino Préstamo o Tarjeta de Crédito).<br><br>También puedes escribirme directo: <i>"Refinanciar ${esc(topDebt.name)} a 18 meses al 24%"</i> y lo calculo aquí mismo.`,
                    actions: isBuyout
                        ? [
                            { cmd: 'openPortfolioBuyoutFlow', args: [], label: 'Abrir Compra de Cartera', icon: 'repeat', variant: 'primary' },
                            { cmd: 'openDebtRefinanceFlow', args: [String(topDebt.id)], label: 'Refinanciar deuda', icon: 'sliders', variant: 'secondary' }
                        ]
                        : [
                            { cmd: 'openDebtRefinanceFlow', args: [String(topDebt.id)], label: 'Refinanciar deuda', icon: 'sliders', variant: 'primary' },
                            { cmd: 'openPortfolioBuyoutFlow', args: [], label: 'Compra de cartera', icon: 'repeat', variant: 'secondary' }
                        ]
                };
            }
        },
        // H-65: Perfil Crediticio Estimado (150–950)
        {
            id: 'H-65',
            label: 'Perfil crediticio estimado (150–950)',
            family: 'deudas',
            phrases: [
                'puntaje crediticio', 'perfil crediticio', 'mi puntaje', 'mi score', 'score crediticio',
                'como subo mi puntaje', 'subir mi puntaje', 'mejorar mi puntaje', 'bajar el puntaje',
                'que me baja el puntaje', 'datacredito', 'central de riesgo', 'centrales de riesgo'
            ],
            keywords: ['puntaje', 'score', 'crediticio', 'datacredito'],
            penalties: ['salud financiera', 'puntaje de salud'],
            minThreshold: 38,
            execute: (ctx) => {
                if (typeof evaluateEstimatedCreditScore !== 'function') {
                    return {
                        title: 'Perfil Crediticio Estimado',
                        answer: `<span style="color:var(--accent);">${SVG.info}</span> Abre el módulo de <b>Perfil Crediticio Estimado</b> en Asesores Inteligentes para revisar tu diagnóstico y simulador.`,
                        actions: [{ cmd: 'openCreditScoreFlow', args: ['score'], label: 'Ver perfil (150–950)', icon: 'shield', variant: 'primary' }]
                    };
                }
                const ev = evaluateEstimatedCreditScore(typeof currentDate !== 'undefined' ? currentDate : new Date());
                if (!ev.hasData) {
                    return {
                        title: 'Perfil Crediticio Estimado',
                        answer: `<span style="color:var(--accent);">${SVG.info}</span> Aún no tienes tarjetas de crédito, cupos rotativos ni préstamos registrados en Lumen para calcular tu estimación local (escala 150–950).`,
                        actions: [{ cmd: 'openCreditScoreFlow', args: ['score'], label: 'Abrir módulo', icon: 'shield', variant: 'primary' }]
                    };
                }

                const scoreTxt = ev.showRangePrimary
                    ? `<b>${ev.minScore} – ${ev.maxScore}</b> (central ${ev.centerScore} / 950)`
                    : `<b>${ev.centerScore} / 950</b> (rango ${ev.minScore}–${ev.maxScore})`;
                const weakest = [...ev.factors].sort((a, b) => a.score100 - b.score100)[0];
                const topAction = Array.isArray(ev.plan) && ev.plan.length > 0 ? ev.plan[0] : null;

                return {
                    title: `Perfil Crediticio Estimado · ${esc(ev.band.label)}`,
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> ${ctx.nameTag}tu estimación local está en ${scoreTxt} · Categoría <b>${esc(ev.band.label)}</b> (precisión <b>${esc(ev.precisionLevel)} · ${ev.completenessPct}%</b>).<br><br>• <b>Factor con mayor oportunidad:</b> ${esc(weakest.title)} (${weakest.score100}/100) — ${esc(weakest.summary)}<br>${topAction ? `• <b>Siguiente paso sugerido:</b> ${esc(topAction.title)}.<br>` : ''}<br><small style="color:var(--text-muted);">Estimación matemática local basada exclusivamente en los datos ingresados manual y voluntariamente en Lumen; no consulta centrales de riesgo ni reemplaza reportes oficiales.</small>`,
                    actions: [
                        { cmd: 'openCreditScoreFlow', args: ['score'], label: 'Ver perfil (150–950)', icon: 'shield', variant: 'primary' },
                        { cmd: 'openCreditScoreFlow', args: ['simulator'], label: 'Simular cómo subir', icon: 'trending-up', variant: 'secondary' }
                    ]
                };
            }
        },
        // H-36: Cuentas por cobrar (CxC_) y condonación
        {
            id: 'H-36',
            label: 'Cuentas por cobrar (A Favor)',
            family: 'cxc',
            phrases: ['quien me debe', 'quienes me deben', 'cuanto me debe', 'cuanto me deben', 'por cobrar', 'deudas a favor', 'dinero a favor', 'plata a favor', 'deuda incobrable'],
            keywords: ['cobrar', 'incobrable', 'condonar', 'deudor', 'deudores'],
            entityBoosts: { personaCxC: 35 },
            penalties: ['cuanto debo', 'mis deudas'],
            inheritableEntities: ['personaCxC'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const isWriteOffQuery = ctx.q.includes('incobrable') || ctx.q.includes('condonar');
                const ambPersons = ctx.entities?.ambiguities?.personaCxC;
                if (Array.isArray(ambPersons) && ambPersons.length > 1) {
                    const opts = ambPersons.map((p) => `<b>${esc(p.name)}</b>`).join(', ');
                    return {
                        title: '¿Por cuál persona consultas?',
                        answer: `Encontré varias personas con nombres similares en tus cuentas por cobrar: ${opts}. Dime cuál quieres revisar.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'personaCxC', options: ambPersons }
                    };
                }

                const summary = typeof getAllActiveReceivablesSummary === 'function'
                    ? getAllActiveReceivablesSummary(ctx.snap, ctx.now)
                    : null;

                if (isWriteOffQuery && (!summary || summary.activeCount === 0)) {
                    return {
                        title: 'Cómo condonar una deuda incobrable',
                        answer: `<span style="color:var(--accent);">${SVG.info}</span> Actualmente no tienes saldos pendientes en <b>A Favor (Por Cobrar)</b>.<br><br>Cuando una deuda no se vaya a recuperar, entra a <b>Menú lateral › Deudas y Cobros › A Favor (Por Cobrar)</b> y toca <b>Condonar</b>: el saldo quedará en $ 0,00 sin fingir entradas en tus bancos ni alterar tus topes DIAN.`
                    };
                }

                const activeItems = summary
                    ? summary.items
                    : (ctx.data.customAccounts || [])
                        .filter((a) => String(a.id).startsWith('CxC_') && r2(ctx.balances[a.id] || 0) > 0)
                        .map((a) => ({
                            id: a.id,
                            name: cleanRawLabel(a.name).replace(/^Me debe:\s*/i, ''),
                            balance: r2(ctx.balances[a.id] || 0),
                            originSubtitle: 'Por cobrar',
                            dueInfo: { hasDueDate: false, label: '', tone: 'muted' }
                        }));

                if (activeItems.length === 0) {
                    return { title: 'A paz y salvo', answer: `<span style="color:var(--positive);">${SVG.ok}</span> Nadie te debe plata pendiente en este momento dentro de Lumen.` };
                }

                const entPerson = ctx.entities?.personaCxC;
                const matchedDebtor = entPerson
                    ? activeItems.find((it) => String(it.id) === String(entPerson.id) || normalizeText(it.name) === normalizeText(entPerson.name))
                    : null;

                if (matchedDebtor && !ctx.q.includes('quien me debe') && !ctx.q.includes('quienes me deben')) {
                    const dueExtra = matchedDebtor.dueInfo?.hasDueDate ? `<br>• <b>Estado de fecha:</b> ${esc(matchedDebtor.dueInfo.label)}` : '';
                    let bridgeExtra = '';
                    if (matchedDebtor.bridgeInfo?.hasActiveBridge) {
                        const b = matchedDebtor.bridgeInfo;
                        const intNote = b.anyWaiveInterest && b.nextBankInterestTotal > 0
                            ? ` (solo capital; tú asumes ~${fmt(b.nextBankInterestTotal)} de interés en TC)`
                            : (b.nextDebtorInterestTotal > 0 ? ` (incluye ${fmt(b.nextDebtorInterestTotal)} de interés est.)` : '');
                        bridgeExtra = `<br>• <b>Próximo pago en ${esc(b.primaryLiabilityName)}:</b> ${fmt(b.suggestedCollectAmount)}${intNote}`;
                        if (b.isUrgentCreditRisk) bridgeExtra += `<br>• <b style="color:var(--negative);">Escudo DataCrédito:</b> vence muy pronto a tu nombre; confirma que realice el pago.`;
                    }
                    return {
                        title: `Saldo por cobrar: ${esc(matchedDebtor.name)}`,
                        answer: `<span style="color:var(--positive);">${SVG.info}</span> <b>${esc(matchedDebtor.name)}</b> tiene un saldo pendiente contigo de <strong style="color:var(--positive);">${fmt(matchedDebtor.balance)}</strong>:<br><br>• <b>Origen:</b> ${esc(matchedDebtor.originSubtitle)}${bridgeExtra}${dueExtra}${renderTip('Al tocar Cobrar puedes elegir si pagó directo a la entidad o si te transfirió a tu cuenta.')}`
                    };
                }

                const totalRecv = summary ? summary.totalReceivable : r2(activeItems.reduce((s, it) => s + it.balance, 0));
                const listHtml = activeItems.map((it) => {
                    let dueTag = '';
                    if (it.dueInfo?.hasDueDate) {
                        const dueColor = it.dueInfo.tone === 'danger' ? 'var(--negative)' : (it.dueInfo.tone === 'warn' ? '#d97706' : 'var(--text-muted)');
                        dueTag = ` • <span style="color:${dueColor}; font-weight:700;">${esc(it.dueInfo.label)}</span>`;
                    }
                    return `• <b>${esc(it.name)}</b>: ${fmt(it.balance)} <small style="color:var(--text-muted);">(${esc(it.originSubtitle)}${dueTag})</small>`;
                }).join('<br>');

                const pureLoans = summary ? Math.max(0, r2((summary.totalPendingLoans || 0) - (summary.totalPendingBridge || 0))) : 0;
                const bridgeTotal = summary ? r2(summary.totalPendingBridge || 0) : 0;
                const salesTotal = summary ? r2(summary.totalPendingSales || 0) : 0;
                const compParts = [];
                if (salesTotal > 0.01) compParts.push(`• <b>Ventas al cobro:</b> ${fmt(salesTotal)} (suman a tus ingresos al cobrar)`);
                if (bridgeTotal > 0.01) compParts.push(`• <b>Cupos / Tarjetas prestadas:</b> ${fmt(bridgeTotal)} (respaldan pasivos a tu nombre)`);
                if (pureLoans > 0.01) compParts.push(`• <b>Préstamos propios / Compartidos:</b> ${fmt(pureLoans)} (recuperan liquidez)`);
                const compositionHtml = compParts.length > 1 ? `<br>${compParts.join('<br>')}<br>` : '';
                const tipMsg = isWriteOffQuery
                    ? 'Para cerrar una deuda que no recuperarás sin afectar tus bancos, entra a A Favor (Por Cobrar) y toca Condonar.'
                    : 'En A Favor (Por Cobrar) tienes botones de 1 toque para Cobrar, enviar un recordatorio natural o Condonar saldos incobrables.';

                return {
                    title: 'Plata tuya por cobrar',
                    answer: `<span style="color:var(--positive);">${SVG.info}</span> Tienes <strong style="color:var(--positive);">${fmt(totalRecv)}</strong> pendientes por cobrar:<br>${compositionHtml}<br>${listHtml}${renderTip(tipMsg)}`
                };
            }
        },
        // H-37: Radar de gasto hormiga
        {
            id: 'H-37',
            label: 'Radar de gasto hormiga',
            family: 'presupuesto_gasto',
            phrases: ['gasto hormiga', 'gastos hormiga', 'gastos pequenos', 'gastos chiquitos', 'micro gastos', 'microgastos'],
            keywords: ['hormiga'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const antThreshold = 35000;
                let antCount = 0, totalAnt = 0, topItemLine = '', subHikeNote = '';
                if (typeof computeAntExpensesAndSubHikes === 'function') {
                    const antData = computeAntExpensesAndSubHikes(ctx.targetMonthId, antThreshold);
                    antCount = antData.antCount;
                    totalAnt = antData.totalAntSpend;
                    if (antData.topAntItems && antData.topAntItems.length > 0) {
                        const top = antData.topAntItems[0];
                        topItemLine = `<br>• <b>Más frecuente:</b> <b>${esc(top.label)}</b> (${top.count}x • ${fmt(top.total)}).`;
                    }
                }
                if (typeof evaluate90DayFinancialAnomalies === 'function') {
                    const anom90 = evaluate90DayFinancialAnomalies({ refDate: ctx.now, maxAnomalies: 3 });
                    const hikes = (anom90?.anomalies || []).filter((a) => a.kind === 'sub_hike');
                    if (hikes.length > 0) {
                        const firstH = hikes[0];
                        const extraTxt = hikes.length > 1 ? ` y ${plural(hikes.length - 1, 'alza más', 'alzas más')}` : '';
                        subHikeNote = `<br>• <b>Alza silenciosa (90 días):</b> <b>${esc(firstH.name)}</b> subió +${fmt(firstH.impactCop)}${extraTxt}.`;
                    }
                }
                if (antCount === 0) {
                    const cleanMsg = `<span style="color:var(--positive);">${SVG.ok}</span> ¡Excelente control! No tienes gastos variables pequeños (de ${fmt(antThreshold)} o menos) registrados en este periodo.${subHikeNote ? `<br>${subHikeNote}` : ''}`;
                    return { title: 'Cero gasto hormiga', answer: cleanMsg };
                }
                return {
                    title: 'Radar de Gasto Hormiga',
                    answer: `<span style="color:var(--warning);">${SVG.warn}</span> Los gastos hormiga son compras variables pequeñas del día a día (sin contar gastos fijos).<br><br>En este periodo llevas <b>${plural(antCount, 'compra', 'compras')}</b> de ${fmt(antThreshold)} o menos, que juntas suman <strong style="color:var(--negative);">${fmt(totalAnt)}</strong> (${fmt(r2(totalAnt * 12))} proyectados al año).${topItemLine}${subHikeNote}${renderTip(`Si recortas a la mitad esos antojos diarios, liberarías ${fmt(r2(totalAnt / 2))} al mes para tus metas.`)}`
                };
            }
        },
        // H-38: Comparativo mes actual vs mes anterior
        {
            id: 'H-38',
            label: 'Comparativo vs mes anterior',
            family: 'presupuesto_gasto',
            phrases: ['comparado con el mes pasado', 'comparado con el mes anterior', 'vs mes pasado', 'contra el mes pasado', 'comparar con el mes'],
            keywords: ['compare', 'comparado', 'comparativo'],
            customScore: (ctx) => (/\b(mes\s+pasado|mes\s+anterior)\b/.test(ctx.q) && /\b(como\s+voy|compar|gaste\s+mas|gaste\s+menos|frente)\b/.test(ctx.q) ? 55 : 0),
            minThreshold: 42,
            execute: (ctx) => {
                const [currY, currM] = ctx.monthId.split('-').map(Number);
                const prevY = currM === 1 ? currY - 1 : currY;
                const prevM = currM === 1 ? 12 : currM - 1;
                const prevMonthId = `${prevY}-${String(prevM).padStart(2, '0')}`;
                const currProg = getCycleProgressShared(ctx.monthId, ctx.now);
                const prevProg = getCycleProgressShared(prevMonthId, ctx.now);
                const elapsedDays = currProg.elapsedDays;
                let currSpent = 0, prevSpent = 0;

                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending') return;
                    if (t.type === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return;
                    const txM = txMonthId(t);
                    if (txM !== ctx.monthId && txM !== prevMonthId) return;
                    const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, ctx.now) : new Date(t.id);
                    const cleanTxDt = new Date(effDt.getFullYear(), effDt.getMonth(), effDt.getDate());
                    const refStart = txM === ctx.monthId ? currProg.cycleStart : prevProg.cycleStart;
                    const dayOffset = Math.floor((cleanTxDt - refStart) / 86400000) + 1;
                    if (dayOffset < 1 || dayOffset > elapsedDays) return;
                    const amt = r2(t.amount);
                    if (t.type === 'expense') {
                        if (txM === ctx.monthId) currSpent = r2(currSpent + amt);
                        else prevSpent = r2(prevSpent + amt);
                    } else if (isRefundTx(t)) {
                        if (txM === ctx.monthId) currSpent = r2(currSpent - amt);
                        else prevSpent = r2(prevSpent - amt);
                    }
                });
                currSpent = Math.max(0, currSpent);
                prevSpent = Math.max(0, prevSpent);
                if (prevSpent === 0) {
                    return { title: 'Sin historial previo', answer: `No hay gastos registrados en los primeros ${plural(elapsedDays, 'día', 'días')} del ciclo anterior para hacer una comparación justa.` };
                }
                const diff = r2(currSpent - prevSpent);
                const statusText = diff <= 0
                    ? `<span style="color:var(--positive);">${SVG.ok}</span> ¡Vas por buen camino! Has gastado <b>${fmt(Math.abs(diff))} menos</b> que en el mismo tramo del ciclo pasado.`
                    : `<span style="color:var(--warning);">${SVG.warn}</span> En este ciclo llevas <b>${fmt(diff)} más</b> gastados que en el mismo tramo del ciclo pasado.`;
                const rangeLabel = currProg.sDay > 1 ? `primeros ${plural(elapsedDays, 'día', 'días')}` : `del 1 al ${elapsedDays}`;
                return {
                    title: `Comparativo (${rangeLabel})`,
                    answer: `${statusText}<br><br>• <b>Ciclo actual (${rangeLabel}):</b> ${fmt(currSpent)}<br>• <b>Ciclo anterior (${rangeLabel}):</b> ${fmt(prevSpent)}${renderTip('Comparar exactamente la misma cantidad de días transcurridos evita sesgos por diferencias de calendario.')}`
                };
            }
        },
        // H-39: Proporción de gasto 50/30/20
        {
            id: 'H-39',
            label: 'Proporción de gasto 50/30/20',
            family: 'presupuesto_gasto',
            phrases: ['50 30 20', '50/30/20', 'regla 50', 'distribucion de gastos', 'proporcion de gasto', 'fijos vs variables'],
            penalties: ['4x1000', 'cuota de manejo', 'dian'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 44,
            execute: (ctx) => {
                const fixedIds = new Set();
                (ctx.data.categories?.expense || []).forEach((c) => { if (c.isFixed) fixedIds.add(cleanLabel(c.name)); });
                const isFixedCatOrSub = (catName, subName) => (typeof isTxFixedExpense === 'function' ? isTxFixedExpense({ category: catName, subcategory: subName }) : fixedIds.has(cleanLabel(catName || '')));
                let needs = 0, wants = 0, needsRef = 0, wantsRef = 0, unassignedRef = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== ctx.targetMonthId || t.status === 'pending') return;
                    if (t.type === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return;
                    const amt = r2(t.amount);
                    if (t.type === 'expense') {
                        if (isFixedCatOrSub(t.category, t.subcategory)) needs = r2(needs + amt);
                        else wants = r2(wants + amt);
                    } else if (isRefundTx(t)) {
                        if (!t.refundCategory) {
                            unassignedRef = r2(unassignedRef + amt);
                        } else if (isFixedCatOrSub(t.refundCategory, t.refundSubcategory)) {
                            needsRef = r2(needsRef + amt);
                        } else {
                            wantsRef = r2(wantsRef + amt);
                        }
                    }
                });
                needs = Math.max(0, r2(needs - needsRef));
                wants = Math.max(0, r2(wants - wantsRef));
                if (unassignedRef > 0 && (needs + wants) > 0) {
                    const grossPair = r2(needs + wants);
                    const needsShare = r2(unassignedRef * (needs / grossPair));
                    needs = Math.max(0, r2(needs - needsShare));
                    wants = Math.max(0, r2(wants - r2(unassignedRef - needsShare)));
                }
                const total = r2(needs + wants);
                if (total === 0) return { title: 'Sin gastos aún', answer: 'Registra tus gastos del periodo para mostrarte cómo se reparten según la regla 50/30/20.' };
                const pNeeds = Math.round((needs / total) * 100);
                const pWants = 100 - pNeeds;
                return {
                    title: 'Tu Proporción de Gasto (Regla 50/30/20)',
                    answer: `<span style="color:var(--chart);">${SVG.chart}</span> Esta regla sugiere dividir tus ingresos en 50% necesidades básicas, 30% gustos y 20% ahorro/deudas.<br><br>De lo gastado en este periodo (<b>${fmt(total)}</b>):<br>• <b>Gastos fijos / esenciales:</b> ${pNeeds}% (${fmt(needs)})<br>• <b>Gastos variables / gustos:</b> ${pWants}% (${fmt(wants)})${renderTip('Si tus gastos fijos pesan demasiado, queda poco margen para ahorrar con holgura.')}`
                };
            }
        },
        // H-40: Día de la semana más gastador
        {
            id: 'H-40',
            label: 'Día de la semana más gastador',
            family: 'presupuesto_gasto',
            phrases: ['dia de la semana', 'que dia gasto mas', 'fines de semana', 'dia mas gastador'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 44,
            execute: (ctx) => {
                const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const totals = [0, 0, 0, 0, 0, 0, 0];
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== ctx.targetMonthId || t.type !== 'expense' || t.status === 'pending') return;
                    if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
                    const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, ctx.now) : new Date(t.id);
                    totals[effDt.getDay()] = r2(totals[effDt.getDay()] + r2(t.amount));
                });
                const maxVal = Math.max(...totals);
                if (maxVal === 0) return { title: 'Sin datos', answer: 'Aún no hay gastos registrados en este periodo.' };
                const peakIdx = totals.indexOf(maxVal);
                return {
                    title: 'Tu día más gastador de la semana',
                    answer: `<span style="color:var(--accent);">${SVG.flame}</span> Revisando tus hábitos de este periodo, los <b>${dayNames[peakIdx]}</b> son el día en que más dinero sale de tu cuenta: suman <strong style="color:var(--negative);">${fmt(maxVal)}</strong>.${renderTip('Saber cuál es tu día más vulnerable te permite ponerte un tope antes de salir ese día.')}`
                };
            }
        },
        // H-41: Top 3 comercios / destinos del mes
        {
            id: 'H-41',
            label: 'Top 3 comercios del mes',
            family: 'presupuesto_gasto',
            phrases: ['donde compro', 'mas veces', 'comercios donde mas', 'gastos repetitivos'],
            keywords: ['comercios', 'repetitivos'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const byDesc = {};
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== ctx.targetMonthId || t.type !== 'expense' || t.status === 'pending') return;
                    if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
                    const key = cleanLabel(t.description || t.category || 'Varios');
                    if (!byDesc[key]) byDesc[key] = { count: 0, sum: 0 };
                    byDesc[key].count += 1;
                    byDesc[key].sum = r2(byDesc[key].sum + r2(t.amount));
                });
                const top3 = Object.entries(byDesc).sort((a, b) => b[1].sum - a[1].sum).slice(0, 3);
                if (top3.length === 0) return { title: 'Sin movimientos', answer: 'No hay gastos registrados en este periodo.' };
                const list = top3.map(([name, info]) => `• <b>${name}</b>: ${plural(info.count, 'vez', 'veces')} (${fmt(info.sum)})`).join('<br>');
                return {
                    title: 'Tus 3 destinos principales',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Estos son los 3 conceptos o comercios donde más se ha concentrado tu dinero:<br><br>${list}${renderTip('Identificar tus compras más repetitivas es la forma más rápida de encontrar dónde ahorrar sin perder calidad de vida.')}`
                };
            }
        },
        // H-43: Hoja de Balance / Patrimonio Neto
        {
            id: 'H-43',
            label: 'Patrimonio Neto y Hoja de Balance',
            family: 'patrimonio',
            phrases: ['patrimonio neto', 'mi patrimonio', 'hoja de balance', 'activos y pasivos'],
            keywords: ['patrimonio', 'balance', 'riqueza'],
            penalties: ['que es patrimonio', 'que es el patrimonio', 'formula patrimonio'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const cdtVal = typeof getCDTPortfolioInsights === 'function' ? r2(getCDTPortfolioInsights(ctx.now).valorActualTotal || 0) : 0;
                const visibleFA = ctx.snap.visibleFixedAssetsTotal !== undefined ? ctx.snap.visibleFixedAssetsTotal : (ctx.snap.fixedAssetsTotal || 0);
                const assetsBalance = r2((ctx.snap.assetsTotal || 0) + (ctx.snap.cxcTotal || 0) + visibleFA + (ctx.snap.pocketsTotal || 0));
                const liab = r2(ctx.snap.liabilitiesTotal || 0);
                const nwBalance = ctx.snap.netWorth !== undefined ? r2(ctx.snap.netWorth) : r2(assetsBalance - liab);
                const nwWithCdt = r2(nwBalance + cdtVal);
                const cdtLine = cdtVal > 0 ? `<br>• <b>Portafolio CDT / CDAT (aparte del balance):</b> <span style="color:var(--positive);">+${fmt(cdtVal)}</span> → Total con CDTs: <b>${fmt(nwWithCdt)}</b>` : '';
                const explainNote = nwWithCdt >= 0
                    ? 'Como es positivo, lo que posees supera lo que debes.'
                    : 'Que hoy sea negativo es normal si tienes créditos o tarjetas grandes; cada cuota que pagas lo va subiendo.';
                return {
                    title: 'Tu Hoja de Balance (Patrimonio Neto)',
                    answer: `<span style="color:var(--accent);">${SVG.chart}</span> Si hoy vendieras todo lo que tienes y pagaras todas tus deudas, tu Patrimonio Neto en Hoja de Balance es <b>${fmt(nwBalance)}</b>.<br><br>• <b>Activos en Balance (cuentas, bolsillos y bienes):</b> <span style="color:var(--positive);">${fmt(assetsBalance)}</span><br>• <b>Pasivos (tarjetas y créditos):</b> <span style="color:var(--negative);">${fmt(liab)}</span>${cdtLine}<br><br>${explainNote}`
                };
            }
        },
        // H-44: Activos Fijos / Bienes
        {
            id: 'H-44',
            label: 'Activos Fijos y Bienes',
            family: 'patrimonio',
            phrases: ['activos fijos', 'mis bienes', 'valor de mis bienes'],
            keywords: ['bienes', 'carro', 'casa', 'vehiculo', 'inmueble'],
            penalties: ['patrimonio neto', 'cuanto gaste', 'transporte', 'gasolina'],
            minThreshold: 40,
            execute: (ctx) => {
                const fa = (ctx.data.fixedAssets || []).filter((f) => f.status === 'active');
                if (fa.length === 0) return { title: 'Sin bienes registrados', answer: 'No tienes activos fijos (como vehículo, vivienda o equipos de valor) registrados en Lumen.' };
                let val = 0, purch = 0;
                fa.forEach((a) => { val = r2(val + r2(a.currentValue || 0)); purch = r2(purch + r2(a.purchaseValue || 0)); });
                const diff = r2(val - purch);
                const diffLabel = diff >= 0 ? `una valorización de +${fmt(diff)}` : `una depreciación por uso de ${fmt(diff)}`;
                const verb = fa.length === 1 ? 'tiene' : 'tienen';
                return {
                    title: 'Tus Activos Fijos',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tus <b>${plural(fa.length, 'bien vigente', 'bienes vigentes')}</b> ${verb} un valor comercial estimado hoy de <b>${fmt(val)}</b> (presentan ${diffLabel} frente a su valor de compra).`
                };
            }
        },
        // H-45: Diagnóstico de Recurrentes / Suscripciones
        {
            id: 'H-45',
            label: 'Recurrentes y Suscripciones',
            family: 'presupuesto_gasto',
            phrases: ['gastos fijos', 'pagos fijos', 'pagos recurrentes', 'mis suscripciones'],
            keywords: ['recurrente', 'recurrentes', 'suscripcion', 'suscripciones', 'netflix', 'spotify', 'icloud'],
            penalties: ['50 30 20', 'regla'],
            minThreshold: 40,
            execute: (ctx) => {
                const allActive = (ctx.data.subscriptions || []).filter((s) => s.status === 'active');
                const subs = allActive.filter((s) => s.type !== 'income' && !s.isPatrimonialOnly);
                const incSubs = allActive.filter((s) => s.type === 'income' && !s.isPatrimonialOnly);
                const patSubs = allActive.filter((s) => s.isPatrimonialOnly);
                if (subs.length === 0 && incSubs.length === 0 && patSubs.length === 0) {
                    return { title: 'Sin pagos recurrentes activos', answer: 'No tienes pagos ni ingresos recurrentes activos en Lumen. Puedes crearlos desde <b>Recurrentes</b> o vinculando una subcategoría en <b>Presupuesto</b>.' };
                }
                const incMonthly = r2(incSubs.reduce((acc, s) => acc + (typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(s) : r2(s.amount)), 0));
                const incExtraLine = incSubs.length > 0
                    ? `<br><br>• <b>Ingresos recurrentes activos (${incSubs.length}):</b> <strong style="color:var(--positive);">+${fmt(incMonthly)}/mes</strong> promedio${patSubs.length > 0 ? ` (más ${plural(patSubs.length, 'hito patrimonial en fondo', 'hitos patrimoniales en fondo')})` : ''}.`
                    : '';
                if (subs.length === 0) {
                    return {
                        title: 'Resumen de Recurrentes',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes cobros recurrentes de gasto activos.${incExtraLine}${renderTip('Tus ingresos programados alimentan automáticamente tus proyecciones de caja.')}`
                    };
                }
                let m = 0, unlinkedNonMonthly = 0;
                const mismatchedSubcats = [];
                subs.forEach((s) => {
                    const eq = typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(s) : r2(s.amount);
                    m = r2(m + eq);
                    const c = s.cycle || 'monthly';
                    const sSub = s.subcategory || 'General';
                    if (c !== 'monthly' && c !== 'weekly' && !s.reserveInBudget) unlinkedNonMonthly++;
                    if (s.category && sSub !== 'General') {
                        const catObj = (ctx.data.categories?.expense || []).find((cat) => cat.name === s.category);
                        const subObj = catObj?.subcategories?.find((sub) => sub.name === sSub);
                        if (subObj && (subObj.limit || 0) > 0 && Math.abs((subObj.limit || 0) - eq) > 500 && c === 'monthly') mismatchedSubcats.push(cleanLabel(sSub));
                    }
                });
                let netIncomeRef = 0;
                const sal = safeParseLocal('myFinancesSalary', null);
                if (sal && Number(sal.basicSalary) > 0 && typeof calculateLaborMetrics === 'function') netIncomeRef = r2(calculateLaborMetrics(sal, ctx.now).net || 0);
                if (netIncomeRef <= 0 && typeof getMonthlyFlow === 'function') netIncomeRef = getMonthlyFlow(ctx.monthId, false).inc;
                const ratioLine = netIncomeRef > 0
                    ? `<br><br>Representan el <b>${((m / netIncomeRef) * 100).toFixed(1).replace('.', ',')}%</b> de tu ingreso neto mensual${(m / netIncomeRef) > 0.35 ? ' <span style="color:var(--negative); font-weight:700;">(carga fija alta, ideal mantenerla bajo el 35%)</span>' : ' <span style="color:var(--positive); font-weight:700;">(nivel saludable)</span>'}.`
                    : '';
                let alertsExtra = '';
                if (mismatchedSubcats.length > 0) {
                    const verb = mismatchedSubcats.length === 1 ? 'alinearla' : 'alinearlas';
                    alertsExtra += `<br><br>Detecté <b>${plural(mismatchedSubcats.length, 'subcategoría', 'subcategorías')}</b> con límite distinto al valor de su recurrente (${mismatchedSubcats.slice(0, 3).join(', ')}). Activa <i>Sincronizar con Presupuesto</i> para ${verb}.`;
                }
                if (unlinkedNonMonthly > 0) {
                    alertsExtra += `<br><br>Tienes <b>${plural(unlinkedNonMonthly, 'cobro periódico', 'cobros periódicos')}</b> sin provisionar mes a mes en Presupuesto.`;
                }
                const recVerb = subs.length === 1 ? 'equivale' : 'equivalen';
                return {
                    title: 'Diagnóstico de Pagos Recurrentes',
                    answer: `<span style="color:var(--warning);">${SVG.warn}</span> Tienes <b>${plural(subs.length, 'pago recurrente activo', 'pagos recurrentes activos')}</b> que ${recVerb} a <strong style="color:var(--negative);">${fmt(m)} al mes</strong> (<b>${fmt(r2(m * 12))}</b> al año).${ratioLine}${incExtraLine}${alertsExtra}${renderTip('Vincula cada pago recurrente a su subcategoría de Presupuesto para evitar doble conteo en tu Libre Seguro Hoy.')}`
                };
            }
        }
    ]);

    window.askLumi = function (rawQuestion) {
        const raw = String(rawQuestion || '').trim();
        const q = normalizeText(raw);
        const data = typeof financeData !== 'undefined' ? financeData : safeParseLocal('myFinances', null);
        const firstName = esc(getUserFirstName());
        const nameTag = firstName ? `${firstName}, ` : '';

        const isGreeting = !q || /^(hola|buenos dias|buenas tardes|buenas noches|hey|saludos)\b/.test(q);
        const isCapabilitiesQuery = /\b(que puedes hacer|que sabes hacer|en que me puedes ayudar|en que me ayudas|para que sirves|que haces|tus funciones|tus habilidades|como funcionas|como te uso|quien eres|ayuda)\b/.test(q);

        if (isCapabilitiesQuery) {
            return {
                title: firstName ? `${firstName}, esto es todo lo que puedo hacer por ti` : 'Esto es todo lo que puedo hacer por ti',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Analizo tus datos reales de Lumen 100% sin conexión para ayudarte con:<br><br>` +
                    `• <b>Tu día a día:</b> Darte tu briefing del día, calcular tu <i>Libre Seguro Hoy</i>, proyectar cómo vas a cerrar el mes o decirte si te alcanza para una compra.<br>` +
                    `• <b>Tarjetas y deudas:</b> Decirte qué tarjeta te conviene usar hoy según su fecha de corte, simular compras a cuotas, calcular abonos extra a capital o armar tu plan Avalancha / Bola de Nieve.<br>` +
                    `• <b>Ahorro e inversión:</b> Revisar tus bolsillos, medir tu colchón de emergencia y simular o consultar tus <b>CDT y CDAT</b>.<br>` +
                    `• <b>Nómina e impuestos (Colombia):</b> Proyectar tu prima, cesantías, retefuente, simular un bono y guiarte con la exención del <b>4x1000</b>.<br>` +
                    `• <b>Diagnósticos y rastreo:</b> Detectar gastos hormiga, revisar tus suscripciones, comparar este mes contra el anterior o sumar los movimientos de cualquier <b>#etiqueta</b>.<br>` +
                    `• <b>Soporte en Lumen:</b> Guiarte paso a paso para liquidar un CDT vencido, recuperar algo de la Papelera, recalcular saldos o manejar el Modo Viaje.` +
                    renderTip('Escribe tu pregunta con tus propias palabras o toca cualquiera de las sugerencias de abajo.')
            };
        }

        if (isGreeting) {
            return {
                title: firstName ? `Hola de nuevo, ${firstName}` : 'Hola, soy Lumi',
                answer: `Soy tu copiloto financiero dentro de Lumen. Traduzco tus números a explicaciones claras para que tomes buenas decisiones sin enredos.<br><br>Puedes preguntarme cosas como:<br>• <i>"¿Qué puedes hacer?"</i><br>• <i>"Dame mi briefing del día"</i><br>• <i>"¿Cómo voy a cerrar el mes?"</i><br>• <i>"¿Qué pasa si abono 1 millón a mi tarjeta?"</i><br>• <i>"¿Tengo gasto hormiga?"</i>`
            };
        }

        if (!data || !Array.isArray(data.customAccounts)) {
            return {
                title: 'Aún estamos empezando',
                answer: 'Todavía no tienes cuentas creadas en Lumen. Registra tu primera cuenta o saldo inicial en el inicio y empezamos a analizar tus números juntos.'
            };
        }

        const now = typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date();
        const monthId = typeof getMonthId === 'function' ? getMonthId(now) : now.toISOString().slice(0, 7);
        const snap = getLiveSnapshot(monthId);
        const balances = snap.bals || {};
        const entities = extractLumiEntities(raw, data, now);
        const extAmt = entities.monto || 0;

        const getDebtMonthlyRateDec = (acc) => {
            if (!acc) return 0;
            const isCard = acc.category === 'credit_card';
            const rawR = parseFloat(isCard ? acc.rate : acc.debtRate) || 0;
            const rawT = String(isCard ? (acc.rateType || 'monthly') : (acc.debtRateType || 'monthly')).toLowerCase();
            if (rawR <= 0) return 0;
            return (rawT === 'annual' || rawT === 'ea')
                ? (Math.pow(1 + rawR / 100, 1 / 12) - 1)
                : (rawR / 100);
        };

        const getCycleProgress = (targetMonthId, refDt) => {
            const [cy, cm] = String(targetMonthId || '').split('-').map(Number);
            const sDay = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
            const cycleStart = sDay > 1 ? new Date(cy, cm - 2, sDay, 0, 0, 0, 0) : new Date(cy, cm - 1, 1, 0, 0, 0, 0);
            const cycleEnd = sDay > 1 ? new Date(cy, cm - 1, sDay - 1, 23, 59, 59, 999) : new Date(cy, cm, 0, 23, 59, 59, 999);
            const cleanRef = new Date(refDt.getFullYear(), refDt.getMonth(), refDt.getDate(), 12, 0, 0, 0);
            const totalDays = Math.max(1, Math.round((new Date(cycleEnd.getFullYear(), cycleEnd.getMonth(), cycleEnd.getDate()) - cycleStart) / 86400000) + 1);
            const rawElapsed = Math.floor((cleanRef - cycleStart) / 86400000) + 1;
            const elapsedDays = Math.max(1, Math.min(totalDays, rawElapsed));
            const remainingDays = Math.max(0, totalDays - elapsedDays);
            const elapsedPct = Math.min(100, Math.max(1, Math.round((elapsedDays / totalDays) * 100)));
            return { cycleStart, cycleEnd, totalDays, elapsedDays, remainingDays, elapsedPct, sDay };
        };

        if (q.includes('que es avalancha') || q.includes('que es el metodo avalancha') || (q.includes('metodo avalancha') && !q.includes('plan'))) {
            return {
                title: '¿Qué es el Método Avalancha?',
                answer: `Es la estrategia matemática más barata para salir de deudas:<br><br>1. Pagas el mínimo obligatorio en todas tus deudas.<br>2. Todo el dinero extra que consigas lo abonas a la deuda con la <b>tasa de interés más alta</b>.<br>3. Cuando la apagas, pasas todo ese dinero a la segunda más cara.${renderTip('Es ideal si quieres pagarle la menor cantidad posible de intereses a los bancos.')}`
            };
        }
        if (q.includes('que es bola de nieve') || q.includes('que es el metodo bola') || (q.includes('metodo bola') && !q.includes('plan'))) {
            return {
                title: '¿Qué es el Método Bola de Nieve?',
                answer: `Es una estrategia pensada para darte motivación rápida:<br><br>1. Ordenas tus deudas de la <b>más pequeña a la más grande</b> (sin mirar intereses).<br>2. Atacas con todo la deuda más chiquita para cancelarla pronto.<br>3. Al eliminarla, sumas esa cuota liberada a la siguiente deuda.${renderTip('Ver cómo desaparecen deudas rápido te da impulso y libera flujo de caja mensual.')}`
            };
        }
        if (q.includes('como creo un bolsillo') || q.includes('crear bolsillo') || q.includes('crear un bolsillo')) {
            return {
                title: 'Paso a paso: Crear un Bolsillo',
                answer: `1. Abre el menú lateral principal.<br>2. Entra a <b>Bolsillos de Ahorro</b>.<br>3. Toca <b>+ Crear mi primer bolsillo</b>, ponle un nombre (ej. <i>Emergencias</i>) y una meta opcional.<br>4. Abona dinero desde tus cuentas cuando quieras protegerlo.${renderTip('La plata que metas en un bolsillo no sumará en tu disponible para gastar hoy.')}`
            };
        }
        if (q.includes('que es patrimonio neto') || q.includes('que es el patrimonio neto') || q.includes('formula patrimonio')) {
            return {
                title: '¿Qué es el Patrimonio Neto?',
                answer: `Es el termómetro real de tu riqueza: <b>Todo lo que tienes (cuentas, ahorros, inversiones, bienes) MENOS todo lo que debes (tarjetas y créditos).</b><br><br>Ganar un buen sueldo no siempre significa tener patrimonio si todo se va en deudas; el patrimonio crece cuando ahorras o pagas capital de tus créditos.`
            };
        }

        // ==========================================
        // BLOQUE 0: REGLAS Y SOPORTE DE LUMEN
        // ==========================================

        if (q.includes('descuadre') || q.includes('no cuadran') || q.includes('suma mal') || q.includes('saldos mal') || q.includes('matematica') || q.includes('recalcular')) {
            return {
                title: 'Cómo reparar tus saldos',
                answer: `<span style="color:var(--info);">${SVG.info}</span> Si notas que tus saldos están desajustados por un error temporal, puedes reconstruirlos usando la herramienta de mantenimiento. Sigue estos pasos:<br><br>1. Toca el avatar o inicial arriba a la derecha (Mi Perfil).<br>2. Entra a <b>Seguridad y PIN</b>.<br>3. Busca el bloque azul <b>Sincronización y Recálculo</b>.<br>4. Presiona <b>Realizar Mantenimiento</b>.<br><br>Eso forzará a Lumen a leer todo tu historial y corregir las cuentas.`
            };
        }

        if (/\b(papelera|borre por error|restaurar movimiento)\b/.test(q) || /\b(recuperar|elimine|borre)\b/.test(q) && /\b(movimiento|gasto|ingreso|registro|transaccion|error)\b/.test(q)) {
            return {
                title: 'Recuperar movimientos eliminados',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> No te preocupes, no tienes que volver a registrar eso a mano. Lumen tiene una papelera.<br><br>1. Abre el <b>Menú principal</b> (las tres rayitas arriba a la izquierda).<br>2. Baja hasta Sistema y Ayuda, y toca <b>Papelera</b>.<br>3. Busca el movimiento que borraste y presiona "Restaurar".`
            };
        }

        if (q.includes('donde se guarda') || q.includes('privacidad') || q.includes('copia de seguridad') || q.includes('backup') || q.includes('cambiar de celular') || q.includes('otro dispositivo')) {
            return {
                title: 'Privacidad y Copias de Seguridad',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Lumen es 100% <b>Local-First</b>. No usa servidores externos ni nubes; todo vive únicamente en la memoria interna de este dispositivo.<br><br><span style="color:var(--negative);">${SVG.warn}</span> <b>Importante:</b> Si cambias de teléfono o borras los datos del sitio/app sin respaldo, <b>perderás tu información</b>.<br><br>Ve a <b>Perfil > Copia de Seguridad</b> y exporta tu archivo cifrado <code>.lumen</code> para llevar tus datos protegidos.`
            };
        }

        if (/\b(pin|huella|face id|touch id|biometria|clave maestra|desbloqueo automatico)\b/.test(q)) {
            return {
                title: 'Seguridad, Bóveda Cifrada y Biometría',
                answer: `Protege Lumen desde <b>Perfil > Seguridad y PIN</b>:<br><br>• <b>PIN o Clave Maestra:</b> Cifra tus datos locales con AES-256-GCM.<br>• <b>Desbloqueo Automático:</b> Entra al instante al completar tu PIN.<br>• <b>Biometría:</b> Integra Face ID, Touch ID o huella nativa de tu dispositivo.`
            };
        }

        // 0. Habilidad Dedicada: CDT / CDAT
        const cdtResponse = handleLumiCDTIntent(raw);
        if (cdtResponse) return cdtResponse;

        // ==========================================
        // BLOQUE 1: RASTREADOR DE ETIQUETAS (#TAGS) Y BRIEFING
        // ==========================================

        const tagMatch = raw.match(/#([a-zA-Z0-9_áéíóúÁÉÍÓÚñÑ-]+)/);
        if (tagMatch) {
            const tag = tagMatch[1].toLowerCase();
            const safeTag = esc(tag);
            const taggedTxs = (data.transactions || []).filter(t =>
                !t.isDeleted && !t.isAdjustment && !isCompanionTx(t) &&
                (String(t.description || '').toLowerCase().includes(`#${tag}`) ||
                 (Array.isArray(t.tags) && t.tags.some(tg => String(tg).toLowerCase().replace(/^#/, '') === tag)))
            );

            if (taggedTxs.length === 0) {
                return {
                    title: `Sin registros para #${safeTag}`,
                    answer: `No encontré movimientos etiquetados con <b>#${safeTag}</b> en tu historial.${renderTip(`Cuando registres un gasto o ingreso, escribe #${safeTag} en la descripción para que yo pueda agrupar todos los costos de ese proyecto o evento.`)}`
                };
            }

            let totExp = 0, totInc = 0, totPendingCxc = 0;
            taggedTxs.forEach(t => {
                const effAmt = t.status === 'pending' ? r2(t.budgetedAmount || t.amount) : r2(t.amount);
                if (t.type === 'expense') {
                    if (!t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) {
                        totExp = r2(totExp + effAmt);
                    }
                } else if (t.type === 'income') {
                    if ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_')) {
                        totPendingCxc = r2(totPendingCxc + effAmt);
                    } else {
                        totInc = r2(totInc + effAmt);
                    }
                } else if (t.type === 'transfer' && t.status !== 'pending' && r2(t.realizedIncomeAmt || 0) > 0) {
                    totInc = r2(totInc + r2(t.realizedIncomeAmt));
                }
            });

            const netCost = r2(totExp - totInc);
            const movCountLabel = taggedTxs.length === 1
                ? '1 movimiento marcado'
                : `${taggedTxs.length} movimientos marcados`;
            const pendingCxcLine = totPendingCxc > 0
                ? `• <b>Ventas por cobrar etiquetadas:</b> <b>${fmt(totPendingCxc)}</b><br>`
                : '';

            return {
                title: `Balance de etiqueta #${safeTag}`,
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Encontré <b>${movCountLabel}</b> con <b>#${safeTag}</b>:<br><br>• <b>Total que ha salido:</b> <strong style="color:var(--negative);">${fmt(totExp)}</strong><br>• <b>Ingresos o cobros recibidos:</b> <strong style="color:var(--positive);">${fmt(totInc)}</strong><br>${pendingCxcLine}• <b>Costo real neto:</b> <b>${fmt(netCost)}</b>${renderTip('El costo neto resta cualquier dinero o cobro efectivo que ya haya entrado bajo esta misma etiqueta.')}`
            };
        }

        if (q.includes('briefing') || q.includes('resumen del dia') || q.includes('panorama general') || q.includes('estado general')) {
            let liquid = 0;
            data.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_') && !a.excludeFromLiquidity).forEach(a => { liquid = r2(liquid + r2(balances[a.id] || 0)); });
            const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(monthId, snap) : null;
            const safeVal = safe ? safe.safeToSpend : liquid;
            const pending = (data.transactions || []).filter(t => !t.isDeleted && !isCompanionTx(t) && txMonthId(t) === monthId && t.status === 'pending');
            const totPend = r2(pending.reduce((s, t) => s + r2(t.budgetedAmount || t.amount), 0));
            const hm = typeof computeCalendarHeatmapData === 'function' ? computeCalendarHeatmapData(now, 'variable') : null;

            return {
                title: `Tu resumen financiero de hoy`,
                answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${nameTag}aquí tienes una foto clara de cómo están tus cuentas hoy:<br><br>• <b>Plata disponible en cuentas:</b> <b>${fmt(liquid)}</b><br>• <b>Plata libre segura para gastar hoy:</b> <strong style="color:${safeVal >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(safeVal)}</strong><br>• <b>Recibos o pagos pendientes del mes:</b> ${pending.length} (suman ${fmt(totPend)})<br>• <b>Días sin gastos variables este mes:</b> ${hm ? `${hm.zeroSpendDays} días` : 'N/A'}${renderTip('La "plata libre segura" ya descuenta tus pagos pendientes y presupuestos, para que gastes sin descuadrarte.')}`
            };
        }

        // ==========================================
        // BLOQUE 2: SIMULADORES Y PROYECCIONES
        // ==========================================

        if (
            (q.includes('abono') || q.includes('pago extra') || q.includes('abonar') || q.includes('abonaria') || q.includes('pago adicional') || q.includes('inyecto')) &&
            (extAmt > 0 || q.includes('deuda') || q.includes('tarjeta') || q.includes('tc') || q.includes('credito'))
        ) {
            if (!extAmt) {
                return {
                    title: 'Dime el valor del abono',
                    answer: 'Cuéntame cuánto dinero extra quieres abonar (por ejemplo: <i>"¿Qué pasa si abono 1 millón a mi tarjeta?"</i>) y te muestro cuánto tiempo e intereses te ahorras.'
                };
            }

            let debts = data.customAccounts.filter(a => (a.category === 'debt' || a.category === 'credit_card') && r2(balances[a.id] || 0) > 0);
            if (debts.length === 0) {
                return { title: 'Sin deudas activas', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Excelente noticia! No tienes saldos pendientes en tarjetas ni préstamos para abonar.` };
            }

            const ignoreWords = new Set(['tc', 'de', 'la', 'el', 'banco', 'tarjeta', 'credito', 'cuenta', 'prestamo']);
            const namedMatch = debts.find(a => {
                const words = normalizeText(cleanRawLabel(a.name)).split(/\s+/).filter(w => w.length >= 2 && !ignoreWords.has(w));
                return words.some(w => q.includes(w));
            });

            if (namedMatch) {
                debts = [namedMatch];
            } else if ((q.includes('tarjeta') || q.includes('tc')) && !q.includes('deuda')) {
                const onlyCards = debts.filter(a => a.category === 'credit_card');
                if (onlyCards.length > 0) debts = onlyCards;
            }

            const target = debts.sort((a, b) => getDebtMonthlyRateDec(b) - getDebtMonthlyRateDec(a) || r2(balances[b.id] || 0) - r2(balances[a.id] || 0))[0];
            const bal = r2(balances[target.id]);
            const newBal = r2(bal - extAmt);

            if (newBal <= 0) {
                return {
                    title: '¡Liquidas la deuda por completo!',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Con ese abono de <b>${fmt(extAmt)}</b> apagas por completo el saldo de <b>${cleanLabel(target.name)}</b> (que estaba en ${fmt(bal)}) y todavía te sobran <strong style="color:var(--positive);">${fmt(Math.abs(newBal))}</strong>.${renderTip('Al dejarla en ceros, liberas esa cuota mensual para usarla en tus ahorros o en otra meta.')}`
                };
            }

            const normMonthlyRate = getDebtMonthlyRateDec(target);
            const rawConfiguredRate = parseFloat(target.category === 'credit_card' ? target.rate : target.debtRate);
            const monthlyRate = normMonthlyRate > 0 ? normMonthlyRate : (rawConfiguredRate === 0 ? 0 : 0.021);

            const estObj = target.category === 'credit_card' && typeof calculateCardMinPaymentEstimate === 'function'
                ? calculateCardMinPaymentEstimate(target, bal, now)
                : null;
            const debtQObj = target.category === 'debt' && typeof getDebtMonthlyQuotaBreakdown === 'function'
                ? getDebtMonthlyQuotaBreakdown(target, bal)
                : null;
            const basePay = Math.max(
                r2(estObj?.totalMinPayment || debtQObj?.totalQuota || target.debtMonthlyPayment || 0),
                r2(bal * monthlyRate + bal * 0.04)
            );

            const runPayoff = (principal, extraMonthly) => {
                let p = principal, months = 0, totalInt = 0;
                while (p > 0.5 && months < 120) {
                    const interest = r2(p * monthlyRate);
                    totalInt = r2(totalInt + interest);
                    const pay = Math.min(p + interest, basePay + extraMonthly);
                    p = r2(p + interest - pay);
                    months++;
                }
                return { months, totalInt };
            };

            const currentPlan = runPayoff(bal, 0);
            const oneTimePlan = runPayoff(newBal, 0);
            const recurringPlan = runPayoff(newBal, extAmt);

            const monthsSaved = Math.max(0, currentPlan.months - oneTimePlan.months);
            const interestSaved = Math.max(0, r2(currentPlan.totalInt - oneTimePlan.totalInt));

            return {
                title: `Plan de Abono: ${cleanLabel(target.name)}`,
                answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${nameTag}si inyectas <b>${fmt(extAmt)}</b> directos a capital hoy en <b>${cleanLabel(target.name)}</b> (la que más intereses te cobra):<br><br>• <b>Tu saldo baja al instante:</b> Pasa de ${fmt(bal)} a <strong style="color:var(--positive);">${fmt(newBal)}</strong>.<br>• <b>Si haces este abono una sola vez:</b> Terminas de pagar <b>${monthsSaved} mes(es) antes</b> (${oneTimePlan.months} vs. ${currentPlan.months} meses) y te ahorras aprox. <strong style="color:var(--positive);">${fmt(interestSaved)}</strong> en intereses.<br>• <b>Si repites este abono todos los meses:</b> Sales por completo de esta deuda en apenas <b>${recurringPlan.months} mes(es)</b>.${renderTip('Al pagar en el banco, pide "abono a capital con reducción de plazo": así mantienes tu cuota y eliminas meses llenos de intereses.')}`
            };
        }

        if ((q.includes('cuotas') || q.includes('diferir') || q.includes('difiero')) && (q.includes('comprar') || q.includes('compro') || q.includes('pagar') || q.includes('pago') || extAmt > 0)) {
            if (!extAmt) return { title: 'Dime el monto de la compra', answer: 'Cuéntame cuánto vale lo que quieres comprar (ej. <i>"¿Cuánto pago si difiero 600.000 a 6 cuotas?"</i>) y hacemos las cuentas.' };
            const qMatch = raw.match(/(\d+)\s*cuotas?/i);
            const months = qMatch ? Math.max(1, parseInt(qMatch[1], 10)) : 6;

            if (months === 1) {
                return {
                    title: 'Compra a 1 cuota (sin intereses)',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Si lo pasas a <b>1 sola cuota</b> y pagas el total antes de la fecha límite, pagas exactamente <b>${fmt(extAmt)}</b> sin regalarle un peso en intereses al banco.`
                };
            }

            const allCards = (data.customAccounts || []).filter(a => a.category === 'credit_card');
            const ignoreCardWords = new Set(['tc', 'de', 'la', 'el', 'banco', 'tarjeta', 'credito', 'cuotas', 'diferir']);
            const namedCard = allCards.find(c =>
                normalizeText(cleanRawLabel(c.name)).split(/\s+/).filter(w => w.length >= 2 && !ignoreCardWords.has(w)).some(w => q.includes(w))
            );
            const refCard = namedCard || allCards.find(c => c.isDefault) || allCards.find(c => parseFloat(c.rate) > 0) || allCards[0] || null;
            const zeroIntMax = parseInt(refCard?.zeroInterestMax, 10) || 0;
            const isCardZeroInt = Boolean(refCard && zeroIntMax > 0 && months <= zeroIntMax);

            if (isCardZeroInt) {
                const quotaZero = r2(extAmt / months);
                return {
                    title: `Simulación a ${months} cuotas (0% interés)`,
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Con tu tarjeta <b>${cleanLabel(refCard.name)}</b> (0% interés hasta ${zeroIntMax} cuotas), diferir <b>${fmt(extAmt)}</b> a <b>${months} cuotas</b> te queda en:<br><br>• <b>Cuota mensual:</b> <b>${fmt(quotaZero)}</b><br>• <b>Total a pagar:</b> ${fmt(extAmt)} (<b>$ 0</b> en intereses).`
                };
            }

            const cardRate = parseFloat(refCard?.rate || 0);
            const cardRateType = String(refCard?.rateType || 'monthly').toLowerCase() === 'annual' ? 'annual' : 'monthly';
            const useCardRate = Boolean(refCard && cardRate > 0);
            const amort = (typeof calculateAmortization === 'function')
                ? calculateAmortization(extAmt, months, useCardRate ? cardRate : 2.2, useCardRate ? cardRateType : 'monthly')
                : null;
            const monthlyRate = amort
                ? amort.monthlyRate
                : (useCardRate
                    ? (cardRateType === 'annual' ? Math.pow(1 + cardRate / 100, 1 / 12) - 1 : cardRate / 100)
                    : 0.022);
            const quota = amort ? amort.payment : r2((extAmt * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months)));
            const totalPaid = amort ? amort.totalWithInterest : r2(quota * months);
            const interestPaid = amort ? amort.totalInterest : r2(totalPaid - extAmt);
            const ratePctLabel = (monthlyRate * 100).toFixed(2).replace('.', ',');
            const rateSourceLabel = useCardRate
                ? `con la tasa de tu <b>${cleanLabel(refCard.name)}</b>: ${ratePctLabel}% mensual`
                : `tasa promedio de referencia del 2,20% mensual`;

            return {
                title: `Simulación a ${months} cuotas`,
                answer: `<span style="color:var(--warning) ;">${SVG.card}</span> Si difieres <b>${fmt(extAmt)}</b> a <b>${months} cuotas</b> (${rateSourceLabel}):<br><br>• <b>Pagarías cada mes:</b> <b>${fmt(quota)}</b> aprox.<br>• <b>Total real al terminar:</b> ${fmt(totalPaid)}<br>• <b>Costo extra por financiar:</b> <strong style="color:var(--negative);">${fmt(interestPaid)}</strong> de más sobre el precio original.${renderTip('Si puedes pagarlo a 1 cuota o aprovechar una promoción sin interés, te quedas con esos intereses en tu bolsillo.')}`
            };
        }

        if (q.includes('cerrar el mes') || q.includes('cierro el mes') || q.includes('fin de mes') || q.includes('proyeccion del mes') || q.includes('terminar el mes')) {
            const cycProg = getCycleProgress(monthId, now);
            const elapsed = cycProg.elapsedDays;
            const remainingDays = cycProg.remainingDays;

            const baseFlow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, false) : null;
            let inc = baseFlow ? r2(baseFlow.inc) : 0;
            let exp = baseFlow ? r2(baseFlow.exp) : 0;
            let pend = 0;
            (data.transactions || []).forEach(t => {
                if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== monthId) return;
                if (t.status === 'pending') {
                    if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) {
                        pend = r2(pend + r2(t.budgetedAmount || t.amount));
                    }
                    return;
                }
                if (baseFlow) return;
                if (isRefundTx(t)) {
                    exp = r2(exp - r2(t.amount));
                } else if (t.type === 'transfer') {
                    if (r2(t.realizedIncomeAmt || 0) > 0) inc = r2(inc + r2(t.realizedIncomeAmt));
                } else if (t.type === 'income') {
                    if (!String(t.account || '').startsWith('CxC_')) inc = r2(inc + r2(t.amount));
                } else if (t.type === 'expense') {
                    if (!t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) exp = r2(exp + r2(t.amount));
                }
            });
            exp = Math.max(0, exp);
            const dailyBurn = exp / elapsed;
            const projectedVarSpend = r2(dailyBurn * remainingDays);
            const projectedTotalExp = r2(exp + pend + projectedVarSpend);
            const projectedNet = r2(inc - projectedTotalExp);

            const closingMsg = projectedNet >= 0
                ? `Si mantienes este paso, lograrías cerrar el mes con un saldo a favor de <strong style="color:var(--positive);">${fmt(projectedNet)}</strong>.`
                : `Si sigues gastando a este mismo ritmo, podrías terminar el mes con un faltante de <strong style="color:var(--negative);">${fmt(Math.abs(projectedNet))}</strong>.`;

            return {
                title: 'Proyección de cierre de mes',
                answer: `<span style="color:var(--chart);">${SVG.chart}</span> Hoy llevas un ritmo promedio de <b>${fmt(r2(dailyBurn))} por día</b>. Si sigues así durante los <b>${remainingDays} días</b> que faltan:<br><br>• <b>Lo que ya gastaste:</b> ${fmt(exp)}<br>• <b>Recibos pendientes por pagar:</b> ${fmt(pend)}<br>• <b>Lo que gastarías los días restantes:</b> ${fmt(projectedVarSpend)}<br><br>${closingMsg}${renderTip('Bajar un poco los gastos variables esta semana mejora de inmediato este resultado final.')}`
            };
        }

        if ((q.includes('bono') || q.includes('bonificacion')) && (q.includes('recibo') || q.includes('simular') || q.includes('llega') || q.includes('queda') || extAmt > 0)) {
            if (!extAmt) return { title: 'Falta el monto', answer: 'Cuéntame de cuánto es el bono (ej. <i>"Si recibo un bono de 2 millones"</i>) para calcular cuánto te llega libre.' };
            const salaryConf = safeParseLocal('myFinancesSalary', null);
            if (!salaryConf || typeof simulateExtraBonus !== 'function') return { title: 'Falta configurar tu nómina', answer: 'Configura tu salario en <b>Perfil > Mi Salario y Proyecciones</b> para calcular los descuentos exactos de un bono.' };
            const res = simulateExtraBonus(salaryConf, extAmt, 'non_salary');
            return {
                title: 'Simulador de Bono Extra',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Si recibes un bono no salarial de <b>${fmt(extAmt)}</b>, te llegarían libres a tu cuenta <strong style="color:var(--positive);">${fmt(res.netBonus)}</strong> (se descontarían ${fmt(res.totalDeductions)}).${renderTip('En Colombia, cuando los bonos no salariales superan el 40% de tu ingreso total del mes, la ley exige aportar salud y pensión sobre ese excedente.')}`
            };
        }

        if (q.includes('me alcanza') || q.includes('puedo comprar') || q.includes('puedo gastar') || q.includes('me puedo gastar')) {
            if (!extAmt) return { title: 'Dime el valor para hacer cuentas', answer: 'Cuéntame cuánto cuesta lo que quieres comprar (ej. <i>"¿Me alcanza para 80 mil?"</i>) y reviso tu plata libre real.' };
            let liquid = 0;
            data.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_') && !a.excludeFromLiquidity).forEach(a => { liquid = r2(liquid + r2(balances[a.id] || 0)); });
            if (liquid <= 0) {
                return {
                    title: 'Hoy toca cuidar la caja',
                    answer: `<span style="color:var(--negative);">${SVG.warn}</span> ${nameTag}tus cuentas líquidas suman <b>${fmt(liquid)}</b>. Hoy no es buen momento para sacar <b>${fmt(extAmt)}</b> de tu bolsillo; mejor espera tu próximo ingreso.`
                };
            }
            if (liquid - extAmt < 0) {
                return {
                    title: 'Todavía no nos alcanza',
                    answer: `<span style="color:var(--negative);">${SVG.warn}</span> Ese gusto cuesta <b>${fmt(extAmt)}</b> y hoy tienes <b>${fmt(liquid)}</b> disponibles en tus cuentas. Te faltarían <strong style="color:var(--negative);">${fmt(Math.abs(liquid - extAmt))}</strong>.`
                };
            }
            const safeInfo = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(monthId, snap) : null;
            if (safeInfo && extAmt > safeInfo.safeToSpend && safeInfo.safeToSpend >= 0) {
                return {
                    title: 'Alcanza, pero aprieta el mes',
                    answer: `<span style="color:var(--warning);">${SVG.info}</span> En tus cuentas tienes <b>${fmt(liquid)}</b>, así que el dinero está; pero si apartamos tus recibos pendientes y presupuestos del mes, tu <b>plata libre segura</b> hoy es de <b>${fmt(safeInfo.safeToSpend)}</b>.${renderTip('Puedes comprarlo sin quedar en rojo, pero tendrás que recortar otro gasto esta semana para compensar.')}`
                };
            }
            return {
                title: 'Luz verde para ese gusto',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Vas con tranquilidad! Tienes <b>${fmt(liquid)}</b> disponibles y, después de pagar esos <b>${fmt(extAmt)}</b>, todavía te quedan <strong style="color:var(--positive);">${fmt(liquid - extAmt)}</strong> en tus cuentas. Disfrútalo sin culpa.`
            };
        }

        // ==========================================
        // BLOQUE 3: NÓMINA, IMPUESTOS Y 4X1000
        // ==========================================

        if (q.includes('quincena') || q.includes('1q') || q.includes('2q') || q.includes('saldito') || (q.includes('plan') && (q.includes('quincenal') || q.includes('pagos del mes')))) {
            const salaryConf = safeParseLocal('myFinancesSalary', null);
            const savedFreq = String(salaryConf?.frequency || '').toLowerCase().trim();
            const isExplicitMonthly = savedFreq === 'monthly' || savedFreq === 'mensual' || salaryConf?.isBiweekly === false;
            const isExplicitBiweekly = savedFreq === 'biweekly' || savedFreq === 'quincenal' || savedFreq === 'semi-monthly' || salaryConf?.isBiweekly === true;

            let netMonthly = 0;
            let d1 = 15, d2 = 30, payDayMonthly = 30;
            const rawDays = String(salaryConf?.payDays || salaryConf?.paymentDays || '');
            const nums = (rawDays.match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= 31);
            const isMonthly = isExplicitMonthly || (!isExplicitBiweekly && nums.length === 1);

            if (nums.length >= 2) { d1 = Math.min(nums[0], nums[1]); d2 = Math.max(nums[0], nums[1]); }
            if (nums.length === 1) payDayMonthly = nums[0];

            const pStatusChat = (salaryConf && typeof getPayrollMonthStatus === 'function')
                ? getPayrollMonthStatus(monthId, salaryConf)
                : null;
            if (pStatusChat && pStatusChat.hasSalary) {
                netMonthly = pStatusChat.netAfterAdvances;
                if (pStatusChat.isBiweekly) {
                    if (pStatusChat.d1) d1 = pStatusChat.d1;
                    if (pStatusChat.d2) d2 = pStatusChat.d2;
                } else if (pStatusChat.d1) {
                    payDayMonthly = pStatusChat.d1;
                }
            } else if (salaryConf && typeof calculateLaborMetrics === 'function') {
                const m = calculateLaborMetrics(salaryConf, now);
                netMonthly = r2(m?.net || 0);
            }

            if (netMonthly <= 0) {
                const payrollTxs = (data.transactions || [])
                    .filter(t => !t.isDeleted && t.type === 'income' && /salario|n[oó]mina|quincena/i.test(`${t.category || ''} ${t.description || ''}`))
                    .slice(-2);
                if (payrollTxs.length > 0) {
                    const avgTx = r2(payrollTxs.reduce((s, t) => s + r2(t.amount || 0), 0) / payrollTxs.length);
                    netMonthly = isMonthly ? avgTx : r2(avgTx * 2);
                }
            }

            const classifyToQ = (dayNum) => {
                const day = Math.max(1, Math.min(31, Number(dayNum) || 1));
                return (day >= d1 && day < d2) ? '1Q' : '2Q';
            };

            const q1Items = [], q2Items = [], allItems = [];
            let q1Sum = 0, q2Sum = 0;

            const pushItem = (targetQ, label, day, amt) => {
                if (amt <= 0) return;
                const entry = `• <b>${cleanLabel(label)}</b> (día ${day}): ${fmt(amt)}`;
                allItems.push({ day, entry });
                if (targetQ === '1Q') { q1Items.push(entry); q1Sum = r2(q1Sum + amt); }
                else { q2Items.push(entry); q2Sum = r2(q2Sum + amt); }
            };

            const [planY, planM] = monthId.split('-').map(Number);
            const maxPlanDays = new Date(planY, planM, 0).getDate();

            (data.subscriptions || []).filter(s => s.status === 'active').forEach(sub => {
                if (sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && isRecurringPaidInMonth(sub, monthId)) return;
                const nextDate = String(sub.nextBillingDate || '');
                const isDueThisMonth = typeof isRecurringDueInMonth === 'function'
                    ? (isRecurringDueInMonth(sub, monthId) || sub.cycle === 'monthly' || sub.cycle === 'weekly')
                    : (!nextDate || nextDate.startsWith(monthId) || sub.cycle === 'monthly' || sub.cycle === 'weekly');
                if (!isDueThisMonth) return;
                const day = nextDate ? Number(nextDate.split('-')[2]) : 1;
                const rawAmt = typeof getRecurringAmountInCOP === 'function'
                    ? getRecurringAmountInCOP(sub)
                    : r2(sub.amount || 0);
                const subAmt = sub.cycle === 'weekly' ? r2(rawAmt * 4) : rawAmt;
                pushItem(classifyToQ(day), sub.name, day, subAmt);
            });

            (data.transactions || []).filter(t => !t.isDeleted && !isCompanionTx(t) && t.type === 'expense' && t.status === 'pending' && txMonthId(t) === monthId).forEach(tx => {
                const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(tx, now) : new Date(tx.id);
                const day = effDt.getDate();
                pushItem(classifyToQ(day), tx.description || tx.category || 'Pago programado', day, r2(tx.budgetedAmount || tx.amount || 0));
            });

            data.customAccounts.filter(a => a.category === 'credit_card' && a.paymentDay).forEach(c => {
                const bal = r2(balances[c.id] || 0);
                if (bal > 0) {
                    const pDay = Math.max(1, Math.min(31, Number(c.paymentDay) || 30));
                    const dueDt = new Date(planY, planM - 1, Math.min(pDay, maxPlanDays), 12, 0, 0);
                    const cycSt = typeof getLiabilityDueCycleState === 'function'
                        ? getLiabilityDueCycleState(c, bal, dueDt, now)
                        : null;
                    if (cycSt && cycSt.isPaid) return;
                    const remQ = cycSt
                        ? r2(cycSt.remainingQuota || 0)
                        : r2((typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(c, bal, now).totalMinPayment : 0) || 0);
                    pushItem(classifyToQ(pDay), `TC ${cleanLabel(c.name)}`, pDay, remQ);
                }
            });

            data.customAccounts.filter(a => a.category === 'debt' && !a.payrollDeduction).forEach(d => {
                const bal = r2(balances[d.id] || 0);
                if (bal > 0) {
                    const payDay = Number(d.paymentDay) || d2;
                    if (d.paymentDay && typeof getLiabilityDueCycleState === 'function') {
                        const dueDt = new Date(planY, planM - 1, Math.min(payDay, maxPlanDays), 12, 0, 0);
                        const cycSt = getLiabilityDueCycleState(d, bal, dueDt, now);
                        if (cycSt.isPaid) return;
                        pushItem(classifyToQ(payDay), d.name, payDay, r2(cycSt.remainingQuota || 0));
                    } else {
                        const qInfo = typeof getDebtMonthlyQuotaBreakdown === 'function' ? getDebtMonthlyQuotaBreakdown(d, bal) : { totalQuota: r2(d.debtMonthlyPayment || 0) };
                        pushItem(classifyToQ(payDay), d.name, payDay, r2(qInfo.totalQuota || 0));
                    }
                }
            });

            if (isMonthly) {
                const totalMonthSum = r2(q1Sum + q2Sum);
                const monthFree = r2(netMonthly - totalMonthSum);
                const sortedList = allItems.sort((a, b) => a.day - b.day).map(i => i.entry).join('<br>') || '• Sin pagos fijos programados este mes.';
                const tipText = netMonthly <= 0
                    ? 'Configura tu salario en Perfil > Nómina y Liquidación para calcular tu neto libre mensual.'
                    : (monthFree < 0
                        ? `Tus compromisos superan tu ingreso neto mensual por ${fmt(Math.abs(monthFree))}. Revisa qué pagos variables puedes recortar.`
                        : `Aparta ${fmt(totalMonthSum)} para tus compromisos del mes y mantén intactos tus ${fmt(monthFree)} de saldo libre.`);

                return {
                    title: 'Tu Plan de Pagos Mensual',
                    answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${nameTag}como tienes configurada tu nómina <b>mensual</b> (día ${payDayMonthly}), aquí tienes el resumen completo sin dividir en quincenas:<br><br>` +
                        `${netMonthly > 0 ? `<b>Ingreso neto mensual:</b> ${fmt(netMonthly)}<br><br>` : ''}` +
                        `<b>Compromisos del mes:</b><br>${sortedList}<br><br>` +
                        `Total compromisos: <b>${fmt(totalMonthSum)}</b>` +
                        `${netMonthly > 0 ? `<br>Saldito libre del mes: <strong style="color:${monthFree >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(monthFree)}</strong>` : ''}` +
                        renderTip(tipText)
                };
            }

            const q1Income = (pStatusChat && pStatusChat.hasSalary && pStatusChat.isBiweekly)
                ? r2(pStatusChat.effNet1Q)
                : r2(netMonthly / 2);
            const q2Income = (pStatusChat && pStatusChat.hasSalary && pStatusChat.isBiweekly)
                ? r2(pStatusChat.effNet2Q)
                : r2(netMonthly - q1Income);
            const q1Free = r2(q1Income - q1Sum);
            const q2Free = r2(q2Income - q2Sum);
            const q1Block = q1Items.length > 0 ? q1Items.join('<br>') : '• Sin pagos fijos programados en esta quincena.';
            const q2Block = q2Items.length > 0 ? q2Items.join('<br>') : '• Sin pagos fijos programados en esta quincena.';

            let tipText = 'Este reparto protege tus fechas de corte y evita recargos por mora.';
            if (netMonthly <= 0) {
                tipText = 'Configura tu salario en Perfil > Nómina y Liquidación para calcular exactamente cuánto saldito libre te queda en cada quincena.';
            } else if (q1Free < 0 || q2Free < 0) {
                tipText = 'Una de tus quincenas queda apretada; mueve los pagos flexibles (como suscripciones o abonos) hacia la quincena con mayor saldo libre.';
            } else {
                tipText = `Aparta ${fmt(q1Sum)} en tu 1Q y ${fmt(q2Sum)} en tu 2Q: así cubres todo el mes sin tocar tu saldito libre.`;
            }

            return {
                title: 'Tu Plan de Pagos por Quincena (1Q / 2Q)',
                answer: `<span style="color:var(--chart);">${SVG.chart}</span> ${nameTag}así te recomiendo distribuir tus compromisos para mantener saldito libre y cuidar tus fechas de corte:<br><br>` +
                    `<b>Quincena 1 (1Q • Día ${d1}):</b>${q1Income > 0 ? ` Ingreso est. ${fmt(q1Income)}` : ''}<br>${q1Block}<br>` +
                    `Total compromisos 1Q: <b>${fmt(q1Sum)}</b>${q1Income > 0 ? ` • Saldito libre: <strong style="color:${q1Free >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(q1Free)}</strong>` : ''}<br><br>` +
                    `<b>Quincena 2 (2Q • Día ${d2}):</b>${q2Income > 0 ? ` Ingreso est. ${fmt(q2Income)}` : ''}<br>${q2Block}<br>` +
                    `Total compromisos 2Q: <b>${fmt(q2Sum)}</b>${q2Income > 0 ? ` • Saldito libre: <strong style="color:${q2Free >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(q2Free)}</strong>` : ''}` +
                    renderTip(tipText)
            };
        }

        if (q.includes('retefuente') || q.includes('retencion') || q.includes('renta exenta') || q.includes('impuesto')) {
            const salaryConf = safeParseLocal('myFinancesSalary', null);
            if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Nómina sin configurar', answer: 'Configura tu salario en <b>Perfil > Mi Salario y Proyecciones</b> para calcular tu retención.' };
            const m = calculateLaborMetrics(salaryConf, now);
            return {
                title: 'Análisis de Retefuente',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Según tu salario configurado, cada mes te descuentan aprox. <strong style="color:var(--negative);">${fmt(m.ret || 0)}</strong> por Retención en la Fuente (un adelanto de tu impuesto de renta).<br><br>Por ley, el <b>25% de tu ingreso</b> ya es Renta Exenta (hasta el tope anual de 790 UVT).${renderTip('Puedes bajar ese descuento mensual ahorrando en una cuenta AFC (para vivienda) o en un Fondo Voluntario de Pensión (FPV).')}`
            };
        }

        if (/\b(prima|primas|prima de junio|prima de diciembre|prima de mitad de ano)\b/.test(q)) {
            const salaryConf = safeParseLocal('myFinancesSalary', null);
            if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu sueldo en <b>Perfil > Mi Salario y Proyecciones</b>.' };
            const m = calculateLaborMetrics(salaryConf, now);
            const isJun = now.getMonth() <= 5;
            const primaVal = isJun ? m.halfPrimaJunNeta : m.halfPrimaDecNeta;
            return {
                title: `Proyección Prima de ${isJun ? 'Junio' : 'Diciembre'}`,
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tu próxima prima (el pago extra semestral de ley) te llegará libre por aproximadamente <strong style="color:var(--positive);">${fmt(primaVal)}</strong>.${renderTip('Una regla sencilla para aprovecharla: usa la mitad para bajar deudas o subir tus ahorros, y disfruta la otra mitad sin culpa.')}`
            };
        }

        if (/\bvacaciones\b/.test(q) && !/\b(modo viaje|viaje|acompanante)\b/.test(q)) {
            const rawSal = safeParseLocal('myFinancesSalary', null);
            if (rawSal && typeof calculateLaborMetrics === 'function') {
                const compDays = r2(rawSal.vacDaysCompensated ?? rawSal.vacDaysComp ?? 0);
                const salaryConf = {
                    ...rawSal,
                    _combinedVacDays: true,
                    vacDaysComp: compDays,
                    vacDaysTaken: r2((rawSal.vacDaysTaken || 0) + compDays)
                };
                const m = calculateLaborMetrics(salaryConf, now);
                return {
                    title: 'Tus Vacaciones Acumuladas',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Según tu fecha de inicio y salario configurado:<br><br>• <b>Días pendientes disponibles:</b> <b>${r2(m.vacDaysPending || 0)} días hábiles</b><br>• <b>Equivalente en liquidación hoy:</b> <strong style="color:var(--positive);">${fmt(m.liqVacaciones || 0)}</strong>${renderTip('En Colombia causas 15 días hábiles de vacaciones por cada año trabajado (calculados sobre tu salario básico).')}`
                };
            }
        }

        if (q.includes('cesantias') || q.includes('intereses de cesantias')) {
            const salaryConf = safeParseLocal('myFinancesSalary', null);
            if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu sueldo en <b>Perfil > Mi Salario y Proyecciones</b>.' };
            const m = calculateLaborMetrics(salaryConf, now);
            const annualCes = r2(m.projCesantiasBase || m.cesantiasBase || 0);
            const annualInt = r2(annualCes * 0.12);
            return {
                title: 'Tus Cesantías e Intereses',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Al año completo tu empresa consigna a tu fondo aprox. <b>${fmt(annualCes)}</b> (acumulado a hoy: <b>${fmt(m.liqCesantias || 0)}</b>).<br><br>Además, en enero te deben pagar directamente unos <b>${fmt(annualInt)}</b> por intereses de cesantías (12% anual).`
            };
        }

        if (q.includes('liquidacion') || q.includes('liquidar')) {
            const rawSal = safeParseLocal('myFinancesSalary', null);
            if (!rawSal || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu salario y fecha de ingreso en <b>Perfil > Mi Salario y Proyecciones</b> para calcular tu liquidación.' };
            const compDays = r2(rawSal.vacDaysCompensated ?? rawSal.vacDaysComp ?? 0);
            const salaryConf = {
                ...rawSal,
                _combinedVacDays: true,
                vacDaysComp: compDays,
                vacDaysTaken: r2((rawSal.vacDaysTaken || 0) + compDays)
            };
            const m = calculateLaborMetrics(salaryConf, now);
            const totalLiq = r2((m.liqPrima || 0) + (m.liqCesantias || 0) + (m.liqIntereses || 0) + (m.liqVacaciones || 0));
            return {
                title: 'Tu Liquidación Causada a Hoy',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Si hoy cerraras contrato, tus prestaciones proporcionales acumuladas suman <strong style="color:var(--positive);">${fmt(totalLiq)}</strong>:<br><br>` +
                    `• <b>Prima proporcional (${m.daysSemester}d):</b> ${fmt(m.liqPrima || 0)}<br>` +
                    `• <b>Cesantías (${m.daysYear}d):</b> ${fmt(m.liqCesantias || 0)}<br>` +
                    `• <b>Intereses de cesantías:</b> ${fmt(m.liqIntereses || 0)}<br>` +
                    `• <b>Vacaciones pendientes (${r2(m.vacDaysPending || 0)}d):</b> ${fmt(m.liqVacaciones || 0)}` +
                    renderTip('Este valor excluye el sueldo de los días trabajados del mes actual y posibles indemnizaciones.')
            };
        }

        if (q.includes('nomina') || q.includes('sueldo') || q.includes('salario') || q.includes('cuanto gano')) {
            const salaryConf = safeParseLocal('myFinancesSalary', null);
            if (!salaryConf || typeof calculateLaborMetrics !== 'function') return { title: 'Sin datos de nómina', answer: 'Configura tu salario en <b>Perfil > Mi Salario y Proyecciones</b>.' };
            const m = calculateLaborMetrics(salaryConf, now);
            const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(monthId, salaryConf, m) : null;
            const totalDevengado = r2((m.basic || 0) + (m.nonSalary || 0) + (m.effectiveTransport || 0));
            const totalDeductions = Math.max(0, r2(totalDevengado - (m.net || 0)));
            const advLine = (pSt && pSt.advancesTotal > 0)
                ? `<br>• <b>Anticipos de este mes:</b> <span style="color:var(--negative);">-${fmt(pSt.advancesTotal)}</span> → <b>Restante por recibir:</b> <strong style="color:var(--positive);">${fmt(pSt.netAfterAdvances)}</strong>`
                : '';
            return {
                title: 'Tu Resumen de Nómina',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> • <b>Total devengado (antes de descuentos):</b> ${fmt(totalDevengado)}<br>• <b>Descuentos de ley y libranzas:</b> -${fmt(totalDeductions)}<br>• <b>Salario neto base mensual:</b> <strong style="color:var(--positive);">${fmt(m.net)}</strong>${advLine}${renderTip('Organiza siempre tu presupuesto mensual usando tu salario neto, nunca el bruto.')}`
            };
        }

        if (q.includes('4x1000') || q.includes('4 x 1000') || q.includes('gravamen') || q.includes('gmf')) {
            const bankAccs = data.customAccounts.filter(a => a.category === 'asset' && a.id !== 'Efectivo' && !a.id.startsWith('CxC_') && a.accountSubType !== 'cash');
            const uvtVal = r2((typeof getTaxParams === 'function' ? getTaxParams().uvt : 52374) || 52374);
            const cap350 = r2(350 * uvtVal);
            const cap65 = r2(65 * uvtVal);
            const exemptAcc = bankAccs.find(a => a.gmfExempt);
            let exemptLine = '';
            if (exemptAcc && typeof getGmfAccountInfo === 'function' && typeof getMonthlyGmfUsedOutflows === 'function') {
                const info = getGmfAccountInfo(exemptAcc);
                const used = getMonthlyGmfUsedOutflows(exemptAcc.id, monthId);
                const remCap = Math.max(0, r2((info.monthlyCapCop || cap350) - used));
                exemptLine = `<br><br>• <b>Tu cuenta exenta activa:</b> <b>${cleanLabel(exemptAcc.name)}</b> (te quedan <strong style="color:var(--positive);">${fmt(remCap)}</strong> libres de 4x1000 este mes).`;
            }
            return {
                title: 'Cómo evitar pagar el 4x1000',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> El 4x1000 te cobra $4 por cada $1.000 que mueves (0,4%). Actualmente tienes <b>${bankAccs.length} cuenta(s) financiera(s)</b> registradas.<br><br>En Colombia puedes marcar <b>1 cuenta de ahorros</b> exenta hasta <b>350 UVT/mes</b> (${fmt(cap350)}), y billeteras de bajo monto tienen exención propia hasta <b>65 UVT/mes</b> (${fmt(cap65)}).${exemptLine}${renderTip('Concentra tus pagos grandes y transferencias en tu cuenta exenta para no regalar ese 0,4%.')}`
            };
        }
        // ==========================================
        // BLOQUE 4: AHORROS, INVERSIONES, FONDO EMERGENCIA Y LIQUIDEZ
        // ==========================================

        if (q.includes('fondo de emergencia') || q.includes('emergencia') || q.includes('supervivencia') || q.includes('cuantos meses puedo vivir')) {
            let liquid = 0;
            data.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_') && !a.excludeFromLiquidity).forEach(a => { liquid = r2(liquid + r2(balances[a.id] || 0)); });
            const pocketSum = r2((data.pockets || []).reduce((s, p) => s + r2((p.principal || 0) + (p.yields || 0)), 0));
            const totalReserve = r2(Math.max(0, liquid) + pocketSum);

            let monthExp = 0;
            if (typeof getMonthlyFlow === 'function') {
                monthExp = getMonthlyFlow(monthId, false).exp;
            } else {
                (data.transactions || []).forEach(t => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending' || txMonthId(t) !== monthId) return;
                    if (isRefundTx(t)) monthExp = r2(monthExp - r2(t.amount));
                    else if (t.type === 'expense') monthExp = r2(monthExp + r2(t.amount));
                });
                monthExp = Math.max(0, monthExp);
            }

            if (monthExp <= 0) {
                return { title: 'Tu Fondo de Emergencia', answer: `Hoy tienes <b>${fmt(totalReserve)}</b> disponibles entre tus cuentas positivas y bolsillos. Registra tus gastos del mes para calcular cuántos meses de tranquilidad te cubre ese respaldo.` };
            }

            const monthsCovered = (totalReserve / monthExp).toFixed(1);
            return {
                title: 'Tu Colchón de Emergencia',
                answer: `<span style="color:var(--chart);">${SVG.chart}</span> Si hoy dejaras de recibir ingresos, con tus <b>${fmt(totalReserve)}</b> actuales (cuentas + bolsillos) y tu ritmo de gasto de ${fmt(monthExp)}/mes, podrías cubrir tus gastos durante <b>${monthsCovered} meses</b>.${renderTip('Un buen colchón de emergencia cubre entre 3 y 6 meses de gastos básicos, evitando que tengas que endeudarte ante un imprevisto.')}`
            };
        }

        if (q.includes('donde tengo mi plata') || q.includes('mis cuentas') || q.includes('en cada cuenta') || q.includes('liquidez')) {
            const assets = data.customAccounts
                .filter(a => a.category === 'asset' && !a.id.startsWith('CxC_'))
                .map(a => ({ name: cleanLabel(a.name), bal: r2(balances[a.id] || 0) }))
                .sort((a, b) => b.bal - a.bal);

            if (assets.length === 0) return { title: 'Sin cuentas', answer: 'No tienes cuentas de activo registradas.' };

            const list = assets.map(a => `• <b>${a.name}</b>: <strong style="color:${a.bal >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(a.bal)}</strong>`).join('<br>');
            const overdraft = assets.find(a => a.bal < 0);
            const warnNote = overdraft
                ? renderTip(`Ojo: Tu cuenta ${overdraft.name} tiene saldo negativo (${fmt(overdraft.bal)}), lo que resta plata disponible al total de tu billetera.`)
                : renderTip('Esta es tu plata líquida: dinero que tienes a la mano para usar o transferir de inmediato.');

            return { title: 'Dónde está tu plata hoy', answer: `<span style="color:var(--accent);">${SVG.info}</span> Así está repartido tu dinero entre tus cuentas:<br><br>${list}${warnNote}` };
        }

        if (q.includes('bolsillo') || q.includes('ahorr') || q.includes('metas') || q.includes('alcancia') || q.includes('guardado')) {
            const pockets = data.pockets || [];
            let cdtInfo = { cantidadActivos: 0, capitalTotal: 0, rendimientoCausadoTotal: 0 };
            if (typeof getCDTPortfolioInsights === 'function') cdtInfo = getCDTPortfolioInsights();

            let totalPockets = 0, pocketList = '';
            pockets.forEach(p => {
                const s = r2((p.principal || 0) + (p.yields || 0));
                if (s > 0) {
                    totalPockets = r2(totalPockets + s);
                    const goal = r2(p.goal || p.goalAmount || 0);
                    const goalText = goal > 0 ? ` de ${fmt(goal)} (${Math.min(100, Math.round((s / goal) * 100))}%)` : '';
                    pocketList += `• <b>${cleanLabel(p.name)}</b>: ${fmt(s)}${goalText}<br>`;
                }
            });

            let totalInv = cdtInfo.capitalTotal + cdtInfo.rendimientoCausadoTotal;
            const grandTotal = r2(totalPockets + totalInv);

            if (grandTotal === 0) {
                return {
                    title: 'Ahorros en $0',
                    answer: `Tus bolsillos e inversiones están en <b>$ 0,00</b> en este momento.${renderTip('Separar aunque sea un monto pequeño apenas recibes ingresos evita que te lo gastes sin darte cuenta.')}`
                };
            }

            let answerHtml = `<span style="color:var(--positive);">${SVG.ok}</span> ${nameTag}llevas <strong style="color:var(--positive);">${fmt(grandTotal)}</strong> guardados en total`;
            if (totalPockets > 0) answerHtml += `:<br><br><b>En tus bolsillos (${fmt(totalPockets)}):</b><br>${pocketList}`;
            else answerHtml += `.`;
            if (totalInv > 0) answerHtml += `<br><b>En inversiones / CDTs:</b> ${fmt(totalInv)} adicionales generando rendimientos.`;
            answerHtml += renderTip('El dinero en bolsillos está protegido: Lumen no lo cuenta como plata de bolsillo para gastos diarios.');

            return { title: 'Tus Ahorros Protegidos', answer: answerHtml };
        }

        // ==========================================
        // BLOQUE 5: DEUDAS, TARJETAS, BNPL Y COBROS
        // ==========================================

        const isBridgeHelpTop = /\b(prestar|preste|prestando|prestamo\s+de)\s+(?:(?:mi|una|la|el|un|su)\s+)?(?:cupo\s+de\s+)?(tarjeta|tc|cupo|addi|sistecredito|credito)\b/.test(q)
            || q.includes('cupo prestado')
            || q.includes('tarjeta prestada')
            || q.includes('addi prestado');

        if (isBridgeHelpTop) {
            const summary = typeof getAllActiveReceivablesSummary === 'function'
                ? getAllActiveReceivablesSummary(snap, now)
                : null;
            const activeBridges = summary ? summary.items.filter(it => it.bridgeInfo?.hasActiveBridge) : [];
            const activeBlock = activeBridges.length > 0
                ? `<br><br><b>Cupos o tarjetas prestadas vigentes (${activeBridges.length}):</b><br>` + activeBridges.map(it => {
                    const b = it.bridgeInfo;
                    const modeLbl = b.defaultRepaymentMode === 'direct_to_lender' ? 'Paga directo' : 'Te transfiere';
                    const waiveLbl = b.anyWaiveInterest ? ' • Solo capital' : '';
                    const riskTag = b.isUrgentCreditRisk ? ` • <b style="color:var(--negative);">Verifica pago pronto</b>` : '';
                    return `• <b>${esc(it.name)}</b> (${esc(b.primaryLiabilityName)}): ${fmt(it.balance)} <small style="color:var(--text-muted);">(${esc(b.installmentsProgressLabel)} • Próx.: ${fmt(b.suggestedCollectAmount)} • ${modeLbl}${waiveLbl}${riskTag})</small>`;
                }).join('<br>')
                : '';

            return {
                title: 'Prestar Tarjeta, Cupo Rotativo o Crédito',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Puedes registrarlo por dos vías conectadas (Patrimonio Neto $0 y $0 gasto personal):<br><br>• <b>Desde A Favor (Por Cobrar):</b> abre <b>+ Registrar Deuda a Favor</b> y en <i>¿De dónde salió el dinero?</i> elige tu <b>Cupo Rotativo / BNPL</b>, <b>Tarjeta de Crédito</b> o <b>Préstamo</b>. Ahí defines cuotas, fianza, si paga directo o te transfiere y (en TC con intereses) si cobras <b>solo el capital</b>.<br>• <b>Desde el botón +:</b> registra el gasto con tu Tarjeta o Cupo, activa <b>Compartido</b> y toca <b>100%</b>.${activeBlock}${renderTip('Ojo con la DIAN: prestar una Tarjeta de Crédito suma a tu tope de Consumos TC (1.400 UVT) aunque te paguen directo; y si te pasan la plata a tu cuenta bancaria, suma a tu tope de Consignaciones.')}`
            };
        }

        if (q.includes('addi') || q.includes('sistecredito') || q.includes('bnpl') || q.includes('microcredito')) {
            const bnplAccs = data.customAccounts.filter(a => /addi|sistecredito|kueski|su\+|lulo/i.test(a.name));
            const bnplTxs = (data.transactions || []).filter(t => !t.isDeleted && !isCompanionTx(t) && txMonthId(t) === monthId && /addi|sistecredito/i.test(`${t.description} ${t.category} ${t.account}`));

            let msg = '';
            if (bnplAccs.length > 0) {
                msg += bnplAccs.map(a => `• <b>${cleanLabel(a.name)}</b>: Saldo pendiente de <b>${fmt(Math.abs(r2(balances[a.id] || 0)))}</b>`).join('<br>') + '<br><br>';
            }
            if (bnplTxs.length > 0) {
                const sumTx = r2(bnplTxs.reduce((s, t) => s + r2(t.amount), 0));
                const movLbl = bnplTxs.length === 1 ? '1 movimiento asociado' : `${bnplTxs.length} movimientos asociados`;
                msg += `Este mes registras <b>${movLbl}</b> por <b>${fmt(sumTx)}</b>.`;
            }
            if (!msg) return { title: 'Sin registros en Cupos / BNPL', answer: 'No encontré cuentas ni compras activas en cupos rotativos o BNPL en este periodo.' };
            return {
                title: 'Radar de compras a cuotas sin tarjeta',
                answer: `<span style="color:var(--accent);">${SVG.card}</span> ${msg}${renderTip('Aunque estas plataformas dividen compras pequeñas, juntar varias al tiempo puede apretar tu flujo quincenal.')}`
            };
        }

        if (q.includes('cuando corta') || q.includes('proximo corte') || q.includes('fecha de pago') || q.includes('cuando pago tarjeta') || q.includes('vencimiento')) {
            const cards = data.customAccounts.filter(a => a.category === 'credit_card');
            if (cards.length === 0) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };

            const cleanNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const y = cleanNow.getFullYear();
            const m = cleanNow.getMonth();
            const daysInCurr = new Date(y, m + 1, 0).getDate();
            const list = cards.map(c => {
                const cut = Math.max(1, Math.min(31, Number(c.cutoffDay) || 1));
                const pay = Math.max(1, Math.min(31, Number(c.paymentDay || c.payDay) || 15));
                const cutThisM = Math.min(cut, daysInCurr);
                const nextCut = cleanNow.getDate() <= cutThisM
                    ? new Date(y, m, cutThisM)
                    : new Date(y, m + 1, Math.min(cut, new Date(y, m + 2, 0).getDate()));
                const daysToCut = Math.max(0, Math.round((nextCut - cleanNow) / 86400000));
                const whenTxt = daysToCut === 0 ? 'hoy' : `en ${daysToCut} día${daysToCut === 1 ? '' : 's'}`;
                return `• <b>${cleanLabel(c.name)}</b>: Corta el día <b>${cut}</b> (${whenTxt}) y tu fecha límite de pago es el <b>${pay}</b>.`;
            }).join('<br>');

            return {
                title: 'Calendario de Cortes y Pagos',
                answer: `<span style="color:var(--accent);">${SVG.card}</span> Estas son las fechas clave de tus tarjetas:<br><br>${list}<br><br><b>¿Qué significa cada fecha?</b> El <b>corte</b> es el día que el banco cierra la cuenta del mes; la <b>fecha de pago</b> es tu plazo máximo para pagar sin mora.${renderTip('Si compras justo al día siguiente del corte, ganas hasta 45 días para pagar sin intereses (a 1 cuota).')}`
            };
        }

        if (q.includes('termino de pagar') || q.includes('termino pagar') || q.includes('ultima cuota') || q.includes('liquido este mes') || q.includes('libero este mes')) {
            const cards = data.customAccounts.filter(a => a.category === 'credit_card');
            const debts = data.customAccounts.filter(a => a.category === 'debt');
            const fullFinishing = [], lastQuotas = [], debtsFinishing = [];

            cards.forEach(c => {
                const bal = r2(balances[c.id] || 0);
                if (bal <= 0) return;
                const pend = typeof getPendingCardPurchases === 'function' ? getPendingCardPurchases(c.id) : [];
                const est = typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(c, bal, now) : { deferredQuota: 0, initialQuotaApplied: 0 };
                if (bal <= r2(est.deferredQuota + est.initialQuotaApplied) + 1) {
                    fullFinishing.push(`• <b>${cleanLabel(c.name)}</b>: queda completamente en ceros pagando <b>${fmt(bal)}</b>.`);
                } else {
                    const last = pend.filter(p => p.remainingInstallments === 1);
                    if (last.length > 0) {
                        const sumL = r2(last.reduce((s, p) => s + p.nextQuota, 0));
                        lastQuotas.push(`• <b>${cleanLabel(c.name)}</b>: terminas ${last.length} compra(s) por <b>${fmt(sumL)}</b>.`);
                    }
                }
            });

            debts.forEach(d => {
                const bal = r2(balances[d.id] || 0);
                if (bal <= 0) return;
                if (d.debtType !== 'revolving' && Math.max(0, (d.debtTotalQuotes || 1) - (d.debtPaidQuotes || 0)) === 1) {
                    debtsFinishing.push(`• <b>${cleanLabel(d.name)}</b>: última cuota por <b>${fmt(bal)}</b>.`);
                }
                if (typeof getPendingRevolvingPurchases === 'function') {
                    const lastRev = getPendingRevolvingPurchases(d.id).filter(p => p.remainingInstallments === 1);
                    if (lastRev.length > 0) {
                        const sumR = r2(lastRev.reduce((s, p) => s + p.nextQuota, 0));
                        lastQuotas.push(`• <b>${cleanLabel(d.name)}</b>: terminas ${lastRev.length} compra(s) por <b>${fmt(sumR)}</b>.`);
                    }
                }
            });

            if (fullFinishing.length === 0 && lastQuotas.length === 0 && debtsFinishing.length === 0) {
                return {
                    title: 'Ninguna obligación cierra en $0 este mes',
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> ${nameTag}revisé tus cuotas activas y ninguna termina por completo este mes con el pago normal.`
                };
            }

            let parts = [];
            if (fullFinishing.length > 0) parts.push(`<b>Tarjetas que dejas en $0:</b><br>${fullFinishing.join('<br>')}`);
            if (lastQuotas.length > 0) parts.push(`<b>Compras en su última cuota:</b><br>${lastQuotas.join('<br>')}`);
            if (debtsFinishing.length > 0) parts.push(`<b>Créditos en su última cuota:</b><br>${debtsFinishing.join('<br>')}`);

            return {
                title: 'Lo que terminas de pagar este mes',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Buenas noticias! Al pagar estas cuotas este mes, liberas ese dinero para los meses siguientes:<br><br>${parts.join('<br><br>')}`
            };
        }

        if (q.includes('con que tarjeta') || q.includes('tarjeta me conviene') || q.includes('mejor tarjeta') || ((q.includes('que tarjeta') || q.includes('cual tarjeta')) && (q.includes('pago') || q.includes('pagar') || q.includes('usar') || q.includes('comprar')))) {
            if (typeof evaluateBestCreditCardForPurchase === 'function') {
                const evalRes = evaluateBestCreditCardForPurchase(extAmt, 1, now);
                if (!evalRes.bestCard) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };
                const best = evalRes.bestCard;
                if (!best.hasEnoughCredit && extAmt > 0) {
                    return {
                        title: 'Cupo insuficiente',
                        answer: `<span style="color:var(--negative);">${SVG.warn}</span> Ninguna tarjeta cubre <b>${fmt(extAmt)}</b>. La de mayor cupo libre es <b>${cleanLabel(best.name)}</b> (${fmt(best.available)}).`
                    };
                }

                const detailBullets = (best.reasons || [])
                    .map(r => `• ${esc(String(r || '').replace(/\(corte en (\d+)d\)/i, '(tu próximo corte es en $1 días)'))}`)
                    .join('<br>');
                const cupoLine = (typeof best.available === 'number' && best.available > 0)
                    ? `<br>• <b>Cupo libre:</b> Tienes <strong style="color:var(--positive);">${fmt(best.available)}</strong> disponibles.`
                    : '';

                const safeBestName = cleanLabel(best.name);
                const safePayDate = esc(best.payDateStr);
                return {
                    title: `Mejor opción hoy: ${safeBestName}`,
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> ${nameTag}si vas a pagar con tarjeta hoy${extAmt > 0 ? ` por <b>${fmt(extAmt)}</b>` : ''}, tu mejor jugada es <b>${safeBestName}</b> porque es la que más tiempo te da antes de tener que pagarla:<br><br>${detailBullets}${cupoLine}<br><br><b>¿Por qué te conviene?</b> Como su fecha de corte aún está lejos, lo que compres hoy no entra en el cobro inmediato, sino hasta el extracto del próximo ciclo (${safePayDate}).${renderTip(`Si la pasas a 1 sola cuota y pagas antes del ${safePayDate}, usas el dinero del banco sin pagar un solo peso de interés.`)}`
                };
            }
        }

        if (q.includes('plan de salida') || q.includes('salir de deuda') || q.includes('estrategia') || q.includes('pagar mis deudas') || q.includes('avalancha') || q.includes('bola de nieve')) {
            const debts = data.customAccounts.filter(a => (a.category === 'debt' || a.category === 'credit_card') && r2(balances[a.id] || 0) > 0);
            if (debts.length === 0) return { title: '¡Libre de deudas!', answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes saldos pendientes en tarjetas ni créditos. ¡Disfruta esa tranquilidad!` };
            const totalDebt = r2(debts.reduce((s, d) => s + Math.abs(r2(balances[d.id] || 0)), 0));
            const avalanche = [...debts].sort((a, b) => getDebtMonthlyRateDec(b) - getDebtMonthlyRateDec(a) || Math.abs(r2(balances[b.id] || 0)) - Math.abs(r2(balances[a.id] || 0)))[0];
            const snowball = [...debts].sort((a, b) => Math.abs(r2(balances[a.id] || 0)) - Math.abs(r2(balances[b.id] || 0)))[0];

            return {
                title: 'Tu Plan Estratégico de Deudas',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Tienes <b>${fmt(totalDebt)}</b> en deuda total. Te propongo dos caminos probados para salir de ellas (pagando el mínimo en todas y poniendo cualquier extra en una sola):<br><br>• <b>Camino 1 — Avalancha (Ahorras más plata):</b> Ataca primero <b>${cleanLabel(avalanche.name)}</b> porque es la que más intereses te cobra.<br>• <b>Camino 2 — Bola de Nieve (Ves resultados rápido):</b> Liquida primero <b>${cleanLabel(snowball.name)}</b> porque tiene el saldo más pequeño (${fmt(Math.abs(r2(balances[snowball.id] || 0)))}).${renderTip('Abre Plan Salida de Deudas en el menú lateral para simular cuánto abonar y ver tu fecha exacta de libertad.')}`
            };
        }

        if (q.includes('me debe') || q.includes('por cobrar') || q.includes('me deben') || q.includes('deudas a favor') || q.includes('dinero a favor') || q.includes('incobrable') || q.includes('condonar')) {
            const isWriteOffQuery = q.includes('incobrable') || q.includes('condonar');
            const summary = typeof getAllActiveReceivablesSummary === 'function'
                ? getAllActiveReceivablesSummary(snap, now)
                : null;

            if (isWriteOffQuery && (!summary || summary.activeCount === 0)) {
                return {
                    title: 'Cómo condonar una deuda incobrable',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Actualmente no tienes saldos pendientes en <b>A Favor (Por Cobrar)</b>.<br><br>Cuando una deuda no se vaya a recuperar, entra a <b>Menú lateral › Deudas y Cobros › A Favor (Por Cobrar)</b> y toca <b>Condonar</b>: el saldo quedará en $ 0,00 sin fingir entradas en tus bancos ni alterar tus topes DIAN.`
                };
            }

            const activeItems = summary
                ? summary.items
                : data.customAccounts
                    .filter(a => a.id.startsWith('CxC_') && r2(balances[a.id] || 0) > 0)
                    .map(a => ({
                        id: a.id,
                        name: cleanRawLabel(a.name).replace(/^Me debe:\s*/i, ''),
                        balance: r2(balances[a.id] || 0),
                        originSubtitle: 'Por cobrar',
                        dueInfo: { hasDueDate: false, label: '', tone: 'muted' }
                    }));

            if (activeItems.length === 0) {
                return {
                    title: 'A paz y salvo',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Nadie te debe plata pendiente en este momento dentro de Lumen.`
                };
            }

            const ignoreDebtorTokens = new Set(['quien', 'cuanto', 'me', 'debe', 'deben', 'por', 'cobrar', 'plata', 'dinero', 'favor', 'deuda', 'deudas']);
            const matchedDebtor = activeItems.find(it => {
                const tokens = normalizeText(it.name).split(/\s+/).filter(w => w.length >= 3 && !ignoreDebtorTokens.has(w));
                return tokens.some(w => q.includes(w));
            });

            if (matchedDebtor && !q.includes('quien me debe') && !q.includes('quienes me deben')) {
                const dueExtra = matchedDebtor.dueInfo?.hasDueDate
                    ? `<br>• <b>Estado de fecha:</b> ${esc(matchedDebtor.dueInfo.label)}`
                    : '';
                let bridgeExtra = '';
                if (matchedDebtor.bridgeInfo?.hasActiveBridge) {
                    const b = matchedDebtor.bridgeInfo;
                    const intNote = b.anyWaiveInterest && b.nextBankInterestTotal > 0
                        ? ` (solo capital; tú asumes ~${fmt(b.nextBankInterestTotal)} de interés en TC)`
                        : (b.nextDebtorInterestTotal > 0 ? ` (incluye ${fmt(b.nextDebtorInterestTotal)} de interés est.)` : '');
                    bridgeExtra = `<br>• <b>Próximo pago en ${esc(b.primaryLiabilityName)}:</b> ${fmt(b.suggestedCollectAmount)}${intNote}`;
                    if (b.isUrgentCreditRisk) {
                        bridgeExtra += `<br>• <b style="color:var(--negative);">Escudo DataCrédito:</b> vence muy pronto a tu nombre; confirma que realice el pago.`;
                    }
                }
                return {
                    title: `Saldo por cobrar: ${esc(matchedDebtor.name)}`,
                    answer: `<span style="color:var(--positive);">${SVG.info}</span> <b>${esc(matchedDebtor.name)}</b> tiene un saldo pendiente contigo de <strong style="color:var(--positive);">${fmt(matchedDebtor.balance)}</strong>:<br><br>• <b>Origen:</b> ${esc(matchedDebtor.originSubtitle)}${bridgeExtra}${dueExtra}${renderTip('Al tocar Cobrar puedes elegir si pagó directo a la entidad (sin tocar tus bancos ni Consignaciones DIAN) o si te transfirió a tu cuenta.')}`
                };
            }

            const totalRecv = summary ? summary.totalReceivable : r2(activeItems.reduce((s, it) => s + it.balance, 0));
            const listHtml = activeItems.map(it => {
                let dueTag = '';
                if (it.dueInfo?.hasDueDate) {
                    const dueColor = it.dueInfo.tone === 'danger'
                        ? 'var(--negative)'
                        : (it.dueInfo.tone === 'warn' ? '#d97706' : 'var(--text-muted)');
                    dueTag = ` • <span style="color:${dueColor}; font-weight:700;">${esc(it.dueInfo.label)}</span>`;
                }
                return `• <b>${esc(it.name)}</b>: ${fmt(it.balance)} <small style="color:var(--text-muted);">(${esc(it.originSubtitle)}${dueTag})</small>`;
            }).join('<br>');

            const pureLoans = summary ? Math.max(0, r2((summary.totalPendingLoans || 0) - (summary.totalPendingBridge || 0))) : 0;
            const bridgeTotal = summary ? r2(summary.totalPendingBridge || 0) : 0;
            const salesTotal = summary ? r2(summary.totalPendingSales || 0) : 0;
            const compParts = [];
            if (salesTotal > 0.01) compParts.push(`• <b>Ventas al cobro:</b> ${fmt(salesTotal)} (suman a tus ingresos al cobrar)`);
            if (bridgeTotal > 0.01) compParts.push(`• <b>Cupos / Tarjetas prestadas:</b> ${fmt(bridgeTotal)} (respaldan pasivos a tu nombre)`);
            if (pureLoans > 0.01) compParts.push(`• <b>Préstamos propios / Compartidos:</b> ${fmt(pureLoans)} (recuperan liquidez)`);
            const compositionHtml = compParts.length > 1
                ? `<br>${compParts.join('<br>')}<br>`
                : (salesTotal > 0.01
                    ? `<br><small style="color:var(--text-muted);">Corresponden a ventas o servicios causados en tu Patrimonio; sumarán a tus ingresos reales del mes cuando registres el cobro.</small><br>`
                    : '');

            const tipMsg = isWriteOffQuery
                ? 'Para cerrar una deuda que no recuperarás sin afectar tus bancos, entra a A Favor (Por Cobrar) y toca el botón Condonar en la tarjeta del deudor.'
                : (bridgeTotal > 0.01
                    ? 'En cupos o tarjetas prestadas, toca Cobrar para registrar en 1 toque si la persona pagó directo a la entidad o si el dinero entró a tu cuenta.'
                    : 'En A Favor (Por Cobrar) tienes botones de 1 toque para Cobrar (total o parcial), enviar un recordatorio natural o Condonar saldos incobrables.');

            return {
                title: 'Plata tuya por cobrar',
                answer: `<span style="color:var(--positive);">${SVG.info}</span> Tienes <strong style="color:var(--positive);">${fmt(totalRecv)}</strong> pendientes por cobrar:<br>${compositionHtml}<br>${listHtml}${renderTip(tipMsg)}`
            };
        }

        // ==========================================
        // BLOQUE 6: DIAGNÓSTICOS DE GASTOS, PATRIMONIO Y COMPORTAMIENTO
        // ==========================================

        if (q.includes('hormiga') || q.includes('gastos pequenos') || q.includes('gastos chiquitos')) {
            const antThreshold = 35000;
            let antCount = 0;
            let totalAnt = 0;
            let topItemLine = '';

            if (typeof computeAntExpensesAndSubHikes === 'function') {
                const antData = computeAntExpensesAndSubHikes(monthId, antThreshold);
                antCount = antData.antCount;
                totalAnt = antData.totalAntSpend;
                if (antData.topAntItems && antData.topAntItems.length > 0) {
                    const top = antData.topAntItems[0];
                    topItemLine = `<br>• <b>Más frecuente:</b> <b>${esc(top.label)}</b> (${top.count}x • ${fmt(top.total)}).`;
                }
            } else {
                const antTxs = (data.transactions || []).filter(t =>
                    !t.isDeleted && !t.isAdjustment && !t.isTripIsolated && !isCompanionTx(t) &&
                    txMonthId(t) === monthId && t.type === 'expense' && t.status !== 'pending' &&
                    !(typeof isTxFixedExpense === 'function' && isTxFixedExpense(t)) &&
                    r2(t.amount) > 0 && r2(t.amount) <= antThreshold
                );
                antCount = antTxs.length;
                totalAnt = r2(antTxs.reduce((s, t) => s + r2(t.amount), 0));
            }

            if (antCount === 0) {
                return { title: 'Cero gasto hormiga', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Excelente control! No tienes gastos variables pequeños (de ${fmt(antThreshold)} o menos) registrados este mes.` };
            }

            return {
                title: 'Radar de Gasto Hormiga',
                answer: `<span style="color:var(--warning);">${SVG.warn}</span> Los gastos hormiga son compras variables pequeñas del día a día (sin contar gastos fijos) que parecen inofensivas pero suman bastante.<br><br>Este mes llevas <b>${antCount} compras</b> de ${fmt(antThreshold)} o menos, que juntas ya suman <strong style="color:var(--negative);">${fmt(totalAnt)}</strong> (${fmt(r2(totalAnt * 12))} proyectados al año).${topItemLine}${renderTip(`Si recortas a la mitad esos antojos diarios, liberarías ${fmt(r2(totalAnt / 2))} al mes para tus metas.`)}`
            };
        }

        if (q.includes('mes pasado') || q.includes('mes anterior') || q.includes('compare') || q.includes('comparado')) {
            const [currY, currM] = monthId.split('-').map(Number);
            const prevY = currM === 1 ? currY - 1 : currY;
            const prevM = currM === 1 ? 12 : currM - 1;
            const prevMonthId = `${prevY}-${String(prevM).padStart(2, '0')}`;
            const currProg = getCycleProgress(monthId, now);
            const prevProg = getCycleProgress(prevMonthId, now);
            const elapsedDays = currProg.elapsedDays;

            let currSpent = 0, prevSpent = 0;
            (data.transactions || []).forEach(t => {
                if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending') return;
                const txM = txMonthId(t);
                if (txM !== monthId && txM !== prevMonthId) return;
                const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, now) : new Date(t.id);
                const cleanTxDt = new Date(effDt.getFullYear(), effDt.getMonth(), effDt.getDate());
                const refStart = txM === monthId ? currProg.cycleStart : prevProg.cycleStart;
                const dayOffset = Math.floor((cleanTxDt - refStart) / 86400000) + 1;
                if (dayOffset < 1 || dayOffset > elapsedDays) return;
                const amt = r2(t.amount);
                if (t.type === 'expense') {
                    if (txM === monthId) currSpent = r2(currSpent + amt);
                    else prevSpent = r2(prevSpent + amt);
                } else if (isRefundTx(t)) {
                    if (txM === monthId) currSpent = r2(currSpent - amt);
                    else prevSpent = r2(prevSpent - amt);
                }
            });
            currSpent = Math.max(0, currSpent);
            prevSpent = Math.max(0, prevSpent);

            const diff = r2(currSpent - prevSpent);
            if (prevSpent === 0) {
                return { title: 'Sin historial previo', answer: `No hay gastos registrados en los primeros ${elapsedDays} días del ciclo anterior para hacer una comparación justa.` };
            }

            const statusText = diff <= 0
                ? `<span style="color:var(--positive);">${SVG.ok}</span> ¡Vas por buen camino! Has gastado <b>${fmt(Math.abs(diff))} menos</b> que en el mismo tramo del ciclo pasado.`
                : `<span style="color:var(--warning);">${SVG.warn}</span> En este ciclo llevas <b>${fmt(diff)} más</b> gastados que en el mismo tramo del ciclo pasado.`;

            const rangeLabel = currProg.sDay > 1 ? `primeros ${elapsedDays} días` : `del 1 al ${elapsedDays}`;
            return {
                title: `Comparativo (${rangeLabel})`,
                answer: `${statusText}<br><br>• <b>Ciclo actual (${rangeLabel}):</b> ${fmt(currSpent)}<br>• <b>Ciclo anterior (${rangeLabel}):</b> ${fmt(prevSpent)}${renderTip('Comparar exactamente la misma cantidad de días transcurridos evita engañarnos por diferencias de calendario.')}`
            };
        }

        if (q.includes('50 30 20') || q.includes('50/30/20') || q.includes('regla') || q.includes('distribucion de gastos')) {
            const fixedIds = new Set();
            (data.categories?.expense || []).forEach(c => { if (c.isFixed) fixedIds.add(cleanLabel(c.name)); });
            const isFixedCatOrSub = (catName, subName) => {
                if (typeof isTxFixedExpense === 'function') return isTxFixedExpense({ category: catName, subcategory: subName });
                return fixedIds.has(cleanLabel(catName || ''));
            };

            let needs = 0, wants = 0;
            (data.transactions || []).forEach(t => {
                if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== monthId || t.status === 'pending') return;
                const amt = r2(t.amount);
                if (t.type === 'expense') {
                    if (isFixedCatOrSub(t.category, t.subcategory)) needs = r2(needs + amt);
                    else wants = r2(wants + amt);
                } else if (isRefundTx(t)) {
                    if (t.refundCategory && isFixedCatOrSub(t.refundCategory, t.refundSubcategory)) needs = r2(needs - amt);
                    else wants = r2(wants - amt);
                }
            });
            needs = Math.max(0, needs);
            wants = Math.max(0, wants);
            const total = r2(needs + wants);

            if (total === 0) return { title: 'Sin gastos aún', answer: 'Registra tus gastos del mes para mostrarte cómo se reparten según la regla 50/30/20.' };

            const pNeeds = Math.round((needs / total) * 100);
            const pWants = 100 - pNeeds;
            return {
                title: 'Tu Proporción de Gasto (Regla 50/30/20)',
                answer: `<span style="color:var(--chart);">${SVG.chart}</span> Esta regla sugiere dividir tus ingresos así: 50% en necesidades básicas, 30% en gustos y 20% en ahorro/deudas.<br><br>De lo que has gastado este mes (<b>${fmt(total)}</b>):<br>• <b>Gastos fijos / esenciales:</b> ${pNeeds}% (${fmt(needs)})<br>• <b>Gastos variables / gustos:</b> ${pWants}% (${fmt(wants)})${renderTip('Si tus gastos fijos pesan demasiado, queda poco margen para ahorrar con holgura.')}`
            };
        }

        if (q.includes('dia de la semana') || q.includes('que dia gasto mas') || q.includes('fines de semana')) {
            const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
            const totals = [0, 0, 0, 0, 0, 0, 0];

            (data.transactions || []).forEach(t => {
                if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== monthId || t.type !== 'expense' || t.status === 'pending') return;
                const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, now) : new Date(t.id);
                totals[effDt.getDay()] = r2(totals[effDt.getDay()] + r2(t.amount));
            });

            const maxVal = Math.max(...totals);
            if (maxVal === 0) return { title: 'Sin datos', answer: 'Aún no hay gastos registrados este mes.' };
            const peakIdx = totals.indexOf(maxVal);

            return {
                title: 'Tu día más gastador de la semana',
                answer: `<span style="color:var(--accent);">${SVG.flame}</span> Revisando tus hábitos de este mes, los <b>${dayNames[peakIdx]}</b> son el día en que más dinero sale de tu cuenta: suman <strong style="color:var(--negative);">${fmt(maxVal)}</strong>.${renderTip('Saber cuál es tu día más vulnerable te permite ponerte un tope antes de salir ese día.')}`
            };
        }

        if (q.includes('comercios') || q.includes('donde compro') || q.includes('mas veces') || q.includes('repetitivos')) {
            const byDesc = {};
            (data.transactions || []).forEach(t => {
                if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== monthId || t.type !== 'expense' || t.status === 'pending') return;
                const key = cleanLabel(t.description || t.category || 'Varios');
                if (!byDesc[key]) byDesc[key] = { count: 0, sum: 0 };
                byDesc[key].count += 1;
                byDesc[key].sum = r2(byDesc[key].sum + r2(t.amount));
            });

            const top3 = Object.entries(byDesc).sort((a, b) => b[1].sum - a[1].sum).slice(0, 3);
            if (top3.length === 0) return { title: 'Sin movimientos', answer: 'No hay gastos registrados este mes.' };

            const list = top3.map(([name, info]) => `• <b>${name}</b>: ${info.count} vez/veces (${fmt(info.sum)})`).join('<br>');
            return {
                title: 'Tus 3 destinos principales del mes',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Estos son los 3 conceptos o comercios donde más se ha concentrado tu dinero:<br><br>${list}${renderTip('Identificar tus compras más repetitivas es la forma más rápida de encontrar dónde ahorrar sin sacrificar calidad de vida.')}`
            };
        }

        if (q.includes('tasa de ahorro') || q.includes('porcentaje de ahorro') || q.includes('cuanto ahorro al mes')) {
            const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, false) : null;
            let inc = flow ? flow.inc : 0;
            let exp = flow ? flow.exp : 0;
            if (!flow) {
                (data.transactions || []).forEach(t => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== monthId || t.status === 'pending') return;
                    if (isRefundTx(t)) { exp = r2(exp - r2(t.amount)); return; }
                    if (t.type === 'income') inc = r2(inc + r2(t.amount));
                    if (t.type === 'expense') exp = r2(exp + r2(t.amount));
                });
                exp = Math.max(0, exp);
            }
            if (inc <= 0) return { title: 'Sin ingresos registrados', answer: 'Registra tus ingresos de este mes para calcular qué porcentaje logras conservar.' };
            const saved = r2(inc - exp);
            const rate = Math.round((saved / inc) * 100);
            return {
                title: 'Tu Tasa de Ahorro del Mes',
                answer: `<span style="color:${rate >= 20 ? 'var(--positive)' : 'var(--warning)'};">${SVG.chart}</span> La tasa de ahorro mide cuántos pesos de cada $100 que ganas se quedan contigo.<br><br>Este mes estás reteniendo el <b>${rate}%</b> de tus ingresos (<b>${fmt(saved)}</b> libres de ${fmt(inc)} que entraron).${renderTip(rate >= 20 ? '¡Excelente! Estás por encima del 20% recomendado para construir tranquilidad financiera.' : 'Intenta acercarte poco a poco al 20% automatizando un pequeño traslado a tus bolsillos apenas te paguen.')}`
            };
        }

        // ==========================================
        // BLOQUE 7: PATRIMONIO, VIAJES, PRESUPUESTO Y BUSCADOR
        // ==========================================

        if (q.includes('patrimonio') || q.includes('balance') || q.includes('riqueza') || q.includes('activos y pasivos')) {
            const cdtVal = typeof getCDTPortfolioInsights === 'function' ? r2(getCDTPortfolioInsights(now).valorActualTotal || 0) : 0;
            const visibleFA = snap.visibleFixedAssetsTotal !== undefined ? snap.visibleFixedAssetsTotal : (snap.fixedAssetsTotal || 0);
            const assetsBalance = r2((snap.assetsTotal || 0) + (snap.cxcTotal || 0) + visibleFA + (snap.pocketsTotal || 0));
            const liab = r2(snap.liabilitiesTotal || 0);
            const nwBalance = snap.netWorth !== undefined ? r2(snap.netWorth) : r2(assetsBalance - liab);
            const nwWithCdt = r2(nwBalance + cdtVal);
            const cdtLine = cdtVal > 0
                ? `<br>• <b>Portafolio CDT / CDAT (aparte del balance):</b> <span style="color:var(--positive);">+${fmt(cdtVal)}</span> → Total con CDTs: <b>${fmt(nwWithCdt)}</b>`
                : '';
            const explainNote = nwWithCdt >= 0
                ? 'Como es positivo, lo que posees supera lo que debes.'
                : 'Que hoy sea negativo es normal si tienes créditos o tarjetas grandes; cada cuota que pagas lo va subiendo.';
            return {
                title: 'Tu Hoja de Balance (Patrimonio Neto)',
                answer: `<span style="color:var(--accent);">${SVG.chart}</span> Si hoy vendieras todo lo que tienes y pagaras todas tus deudas, tu Patrimonio Neto en Hoja de Balance es <b>${fmt(nwBalance)}</b>.<br><br>• <b>Activos en Balance (cuentas, bolsillos y bienes):</b> <span style="color:var(--positive);">${fmt(assetsBalance)}</span><br>• <b>Pasivos (tarjetas y créditos):</b> <span style="color:var(--negative);">${fmt(liab)}</span>${cdtLine}<br><br>${explainNote}`
            };
        }

        if (q.includes('activos fijos') || q.includes('mis bienes') || q.includes('carro') || q.includes('casa')) {
            const fa = (data.fixedAssets || []).filter(f => f.status === 'active');
            if (fa.length === 0) return { title: 'Sin bienes registrados', answer: 'No tienes activos fijos (como vehículo, vivienda o equipos de valor) registrados en Lumen.' };
            let val = 0, purch = 0;
            fa.forEach(a => { val = r2(val + r2(a.currentValue || 0)); purch = r2(purch + r2(a.purchaseValue || 0)); });
            const diff = r2(val - purch);
            const diffLabel = diff >= 0 ? `una valorización de +${fmt(diff)}` : `una depreciación por uso de ${fmt(diff)}`;
            return {
                title: 'Tus Activos Fijos',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tus <b>${fa.length} bienes</b> tienen un valor comercial estimado hoy de <b>${fmt(val)}</b> (presentan ${diffLabel} frente a su valor de compra).`
            };
        }

        if (q.includes('recurrente') || q.includes('suscripcion') || q.includes('gastos fijos') || q.includes('pagos fijos') || q.includes('netflix') || q.includes('spotify') || q.includes('icloud')) {
            const subs = (data.subscriptions || []).filter(s => s.status === 'active');
            if (subs.length === 0) return { title: 'Sin pagos recurrentes activos', answer: 'No tienes pagos recurrentes ni gastos fijos activos en Lumen. Puedes crearlos desde el menú <b>Recurrentes</b> o vinculando una subcategoría en <b>Presupuesto</b>.' };

            let m = 0;
            let unlinkedNonMonthly = 0;
            const mismatchedSubcats = [];

            subs.forEach(s => {
                const eq = typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(s) : r2(s.amount);
                m = r2(m + eq);
                const c = s.cycle || 'monthly';
                const sSub = s.subcategory || 'General';
                if (c !== 'monthly' && c !== 'weekly' && !s.reserveInBudget) {
                    unlinkedNonMonthly++;
                }
                if (s.category && sSub !== 'General') {
                    const catObj = (data.categories?.expense || []).find(cat => cat.name === s.category);
                    const subObj = catObj?.subcategories?.find(sub => sub.name === sSub);
                    if (subObj && (subObj.limit || 0) > 0 && Math.abs((subObj.limit || 0) - eq) > 500 && c === 'monthly') {
                        mismatchedSubcats.push(cleanLabel(sSub));
                    }
                }
            });

            let netIncomeRef = 0;
            const sal = safeParseLocal('myFinancesSalary', null);
            if (sal && Number(sal.basicSalary) > 0 && typeof calculateLaborMetrics === 'function') {
                netIncomeRef = r2(calculateLaborMetrics(sal, now).net || 0);
            }
            if (netIncomeRef <= 0) {
                netIncomeRef = typeof getMonthlyFlow === 'function'
                    ? getMonthlyFlow(monthId, false).inc
                    : r2((data.transactions || [])
                        .filter(t => !t.isDeleted && !isCompanionTx(t) && !isRefundTx(t) && t.type === 'income' && !t.isAdjustment && t.status !== 'pending' && txMonthId(t) === monthId)
                        .reduce((s, t) => s + r2(t.amount), 0));
            }

            const ratioLine = netIncomeRef > 0
                ? `<br><br>Representan el <b>${((m / netIncomeRef) * 100).toFixed(1)}%</b> de tu ingreso neto mensual${(m / netIncomeRef) > 0.35 ? ' <span style="color:var(--negative); font-weight:700;">(carga fija alta, ideal mantenerla bajo el 35%)</span>' : ' <span style="color:var(--positive); font-weight:700;">(nivel saludable)</span>'}.`
                : '';

            let alertsExtra = '';
            if (mismatchedSubcats.length > 0) {
                const subVerb = mismatchedSubcats.length === 1 ? 'alinearla' : 'alinearlas';
                alertsExtra += `<br><br>Detecté <b>${plural(mismatchedSubcats.length, 'subcategoría', 'subcategorías')}</b> con límite distinto al valor de su recurrente (${mismatchedSubcats.slice(0, 3).join(', ')}). Activa <i>Sincronizar con Presupuesto</i> para ${subVerb}.`;
            }
            if (unlinkedNonMonthly > 0) {
                alertsExtra += `<br><br>Tienes <b>${plural(unlinkedNonMonthly, 'cobro periódico', 'cobros periódicos')}</b> sin provisionar mes a mes en Presupuesto.`;
            }

            const recVerb = subs.length === 1 ? 'equivale' : 'equivalen';
            return {
                title: 'Diagnóstico de Pagos Recurrentes',
                answer: `<span style="color:var(--warning);">${SVG.warn}</span> Tienes <b>${plural(subs.length, 'pago recurrente activo', 'pagos recurrentes activos')}</b> que ${recVerb} a <strong style="color:var(--negative);">${fmt(m)} al mes</strong> (<b>${fmt(r2(m * 12))}</b> al año).${ratioLine}${alertsExtra}${renderTip('Vincula cada pago recurrente a su subcategoría de Presupuesto para evitar doble conteo en tu Libre Seguro Hoy y registrar el pago desde cualquiera de los dos lados.')}`
            };
        }

        if (q.includes('falta pagar') || q.includes('pendientes') || q.includes('por pagar')) {
            const pend = (data.transactions || []).filter(t => !t.isDeleted && !isCompanionTx(t) && txMonthId(t) === monthId && t.status === 'pending');
            if (pend.length === 0) return { title: 'Todo al día', answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes recibos ni pagos pendientes registrados este mes.` };
            const tp = r2(pend.reduce((s, t) => s + r2(t.budgetedAmount || t.amount), 0));
            const list = pend.slice(0, 4).map(t => `• <b>${cleanLabel(t.description || t.category)}</b>: ${fmt(r2(t.budgetedAmount || t.amount))}`).join('<br>') +
                (pend.length > 4 ? `<br>• <i>… y ${pend.length - 4} compromiso(s) más</i>` : '');
            return {
                title: 'Radar de Pagos Pendientes',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Aún te faltan <b>${pend.length} compromiso(s)</b> por pagar este mes, que suman <strong style="color:var(--negative);">${fmt(tp)}</strong>:<br><br>${list}${renderTip('Ten presente este valor antes de hacer compras grandes: es dinero que ya tiene dueño.')}`
            };
        }

        if (q.includes('en que se me fue') || q.includes('fugas') || q.includes('mas gaste') || q.includes('gaste mas')) {
            const byCat = {};
            let totalRefunds = 0;
            let rawTot = 0;
            (data.transactions || []).forEach(t => {
                if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending' || txMonthId(t) !== monthId) return;
                const a = r2(t.amount);
                if (t.type === 'expense') {
                    const c = cleanLabel(t.category || 'Otros');
                    byCat[c] = r2((byCat[c] || 0) + a);
                    rawTot = r2(rawTot + a);
                } else if (isRefundTx(t)) {
                    totalRefunds = r2(totalRefunds + a);
                    if (t.refundCategory) {
                        const rc = cleanLabel(t.refundCategory);
                        byCat[rc] = Math.max(0, r2((byCat[rc] || 0) - a));
                    }
                }
            });
            const tot = Math.max(0, r2(rawTot - totalRefunds));
            const sorted = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
            if (tot <= 0 || sorted.length === 0) return { title: 'Mes en ceros', answer: 'Aún no tienes gastos reales registrados este mes.' };
            const top = sorted[0];
            const second = sorted[1];
            const secondLine = second ? `<br>• <b>Segundo lugar:</b> <b>${second[0]}</b> con ${fmt(second[1])} (${Math.round((second[1] / tot) * 100)}%).` : '';
            return {
                title: 'En qué se te ha ido el mes',
                answer: `<span style="color:var(--negative);">${SVG.warn}</span> De los <b>${fmt(tot)}</b> que llevas gastados este mes, tu mayor salida ha sido:<br><br>• <b>Primer lugar:</b> <b>${top[0]}</b> con <strong style="color:var(--negative);">${fmt(top[1])}</strong> (${Math.round((top[1] / tot) * 100)}% de tus gastos).${secondLine}${renderTip(`Bajarle un 15% o 20% a ${top[0]} en lo que queda del mes te dará un respiro inmediato.`)}`
            };
        }

        if (q.includes('como voy') || q.includes('velocidad') || q.includes('presupuesto') || q.includes('cuanto me queda')) {
            const [yrStr, mStr] = monthId.split('-');
            const yr = parseInt(yrStr, 10) || now.getFullYear();
            const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || (now.getMonth() + 1)) - 1));
            const monthElapsedPct = getCycleProgress(monthId, now).elapsedPct;

            let totalLim = 0, totalSpent = 0, totalRefunds = 0;
            const categoryLimits = {};
            const categorySpent = {};

            (data.categories?.expense || []).forEach(c => {
                if (typeof getCategoryLimitForMonth === 'function') {
                    const lim = getCategoryLimitForMonth(c, mIdx, yr);
                    totalLim = r2(totalLim + lim);
                    if (lim > 0) categoryLimits[cleanLabel(c.name)] = lim;
                }
            });

            (data.transactions || []).forEach(t => {
                if (t.isDeleted || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== monthId || t.isAdjustment || t.status === 'pending') return;
                const amt = r2(t.amount);
                if (t.type === 'expense') {
                    totalSpent = r2(totalSpent + amt);
                    const catName = cleanLabel(t.category || 'Otros');
                    categorySpent[catName] = r2((categorySpent[catName] || 0) + amt);
                } else if (isRefundTx(t)) {
                    totalRefunds = r2(totalRefunds + amt);
                    if (t.refundCategory) {
                        const refCat = cleanLabel(t.refundCategory);
                        categorySpent[refCat] = Math.max(0, r2((categorySpent[refCat] || 0) - amt));
                    }
                }
            });
            totalSpent = Math.max(0, r2(totalSpent - totalRefunds));

            if (totalLim <= 0) {
                return {
                    title: 'Sin topes definidos',
                    answer: `<span style="color:var(--info);">${SVG.info}</span> Llevas gastados <b>${fmt(totalSpent)}</b> en el mes (vamos al <b>${monthElapsedPct}%</b> del calendario). Define límites en la pestaña de Presupuesto para que pueda medir tu velocidad.`
                };
            }

            const rem = r2(totalLim - totalSpent);
            const pctUsed = Math.round((totalSpent / totalLim) * 100);

            let worstOffender = null;
            let maxOverspend = 0;
            for (const cat in categorySpent) {
                if (categoryLimits[cat]) {
                    const over = categorySpent[cat] - categoryLimits[cat];
                    if (over > maxOverspend) {
                        maxOverspend = over;
                        worstOffender = cat;
                    }
                }
            }

            if (rem < 0) {
                const offenderText = worstOffender ? ` Gran parte de esta desviación vino de <b>${worstOffender}</b>, donde superaste el límite por ${fmt(maxOverspend)}.` : '';
                return {
                    title: 'Presupuesto superado',
                    answer: `<span style="color:var(--negative);">${SVG.warn}</span> ${nameTag}te pasaste por <strong style="color:var(--negative);">${fmt(Math.abs(rem))}</strong> sobre tu plan global de <b>${fmt(totalLim)}</b> (ya gastaste el ${pctUsed}% y apenas vamos por el ${monthElapsedPct}% del mes).<br><br>${offenderText}${renderTip('Para no afectar tu flujo de caja, recorta en salidas y domicilios esta semana y evalúa si ese presupuesto necesita ajustarse el próximo mes.')}`
                };
            }

            if (pctUsed > monthElapsedPct + 10) {
                return {
                    title: 'Tu ritmo de gasto va alto',
                    answer: `<span style="color:var(--warning);">${SVG.warn}</span> Vamos al <b>${monthElapsedPct}%</b> del mes, pero ya te consumiste el <b>${pctUsed}%</b> de tu presupuesto (gastaste <b>${fmt(totalSpent)}</b> de ${fmt(totalLim)}).<br><br>Todavía te quedan <strong style="color:var(--positive);">${fmt(rem)}</strong> disponibles, pero toca bajar el ritmo si quieres llegar con holgura a fin de mes.`
                };
            }

            return {
                title: 'Presupuesto bajo control',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Vas a excelente ritmo! Vamos al <b>${monthElapsedPct}%</b> del mes y has consumido el <b>${pctUsed}%</b> de tu presupuesto (<b>${fmt(totalSpent)}</b> de ${fmt(totalLim)}).<br><br>Te quedan <strong style="color:var(--positive);">${fmt(rem)}</strong> disponibles para cerrar el mes con tranquilidad.`
            };
        }

        if (q.includes('mapa de calor') || q.includes('ritmo') || q.includes('peor dia') || q.includes('dias sin gastar')) {
            if (typeof computeCalendarHeatmapData === 'function') {
                const hm = computeCalendarHeatmapData(now, 'variable');
                const activeDays = hm.days.filter(d => d.daySpend > 0).sort((a, b) => b.daySpend - a.daySpend);
                if (activeDays.length === 0) {
                    return {
                        title: 'Mapa de calor en verde',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Racha impecable! Llevas <b>${hm.zeroSpendDays} días</b> en este mes sin hacer gastos variables.`
                    };
                }
                const worst = activeDays[0];
                return {
                    title: 'Tu Mapa de Calor del Mes',
                    answer: `<span style="color:var(--accent);">${SVG.flame}</span> El mapa de calor mide qué días abres la billetera y qué días logras dejarla quieta:<br><br>• <b>Días de cero gasto variable:</b> <strong style="color:var(--positive);">${hm.zeroSpendDays} días</strong><br>• <b>Promedio cuando compras:</b> ${fmt(hm.avgDailySpend)} por día activo<br>• <b>Tu día más intenso:</b> El <b>${worst.day}</b> del mes, con <strong style="color:var(--negative);">${fmt(worst.daySpend)}</strong>${renderTip('Sumar 2 o 3 días seguidos de cero gasto a la semana es el hábito más efectivo para hacer rendir el sueldo.')}`
                };
            }
        }

        if (q.includes('viaje') || q.includes('vacaciones') || q.includes('acompanante')) {
            const trip = data.tripMode || {};
            if (!trip.active || !trip.name) {
                return {
                    title: 'Modo Viaje Inactivo',
                    answer: `No tienes un viaje activo en este momento.${renderTip('Cuando salgas de vacaciones, activa el Modo Viaje en el menú lateral para que esos gastos no descuadren tus estadísticas normales de casa.')}`
                };
            }
            const slug = trip.tag || (typeof getTripTagSlug === 'function' ? getTripTagSlug(trip.name) : 'viaje');
            const st = typeof computeActiveTripStats === 'function'
                ? computeActiveTripStats()
                : { spent: 0, budget: r2(trip.budget || 0), remaining: 0 };

            let sharedNote = '';
            if (trip.isShared) {
                let myShare = 0, compShare = 0;
                (data.transactions || []).forEach(t => {
                    if (!t.isDeleted && t.type === 'expense' && !t.isAdjustment && t.isSharedTrip) {
                        const belongs = (Array.isArray(t.tags) && t.tags.includes(slug)) || t.tripName === trip.name;
                        if (belongs) {
                            const amt = r2(t.status === 'pending' ? (t.budgetedAmount || t.amount) : t.amount);
                            if (t.paidBy === 'companion') compShare = r2(compShare + amt);
                            else myShare = r2(myShare + amt);
                        }
                    }
                });
                const totalShared = r2(myShare + compShare);
                const half = r2(totalShared / 2);
                const compLabel = cleanLabel(trip.companionName || 'tu acompañante');
                if (totalShared > 0) {
                    if (myShare > half) {
                        sharedNote = `<br>• <b>Cruce 50/50:</b> <b>${compLabel}</b> te debe <strong style="color:var(--positive);">${fmt(r2(myShare - half))}</strong>`;
                    } else if (compShare > half) {
                        sharedNote = `<br>• <b>Cruce 50/50:</b> Le debes <strong style="color:var(--negative);">${fmt(r2(compShare - half))}</strong> a <b>${compLabel}</b>`;
                    } else {
                        sharedNote = `<br>• <b>Cruce 50/50:</b> Están a paz y salvo con <b>${compLabel}</b> (${fmt(half)} c/u)`;
                    }
                }
            }

            const isolationNote = trip.isolateBudget !== false
                ? 'Tus gastos de este viaje están aislados del presupuesto mensual:'
                : 'Este viaje está sumando dentro de tu presupuesto mensual normal:';
            const remLine = st.budget > 0
                ? `<br>• <b>${st.remaining >= 0 ? 'Disponible del tope' : 'Excedido del tope'}:</b> <strong style="color:${st.remaining >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(Math.abs(st.remaining))}</strong>`
                : '';

            return {
                title: `Viaje: ${cleanLabel(trip.name)}`,
                answer: `<span style="color:var(--accent);">${SVG.info}</span> ${isolationNote}<br><br>• <b>Gastado en #${esc(slug)}:</b> ${fmt(st.spent)}${st.budget > 0 ? ` de ${fmt(st.budget)}` : ''}${remLine}${sharedNote}`
            };
        }

        if (q.includes('ingresos este mes') || q.includes('cuanto ha entrado') || q.includes('ganancias')) {
            const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, false) : null;
            let inc = flow ? flow.inc : 0;
            let exp = flow ? flow.exp : 0;
            let realizedCxcMonth = 0;

            (data.transactions || []).forEach(t => {
                if (t.isDeleted || isCompanionTx(t) || t.isTripIsolated || txMonthId(t) !== monthId || t.isAdjustment || t.status === 'pending') return;
                if (t.type === 'transfer' && r2(t.realizedIncomeAmt || 0) > 0) {
                    realizedCxcMonth = r2(realizedCxcMonth + r2(t.realizedIncomeAmt));
                    if (!flow) inc = r2(inc + r2(t.realizedIncomeAmt));
                    return;
                }
                if (flow) return;
                if (isRefundTx(t)) { exp = r2(exp - r2(t.amount)); return; }
                if (t.type === 'income' && !String(t.account || '').startsWith('CxC_')) inc = r2(inc + r2(t.amount));
                if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) exp = r2(exp + r2(t.amount));
            });
            if (!flow) exp = Math.max(0, exp);

            const recvSummary = typeof getAllActiveReceivablesSummary === 'function'
                ? getAllActiveReceivablesSummary(snap, now)
                : null;
            const pendingSales = r2(recvSummary?.totalPendingSales || 0);
            const realizedNote = realizedCxcMonth > 0
                ? `<br>• <b>Cobros de ventas a favor este mes:</b> ${fmt(realizedCxcMonth)} (ya incluidos arriba).`
                : '';
            const uncollectedNote = pendingSales > 0
                ? `<br>• <b>Ventas pendientes por cobrar:</b> ${fmt(pendingSales)} (sumarán cuando te paguen).`
                : '';
            const remainingInc = r2(inc - exp);

            return {
                title: 'Ingresos del Mes',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Este mes han entrado efectivamente <strong style="color:var(--positive);">${fmt(inc)}</strong> a tus cuentas.${realizedNote}${uncollectedNote}<br><br>Descontando lo que ya gastaste (${fmt(exp)}), te quedan <b>${fmt(remainingInc)}</b> de los ingresos realizados de este mes.`
            };
        }

        if (q.includes('tarjeta') || q.includes('corte') || q.includes('cupo')) {
            const cards = data.customAccounts.filter(a => a.category === 'credit_card');
            if (cards.length === 0) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };
            const ans = cards.map(c => {
                const bal = r2(balances[c.id] || 0);
                const cutTxt = c.cutoffDay ? `corta el día ${c.cutoffDay}` : 'sin día de corte';
                return bal > 0
                    ? `• <b>${cleanLabel(c.name)}</b>: Debes <strong style="color:var(--negative);">${fmt(bal)}</strong> (${cutTxt}).`
                    : `• <b>${cleanLabel(c.name)}</b>: En ceros (${cutTxt}).`;
            }).join('<br>');
            return {
                title: 'Panorama de tus Tarjetas',
                answer: `<span style="color:var(--accent);">${SVG.card}</span> Así están tus tarjetas de crédito hoy:<br><br>${ans}${renderTip('Si pagas el total del extracto antes de la fecha límite, evitas los intereses rotativos (los más caros del mercado).')}`
            };
        }

        if (q.includes('salud financiera') || q.includes('capacidad') || q.includes('endeudarme') || q.includes('puedo endeudar') || q.includes('calificacion')) {
            if (typeof calculateBorrowingCapacity !== 'function') {
                return {
                    title: 'Salud Financiera',
                    answer: `Para medir exactamente qué porcentaje de tu sueldo va a deudas, configura tu salario en <b>Perfil > Mi Salario y Proyecciones</b>.${renderTip('La regla saludable es que tus cuotas de deuda mensuales no superen el 30% de lo que ganas libre.')}`
                };
            }
            const cap = calculateBorrowingCapacity(monthId);
            if (!cap || cap.baseIncome <= 0) {
                return {
                    title: 'Salud Financiera',
                    answer: `Para medir exactamente qué porcentaje de tu ingreso va a deudas, configura tu salario en <b>Perfil > Mi Salario y Proyecciones</b> o registra tus ingresos del mes.${renderTip('La regla saludable es que tus cuotas de deuda mensuales no superen el 30% de lo que ganas libre.')}`
                };
            }
            const usagePct = Math.round(cap.usedPct || 0);
            const healthy = usagePct <= (cap.maxPct || 30);
            return {
                title: 'Tu Capacidad de Endeudamiento',
                answer: `<span style="color:${healthy ? 'var(--positive)' : 'var(--warning)'};">${SVG.chart}</span> De tu ingreso base mensual (${fmt(cap.baseIncome)}), tus cuotas actuales de deuda comprometen aprox. <b>${fmt(cap.committedMonthly)}</b> (el <b>${usagePct}%</b>).<br><br>${healthy ? `Estás dentro del rango saludable (menos del ${cap.maxPct || 30}%).` : `Ya superaste el tope saludable del ${cap.maxPct || 30}% de tu ingreso.`}${renderTip(healthy ? 'Aunque tienes margen, endéudate solo si la cuota cabe cómoda en tu presupuesto.' : 'Evita adquirir nuevos créditos hasta bajar el saldo de tus tarjetas actuales.')}`
            };
        }

        // 40-44. Educación y Guías Paso a Paso
        if (q.includes('libre seguro') || q.includes('safe to spend')) {
            const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(monthId, snap) : null;
            return {
                title: '¿Qué es Libre Seguro Hoy?',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Es la cifra más honesta de tu bolsillo${safe ? `: hoy es <b>${fmt(safe.safeToSpend)}</b>` : ''}.<br><br>Toma el dinero real de tus cuentas y le resta tus recibos pendientes del mes y lo que falta de tu presupuesto, para mostrarte cuánto puedes gastar hoy sin descuadrarte.`
            };
        }

        // 45-49. Buscador Forense Avanzado
        if (extAmt >= 1000 || q.length > 3) {
            let found = (data.transactions || []).filter(t => !t.isDeleted && (!t.isAdjustment || t.isCxcWriteOff) && !isCompanionTx(t));
            const tol = extAmt >= 1000 ? Math.min(1000, Math.max(50, r2(extAmt * 0.05))) : 0;
            found = extAmt >= 1000
                ? found.filter(t => Math.abs(r2(t.amount) - extAmt) <= tol)
                : found.filter(t => normalizeText(t.description || '').includes(q) || normalizeText(t.category || '').includes(q));

            if (found.length > 0) {
                found.sort((a, b) => b.id - a.id);
                const recent = found[0];
                const totalFound = r2(found.reduce((s, t) => s + r2(t.amount), 0));
                const isRecentCreditSale = typeof isCreditSaleTx === 'function' && isCreditSaleTx(recent);
                const isRecentCxcCol = recent.type === 'transfer' && String(recent.account || '').startsWith('CxC_') && r2(recent.realizedIncomeAmt || 0) > 0;
                const typeLabel = recent.isCxcWriteOff
                    ? 'una condonación por cobrar'
                    : (isRecentCreditSale
                        ? 'una venta por cobrar'
                        : (isRecentCxcCol
                            ? 'un cobro a favor'
                            : (recent.type === 'income' ? 'un ingreso' : (recent.type === 'transfer' ? 'una transferencia' : 'un gasto'))));
                const catLabel = cleanLabel(
                    isRecentCxcCol
                        ? (recent.realizedCategory || 'Cobro a favor')
                        : (recent.category || (recent.type === 'transfer' ? 'Transferencia' : 'Movimiento'))
                );
                const safeDate = esc(recent.date || '');
                const msg = extAmt > 0
                    ? `Encontré ${typeLabel} cercano a <b>${fmt(extAmt)}</b> el <b>${safeDate}</b> en <b>${catLabel}</b> ("${cleanLabel(recent.description)}") por <b>${fmt(recent.amount)}</b>.`
                    : `El último registro sobre "<b>${cleanLabel(raw)}</b>" fue ${typeLabel} el <b>${safeDate}</b> por <b>${fmt(recent.amount)}</b> en <b>${catLabel}</b>.`;
                const multiNote = found.length > 1 ? renderTip(`En total encontré ${found.length} movimientos coincidentes en tu historial que suman ${fmt(totalFound)}.`) : '';
                return { title: 'Esto encontré en tu historial', answer: `<span style="color:var(--accent);">${SVG.info}</span> ${msg}${multiNote}` };
            }
        }

        // FALLBACK
        return {
            title: 'No encontré ese dato exacto',
            answer: `No vi movimientos o conceptos exactos con ese nombre. Prueba preguntándome:<br><br>• <i>"Dame mi briefing del día"</i><br>• <i>"¿Cómo voy a cerrar el mes?"</i><br>• <i>"¿Qué pasa si abono 1 millón a mi tarjeta?"</i><br>• <i>"¿Tengo gasto hormiga?"</i><br>• <i>"¿Cuánto tengo ahorrado?"</i>`
        };
    };
// Blindaje Anti-XSS y guarda de sesion sobre todas las respuestas de Lumi
    const rawAskLumi = window.askLumi;
    const ALLOWED_LUMI_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'SMALL', 'SPAN', 'DIV', 'P', 'BR', 'UL', 'OL', 'LI', 'CODE']);
    const ALLOWED_LUMI_SVG_TAGS = new Set(['SVG', 'PATH', 'CIRCLE', 'LINE', 'POLYLINE', 'RECT', 'POLYGON']);
    const ALLOWED_LUMI_SVG_ATTRS = new Set(['width', 'height', 'viewbox', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'd', 'cx', 'cy', 'r', 'x', 'y', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'points', 'aria-hidden']);

    const DROP_LUMI_CONTENT_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'MATH', 'TEMPLATE', 'FOREIGNOBJECT', 'ANIMATE', 'ANIMATEMOTION', 'ANIMATETRANSFORM', 'SET', 'USE', 'IMAGE', 'FEIMAGE']);
const UNSAFE_LUMI_STYLE_RE = /(?:\\|\/\*|url\s*\(|@import|expression\s*\(|javascript:|vbscript:|data:|behavior:|-moz-binding|position\s*:\s*(?:fixed|absolute|sticky)|z-index\s*:|inset\s*:|transform\s*:|margin(?:-(?:top|right|bottom|left))?\s*:\s*-|pointer-events\s*:|opacity\s*:\s*0(?![0-9.])|visibility\s*:)/i;
const BLOCKED_LUMI_CLASS_RE = /(?:^|\s)(?:auth-overlay|modal-overlay|modal|hidden|app-bg-shield|lumen-ready|side-drawer|bottom-nav|fab-btn|fab-menu|fab-option|bento-select-trigger|drawer-accordion-trigger|btn-danger|delete-[^\s]*|remove-[^\s]*)(?:\s|$)/i;

    const escapeLumiFallback = (val) => {
        if (typeof esc === 'function') return esc(val);
        return String(val ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
};

    const sanitizeLumiFragment = (rawHtml) => {
        if (!rawHtml) return '';
        if (typeof DOMParser === 'undefined') {
            return escapeLumiFallback(rawHtml);
        }
        const rawStr = String(rawHtml);
        const preScrubbed = /<[a-z!/]/i.test(rawStr)
            ? rawStr.replace(/([\s/"'])on([a-z0-9_-]+\s*=)/gi, '$1data-lumi-blocked-$2')
            : rawStr;
        const doc = new DOMParser().parseFromString(`<div>${preScrubbed}</div>`, 'text/html');
        const root = doc.body.firstElementChild;
        if (!root) return '';

        const cleanElement = (el) => {
            const children = Array.from(el.childNodes);
            for (const node of children) {
                if (node.nodeType === 8) {
                    node.remove();
                    continue;
                }
                if (node.nodeType === 1) {
                    const tag = node.tagName.toUpperCase();
                    if (DROP_LUMI_CONTENT_TAGS.has(tag)) {
                        node.remove();
                        continue;
                    }
                    const isSvgTag = ALLOWED_LUMI_SVG_TAGS.has(tag);
                    if (!ALLOWED_LUMI_TAGS.has(tag) && !isSvgTag) {
                        const textReplacement = doc.createTextNode(node.textContent || '');
                        node.replaceWith(textReplacement);
                        continue;
                    }
                    const attrs = Array.from(node.attributes);
                    for (const attr of attrs) {
                        const name = attr.name.toLowerCase();
                        const val = String(attr.value || '');
                        if (name === 'style' && val.length <= 400 && !UNSAFE_LUMI_STYLE_RE.test(val)) {
                            continue;
                        }
                        if (name === 'class' && val.length <= 120 && !BLOCKED_LUMI_CLASS_RE.test(val)) {
                            continue;
                        }
                        if (isSvgTag && ALLOWED_LUMI_SVG_ATTRS.has(name) && val.length <= 400 && !/[<>]/.test(val)) {
                            continue;
                        }
                        node.removeAttribute(attr.name);
                    }
                    cleanElement(node);
                }
            }
        };

        cleanElement(root);
        return root.innerHTML;
    };

    // ============================================================
    // MEMORIA CONVERSACIONAL MULTI-TURNO (SOLO RAM, CERO PERSISTENCIA)
    // ============================================================
    const LUMI_MEMORY_TTL_MS = 15 * 60 * 1000;
    const LUMI_MAX_MESSAGES = 40;
    const LUMI_SLOT_KEYS = [
        'monto', 'moneda', 'cuotas', 'sinInteres', 'tasa', 'plazoDias',
        'cuentaOCard', 'categoria', 'subcategoria', 'personaCxC',
        'mesOAnio', 'horizonteTemporal', 'etiqueta'
    ];

    const lumiMemory = {
        activeIntent: null,
        activeFamily: null,
        slots: {},
        pendingDisambiguation: null,
        turns: [],
        lastActivityAt: 0
    };

    const resetLumiContextOnly = () => {
        lumiMemory.activeIntent = null;
        lumiMemory.activeFamily = null;
        lumiMemory.slots = {};
        lumiMemory.pendingDisambiguation = null;
    };

    const clearLumiSession = () => {
        lumiSessionEpoch += 1;
        resetLumiContextOnly();
        for (let i = 0; i < lumiMemory.turns.length; i++) {
            lumiMemory.turns[i].text = '';
            lumiMemory.turns[i].title = '';
            lumiMemory.turns[i].answer = '';
            lumiMemory.turns[i].quickOptions = [];
            lumiMemory.turns[i].actions = [];
        }
        lumiMemory.turns.length = 0;
        lumiMemory.lastActivityAt = 0;
    };

    const purgeLumiForLock = () => {
        clearLumiSession();
    };

    const expireLumiContextIfNeeded = () => {
        if (lumiMemory.lastActivityAt > 0 && (Date.now() - lumiMemory.lastActivityAt) > LUMI_MEMORY_TTL_MS) {
            resetLumiContextOnly();
        }
    };

    const hasEntityValue = (key, val) => {
        if (val === null || val === undefined) return false;
        if (key === 'monto') return Number(val) > 0;
        if (key === 'sinInteres') return val === true;
        if (key === 'moneda') return val === 'USD' || val === 'EUR';
        return Boolean(val);
    };

    const cloneEntityValue = (val) => {
        if (val === null || val === undefined || typeof val !== 'object') return val;
        if (Array.isArray(val)) return val.map((item) => (item && typeof item === 'object' ? { ...item } : item));
        return { ...val };
    };

    const extractSlotsForSkill = (entities, inheritableKeys = LUMI_SLOT_KEYS) => {
        const out = {};
        if (!entities || !Array.isArray(inheritableKeys)) return out;
        inheritableKeys.forEach((k) => {
            if (hasEntityValue(k, entities[k])) {
                out[k] = cloneEntityValue(entities[k]);
            }
        });
        return out;
    };

    const formatSlotSummaryLabel = (key, val) => {
        if (key === 'monto') return `monto ${fmt(val)}`;
        if (key === 'cuotas') return plural(val, 'cuota', 'cuotas');
        if (key === 'sinInteres' && val) return 'sin interés (0%)';
        if (key === 'tasa' && val?.valor > 0) return `tasa ${esc(String(val.valor).replace('.', ','))}%`;
        if (key === 'plazoDias') return plural(val, 'día', 'días');
        if (key === 'cuentaOCard' && val?.name) return esc(val.name);
        if (key === 'categoria' && val?.cleanName) return esc(val.cleanName);
        if (key === 'personaCxC' && val?.name) return esc(val.name);
        if (key === 'mesOAnio' && val?.label) return esc(val.label);
        if (key === 'etiqueta') return `#${esc(val)}`;
        return '';
    };

    const mergeFollowUpEntities = (freshEntities, prevSlots, skill) => {
        const merged = {
            ...freshEntities,
            confidence: { ...(freshEntities.confidence || {}) },
            ambiguities: { ...(freshEntities.ambiguities || {}) }
        };
        const allowed = Array.isArray(skill?.inheritableEntities) ? skill.inheritableEntities : [];
        const inheritedKeys = [];
        const modifiedKeys = [];

        allowed.forEach((key) => {
            const hasFresh = hasEntityValue(key, freshEntities[key]);
            const hasPrev = hasEntityValue(key, prevSlots[key]);
            if (hasFresh) {
                if (hasPrev) modifiedKeys.push(key);
                else modifiedKeys.push(key);
            } else if (hasPrev) {
                merged[key] = cloneEntityValue(prevSlots[key]);
                merged.confidence[key] = 0.85;
                inheritedKeys.push(key);
            }
        });

        // Resolución de contradicciones explícitas entre turno actual y entidades heredadas
        if (freshEntities.sinInteres === true || freshEntities.cuotas === 1) {
            merged.tasa = null;
        }
        if (freshEntities.tasa && freshEntities.tasa.valor > 0) {
            merged.sinInteres = false;
        }
        if (skill?.id === 'H-15' && freshEntities.cuentaOCard && freshEntities.cuentaOCard.category === 'asset') {
            merged.cuotas = 1;
            merged.tasa = null;
            merged.sinInteres = true;
        }

        return { merged, inheritedKeys, modifiedKeys };
    };

    const buildFollowUpContextBanner = (merged, inheritedKeys, modifiedKeys) => {
        if (!inheritedKeys.length) return '';
        const keptParts = inheritedKeys
            .map((k) => formatSlotSummaryLabel(k, merged[k]))
            .filter(Boolean)
            .slice(0, 3);
        const modParts = modifiedKeys
            .map((k) => formatSlotSummaryLabel(k, merged[k]))
            .filter(Boolean)
            .slice(0, 2);
        if (keptParts.length === 0) return '';
        const changeTxt = modParts.length > 0 ? ` • Nuevo: <b>${modParts.join(', ')}</b>` : '';
        return `<div style="font-size:0.6875rem; color:var(--text-muted); margin-bottom:8px; padding-bottom:6px; border-bottom:1px dashed var(--border-color);">Continuando con: <b>${keptParts.join(', ')}</b>${changeTxt}</div>`;
    };

    const tryResolvePendingDisambiguation = (rawQuestion, data, now) => {
        const pending = lumiMemory.pendingDisambiguation;
        if (!pending || !Array.isArray(pending.options) || pending.options.length === 0) return null;

        const qClean = normalizeText(rawQuestion);
        let chosen = null;

        if (/^(?:1|la\s+1|el\s+1|opcion\s+1|primera|primero)$/.test(qClean)) {
            chosen = pending.options[0];
        } else if (/^(?:2|la\s+2|el\s+2|opcion\s+2|segunda|segundo)$/.test(qClean)) {
            chosen = pending.options[1] || null;
        } else if (/^(?:3|la\s+3|el\s+3|opcion\s+3|tercera|tercero)$/.test(qClean)) {
            chosen = pending.options[2] || null;
        } else {
            chosen = pending.options.find((opt) => {
                const lbl = normalizeText(opt.label || opt.name || '');
                return lbl && (qClean === lbl || (qClean.length >= 3 && lbl.includes(qClean)) || (lbl.length >= 3 && qClean.includes(lbl)));
            }) || null;
        }

        // Si el usuario no eligió ninguna opción, soltar la desambiguación y procesar normalmente
        lumiMemory.pendingDisambiguation = null;
        if (!chosen) return null;

        if (pending.kind === 'intent') {
            const targetSkill = LUMI_SKILLS.find((s) => s.id === chosen.id);
            if (!targetSkill) return null;
            const resolvedCtx = buildLumiSkillContext(pending.originalQuery || rawQuestion, data, now, pending.baseEntities || null);
            const out = targetSkill.execute(resolvedCtx);
            return out ? { ...out, intentId: targetSkill.id, entities: resolvedCtx.entities } : null;
        }

        if (pending.kind === 'entity' && pending.entityKey) {
            const nextEntities = {
                ...(pending.baseEntities || extractLumiEntities(pending.originalQuery || '', data, now)),
                ambiguities: { ...(pending.baseEntities?.ambiguities || {}) },
                confidence: { ...(pending.baseEntities?.confidence || {}) }
            };
            nextEntities[pending.entityKey] = cloneEntityValue(chosen);
            nextEntities.confidence[pending.entityKey] = 1.0;
            delete nextEntities.ambiguities[pending.entityKey];

            if (pending.intentId) {
                const targetSkill = LUMI_SKILLS.find((s) => s.id === pending.intentId);
                if (targetSkill) {
                    const resolvedCtx = buildLumiSkillContext(pending.originalQuery || rawQuestion, data, now, nextEntities);
                    const out = targetSkill.execute(resolvedCtx);
                    return out ? { ...out, intentId: targetSkill.id, entities: nextEntities } : null;
                }
            }
            return dispatchLumiQuery(pending.originalQuery || rawQuestion, null, nextEntities);
        }

        return null;
    };

    const buildQuickOptionsFromResult = (result) => {
        if (!result?.needsDisambiguation || !Array.isArray(result.needsDisambiguation.options)) return [];
        const { kind, options } = result.needsDisambiguation;
        return options.slice(0, 4).map((opt, idx) => {
            const label = String(opt.label || opt.name || `Opción ${idx + 1}`).trim();
            return {
                label,
                query: kind === 'intent' ? String(idx + 1) : label
            };
        });
    };

    const LUMI_SAFE_ACTION_CMDS = new Set([
        'openNotificationsCenter',
        'openCashProjectionFlow',
        'openQuickTxFlow',
        'openCardsOverviewFlow',
        'openDebtsOverviewFlow',
        'openDebtPlannerFlow',
        'openPortfolioBuyoutFlow',
        'openDebtRefinanceFlow',
        'openCreditScoreFlow',
        'openCreditCompareFlow',
        'openCreditCompareModal',
        'openQuickGmfTxFlow',
        'openGmfCalculatorFlow',
        'openSavingsCalcFlow',
        'openCardAdvisorModal',
        'openSmartPurchaseModal',
        'openCreditSimulatorModal',
        'openBudgetFlow',
        'openCdtPortfolioFlow',
        'openPocketsFlow',
        'openSubscriptionsFlow',
        'openHealthFlow',
        'openAssetsFlow',
        'openHistoryFilterFlow',
        'openMonthlyRecapModal',
        'openReceivablesModal',
        'setLumenMode',
        'switchLumenModeFlow',
        'openLumenModeSelector'
    ]);

    const getActiveLumiUiMode = () => {
        const raw = typeof window.getLumenMode === 'function'
            ? window.getLumenMode()
            : (typeof document !== 'undefined' ? document.documentElement?.getAttribute('data-lumen-mode') : 'expert');
        return (raw === 'essential' || raw === 'intermediate' || raw === 'expert') ? raw : 'expert';
    };

    const getLumiUiModeRank = (modeName) => (modeName === 'essential' ? 1 : (modeName === 'intermediate' ? 2 : 3));

    const getRequiredRankForLumiAction = (cmd, rawArgs = []) => {
        if (cmd === 'setLumenMode' || cmd === 'switchLumenModeFlow' || cmd === 'openLumenModeSelector') return 1;
        if (cmd === 'openBudgetFlow') {
            if (rawArgs[0] === 'calibrate') return 3;
            if (rawArgs[0] === 'rebalance') return 2;
            return 1;
        }
        if (cmd === 'openHistoryFilterFlow') {
            return rawArgs[0] === 'pending' ? 2 : 1;
        }
        if (cmd === 'openQuickTxFlow') {
            return rawArgs[0] === 'payroll' ? 2 : 1;
        }
        if (
            cmd === 'openCardAdvisorModal' ||
            cmd === 'openSmartPurchaseModal' ||
            cmd === 'openSubscriptionsFlow' ||
            cmd === 'openMonthlyRecapModal' ||
            cmd === 'openPortfolioBuyoutFlow' ||
            cmd === 'openDebtRefinanceFlow' ||
            cmd === 'openCreditScoreFlow' ||
            cmd === 'openSavingsCalcFlow'
        ) {
            return 2;
        }
        if (
            cmd === 'openCashProjectionFlow' ||
            cmd === 'openDebtPlannerFlow' ||
            cmd === 'openCreditSimulatorModal' ||
            cmd === 'openCreditCompareFlow' ||
            cmd === 'openCreditCompareModal' ||
            cmd === 'openGmfCalculatorFlow' ||
            cmd === 'openQuickGmfTxFlow' ||
            cmd === 'openCdtPortfolioFlow' ||
            cmd === 'openAssetsFlow' ||
            cmd === 'openReceivablesModal'
        ) {
            return 3;
        }
        return 1;
    };

    const isSafeLumiActionArg = (val) => {
        if (val === null || typeof val === 'boolean') return true;
        if (typeof val === 'number') return Number.isFinite(val);
        if (typeof val === 'string') return val.length <= 80 && !/[<>]/.test(val);
        return false;
    };

    const normalizeSafeLumiActions = (rawActions) => {
        if (!Array.isArray(rawActions) || rawActions.length === 0) return [];
        const out = [];
        const seen = new Set();
        const hasSecCheck = typeof window.LumenSecurity?.isAllowedCommand === 'function';
        const activeRank = getLumiUiModeRank(getActiveLumiUiMode());

        for (const item of rawActions) {
            if (!item || typeof item !== 'object') continue;
            const cmd = String(item.cmd || '').trim();
            if (!cmd || !LUMI_SAFE_ACTION_CMDS.has(cmd)) continue;
            if (hasSecCheck && !window.LumenSecurity.isAllowedCommand(cmd)) continue;

            const rawArgs = Array.isArray(item.args) ? item.args.slice(0, 3) : [];
            if (!rawArgs.every(isSafeLumiActionArg)) continue;
            if (getRequiredRankForLumiAction(cmd, rawArgs) > activeRank) continue;

            const cleanText = String(item.label || '').replace(/[<>]/g, '').trim().slice(0, 36);
            if (!cleanText) continue;

            const dedupKey = `${cmd}:${JSON.stringify(rawArgs)}`;
            if (seen.has(dedupKey)) continue;
            seen.add(dedupKey);

            const rawIcon = String(item.icon || 'layers').trim();
            const safeIcon = (typeof ICONS === 'object' && ICONS && ICONS[rawIcon]) ? rawIcon : 'layers';
            const variant = item.variant === 'primary' ? 'primary' : 'secondary';

            out.push({ cmd, args: rawArgs, label: cleanText, icon: safeIcon, variant });
            if (out.length >= 2) break;
        }
        if (out.length === 1 && out[0].variant === 'secondary') {
            out[0].variant = 'primary';
        }
        return out;
    };

    const LUMI_INTENT_ACTIONS_MAP = Object.freeze({
        'H-05': [{ cmd: 'openPocketsFlow', args: [], label: 'Abrir bolsillos', icon: 'piggy', variant: 'primary' }],
        'H-11': [{ cmd: 'openCdtPortfolioFlow', args: [], label: 'Abrir CDT y CDAT', icon: 'trending-up', variant: 'primary' }],
        'H-14': [
            { cmd: 'openDebtPlannerFlow', args: [], label: 'Plan de deudas', icon: 'scale', variant: 'primary' },
            { cmd: 'openDebtsOverviewFlow', args: [], label: 'Ver deudas', icon: 'card', variant: 'secondary' }
        ],
        'H-15': [
            { cmd: 'openSmartPurchaseModal', args: [], label: 'Simular compra', icon: 'calculator', variant: 'primary' },
            { cmd: 'openCardAdvisorModal', args: [], label: 'Mejor tarjeta hoy', icon: 'card', variant: 'secondary' }
        ],
        'H-16': [
            { cmd: 'openCashProjectionFlow', args: ['eom'], label: 'Ver proyección', icon: 'trending-up', variant: 'primary' },
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'secondary' }
        ],
        'H-18': [
            { cmd: 'openSmartPurchaseModal', args: [], label: 'Simular compra', icon: 'calculator', variant: 'primary' },
            { cmd: 'openCashProjectionFlow', args: ['30d'], label: 'Flujo 30 días', icon: 'trending-up', variant: 'secondary' }
        ],
        'H-19': [
            { cmd: 'openNotificationsCenter', args: [], label: 'Plan del periodo', icon: 'bell', variant: 'primary' },
            { cmd: 'openCashProjectionFlow', args: ['30d'], label: 'Ver proyección', icon: 'trending-up', variant: 'secondary' }
        ],
        'H-27': [
            { cmd: 'openPocketsFlow', args: [], label: 'Abrir bolsillos', icon: 'piggy', variant: 'primary' },
            { cmd: 'openHealthFlow', args: [], label: 'Salud financiera', icon: 'heart-pulse', variant: 'secondary' }
        ],
        'H-29': [
            { cmd: 'openPocketsFlow', args: [], label: 'Abrir bolsillos', icon: 'piggy', variant: 'primary' },
            { cmd: 'openCdtPortfolioFlow', args: [], label: 'Ver CDTs', icon: 'trending-up', variant: 'secondary' }
        ],
        'H-30': [
            { cmd: 'openReceivablesModal', args: [], label: 'Abrir por cobrar', icon: 'users', variant: 'primary' },
            { cmd: 'openCardsOverviewFlow', args: [], label: 'Ver tarjetas', icon: 'card', variant: 'secondary' }
        ],
        'H-31': [
            { cmd: 'openDebtsOverviewFlow', args: [], label: 'Ver deudas', icon: 'scale', variant: 'primary' },
            { cmd: 'openDebtPlannerFlow', args: [], label: 'Plan de deudas', icon: 'trending-up', variant: 'secondary' }
        ],
        'H-32': [
            { cmd: 'openCardsOverviewFlow', args: [], label: 'Ver tarjetas', icon: 'card', variant: 'primary' },
            { cmd: 'openCardAdvisorModal', args: [], label: 'Mejor tarjeta hoy', icon: 'check', variant: 'secondary' }
        ],
        'H-33': [
            { cmd: 'openCardsOverviewFlow', args: [], label: 'Ver tarjetas', icon: 'card', variant: 'primary' },
            { cmd: 'openDebtsOverviewFlow', args: [], label: 'Ver deudas', icon: 'scale', variant: 'secondary' }
        ],
        'H-34': [
            { cmd: 'openCardAdvisorModal', args: [], label: 'Asesor de tarjetas', icon: 'card', variant: 'primary' },
            { cmd: 'openSmartPurchaseModal', args: [], label: 'Simular compra', icon: 'calculator', variant: 'secondary' }
        ],
        'H-35': [
            { cmd: 'openDebtRefinanceFlow', args: [], label: 'Refinanciar deuda', icon: 'sliders', variant: 'primary' },
            { cmd: 'openPortfolioBuyoutFlow', args: [], label: 'Compra de cartera', icon: 'repeat', variant: 'secondary' },
            { cmd: 'openDebtPlannerFlow', args: [], label: 'Plan Avalancha', icon: 'scale', variant: 'secondary' }
        ],
        'H-36': [
            { cmd: 'openReceivablesModal', args: [], label: 'Abrir por cobrar', icon: 'users', variant: 'primary' }
        ],
        'H-37': [
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'primary' },
            { cmd: 'openHistoryFilterFlow', args: ['expense'], label: 'Ver gastos', icon: 'receipt', variant: 'secondary' }
        ],
        'H-38': [
            { cmd: 'openMonthlyRecapModal', args: ['monthly'], label: 'Resumen mensual', icon: 'chart', variant: 'primary' },
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'secondary' }
        ],
        'H-42': [
            { cmd: 'openPocketsFlow', args: [], label: 'Abrir bolsillos', icon: 'piggy', variant: 'primary' },
            { cmd: 'openMonthlyRecapModal', args: ['monthly'], label: 'Resumen mensual', icon: 'chart', variant: 'secondary' }
        ],
        'H-44': [
            { cmd: 'openAssetsFlow', args: [], label: 'Abrir patrimonio', icon: 'home', variant: 'primary' }
        ],
        'H-45': [
            { cmd: 'openSubscriptionsFlow', args: [], label: 'Ver recurrentes', icon: 'repeat', variant: 'primary' },
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'secondary' }
        ],
        'H-46': [
            { cmd: 'openHistoryFilterFlow', args: ['pending'], label: 'Ver pendientes', icon: 'clock', variant: 'primary' },
            { cmd: 'openNotificationsCenter', args: [], label: 'Centro de avisos', icon: 'bell', variant: 'secondary' }
        ],
        'H-47': [
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'primary' },
            { cmd: 'openMonthlyRecapModal', args: ['monthly'], label: 'Resumen mensual', icon: 'chart', variant: 'secondary' }
        ],
        'H-52': [
            { cmd: 'openCardsOverviewFlow', args: [], label: 'Ver tarjetas', icon: 'card', variant: 'primary' },
            { cmd: 'openCardAdvisorModal', args: [], label: 'Mejor tarjeta hoy', icon: 'check', variant: 'secondary' }
        ],
        'H-53': [
            { cmd: 'openHealthFlow', args: [], label: 'Salud financiera', icon: 'heart-pulse', variant: 'primary' },
            { cmd: 'openCreditSimulatorModal', args: [], label: 'Simular crédito', icon: 'calculator', variant: 'secondary' }
        ],
        'H-54': [
            { cmd: 'openCashProjectionFlow', args: ['15d'], label: 'Ver proyección', icon: 'trending-up', variant: 'primary' },
            { cmd: 'openSmartPurchaseModal', args: [], label: 'Evaluar compra', icon: 'calculator', variant: 'secondary' }
        ],
        'H-DEBT-TOTAL': [
            { cmd: 'openDebtsOverviewFlow', args: [], label: 'Ver deudas', icon: 'scale', variant: 'primary' },
            { cmd: 'openDebtPlannerFlow', args: [], label: 'Plan de deudas', icon: 'trending-up', variant: 'secondary' }
        ],
        'H-57': [
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'primary' },
            { cmd: 'openSubscriptionsFlow', args: [], label: 'Ver recurrentes', icon: 'repeat', variant: 'secondary' }
        ],
        'H-58': [
            { cmd: 'openHealthFlow', args: [], label: 'Salud financiera', icon: 'shield', variant: 'primary' },
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'secondary' }
        ],
        'H-59': [
            { cmd: 'openBudgetFlow', args: ['calibrate'], label: 'Calibrar topes', icon: 'sliders', variant: 'primary' },
            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'chart', variant: 'secondary' }
        ],
        'H-24': [
            { cmd: 'openGmfCalculatorFlow', args: [], label: 'Simulador 4×1000', icon: 'coins', variant: 'primary' }
        ],
        'H-28': [
            { cmd: 'openSavingsCalcFlow', args: [], label: 'Calculadora Ahorro', icon: 'trending-up', variant: 'primary' },
            { cmd: 'openPocketsFlow', args: [], label: 'Ver bolsillos', icon: 'piggy', variant: 'secondary' }
        ],
        'H-64': [
            { cmd: 'openDebtRefinanceFlow', args: [], label: 'Refinanciar deuda', icon: 'sliders', variant: 'primary' },
            { cmd: 'openPortfolioBuyoutFlow', args: [], label: 'Compra de cartera', icon: 'repeat', variant: 'secondary' }
        ],
        'H-65': [
            { cmd: 'openCreditScoreFlow', args: ['score'], label: 'Ver perfil (150–950)', icon: 'shield', variant: 'primary' },
            { cmd: 'openCreditScoreFlow', args: ['simulator'], label: 'Simular mejoras', icon: 'trending-up', variant: 'secondary' }
        ]
    });

    const resolveLumiContextualActions = (rawResult) => {
        if (!rawResult || rawResult.needsDisambiguation) return [];
        if (Array.isArray(rawResult.actions) && rawResult.actions.length > 0) {
            return normalizeSafeLumiActions(rawResult.actions);
        }
        const intentId = rawResult.intentId || '';
        if (!intentId) return [];

        if (intentId === 'H-48') {
            const nowRef = typeof currentDate !== 'undefined' ? currentDate : new Date();
            const curMId = typeof getMonthId === 'function' ? getMonthId(nowRef) : nowRef.toISOString().slice(0, 7);
            const reb = typeof getMonthlyBudgetRebalanceCandidates === 'function'
                ? getMonthlyBudgetRebalanceCandidates(curMId)
                : null;
            if (reb && reb.overBudgetCats?.length > 0 && reb.donorCats?.length > 0) {
                return normalizeSafeLumiActions([
                    { cmd: 'openBudgetFlow', args: ['rebalance'], label: 'Rebalancear tope', icon: 'sliders', variant: 'primary' },
                    { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'chart', variant: 'secondary' }
                ]);
            }
            return normalizeSafeLumiActions([
                { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'primary' }
            ]);
        }

        const mapped = LUMI_INTENT_ACTIONS_MAP[intentId];
        return mapped ? normalizeSafeLumiActions(mapped) : [];
    };

    const LUMI_SKILL_MIN_MODE_BY_ID = Object.freeze({
        // Modo Intermedio (cuotas TC, cortes, asesor tarjeta, recurrentes, pendientes, hormiga, comparativos, viaje, pulso, calendario)
        'H-13': 'intermediate',
        'H-15': 'intermediate',
        'H-32': 'intermediate',
        'H-33': 'intermediate',
        'H-34': 'intermediate',
        'H-37': 'intermediate',
        'H-38': 'intermediate',
        'H-39': 'intermediate',
        'H-40': 'intermediate',
        'H-41': 'intermediate',
        'H-45': 'intermediate',
        'H-46': 'intermediate',
        'H-49': 'intermediate',
        'H-50': 'intermediate',

        // Modo Experto (CDTs, #tags, abonos extra, simulador crédito, nómina CO, 4x1000, DIAN, CxC, BNPL, plan deudas, patrimonio/activos, forense, anomalías 90d, NBA, calibrador)
        'H-11': 'expert',
        'H-12': 'expert',
        'H-14': 'expert',
        'H-17': 'expert',
        'H-19': 'expert',
        'H-20': 'expert',
        'H-21': 'expert',
        'H-22': 'expert',
        'H-23': 'expert',
        'H-24': 'expert',
        'H-25': 'expert',
        'H-26': 'expert',
        'H-30': 'expert',
        'H-31': 'expert',
        'H-35': 'expert',
        'H-36': 'expert',
        'H-43': 'expert',
        'H-44': 'expert',
        'H-55': 'expert',
        'H-57': 'expert',
        'H-58': 'expert',
        'H-59': 'expert',
        'H-64': 'intermediate',
        'H-65': 'intermediate',
        'H-RENTA-DIAN': 'expert'
    });

    const LUMI_ALWAYS_ESSENTIAL_IDS = new Set([
        'H-01', 'H-02', 'H-03', 'H-04', 'H-05', 'H-06', 'H-07', 'H-08', 'H-09', 'H-10',
        'H-16', 'H-18', 'H-27', 'H-28', 'H-29', 'H-42', 'H-47', 'H-48', 'H-51', 'H-52',
        'H-53', 'H-54', 'H-56', 'H-DEBT-TOTAL'
    ]);

    const resolveRequiredModeForSkill = (skillId, skillObj = null) => {
        const cleanId = String(skillId || '').trim();
        if (!cleanId || LUMI_ALWAYS_ESSENTIAL_IDS.has(cleanId)) return 'essential';
        if (LUMI_SKILL_MIN_MODE_BY_ID[cleanId]) return LUMI_SKILL_MIN_MODE_BY_ID[cleanId];

        const fam = normalizeText(skillObj?.family || '');
        const lbl = normalizeText(skillObj?.label || '');
        if (/\b(nomina|impuestos|cdt|cxc|patrimonio)\b/.test(fam) ||
            /\b(nomina|prima|cesantias|retefuente|retencion|liquidacion|4x1000|gmf|dian|renta|uvt|cdt|cdat|cobrar|bnpl|addi|activos|anomalias|fugas|calibrador|medianas)\b/.test(lbl)) {
            return 'expert';
        }
        if (/\b(recurrentes|suscripciones|corte|cuotas|mejor tarjeta|hormiga|viaje|calor|calendario|pendientes|pulso)\b/.test(lbl)) {
            return 'intermediate';
        }
        return 'essential';
    };

    const buildModeAwareCapabilitiesResult = (activeMode) => {
        if (activeMode === 'essential') {
            return {
                title: 'Lo que puedo hacer contigo en Modo Esencial',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Estoy 100% sin conexión en tu dispositivo para ayudarte con tu día a día:<br><br>• <b>Disponible y compras:</b> <i>"¿Cuánto puedo gastar hoy?"</i> o <i>"¿Me alcanza para $ 50.000?"</i><br>• <b>Presupuesto y gastos:</b> <i>"¿Cómo voy con mi presupuesto?"</i> o <i>"¿En qué se me fue la plata este mes?"</i><br>• <b>Tarjetas, préstamos y bolsillos:</b> <i>"¿Cuánto debo en total?"</i> o <i>"¿Cuánto tengo en bolsillos?"</i>${renderTip('Si me preguntas por funciones de niveles superiores —como cuotas, pagos recurrentes, nómina, 4x1000 o CDTs— te ofreceré activar ese modo en un solo toque.')}`,
                intentId: 'H-01',
                actions: []
            };
        }
        if (activeMode === 'intermediate') {
            return {
                title: 'Lo que puedo hacer contigo en Modo Intermedio',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Además de tus saldos, presupuesto, tarjetas y bolsillos, en <b>Modo Intermedio</b> puedes consultarme:<br><br>• <b>Tarjetas y cuotas:</b> <i>"¿Con qué tarjeta me conviene pagar hoy?"</i> o <i>"¿Cuánto pago si difiero $ 600.000 a 6 cuotas?"</i><br>• <b>Compromisos y hábitos:</b> <i>"Dame mi pulso de hoy"</i>, <i>"¿Cuánto pago en suscripciones?"</i> o <i>"¿Tengo gasto hormiga?"</i><br>• <b>Calendario y viajes:</b> <i>"¿Cómo va mi mapa de calor?"</i> o <i>"¿Cómo va mi viaje activo?"</i>${renderTip('Si necesitas Nómina CO, 4x1000, CDTs, Deudas a Favor o Radar DIAN, pregúntame y activamos Modo Experto en un toque.')}`,
                intentId: 'H-01',
                actions: []
            };
        }
        return null;
    };

    const buildLumiModeGraduationBridge = (requiredMode, matchedSkill, userQuery) => {
        const isTargetExpert = requiredMode === 'expert';
        const targetLabel = isTargetExpert ? 'Modo Experto' : 'Modo Intermedio';
        const rawTopic = matchedSkill?.label
            ? String(matchedSkill.label).trim()
            : (isTargetExpert ? 'Esta herramienta financiera y tributaria' : 'Esta herramienta de planificación');
        const modeSummary = isTargetExpert
            ? 'Nómina CO y prestaciones, 4x1000, CDTs, Deudas a Favor (CxC), Activos Fijos, simuladores de deuda y Radar DIAN viven en Modo Experto.'
            : 'Compras a cuotas, fechas de corte, Pagos Recurrentes, Pulso del Día, Gasto Hormiga, Calendario Financiero y Modo Viaje viven en Modo Intermedio.';

        return {
            title: `Disponible en ${targetLabel}`,
            answer: `<span style="color:var(--accent);">${SVG.info}</span> La consulta sobre <b>${esc(rawTopic)}</b> hace parte de <b>${esc(targetLabel)}</b>.<br><br>${esc(modeSummary)} Puedes activarlo ahora mismo en un toque: <b>tus cuentas, movimientos y saldos actuales siguen intactos</b>.`,
            intentId: matchedSkill?.id || (isTargetExpert ? 'BRIDGE_EXPERT' : 'BRIDGE_INTERMEDIATE'),
            gatedByMode: requiredMode,
            replayQuery: String(userQuery || '').slice(0, 500),
            actions: [
                { cmd: 'setLumenMode', args: [requiredMode], label: `Activar ${targetLabel}`, icon: 'check', variant: 'primary' },
                { cmd: 'openLumenModeSelector', args: ['lumi'], label: 'Ver modos', icon: 'sliders', variant: 'secondary' }
            ]
        };
    };

    const applyLumiModePolicyToResult = (rawResult, safeInput) => {
        if (!rawResult) return rawResult;
        const activeMode = getActiveLumiUiMode();
        const activeRank = getLumiUiModeRank(activeMode);
        if (activeRank >= 3) return rawResult;

        if (rawResult.intentId === 'H-01') {
            return buildModeAwareCapabilitiesResult(activeMode) || rawResult;
        }

        // Si hay desambiguación de intención donde todas las opciones requieren un modo superior, puentear directo
        if (rawResult.needsDisambiguation?.kind === 'intent' && Array.isArray(rawResult.needsDisambiguation.options)) {
            const optModes = rawResult.needsDisambiguation.options.map((opt) => {
                const sk = LUMI_SKILLS.find((s) => s.id === opt.id) || null;
                return { sk, reqMode: resolveRequiredModeForSkill(opt.id, sk) };
            });
            const allowedOpts = optModes.filter((o) => getLumiUiModeRank(o.reqMode) <= activeRank);
            if (allowedOpts.length === 0 && optModes.length > 0) {
                const highest = optModes.sort((a, b) => getLumiUiModeRank(b.reqMode) - getLumiUiModeRank(a.reqMode))[0];
                return buildLumiModeGraduationBridge(highest.reqMode, highest.sk, safeInput);
            }
        }

        const rawIntentStr = String(rawResult.intentId || '').trim();
        let candidateIds = rawIntentStr
            ? rawIntentStr.split(/[+,|]/).map((s) => s.trim()).filter(Boolean)
            : [];

        if (candidateIds.length === 0 || rawIntentStr === 'COMPOUND') {
            const dataRef = typeof financeData !== 'undefined' ? financeData : safeParseLocal('myFinances', null);
            const nowRef = typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date();
            const probe = evaluateLumiIntent(safeInput, dataRef, nowRef, null);
            if (probe?.winner?.skill?.id) candidateIds = [probe.winner.skill.id];
        }

        let highestReqMode = 'essential';
        let highestSkill = null;

        candidateIds.forEach((cid) => {
            if (cid === 'DISAMBIGUATION') return;
            const sk = cid === 'H-55'
                ? { id: 'H-55', label: 'Buscador Forense de Historial', family: 'buscador' }
                : (LUMI_SKILLS.find((s) => s.id === cid) || null);
            const reqMode = resolveRequiredModeForSkill(cid, sk);
            if (getLumiUiModeRank(reqMode) > getLumiUiModeRank(highestReqMode)) {
                highestReqMode = reqMode;
                highestSkill = sk;
            }
        });

        if (getLumiUiModeRank(highestReqMode) > activeRank) {
            return buildLumiModeGraduationBridge(highestReqMode, highestSkill, safeInput);
        }

        return rawResult;
    };

    const recordLumiExchange = (userText, rawResult, sanitizedTitle, sanitizedAnswer, quickOptions, actions = []) => {
        const nowMs = Date.now();
        lumiMemory.lastActivityAt = nowMs;

        if (rawResult?.gatedByMode) {
            lumiMemory.pendingDisambiguation = null;
        } else if (rawResult?.needsDisambiguation) {
            lumiMemory.pendingDisambiguation = {
                ...rawResult.needsDisambiguation,
                intentId: rawResult.intentId && rawResult.intentId !== 'DISAMBIGUATION' ? rawResult.intentId : null,
                originalQuery: rawResult.needsDisambiguation.originalQuery || userText,
                baseEntities: rawResult.entities || null
            };
        } else {
            lumiMemory.pendingDisambiguation = null;
            const resolvedId = rawResult?.intentId || null;
            const skill = resolvedId ? LUMI_SKILLS.find((s) => s.id === resolvedId) : null;
            if (skill && skill.id !== 'H-02' && skill.id !== 'H-56') {
                lumiMemory.activeIntent = skill.id;
                lumiMemory.activeFamily = skill.family || null;
                lumiMemory.slots = skill.supportsFollowUp
                    ? extractSlotsForSkill(rawResult.entities, skill.inheritableEntities)
                    : {};
            } else if (resolvedId === 'H-55') {
                lumiMemory.activeIntent = 'H-55';
                lumiMemory.activeFamily = 'buscador';
                lumiMemory.slots = {};
            }
        }

        const safeActions = Array.isArray(actions)
            ? actions.map((a) => ({ cmd: a.cmd, args: [...a.args], label: a.label, icon: a.icon, variant: a.variant }))
            : [];
        const turnSeed = `${lumiSessionEpoch}_${nowMs}_${lumiMemory.turns.length}`;
        lumiMemory.turns.push(
            { id: `u_${turnSeed}`, role: 'user', text: String(userText || ''), title: '', answer: '', intentId: null, quickOptions: [], actions: [], ts: nowMs },
            { id: `l_${turnSeed}`, role: 'lumi', text: '', title: sanitizedTitle, answer: sanitizedAnswer, intentId: rawResult?.intentId || null, quickOptions, actions: safeActions, ts: nowMs }
        );
        if (lumiMemory.turns.length > LUMI_MAX_MESSAGES) {
            lumiMemory.turns.splice(0, lumiMemory.turns.length - LUMI_MAX_MESSAGES);
        }
    };

    const getSafeLumiHistory = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return [];
        return lumiMemory.turns.map((t) => ({
            id: t.id,
            role: t.role,
            text: t.text,
            title: t.title,
            answer: t.answer,
            intentId: t.intentId,
            quickOptions: Array.isArray(t.quickOptions) ? t.quickOptions.map((o) => ({ ...o })) : [],
            actions: Array.isArray(t.actions)
                ? t.actions.map((a) => ({ cmd: a.cmd, args: [...a.args], label: a.label, icon: a.icon, variant: a.variant }))
                : [],
            ts: t.ts
        }));
    };

    const getSafeLumiSessionMeta = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return null;
        expireLumiContextIfNeeded();
        return {
            epoch: lumiSessionEpoch,
            activeIntent: lumiMemory.activeIntent,
            activeFamily: lumiMemory.activeFamily,
            activeSlots: Object.keys(lumiMemory.slots),
            hasPendingDisambiguation: Boolean(lumiMemory.pendingDisambiguation),
            messageCount: lumiMemory.turns.length
        };
    };

    const FORENSIC_STOPWORDS = new Set([
        'que', 'cual', 'cuando', 'donde', 'cuanto', 'cuanta', 'cuantos', 'cuantas', 'como',
        'gaste', 'pague', 'compre', 'recibi', 'hice', 'fue', 'ultimo', 'ultima', 'ultimos',
        'movimiento', 'movimientos', 'gasto', 'gastos', 'ingreso', 'ingresos', 'compra', 'compras',
        'registro', 'registros', 'de', 'del', 'la', 'el', 'los', 'las', 'en', 'por', 'para', 'con',
        'mi', 'mis', 'me', 'se', 'un', 'una', 'este', 'esta', 'mes', 'ayer', 'hoy', 'hace', 'semanas', 'dias'
    ]);

    const runForensicHistorySearch = (ctx) => {
        const allTxs = (ctx.data.transactions || []).filter((t) => !t.isDeleted && (!t.isAdjustment || t.isCxcWriteOff) && !isCompanionTx(t));
        if (allTxs.length === 0) return null;

        let pool = allTxs;
        let scopeNote = '';
        if (ctx.entities?.horizonteTemporal) {
            const hz = ctx.entities.horizonteTemporal;
            pool = pool.filter((t) => {
                const iso = formatLocalIso(typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, ctx.now) : new Date(t.id));
                return iso >= hz.startDate && iso <= hz.endDate;
            });
            scopeNote = ` (${esc(hz.startDate)} a ${esc(hz.endDate)})`;
        } else if (ctx.entities?.mesOAnio?.monthId) {
            pool = pool.filter((t) => txMonthId(t) === ctx.entities.mesOAnio.monthId);
            scopeNote = ` (${esc(ctx.entities.mesOAnio.label)})`;
        }

        const searchTokens = ctx.qTokens.filter((w) => w.length >= 3 && !FORENSIC_STOPWORDS.has(w));
        let found = [];
        if (ctx.extAmt >= 1000) {
            const tol = Math.min(1000, Math.max(50, r2(ctx.extAmt * 0.05)));
            found = pool.filter((t) => Math.abs(r2(t.amount) - ctx.extAmt) <= tol);
        } else if (searchTokens.length > 0) {
            found = pool.filter((t) => {
                const tagsTxt = Array.isArray(t.tags) ? t.tags.join(' ') : '';
                const hay = normalizeText(`${t.description || ''} ${t.merchant || ''} ${t.category || ''} ${t.subcategory || ''} ${tagsTxt}`);
                return searchTokens.every((tok) => hay.includes(tok));
            });
        } else if (ctx.entities?.horizonteTemporal) {
            found = pool;
        }

        if (found.length === 0) return null;
        found.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
        const recent = found[0];
        const totalFound = r2(found.reduce((s, t) => s + r2(t.amount), 0));
        const isRecentCreditSale = typeof isCreditSaleTx === 'function' && isCreditSaleTx(recent);
        const isRecentCxcCol = recent.type === 'transfer' && String(recent.account || '').startsWith('CxC_') && r2(recent.realizedIncomeAmt || 0) > 0;
        const typeLabel = recent.isCxcWriteOff
            ? 'una condonación por cobrar'
            : (isRecentCreditSale ? 'una venta por cobrar' : (isRecentCxcCol ? 'un cobro a favor' : (recent.type === 'income' ? 'un ingreso' : (recent.type === 'transfer' ? 'una transferencia' : 'un gasto'))));
        const catLabel = cleanLabel(isRecentCxcCol ? (recent.realizedCategory || 'Cobro a favor') : (recent.category || (recent.type === 'transfer' ? 'Transferencia' : 'Movimiento')));
        const safeDate = esc(recent.date || '');
        const merchSuffix = recent.merchant ? ` en <b>${esc(recent.merchant)}</b>` : '';
        const msg = ctx.extAmt >= 1000
            ? `Encontré ${typeLabel} cercano a <b>${fmt(ctx.extAmt)}</b> el <b>${safeDate}</b> en <b>${catLabel}</b>${merchSuffix} ("${cleanLabel(recent.description)}") por <b>${fmt(recent.amount)}</b>.`
            : `El último registro encontrado${scopeNote} fue ${typeLabel} el <b>${safeDate}</b> en <b>${catLabel}</b>${merchSuffix} ("${cleanLabel(recent.description)}") por <b>${fmt(recent.amount)}</b>.`;
        const multiNote = found.length > 1
            ? renderTip(`En total encontré ${plural(found.length, 'movimiento coincidente', 'movimientos coincidentes')} que suman ${fmt(totalFound)}.`)
            : '';
        return {
            title: 'Esto encontré en tu historial',
            answer: `<span style="color:var(--accent);">${SVG.info}</span> ${msg}${multiNote}`,
            intentId: 'H-55'
        };
    };

    const buildDisambiguationResponse = (winner, runnerUp, ctx) => {
        const opt1 = esc(winner.skill.label);
        const opt2 = esc(runnerUp.skill.label);
        return {
            title: '¿A cuál de estas dos te refieres?',
            answer: `<span style="color:var(--accent);">${SVG.info}</span> Tu pregunta puede referirse a dos consultas distintas y prefiero no adivinar con tus cifras:<br><br>• <b>1. ${opt1}</b><br>• <b>2. ${opt2}</b>${renderTip('Responde con el número o elige una de las opciones para darte el dato exacto.')}`,
            intentId: 'DISAMBIGUATION',
            needsDisambiguation: {
                kind: 'intent',
                options: [
                    { id: winner.skill.id, label: winner.skill.label },
                    { id: runnerUp.skill.id, label: runnerUp.skill.label }
                ],
                originalQuery: ctx.raw
            }
        };
    };

    const buildSmartFallback = (ctx) => {
        if (ctx.entities?.mesOAnio?.label) {
            const pLbl = esc(ctx.entities.mesOAnio.label);
            return {
                title: `¿Qué deseas consultar sobre ${pLbl}?`,
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Dime qué dato específico quieres revisar para <b>${pLbl}</b>:<br><br>• <i>"¿Cuánto gasté en ${pLbl}?"</i><br>• <i>"¿Cómo fue mi presupuesto en ${pLbl}?"</i><br>• <i>"¿Cuáles fueron mis ingresos en ${pLbl}?"</i>`,
                intentId: 'H-56'
            };
        }
        const activeMode = getActiveLumiUiMode();
        const suggestions = [];
        if (ctx.extAmt > 0) {
            const amtTxt = typeof formatMoney === 'function' ? esc(formatMoney(ctx.extAmt)) : esc(String(ctx.extAmt));
            suggestions.push(`"¿Me alcanza para ${amtTxt}?"`);
            if (activeMode !== 'essential') {
                suggestions.push(`"¿Cuánto pago si difiero ${amtTxt} a 6 cuotas?"`);
            } else {
                suggestions.push('"¿Cuánto puedo gastar hoy?"');
            }
        } else if (activeMode === 'essential') {
            suggestions.push('"¿Cuánto puedo gastar hoy?"');
            suggestions.push('"¿Cómo voy con mi presupuesto?"');
            suggestions.push('"¿En qué se me fue la plata este mes?"');
            suggestions.push('"¿Cuánto debo en mis tarjetas?"');
        } else if (activeMode === 'intermediate') {
            suggestions.push('"Dame mi pulso de hoy"');
            suggestions.push('"¿Cómo voy con mi presupuesto?"');
            suggestions.push('"¿Con qué tarjeta me conviene pagar hoy?"');
            suggestions.push('"¿Cuánto pago en suscripciones al mes?"');
        } else {
            suggestions.push('"Dame mi briefing del día"');
            suggestions.push('"¿Cómo voy con mi presupuesto?"');
            suggestions.push('"¿Cuánto debo en mis tarjetas?"');
            suggestions.push('"¿Debo declarar renta este año?"');
        }
        return {
            title: 'No encontré esa consulta exacta',
            answer: `No logré identificar con seguridad qué cálculo o dato necesitas, así que prefiero no improvisar. Puedes probar con algo como:<br><br>${suggestions.map((s) => `• <i>${s}</i>`).join('<br>')}`,
            intentId: 'H-56'
        };
    };

    // --- HABILIDADES v2.3.1: COMERCIOS, CUENTAS REMUNERADAS, META DE AHORRO Y LUMEN EN PC ---
    const findMatchingMerchantInData = (ctx) => {
        const qNorm = ctx.q || '';
        if (!qNorm || qNorm.length < 3) return '';
        const seen = new Map();
        (ctx.data?.transactions || []).forEach((t) => {
            if (!t || t.isDeleted || !t.merchant) return;
            const rawM = String(t.merchant).trim();
            const normM = normalizeText(rawM);
            if (normM.length >= 3 && !seen.has(normM)) seen.set(normM, rawM);
        });
        let bestRaw = '';
        let bestLen = 0;
        seen.forEach((rawM, normM) => {
            const re = new RegExp(`(?:^|\\s)${normM.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`);
            if (re.test(qNorm) && normM.length > bestLen) {
                bestLen = normM.length;
                bestRaw = rawM;
            }
        });
        return bestRaw;
    };

    registerLumiSkills([
        {
            id: 'H-61',
            family: 'expenses_merchant',
            label: 'Gastos por comercio o establecimiento',
            priority: 90,
            phraseWeight: 82,
            phrases: [
                'principales comercios',
                'top comercios',
                'donde gaste mas',
                'donde compro mas',
                'en que comercio gaste',
                'en que tienda gaste',
                'gastos por comercio',
                'compras por comercio'
            ],
            keywords: ['comercio', 'comercios', 'establecimiento', 'establecimientos', 'tienda', 'tiendas', 'supermercado'],
            customScore: (ctx) => {
                let bonus = 0;
                if (/\b(comercios?|establecimientos?|tiendas?)\b/.test(ctx.q)) bonus += 68;
                if (/\b(donde\s+(?:gaste|compro|compre|pago)\s+mas)\b/.test(ctx.q)) bonus += 62;
                const matchedMerch = findMatchingMerchantInData(ctx);
                if (matchedMerch && /\b(gast[eao]|compr[eao]|pagu[eao]|llevo|cuanto)\b/.test(ctx.q)) {
                    bonus += 74;
                }
                return bonus;
            },
            execute: (ctx) => {
                const matchedMerch = findMatchingMerchantInData(ctx);
                const txs = (ctx.data?.transactions || []).filter((t) =>
                    t && !t.isDeleted && !t.isAdjustment && t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')
                );

                if (matchedMerch) {
                    const normTarget = normalizeText(matchedMerch);
                    const monthMatches = txs.filter((t) => txMonthId(t) === ctx.targetMonthId && normalizeText(t.merchant || '') === normTarget);
                    const allMatches = txs.filter((t) => normalizeText(t.merchant || '') === normTarget);
                    const useMonth = monthMatches.length > 0;
                    const list = useMonth ? monthMatches : allMatches;
                    const sum = r2(list.reduce((s, t) => s + r2(t.amount), 0));
                    const scopeTxt = useMonth ? `en este periodo (${esc(ctx.targetMonthId)})` : 'en tu historial acumulado';
                    return {
                        title: `Compras en ${esc(matchedMerch)}`,
                        answer: `${ctx.nameTag}registras <b>${list.length} movimiento${list.length === 1 ? '' : 's'}</b> en <b>${esc(matchedMerch)}</b> ${scopeTxt} por un total de <b>${fmt(sum)}</b>.`
                    };
                }

                const totals = new Map();
                let monthMerchSum = 0;
                txs.filter((t) => txMonthId(t) === ctx.targetMonthId && t.merchant).forEach((t) => {
                    const mLbl = String(t.merchant).trim();
                    if (!mLbl) return;
                    const amt = r2(t.amount);
                    totals.set(mLbl, r2((totals.get(mLbl) || 0) + amt));
                    monthMerchSum = r2(monthMerchSum + amt);
                });

                if (totals.size === 0) {
                    return {
                        title: 'Comercios del periodo',
                        answer: `${ctx.nameTag}aún no tienes gastos con el campo <b>Comercio o lugar</b> diligenciado en este periodo. Al registrar un movimiento con <b>+</b>, escribe el comercio (ej. supermercado, cafetería, farmacia) para ver tu ranking automático.`
                    };
                }

                const top = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
                const rows = top.map(([name, val], i) => {
                    const pct = monthMerchSum > 0 ? Math.round((val / monthMerchSum) * 100) : 0;
                    return `${i + 1}. <b>${esc(name)}</b>: ${fmt(val)} <i>(${pct}%)</i>`;
                }).join('<br>');

                return {
                    title: 'Principales comercios del periodo',
                    answer: `${ctx.nameTag}estos son los establecimientos donde más has gastado en <b>${esc(ctx.targetMonthId)}</b> (total con comercio: <b>${fmt(monthMerchSum)}</b>):<br><br>${rows}`
                };
            }
        },
        {
            id: 'H-62',
            family: 'remunerated_accounts',
            label: 'Rendimiento de cuentas remuneradas (% E.A.)',
            priority: 92,
            phraseWeight: 85,
            phrases: [
                'cuenta remunerada',
                'cuentas remuneradas',
                'cuanto me rentan mis cuentas',
                'rendimiento de mis cuentas',
                'cuanto gano en intereses en mis cuentas',
                'tasa efectiva de mis cuentas'
            ],
            keywords: ['remunerada', 'remuneradas', 'rentan', 'pibank', 'lulo', 'uala', 'cajitas'],
            penalties: [/\bcdt\b|\bcdat\b/],
            customScore: (ctx) => {
                if (/\bcdt\b|\bcdat\b/.test(ctx.q)) return 0;
                if (/\b(remunerad[ao]s?|rentan\s+mis\s+cuentas|rendimiento\s+de\s+mis\s+cuentas|tasa\s+efectiva\s+de\s+mis\s+cuentas)\b/.test(ctx.q)) {
                    return 75;
                }
                return 0;
            },
            execute: (ctx) => {
                const summary = typeof getRemuneratedPortfolioSummary === 'function'
                    ? getRemuneratedPortfolioSummary(ctx.balances)
                    : null;
                if (!summary || summary.count === 0) {
                    return {
                        title: 'Cuentas de ahorro remuneradas',
                        answer: `${ctx.nameTag}todavía no has marcado ninguna cuenta con <b>tasa % E.A.</b> Entra a <b>Cuentas y Liquidez</b>, abre tu cuenta (ej. tu cuenta de ahorros digital o tradicional) y activa <b>Cuenta remunerada (% E.A.)</b> para proyectar tu rendimiento neto diario, mensual y anual.`
                    };
                }
                const avgStr = String(r2(summary.avgRateEA)).replace('.', ',');
                const detail = summary.items.slice(0, 4).map((it) => {
                    const nm = cleanLabel(it.account?.name || 'Cuenta');
                    const rStr = String(r2(it.rateEA)).replace('.', ',');
                    return `• <b>${nm}</b> (${rStr}% E.A.): saldo <b>${fmt(it.balance)}</b> → <span style="color:var(--positive);"><b>+${fmt(it.monthlyNet)}/mes</b></span> neto`;
                }).join('<br>');

                return {
                    title: 'Rendimiento de tus Cuentas Remuneradas',
                    answer: `${ctx.nameTag}tienes <b>${summary.count} cuenta${summary.count === 1 ? '' : 's'} remunerada${summary.count === 1 ? '' : 's'}</b> con un saldo conjunto de <b>${fmt(summary.totalBalance)}</b> (tasa ponderada: <b>${avgStr}% E.A.</b>):<br><br>• Rendimiento mensual neto est.: <span style="color:var(--positive);"><b>+${fmt(summary.totalMonthlyNet)}/mes</b></span><br>• Proyección anual neta est.: <span style="color:var(--positive);"><b>+${fmt(summary.totalAnnualNet)}/año</b></span><br><br>${detail}`
                };
            }
        },
        {
            id: 'H-63',
            family: 'budget_savings_goal',
            label: 'Meta de ahorro mensual y presupuesto porcentual',
            priority: 92,
            phraseWeight: 84,
            phrases: [
                'meta de ahorro del mes',
                'como voy con mi meta de ahorro',
                'cuanto me falta para mi meta de ahorro',
                'presupuesto por porcentaje',
                'porcentaje de mis ingresos en presupuesto'
            ],
            keywords: ['meta', 'ahorro', 'porcentaje'],
            penalties: [/\bbolsillos?\b/],
            customScore: (ctx) => {
                if (/\bbolsillos?\b/.test(ctx.q)) return 0;
                if (/\b(meta\s+de\s+ahorro|presupuesto\s+por\s+porcentaje|porcentaje\s+de\s+(?:mis\s+)?ingresos)\b/.test(ctx.q)) {
                    return 76;
                }
                return 0;
            },
            execute: (ctx) => {
                const goal = typeof evaluateMonthlySavingsGoal === 'function'
                    ? evaluateMonthlySavingsGoal(ctx.targetMonthId)
                    : null;
                const pctCats = (ctx.data?.categories?.expense || []).filter((c) => c && !c.isArchived && Number(c.pctOfIncome) > 0);
                const pctLines = pctCats.length > 0
                    ? `<br><br><b>Categorías por % de ingresos:</b><br>${pctCats.slice(0, 5).map((c) => `• ${cleanLabel(c.name)}: <b>${String(c.pctOfIncome).replace('.', ',')}%</b>`).join('<br>')}`
                    : '';

                if (!goal || !goal.configured) {
                    return {
                        title: 'Meta de ahorro del mes',
                        answer: `${ctx.nameTag}aún no has fijado una <b>Meta de ahorro mensual</b> en la pestaña <b>Presupuesto</b>. Puedes definirla como un monto fijo en pesos o como un porcentaje automático de tus ingresos.${pctLines}`
                    };
                }

                const statusLine = goal.remaining <= 0
                    ? `¡Ya superaste tu objetivo del periodo (<b>${goal.rawPct}%</b> cumplido)!`
                    : `Te faltan <b>${fmt(goal.remaining)}</b> para completar el objetivo (avance: <b>${goal.rawPct}%</b>).`;

                return {
                    title: 'Avance de tu Meta de Ahorro',
                    answer: `${ctx.nameTag}en <b>${esc(ctx.targetMonthId)}</b> llevas <b>${fmt(goal.achieved)}</b> frente a tu meta de <b>${fmt(goal.targetAmount)}</b>${goal.pctGoal > 0 ? ` (${String(goal.pctGoal).replace('.', ',')}% de tus ingresos)` : ''}.<br><br>${statusLine}${pctLines}`
                };
            }
        },
        {
            id: 'H-64',
            family: 'support',
            label: 'Lumen en PC, atajos de teclado y comprobantes',
            priority: 68,
            phrases: [
                'lumen en pc',
                'usar lumen en pc',
                'abrir en mi computador',
                'conectar al computador',
                'conectar al pc',
                'atajos de teclado',
                'adjuntar comprobante',
                'foto de recibo',
                'foto de factura',
                'paquete compartido',
                'lumen pack'
            ],
            keywords: ['computador', 'pc', 'hotspot', 'qr', 'atajos', 'comprobante', 'recibo'],
            execute: (ctx) => {
                if (/\b(recibo|comprobante|factura|foto)\b/.test(ctx.q)) {
                    return {
                        title: 'Comprobantes fotográficos cifrados',
                        answer: `Al crear o editar un movimiento en <b>+</b>, toca el botón <b>Recibo</b> (o arrastra una imagen a la ventana). Lumen optimiza la foto localmente, la cifra con <b>AES-256-GCM</b> cuando tu bóveda tiene PIN/Clave Maestra y la incluye automáticamente en tus copias de seguridad <b>.lumen</b>.`
                    };
                }
                if (/\b(lumen\s*pack|paquete\s+compartido)\b/.test(ctx.q)) {
                    return {
                        title: 'Paquete Compartido (.lumen-pack)',
                        answer: `En <b>Mi Perfil › Copia de Seguridad › Paquete Compartido</b> puedes exportar solo un mes, un viaje (<b>#etiqueta</b>) o una cuenta cifrada con contraseña para fusionar gastos con tu pareja o familia sin duplicados ni servidores.`
                    };
                }
                return {
                    title: 'Lumen en PC (Wi-Fi y Hotspot Local)',
                    answer: `Abre el menú lateral en tu teléfono Android y toca <b>Lumen en PC</b>:<br><br>1. Funciona en tu misma <b>red Wi-Fi</b> o activando el <b>Hotspot del celular</b> (sin consumir datos ni subir nada a la nube).<br>2. Escribe la dirección local o escanea el <b>QR</b> en el navegador de tu computador e ingresa el código temporal de <b>6 dígitos</b>.<br>3. En pantallas grandes disfrutas <b>Lumen Bento Desktop</b> con atajos rápidos (<b>N</b> nuevo movimiento, <b>/</b> buscar, <b>P</b> privacidad, <b>Esc</b> cerrar), Drag & Drop de CSV/fotos y <b>0 datos guardados</b> en el disco del PC.`
                };
            }
        }
    ]);

    const NON_COMPOUND_PHRASE_RE = /\b(50\s*[\/ ]\s*30\s*[\/ ]\s*20|activos\s+y\s+pasivos|cortes\s+y\s+pagos|cortan\s+y\s+vencen|cesantias\s+e\s+intereses|cdt\s+y\s+cdat|pin\s+y\s+(?:huella|clave)|privacidad\s+y\s+copia|informacion\s+y\s+como\s+hago\s+backup|mayor\s+saldo|wifi\s+y\s+hotspot|celular\s+y\s+pc)\b/;

    const tryExecuteCompoundQuery = (rawQuestion, data, now, sessionCtx, baseEntities) => {
        const normFull = normalizeText(rawQuestion);
        if (NON_COMPOUND_PHRASE_RE.test(normFull)) return null;

        const parts = rawQuestion
            .split(/\?\s+(?=[¿a-záéíóúñ])|\s+(?:y\s+tambi[eé]n|y\s+adem[aá]s|adem[aá]s|pero\s+tambi[eé]n)\s+|\s+y\s+(?=(?:¿\s*)?(?:cu[aá]nt|cu[aá]l|c[oó]mo|cu[aá]ndo|d[oó]nde|qu[eé]\s+|me\s+queda))/i)
            .map((p) => p.trim())
            .filter((p) => p.length >= 6);

        if (parts.length < 2) return null;
        const clauseA = parts[0];
        const clauseB = parts[1];

        const evA = evaluateLumiIntent(clauseA, data, now, sessionCtx, null);
        const evB = evaluateLumiIntent(clauseB, data, now, sessionCtx, null);

        if (evA.winner && evB.winner && evA.winner.skill.id === evB.winner.skill.id) return null;

        if (evA.winner?.skill.id === 'H-15' && (evB.winner?.skill.id === 'H-54' || evB.winner?.skill.id === 'H-18') && baseEntities.monto > 0) {
            const execCtxA = buildLumiSkillContext(clauseA, data, now, baseEntities);
            const outA = evA.winner.skill.execute(execCtxA);
            const months = Math.max(1, baseEntities.cuotas || 6);
            const allCards = (data.customAccounts || []).filter((a) => a.category === 'credit_card');
            const refCard = (baseEntities.cuentaOCard ? allCards.find((c) => String(c.id) === String(baseEntities.cuentaOCard.id)) : null) || allCards.find((c) => c.isDefault) || allCards.find((c) => parseFloat(c.rate) > 0) || allCards[0] || null;
            const zeroIntMax = parseInt(refCard?.zeroInterestMax, 10) || 0;
            const isZero = Boolean(baseEntities.sinInteres || months === 1 || (refCard && zeroIntMax > 0 && months <= zeroIntMax));
            const rate = isZero ? 0 : (baseEntities.tasa?.valor || parseFloat(refCard?.rate || 0) || 2.2);
            const rateType = baseEntities.tasa?.tipo === 'annual' ? 'annual' : (String(refCard?.rateType || 'monthly').toLowerCase() === 'annual' ? 'annual' : 'monthly');
            const monthlyQuota = isZero
                ? r2(baseEntities.monto / months)
                : (typeof calculateAmortization === 'function' ? calculateAmortization(baseEntities.monto, months, rate, rateType).payment : r2(baseEntities.monto / months));
            const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(execCtxA.monthId, execCtxA.snap) : null;
            const safeNow = safe ? r2(safe.safeToSpend) : getLiquidAssetsTotal(data, execCtxA.balances);
            const safeAfterQuota = r2(safeNow - monthlyQuota);
            const impactBlock = `<div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--border-color);"><strong style="display:block; color:var(--accent); font-size:0.7812rem; margin-bottom:4px;">Impacto en tu Libre Seguro Hoy</strong>Tu Libre Seguro actual es <b>${fmt(safeNow)}</b>. Apartando la primera cuota (${fmt(monthlyQuota)}), te quedarían <strong style="color:${safeAfterQuota >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(safeAfterQuota)}</strong> libres para gastar este mes.</div>`;
            return {
                title: 'Simulación a cuotas e impacto en caja',
                answer: `${outA.answer}${impactBlock}`,
                intentId: 'H-15',
                compoundIntents: ['H-15', 'H-54']
            };
        }

        if (evA.winner && evB.winner && evA.winner.score >= 42 && evB.winner.score >= 42) {
            const resA = evA.winner.skill.execute(evA.ctx);
            const resB = evB.winner.skill.execute(evB.ctx);
            if (resA && resB) {
                return {
                    title: `${resA.title} y ${resB.title}`,
                    answer: `<div><strong style="display:block; color:var(--accent); font-size:0.7812rem; margin-bottom:4px;">1. ${esc(resA.title)}</strong>${resA.answer}</div><div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--border-color);"><strong style="display:block; color:var(--accent); font-size:0.7812rem; margin-bottom:4px;">2. ${esc(resB.title)}</strong>${resB.answer}</div>`,
                    intentId: evA.winner.skill.id,
                    compoundIntents: [evA.winner.skill.id, evB.winner.skill.id]
                };
            }
        }

        if ((evA.winner && evA.winner.score >= 42 && !evB.winner) || (evB.winner && evB.winner.score >= 42 && !evA.winner)) {
            const validEv = evA.winner ? evA : evB;
            const missingRaw = evA.winner ? clauseB : clauseA;
            const fullEv = evaluateLumiIntent(rawQuestion, data, now, sessionCtx, baseEntities);
            if (fullEv.winner && fullEv.winner.score > validEv.winner.score + 10) return null;
            const resValid = validEv.winner.skill.execute(validEv.ctx);
            if (resValid) {
                const honestNote = `<div style="margin-top:12px; padding-top:10px; border-top:1px dashed var(--border-color); font-size:0.75rem; color:var(--text-muted);">${SVG.info}Sobre <i>"${esc(missingRaw)}"</i>: no cuento con datos ni predicciones externas para responder esa parte porque opero 100% sin conexión con tu información local.</div>`;
                return {
                    title: resValid.title,
                    answer: `${resValid.answer}${honestNote}`,
                    intentId: validEv.winner.skill.id
                };
            }
        }

        return null;
    };

    const ELLIPTIC_FOLLOWUP_RE = /^(?:y\b|ahora\b|ponle\b|cambiale\b|con\s+|a\s+\d|en\s+|para\s+|sin\s+|de\s+contado\b|si\s+la\s+pago\b|si\s+lo\s+pago\b)/;

    const dispatchLumiQuery = (rawQuestion, sessionCtx = null, entitiesOverride = null) => {
        const raw = String(rawQuestion || '').trim();
        const data = typeof financeData !== 'undefined' ? financeData : safeParseLocal('myFinances', null);
        const now = typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date();

        // 1. Si hay una desambiguación pendiente de turno previo, intentar resolverla primero
        if (!entitiesOverride && lumiMemory.pendingDisambiguation) {
            const resolvedDisamb = tryResolvePendingDisambiguation(raw, data, now);
            if (resolvedDisamb) return resolvedDisamb;
        }

        const preCtx = buildLumiSkillContext(raw, data, now, entitiesOverride);

        if (preCtx.isPureGreeting) {
            const greetSkill = LUMI_SKILLS.find((s) => s.id === 'H-02');
            return greetSkill ? { ...greetSkill.execute(preCtx), intentId: 'H-02', entities: preCtx.entities } : buildSmartFallback(preCtx);
        }

        // 2. Detección y resolución de repregunta multi-turno con herencia selectiva
        const activeSkill = (sessionCtx && sessionCtx.activeIntent)
            ? LUMI_SKILLS.find((s) => s.id === sessionCtx.activeIntent && s.supportsFollowUp)
            : null;

        if (activeSkill && !entitiesOverride && data && Array.isArray(data.customAccounts)) {
            const inheritableList = Array.isArray(activeSkill.inheritableEntities) ? activeSkill.inheritableEntities : [];
            const hasFreshInheritable = inheritableList.some((k) => hasEntityValue(k, preCtx.entities[k]));
            const isElliptic = ELLIPTIC_FOLLOWUP_RE.test(preCtx.q) || preCtx.qTokens.length <= 5;

            if (hasFreshInheritable && isElliptic) {
                const rawCheck = evaluateLumiIntent(raw, data, now, null, preCtx.entities);
                const isCardHelperCollision = activeSkill.id === 'H-15' && rawCheck.winner?.skill.id === 'H-52' && Boolean(preCtx.entities?.cuentaOCard || preCtx.entities?.ambiguities?.cuentaOCard);
                const strongNewIntent = Boolean(
                    rawCheck.winner &&
                    rawCheck.winner.skill.id !== activeSkill.id &&
                    !isCardHelperCollision &&
                    (
                        rawCheck.winner.score >= 55 ||
                        (rawCheck.phraseHits > 0 && rawCheck.winner.skill.family !== activeSkill.family) ||
                        (rawCheck.winner.skill.family !== activeSkill.family && rawCheck.winner.score >= 42 && preCtx.qTokens.length >= 5)
                    )
                );

                if (!strongNewIntent) {
                    const { merged, inheritedKeys, modifiedKeys } = mergeFollowUpEntities(preCtx.entities, sessionCtx.slots || {}, activeSkill);
                    const mergedCtx = buildLumiSkillContext(raw, data, now, merged);
                    const out = activeSkill.execute(mergedCtx);
                    if (out) {
                        const ctxBanner = buildFollowUpContextBanner(merged, inheritedKeys, modifiedKeys);
                        return {
                            ...out,
                            answer: `${ctxBanner}${out.answer}`,
                            intentId: activeSkill.id,
                            entities: merged,
                            inheritedKeys,
                            modifiedKeys
                        };
                    }
                }
            }
        }

        const evalRes = evaluateLumiIntent(raw, data, now, sessionCtx, preCtx.entities);
        const supportOrEdu = new Set(['H-01', 'H-03', 'H-04', 'H-05', 'H-06', 'H-07', 'H-08', 'H-09', 'H-10', 'H-64']);
        if (evalRes.winner && supportOrEdu.has(evalRes.winner.skill.id) && evalRes.winner.score >= 48) {
            return { ...evalRes.winner.skill.execute(evalRes.ctx), intentId: evalRes.winner.skill.id, entities: evalRes.ctx.entities };
        }

        if (!data || !Array.isArray(data.customAccounts)) {
            return {
                title: 'Aún estamos empezando',
                answer: 'Todavía no tienes cuentas creadas en Lumen. Registra tu primera cuenta o saldo inicial en el inicio y empezamos a analizar tus números juntos.',
                intentId: null,
                entities: preCtx.entities
            };
        }

        const compoundRes = tryExecuteCompoundQuery(raw, data, now, sessionCtx, preCtx.entities);
        if (compoundRes) {
            return { ...compoundRes, entities: preCtx.entities };
        }

        if (evalRes.ambiguous) {
            return { ...buildDisambiguationResponse(evalRes.winner, evalRes.runnerUp, evalRes.ctx), entities: evalRes.ctx.entities };
        }

        if (evalRes.winner) {
            const out = evalRes.winner.skill.execute(evalRes.ctx);
            if (out) {
                return { ...out, intentId: evalRes.winner.skill.id, score: evalRes.winner.score, entities: evalRes.ctx.entities };
            }
        }

        const forensic = runForensicHistorySearch(evalRes.ctx);
        if (forensic) {
            return { ...forensic, entities: evalRes.ctx.entities };
        }

        return { ...buildSmartFallback(evalRes.ctx), entities: evalRes.ctx.entities };
    };

    const runSafeAskLumi = (rawQuestion) => {
        if (window.LumenSecurity?.isVaultLocked?.()) {
            purgeLumiForLock();
            return {
                title: 'Bóveda bloqueada',
                answer: 'Desbloquea Lumen con tu PIN o huella para consultar tus cifras financieras.',
                intentId: null,
                quickOptions: [],
                actions: [],
                epoch: lumiSessionEpoch
            };
        }
        expireLumiContextIfNeeded();
        const safeInput = String(rawQuestion || '').replace(/[<>]/g, '').slice(0, 500);
        const turnEpoch = lumiSessionEpoch;
        try {
            const sessionSnapshot = {
                activeIntent: lumiMemory.activeIntent,
                activeFamily: lumiMemory.activeFamily,
                slots: lumiMemory.slots
            };
            const rawDispatched = dispatchLumiQuery(safeInput, sessionSnapshot, null) || { title: 'Lumi', answer: '' };
            const result = applyLumiModePolicyToResult(rawDispatched, safeInput) || rawDispatched;
            const cleanTitle = sanitizeLumiFragment(result.title);
            const cleanAnswer = sanitizeLumiFragment(result.answer);
            const quickOptions = result.gatedByMode ? [] : buildQuickOptionsFromResult(result);
            const actions = resolveLumiContextualActions(result);

            if (turnEpoch === lumiSessionEpoch && !window.LumenSecurity?.isVaultLocked?.()) {
                recordLumiExchange(safeInput, result, cleanTitle, cleanAnswer, quickOptions, actions);
            }

            return {
                title: cleanTitle,
                answer: cleanAnswer,
                intentId: result.intentId || null,
                gatedByMode: result.gatedByMode || null,
                quickOptions,
                actions,
                epoch: lumiSessionEpoch
            };
        } catch (err) {
            return {
                title: 'No pude completar esa consulta',
                answer: sanitizeLumiFragment('Ocurrió un inconveniente al leer ese dato en este momento. Intenta reformular tu pregunta o verifica tus registros en Lumen.'),
                intentId: null,
                quickOptions: [],
                actions: [],
                epoch: lumiSessionEpoch
            };
        }
    };

    if (typeof rawAskLumi === 'function') {
        window.askLumi = runSafeAskLumi;

    // Habilidades oficiales Reforma Tributaria 2027 (Ley de Rescate Económico) y Dividendos
    registerLumiSkills([
        {
            id: 'H-REFORMA-2027',
            family: 'impuestos',
            label: 'Reforma Tributaria 2027 (Ley de Rescate Económico)',
            priority: 95,
            minThreshold: 40,
            phrases: [
                'reforma tributaria', 'reforma tributaria 2027', 'ley de rescate',
                'ley de rescate economico', 'cambio de ano 2027', 'vigencia 2027',
                'salud progresiva', 'tramo del 9', '65 uvt', 'fuerza publica',
                'pila contratistas', 'contratista 2027'
            ],
            keywords: ['reforma', 'rescate', '2027', 'progresiva', 'contratista', 'pila'],
            customScore: (ctx) => {
                const q = ctx?.q || '';
                if (/reforma\s*tributaria|ley\s*de\s*rescate|cambio\s*(de\s*)?ano\s*2027|vigencia\s*2027|salud\s*progresiva|65\s*uvt|tramo\s*(del\s*)?9\s*%|fuerza\s*publica|ff\s*mm|pila\s*contratista|contratista\s*2027/.test(q)) {
                    return 135;
                }
                return 0;
            },
            execute: () => {
                const pAct = typeof getTaxParams === 'function' ? getTaxParams() : { year: 2026, uvt: 52374, smmlv: 1750905 };
                const p27 = typeof getTaxParamsForYear === 'function' ? getTaxParamsForYear(2027) : { year: 2027, uvt: 55673, smmlv: 1927746, transportAid: 294254 };
                const salCfg = safeParseLocal('myFinancesSalary', null);
                const fmtVal = (v) => (typeof fmt === 'function' ? fmt(v) : (typeof formatMoney === 'function' ? formatMoney(v) : ('$ ' + v)));

                let personalLine = '';
                if (salCfg && Number(salCfg.basicSalary) > 0 && typeof compareInterannualPayrollAndTax === 'function') {
                    const cmp = compareInterannualPayrollAndTax({
                        baseYear: 2026,
                        simYear: 2027,
                        salaryConfig: salCfg,
                        simBasicSalary: salCfg.basicSalary
                    });
                    const pr = cmp?.payroll;
                    if (pr) {
                        const sign = pr.netDiff > 0 ? '+' : '';
                        const retTxt = pr.simRet > 0
                            ? ('Retefuente 2027 estimada: <b>-' + fmtVal(pr.simRet) + '/mes</b> (' + String(pr.simNumeroUVT).replace('.', ',') + ' UVT)')
                            : ('Sin Retefuente en 2027 (<b>' + String(pr.simNumeroUVT).replace('.', ',') + ' UVT</b>, por debajo de ' + pr.simMinRetUVT + ' UVT)');
                        personalLine = '<br><br><b>Impacto estimado en tu salario (' + fmtVal(salCfg.basicSalary) + '):</b><br>' +
                            '• Variación neta mensual: <b>' + sign + fmtVal(pr.netDiff) + '/mes</b> (Salud 2027: <b>' + String(pr.simHealthRatePct).replace('.', ',') + '%</b>).<br>' +
                            '• ' + retTxt + '.';
                    }
                }

                return {
                    title: 'Reforma 2027 (Ley de Rescate Económico)',
                    answer:
                        'Tu vigencia activa hoy en Lumen es <b>' + (pAct.year || 2026) + '</b>. Tú decides cuándo activar <b>2027</b> en <b>Perfil › Parámetros Legales › Revisar y activar</b> (tu cierre 2026 queda guardado intacto).<br><br>' +
                        '• <b>Indicadores base editables 2027:</b> UVT <b>' + fmtVal(p27.uvt) + '</b> · SMMLV <b>' + fmtVal(p27.smmlv) + '</b> · Aux. transporte <b>' + fmtVal(p27.transportAid) + '</b>.<br>' +
                        '• <b>Salud progresiva:</b> 4% hasta 3 SMMLV y del 4,5% al 6,5% en salarios altos (12,5% a 14% en independientes).<br>' +
                        '• <b>Retefuente Art. 383:</b> nuevo tramo del <b>9% desde 65 UVT</b> (exento para <b>Fuerza Pública</b>) y topes anuales de 630 / 1.180 UVT.<br>' +
                        '• <b>Contratistas y Renta 2027:</b> retención directa de PILA desde abril 2027, tope de ingresos en <b>1.040 UVT</b> y Dividendos al <b>10%</b> sobre 300 UVT.' +
                        personalLine +
                        '<br><br><i>Cifras referenciales sujetas a decretos oficiales y sanción presidencial.</i>'
                };
            }
        },
        {
            id: 'H-DIVIDENDOS',
            family: 'impuestos',
            label: 'Dividendos y Cédula Propia (Renta 2027)',
            priority: 95,
            minThreshold: 40,
            phrases: [
                'como registro dividendos', 'registrar dividendos', 'impuesto dividendos',
                'cedula de dividendos', 'dividendos 2027', 'mis dividendos'
            ],
            keywords: ['dividendo', 'dividendos'],
            customScore: (ctx) => {
                const q = ctx?.q || '';
                if (/\bdividendo(s)?\b/.test(q) && !/\b(gasto|cuanto\s+gaste)\b/.test(q)) {
                    return 140;
                }
                return 0;
            },
            execute: () => {
                const pAct = typeof getTaxParams === 'function' ? getTaxParams() : { year: 2026, uvt: 52374 };
                const p27 = typeof getTaxParamsForYear === 'function' ? getTaxParamsForYear(2027) : { year: 2027, uvt: 55673 };
                const rAct = typeof checkRentaDeclaration === 'function' ? checkRentaDeclaration(pAct.year || 2026) : null;
                const divNow = rAct?.current?.dividendos || 0;
                const exento300 = Math.round((p27.uvt || 55673) * 300);
                const fmtVal = (v) => (typeof fmt === 'function' ? fmt(v) : (typeof formatMoney === 'function' ? formatMoney(v) : ('$ ' + v)));

                return {
                    title: 'Dividendos en Lumen y Renta 2027',
                    answer:
                        'Para registrar tus dividendos (acciones, ETFs o utilidades), entra a <b>(+) › Ingreso</b> y elige <b>Rendimientos › Dividendos</b> (o escribe <i>Dividendo</i> en la descripción).<br><br>' +
                        '• <b>Cómo tributan desde 2027 (Ley de Rescate):</b> pasan a una <b>cédula propia</b> aparte de tu salario: <b>0% hasta 300 UVT</b> (~' + fmtVal(exento300) + ' con UVT 2027) y <b>10% sobre el exceso</b>.<br>' +
                        '• <b>En tu año activo (' + (pAct.year || 2026) + '):</b> llevas registrados <b>' + fmtVal(divNow) + '</b> en dividendos.<br><br>' +
                        '<i>Dato referencial: confirma los valores definitivos con tu certificado anual y contador.</i>'
                };
            }
        }
    ]);
    }

    const runSafeExtractEntities = (rawText) => {
        if (window.LumenSecurity?.isVaultLocked?.()) return null;
        const safeText = String(rawText || '').replace(/[<>]/g, '').slice(0, 500);
        const data = typeof financeData !== 'undefined' ? financeData : safeParseLocal('myFinances', null);
        const now = typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date();
        return extractLumiEntities(safeText, data, now);
    };

    // ============================================================
    // HABILIDADES OFICIALES ADICIONALES + RESCATE H-42 (TASA AHORRO)
    // ============================================================
    registerLumiSkills([
        // H-57 (Fase 3): Detector de Anomalías Financieras de los últimos 90 días
        {
            id: 'H-57',
            label: 'Anomalías financieras (90 días)',
            family: 'presupuesto_gasto',
            phrases: [
                'gastos raros', 'gasto raro', 'gastos inusuales', 'gasto inusual',
                'gastos atipicos', 'gasto atipico', 'gastos extranos', 'cobros raros',
                'cobros inusuales', 'movimientos raros', 'algo raro en mis gastos',
                'anomalias financieras', 'alzas silenciosas', 'alza silenciosa',
                'subio alguna suscripcion', 'suscripcion subio', 'suscripcion me subio',
                'subieron mis suscripciones', 'subio algun cobro'
            ],
            phraseWeight: 64,
            keywords: ['anomalia', 'anomalias', 'inusual', 'inusuales', 'atipico', 'atipicos', 'raros', 'extranos', 'silenciosas'],
            customScore: (ctx) => {
                let bonus = 0;
                const hasHikeVerb = /\b(subio|subieron|aumento|aumentaron|alza|alzas|mas\s+caro|mas\s+cara)\b/.test(ctx.q);
                const hasSubTarget = /\b(suscripcion|suscripciones|recurrente|recurrentes|netflix|spotify|icloud|disney|prime|hbo|plan|cobro|cobros)\b/.test(ctx.q);
                if (hasHikeVerb && hasSubTarget) bonus += 68;
                if (/\b(90\s*dias|3\s*meses|tres\s*meses)\b/.test(ctx.q) && /\b(raro|raros|inusual|inusuales|atipic|anomali|alza|subio|patron|ritmo|fuga)\b/.test(ctx.q)) {
                    bonus += 26;
                }
                return bonus;
            },
            penalties: ['diferir', 'cuotas', 'cdt', 'cdat', 'declarar renta', '4x1000'],
            minThreshold: 40,
            execute: (ctx) => {
                if (typeof evaluate90DayFinancialAnomalies !== 'function') {
                    return {
                        title: 'Radar de anomalías no disponible',
                        answer: 'Recarga Lumen para activar el detector de anomalías de los últimos 90 días.'
                    };
                }

                const res = evaluate90DayFinancialAnomalies({ refDate: ctx.now, maxAnomalies: 3 });
                if (res.status === 'locked') {
                    return {
                        title: 'Bóveda bloqueada',
                        answer: 'Desbloquea Lumen para consultar el análisis de tus últimos 90 días.'
                    };
                }

                if (res.status === 'insufficient_history') {
                    return {
                        title: 'Aún construyendo tu línea base (90 días)',
                        answer: `<span style="color:var(--info);">${SVG.info}</span> ${ctx.nameTag}todavía tienes historial reciente en Lumen (necesito al menos 2 meses de gastos cerrados dentro de los últimos 90 días para medir aceleraciones reales sin darte falsas alarmas).${renderTip('A medida que registres tus movimientos, detectaré automáticamente alzas silenciosas en suscripciones, categorías aceleradas y picos de micro-gastos.')}`,
                        actions: [
                            { cmd: 'openHistoryFilterFlow', args: ['expense'], label: 'Ver gastos', icon: 'receipt', variant: 'primary' },
                            { cmd: 'openSubscriptionsFlow', args: [], label: 'Ver recurrentes', icon: 'repeat', variant: 'secondary' }
                        ]
                    };
                }

                if (res.status !== 'ok' || !Array.isArray(res.anomalies) || res.anomalies.length === 0) {
                    return {
                        title: 'Sin anomalías en los últimos 90 días',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> ${ctx.nameTag}revisé tus últimos 90 días (excluyendo viajes aislados, ajustes y descontando reembolsos) y tu ritmo de gasto está estable: no detecté alzas silenciosas en suscripciones, aceleraciones bruscas de categoría ni picos inusuales de micro-gastos.${renderTip('Mantener tu patrón estable mes a mes facilita proyectar tu ahorro con precisión.')}`,
                        actions: [
                            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'primary' },
                            { cmd: 'openSubscriptionsFlow', args: [], label: 'Ver recurrentes', icon: 'repeat', variant: 'secondary' }
                        ]
                    };
                }

                const renderParts = (parts) => (Array.isArray(parts) ? parts : []).map((p) => {
                    if (!p) return '';
                    if (p.t === 'money') return fmt(p.v);
                    if (p.t === 'strong') return `<b>${esc(p.v)}</b>`;
                    return esc(p.v);
                }).join('');

                const listHtml = res.anomalies.map((item) =>
                    `• <b>${renderParts(item.titleParts)}:</b> ${renderParts(item.bodyParts)}`
                ).join('<br><br>');

                const hasSubHikes = (res.counts?.subHikes || 0) > 0;
                const hasCatAcc = (res.counts?.catAccelerations || 0) > 0;
                const actions = [];
                if (hasSubHikes) {
                    actions.push({ cmd: 'openSubscriptionsFlow', args: [], label: 'Revisar recurrentes', icon: 'repeat', variant: 'primary' });
                }
                if (hasCatAcc || actions.length === 0) {
                    actions.push({ cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: actions.length === 0 ? 'primary' : 'secondary' });
                }
                if (actions.length < 2) {
                    actions.push({ cmd: 'openHistoryFilterFlow', args: ['expense'], label: 'Ver gastos', icon: 'receipt', variant: 'secondary' });
                }

                const tipMsg = hasSubHikes
                    ? 'Actualiza el valor en Recurrentes si el aumento de tarifa fue definitivo, o cancela el servicio si ya no lo aprovechas.'
                    : 'Este análisis descuenta automáticamente reembolsos y excluye viajes aislados o ajustes de saldo para mostrar solo desvíos reales.';

                return {
                    title: `Radar de anomalías (90 días): ${plural(res.anomalies.length, 'señal detectada', 'señales detectadas')}`,
                    answer: `<span style="color:var(--warning);">${SVG.warn}</span> ${ctx.nameTag}encontré <b>${plural(res.anomalies.length, 'desvío relevante', 'desvíos relevantes')}</b> comparando tus últimos 30 días frente a tu patrón de los últimos 90 días:<br><br>${listHtml}${renderTip(tipMsg)}`,
                    actions
                };
            }
        },
        // H-42 (Rescatada): Tasa de ahorro del mes
        {
            id: 'H-42',
            label: 'Tasa de ahorro del mes',
            family: 'presupuesto_gasto',
            phrases: ['tasa de ahorro', 'porcentaje de ahorro', 'cuanto ahorro al mes', 'cuanto debo ahorrar', 'que porcentaje ahorro'],
            keywords: ['tasa ahorro'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 42,
            execute: (ctx) => {
                const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(ctx.targetMonthId, false) : { inc: 0, exp: 0 };
                const inc = r2(flow.inc || 0);
                const exp = Math.max(0, r2(flow.exp || 0));
                if (inc <= 0) return { title: 'Sin ingresos registrados', answer: 'Registra tus ingresos de este periodo para calcular qué porcentaje logras conservar.' };
                const saved = r2(inc - exp);
                const rate = Math.round((saved / inc) * 100);
                const periodLbl = ctx.entities?.mesOAnio?.label ? ` (${esc(ctx.entities.mesOAnio.label)})` : '';
                return {
                    title: `Tu Tasa de Ahorro${periodLbl}`,
                    answer: `<span style="color:${rate >= 20 ? 'var(--positive)' : 'var(--warning)'};">${SVG.chart}</span> La tasa de ahorro mide cuántos pesos de cada $100 que ganas se quedan contigo.<br><br>En este periodo estás reteniendo el <b>${rate}%</b> de tus ingresos (<b>${fmt(saved)}</b> libres de ${fmt(inc)} que entraron).${renderTip(rate >= 20 ? '¡Excelente! Estás por encima del 20% recomendado para construir tranquilidad financiera.' : 'Intenta acercarte poco a poco al 20% automatizando un traslado a tus bolsillos apenas te paguen.')}`
                };
            }
        },
        // Nueva habilidad oficial: Resumen consolidado de Deuda Total
        {
            id: 'H-DEBT-TOTAL',
            label: 'Resumen de Deuda Total',
            family: 'deudas',
            phrases: ['cuanto debo', 'cuanto debo en total', 'mis deudas', 'total de deudas', 'cuanto debo en mi prestamo', 'cuanto debo en mis prestamos', 'saldo de mis deudas'],
            keywords: ['prestamo', 'prestamos', 'pasivos'],
            penalties: [
                /\bdebo\s+(?:hacer|ahorrar|apartar|invertir|gastar|guardar|priorizar|enfocar|declarar)\b/,
                'que debo hacer', 'siguiente mejor', 'me debe', 'me deben', 'prestar', 'prestarle',
                'plan de salida', 'salir de deuda', 'avalancha', 'bola de nieve', 'abono', 'abonar',
                'tarjeta', 'tarjetas', 'addi', 'sistecredito'
            ],
            inheritableEntities: ['cuentaOCard'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const activeLiabs = (ctx.data.customAccounts || [])
                    .filter((a) => (a.category === 'debt' || a.category === 'credit_card') && r2(ctx.balances[a.id] || 0) > 0)
                    .map((a) => ({
                        id: a.id,
                        name: cleanLabel(a.name),
                        category: a.category,
                        bal: r2(ctx.balances[a.id] || 0)
                    }))
                    .sort((a, b) => b.bal - a.bal);

                if (activeLiabs.length === 0) {
                    return { title: 'Libre de deudas', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Excelente! No tienes saldos pendientes en préstamos ni tarjetas de crédito.` };
                }

                const ambDebts = ctx.entities?.ambiguities?.cuentaOCard;
                if (Array.isArray(ambDebts) && ambDebts.length > 1) {
                    const opts = ambDebts.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                    return {
                        title: '¿Cuál obligación quieres consultar?',
                        answer: `Tienes varias obligaciones que coinciden: ${opts}. Dime cuál deseas revisar.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: ambDebts }
                    };
                }

                const entAcc = ctx.entities?.cuentaOCard;
                if (entAcc) {
                    const specific = activeLiabs.find((d) => String(d.id) === String(entAcc.id));
                    if (specific) {
                        const accObj = (ctx.data.customAccounts || []).find((a) => String(a.id) === String(specific.id));
                        const qAmt = accObj?.category === 'debt' && typeof getDebtMonthlyQuotaBreakdown === 'function'
                            ? r2(getDebtMonthlyQuotaBreakdown(accObj, specific.bal).totalQuota)
                            : (accObj?.category === 'credit_card' && typeof calculateCardMinPaymentEstimate === 'function'
                                ? r2(calculateCardMinPaymentEstimate(accObj, specific.bal, ctx.now).totalMinPayment)
                                : 0);
                        const quotaLine = qAmt > 0 ? `<br>• <b>Cuota mensual estimada:</b> ${fmt(qAmt)}` : '';
                        return {
                            title: `Saldo de ${specific.name}`,
                            answer: `<span style="color:var(--negative);">${SVG.card}</span> Tu saldo pendiente actual en <b>${specific.name}</b> es de <strong style="color:var(--negative);">${fmt(specific.bal)}</strong>.${quotaLine}`
                        };
                    }
                }

                const totalDebt = r2(activeLiabs.reduce((s, d) => s + d.bal, 0));
                const listHtml = activeLiabs.map((d) => `• <b>${d.name}</b>: <strong style="color:var(--negative);">${fmt(d.bal)}</strong>`).join('<br>');
                return {
                    title: 'Resumen de tus Deudas Activas',
                    answer: `<span style="color:var(--accent);">${SVG.chart}</span> ${ctx.nameTag}tienes <b>${plural(activeLiabs.length, 'obligación activa', 'obligaciones activas')}</b> que suman <strong style="color:var(--negative);">${fmt(totalDebt)}</strong>:<br><br>${listHtml}${renderTip('Pregúntame "¿cómo hago mi plan de salida de deudas?" si quieres priorizar cuál pagar primero.')}`
                };
            }
        },
        // Nueva habilidad oficial: Radar Declaración de Renta DIAN (reutiliza checkRentaDeclaration de core.js)
        {
            id: 'H-RENTA-DIAN',
            label: 'Radar Declaración de Renta DIAN',
            family: 'impuestos',
            phrases: ['declarar renta', 'declaracion de renta', 'debo declarar', 'tengo que declarar', 'topes dian', 'topes de renta', 'radar de renta'],
            keywords: ['dian', 'declarar'],
            penalties: ['retefuente', '4x1000'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                if (typeof checkRentaDeclaration !== 'function') {
                    return { title: 'Radar DIAN', answer: 'Consulta tus topes tributarios en <b>Perfil › Parámetros Legales (UVT)</b>.' };
                }
                const yr = ctx.entities?.mesOAnio?.year || ctx.now.getFullYear();
                const res = checkRentaDeclaration(yr);
                const labels = [
                    ['patrimonio', 'Patrimonio Bruto (4.500 UVT)'],
                    ['ingresos', 'Ingresos Brutos (1.400 UVT)'],
                    ['tarjetas', 'Consumos con Tarjetas (1.400 UVT)'],
                    ['compras', 'Compras y Consumos (1.400 UVT)'],
                    ['consignaciones', 'Consignaciones Bancarias (1.400 UVT)']
                ];
                const exceededList = labels.filter(([k]) => res.exceeds[k]);
                const rowsHtml = labels.map(([k, lbl]) => {
                    const cur = res.current[k] || 0;
                    const lim = res.limits[k] || 1;
                    const pct = Math.round((cur / lim) * 100);
                    const color = res.exceeds[k] ? 'var(--negative)' : (pct >= 80 ? '#d97706' : 'var(--positive)');
                    return `• <b>${lbl}:</b> ${fmt(cur)} / ${fmt(lim)} (<strong style="color:${color};">${pct}%</strong>)`;
                }).join('<br>');

                const headline = res.mustDeclare
                    ? `<span style="color:var(--warning);">${SVG.warn}</span> Según tus registros de <b>${yr}</b>, superas <b>${plural(exceededList.length, 'tope DIAN', 'topes DIAN')}</b> y te correspondería declarar renta:`
                    : `<span style="color:var(--positive);">${SVG.ok}</span> Según tus registros de <b>${yr}</b>, todavía estás por debajo de los 5 topes DIAN para declarar renta:`;

                return {
                    title: `Radar de Renta DIAN (${yr})`,
                    answer: `${headline}<br><br>${rowsHtml}${renderTip('Este radar se construye solo con lo registrado en Lumen y no reemplaza la información exógena oficial de la DIAN ni el criterio de un contador.')}`
                };
            }
        },
        // H-46: Radar de pagos pendientes
        {
            id: 'H-46',
            label: 'Pagos pendientes del mes',
            family: 'presupuesto_gasto',
            phrases: ['falta pagar', 'me falta pagar', 'pagos pendientes', 'por pagar', 'recibos pendientes'],
            keywords: ['pendientes'],
            penalties: ['vacaciones', 'por cobrar', 'me deben', 'termino de pagar'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const pend = (ctx.data.transactions || []).filter((t) =>
                    !t.isDeleted &&
                    !t.isAdjustment &&
                    !t.isTripIsolated &&
                    !t.isCxcWriteOff &&
                    !isCompanionTx(t) &&
                    t.type === 'expense' &&
                    !String(t.account || '').startsWith('CxC_') &&
                    txMonthId(t) === ctx.targetMonthId &&
                    t.status === 'pending'
                );
                if (pend.length === 0) return { title: 'Todo al día', answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes recibos ni pagos pendientes registrados en este periodo.` };
                const tp = r2(pend.reduce((s, t) => s + r2(t.budgetedAmount || t.amount), 0));
                const extraCount = pend.length - 4;
                const list = pend.slice(0, 4).map((t) => `• <b>${cleanLabel(t.description || t.category)}</b>: ${fmt(r2(t.budgetedAmount || t.amount))}`).join('<br>') +
                    (extraCount > 0 ? `<br>• <i>… y ${plural(extraCount, 'compromiso', 'compromisos')} más</i>` : '');
                return {
                    title: 'Radar de Pagos Pendientes',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Aún te faltan <b>${plural(pend.length, 'compromiso', 'compromisos')}</b> por confirmar en este periodo, que suman <strong style="color:var(--negative);">${fmt(tp)}</strong>:<br><br>${list}${renderTip('Ten presente este valor antes de hacer compras grandes: es dinero que ya tiene dueño.')}`
                };
            }
        },
        // H-47: Fugas / En qué se me fue el mes / Gastos por categoría o periodo
        {
            id: 'H-47',
            label: 'Gastos y fugas del mes',
            family: 'presupuesto_gasto',
            phrases: ['en que se me fue', 'en que gaste', 'cuanto gaste', 'cuanto llevo gastado', 'mas gaste', 'gaste mas', 'total de gastos', 'mis gastos'],
            keywords: ['fugas', 'gaste', 'gastos'],
            entityBoosts: { categoria: 14, mesOAnio: 10 },
            penalties: ['hormiga', 'fijos', '50 30 20', 'dia de la semana', 'comparado', 'mes pasado', 'viaje'],
            inheritableEntities: ['categoria', 'subcategoria', 'mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const mId = ctx.targetMonthId;
                const periodLabel = ctx.entities?.mesOAnio?.label ? ` (${esc(ctx.entities.mesOAnio.label)})` : '';
                const targetCat = ctx.entities?.categoria;
                const byCat = {};
                const refundsByCat = {};
                let totalRefunds = 0, rawTot = 0;

                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending' || txMonthId(t) !== mId) return;
                    if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
                    const a = r2(t.amount);
                    if (t.type === 'expense') {
                        const c = cleanLabel(t.category || 'Otros');
                        byCat[c] = r2((byCat[c] || 0) + a);
                        rawTot = r2(rawTot + a);
                    } else if (isRefundTx(t)) {
                        totalRefunds = r2(totalRefunds + a);
                        if (t.refundCategory) {
                            const rc = cleanLabel(t.refundCategory);
                            refundsByCat[rc] = r2((refundsByCat[rc] || 0) + a);
                        }
                    }
                });

                Object.keys(refundsByCat).forEach((rc) => {
                    byCat[rc] = Math.max(0, r2((byCat[rc] || 0) - refundsByCat[rc]));
                });

                const tot = Math.max(0, r2(rawTot - totalRefunds));
                if (targetCat && targetCat.type === 'expense') {
                    const cKey = cleanLabel(targetCat.name);
                    const catVal = r2(byCat[cKey] || 0);
                    const [yrStr, mStr] = mId.split('-');
                    const catObj = (ctx.data.categories?.expense || []).find((c) => c.name === targetCat.name);
                    const lim = catObj && typeof getCategoryLimitForMonth === 'function'
                        ? getCategoryLimitForMonth(catObj, Math.max(0, (parseInt(mStr, 10) || 1) - 1), parseInt(yrStr, 10) || ctx.now.getFullYear())
                        : 0;
                    const shareTxt = tot > 0 ? ` (${Math.round((catVal / tot) * 100)}% del gasto total)` : '';
                    const limLine = lim > 0
                        ? `<br>• <b>Tope presupuestado:</b> ${fmt(lim)} → ${catVal <= lim ? `te quedan <strong style="color:var(--positive);">${fmt(r2(lim - catVal))}</strong>` : `excedido por <strong style="color:var(--negative);">${fmt(r2(catVal - lim))}</strong>`}`
                        : '';
                    return {
                        title: `Gasto en ${cKey}${periodLabel}`,
                        answer: `<span style="color:var(--accent);">${SVG.chart}</span> En <b>${cKey}</b> llevas gastados <strong style="color:var(--negative);">${fmt(catVal)}</strong>${shareTxt}.${limLine}`
                    };
                }

                const sorted = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
                if (tot <= 0 || sorted.length === 0) return { title: `Sin gastos${periodLabel}`, answer: `No encontré gastos reales cerrados registrados en este periodo${periodLabel}.` };
                const top = sorted[0];
                const second = sorted[1];
                const secondLine = second ? `<br>• <b>Segundo lugar:</b> <b>${second[0]}</b> con ${fmt(second[1])} (${Math.round((second[1] / tot) * 100)}%).` : '';
                return {
                    title: `En qué se te ha ido el mes${periodLabel}`,
                    answer: `<span style="color:var(--negative);">${SVG.warn}</span> De los <b>${fmt(tot)}</b> gastados en este periodo, tu mayor salida ha sido:<br><br>• <b>Primer lugar:</b> <b>${top[0]}</b> con <strong style="color:var(--negative);">${fmt(top[1])}</strong> (${Math.round((top[1] / tot) * 100)}% de tus gastos).${secondLine}${renderTip(`Bajarle un 15% o 20% a ${top[0]} te dará un respiro inmediato en tu caja.`)}`
                };
            }
        },
        // H-48: Velocidad y estado del presupuesto (con tolerancia a typos y filtro por categoría)
        {
            id: 'H-48',
            label: 'Estado y velocidad del presupuesto',
            family: 'presupuesto_gasto',
            phrases: ['como voy con mi presupuesto', 'velocidad de gasto', 'velocidad del presupuesto', 'mi presupuesto', 'topes de presupuesto'],
            keywords: ['presupuesto', 'velocidad', 'topes'],
            customScore: (ctx) => {
                let bonus = 0;
                const hasPresupTypo = ctx.qTokens.some((tok) => tok.length >= 7 && (isWithinEditDistance1(tok, 'presupuesto') || /^pre[su]{2}p/.test(tok) || tok.startsWith('presup')));
                if (hasPresupTypo) bonus += 46;
                if (ctx.q.includes('como voy') && !/\b(viaje|addi|sistecredito|cdt|tarjeta|deuda|nomina|comparado|mes pasado)\b/.test(ctx.q)) bonus += 42;
                return bonus;
            },
            penalties: ['viaje', 'vacaciones', 'tarjeta', 'tarjetas', 'cupo', 'addi', 'sistecredito', 'comparado', 'mes pasado', 'cdt', 'cdat', 'nomina'],
            inheritableEntities: ['categoria', 'mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const mId = ctx.targetMonthId;
                const [yrStr, mStr] = mId.split('-');
                const yr = parseInt(yrStr, 10) || ctx.now.getFullYear();
                const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || (ctx.now.getMonth() + 1)) - 1));
                const monthElapsedPct = mId === ctx.monthId ? getCycleProgressShared(mId, ctx.now).elapsedPct : 100;

                let totalLim = 0, totalSpent = 0, totalRefunds = 0;
                const categoryLimits = {}, categorySpent = {}, categoryRefunds = {};
                (ctx.data.categories?.expense || []).forEach((c) => {
                    if (typeof getCategoryLimitForMonth === 'function') {
                        const lim = getCategoryLimitForMonth(c, mIdx, yr);
                        totalLim = r2(totalLim + lim);
                        if (lim > 0) categoryLimits[cleanLabel(c.name)] = lim;
                    }
                });

                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== mId || t.isAdjustment || t.status === 'pending') return;
                    if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
                    const amt = r2(t.amount);
                    if (t.type === 'expense') {
                        totalSpent = r2(totalSpent + amt);
                        const catName = cleanLabel(t.category || 'Otros');
                        categorySpent[catName] = r2((categorySpent[catName] || 0) + amt);
                    } else if (isRefundTx(t)) {
                        totalRefunds = r2(totalRefunds + amt);
                        if (t.refundCategory) {
                            const refCat = cleanLabel(t.refundCategory);
                            categoryRefunds[refCat] = r2((categoryRefunds[refCat] || 0) + amt);
                        }
                    }
                });
                Object.keys(categoryRefunds).forEach((refCat) => {
                    categorySpent[refCat] = Math.max(0, r2((categorySpent[refCat] || 0) - categoryRefunds[refCat]));
                });
                totalSpent = Math.max(0, r2(totalSpent - totalRefunds));

                const targetCat = ctx.entities?.categoria;
                if (targetCat && targetCat.type === 'expense') {
                    const cKey = cleanLabel(targetCat.name);
                    const cSpent = r2(categorySpent[cKey] || 0);
                    const cLim = r2(categoryLimits[cKey] || 0);
                    if (cLim <= 0) {
                        return { title: `Presupuesto: ${cKey}`, answer: `<span style="color:var(--info);">${SVG.info}</span> En <b>${cKey}</b> llevas gastados <b>${fmt(cSpent)}</b> y aún no tienes un tope mensual asignado.` };
                    }
                    const cRem = r2(cLim - cSpent);
                    const cPct = Math.round((cSpent / cLim) * 100);
                    return {
                        title: `Presupuesto: ${cKey}`,
                        answer: `<span style="color:${cRem >= 0 ? 'var(--positive)' : 'var(--negative)'};">${cRem >= 0 ? SVG.ok : SVG.warn}</span> En <b>${cKey}</b> has ejecutado <b>${fmt(cSpent)}</b> de ${fmt(cLim)} (<b>${cPct}%</b>).<br><br>${cRem >= 0 ? `Todavía tienes <strong style="color:var(--positive);">${fmt(cRem)}</strong> disponibles en esta categoría.` : `Superaste el límite por <strong style="color:var(--negative);">${fmt(Math.abs(cRem))}</strong>.`}`
                    };
                }

                if (totalLim <= 0) {
                    return { title: 'Sin topes definidos', answer: `<span style="color:var(--info);">${SVG.info}</span> Llevas gastados <b>${fmt(totalSpent)}</b> en este periodo (vamos al <b>${monthElapsedPct}%</b> del ciclo). Define límites en la pestaña <b>Presup.</b> para medir tu velocidad.` };
                }
                const rem = r2(totalLim - totalSpent);
                const pctUsed = Math.round((totalSpent / totalLim) * 100);
                let worstOffender = null, maxOverspend = 0;
                for (const cat in categorySpent) {
                    if (categoryLimits[cat] && (categorySpent[cat] - categoryLimits[cat]) > maxOverspend) {
                        maxOverspend = r2(categorySpent[cat] - categoryLimits[cat]);
                        worstOffender = cat;
                    }
                }
                if (rem < 0) {
                    const offenderText = worstOffender ? ` Gran parte vino de <b>${worstOffender}</b>, donde superaste el límite por ${fmt(maxOverspend)}.` : '';
                    return { title: 'Presupuesto superado', answer: `<span style="color:var(--negative);">${SVG.warn}</span> ${ctx.nameTag}te pasaste por <strong style="color:var(--negative);">${fmt(Math.abs(rem))}</strong> sobre tu plan global de <b>${fmt(totalLim)}</b> (usaste el ${pctUsed}% al ${monthElapsedPct}% del periodo).<br><br>${offenderText}${renderTip('Recorta en salidas y variables esta semana o rebalancea cupo desde una categoría con sobrante en Presupuesto.')}` };
                }
                if (pctUsed > monthElapsedPct + 10) {
                    return { title: 'Tu ritmo de gasto va alto', answer: `<span style="color:var(--warning);">${SVG.warn}</span> Vamos al <b>${monthElapsedPct}%</b> del periodo, pero ya consumiste el <b>${pctUsed}%</b> de tu presupuesto (<b>${fmt(totalSpent)}</b> de ${fmt(totalLim)}).<br><br>Todavía te quedan <strong style="color:var(--positive);">${fmt(rem)}</strong> disponibles; toca bajar el ritmo para cerrar con holgura.` };
                }
                return { title: 'Presupuesto bajo control', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Vas a excelente ritmo! Vamos al <b>${monthElapsedPct}%</b> del periodo y has consumido el <b>${pctUsed}%</b> de tu presupuesto (<b>${fmt(totalSpent)}</b> de ${fmt(totalLim)}).<br><br>Te quedan <strong style="color:var(--positive);">${fmt(rem)}</strong> disponibles.` };
            }
        },
        // H-49: Mapa de calor del mes
        {
            id: 'H-49',
            label: 'Mapa de calor del mes',
            family: 'presupuesto_gasto',
            phrases: ['mapa de calor', 'peor dia', 'dias sin gastar', 'dias sin gasto', 'cero gasto'],
            keywords: ['ritmo'],
            penalties: ['presupuesto', 'cerrar el mes'],
            minThreshold: 40,
            execute: (ctx) => {
                if (typeof computeCalendarHeatmapData !== 'function') return { title: 'Mapa de calor', answer: 'Abre el calendario en la cabecera del Resumen para revisar tu mapa de calor diario.' };
                const hm = computeCalendarHeatmapData(ctx.now, 'variable');
                const activeDays = hm.days.filter((d) => d.daySpend > 0).sort((a, b) => b.daySpend - a.daySpend);
                if (activeDays.length === 0) {
                    return { title: 'Mapa de calor en verde', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Racha impecable! Llevas <b>${plural(hm.zeroSpendDays, 'día', 'días')}</b> en este mes sin gastos variables.` };
                }
                const worst = activeDays[0];
                return {
                    title: 'Tu Mapa de Calor del Mes',
                    answer: `<span style="color:var(--accent);">${SVG.flame}</span> El mapa de calor mide qué días abres la billetera y qué días la dejas quieta:<br><br>• <b>Días de cero gasto variable:</b> <strong style="color:var(--positive);">${plural(hm.zeroSpendDays, 'día', 'días')}</strong><br>• <b>Promedio cuando compras:</b> ${fmt(hm.avgDailySpend)} por día activo<br>• <b>Tu día más intenso:</b> El <b>${worst.day}</b> del mes, con <strong style="color:var(--negative);">${fmt(worst.daySpend)}</strong>${renderTip('Sumar 2 o 3 días seguidos de cero gasto a la semana es uno de los hábitos más efectivos para hacer rendir tu ingreso.')}`
                };
            }
        },
        // H-50: Modo Viaje y cruce 50/50
        {
            id: 'H-50',
            label: 'Modo Viaje y cruce 50/50',
            family: 'viaje',
            phrases: ['modo viaje', 'viaje activo', 'mi viaje', 'gasto de mi viaje', 'cruce 50', 'cuanto llevo en el viaje'],
            keywords: ['viaje', 'acompanante'],
            penalties: ['dias de vacaciones', 'vacaciones acumuladas', 'vacaciones pendientes'],
            minThreshold: 40,
            execute: (ctx) => {
                const trip = ctx.data.tripMode || {};
                if (!trip.active || !trip.name) {
                    return { title: 'Modo Viaje Inactivo', answer: `No tienes un viaje activo en este momento.${renderTip('Cuando salgas de vacaciones, activa el Modo Viaje en el menú lateral para que esos gastos no alteren tus topes mensuales.')}` };
                }
                const slug = trip.tag || (typeof getTripTagSlug === 'function' ? getTripTagSlug(trip.name) : 'viaje');
                const st = typeof computeActiveTripStats === 'function' ? computeActiveTripStats() : { spent: 0, budget: r2(trip.budget || 0), remaining: 0 };
                let sharedNote = '';
                if (trip.isShared) {
                    let myShare = 0, compShare = 0;
                    (ctx.data.transactions || []).forEach((t) => {
                        if (!t.isDeleted && t.type === 'expense' && !t.isAdjustment && t.isSharedTrip) {
                            if ((Array.isArray(t.tags) && t.tags.includes(slug)) || t.tripName === trip.name) {
                                const amt = r2(t.status === 'pending' ? (t.budgetedAmount || t.amount) : t.amount);
                                if (t.paidBy === 'companion') compShare = r2(compShare + amt);
                                else myShare = r2(myShare + amt);
                            }
                        }
                    });
                    const totalShared = r2(myShare + compShare);
                    const half = r2(totalShared / 2);
                    const compLabel = cleanLabel(trip.companionName || 'tu acompañante');
                    if (totalShared > 0) {
                        if (myShare > half) sharedNote = `<br>• <b>Cruce 50/50:</b> <b>${compLabel}</b> te debe <strong style="color:var(--positive);">${fmt(r2(myShare - half))}</strong>`;
                        else if (compShare > half) sharedNote = `<br>• <b>Cruce 50/50:</b> Le debes <strong style="color:var(--negative);">${fmt(r2(compShare - half))}</strong> a <b>${compLabel}</b>`;
                        else sharedNote = `<br>• <b>Cruce 50/50:</b> Están a paz y salvo con <b>${compLabel}</b> (${fmt(half)} c/u)`;
                    }
                }
                const isolationNote = trip.isolateBudget !== false
                    ? 'Tus gastos de este viaje están aislados del presupuesto mensual:'
                    : 'Este viaje está sumando dentro de tu presupuesto mensual normal:';
                const remLine = st.budget > 0
                    ? `<br>• <b>${st.remaining >= 0 ? 'Disponible del tope' : 'Excedido del tope'}:</b> <strong style="color:${st.remaining >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(Math.abs(st.remaining))}</strong>`
                    : '';
                return {
                    title: `Viaje: ${cleanLabel(trip.name)}`,
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> ${isolationNote}<br><br>• <b>Gastado en #${esc(slug)}:</b> ${fmt(st.spent)}${st.budget > 0 ? ` de ${fmt(st.budget)}` : ''}${remLine}${sharedNote}`
                };
            }
        },
        // H-51: Ingresos realizados del mes
        {
            id: 'H-51',
            label: 'Ingresos realizados del mes',
            family: 'resumen',
            phrases: ['ingresos este mes', 'ingresos del mes', 'cuanto ha entrado', 'cuanto recibi', 'cuanto entro', 'mis ingresos'],
            keywords: ['ingresos', 'ganancias', 'recibi'],
            penalties: ['me deben', 'por cobrar', 'bono', 'prima', 'cdt', 'cdat', 'nomina'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const mId = ctx.targetMonthId;
                const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(mId, false) : { inc: 0, exp: 0 };
                const inc = r2(flow.inc || 0);
                const exp = Math.max(0, r2(flow.exp || 0));
                let realizedCxcMonth = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (!t.isDeleted && !isCompanionTx(t) && !t.isTripIsolated && txMonthId(t) === mId && !t.isAdjustment && t.status !== 'pending' && t.type === 'transfer' && r2(t.realizedIncomeAmt || 0) > 0) {
                        realizedCxcMonth = r2(realizedCxcMonth + r2(t.realizedIncomeAmt));
                    }
                });
                const recvSummary = typeof getAllActiveReceivablesSummary === 'function' ? getAllActiveReceivablesSummary(ctx.snap, ctx.now) : null;
                const pendingSales = r2(recvSummary?.totalPendingSales || 0);
                const realizedNote = realizedCxcMonth > 0 ? `<br>• <b>Cobros de ventas a favor:</b> ${fmt(realizedCxcMonth)} (ya incluidos arriba).` : '';
                const uncollectedNote = pendingSales > 0 ? `<br>• <b>Ventas pendientes por cobrar:</b> ${fmt(pendingSales)} (sumarán cuando te paguen).` : '';
                const periodLabel = ctx.entities?.mesOAnio?.label ? ` (${esc(ctx.entities.mesOAnio.label)})` : '';
                return {
                    title: `Ingresos del Periodo${periodLabel}`,
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Han entrado efectivamente <strong style="color:var(--positive);">${fmt(inc)}</strong> a tus cuentas.${realizedNote}${uncollectedNote}<br><br>Descontando lo gastado (${fmt(exp)}), te quedan <b>${fmt(r2(inc - exp))}</b> de los ingresos realizados.`
                };
            }
        },
        // H-52: Panorama de Tarjetas de Crédito (incluye destaque de mayor saldo y consulta por tarjeta específica)
        {
            id: 'H-52',
            label: 'Panorama de Tarjetas de Crédito',
            family: 'tarjetas',
            phrases: ['cuanto debo en mis tarjetas', 'cuanto debo de mi tarjeta', 'como estan mis tarjetas', 'saldo de mis tarjetas', 'mis tarjetas', 'mayor saldo'],
            keywords: ['tarjeta', 'tarjetas', 'cupo'],
            customScore: (ctx) => (/\b(tarjeta|tarjetas|tc)\b/.test(ctx.q) && /\b(debo|saldo|mayor|cupo|estan)\b/.test(ctx.q) ? 30 : 0),
            penalties: ['conviene', 'mejor tarjeta', 'con que tarjeta', 'cual uso', 'cuando corta', 'proximo corte', 'fecha de pago', 'prestar', 'prestarle', 'prestada', 'cuotas', 'diferir', 'abono', 'abonar'],
            inheritableEntities: ['cuentaOCard'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const cards = (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card');
                if (cards.length === 0) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };

                const ambCards = ctx.entities?.ambiguities?.cuentaOCard;
                if (Array.isArray(ambCards) && ambCards.length > 1) {
                    const opts = ambCards.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                    return {
                        title: '¿Cuál tarjeta quieres consultar?',
                        answer: `Tienes varias tarjetas que coinciden: ${opts}. Dime cuál prefieres revisar.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: ambCards }
                    };
                }

                const enriched = cards.map((c) => {
                    const bal = r2(ctx.balances[c.id] || 0);
                    const limit = r2(c.creditLimit || 0);
                    const avail = limit > 0 ? Math.max(0, r2(limit - bal)) : null;
                    return { c, name: cleanLabel(c.name), bal, limit, avail, cutTxt: c.cutoffDay ? `corta el día ${c.cutoffDay}` : 'sin día de corte' };
                }).sort((a, b) => b.bal - a.bal);

                const entAcc = ctx.entities?.cuentaOCard;
                if (entAcc && entAcc.category === 'credit_card') {
                    const hit = enriched.find((x) => String(x.c.id) === String(entAcc.id));
                    if (hit) {
                        const availTxt = hit.avail !== null ? `<br>• <b>Cupo disponible:</b> <strong style="color:var(--positive);">${fmt(hit.avail)}</strong> de ${fmt(hit.limit)}` : '';
                        return {
                            title: `Tarjeta ${hit.name}`,
                            answer: `<span style="color:var(--accent);">${SVG.card}</span> • <b>Saldo actual:</b> <strong style="color:${hit.bal > 0 ? 'var(--negative)' : 'var(--positive)'};">${fmt(hit.bal)}</strong> (${hit.cutTxt})${availTxt}`
                        };
                    }
                }

                const totalCardsDebt = r2(enriched.reduce((s, x) => s + Math.max(0, x.bal), 0));
                const ans = enriched.map((x) => (x.bal > 0
                    ? `• <b>${x.name}</b>: Debes <strong style="color:var(--negative);">${fmt(x.bal)}</strong> (${x.cutTxt}).`
                    : `• <b>${x.name}</b>: En ceros (${x.cutTxt}).`)).join('<br>');
                const asksHighest = /\b(mayor\s+saldo|mas\s+alta|mayor\s+deuda|debo\s+mas)\b/.test(ctx.q);
                const topCard = enriched[0];
                const highestLine = (asksHighest && topCard && topCard.bal > 0)
                    ? `<br><br><b>Mayor saldo:</b> <b>${topCard.name}</b> con <strong style="color:var(--negative);">${fmt(topCard.bal)}</strong>.`
                    : '';
                return {
                    title: 'Panorama de tus Tarjetas',
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> Deuda total en tarjetas: <strong style="color:${totalCardsDebt > 0 ? 'var(--negative)' : 'var(--positive)'};">${fmt(totalCardsDebt)}</strong>.<br><br>${ans}${highestLine}${renderTip('Si pagas el total del extracto antes de la fecha límite, evitas los intereses rotativos.')}`
                };
            }
        },
        // H-53: Salud Financiera y Capacidad de Endeudamiento (integra calculateFinancialHealth + calculateBorrowingCapacity)
        {
            id: 'H-53',
            label: 'Salud Financiera y Capacidad de Endeudamiento',
            family: 'patrimonio',
            phrases: ['salud financiera', 'capacidad de endeudamiento', 'puedo endeudar', 'mi calificacion financiera', 'puntaje financiero'],
            keywords: ['capacidad', 'endeudarme', 'calificacion', 'endeudamiento'],
            minThreshold: 40,
            execute: (ctx) => {
                const health = typeof calculateFinancialHealth === 'function' ? calculateFinancialHealth(ctx.monthId, ctx.snap) : null;
                const cap = typeof calculateBorrowingCapacity === 'function' ? calculateBorrowingCapacity(ctx.monthId) : null;

                let healthBlock = '';
                if (health && !health.isNeutral) {
                    const g = health.scores.global;
                    const tone = g >= 80 ? 'var(--positive)' : (g >= 50 ? 'var(--warning)' : 'var(--negative)');
                    healthBlock = `<b>Puntaje global:</b> <strong style="color:${tone};">${g}/100</strong><br>• Flujo: <b>${health.scores.flow}/100</b> • Liquidez: <b>${health.scores.liquidity}/100</b> (${health.metrics.monthsReserve} meses)<br>• Deuda: <b>${health.scores.debt}/100</b> • Patrimonio: <b>${health.scores.networth}/100</b>`;
                }

                let capBlock = '';
                if (cap && cap.baseIncome > 0) {
                    const usagePct = Math.round(cap.usedPct || 0);
                    const maxPct = cap.maxPct || 30;
                    const healthy = usagePct <= maxPct;
                    capBlock = `De tu ingreso base mensual (${fmt(cap.baseIncome)}), tus cuotas actuales comprometen <b>${fmt(cap.committedMonthly)}</b> (el <b>${usagePct}%</b>). ${healthy ? `Estás dentro del rango saludable (tope ${maxPct}%).` : `Superaste el tope saludable del ${maxPct}%.`}`;
                }

                if (!healthBlock && !capBlock) {
                    return {
                        title: 'Salud Financiera',
                        answer: `Para calcular tu puntaje y tu capacidad de endeudamiento, configura tu salario en <b>Perfil › Mi Salario y Proyecciones</b> o registra tus ingresos del mes.${renderTip('La regla saludable es que tus cuotas de deuda mensuales no superen el 30% de tu ingreso libre.')}`
                    };
                }

                const body = [healthBlock, capBlock].filter(Boolean).join('<br><br>');
                return {
                    title: 'Tu Salud Financiera y Capacidad',
                    answer: `<span style="color:var(--accent);">${SVG.chart}</span> ${body}${renderTip('Mantén tus cuotas por debajo del 30% de tu ingreso neto y tu liquidez arriba de 3 meses de gastos.')}`
                };
            }
        },
        // H-54: Libre Seguro Hoy (y «¿Cuánto puedo gastar?»)
        {
            id: 'H-54',
            label: 'Libre Seguro Hoy',
            family: 'resumen',
            phrases: ['libre seguro', 'safe to spend', 'cuanto puedo gastar', 'cuanto me queda disponible', 'cuanto me queda libre', 'cuanto me quedaria libre', 'plata libre hoy'],
            entityBoost: (ent) => (ent.monto === 0 ? 12 : 0),
            penalties: [(ctx) => ctx.extAmt > 0 && /\b(me alcanza|puedo comprar|me puedo gastar)\b/.test(ctx.q)],
            minThreshold: 40,
            execute: (ctx) => {
                const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
                if (!safe) {
                    return { title: '¿Qué es Libre Seguro Hoy?', answer: `<span style="color:var(--positive);">${SVG.ok}</span> Toma el dinero real de tus cuentas y descuenta tus pagos pendientes, cuotas y presupuesto restante del mes.` };
                }
                const margin = typeof computeDailyMarginUntilNextPayday === 'function' ? computeDailyMarginUntilNextPayday(ctx.monthId, ctx.snap, ctx.now) : null;
                const dailyLine = (margin && safe.safeToSpend > 0)
                    ? `<br>• <b>Margen diario sugerido:</b> <b>${fmt(margin.dailyAllowance)}/día</b> durante los próximos ${plural(margin.daysUntil, 'día', 'días')} (hasta ${esc(margin.targetLabel)}).`
                    : '';
                return {
                    title: 'Tu Libre Seguro Hoy',
                    answer: `<span style="color:${safe.safeToSpend > 0 ? 'var(--positive)' : 'var(--warning)'};">${safe.safeToSpend > 0 ? SVG.ok : SVG.warn}</span> Hoy tu <b>Libre Seguro</b> es de <strong style="color:${safe.safeToSpend > 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(safe.safeToSpend)}</strong>.<br><br>• <b>Liquidez en cuentas:</b> ${fmt(safe.liquidAssets)}<br>• <b>Compromisos reservados del mes:</b> ${fmt(safe.obligations)}${dailyLine}${renderTip('Es la cifra más honesta de tu bolsillo: ya descuenta cuotas, pendientes y lo que falta de tu presupuesto.')}`
                };
            }
        }
    ]);

    // ============================================================
    // REGISTRO DE HABILIDADES PARTE B (H-30 A H-55)
    // ============================================================
    registerLumiSkills([
        // Ajuste H-05: exigir intención de crear (evitar choque con H-29 cuando solo mencionan 'bolsillo')
        {
            id: 'H-05',
            label: 'Cómo crear un bolsillo',
            family: 'soporte',
            phrases: ['como creo un bolsillo', 'crear bolsillo', 'crear un bolsillo', 'nuevo bolsillo', 'hacer un bolsillo'],
            customScore: (ctx) => (/\b(crear|creo|nuevo|abrir)\b/.test(ctx.q) && /\bbolsillo\b/.test(ctx.q) ? 55 : 0),
            minThreshold: 46,
            execute: () => ({
                title: 'Paso a paso: Crear un Bolsillo',
                answer: `1. Abre el menú lateral principal.<br>2. Entra a <b>Bolsillos de Ahorro</b>.<br>3. Toca <b>+ Crear Nuevo Bolsillo</b>, ponle un nombre (ej. <i>Emergencias</i>) y una meta opcional.<br>4. Abona dinero desde tus cuentas cuando quieras protegerlo.${renderTip('La plata que metas en un bolsillo no sumará en tu disponible para gastar hoy.')}`
            })
        },
        // H-30: Crédito puente (prestar TC, cupo, Addi, Sistecrédito o crédito)
        {
            id: 'H-30',
            label: 'Prestar Tarjeta, Cupo Rotativo o Crédito',
            family: 'cxc',
            phrases: ['cupo prestado', 'tarjeta prestada', 'addi prestado', 'prestar tarjeta', 'prestar mi tarjeta', 'prestar cupo', 'prestar mi cupo', 'prestar mi addi', 'prestar addi', 'prestar credito', 'prestar mi credito'],
            customScore: (ctx) => (/\b(prestar|prestarle|preste|prestando|prestamo\s+de)\b/.test(ctx.q) && /\b(tarjeta|tc|cupo|addi|sistecredito|credito)\b/.test(ctx.q) ? 65 : 0),
            minThreshold: 44,
            execute: (ctx) => {
                const summary = typeof getAllActiveReceivablesSummary === 'function' ? getAllActiveReceivablesSummary(ctx.snap, ctx.now) : null;
                const activeBridges = summary ? summary.items.filter((it) => it.bridgeInfo?.hasActiveBridge) : [];
                const activeBlock = activeBridges.length > 0
                    ? `<br><br><b>Cupos o tarjetas prestadas vigentes (${activeBridges.length}):</b><br>` + activeBridges.map((it) => {
                        const b = it.bridgeInfo;
                        const modeLbl = b.defaultRepaymentMode === 'direct_to_lender' ? 'Paga directo' : 'Te transfiere';
                        const waiveLbl = b.anyWaiveInterest ? ' • Solo capital' : '';
                        const riskTag = b.isUrgentCreditRisk ? ` • <b style="color:var(--negative);">Verifica pago pronto</b>` : '';
                        return `• <b>${esc(it.name)}</b> (${esc(b.primaryLiabilityName)}): ${fmt(it.balance)} <small style="color:var(--text-muted);">(${esc(b.installmentsProgressLabel)} • Próx.: ${fmt(b.suggestedCollectAmount)} • ${modeLbl}${waiveLbl}${riskTag})</small>`;
                    }).join('<br>')
                    : '';
                return {
                    title: 'Prestar Tarjeta, Cupo Rotativo o Crédito',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Puedes registrarlo por dos vías conectadas (Patrimonio Neto $0 y $0 gasto personal):<br><br>• <b>Desde A Favor (Por Cobrar):</b> abre <b>+ Registrar Deuda a Favor</b> y en <i>¿De dónde salió el dinero?</i> elige tu <b>Cupo Rotativo / BNPL</b>, <b>Tarjeta de Crédito</b> o <b>Préstamo</b>.<br>• <b>Desde el botón +:</b> registra el gasto con tu Tarjeta o Cupo, activa <b>Compartido</b> y toca <b>100%</b>.${activeBlock}${renderTip('Ojo con la DIAN: prestar una Tarjeta de Crédito suma a tu tope de Consumos TC (1.400 UVT) aunque te paguen directo; y si te transfieren a tu banco, suma a Consignaciones.')}`
                };
            }
        },
        // H-31: Radar BNPL (Addi / Sistecrédito)
        {
            id: 'H-31',
            label: 'Radar de Cupos Rotativos y BNPL',
            family: 'deudas',
            phrases: ['cuanto debo en addi', 'cuanto debo en sistecredito', 'como voy con addi', 'como voy con sistecredito'],
            keywords: ['addi', 'sistecredito', 'bnpl', 'microcredito'],
            penalties: [/\b(prestar|prestarle|preste|prestando)\b/, 'cupo prestado', 'addi prestado'],
            minThreshold: 40,
            execute: (ctx) => {
                const bnplAccs = (ctx.data.customAccounts || []).filter((a) => /addi|sistecredito|kueski|su\+|lulo/i.test(a.name));
                const bnplTxs = (ctx.data.transactions || []).filter((t) => !t.isDeleted && !isCompanionTx(t) && txMonthId(t) === ctx.targetMonthId && /addi|sistecredito/i.test(`${t.description} ${t.category} ${t.account}`));
                let msg = '';
                if (bnplAccs.length > 0) {
                    msg += bnplAccs.map((a) => `• <b>${cleanLabel(a.name)}</b>: Saldo pendiente de <b>${fmt(Math.abs(r2(ctx.balances[a.id] || 0)))}</b>`).join('<br>') + '<br><br>';
                }
                if (bnplTxs.length > 0) {
                    const sumTx = r2(bnplTxs.reduce((s, t) => s + r2(t.amount), 0));
                    msg += `Este mes registras <b>${plural(bnplTxs.length, 'movimiento asociado', 'movimientos asociados')}</b> por <b>${fmt(sumTx)}</b>.`;
                }
                if (!msg) return { title: 'Sin registros en Cupos / BNPL', answer: 'No encontré cuentas ni compras activas en cupos rotativos o BNPL en este periodo.' };
                return {
                    title: 'Radar de compras a cuotas sin tarjeta',
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> ${msg}${renderTip('Aunque estas plataformas dividen compras pequeñas, juntar varias al tiempo puede apretar tu flujo quincenal.')}`
                };
            }
        },
        // H-32: Calendario de cortes y pagos de TC
        {
            id: 'H-32',
            label: 'Calendario de cortes y pagos TC',
            family: 'tarjetas',
            phrases: ['cuando corta', 'cuando cortan', 'proximo corte', 'fecha de pago', 'cuando pago tarjeta', 'fechas de corte', 'vencimiento de tarjeta', 'vencimiento de mis tarjetas'],
            keywords: ['cortan', 'vencimiento'],
            penalties: ['cdt', 'cdat', 'soat', 'predial'],
            minThreshold: 40,
            execute: (ctx) => {
                const cards = (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card');
                if (cards.length === 0) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };
                const cleanNow = new Date(ctx.now.getFullYear(), ctx.now.getMonth(), ctx.now.getDate());
                const y = cleanNow.getFullYear();
                const m = cleanNow.getMonth();
                const daysInCurr = new Date(y, m + 1, 0).getDate();
                const list = cards.map((c) => {
                    const cut = Math.max(1, Math.min(31, Number(c.cutoffDay) || 1));
                    const pay = Math.max(1, Math.min(31, Number(c.paymentDay || c.payDay) || 15));
                    const cutThisM = Math.min(cut, daysInCurr);
                    const nextCut = cleanNow.getDate() <= cutThisM
                        ? new Date(y, m, cutThisM)
                        : new Date(y, m + 1, Math.min(cut, new Date(y, m + 2, 0).getDate()));
                    const daysToCut = Math.max(0, Math.round((nextCut - cleanNow) / 86400000));
                    const whenTxt = daysToCut === 0 ? 'hoy' : `en ${plural(daysToCut, 'día', 'días')}`;
                    return `• <b>${cleanLabel(c.name)}</b>: Corta el día <b>${cut}</b> (${whenTxt}) y tu fecha límite de pago es el <b>${pay}</b>.`;
                }).join('<br>');
                return {
                    title: 'Calendario de Cortes y Pagos',
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> Estas son las fechas clave de tus tarjetas:<br><br>${list}<br><br><b>¿Qué significa cada fecha?</b> El <b>corte</b> cierra el periodo del mes; la <b>fecha de pago</b> es tu plazo máximo sin mora.${renderTip('Si compras justo al día siguiente del corte, ganas hasta 45 días para pagar sin intereses a 1 cuota.')}`
                };
            }
        },
        // H-33: Obligaciones que terminan este mes
        {
            id: 'H-33',
            label: 'Cuotas que terminan este mes',
            family: 'deudas',
            phrases: ['termino de pagar', 'termino pagar', 'ultima cuota', 'ultimas cuotas', 'liquido este mes', 'libero este mes', 'que cuotas termino'],
            minThreshold: 44,
            execute: (ctx) => {
                const cards = (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card');
                const debts = (ctx.data.customAccounts || []).filter((a) => a.category === 'debt');
                const fullFinishing = [], lastQuotas = [], debtsFinishing = [];
                cards.forEach((c) => {
                    const bal = r2(ctx.balances[c.id] || 0);
                    if (bal <= 0) return;
                    const pend = typeof getPendingCardPurchases === 'function' ? getPendingCardPurchases(c.id) : [];
                    const est = typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(c, bal, ctx.now) : { deferredQuota: 0, initialQuotaApplied: 0 };
                    if (bal <= r2(est.deferredQuota + est.initialQuotaApplied) + 1) {
                        fullFinishing.push(`• <b>${cleanLabel(c.name)}</b>: queda completamente en ceros pagando <b>${fmt(bal)}</b>.`);
                    } else {
                        const last = pend.filter((p) => p.remainingInstallments === 1);
                        if (last.length > 0) {
                            const sumL = r2(last.reduce((s, p) => s + p.nextQuota, 0));
                            lastQuotas.push(`• <b>${cleanLabel(c.name)}</b>: terminas ${plural(last.length, 'compra', 'compras')} por <b>${fmt(sumL)}</b>.`);
                        }
                    }
                });
                debts.forEach((d) => {
                    const bal = r2(ctx.balances[d.id] || 0);
                    if (bal <= 0) return;
                    if (d.debtType !== 'revolving' && Math.max(0, (d.debtTotalQuotes || 1) - (d.debtPaidQuotes || 0)) === 1) {
                        debtsFinishing.push(`• <b>${cleanLabel(d.name)}</b>: última cuota por <b>${fmt(bal)}</b>.`);
                    }
                    if (typeof getPendingRevolvingPurchases === 'function') {
                        const lastRev = getPendingRevolvingPurchases(d.id).filter((p) => p.remainingInstallments === 1);
                        if (lastRev.length > 0) {
                            const sumR = r2(lastRev.reduce((s, p) => s + p.nextQuota, 0));
                            lastQuotas.push(`• <b>${cleanLabel(d.name)}</b>: terminas ${plural(lastRev.length, 'compra', 'compras')} por <b>${fmt(sumR)}</b>.`);
                        }
                    }
                });
                if (fullFinishing.length === 0 && lastQuotas.length === 0 && debtsFinishing.length === 0) {
                    return { title: 'Ninguna obligación cierra en $ 0 este mes', answer: `<span style="color:var(--accent);">${SVG.card}</span> ${ctx.nameTag}revisé tus cuotas activas y ninguna termina por completo este mes con el pago normal.` };
                }
                const parts = [];
                if (fullFinishing.length > 0) parts.push(`<b>Tarjetas que dejas en $ 0:</b><br>${fullFinishing.join('<br>')}`);
                if (lastQuotas.length > 0) parts.push(`<b>Compras en su última cuota:</b><br>${lastQuotas.join('<br>')}`);
                if (debtsFinishing.length > 0) parts.push(`<b>Créditos en su última cuota:</b><br>${debtsFinishing.join('<br>')}`);
                return { title: 'Lo que terminas de pagar este mes', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Buenas noticias! Al pagar estas cuotas este mes, liberas ese dinero para los meses siguientes:<br><br>${parts.join('<br><br>')}` };
            }
        },
        // H-34: Asesor de mejor tarjeta hoy
        {
            id: 'H-34',
            label: '¿Con qué tarjeta pago hoy?',
            family: 'tarjetas',
            phrases: [
                'con que tarjeta', 'tarjeta me conviene', 'mejor tarjeta', 'que tarjeta usar', 'cual tarjeta usar',
                'que tarjeta uso', 'cual tarjeta uso', 'que tarjeta pago', 'cual tarjeta pago',
                /\b(?:quiero\s+)?(?:comprar|pagar)\s+con\s+(?:mi\s+|una\s+)?tarjeta\b/,
                /\b(?:cual|que)\s+uso\b/
            ],
            penalties: ['cuanto debo', 'saldo de mi tarjeta', 'prestar', 'abono', 'abonar'],
            inheritableEntities: ['monto', 'cuotas'],
            supportsFollowUp: true,
            minThreshold: 44,
            execute: (ctx) => {
                if (typeof evaluateBestCreditCardForPurchase !== 'function') {
                    return { title: 'Asesor de tarjetas', answer: 'Abre <b>Menú lateral › Asesores Inteligentes › ¿Con qué tarjeta pago?</b> para comparar tus opciones.' };
                }
                const inst = Math.max(1, ctx.entities?.cuotas || 1);
                const evalRes = evaluateBestCreditCardForPurchase(ctx.extAmt, inst, ctx.now);
                if (!evalRes.bestCard) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };
                const best = evalRes.bestCard;
                if (!best.hasEnoughCredit && ctx.extAmt > 0) {
                    return { title: 'Cupo insuficiente', answer: `<span style="color:var(--negative);">${SVG.warn}</span> Ninguna tarjeta cubre <b>${fmt(ctx.extAmt)}</b>. La de mayor cupo libre es <b>${cleanLabel(best.name)}</b> (${fmt(best.available)}).` };
                }
                const detailBullets = (best.reasons || [])
                    .map((r) => `• ${esc(String(r || '').replace(/\(corte en (\d+)d\)/i, '(tu próximo corte es en $1 días)'))}`)
                    .join('<br>');
                const cupoLine = (typeof best.available === 'number' && best.available > 0)
                    ? `<br>• <b>Cupo libre:</b> Tienes <strong style="color:var(--positive);">${fmt(best.available)}</strong> disponibles.`
                    : '';
                const safeBestName = cleanLabel(best.name);
                const safePayDate = esc(best.payDateStr);
                return {
                    title: `Mejor opción hoy: ${safeBestName}`,
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> ${ctx.nameTag}si vas a pagar con tarjeta hoy${ctx.extAmt > 0 ? ` por <b>${fmt(ctx.extAmt)}</b>` : ''}, tu mejor jugada es <b>${safeBestName}</b> porque es la que más plazo te da:<br><br>${detailBullets}${cupoLine}<br><br><b>¿Por qué te conviene?</b> Como su corte está más lejos, el cobro entra hasta el próximo ciclo (${safePayDate}).${renderTip(`Si la pasas a 1 sola cuota y pagas antes del ${safePayDate}, usas el cupo sin pagar un solo peso de interés.`)}`
                };
            }
        },
        // H-35: Plan estratégico de salida de deudas (con simulación real computeDebtPlannerSimulation)
        {
            id: 'H-35',
            label: 'Plan estratégico de salida de deudas',
            family: 'deudas',
            phrases: ['plan de salida', 'salir de deuda', 'salir de deudas', 'pagar mis deudas', 'estrategia de deudas', 'como salir de deudas'],
            keywords: ['estrategia', 'avalancha', 'bola de nieve'],
            entityBoosts: { monto: 12 },
            penalties: ['que es avalancha', 'que es el metodo avalancha', 'que es bola de nieve', 'que es el metodo bola'],
            inheritableEntities: ['monto'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const debts = (ctx.data.customAccounts || []).filter((a) => (a.category === 'debt' || a.category === 'credit_card') && r2(ctx.balances[a.id] || 0) > 0);
                if (debts.length === 0) return { title: '¡Libre de deudas!', answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes saldos pendientes en tarjetas ni créditos. ¡Disfruta esa tranquilidad!` };

                const totalDebt = r2(debts.reduce((s, d) => s + Math.abs(r2(ctx.balances[d.id] || 0)), 0));
                const extraM = ctx.extAmt > 0 ? ctx.extAmt : 0;
                const avalanche = [...debts].sort((a, b) => getDebtMonthlyRateDecShared(b) - getDebtMonthlyRateDecShared(a) || Math.abs(r2(ctx.balances[b.id] || 0)) - Math.abs(r2(ctx.balances[a.id] || 0)))[0];
                const snowball = [...debts].sort((a, b) => Math.abs(r2(ctx.balances[a.id] || 0)) - Math.abs(r2(ctx.balances[b.id] || 0)))[0];

                const avalSim = typeof computeDebtPlannerSimulation === 'function'
                    ? computeDebtPlannerSimulation({ monthId: ctx.monthId, strategy: 'avalanche', extraMonthly: extraM, primaMode: 'both' })
                    : null;
                const snowSim = typeof computeDebtPlannerSimulation === 'function'
                    ? computeDebtPlannerSimulation({ monthId: ctx.monthId, strategy: 'snowball', extraMonthly: extraM, primaMode: 'both' })
                    : null;

                if (avalSim && avalSim.optRes) {
                    const freeDt = avalSim.optRes.freedomDate;
                    const freeLabel = freeDt instanceof Date && !Number.isNaN(freeDt.getTime())
                        ? `${MONTHS_ES_NAMES[freeDt.getMonth()]} de ${freeDt.getFullYear()}`
                        : '';
                    const monthsSaved = avalSim.baseRes && !avalSim.baseRes.isUnpayable
                        ? Math.max(0, avalSim.baseRes.months - avalSim.optRes.months)
                        : 0;
                    const avalVsSnowDiff = snowSim?.optRes ? Math.max(0, r2(snowSim.optRes.interest - avalSim.optRes.interest)) : 0;
                    const extraLabel = extraM > 0 ? ` sumando <b>${fmt(extraM)}/mes</b> extra` : ' reciclando cuotas liberadas y primas';
                    const unpayableWarn = avalSim.baseRes?.isUnpayable
                        ? `<br>• <b style="color:var(--negative);">Alerta:</b> Pagar solo mínimos aislados hoy no amortiza el capital a tiempo; necesitas cascada de cuotas o abono extra.`
                        : (monthsSaved > 0 || avalSim.interestSaved > 0
                            ? `<br>• <b>Ahorro frente a pagar mínimos sueltos:</b> Te ahorras <strong style="color:var(--positive);">${fmt(avalSim.interestSaved)}</strong> en intereses${monthsSaved > 0 ? ` y sales <b>${plural(monthsSaved, 'mes', 'meses')} antes</b>` : ''}.`
                            : '');
                    const methodDiffNote = avalVsSnowDiff > 1000
                        ? ` (ahorras ${fmt(avalVsSnowDiff)} más que con Bola de Nieve)`
                        : '';

                    return {
                        title: 'Tu Hoja de Ruta para Salir de Deudas',
                        answer: `<span style="color:var(--accent);">${SVG.chart}</span> Tienes <b>${fmt(totalDebt)}</b> en ${plural(debts.length, 'obligación activa', 'obligaciones activas')}. Simulando tu salida${extraLabel}:<br><br>` +
                            `• <b>Libertad estimada (Avalancha):</b> En <b>${plural(avalSim.optRes.months, 'mes', 'meses')}</b>${freeLabel ? ` (<b>${esc(freeLabel)}</b>)` : ''}, pagando ${fmt(avalSim.optRes.interest)} en intereses totales.${unpayableWarn}<br>` +
                            `• <b>Prioridad Avalancha:</b> Ataca primero <b>${cleanLabel(avalanche.name)}</b> (mayor tasa)${methodDiffNote}.<br>` +
                            `• <b>Prioridad Bola de Nieve:</b> Liquida primero <b>${cleanLabel(snowball.name)}</b> (${fmt(Math.abs(r2(ctx.balances[snowball.id] || 0)))}) para liberar flujo rápido.` +
                            renderTip(extraM > 0 ? 'Puedes repreguntarme con otro monto (ej. "¿Y con 300 mil al mes?") para comparar cuánto adelantas tu fecha.' : 'Pregúntame "¿Y si abono 200 mil extra al mes?" para simular cuánto acortas tu fecha de libertad.')
                    };
                }

                return {
                    title: 'Obligaciones actuales a 0% de interés',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tienes <b>${fmt(totalDebt)}</b> en saldos pendientes, pero tus obligaciones activas están al <b>0% de interés</b>.<br><br>• Para liberar flujo mensual más rápido, despeja primero <b>${cleanLabel(snowball.name)}</b> (${fmt(Math.abs(r2(ctx.balances[snowball.id] || 0)))}).${renderTip('Como no te cobran intereses en estas deudas, no regales tu liquidez adelantándolas si ese dinero puede rendirte en un bolsillo o CDT.')}`
                };
            }
        },
        // H-36: Cuentas por Cobrar (CxC_), prestar dinero propio y condonación
        {
            id: 'H-36',
            label: 'Cuentas por Cobrar (A Favor)',
            family: 'cxc',
            phrases: ['me debe', 'me deben', 'por cobrar', 'deudas a favor', 'dinero a favor', 'quien me debe', 'quienes me deben', 'prestar plata', 'prestarle plata', 'prestar dinero', 'prestarle dinero', 'prestarle a alguien'],
            keywords: ['cobrar', 'incobrable', 'condonar'],
            entityBoosts: { personaCxC: 34 },
            penalties: ['prestar tarjeta', 'prestar mi tarjeta', 'prestar cupo', 'prestar mi addi', 'cupo prestado', 'tarjeta prestada', 'cuanto debo en mi prestamo'],
            inheritableEntities: ['personaCxC'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                if (/\b(prestar|prestarle)\s+(plata|dinero|a\s+alguien)\b/.test(ctx.q) && !ctx.entities?.personaCxC) {
                    return {
                        title: 'Cómo registrar un préstamo a alguien',
                        answer: `<span style="color:var(--accent);">${SVG.info}</span> Para prestar plata tuya sin distorsionar tus gastos del mes:<br><br>1. Abre <b>Menú lateral › Deudas y Cobros › A Favor (Por Cobrar)</b>.<br>2. Toca <b>+ Registrar Deuda a Favor</b>.<br>3. Escribe el nombre de la persona, el monto y la cuenta de donde sale tu dinero (más la fecha estimada de cobro si acordaron una).${renderTip('Descuenta tu liquidez hoy y mantiene intacto tu Patrimonio Neto; cuando te paguen, tocas Cobrar en 1 toque.')}`
                    };
                }
                const isWriteOffQuery = ctx.q.includes('incobrable') || ctx.q.includes('condonar');
                const summary = typeof getAllActiveReceivablesSummary === 'function' ? getAllActiveReceivablesSummary(ctx.snap, ctx.now) : null;
                if (isWriteOffQuery && (!summary || summary.activeCount === 0)) {
                    return {
                        title: 'Cómo condonar una deuda incobrable',
                        answer: `<span style="color:var(--accent);">${SVG.info}</span> Actualmente no tienes saldos pendientes en <b>A Favor (Por Cobrar)</b>.<br><br>Cuando una deuda no se vaya a recuperar, entra a <b>Menú lateral › Deudas y Cobros › A Favor (Por Cobrar)</b> y toca <b>Condonar</b>: el saldo queda en $ 0,00 sin fingir entradas en tus bancos ni alterar tus topes DIAN.`
                    };
                }
                const activeItems = summary
                    ? summary.items
                    : (ctx.data.customAccounts || [])
                        .filter((a) => String(a.id).startsWith('CxC_') && r2(ctx.balances[a.id] || 0) > 0)
                        .map((a) => ({ id: a.id, name: cleanRawLabel(a.name).replace(/^Me debe:\s*/i, ''), balance: r2(ctx.balances[a.id] || 0), originSubtitle: 'Por cobrar', dueInfo: { hasDueDate: false, label: '', tone: 'muted' } }));

                if (activeItems.length === 0) {
                    return { title: 'A paz y salvo', answer: `<span style="color:var(--positive);">${SVG.ok}</span> Nadie te debe plata pendiente en este momento dentro de Lumen.` };
                }

                const ambPersons = ctx.entities?.ambiguities?.personaCxC;
                if (Array.isArray(ambPersons) && ambPersons.length > 1) {
                    const opts = ambPersons.map((p) => `<b>${esc(p.name)}</b>`).join(', ');
                    return {
                        title: '¿A cuál persona te refieres?',
                        answer: `Encontré varios deudores parecidos: ${opts}. Dime cuál quieres consultar.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'personaCxC', options: ambPersons }
                    };
                }

                const matchedDebtor = ctx.entities?.personaCxC
                    ? activeItems.find((it) => String(it.id) === String(ctx.entities.personaCxC.id))
                    : null;

                if (matchedDebtor && !ctx.q.includes('quien me debe') && !ctx.q.includes('quienes me deben')) {
                    const dueExtra = matchedDebtor.dueInfo?.hasDueDate ? `<br>• <b>Estado de fecha:</b> ${esc(matchedDebtor.dueInfo.label)}` : '';
                    let bridgeExtra = '';
                    if (matchedDebtor.bridgeInfo?.hasActiveBridge) {
                        const b = matchedDebtor.bridgeInfo;
                        const intNote = b.anyWaiveInterest && b.nextBankInterestTotal > 0
                            ? ` (solo capital; tú asumes ~${fmt(b.nextBankInterestTotal)} de interés en TC)`
                            : (b.nextDebtorInterestTotal > 0 ? ` (incluye ${fmt(b.nextDebtorInterestTotal)} de interés est.)` : '');
                        bridgeExtra = `<br>• <b>Próximo pago en ${esc(b.primaryLiabilityName)}:</b> ${fmt(b.suggestedCollectAmount)}${intNote}`;
                        if (b.isUrgentCreditRisk) bridgeExtra += `<br>• <b style="color:var(--negative);">Escudo DataCrédito:</b> vence muy pronto a tu nombre; confirma que realice el pago.`;
                    }
                    return {
                        title: `Saldo por cobrar: ${esc(matchedDebtor.name)}`,
                        answer: `<span style="color:var(--positive);">${SVG.info}</span> <b>${esc(matchedDebtor.name)}</b> tiene un saldo pendiente contigo de <strong style="color:var(--positive);">${fmt(matchedDebtor.balance)}</strong>:<br><br>• <b>Origen:</b> ${esc(matchedDebtor.originSubtitle)}${bridgeExtra}${dueExtra}${renderTip('Al tocar Cobrar puedes elegir si pagó directo a la entidad o si te transfirió a tu cuenta.')}`
                    };
                }

                const totalRecv = summary ? summary.totalReceivable : r2(activeItems.reduce((s, it) => s + it.balance, 0));
                const listHtml = activeItems.map((it) => {
                    let dueTag = '';
                    if (it.dueInfo?.hasDueDate) {
                        const dueColor = it.dueInfo.tone === 'danger' ? 'var(--negative)' : (it.dueInfo.tone === 'warn' ? '#d97706' : 'var(--text-muted)');
                        dueTag = ` • <span style="color:${dueColor}; font-weight:700;">${esc(it.dueInfo.label)}</span>`;
                    }
                    return `• <b>${esc(it.name)}</b>: ${fmt(it.balance)} <small style="color:var(--text-muted);">(${esc(it.originSubtitle)}${dueTag})</small>`;
                }).join('<br>');

                const pureLoans = summary ? Math.max(0, r2((summary.totalPendingLoans || 0) - (summary.totalPendingBridge || 0))) : 0;
                const bridgeTotal = summary ? r2(summary.totalPendingBridge || 0) : 0;
                const salesTotal = summary ? r2(summary.totalPendingSales || 0) : 0;
                const compParts = [];
                if (salesTotal > 0.01) compParts.push(`• <b>Ventas al cobro:</b> ${fmt(salesTotal)} (suman a tus ingresos al cobrar)`);
                if (bridgeTotal > 0.01) compParts.push(`• <b>Cupos / Tarjetas prestadas:</b> ${fmt(bridgeTotal)} (respaldan pasivos a tu nombre)`);
                if (pureLoans > 0.01) compParts.push(`• <b>Préstamos propios / Compartidos:</b> ${fmt(pureLoans)} (recuperan liquidez)`);
                const compositionHtml = compParts.length > 1 ? `<br>${compParts.join('<br>')}<br>` : '';
                const tipMsg = isWriteOffQuery
                    ? 'Para cerrar una deuda incobrable sin afectar tus bancos, entra a A Favor (Por Cobrar) y toca Condonar en la tarjeta del deudor.'
                    : 'En A Favor (Por Cobrar) tienes botones de 1 toque para Cobrar, enviar un recordatorio natural o Condonar saldos incobrables.';
                return { title: 'Plata tuya por cobrar', answer: `<span style="color:var(--positive);">${SVG.info}</span> Tienes <strong style="color:var(--positive);">${fmt(totalRecv)}</strong> pendientes por cobrar:<br>${compositionHtml}<br>${listHtml}${renderTip(tipMsg)}` };
            }
        },
        // H-37: Gasto Hormiga y Alzas Silenciosas en Suscripciones
        {
            id: 'H-37',
            label: 'Radar de Gasto Hormiga',
            family: 'presupuesto_gasto',
            phrases: ['gasto hormiga', 'gastos hormiga', 'gastos pequenos', 'gastos chiquitos', 'micro gastos', 'microgastos'],
            keywords: ['hormiga'],
            entityBoosts: { monto: 8 },
            inheritableEntities: ['mesOAnio', 'monto'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const antThreshold = (ctx.extAmt >= 5000 && ctx.extAmt <= 200000) ? ctx.extAmt : 35000;
                const antData = typeof computeAntExpensesAndSubHikes === 'function'
                    ? computeAntExpensesAndSubHikes(ctx.targetMonthId, antThreshold)
                    : { antCount: 0, totalAntSpend: 0, annualizedAntSpend: 0, topAntItems: [], subHikes: [] };

                const antCount = antData.antCount || 0;
                const totalAnt = r2(antData.totalAntSpend || 0);
                const subHikes = Array.isArray(antData.subHikes) ? [...antData.subHikes] : [];
                if (typeof evaluate90DayFinancialAnomalies === 'function') {
                    const seenHikeNames = new Set(subHikes.map((h) => normalizeText(h?.name || '')));
                    const anom90 = evaluate90DayFinancialAnomalies({ refDate: ctx.now, maxAnomalies: 3 });
                    (anom90?.anomalies || []).forEach((a) => {
                        if (a.kind !== 'sub_hike') return;
                        const kName = normalizeText(a.name || '');
                        if (!kName || seenHikeNames.has(kName)) return;
                        seenHikeNames.add(kName);
                        subHikes.push({
                            name: a.name,
                            delta: r2(a.impactCop),
                            pctIncrease: r2(a.pctChange),
                            expectedAmt: r2(a.baselineCop),
                            chargedAmt: r2(a.currentCop)
                        });
                    });
                }

                let totalVarMonth = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending' || txMonthId(t) !== ctx.targetMonthId) return;
                    if (t.type === 'expense' && !(typeof isTxFixedExpense === 'function' && isTxFixedExpense(t))) {
                        totalVarMonth = r2(totalVarMonth + r2(t.amount));
                    }
                });
                const varSharePct = totalVarMonth > 0 ? Math.min(100, Math.round((totalAnt / totalVarMonth) * 100)) : 0;

                const hikesBlock = subHikes.length > 0
                    ? `<br><br><span style="color:var(--negative);">${SVG.warn}</span> <b>Alzas silenciosas en recurrentes (${subHikes.length}):</b><br>` +
                        subHikes.slice(0, 3).map((h) => `• <b>${esc(h.name)}</b>: subió <b>+${fmt(h.delta)}</b> (+${String(h.pctIncrease).replace('.', ',')}%, pasó de ${fmt(h.expectedAmt)} a ${fmt(h.chargedAmt)}).`).join('<br>')
                    : '';

                if (antCount === 0) {
                    return {
                        title: subHikes.length > 0 ? 'Sin gasto hormiga, pero ojo a tus suscripciones' : 'Cero gasto hormiga',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> No registras compras variables menores o iguales a ${fmt(antThreshold)} en este periodo.${hikesBlock}`
                    };
                }

                const topList = (antData.topAntItems || []).slice(0, 3)
                    .map((it) => `• <b>${esc(it.label)}</b>: ${plural(it.count, 'vez', 'veces')} (${fmt(it.total)})`)
                    .join('<br>');
                const shareNote = varSharePct > 0 ? ` — representan el <b>${varSharePct}%</b> de todo tu gasto variable del periodo` : '';

                return {
                    title: 'Diagnóstico de Gasto Hormiga y Fugas',
                    answer: `<span style="color:var(--warning);">${SVG.warn}</span> Llevas <b>${plural(antCount, 'microcompra', 'microcompras')}</b> (≤ ${fmt(antThreshold)}) por <strong style="color:var(--negative);">${fmt(totalAnt)}</strong>${shareNote} (${fmt(r2(totalAnt * 12))}/año):<br><br>` +
                        `${topList}${hikesBlock}` +
                        renderTip(`Recortar solo la mitad de esas compras repetidas te libera ${fmt(r2(totalAnt / 2))} cada mes sin tocar tus gastos esenciales.`)
                };
            }
        },
        // H-38: Comparativo mes actual vs mes anterior
        {
            id: 'H-38',
            label: 'Comparativo vs mes anterior',
            family: 'presupuesto_gasto',
            phrases: ['comparado con el mes pasado', 'comparar con el mes pasado', 'mes pasado', 'mes anterior', 'contra el mes pasado'],
            keywords: ['comparado', 'comparativo', 'compare'],
            penalties: ['cuanto gaste en', 'en que se me fue'],
            minThreshold: 40,
            execute: (ctx) => {
                const [currY, currM] = ctx.monthId.split('-').map(Number);
                const prevY = currM === 1 ? currY - 1 : currY;
                const prevM = currM === 1 ? 12 : currM - 1;
                const prevMonthId = `${prevY}-${String(prevM).padStart(2, '0')}`;
                const currProg = getCycleProgressShared(ctx.monthId, ctx.now);
                const prevProg = getCycleProgressShared(prevMonthId, ctx.now);
                const elapsedDays = currProg.elapsedDays;
                let currSpent = 0, prevSpent = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending') return;
                    const txM = txMonthId(t);
                    if (txM !== ctx.monthId && txM !== prevMonthId) return;
                    const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, ctx.now) : new Date(t.id);
                    const cleanTxDt = new Date(effDt.getFullYear(), effDt.getMonth(), effDt.getDate());
                    const refStart = txM === ctx.monthId ? currProg.cycleStart : prevProg.cycleStart;
                    const dayOffset = Math.floor((cleanTxDt - refStart) / 86400000) + 1;
                    if (dayOffset < 1 || dayOffset > elapsedDays) return;
                    const amt = r2(t.amount);
                    if (t.type === 'expense') {
                        if (txM === ctx.monthId) currSpent = r2(currSpent + amt);
                        else prevSpent = r2(prevSpent + amt);
                    } else if (isRefundTx(t)) {
                        if (txM === ctx.monthId) currSpent = r2(currSpent - amt);
                        else prevSpent = r2(prevSpent - amt);
                    }
                });
                currSpent = Math.max(0, currSpent);
                prevSpent = Math.max(0, prevSpent);
                if (prevSpent === 0) return { title: 'Sin historial previo', answer: `No hay gastos registrados en los primeros ${plural(elapsedDays, 'día', 'días')} del ciclo anterior para hacer una comparación justa.` };
                const diff = r2(currSpent - prevSpent);
                const statusText = diff <= 0
                    ? `<span style="color:var(--positive);">${SVG.ok}</span> ¡Vas por buen camino! Has gastado <b>${fmt(Math.abs(diff))} menos</b> que en el mismo tramo del ciclo pasado.`
                    : `<span style="color:var(--warning);">${SVG.warn}</span> En este ciclo llevas <b>${fmt(diff)} más</b> gastados que en el mismo tramo del ciclo pasado.`;
                const rangeLabel = currProg.sDay > 1 ? `primeros ${plural(elapsedDays, 'día', 'días')}` : `del 1 al ${elapsedDays}`;
                return { title: `Comparativo (${rangeLabel})`, answer: `${statusText}<br><br>• <b>Ciclo actual (${rangeLabel}):</b> ${fmt(currSpent)}<br>• <b>Ciclo anterior (${rangeLabel}):</b> ${fmt(prevSpent)}${renderTip('Comparar exactamente la misma cantidad de días transcurridos evita sesgos de calendario.')}` };
            }
        },
        // H-39: Proporción 50/30/20 (sin disparar por la palabra suelta 'regla')
        {
            id: 'H-39',
            label: 'Proporción de gasto 50/30/20',
            family: 'presupuesto_gasto',
            phrases: ['50 30 20', '50/30/20', 'regla 50', 'distribucion de gastos', 'proporcion de gasto'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 44,
            execute: (ctx) => {
                const fixedIds = new Set();
                (ctx.data.categories?.expense || []).forEach((c) => { if (c.isFixed) fixedIds.add(cleanLabel(c.name)); });
                const isFixedCatOrSub = (catName, subName) => (typeof isTxFixedExpense === 'function' ? isTxFixedExpense({ category: catName, subcategory: subName }) : fixedIds.has(cleanLabel(catName || '')));
                let needs = 0, wants = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== ctx.targetMonthId || t.status === 'pending') return;
                    const amt = r2(t.amount);
                    if (t.type === 'expense') {
                        if (isFixedCatOrSub(t.category, t.subcategory)) needs = r2(needs + amt);
                        else wants = r2(wants + amt);
                    } else if (isRefundTx(t)) {
                        if (t.refundCategory && isFixedCatOrSub(t.refundCategory, t.refundSubcategory)) needs = r2(needs - amt);
                        else wants = r2(wants - amt);
                    }
                });
                needs = Math.max(0, needs); wants = Math.max(0, wants);
                const total = r2(needs + wants);
                if (total === 0) return { title: 'Sin gastos aún', answer: 'Registra tus gastos del periodo para mostrarte cómo se reparten según la regla 50/30/20.' };
                const pNeeds = Math.round((needs / total) * 100);
                const pWants = 100 - pNeeds;
                return {
                    title: 'Tu Proporción de Gasto (Regla 50/30/20)',
                    answer: `<span style="color:var(--chart);">${SVG.chart}</span> Esta regla sugiere 50% en necesidades básicas, 30% en gustos y 20% en ahorro/deudas.<br><br>De lo gastado en el periodo (<b>${fmt(total)}</b>):<br>• <b>Gastos fijos / esenciales:</b> ${pNeeds}% (${fmt(needs)})<br>• <b>Gastos variables / gustos:</b> ${pWants}% (${fmt(wants)})${renderTip('Si tus gastos fijos pesan demasiado, queda poco margen para ahorrar con holgura.')}`
                };
            }
        },
        // H-40: Día de la semana más gastador
        {
            id: 'H-40',
            label: 'Día de la semana más gastador',
            family: 'presupuesto_gasto',
            phrases: ['dia de la semana', 'que dia gasto mas', 'fines de semana', 'dia mas gastador'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 44,
            execute: (ctx) => {
                const dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const totals = [0, 0, 0, 0, 0, 0, 0];
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== ctx.targetMonthId || t.type !== 'expense' || t.status === 'pending') return;
                    const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, ctx.now) : new Date(t.id);
                    totals[effDt.getDay()] = r2(totals[effDt.getDay()] + r2(t.amount));
                });
                const maxVal = Math.max(...totals);
                if (maxVal === 0) return { title: 'Sin datos', answer: 'Aún no hay gastos registrados en este periodo.' };
                const peakIdx = totals.indexOf(maxVal);
                return {
                    title: 'Tu día más gastador de la semana',
                    answer: `<span style="color:var(--accent);">${SVG.flame}</span> Revisando tus hábitos del periodo, los <b>${dayNames[peakIdx]}</b> son el día en que más dinero sale de tu cuenta: suman <strong style="color:var(--negative);">${fmt(maxVal)}</strong>.${renderTip('Saber cuál es tu día más vulnerable te permite ponerte un tope antes de salir.')}`
                };
            }
        },
        // H-41: Top 3 comercios / destinos
        {
            id: 'H-41',
            label: 'Top comercios del mes',
            family: 'presupuesto_gasto',
            phrases: ['donde compro', 'mas veces', 'comercios donde mas', 'gastos repetitivos'],
            keywords: ['comercios', 'repetitivos'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const byDesc = {};
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== ctx.targetMonthId || t.type !== 'expense' || t.status === 'pending') return;
                    const key = cleanLabel(t.description || t.category || 'Varios');
                    if (!byDesc[key]) byDesc[key] = { count: 0, sum: 0 };
                    byDesc[key].count += 1;
                    byDesc[key].sum = r2(byDesc[key].sum + r2(t.amount));
                });
                const top3 = Object.entries(byDesc).sort((a, b) => b[1].sum - a[1].sum).slice(0, 3);
                if (top3.length === 0) return { title: 'Sin movimientos', answer: 'No hay gastos registrados en este periodo.' };
                const list = top3.map(([name, info]) => `• <b>${name}</b>: ${plural(info.count, 'vez', 'veces')} (${fmt(info.sum)})`).join('<br>');
                return {
                    title: 'Tus 3 destinos principales',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Estos son los 3 conceptos o comercios donde más se ha concentrado tu dinero:<br><br>${list}${renderTip('Identificar tus compras más repetitivas es la forma más rápida de encontrar dónde ahorrar sin perder calidad de vida.')}`
                };
            }
        },
        // H-43: Hoja de Balance / Patrimonio Neto
        {
            id: 'H-43',
            label: 'Patrimonio Neto y Hoja de Balance',
            family: 'patrimonio',
            phrases: ['patrimonio neto', 'mi patrimonio', 'hoja de balance', 'activos y pasivos'],
            keywords: ['patrimonio', 'balance', 'riqueza'],
            penalties: ['que es patrimonio', 'que es el patrimonio', 'formula patrimonio'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const cdtVal = typeof getCDTPortfolioInsights === 'function' ? r2(getCDTPortfolioInsights(ctx.now).valorActualTotal || 0) : 0;
                const visibleFA = ctx.snap.visibleFixedAssetsTotal !== undefined ? ctx.snap.visibleFixedAssetsTotal : (ctx.snap.fixedAssetsTotal || 0);
                const assetsBalance = r2((ctx.snap.assetsTotal || 0) + (ctx.snap.cxcTotal || 0) + visibleFA + (ctx.snap.pocketsTotal || 0));
                const liab = r2(ctx.snap.liabilitiesTotal || 0);
                const nwBalance = ctx.snap.netWorth !== undefined ? r2(ctx.snap.netWorth) : r2(assetsBalance - liab);
                const nwWithCdt = r2(nwBalance + cdtVal);
                const cdtLine = cdtVal > 0 ? `<br>• <b>Portafolio CDT / CDAT (aparte del balance):</b> <span style="color:var(--positive);">+${fmt(cdtVal)}</span> → Total con CDTs: <b>${fmt(nwWithCdt)}</b>` : '';
                const explainNote = nwWithCdt >= 0
                    ? 'Como es positivo, lo que posees supera lo que debes.'
                    : 'Que hoy sea negativo es normal si tienes créditos grandes; cada cuota pagada lo hace crecer.';
                return {
                    title: 'Tu Hoja de Balance (Patrimonio Neto)',
                    answer: `<span style="color:var(--accent);">${SVG.chart}</span> Tu Patrimonio Neto en Hoja de Balance es <b>${fmt(nwBalance)}</b>.<br><br>• <b>Activos en Balance (cuentas, bolsillos y bienes):</b> <span style="color:var(--positive);">${fmt(assetsBalance)}</span><br>• <b>Pasivos (tarjetas y créditos):</b> <span style="color:var(--negative);">${fmt(liab)}</span>${cdtLine}<br><br>${explainNote}`
                };
            }
        },
        // H-44: Activos Fijos
        {
            id: 'H-44',
            label: 'Activos Fijos y Bienes',
            family: 'patrimonio',
            phrases: ['activos fijos', 'mis bienes', 'valor de mi carro', 'valor de mi casa'],
            keywords: ['bienes', 'carro', 'vehiculo', 'inmueble'],
            minThreshold: 40,
            execute: (ctx) => {
                const fa = (ctx.data.fixedAssets || []).filter((f) => f.status === 'active');
                if (fa.length === 0) return { title: 'Sin bienes registrados', answer: 'No tienes activos fijos registrados en Lumen.' };
                let val = 0, purch = 0;
                fa.forEach((a) => { val = r2(val + r2(a.currentValue || 0)); purch = r2(purch + r2(a.purchaseValue || 0)); });
                const diff = r2(val - purch);
                const diffLabel = diff >= 0 ? `una valorización de +${fmt(diff)}` : `una depreciación por uso de ${fmt(diff)}`;
                return {
                    title: 'Tus Activos Fijos',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tus <b>${plural(fa.length, 'bien vigente', 'bienes vigentes')}</b> tienen un valor comercial estimado hoy de <b>${fmt(val)}</b> (presentan ${diffLabel} frente a su valor de compra).`
                };
            }
        },
        // H-45: Diagnóstico de Pagos Recurrentes / Suscripciones
        {
            id: 'H-45',
            label: 'Pagos Recurrentes y Suscripciones',
            family: 'presupuesto_gasto',
            phrases: ['pagos recurrentes', 'mis suscripciones', 'gastos fijos', 'pagos fijos', 'cuanto pago en suscripciones'],
            keywords: ['recurrente', 'recurrentes', 'suscripcion', 'suscripciones', 'netflix', 'spotify', 'icloud'],
            minThreshold: 40,
            execute: (ctx) => {
                const allActiveSubs = (ctx.data.subscriptions || []).filter((s) => s.status === 'active');
                const subs = allActiveSubs.filter((s) => s.type !== 'income' && !s.isPatrimonialOnly);
                const incSubs = allActiveSubs.filter((s) => s.type === 'income' && !s.isPatrimonialOnly);
                const mInc = r2(incSubs.reduce((acc, s) => acc + (typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(s) : r2(s.amount)), 0));
                if (subs.length === 0) {
                    if (incSubs.length > 0) {
                        return { title: 'Sin gastos recurrentes activos', answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes gastos recurrentes activos, y cuentas con <b>${plural(incSubs.length, 'ingreso recurrente activo', 'ingresos recurrentes activos')}</b> por <strong style="color:var(--positive);">+${fmt(mInc)}/mes</strong>.` };
                    }
                    return { title: 'Sin pagos recurrentes activos', answer: 'No tienes pagos recurrentes ni gastos fijos activos en Lumen.' };
                }
                let m = 0, unlinkedNonMonthly = 0;
                const mismatchedSubcats = [];
                subs.forEach((s) => {
                    const eq = typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(s) : r2(s.amount);
                    m = r2(m + eq);
                    const c = s.cycle || 'monthly';
                    const sSub = s.subcategory || 'General';
                    if (c !== 'monthly' && c !== 'weekly' && !s.reserveInBudget) unlinkedNonMonthly++;
                    if (s.category && sSub !== 'General') {
                        const catObj = (ctx.data.categories?.expense || []).find((cat) => cat.name === s.category);
                        const subObj = catObj?.subcategories?.find((sub) => sub.name === sSub);
                        if (subObj && (subObj.limit || 0) > 0 && Math.abs((subObj.limit || 0) - eq) > 500 && c === 'monthly') mismatchedSubcats.push(cleanLabel(sSub));
                    }
                });
                let netIncomeRef = 0;
                const sal = safeParseLocal('myFinancesSalary', null);
                if (sal && Number(sal.basicSalary) > 0 && typeof calculateLaborMetrics === 'function') netIncomeRef = r2(calculateLaborMetrics(sal, ctx.now).net || 0);
                if (netIncomeRef <= 0 && typeof getMonthlyFlow === 'function') netIncomeRef = getMonthlyFlow(ctx.monthId, false).inc;
                const ratioLine = netIncomeRef > 0
                    ? `<br><br>Representan el <b>${((m / netIncomeRef) * 100).toFixed(1).replace('.', ',')}%</b> de tu ingreso neto mensual${(m / netIncomeRef) > 0.35 ? ' <span style="color:var(--negative); font-weight:700;">(carga fija alta, ideal mantenerla bajo el 35%)</span>' : ' <span style="color:var(--positive); font-weight:700;">(nivel saludable)</span>'}.`
                    : '';
                const incExtra = incSubs.length > 0
                    ? `<br>• <b>Ingresos recurrentes activos (${incSubs.length}):</b> <strong style="color:var(--positive);">+${fmt(mInc)}/mes</strong>.`
                    : '';
                let alertsExtra = '';
                if (mismatchedSubcats.length > 0) {
                    const verb = mismatchedSubcats.length === 1 ? 'alinearla' : 'alinearlas';
                    alertsExtra += `<br><br>Detecté <b>${plural(mismatchedSubcats.length, 'subcategoría', 'subcategorías')}</b> con límite distinto al valor de su recurrente (${mismatchedSubcats.slice(0, 3).join(', ')}). Activa <i>Sincronizar con Presupuesto</i> para ${verb}.`;
                }
                if (unlinkedNonMonthly > 0) {
                    alertsExtra += `<br><br>Tienes <b>${plural(unlinkedNonMonthly, 'cobro periódico', 'cobros periódicos')}</b> sin provisionar mes a mes en Presupuesto.`;
                }
                const recVerb = subs.length === 1 ? 'equivale' : 'equivalen';
                return {
                    title: 'Diagnóstico de Pagos Recurrentes',
                    answer: `<span style="color:var(--warning);">${SVG.warn}</span> Tienes <b>${plural(subs.length, 'pago recurrente activo', 'pagos recurrentes activos')}</b> que ${recVerb} a <strong style="color:var(--negative);">${fmt(m)} al mes</strong> (<b>${fmt(r2(m * 12))}</b> al año).${incExtra}${ratioLine}${alertsExtra}${renderTip('Vincula cada pago recurrente a su subcategoría de Presupuesto para evitar doble conteo en tu Libre Seguro Hoy.')}`
                };
            }
        },
        // H-46: Radar de Pagos Pendientes
        {
            id: 'H-46',
            label: 'Pagos pendientes del mes',
            family: 'presupuesto_gasto',
            phrases: ['falta pagar', 'me falta pagar', 'por pagar', 'pagos pendientes', 'recibos pendientes'],
            keywords: ['pendientes'],
            penalties: ['por cobrar', 'me deben', 'vacaciones'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const pend = (ctx.data.transactions || []).filter((t) =>
                    !t.isDeleted && !t.isAdjustment && !t.isTripIsolated && !t.isCxcWriteOff &&
                    !isCompanionTx(t) && t.type === 'expense' &&
                    !String(t.account || '').startsWith('CxC_') &&
                    txMonthId(t) === ctx.targetMonthId && t.status === 'pending'
                );
                if (pend.length === 0) return { title: 'Todo al día', answer: `<span style="color:var(--positive);">${SVG.ok}</span> No tienes recibos ni pagos pendientes registrados en este periodo.` };
                const tp = r2(pend.reduce((s, t) => s + r2(t.budgetedAmount || t.amount), 0));
                const extraCount = pend.length - 4;
                const list = pend.slice(0, 4).map((t) => `• <b>${cleanLabel(t.description || t.category)}</b>: ${fmt(r2(t.budgetedAmount || t.amount))}`).join('<br>') +
                    (extraCount > 0 ? `<br>• <i>… y ${plural(extraCount, 'compromiso más', 'compromisos más')}</i>` : '');
                return {
                    title: 'Radar de Pagos Pendientes',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Aún te faltan <b>${plural(pend.length, 'compromiso', 'compromisos')}</b> por confirmar, que suman <strong style="color:var(--negative);">${fmt(tp)}</strong>:<br><br>${list}${renderTip('Ten presente este valor antes de hacer compras grandes: es dinero que ya tiene dueño.')}`
                };
            }
        },
        // H-47: Gastos del mes / Fugas / Gastos por fecha o categoría
        {
            id: 'H-47',
            label: 'Gastos y fugas del periodo',
            family: 'presupuesto_gasto',
            phrases: ['en que se me fue', 'donde se fue', 'mas gaste', 'gaste mas', 'cuanto gaste', 'que gaste', 'cuanto llevo gastado', 'gastos del mes'],
            keywords: ['fugas', 'gaste'],
            entityBoosts: { categoria: 14, horizonteTemporal: 16, mesOAnio: 12 },
            penalties: ['presupuesto', 'dia de la semana', 'mes pasado', 'hormiga', 'viaje'],
            inheritableEntities: ['categoria', 'mesOAnio', 'horizonteTemporal'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const horizon = ctx.entities?.horizonteTemporal;
                if (horizon && horizon.kind !== 'today' && !ctx.entities?.mesOAnio) {
                    const rangeTxs = (ctx.data.transactions || []).filter((t) => {
                        if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending' || t.type !== 'expense') return false;
                        const dt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, ctx.now) : new Date(t.id);
                        const iso = formatLocalIso(dt);
                        return iso >= horizon.startDate && iso <= horizon.endDate;
                    });
                    if (rangeTxs.length === 0) {
                        return { title: 'Sin gastos en ese rango', answer: `No encontré gastos cerrados entre <b>${esc(horizon.startDate)}</b> y <b>${esc(horizon.endDate)}</b>.` };
                    }
                    const sumRange = r2(rangeTxs.reduce((s, t) => s + r2(t.amount), 0));
                    const preview = rangeTxs.slice(0, 4).map((t) => `• <b>${cleanLabel(t.description || t.category)}</b>: ${fmt(t.amount)} (${esc(t.date || '')})`).join('<br>');
                    return {
                        title: `Gastos del ${esc(horizon.startDate)} al ${esc(horizon.endDate)}`,
                        answer: `<span style="color:var(--accent);">${SVG.info}</span> Encontré <b>${plural(rangeTxs.length, 'gasto', 'gastos')}</b> por un total de <strong style="color:var(--negative);">${fmt(sumRange)}</strong>:<br><br>${preview}`
                    };
                }

                const targetCat = ctx.entities?.categoria;
                if (targetCat && targetCat.type === 'expense') {
                    const remInfo = typeof getRemainingBudgetForSelection === 'function'
                        ? getRemainingBudgetForSelection('expense', targetCat.name, ctx.entities?.subcategoria || 'General', ctx.targetMonthId)
                        : null;
                    if (remInfo) {
                        const periodLbl = ctx.entities?.mesOAnio?.label ? ` en ${esc(ctx.entities.mesOAnio.label)}` : ' este mes';
                        const limLine = remInfo.hasBudget
                            ? `<br>• <b>Presupuesto asignado:</b> ${fmt(remInfo.totalLimit)} • <b>Disponible:</b> <strong style="color:${remInfo.remaining > 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(remInfo.remaining)}</strong>`
                            : '';
                        return {
                            title: `Gasto en ${esc(targetCat.cleanName)}`,
                            answer: `<span style="color:var(--accent);">${SVG.chart}</span> En <b>${esc(targetCat.cleanName)}</b>${periodLbl} llevas gastados <strong style="color:var(--negative);">${fmt(remInfo.spent)}</strong>.${limLine}`
                        };
                    }
                }

                const byCat = {};
                let totalRefunds = 0, rawTot = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isAdjustment || t.isTripIsolated || isCompanionTx(t) || t.status === 'pending' || txMonthId(t) !== ctx.targetMonthId) return;
                    const a = r2(t.amount);
                    if (t.type === 'expense') {
                        const c = cleanLabel(t.category || 'Otros');
                        byCat[c] = r2((byCat[c] || 0) + a);
                        rawTot = r2(rawTot + a);
                    } else if (isRefundTx(t)) {
                        totalRefunds = r2(totalRefunds + a);
                        if (t.refundCategory) {
                            const rc = cleanLabel(t.refundCategory);
                            byCat[rc] = Math.max(0, r2((byCat[rc] || 0) - a));
                        }
                    }
                });
                const tot = Math.max(0, r2(rawTot - totalRefunds));
                const sorted = Object.entries(byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
                const periodTitle = ctx.entities?.mesOAnio?.label ? ` (${esc(ctx.entities.mesOAnio.label)})` : '';
                if (tot <= 0 || sorted.length === 0) return { title: `Sin gastos${periodTitle}`, answer: `No tienes gastos cerrados registrados${periodTitle ? ` en ${esc(ctx.entities.mesOAnio.label)}` : ' este mes'}.` };
                const top = sorted[0];
                const second = sorted[1];
                const secondLine = second ? `<br>• <b>Segundo lugar:</b> <b>${second[0]}</b> con ${fmt(second[1])} (${Math.round((second[1] / tot) * 100)}%).` : '';
                return {
                    title: `En qué se fue tu dinero${periodTitle}`,
                    answer: `<span style="color:var(--negative);">${SVG.warn}</span> De los <b>${fmt(tot)}</b> gastados, tu mayor salida ha sido:<br><br>• <b>Primer lugar:</b> <b>${top[0]}</b> con <strong style="color:var(--negative);">${fmt(top[1])}</strong> (${Math.round((top[1] / tot) * 100)}%).${secondLine}${renderTip(`Recortar un 15% o 20% en ${top[0]} te dará un respiro inmediato.`)}`
                };
            }
        },
        // H-48: Velocidad y estado del Presupuesto
        {
            id: 'H-48',
            label: 'Estado del Presupuesto',
            family: 'presupuesto_gasto',
            phrases: ['como voy con mi presupuesto', 'estado del presupuesto', 'velocidad de gasto', 'cuanto me queda de presupuesto', 'como va mi gasto'],
            keywords: ['presupuesto', 'velocidad', 'topes'],
            entityBoosts: { categoria: 14, mesOAnio: 10 },
            penalties: ['viaje', 'vacaciones', 'tarjeta', 'cupo', 'cdt', 'deuda', 'nomina', 'libre seguro', 'cuanto me queda disponible'],
            customScore: (ctx) => (/\bcomo\s+[bv]oy\b/.test(ctx.q) && !/\b(viaje|vacaciones|tarjeta|deuda|cdt|nomina|bolsillo|addi|sistecredito)\b/.test(ctx.q) ? 44 : 0),
            inheritableEntities: ['categoria', 'mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const targetCat = ctx.entities?.categoria;
                if (targetCat && targetCat.type === 'expense' && typeof getRemainingBudgetForSelection === 'function') {
                    const info = getRemainingBudgetForSelection('expense', targetCat.name, ctx.entities?.subcategoria || 'General', ctx.targetMonthId);
                    const periodLbl = ctx.entities?.mesOAnio?.label ? ` (${esc(ctx.entities.mesOAnio.label)})` : '';
                    if (!info.hasBudget) {
                        return { title: `Presupuesto de ${esc(targetCat.cleanName)}${periodLbl}`, answer: `No tienes un tope definido en <b>${esc(targetCat.cleanName)}</b>; llevas gastados <b>${fmt(info.spent)}</b>.` };
                    }
                    const pct = Math.round((info.spent / info.totalLimit) * 100);
                    return {
                        title: `Presupuesto: ${esc(targetCat.cleanName)}${periodLbl}`,
                        answer: `<span style="color:${info.spent <= info.totalLimit ? 'var(--positive)' : 'var(--negative)'};">${SVG.chart}</span> Llevas <b>${fmt(info.spent)}</b> de <b>${fmt(info.totalLimit)}</b> (${pct}%).<br><br>Disponible restante: <strong style="color:${info.remaining > 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(info.remaining)}</strong>.`
                    };
                }

                const [yrStr, mStr] = ctx.targetMonthId.split('-');
                const yr = parseInt(yrStr, 10) || ctx.now.getFullYear();
                const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || (ctx.now.getMonth() + 1)) - 1));
                const monthElapsedPct = ctx.targetMonthId === ctx.monthId ? getCycleProgressShared(ctx.targetMonthId, ctx.now).elapsedPct : 100;

                let totalLim = 0, totalSpent = 0, totalRefunds = 0;
                const categoryLimits = {}, categorySpent = {};
                (ctx.data.categories?.expense || []).forEach((c) => {
                    if (typeof getCategoryLimitForMonth === 'function') {
                        const lim = getCategoryLimitForMonth(c, mIdx, yr);
                        totalLim = r2(totalLim + lim);
                        if (lim > 0) categoryLimits[cleanLabel(c.name)] = lim;
                    }
                });
                (ctx.data.transactions || []).forEach((t) => {
                    if (t.isDeleted || t.isTripIsolated || isCompanionTx(t) || txMonthId(t) !== ctx.targetMonthId || t.isAdjustment || t.status === 'pending') return;
                    const amt = r2(t.amount);
                    if (t.type === 'expense') {
                        totalSpent = r2(totalSpent + amt);
                        const catName = cleanLabel(t.category || 'Otros');
                        categorySpent[catName] = r2((categorySpent[catName] || 0) + amt);
                    } else if (isRefundTx(t)) {
                        totalRefunds = r2(totalRefunds + amt);
                        if (t.refundCategory) {
                            const refCat = cleanLabel(t.refundCategory);
                            categorySpent[refCat] = Math.max(0, r2((categorySpent[refCat] || 0) - amt));
                        }
                    }
                });
                totalSpent = Math.max(0, r2(totalSpent - totalRefunds));
                if (totalLim <= 0) {
                    return { title: 'Sin topes definidos', answer: `<span style="color:var(--info);">${SVG.info}</span> Llevas gastados <b>${fmt(totalSpent)}</b> en el periodo. Define límites en la pestaña de Presupuesto para medir tu velocidad.` };
                }
                const rem = r2(totalLim - totalSpent);
                const pctUsed = Math.round((totalSpent / totalLim) * 100);
                let worstOffender = null, maxOverspend = 0;
                Object.keys(categorySpent).forEach((cat) => {
                    if (categoryLimits[cat]) {
                        const over = categorySpent[cat] - categoryLimits[cat];
                        if (over > maxOverspend) { maxOverspend = over; worstOffender = cat; }
                    }
                });
                if (rem < 0) {
                    const offenderText = worstOffender ? ` Gran parte vino de <b>${worstOffender}</b> (excedida en ${fmt(maxOverspend)}).` : '';
                    return { title: 'Presupuesto superado', answer: `<span style="color:var(--negative);">${SVG.warn}</span> ${ctx.nameTag}te pasaste por <strong style="color:var(--negative);">${fmt(Math.abs(rem))}</strong> sobre tu plan de <b>${fmt(totalLim)}</b> (${pctUsed}% ejecutado).<br><br>${offenderText}${renderTip('Recorta variables esta semana y evalúa rebalancear desde categorías con saldo libre.')}` };
                }
                if (ctx.targetMonthId === ctx.monthId && pctUsed > monthElapsedPct + 10) {
                    return { title: 'Tu ritmo de gasto va alto', answer: `<span style="color:var(--warning);">${SVG.warn}</span> Vamos al <b>${monthElapsedPct}%</b> del mes, pero ya consumiste el <b>${pctUsed}%</b> de tu presupuesto (${fmt(totalSpent)} de ${fmt(totalLim)}).<br><br>Te quedan <strong style="color:var(--positive);">${fmt(rem)}</strong> disponibles.` };
                }
                return { title: 'Presupuesto bajo control', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Vas a buen ritmo! Has consumido el <b>${pctUsed}%</b> de tu presupuesto (<b>${fmt(totalSpent)}</b> de ${fmt(totalLim)}).<br><br>Te quedan <strong style="color:var(--positive);">${fmt(rem)}</strong> disponibles.` };
            }
        },
        // H-49: Mapa de calor
        {
            id: 'H-49',
            label: 'Mapa de calor del mes',
            family: 'presupuesto_gasto',
            phrases: ['mapa de calor', 'peor dia', 'dias sin gastar', 'dias sin gasto', 'cero gasto'],
            keywords: ['ritmo'],
            minThreshold: 40,
            execute: (ctx) => {
                if (typeof computeCalendarHeatmapData !== 'function') return { title: 'Mapa de calor', answer: 'Abre el calendario en la parte superior para revisar la intensidad diaria de gastos.' };
                const hm = computeCalendarHeatmapData(ctx.now, 'variable');
                const activeDays = hm.days.filter((d) => d.daySpend > 0).sort((a, b) => b.daySpend - a.daySpend);
                if (activeDays.length === 0) {
                    return { title: 'Mapa de calor en verde', answer: `<span style="color:var(--positive);">${SVG.ok}</span> ¡Racha impecable! Llevas <b>${plural(hm.zeroSpendDays, 'día', 'días')}</b> este mes sin gastos variables.` };
                }
                const worst = activeDays[0];
                return {
                    title: 'Tu Mapa de Calor del Mes',
                    answer: `<span style="color:var(--accent);">${SVG.flame}</span> Así se comporta tu intensidad diaria:<br><br>• <b>Días de cero gasto variable:</b> <strong style="color:var(--positive);">${plural(hm.zeroSpendDays, 'día', 'días')}</strong><br>• <b>Promedio cuando compras:</b> ${fmt(hm.avgDailySpend)} por día activo<br>• <b>Tu día más intenso:</b> El <b>${worst.day}</b> del mes, con <strong style="color:var(--negative);">${fmt(worst.daySpend)}</strong>${renderTip('Sumar 2 o 3 días de cero gasto a la semana es uno de los hábitos más efectivos para hacer rendir el sueldo.')}`
                };
            }
        },
        // H-50: Modo Viaje y cruce 50/50
        {
            id: 'H-50',
            label: 'Modo Viaje y cruce 50/50',
            family: 'viaje',
            phrases: ['modo viaje', 'mi viaje', 'viaje activo', 'gasto de mi viaje', 'cruce 50 50'],
            keywords: ['viaje', 'acompanante'],
            penalties: ['dias de vacaciones', 'vacaciones acumuladas', 'vacaciones pendientes'],
            minThreshold: 40,
            execute: (ctx) => {
                const trip = ctx.data.tripMode || {};
                if (!trip.active || !trip.name) {
                    return { title: 'Modo Viaje Inactivo', answer: `No tienes un viaje activo en este momento.${renderTip('Cuando salgas de vacaciones, activa el Modo Viaje en el menú lateral para aislar esos gastos de tus topes habituales.')}` };
                }
                const slug = trip.tag || (typeof getTripTagSlug === 'function' ? getTripTagSlug(trip.name) : 'viaje');
                const st = typeof computeActiveTripStats === 'function' ? computeActiveTripStats() : { spent: 0, budget: r2(trip.budget || 0), remaining: 0 };
                let sharedNote = '';
                if (trip.isShared) {
                    let myShare = 0, compShare = 0;
                    (ctx.data.transactions || []).forEach((t) => {
                        if (!t.isDeleted && t.type === 'expense' && !t.isAdjustment && t.isSharedTrip) {
                            const belongs = (Array.isArray(t.tags) && t.tags.includes(slug)) || t.tripName === trip.name;
                            if (belongs) {
                                const amt = r2(t.status === 'pending' ? (t.budgetedAmount || t.amount) : t.amount);
                                if (t.paidBy === 'companion') compShare = r2(compShare + amt);
                                else myShare = r2(myShare + amt);
                            }
                        }
                    });
                    const totalShared = r2(myShare + compShare);
                    const half = r2(totalShared / 2);
                    const compLabel = cleanLabel(trip.companionName || 'tu acompañante');
                    if (totalShared > 0) {
                        if (myShare > half) sharedNote = `<br>• <b>Cruce 50/50:</b> <b>${compLabel}</b> te debe <strong style="color:var(--positive);">${fmt(r2(myShare - half))}</strong>`;
                        else if (compShare > half) sharedNote = `<br>• <b>Cruce 50/50:</b> Le debes <strong style="color:var(--negative);">${fmt(r2(compShare - half))}</strong> a <b>${compLabel}</b>`;
                        else sharedNote = `<br>• <b>Cruce 50/50:</b> Están a paz y salvo con <b>${compLabel}</b> (${fmt(half)} c/u)`;
                    }
                }
                const isolationNote = trip.isolateBudget !== false ? 'Tus gastos de este viaje están aislados del presupuesto mensual:' : 'Este viaje suma dentro de tu presupuesto mensual normal:';
                const remLine = st.budget > 0 ? `<br>• <b>${st.remaining >= 0 ? 'Disponible del tope' : 'Excedido del tope'}:</b> <strong style="color:${st.remaining >= 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(Math.abs(st.remaining))}</strong>` : '';
                return { title: `Viaje: ${cleanLabel(trip.name)}`, answer: `<span style="color:var(--accent);">${SVG.info}</span> ${isolationNote}<br><br>• <b>Gastado en #${esc(slug)}:</b> ${fmt(st.spent)}${st.budget > 0 ? ` de ${fmt(st.budget)}` : ''}${remLine}${sharedNote}` };
            }
        },
        // H-51: Ingresos realizados del mes
        {
            id: 'H-51',
            label: 'Ingresos del periodo',
            family: 'resumen',
            phrases: ['ingresos este mes', 'ingresos del mes', 'cuanto ha entrado', 'cuanto recibi', 'cuanto entro', 'mis ingresos'],
            keywords: ['ingresos', 'ganancias', 'recibi'],
            penalties: ['me deben', 'por cobrar', 'bolsillo', 'cdt'],
            inheritableEntities: ['mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(ctx.targetMonthId, false) : { inc: 0, exp: 0 };
                const inc = r2(flow.inc || 0);
                const exp = Math.max(0, r2(flow.exp || 0));
                let realizedCxcMonth = 0;
                (ctx.data.transactions || []).forEach((t) => {
                    if (!t.isDeleted && !isCompanionTx(t) && !t.isTripIsolated && txMonthId(t) === ctx.targetMonthId && !t.isAdjustment && t.status !== 'pending' && t.type === 'transfer' && r2(t.realizedIncomeAmt || 0) > 0) {
                        realizedCxcMonth = r2(realizedCxcMonth + r2(t.realizedIncomeAmt));
                    }
                });
                const recvSummary = typeof getAllActiveReceivablesSummary === 'function' ? getAllActiveReceivablesSummary(ctx.snap, ctx.now) : null;
                const pendingSales = r2(recvSummary?.totalPendingSales || 0);
                const realizedNote = realizedCxcMonth > 0 ? `<br>• <b>Cobros de ventas a favor realizados:</b> ${fmt(realizedCxcMonth)} (ya incluidos arriba).` : '';
                const uncollectedNote = pendingSales > 0 ? `<br>• <b>Ventas pendientes por cobrar:</b> ${fmt(pendingSales)} (sumarán cuando te paguen).` : '';
                const remainingInc = r2(inc - exp);
                const periodLbl = ctx.entities?.mesOAnio?.label ? ` (${esc(ctx.entities.mesOAnio.label)})` : ' del Mes';
                return {
                    title: `Ingresos${periodLbl}`,
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Han entrado efectivamente <strong style="color:var(--positive);">${fmt(inc)}</strong> a tus cuentas.${realizedNote}${uncollectedNote}<br><br>Descontando lo gastado (${fmt(exp)}), te quedan <b>${fmt(remainingInc)}</b> de los ingresos realizados.`
                };
            }
        },
        // H-52: Panorama general de Tarjetas de Crédito (soporta tarjeta específica y mayor saldo)
        {
            id: 'H-52',
            label: 'Panorama de Tarjetas de Crédito',
            family: 'tarjetas',
            phrases: ['mis tarjetas', 'como estan mis tarjetas', 'cuanto debo en mis tarjetas', 'cuanto debo de mi tarjeta', 'saldo de mis tarjetas', 'mayor saldo', 'cual tarjeta debo mas'],
            keywords: ['tarjeta', 'tarjetas', 'cupo', 'corte'],
            penalties: ['con que tarjeta', 'mejor tarjeta', 'tarjeta me conviene', 'comprar con mi tarjeta', 'prestar', 'abono', 'abonar', 'cuotas', 'diferir', 'cuando corta', 'cuando cortan', 'fecha de pago'],
            inheritableEntities: ['cuentaOCard'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                const cards = (ctx.data.customAccounts || []).filter((a) => a.category === 'credit_card');
                if (cards.length === 0) return { title: 'Sin tarjetas', answer: 'No tienes tarjetas de crédito registradas.' };

                const ambCards = ctx.entities?.ambiguities?.cuentaOCard;
                if (Array.isArray(ambCards) && ambCards.length > 1) {
                    const opts = ambCards.map((c) => `<b>${esc(c.name)}</b>`).join(', ');
                    return {
                        title: '¿Cuál tarjeta quieres consultar?',
                        answer: `Encontré varias tarjetas que coinciden: ${opts}. Dime cuál prefieres revisar.`,
                        needsDisambiguation: { kind: 'entity', entityKey: 'cuentaOCard', options: ambCards }
                    };
                }

                const entAcc = ctx.entities?.cuentaOCard;
                if (entAcc && entAcc.category === 'credit_card') {
                    const card = cards.find((c) => String(c.id) === String(entAcc.id));
                    if (card) {
                        const bal = r2(ctx.balances[card.id] || 0);
                        const lim = r2(card.creditLimit || 0);
                        const avail = lim > 0 ? Math.max(0, r2(lim - bal)) : 0;
                        const est = typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(card, bal, ctx.now) : null;
                        return {
                            title: `Tarjeta ${cleanLabel(card.name)}`,
                            answer: `<span style="color:var(--accent);">${SVG.card}</span> Así está tu tarjeta <b>${cleanLabel(card.name)}</b>:<br><br>• <b>Saldo actual:</b> <strong style="color:${bal > 0 ? 'var(--negative)' : 'var(--positive)'};">${fmt(bal)}</strong><br>${lim > 0 ? `• <b>Cupo disponible:</b> <strong style="color:var(--positive);">${fmt(avail)}</strong> de ${fmt(lim)}<br>` : ''}${est && est.totalMinPayment > 0 ? `• <b>Pago mínimo estimado:</b> ${fmt(est.totalMinPayment)}<br>` : ''}• <b>Corte / Pago:</b> Día ${card.cutoffDay || '-'} / Día ${card.paymentDay || '-'}`
                        };
                    }
                }

                const ranked = cards
                    .map((c) => ({ card: c, bal: r2(ctx.balances[c.id] || 0) }))
                    .sort((a, b) => b.bal - a.bal);
                const totalCardsDebt = r2(ranked.reduce((s, x) => s + Math.max(0, x.bal), 0));
                const ans = ranked.map(({ card, bal }) => {
                    const cutTxt = card.cutoffDay ? `corta el día ${card.cutoffDay}` : 'sin día de corte';
                    return bal > 0
                        ? `• <b>${cleanLabel(card.name)}</b>: Debes <strong style="color:var(--negative);">${fmt(bal)}</strong> (${cutTxt}).`
                        : `• <b>${cleanLabel(card.name)}</b>: En ceros (${cutTxt}).`;
                }).join('<br>');
                const asksMax = /\b(mayor saldo|mas debo|mas alta|saldo mas alto|mas grande)\b/.test(ctx.q);
                const maxLine = (asksMax && ranked[0] && ranked[0].bal > 0)
                    ? `<br><br>• <b>La de mayor saldo:</b> <b>${cleanLabel(ranked[0].card.name)}</b> con <strong style="color:var(--negative);">${fmt(ranked[0].bal)}</strong>.`
                    : '';
                return {
                    title: 'Panorama de tus Tarjetas',
                    answer: `<span style="color:var(--accent);">${SVG.card}</span> Saldo total en tarjetas: <strong style="color:${totalCardsDebt > 0 ? 'var(--negative)' : 'var(--positive)'};">${fmt(totalCardsDebt)}</strong>.<br><br>${ans}${maxLine}${renderTip('Si pagas el total del extracto antes de la fecha límite, evitas los intereses rotativos.')}`
                };
            }
        },
        // H-53: Salud Financiera (4 pilares + puntaje 0–100) y Capacidad de Endeudamiento
        {
            id: 'H-53',
            label: 'Salud Financiera y Capacidad de Endeudamiento',
            family: 'patrimonio',
            phrases: ['salud financiera', 'capacidad de endeudamiento', 'puedo endeudar', 'mi calificacion financiera'],
            keywords: ['capacidad', 'endeudarme', 'calificacion', 'solvencia'],
            minThreshold: 40,
            execute: (ctx) => {
                const health = typeof calculateFinancialHealth === 'function' ? calculateFinancialHealth(ctx.monthId, ctx.snap) : null;
                const cap = typeof calculateBorrowingCapacity === 'function' ? calculateBorrowingCapacity(ctx.monthId) : null;
                const blocks = [];

                if (health && !health.isNeutral) {
                    const sc = health.scores;
                    const tone = sc.global >= 80 ? 'var(--positive)' : (sc.global >= 50 ? 'var(--warning)' : 'var(--negative)');
                    blocks.push(
                        `<span style="color:${tone};">${SVG.chart}</span> <b>Puntaje de Salud Financiera:</b> <strong style="color:${tone};">${sc.global}/100</strong><br>` +
                        `• Flujo: <b>${sc.flow}/100</b> • Liquidez: <b>${sc.liquidity}/100</b> (${String(health.metrics.monthsReserve).replace('.', ',')} meses)<br>` +
                        `• Deuda: <b>${sc.debt}/100</b> • Patrimonio: <b>${sc.networth}/100</b>`
                    );
                }

                if (cap && cap.baseIncome > 0) {
                    const usagePct = Math.round(cap.usedPct || 0);
                    const maxPct = cap.maxPct || 30;
                    const healthy = usagePct <= maxPct;
                    blocks.push(
                        `<b>Capacidad de Endeudamiento:</b> De tu ingreso base (${fmt(cap.baseIncome)}), tus cuotas comprometen <b>${fmt(cap.committedMonthly)}</b> (<b>${usagePct}%</b> vs. tope saludable del ${maxPct}%).` +
                        (cap.availableMonthlyCapacity > 0
                            ? ` Margen libre de cuota: <strong style="color:var(--positive);">${fmt(cap.availableMonthlyCapacity)}/mes</strong>.`
                            : ` <strong style="color:var(--negative);">Cupo de endeudamiento al límite.</strong>`)
                    );
                }

                if (blocks.length === 0) {
                    return {
                        title: 'Salud Financiera',
                        answer: `Para medir tus 4 pilares y tu capacidad de endeudamiento, configura tu salario en <b>Perfil › Mi Salario y Proyecciones</b> o registra tus ingresos del mes.${renderTip('La regla saludable es que tus cuotas de deuda no superen el 30% de tu ingreso neto.')}`
                    };
                }

                return {
                    title: 'Salud Financiera y Endeudamiento',
                    answer: `${blocks.join('<br><br>')}${renderTip('Revisa el tablero de Salud Financiera en el menú lateral para personalizar tus metas de ahorro, reserva y tope de deuda.')}`
                };
            }
        },
        // H-54: Libre Seguro Hoy / ¿Cuánto puedo gastar hoy?
        {
            id: 'H-54',
            label: 'Libre Seguro Hoy (Disponible para gastar)',
            family: 'resumen',
            phrases: ['libre seguro', 'safe to spend', 'cuanto puedo gastar', 'cuanto me queda para gastar', 'cuanto me quedaria para gastar', 'cuanto me queda disponible', 'cuanto me quedaria disponible', 'cuanto me queda libre', 'cuanto me quedaria libre', 'puedo gastar hoy'],
            penalties: [(ctx) => ctx.extAmt > 0 && /\b(me alcanza|puedo comprar|me puedo gastar)\b/.test(ctx.q)],
            minThreshold: 40,
            execute: (ctx) => {
                const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
                const margin = typeof computeDailyMarginUntilNextPayday === 'function' ? computeDailyMarginUntilNextPayday(ctx.monthId, ctx.snap, ctx.now) : null;
                const dailyLine = (margin && margin.safeToSpend > 0)
                    ? `<br><br>• <b>Margen diario sugerido:</b> <strong style="color:var(--positive);">${fmt(margin.dailyAllowance)}/día</strong> durante ${plural(margin.daysUntil, 'día', 'días')} hasta ${esc(margin.targetLabel)}.`
                    : '';
                return {
                    title: 'Tu Libre Seguro Hoy',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Es la cifra más honesta de tu bolsillo${safe ? `: hoy es <strong style="color:${safe.safeToSpend > 0 ? 'var(--positive)' : 'var(--negative)'};">${fmt(safe.safeToSpend)}</strong>` : ''}.<br><br>Toma tu liquidez real (${safe ? fmt(safe.liquidAssets) : '$ 0'}) y descuenta tus compromisos y presupuesto restante del mes (${safe ? fmt(safe.obligations) : '$ 0'}) para que gastes sin descuadrarte.${dailyLine}`
                };
            }
        },
        // H-58 (Fase 4): Siguiente Mejor Acción Financiera (Next Best Action)
        {
            id: 'H-58',
            label: 'Siguiente Mejor Acción Financiera',
            family: 'resumen',
            phrases: [
                'siguiente mejor accion', 'siguiente mejor paso', 'mejor accion financiera',
                'que me recomiendas hacer', 'que me recomiendas hoy', 'que me aconsejas hacer',
                'que deberia hacer con mi plata', 'que debo hacer con mi plata', 'que debo hacer primero',
                'que debo hacer hoy', 'que hago con mi plata', 'que hago con mi dinero',
                'en que me enfoco este mes', 'en que enfocarme hoy', 'como mejoro mi salud financiera',
                'como mejorar mis finanzas', 'cual es mi prioridad hoy', 'prioridad financiera'
            ],
            phraseWeight: 66,
            keywords: ['recomiendas', 'aconsejas', 'prioridad', 'enfoco', 'enfocarme'],
            customScore: (ctx) => {
                let bonus = 0;
                if (/\b(siguiente\s+mejor|mejor\s+accion|prioridad\s+financiera)\b/.test(ctx.q)) bonus += 45;
                if (
                    /\b(que\s+(?:me\s+)?(?:recomiendas|aconsejas|sugieres)|que\s+(?:(?:deberia|debo)\s+)?hacer(?:\s+(?:primero|ahora))?\s+(?:hoy|con\s+mi))\b/.test(ctx.q) &&
                    !/\b(con\s+que\s+tarjeta|cual\s+tarjeta|cdt|cdat|declarar\s+renta)\b/.test(ctx.q)
                ) {
                    bonus += 42;
                }
                return bonus;
            },
            penalties: ['con que tarjeta', 'cual tarjeta', 'diferencia entre cdt', 'como creo un bolsillo', 'modo viaje'],
            minThreshold: 40,
            execute: (ctx) => {
                if (typeof evaluateNextBestAction !== 'function') {
                    return {
                        title: 'Motor de Siguiente Mejor Acción no disponible',
                        answer: 'Recarga Lumen para activar el recomendador estratégico.'
                    };
                }

                const nba = evaluateNextBestAction({
                    monthId: ctx.targetMonthId || ctx.monthId,
                    snap: ctx.snap,
                    refDate: ctx.now
                });

                if (nba.status === 'locked' || !nba.primaryAction) {
                    return {
                        title: 'Bóveda bloqueada',
                        answer: 'Desbloquea Lumen para evaluar tu siguiente mejor acción financiera.'
                    };
                }

                const renderParts = (parts) => (Array.isArray(parts) ? parts : []).map((p) => {
                    if (!p) return '';
                    if (p.t === 'money') return fmt(p.v);
                    if (p.t === 'strong') return `<b>${esc(p.v)}</b>`;
                    return esc(p.v);
                }).join('');

                const primary = nba.primaryAction;
                const leadIcon = primary.tone === 'critical'
                    ? `<span style="color:var(--negative);">${SVG.warn}</span>`
                    : (primary.tone === 'warn'
                        ? `<span style="color:var(--warning);">${SVG.warn}</span>`
                        : `<span style="color:var(--positive);">${SVG.ok}</span>`);

                const impactLine = (Array.isArray(primary.impactParts) && primary.impactParts.length > 0)
                    ? `<br><br>• <b>Impacto directo:</b> ${renderParts(primary.impactParts)}.`
                    : '';

                let nextStepsBlock = '';
                if (Array.isArray(nba.secondaryActions) && nba.secondaryActions.length > 0) {
                    const secLines = nba.secondaryActions.slice(0, 2).map((sec, i) =>
                        `• <b>Paso ${i + 2}:</b> ${renderParts(sec.titleParts)}.`
                    ).join('<br>');
                    nextStepsBlock = `<br><br><b>Siguientes prioridades en fila:</b><br>${secLines}`;
                }

                const validActions = (Array.isArray(primary.actions) ? primary.actions : [])
                    .filter((a) => a && a.cmd && a.cmd !== 'openLumiPulseTopic' && LUMI_SAFE_ACTION_CMDS.has(a.cmd))
                    .slice(0, 2);

                const healthHint = nba.healthSummary
                    ? `Puntaje global actual: ${nba.healthSummary.globalScore}/100 (Liquidez: ${String(nba.healthSummary.monthsReserve).replace('.', ',')} meses • Deuda: ${Math.round(nba.healthSummary.debtBurden)}%).`
                    : 'Cada recomendación prioriza primero blindar tu caja, luego reducir intereses caros y después acelerar tu reserva.';

                return {
                    title: `Tu prioridad hoy: ${esc(primary.titleText || 'Siguiente mejor acción')}`,
                    answer: `${leadIcon} ${ctx.nameTag}${renderParts(primary.bodyParts)}${impactLine}${nextStepsBlock}${renderTip(healthHint)}`,
                    actions: validActions.length > 0 ? validActions : undefined
                };
            }
        },
        // H-59 (Fase 4): Calibrador de Topes Presupuestales Basado en Medianas
        {
            id: 'H-59',
            label: 'Calibrador de Topes con Medianas',
            family: 'presupuesto_gasto',
            phrases: [
                'calibrar presupuesto', 'calibrar mis topes', 'calibrar topes', 'calibrar mis categorias',
                'calibrador de presupuesto', 'calibrador de topes', 'topes deberia calibrar',
                'que topes deberia calibrar', 'ajustar mis topes', 'sincerar mi presupuesto',
                'topes segun mi historial', 'presupuesto segun mi historial', 'presupuesto con medianas',
                'mediana de mis gastos', 'mediana por categoria', 'mis topes estan bien'
            ],
            phraseWeight: 68,
            keywords: ['calibrar', 'calibrador', 'calibracion', 'medianas'],
            entityBoosts: { categoria: 14 },
            customScore: (ctx) => {
                let bonus = 0;
                if (/\b(calibr\w*|sincerar)\b/.test(ctx.q) && /\b(tope|topes|presupuesto|categoria|categorias|gasto|gastos)\b/.test(ctx.q)) {
                    bonus += 48;
                }
                if (/\b(mediana|medianas|historial)\b/.test(ctx.q) && /\b(tope|topes|presupuesto|categoria)\b/.test(ctx.q)) {
                    bonus += 44;
                }
                return bonus;
            },
            penalties: ['gastos raros', 'gastos inusuales', 'anomalias', '90 dias', 'rebalancear sobregiro'],
            inheritableEntities: ['categoria', 'mesOAnio'],
            supportsFollowUp: true,
            minThreshold: 40,
            execute: (ctx) => {
                if (typeof evaluateBudgetMedianCalibration !== 'function') {
                    return {
                        title: 'Calibrador no disponible',
                        answer: 'Recarga Lumen para activar el calibrador estadístico por medianas.'
                    };
                }

                const targetMId = ctx.targetMonthId || ctx.monthId;
                const targetCat = ctx.entities?.categoria;

                if (targetCat && typeof evaluateCategoryHistoricalMedian === 'function') {
                    const medCat = evaluateCategoryHistoricalMedian(targetCat.name, targetCat.type || 'expense', {
                        monthId: targetMId,
                        refDate: ctx.now
                    });
                    const safeCatLbl = esc(targetCat.cleanName || cleanLabel(targetCat.name));
                    if (medCat.status === 'insufficient_history') {
                        return {
                            title: `Mediana histórica: ${safeCatLbl}`,
                            answer: `<span style="color:var(--info);">${SVG.info}</span> Todavía tienes menos de 2 meses cerrados con movimientos en <b>${safeCatLbl}</b>, por lo que aún no sugiero cambiar su tope para evitar sesgos.`,
                            actions: [
                                { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'primary' }
                            ]
                        };
                    }
                    if (medCat.status === 'ready') {
                        return {
                            title: `Mediana histórica en ${safeCatLbl}`,
                            answer: `<span style="color:var(--accent);">${SVG.chart}</span> En los últimos <b>${plural(medCat.sampleMonthsCount, 'mes cerrado', 'meses cerrados')}</b> con actividad, tu mediana real en <b>${safeCatLbl}</b> es <b>${fmt(medCat.median)}</b> (rango habitual Q1–Q3: ${fmt(medCat.q1)} a ${fmt(medCat.q3)}).<br><br>• <b>Tope calibrado sugerido:</b> <strong style="color:var(--accent);">${fmt(medCat.suggestedRounded)}</strong>.${renderTip('La mediana ignora picos aislados para que un solo mes atípico no distorsione tu presupuesto.')}`,
                            actions: [
                                { cmd: 'openBudgetFlow', args: ['calibrate'], label: 'Abrir calibrador', icon: 'sliders', variant: 'primary' },
                                { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'chart', variant: 'secondary' }
                            ]
                        };
                    }
                }

                const cal = evaluateBudgetMedianCalibration({ monthId: targetMId, refDate: ctx.now });
                if (cal.status === 'locked') {
                    return {
                        title: 'Bóveda bloqueada',
                        answer: 'Desbloquea Lumen para analizar la calibración de tus topes.'
                    };
                }

                if (cal.status === 'insufficient_history') {
                    return {
                        title: `Construyendo tu base histórica (${cal.closedMonthsEvaluated || 0}/2 meses)`,
                        answer: `<span style="color:var(--info);">${SVG.info}</span> ${ctx.nameTag}para calibrar tus topes con medianas reales necesito al menos <b>2 ciclos mensuales cerrados</b> con gastos registrados (excluyendo el mes actual en curso para no medir un mes incompleto).${renderTip('Mientras completas tu historial, puedes definir o ajustar tus topes manualmente en la pestaña Presupuesto.')}`,
                        actions: [
                            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ir a Presupuesto', icon: 'sliders', variant: 'primary' },
                            { cmd: 'openHistoryFilterFlow', args: ['expense'], label: 'Ver gastos', icon: 'receipt', variant: 'secondary' }
                        ]
                    };
                }

                if (cal.status === 'aligned' || !Array.isArray(cal.actionableCategories) || cal.actionableCategories.length === 0) {
                    return {
                        title: '¡Tus topes están bien calibrados!',
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> ${ctx.nameTag}comparé tus topes actuales contra la mediana neta de tus últimos <b>${plural(cal.closedMonthsEvaluated, 'mes cerrado', 'meses cerrados')}</b> (descontando reembolsos y protegiendo gastos fijos) y todos están alineados con tu ritmo real.${renderTip('Mantener tus topes sincronizados con tu mediana hace que tu Libre Seguro Hoy sea 100% realista.')}`,
                        actions: [
                            { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'sliders', variant: 'primary' }
                        ]
                    };
                }

                const tagTxt = {
                    overbudgeted: 'libera caja',
                    underbudgeted: 'tope corto',
                    unbudgeted: 'sin tope'
                };
                const rows = cal.actionableCategories.slice(0, 4).map((c) =>
                    `• <b>${esc(c.label)}</b> (${tagTxt[c.diagnosis] || 'ajuste'}): actual ${fmt(c.currentBaseLimit)} → sugerido <b>${fmt(c.suggestedLimit)}</b> <small style="color:var(--text-muted);">(mediana: ${fmt(c.median)})</small>`
                ).join('<br>');

                const extraCount = cal.actionableCategories.length - 4;
                const moreLine = extraCount > 0 ? `<br>• <i>… y ${plural(extraCount, 'categoría más', 'categorías más')}</i>` : '';
                const safeGain = cal.summary?.netSafeToSpendChange || 0;
                const impactNote = safeGain > 5000
                    ? `<br><br>• <b>Impacto en liquidez:</b> Calibrar estos topes libera <strong style="color:var(--positive);">+${fmt(safeGain)}</strong> en tu <b>Libre Seguro Hoy</b>.`
                    : '';

                return {
                    title: `Calibrador por medianas: ${plural(cal.actionableCategories.length, 'ajuste sugerido', 'ajustes sugeridos')}`,
                    answer: `<span style="color:var(--accent);">${SVG.chart}</span> Analizando tus últimos <b>${plural(cal.closedMonthsEvaluated, 'mes cerrado', 'meses cerrados')}</b> (sin viajes aislados ni picos atípicos), te sugiero calibrar:<br><br>${rows}${moreLine}${impactNote}${renderTip('Toca "Calibrar topes" abajo para elegir cuáles aplicar en este mes o como nueva base del año.')}`,
                    actions: [
                        { cmd: 'openBudgetFlow', args: ['calibrate'], label: 'Calibrar topes', icon: 'sliders', variant: 'primary' },
                        { cmd: 'openBudgetFlow', args: ['overview'], label: 'Ver presupuesto', icon: 'chart', variant: 'secondary' }
                    ]
                };
            }
        }
    ]);

    registerLumiSkills([
        {
            id: 'H-GMF-INVERSE',
            label: 'Cálculo inverso 4x1000 y máximo transferible',
            family: 'impuestos',
            phrases: [
                'neto total descontado',
                'total descontado sea',
                'total a debitar sea',
                'incluido el 4x1000',
                'incluyendo el 4x1000',
                'con 4x1000 incluido',
                'con el 4x1000 incluido',
                'cuanto debo enviar',
                'cuanto puedo enviar',
                'cuanto puedo transferir',
                'maximo que puedo transferir',
                'maximo que puedo enviar',
                'maximo transferible',
                'vaciar cuenta',
                'vaciar mi cuenta',
                'desocupar cuenta',
                'sacar toda la plata',
                'transferir todo el saldo'
            ],
            phraseWeight: 54,
            keywords: ['4x1000', 'gmf', 'descontado', 'descuenten', 'debiten', 'vaciar', 'exonerada'],
            penalties: ['declarar renta', 'retefuente', 'prima', 'cesantias', 'liquidacion'],
            inheritableEntities: ['monto', 'cuentaOCard'],
            supportsFollowUp: true,
            minThreshold: 42,
            customScore: (ctx) => {
                const q = ctx.q || '';
                if (/\b(que\s+es\s+el\s+4x1000|cuanto\s+(?:pague|he\s+pagado|llevo|gaste)\s+(?:de|en)\s+4x1000|cual\s+es\s+mi\s+cuenta\s+exenta)\b/.test(q)) {
                    return -80;
                }
                const hasGmfRef = /\b(4x1000|4\s*x\s*1000|4\s*por\s*mil|gmf|no\s+exenta|no\s+exonerad[ao]|gravad[ao])\b/.test(q);
                const hasSendVerb = /\b(enviar|transferir|mandar|sacar|retirar|pasar)\b/.test(q);
                const hasCapSignal = /\b(neto\s+total|total\s+descontado|descuenten|debiten|salgan|incluido|incluyendo|maximo|vaciar|desocupar|todo\s+el\s+saldo|toda\s+la\s+plata)\b/.test(q);
                const isDrainAccount = /\b(vaciar|desocupar|maximo\s+(?:que\s+puedo\s+)?(?:transferir|enviar|sacar|retirar)|todo\s+el\s+saldo|toda\s+la\s+plata)\b/.test(q);

                let bonus = 0;
                if (hasGmfRef && hasSendVerb && (hasCapSignal || (ctx.entities?.monto || 0) > 0)) bonus += 52;
                else if (isDrainAccount && (hasGmfRef || Boolean(ctx.entities?.cuentaOCard))) bonus += 46;
                else if (hasCapSignal && hasSendVerb && (ctx.entities?.monto || 0) > 0) bonus += 30;
                return bonus;
            },
            execute: (ctx) => {
                const fmtExactCop = (val, dec = 0) => {
                    if (localStorage.getItem('myFinancesPrivacyMode') === 'true') return '**';
                    const clean = r2(val || 0);
                    const showSym = ctx.data?.preferences?.showCurrencySymbol !== false;
                    const txt = new Intl.NumberFormat('es-CO', {
                        style: 'decimal',
                        minimumFractionDigits: dec,
                        maximumFractionDigits: dec
                    }).format(Math.abs(clean));
                    return `${clean < 0 ? '-' : ''}${showSym ? '$\u00A0' : ''}${txt}`;
                };

                const bankAssets = (ctx.data?.customAccounts || []).filter(
                    (a) => a.category === 'asset' && a.id !== 'Efectivo' && !String(a.id).startsWith('CxC_') && a.accountSubType !== 'cash'
                );

                const explicitNonExemptAsk = /\b(no\s+exenta|no\s+exonerad[ao]|gravad[ao]|sin\s+exencion)\b/.test(ctx.q || '');
                const entAcc = (ctx.entities?.cuentaOCard && ctx.entities.cuentaOCard.category === 'asset' && !String(ctx.entities.cuentaOCard.id).startsWith('CxC_'))
                    ? (ctx.data?.customAccounts || []).find((a) => String(a.id) === String(ctx.entities.cuentaOCard.id))
                    : null;

                const nonExemptCandidates = bankAssets
                    .filter((a) => typeof getGmfAccountInfo === 'function' && !getGmfAccountInfo(a).isExempt)
                    .sort((a, b) => r2(ctx.balances?.[b.id] || 0) - r2(ctx.balances?.[a.id] || 0));

                const targetAcc = entAcc || nonExemptCandidates[0] || bankAssets[0] || null;
                const rawTargetAmt = r2(ctx.entities?.monto || 0);
                const isDrainQuery = rawTargetAmt <= 0 || /\b(vaciar|desocupar|todo\s+el\s+saldo|toda\s+la\s+plata|maximo\s+(?:que\s+puedo\s+)?(?:transferir|enviar|sacar|retirar))\b/.test(ctx.q || '');

                // Modo A: Vaciar saldo real de una cuenta sin rechazo por 4x1000
                if (rawTargetAmt <= 0 && isDrainQuery) {
                    if (!targetAcc) {
                        return {
                            title: 'Máximo transferible con 4x1000',
                            answer: 'Dime el monto total que quieres que te descuenten (por ejemplo: <b>"quiero que me descuenten $ 20.000 con 4x1000"</b>) o crea primero tu cuenta bancaria en Lumen para calcularlo sobre tu saldo real.'
                        };
                    }
                    const bal = Math.max(0, r2(ctx.balances?.[targetAcc.id] || 0));
                    const accName = esc(cleanLabel(targetAcc.name));
                    if (bal <= 0) {
                        return {
                            title: `Saldo en ${cleanLabel(targetAcc.name)}`,
                            answer: `Tu cuenta <b>${accName}</b> está actualmente en <b>${fmt(0)}</b>. Si quieres simular un tope puntual, dime por ejemplo: <i>"¿Cuánto debo enviar para que el total descontado sea 20.000?"</i>.`
                        };
                    }

                    const plan = typeof calculateInverseGmfAmount === 'function'
                        ? calculateInverseGmfAmount({ accountId: targetAcc.id, targetTotalDebit: bal, type: 'transfer', dateObj: ctx.now })
                        : null;

                    if (!plan || !plan.needsAdjustment) {
                        return {
                            title: `Máximo transferible en ${cleanLabel(targetAcc.name)}`,
                            answer: `<span style="color:var(--positive);">${SVG.ok}</span> <b>${accName}</b> cubre tu saldo actual de <b>${fmt(bal)}</b> dentro de su cupo exento del mes, así que puedes enviar los <b>${fmtExactCop(Math.floor(bal), 0)}</b> completos con <b>$ 0 de 4x1000</b>.`,
                            actions: [
                                { cmd: 'openQuickGmfTxFlow', args: [String(targetAcc.id), bal, false], label: `Transferir ${fmtExactCop(Math.floor(bal), 0)}`, icon: 'check', variant: 'primary' }
                            ]
                        };
                    }

                    const partialNote = plan.partialCapCrossed
                        ? `<br>• <b>Cupo exento aprovechado:</b> ${fmtExactCop(plan.remainingCapBefore, 0)} libres antes de gravar el excedente.`
                        : '';

                    return {
                        title: `Máximo para vaciar ${cleanLabel(targetAcc.name)}`,
                        answer: `<span style="color:var(--accent);">${SVG.card}</span> Con tu saldo disponible de <b>${fmt(bal)}</b> en <b>${accName}</b>, esto es lo máximo que puedes enviar sin que el banco rechace la operación por el 4x1000:<br><br>• <b>En pesos enteros (estándar apps):</b> envía <strong>${fmtExactCop(plan.integerAmount, 0)}</strong> (4x1000: ${fmtExactCop(plan.gmfInteger, 2)} · débito total: <b>${fmtExactCop(plan.totalDebitBankRounded, 0)}</b>).<br>• <b>Con centavos:</b> envía <strong>${fmtExactCop(plan.exactAmount, 2)}</strong> (4x1000: ${fmtExactCop(plan.gmfExact, 2)} · débito exacto: <b>${fmtExactCop(plan.totalDebitExact, 2)}</b>).${partialNote}`,
                        actions: [
                            { cmd: 'openQuickGmfTxFlow', args: [String(targetAcc.id), bal, false], label: `Transferir ${fmtExactCop(plan.integerAmount, 0)}`, icon: 'calculator', variant: 'primary' }
                        ]
                    };
                }

                if (rawTargetAmt <= 0) {
                    return {
                        title: 'Calculadora inversa 4x1000',
                        answer: 'Indícame cuánto quieres que salga en total de tu cuenta (por ejemplo: <b>"quiero que el neto descontado sea $ 20.000 con 4x1000"</b>) o dime qué cuenta quieres vaciar.'
                    };
                }

                // Modo B: Tope específico digitado por el usuario (ej. $ 20.000)
                // Si preguntó explícitamente por "una cuenta no exonerada" sin nombrar una exenta, calcular tarifa plena (R = 0)
                const usePureGravadaMath = !entAcc && (explicitNonExemptAsk || !targetAcc || (typeof getGmfAccountInfo === 'function' && getGmfAccountInfo(targetAcc).isExempt));

                let intAmt = Math.max(0, Math.floor(r2(rawTargetAmt / 1.004)));
                while (intAmt > 0 && (r2(intAmt + r2(intAmt * 0.004)) > rawTargetAmt || r2(intAmt + Math.round(r2(intAmt * 0.004))) > rawTargetAmt)) {
                    intAmt -= 1;
                }
                let exactAmt = r2(rawTargetAmt / 1.004);
                while (exactAmt > 0 && r2(exactAmt + r2(exactAmt * 0.004)) > rawTargetAmt) {
                    exactAmt = r2(exactAmt - 0.01);
                }

                let plan = {
                    applies: true,
                    needsAdjustment: true,
                    partialCapCrossed: false,
                    remainingCapBefore: 0,
                    exactAmount: exactAmt,
                    gmfExact: r2(exactAmt * 0.004),
                    totalDebitExact: r2(exactAmt + r2(exactAmt * 0.004)),
                    integerAmount: intAmt,
                    gmfInteger: r2(intAmt * 0.004),
                    totalDebitInteger: r2(intAmt + r2(intAmt * 0.004)),
                    totalDebitBankRounded: r2(intAmt + Math.round(r2(intAmt * 0.004)))
                };

                if (!usePureGravadaMath && targetAcc && typeof calculateInverseGmfAmount === 'function') {
                    plan = calculateInverseGmfAmount({
                        accountId: targetAcc.id,
                        targetTotalDebit: rawTargetAmt,
                        type: 'transfer',
                        dateObj: ctx.now
                    });
                }

                const chosenAccForAction = (!usePureGravadaMath && targetAcc)
                    ? targetAcc
                    : (nonExemptCandidates[0] || null);

                // Si el usuario nombró una cuenta específica que hoy está exenta para ese monto
                if (entAcc && !plan.needsAdjustment) {
                    const safeEntName = esc(cleanLabel(entAcc.name));
                    return {
                        title: `Sin 4x1000 en ${cleanLabel(entAcc.name)}`,
                        answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tu cuenta <b>${safeEntName}</b> todavía tiene <b>${fmtExactCop(plan.remainingCapBefore, 0)}</b> de cupo exento este mes, así que puedes enviar los <b>${fmtExactCop(rawTargetAmt, 0)}</b> completos sin pagar 4x1000.<br><br>Si en cambio lo enviaras desde una cuenta gravada, deberías mandar <b>${fmtExactCop(intAmt, 0)}</b> (o <b>${fmtExactCop(exactAmt, 2)}</b> con centavos).`,
                        actions: [
                            { cmd: 'openQuickGmfTxFlow', args: [String(entAcc.id), rawTargetAmt, false], label: `Transferir ${fmtExactCop(rawTargetAmt, 0)}`, icon: 'check', variant: 'primary' }
                        ]
                    };
                }

                const accContextLine = (!usePureGravadaMath && targetAcc)
                    ? ` desde <b>${esc(cleanLabel(targetAcc.name))}</b>`
                    : ' desde una cuenta gravada con el 4x1000';
                const capCrossLine = plan.partialCapCrossed
                    ? `<br>• <b>Cruce parcial UVT:</b> aprovechas ${fmtExactCop(plan.remainingCapBefore, 0)} aún exentos y solo el resto paga 4x1000.`
                    : '';
                const forwardGmf = r2(rawTargetAmt * 0.004);
                const actionList = chosenAccForAction
                    ? [{ cmd: 'openQuickGmfTxFlow', args: [String(chosenAccForAction.id), rawTargetAmt, false], label: `Enviar ${fmtExactCop(plan.integerAmount, 0)}`, icon: 'calculator', variant: 'primary' }]
                    : [{ cmd: 'openQuickTxFlow', args: ['transfer'], label: 'Nueva transferencia', icon: 'calculator', variant: 'primary' }];

                return {
                    title: `Para descontar ${fmtExactCop(rawTargetAmt, 0)} en total`,
                    answer: `<span style="color:var(--accent);">${SVG.chart}</span> Para que el débito total no pase de <b>${fmtExactCop(rawTargetAmt, 0)}</b>${accContextLine}, debes enviar:<br><br>• <b>En pesos enteros (apps bancarias):</b> <strong>${fmtExactCop(plan.integerAmount, 0)}</strong> (4x1000 de ${fmtExactCop(plan.gmfInteger, 2)} · salen <b>${fmtExactCop(plan.totalDebitBankRounded, 0)}</b> con redondeo bancario).<br>• <b>Con centavos:</b> <strong>${fmtExactCop(plan.exactAmount, 2)}</strong> (4x1000 de ${fmtExactCop(plan.gmfExact, 2)} · salen <b>${fmtExactCop(plan.totalDebitExact, 2)}</b> exactos).${capCrossLine}${renderTip(`Si necesitas que a la otra persona le lleguen ${fmtExactCop(rawTargetAmt, 0)} libres, envía ${fmtExactCop(rawTargetAmt, 0)} y ten disponibles ${fmtExactCop(r2(rawTargetAmt + forwardGmf), 0)}.`)}`,
                    actions: actionList
                };
            }
        }
    ]);

    const runSafeEvaluateIntent = (rawText) => {
        if (window.LumenSecurity?.isVaultLocked?.()) return null;
        const safeText = String(rawText || '').replace(/[<>]/g, '').slice(0, 500);
        const data = typeof financeData !== 'undefined' ? financeData : safeParseLocal('myFinances', null);
        const now = typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date();
        const ev = evaluateLumiIntent(safeText, data, now, null);
        return {
            strippedQuery: ev.ctx.q,
            isPureGreeting: ev.ctx.isPureGreeting,
            ambiguous: ev.ambiguous,
            winner: ev.winner ? { id: ev.winner.skill.id, label: ev.winner.skill.label, score: ev.winner.score } : null,
            runnerUp: ev.runnerUp ? { id: ev.runnerUp.skill.id, label: ev.runnerUp.skill.label, score: ev.runnerUp.score } : null,
            candidates: ev.candidates.map((c) => ({ id: c.skill.id, label: c.skill.label, score: c.score }))
        };
    };

    const runSafeTestRegisteredSkill = (rawText) => {
        if (window.LumenSecurity?.isVaultLocked?.()) {
            return { title: 'Bóveda bloqueada', answer: 'Desbloquea Lumen con tu PIN o huella para consultar tus cifras financieras.' };
        }
        const safeText = String(rawText || '').replace(/[<>]/g, '').slice(0, 500);
        const data = typeof financeData !== 'undefined' ? financeData : safeParseLocal('myFinances', null);
        const now = typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date();
        const ev = evaluateLumiIntent(safeText, data, now, null);
        if (!ev.winner) return null;
        const out = ev.winner.skill.execute(ev.ctx);
        if (!out) return null;
        return {
            skillId: ev.winner.skill.id,
            score: ev.winner.score,
            title: sanitizeLumiFragment(out.title),
            answer: sanitizeLumiFragment(out.answer)
        };
    };

    const lumiEngineApi = Object.freeze({
        ask: runSafeAskLumi,
        extractEntities: runSafeExtractEntities,
        evaluateIntent: runSafeEvaluateIntent,
        testRegisteredSkill: runSafeTestRegisteredSkill,
        listSkills: () => LUMI_SKILLS.map((s) => ({ id: s.id, family: s.family, label: s.label })),
        getHistory: getSafeLumiHistory,
        getSessionMeta: getSafeLumiSessionMeta,
        sanitizeFragment: sanitizeLumiFragment,
        clearSession: clearLumiSession,
        purgeForLock: purgeLumiForLock,
        getEpoch: () => lumiSessionEpoch,
        isLocked: () => Boolean(window.LumenSecurity?.isVaultLocked?.())
    });

    try {
        Object.defineProperty(globalThis, 'LumiEngine', {
            value: lumiEngineApi,
            writable: false,
            configurable: false,
            enumerable: true
        });
    } catch {
        globalThis.LumiEngine = lumiEngineApi;
    }
})();

// ============================================================
// BANNER UNICO DE LANZAMIENTO: BIENVENIDA A LUMI (USUARIOS ACTUALES)
// ============================================================
(function initLumiReleaseBanner() {
    const STORAGE_KEY = 'lumen_release_lumi_v1';
    let bannerPrevFocusEl = null;
    let onBannerKeyDown = null;

    const markAsSeen = () => {
        try { localStorage.setItem(STORAGE_KEY, '1'); } catch (e) {}
    };

    const closeBanner = () => {
        markAsSeen();
        if (onBannerKeyDown) {
            document.removeEventListener('keydown', onBannerKeyDown);
            onBannerKeyDown = null;
        }
        const el = document.getElementById('lumi-release-banner-overlay');
        if (el) el.remove();
        if (bannerPrevFocusEl && document.contains(bannerPrevFocusEl)) {
            const target = bannerPrevFocusEl;
            bannerPrevFocusEl = null;
            try { target.focus({ preventScroll: true }); } catch (_) {}
        } else {
            bannerPrevFocusEl = null;
        }
    };

    const showBanner = () => {
        if (document.getElementById('lumi-release-banner-overlay')) return;
        bannerPrevFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

        const overlay = document.createElement('div');
        overlay.id = 'lumi-release-banner-overlay';
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-labelledby', 'lumi-release-banner-title');
        overlay.style.cssText = `
        position: fixed; inset: 0; z-index: 2890;
        background: var(--modal-backdrop);
        display: flex; align-items: center; justify-content: center;
        padding: 18px;
    `;

    overlay.innerHTML = `
        <div style="width:100%; max-width:370px; background:var(--modal-bg); border:1px solid var(--border-color); border-radius:26px; padding:22px 20px 20px; text-align:center; position:relative;">

            <!-- Píldora superior -->
            <div style="display:flex; justify-content:center; align-items:center; gap:6px; margin-bottom:14px;">
                <span class="widget-badge" style="font-size:0.625rem; text-transform:uppercase; letter-spacing:0.5px;">
                    Nuevo en Lumen
                </span>
                <span class="widget-badge good" style="font-size:0.625rem;">
                    100% Sin conexión
                </span>
            </div>

            <!-- Tarjeta visual de Lumi -->
            <div style="background:var(--surface-subtle); border:1px solid var(--border-color); border-radius:16px; padding:12px 14px; margin-bottom:16px; display:flex; align-items:center; justify-content:space-between; text-align:left;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <span style="width:36px; height:36px; border-radius:11px; background:var(--accent); color:var(--accent-ink); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                        <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M10 3.5L11.65 8.35L16.5 10L11.65 11.65L10 16.5L8.35 11.65L3.5 10L8.35 8.35L10 3.5Z" fill="currentColor" fill-opacity="0.2"/>
                            <path d="M18.5 14.5L19.15 16.35L21 17L19.15 17.65L18.5 19.5L17.85 17.65L16 17L17.85 16.35L18.5 14.5Z" fill="currentColor"/>
                            <circle cx="17.5" cy="5.5" r="1.1" fill="currentColor" stroke="none"/>
                        </svg>
                    </span>
                    <div>
                        <div style="display:flex; align-items:center; gap:6px;">
                            <strong style="font-size:0.875rem; font-weight:800; color:var(--text-main);">Lumi</strong>
                            <span style="font-size:0.5625rem; font-weight:800; letter-spacing:0.4px; color:var(--accent); background:var(--accent-soft); border:none; border-left:2.5px solid var(--accent); padding:0.125rem 0.4375rem 0.125rem 0.375rem; border-radius:0.1875rem 0.375rem 0.375rem 0.1875rem;">BETA</span>
                        </div>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted); font-weight:600;">Tu copiloto financiero local</small>
                    </div>
                </div>
            </div>

            <!-- Título y descripción -->
            <h2 id="lumi-release-banner-title" style="font-size:1.25rem; font-weight:800; color:var(--text-main); margin:0 0 8px; line-height:1.22; letter-spacing:-0.3px;">
                ¡Conoce a Lumi, tu copiloto!
            </h2>
            <p style="font-size:0.7812rem; color:var(--text-muted); line-height:1.48; margin:0 0 14px;">
                Analiza tus números al instante, <b>100% sin conexión</b> y sin que tu información salga de tu dispositivo.
            </p>

            <!-- Beneficios rápidos -->
            <div style="display:flex; flex-direction:column; gap:8px; text-align:left; margin-bottom:18px;">
                <div style="display:flex; align-items:flex-start; gap:9px; font-size:0.75rem; color:var(--text-main); line-height:1.38;">
                    <span style="width:22px; height:22px; border-radius:7px; background:var(--sem-income-soft); color:var(--sem-income); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:1px;">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                    </span>
                    <span><b>Decisiones sin enredos:</b> Pregúntale si te alcanza para un gusto o cómo vas a cerrar el mes.</span>
                </div>
                <div style="display:flex; align-items:flex-start; gap:9px; font-size:0.75rem; color:var(--text-main); line-height:1.38;">
                    <span style="width:22px; height:22px; border-radius:7px; background:var(--accent-soft); color:var(--accent); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:1px;">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
                    </span>
                    <span><b>Tarjetas y deudas:</b> Descubre qué tarjeta te conviene hoy o simula abonos a capital.</span>
                </div>
            </div>

            <!-- Botones de acción -->
            <button type="button" id="btn-try-lumi-release" class="btn btn-primary" style="width:100%; padding:13px; font-size:0.8438rem; font-weight:800; margin-bottom:8px;">
                Probar Lumi ahora
            </button>
            <button type="button" id="btn-dismiss-lumi-release" style="width:100%; background:transparent; border:none; color:var(--text-muted); font-size:0.7812rem; font-weight:700; padding:6px; cursor:pointer;">
                Entendido, lo veo luego
            </button>
        </div>
    `;

        document.body.appendChild(overlay);

        onBannerKeyDown = (ev) => {
            if (ev.key === 'Escape') {
                ev.preventDefault();
                closeBanner();
            }
        };
        document.addEventListener('keydown', onBannerKeyDown);

        document.getElementById('btn-try-lumi-release')?.addEventListener('click', () => {
            closeBanner();
            if (typeof window.openLumenAssistant === 'function') {
                window.openLumenAssistant();
            }
        });

        document.getElementById('btn-dismiss-lumi-release')?.addEventListener('click', closeBanner);
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) closeBanner();
        });
    };

    const bootReleaseBanner = () => {
        if (localStorage.getItem(STORAGE_KEY) === '1') return;

        const hasUser = Boolean(localStorage.getItem('myFinancesAuth'));
        if (!hasUser) {
            markAsSeen();
            return;
        }

        const tryPresentBanner = () => {
            if (localStorage.getItem(STORAGE_KEY) === '1') return;
            if (document.body.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return;
            if (typeof isAnyModalOpen === 'function' && isAnyModalOpen()) return;
            showBanner();
        };

        if (document.body.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) {
            const unlockObs = new MutationObserver(() => {
                if (!document.body.classList.contains('app-locked') && !window.LumenSecurity?.isVaultLocked?.()) {
                    unlockObs.disconnect();
                    setTimeout(tryPresentBanner, 850);
                }
            });
            unlockObs.observe(document.body, { attributes: true, attributeFilter: ['class'] });
            return;
        }

        setTimeout(tryPresentBanner, 750);
    };

    if (document.readyState === 'loading') {
        window.addEventListener('DOMContentLoaded', bootReleaseBanner, { once: true });
    } else {
        bootReleaseBanner();
    }
})();