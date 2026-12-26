// ============================================================
// js/lumi-analytics.js - ESTADISTICA DESCRIPTIVA, CAUSA RAIZ, ALERTAS Y MICRO-SVG
// Arquitectura Local-First | Plantillas SVG seguras (Minimalismo Editorial Mate)
// ============================================================
(function () {
    'use strict';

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
        const rawFormatted = typeof formatMoney === 'function'
            ? formatMoney(r2(v))
            : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`;
        return `<span class="privacy-sensitive">${esc(rawFormatted)}</span>`;
    };
    const fmtPlain = (v) => (typeof formatMoney === 'function'
        ? formatMoney(r2(v))
        : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`);
    const fmtPct = (v) => esc(String(r2(v)).replace('.', ',')) + '%';
    const plural = (n, s, p) => `${n} ${Math.abs(Number(n) || 0) === 1 ? s : p}`;

    const MONTH_SHORT_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    const shiftMonthId = (monthIdStr, deltaMonths) => {
        const parts = String(monthIdStr || '').split('-').map(Number);
        if (parts.length !== 2 || !parts[0] || !parts[1]) return '';
        const dt = new Date(parts[0], (parts[1] - 1) + deltaMonths, 1);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    };

    const formatMonthShort = (monthIdStr) => {
        const parts = String(monthIdStr || '').split('-').map(Number);
        if (parts.length !== 2 || !parts[0] || !parts[1]) return String(monthIdStr || '');
        return `${MONTH_SHORT_ES[parts[1] - 1] || parts[1]} ${String(parts[0]).slice(-2)}`;
    };

    const getDaysInMonth = (monthIdStr) => {
        const parts = String(monthIdStr || '').split('-').map(Number);
        if (parts.length !== 2 || !parts[0] || !parts[1]) return 30;
        return new Date(parts[0], parts[1], 0).getDate();
    };

    // =========================================================================
    // 1. ESTADISTICA DESCRIPTIVA PURA (MEDIA, MEDIANA, MODA, Q1/Q3, IQR, P90)
    // =========================================================================
    const percentileLinear = (sortedAsc, p) => {
        const n = sortedAsc.length;
        if (n === 0) return 0;
        if (n === 1) return sortedAsc[0];
        const pos = Math.max(0, Math.min(1, p)) * (n - 1);
        const lo = Math.floor(pos);
        const hi = Math.ceil(pos);
        if (lo === hi) return r2(sortedAsc[lo]);
        return r2(sortedAsc[lo] + (sortedAsc[hi] - sortedAsc[lo]) * (pos - lo));
    };

    const computeDescriptiveStats = (rawValues) => {
        const vals = (Array.isArray(rawValues) ? rawValues : [])
            .map((v) => Number(v))
            .filter((v) => Number.isFinite(v) && v >= 0)
            .sort((a, b) => a - b);

        const n = vals.length;
        if (n === 0) {
            return {
                n: 0, sum: 0, mean: 0, median: 0, mode: null, stdDev: 0,
                q1: 0, q3: 0, iqr: 0, p90: 0, min: 0, max: 0,
                iqrEnabled: false, upperFence: Infinity
            };
        }

        const sum = r2(vals.reduce((s, x) => s + x, 0));
        const mean = r2(sum / n);
        const median = percentileLinear(vals, 0.5);
        const q1 = percentileLinear(vals, 0.25);
        const q3 = percentileLinear(vals, 0.75);
        const iqr = r2(Math.max(0, q3 - q1));
        const p90 = percentileLinear(vals, 0.9);

        const freq = new Map();
        let bestMode = null;
        let bestCount = 1;
        for (let i = 0; i < n; i++) {
            const k = Math.round(vals[i]);
            const c = (freq.get(k) || 0) + 1;
            freq.set(k, c);
            if (c > bestCount) {
                bestCount = c;
                bestMode = k;
            }
        }

        let variance = 0;
        if (n >= 2) {
            let sq = 0;
            for (let i = 0; i < n; i++) {
                const d = vals[i] - mean;
                sq += d * d;
            }
            variance = sq / n;
        }
        const stdDev = r2(Math.sqrt(variance));

        const iqrEnabled = n >= 5;
        let upperFence = Infinity;
        if (iqrEnabled) {
            if (iqr > 0) {
                upperFence = r2(q3 + 1.5 * iqr);
            } else if (median > 0) {
                upperFence = r2(Math.max(median * 2.5, median + 50000));
            }
        }

        return {
            n, sum, mean, median, mode: bestMode, stdDev,
            q1, q3, iqr, p90, min: vals[0], max: vals[n - 1],
            iqrEnabled, upperFence
        };
    };

    // =========================================================================
    // 2. PLANTILLAS CONTROLADAS DE MICROVISUALIZACIONES SVG (MATE + SEGURAS)
    // =========================================================================
    const TONE_TOKEN = {
        accent: 'var(--accent)',
        positive: 'var(--positive)',
        negative: 'var(--negative)',
        warning: 'var(--warning)',
        muted: 'var(--text-muted)'
    };

    const resolveTone = (tone) => TONE_TOKEN[tone] || TONE_TOKEN.accent;

    const renderCompareBarsSvg = ({ caption = '', items = [] } = {}) => {
        const cleanItems = (Array.isArray(items) ? items : [])
            .filter((it) => it && typeof it.label === 'string' && Number.isFinite(Number(it.value)))
            .slice(0, 4);
        if (cleanItems.length === 0) return '';

        const maxVal = Math.max(1, ...cleanItems.map((it) => Math.max(0, Number(it.value) || 0)));
        const rowsHtml = cleanItems.map((it) => {
            const val = Math.max(0, Number(it.value) || 0);
            const pctW = val > 0 ? Math.max(4, Math.min(100, Math.round((val / maxVal) * 100))) : 0;
            const fill = resolveTone(it.tone);
            const valLabel = it.formattedValue ? esc(it.formattedValue) : fmtPlain(val);
            const svgBar = `<svg class="lumi-viz-svg" width="100%" height="10" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="${esc(it.label)}"><rect x="0" y="1" width="100" height="8" rx="4" fill="var(--border-color)" fill-opacity="0.45"/><rect x="0" y="1" width="${pctW}" height="8" rx="4" fill="${fill}"/></svg>`;
            return `<div class="lumi-viz-row"><div class="lumi-viz-row-head"><span>${esc(it.label)}</span><strong class="privacy-sensitive">${valLabel}</strong></div>${svgBar}</div>`;
        }).join('');

        const headHtml = caption ? `<div class="lumi-viz-head">${esc(caption)}</div>` : '';
        return `<div class="lumi-viz-card">${headHtml}${rowsHtml}</div>`;
    };

    const renderThreeMonthTrendSvg = ({ caption = '', months = [] } = {}) => {
        const cleanM = (Array.isArray(months) ? months : []).slice(0, 3);
        if (cleanM.length === 0) return '';

        const maxVal = Math.max(1, ...cleanM.map((m) => Math.max(0, Number(m.value) || 0)));
        const chartW = 240;
        const chartH = 56;
        const barW = 46;
        const gap = 30;
        const startX = 21;

        const rects = [];
        rects.push('<line x1="6" y1="52" x2="234" y2="52" stroke="var(--border-color)" stroke-width="1"/>');
        cleanM.forEach((m, idx) => {
            const v = Math.max(0, Number(m.value) || 0);
            const h = v > 0 ? Math.max(4, Math.round((v / maxVal) * 44)) : 2;
            const x = startX + idx * (barW + gap);
            const y = 51 - h;
            const fill = resolveTone(m.tone || (idx === cleanM.length - 1 ? 'accent' : 'muted'));
            const op = idx === cleanM.length - 1 ? '1' : '0.55';
            rects.push(`<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="4" fill="${fill}" fill-opacity="${op}"/>`);
        });

        const svgChart = `<svg class="lumi-viz-svg" width="100%" height="58" viewBox="0 0 ${chartW} ${chartH}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(caption || 'Tendencia 3 meses')}">${rects.join('')}</svg>`;
        const legendHtml = cleanM.map((m) => `<div class="lumi-viz-col"><small>${esc(m.label)}</small><strong class="privacy-sensitive">${esc(fmtPlain(m.value))}</strong></div>`).join('');
        const headHtml = caption ? `<div class="lumi-viz-head">${esc(caption)}</div>` : '';

        return `<div class="lumi-viz-card">${headHtml}${svgChart}<div class="lumi-viz-cols">${legendHtml}</div></div>`;
    };

    // =========================================================================
    // 3. DIAGNOSTICO DE CAUSA RAIZ (RCA) CON ESTADISTICA DESCRIPTIVA
    // =========================================================================
    const filterBucketExpenseRows = (bucket, targetCatClean, exclusions) => {
        if (!bucket || !Array.isArray(bucket.expenseRows)) return [];
        const targetCatNorm = targetCatClean ? norm(targetCatClean) : '';
        const exclCatSet = new Set((exclusions?.categories || []).map((c) => norm(c.cleanName || c.name)));
        const exclAccSet = new Set((exclusions?.accounts || []).map((a) => String(a.id)));
        const exclTagSet = new Set((exclusions?.tags || []).map((t) => String(t).toLowerCase()));

        return bucket.expenseRows.filter((row) => {
            if (targetCatNorm && row.normCat !== targetCatNorm) return false;
            if (exclCatSet.size > 0 && exclCatSet.has(row.normCat)) return false;
            if (exclAccSet.size > 0 && exclAccSet.has(row.accountId)) return false;
            if (exclTagSet.size > 0 && row.tags.some((tg) => exclTagSet.has(tg))) return false;
            return true;
        });
    };

    const isFixedCategoryInData = (data, catCleanName) => {
        if (!catCleanName) return false;
        const targetNorm = norm(catCleanName);
        const cats = Array.isArray(data?.categories?.expense) ? data.categories.expense : [];
        const hit = cats.find((c) => c && norm(cleanLbl(c.name)) === targetNorm);
        return Boolean(hit && hit.isFixed);
    };

    const RCA_QUERY_RE = /\b(?:por\s+que\s+(?:aumento|aumentaron|subio|subieron|bajo|bajaron|crecio|cambio|cambiaron|vario|variaron|se\s+disparo|gaste\s+mas|gaste\s+menos|esta\s+tan\s+alto|subi|gasto\s+tanto)|causa\s+raiz|que\s+explica\s+(?:el\s+aumento|la\s+subida|la\s+variacion|el\s+cambio|el\s+gasto|mis\s+gastos)|explicame\s+por\s+que|que\s+paso\s+con\s+(?:mi\s+gasto|mis\s+gastos|el\s+gasto)|gastos?\s+atipicos?|valores?\s+atipicos?|compras?\s+extraordinarias?)\b/;

    const resolveExpenseRootCause = (ctx, sessionCtx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!RCA_QUERY_RE.test(q)) return null;
        if (!globalThis.LumiMemoryCore?.getMonthlyLedgerIndex) return null;

        const targetMonthId = ctx.targetMonthId || ctx.monthId;
        const prevMonthId = shiftMonthId(targetMonthId, -1);
        const ledger = globalThis.LumiMemoryCore.getMonthlyLedgerIndex(ctx.data, ctx.dataFingerprint);
        const curBucket = ledger.byMonth.get(targetMonthId) || null;
        const prevBucket = ledger.byMonth.get(prevMonthId) || null;

        const activeExcl = ctx.entities?.exclusions || null;
        const exclLabels = Array.isArray(activeExcl?.labels) ? activeExcl.labels : [];
        let catClean = ctx.entities?.categoria?.type === 'expense' ? ctx.entities.categoria.cleanName : '';
        if (!catClean && sessionCtx?.anchors?.focusedCategory && !/\b(mis\s+gastos|gasto\s+total|este\s+mes\s+en\s+general)\b/.test(q)) {
            if (/\b(esa\s+categoria|ese\s+rubro|ahi|en\s+eso)\b/.test(q)) {
                catClean = sessionCtx.anchors.focusedCategory;
            }
        }

        const curRows = filterBucketExpenseRows(curBucket, catClean, activeExcl);
        const prevRows = filterBucketExpenseRows(prevBucket, catClean, activeExcl);

        if (curRows.length === 0 && prevRows.length === 0) {
            return {
                title: catClean ? `Sin registros suficientes en ${esc(catClean)}` : 'Sin gastos suficientes para causa raíz',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> No encontré gastos cerrados en ${esc(formatMonthShort(targetMonthId))} ni en ${esc(formatMonthShort(prevMonthId))}${catClean ? ` para <b>${esc(catClean)}</b>` : ''}. Registra movimientos en ambos periodos para analizar causas de variación.`,
                intentId: 'H-RCA-EXPENSE',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const curAmounts = curRows.map((r) => r.amount);
        const prevAmounts = prevRows.map((r) => r.amount);
        const statsCur = computeDescriptiveStats(curAmounts);
        const statsPrev = computeDescriptiveStats(prevAmounts);

        const diffPesos = r2(statsCur.sum - statsPrev.sum);
        const diffPct = statsPrev.sum > 0 ? r2((diffPesos / statsPrev.sum) * 100) : null;
        const freqDelta = statsCur.n - statsPrev.n;
        const freqDeltaPct = statsPrev.n > 0 ? r2((freqDelta / statsPrev.n) * 100) : null;
        const avgDeltaPct = statsPrev.mean > 0 ? r2(((statsCur.mean - statsPrev.mean) / statsPrev.mean) * 100) : null;

        const isFixed = catClean ? isFixedCategoryInData(ctx.data, catClean) : false;
        const outliers = (!isFixed && statsCur.iqrEnabled && Number.isFinite(statsCur.upperFence))
            ? curRows.filter((r) => r.amount > statsCur.upperFence).sort((a, b) => b.amount - a.amount)
            : [];
        const outlierSum = r2(outliers.reduce((s, r) => s + r.amount, 0));
        const curSumWithoutOutliers = Math.max(0, r2(statsCur.sum - outlierSum));
        const diffNoOutlierPct = statsPrev.sum > 0 ? r2(((curSumWithoutOutliers - statsPrev.sum) / statsPrev.sum) * 100) : null;

        let topDriverLine = '';
        if (!catClean) {
            const byCatCur = new Map();
            const byCatPrev = new Map();
            curRows.forEach((r) => byCatCur.set(r.cleanCat, r2((byCatCur.get(r.cleanCat) || 0) + r.amount)));
            prevRows.forEach((r) => byCatPrev.set(r.cleanCat, r2((byCatPrev.get(r.cleanCat) || 0) + r.amount)));
            const allCats = new Set([...byCatCur.keys(), ...byCatPrev.keys()]);
            const deltas = Array.from(allCats).map((c) => ({
                name: c,
                cur: byCatCur.get(c) || 0,
                prev: byCatPrev.get(c) || 0,
                delta: r2((byCatCur.get(c) || 0) - (byCatPrev.get(c) || 0))
            })).sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
            if (deltas.length > 0 && Math.abs(deltas[0].delta) > 0) {
                const topD = deltas[0];
                const dirTxt = topD.delta > 0 ? `+${fmt(topD.delta)}` : `-${fmt(Math.abs(topD.delta))}`;
                topDriverLine = `<br>• <b>Mayor rubro asociado:</b> <b>${esc(topD.name)}</b> (${dirTxt}, pasando de ${fmt(topD.prev)} a ${fmt(topD.cur)}).`;
            }
        }

        const isCurrentMonth = targetMonthId === ctx.monthId;
        const daysElapsed = isCurrentMonth ? ctx.now.getDate() : getDaysInMonth(targetMonthId);
        const prevDays = getDaysInMonth(prevMonthId);
        const partialMonthNote = (isCurrentMonth && daysElapsed < prevDays - 3)
            ? `Corte parcial: se comparan ${daysElapsed} días de ${formatMonthShort(targetMonthId)} frente a ${prevDays} días completos de ${formatMonthShort(prevMonthId)}.`
            : '';

        const subjectLbl = catClean || (exclLabels.length > 0 ? `Tus gastos (sin ${exclLabels.join(', ')})` : 'Tus gastos totales');
        const dirWord = diffPesos > 0 ? 'aumentó' : (diffPesos < 0 ? 'disminuyó' : 'se mantuvo estable');
        const tone = diffPesos > 0 ? 'var(--negative)' : (diffPesos < 0 ? 'var(--positive)' : 'var(--accent)');
        const pctTag = diffPct !== null ? ` (${diffPesos >= 0 ? '+' : ''}${fmtPct(diffPct)})` : '';

        const factors = [];
        if (statsPrev.n > 0) {
            if (Math.abs(freqDelta) > 0) {
                factors.push(`<b>Frecuencia de compras:</b> registraste <b>${statsCur.n}</b> movimientos frente a <b>${statsPrev.n}</b> en ${esc(formatMonthShort(prevMonthId))} (${freqDelta > 0 ? '+' : ''}${freqDelta}${freqDeltaPct !== null ? `, ${freqDeltaPct > 0 ? '+' : ''}${fmtPct(freqDeltaPct)}` : ''}).`);
            } else {
                factors.push(`<b>Frecuencia estable:</b> ${statsCur.n} compras en ambos meses.`);
            }
            if (avgDeltaPct !== null && Math.abs(avgDeltaPct) >= 4) {
                factors.push(`<b>Ticket promedio:</b> pasó de ${fmt(statsPrev.mean)} a ${fmt(statsCur.mean)} (${avgDeltaPct > 0 ? '+' : ''}${fmtPct(avgDeltaPct)}).`);
            }
        } else {
            factors.push(`En ${esc(formatMonthShort(prevMonthId))} no hubo registros cerrados para contrastar frecuencia ni ticket promedio.`);
        }

        let outlierBlock = '';
        if (outliers.length > 0) {
            const topOut = outliers[0];
            const outLabel = cleanLbl(topOut.merchant || topOut.description || topOut.cleanCat);
            const noOutTxt = diffNoOutlierPct !== null
                ? `Al excluir ${outliers.length === 1 ? 'esa compra' : `esas ${outliers.length} compras`}, el gasto queda en <b>${fmt(curSumWithoutOutliers)}</b> (${diffNoOutlierPct > 0 ? '+' : ''}${fmtPct(diffNoOutlierPct)} frente a ${esc(formatMonthShort(prevMonthId))}).`
                : `Sin esa compra extraordinaria, el gasto del periodo queda en <b>${fmt(curSumWithoutOutliers)}</b>.`;
            outlierBlock = `<br>• <b>Movimiento atípico detectado (Q3 + 1,5×IQR = ${fmt(statsCur.upperFence)}):</b> ${esc(outLabel)} por <strong style="color:var(--warning);">${fmt(topOut.amount)}</strong>${topOut.dateIso ? ` (${esc(topOut.dateIso)})` : ''}. ${noOutTxt}`;
        } else if (!isFixed && !statsCur.iqrEnabled && statsCur.n > 0) {
            outlierBlock = `<br>• <b>Atípicos:</b> con solo ${plural(statsCur.n, 'compra', 'compras')} (n &lt; 5) no se aplica regla IQR para evitar falsas alarmas.`;
        }

        const vizItems = [
            { label: formatMonthShort(prevMonthId), value: statsPrev.sum, tone: 'muted' },
            { label: formatMonthShort(targetMonthId), value: statsCur.sum, tone: diffPesos > 0 ? 'negative' : 'positive' }
        ];
        if (outliers.length > 0) {
            vizItems.push({ label: `${formatMonthShort(targetMonthId)} sin atípico`, value: curSumWithoutOutliers, tone: 'accent' });
        }
        const vizHtml = renderCompareBarsSvg({ caption: `Comparativo ${subjectLbl}`, items: vizItems });

        const factorsHtml = factors.map((f) => `• ${f}`).join('<br>');
        const methodNote = [
            'Nota epistémica: los factores anteriores son asociaciones estadísticas en tus registros, no causalidad demostrada fuera de Lumen.',
            partialMonthNote
        ].filter(Boolean).join(' ');

        return {
            title: `Causa raíz: ${esc(subjectLbl)}`,
            answer: `<span style="color:${tone};">${SVG.chart}</span> <b>Hecho comprobado:</b> <b>${esc(subjectLbl)}</b> ${dirWord} <strong style="color:${tone};">${fmt(Math.abs(diffPesos))}</strong>${pctTag} frente a ${esc(formatMonthShort(prevMonthId))} (de ${fmt(statsPrev.sum)} a ${fmt(statsCur.sum)}; mediana actual ${fmt(statsCur.median)}).${topDriverLine}<br><br>` +
                `<b>Factores estadísticos asociados:</b><br>${factorsHtml}${outlierBlock}${vizHtml}` +
                `<small style="color:var(--text-muted); display:block; margin-top:6px;">${esc(methodNote)}</small>`,
            intentId: 'H-RCA-EXPENSE',
            copilotMeta: { family: 'gastos', inheritableEntities: ['categoria', 'mesOAnio'] },
            quickOptions: ['¿De dónde salió ese número?', 'Muéstrame la tendencia de los últimos 3 meses'],
            provenance: {
                epistemicClass: 'Estimación estadística sobre datos reales',
                sourceFunctions: ['LumiAnalyticsCore.resolveExpenseRootCause', 'LumiAnalyticsCore.computeDescriptiveStats', 'LumiMemoryCore.getMonthlyLedgerIndex'],
                period: `${prevMonthId} vs. ${targetMonthId}`,
                filters: catClean ? [`Categoría: ${catClean}`] : ['Gasto global'],
                exclusions: exclLabels,
                assumptions: [
                    `Estadística actual: n=${statsCur.n}, media=${fmtPlain(statsCur.mean)}, mediana=${fmtPlain(statsCur.median)}, Q1=${fmtPlain(statsCur.q1)}, Q3=${fmtPlain(statsCur.q3)}, IQR=${fmtPlain(statsCur.iqr)}.`,
                    isFixed ? 'Categoría marcada como fija: detección de atípicos desactivada.' : (statsCur.iqrEnabled ? 'Detección de atípicos por Q3 + 1,5×IQR con n >= 5.' : 'Muestra n < 5: regla IQR desactivada.')
                ],
                limitations: [partialMonthNote || 'Solo incluye movimientos cerrados y excluye ajustes contables o viajes aislados.']
            }
        };
    };

    // =========================================================================
    // 4. TENDENCIA DE 3 MESES CON MICRO-SVG NATIVO
    // =========================================================================
    const TREND_3M_RE = /\b(?:(?:tendencia|evolucion|grafica|grafico|comparativo)\s+(?:de\s+)?(?:mis\s+)?gastos?(?:\s+en\s+[a-z0-9\s]+)?|(?:ultimos?\s+(?:3|tres)\s+meses|3\s+meses)\b.*\b(?:gastos?|tendencia|evolucion|grafica|grafico)|(?:tendencia|evolucion|grafica|grafico)\b.*\b(?:3|tres)\s+meses)\b/;

    const resolveThreeMonthTrend = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!TREND_3M_RE.test(q)) return null;
        if (/\b(patrimonio|activos?|ingresos?|salario|ahorro|cdt|deudas?)\b/.test(q) && !/\bgastos?\b/.test(q)) return null;
        if (!globalThis.LumiMemoryCore?.getMonthlyLedgerIndex) return null;

        const m0 = ctx.targetMonthId || ctx.monthId;
        const m1 = shiftMonthId(m0, -1);
        const m2 = shiftMonthId(m0, -2);
        const monthIds = [m2, m1, m0];

        const activeExcl = ctx.entities?.exclusions || null;
        const exclLabels = Array.isArray(activeExcl?.labels) ? activeExcl.labels : [];
        const catClean = ctx.entities?.categoria?.type === 'expense' ? ctx.entities.categoria.cleanName : '';
        const ledger = globalThis.LumiMemoryCore.getMonthlyLedgerIndex(ctx.data, ctx.dataFingerprint);

        const series = monthIds.map((mId, idx) => {
            let val = 0;
            if (catClean) {
                const rows = filterBucketExpenseRows(ledger.byMonth.get(mId), catClean, activeExcl);
                val = r2(rows.reduce((s, r) => s + r.amount, 0));
            } else {
                val = r2(globalThis.LumiMemoryCore.getMonthlyExpenseBreakdown(ctx.data, mId, ctx.dataFingerprint, activeExcl).totalNet || 0);
            }
            return { monthId: mId, label: formatMonthShort(mId), value: val, tone: idx === 2 ? 'accent' : 'muted' };
        });

        const stats3 = computeDescriptiveStats(series.map((s) => s.value));
        if (stats3.sum <= 0) {
            return {
                title: 'Sin historial de 3 meses',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> No hay gastos cerrados registrados en los últimos 3 meses${catClean ? ` para <b>${esc(catClean)}</b>` : ''}.`,
                intentId: 'H-TREND-3M',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const deltaLast = r2(series[2].value - series[1].value);
        const deltaPct = series[1].value > 0 ? r2((deltaLast / series[1].value) * 100) : null;
        if (deltaLast > 0) series[2].tone = 'negative';
        else if (deltaLast < 0) series[2].tone = 'positive';

        const subjectLbl = catClean || (exclLabels.length > 0 ? `Gastos sin ${exclLabels.join(', ')}` : 'Gastos totales');
        const vizHtml = renderThreeMonthTrendSvg({ caption: `Evolución 3 meses — ${subjectLbl}`, months: series });
        const deltaLine = deltaPct !== null
            ? `${deltaLast >= 0 ? '+' : ''}${fmt(deltaLast)} (${deltaPct >= 0 ? '+' : ''}${fmtPct(deltaPct)}) frente a ${esc(series[1].label)}`
            : `sin base previa en ${esc(series[1].label)}`;

        return {
            title: `Tendencia 3 meses: ${esc(subjectLbl)}`,
            answer: `<span style="color:var(--accent);">${SVG.chart}</span> Resumen trimestral de <b>${esc(subjectLbl)}</b>:<br><br>` +
                `• <b>Promedio mensual (3m):</b> ${fmt(stats3.mean)} • <b>Mediana:</b> ${fmt(stats3.median)}<br>` +
                `• <b>Último cambio (${esc(series[2].label)}):</b> ${deltaLine}${vizHtml}`,
            intentId: 'H-TREND-3M',
            copilotMeta: { family: 'gastos', inheritableEntities: ['categoria'] },
            quickOptions: [catClean ? `¿Por qué cambió ${catClean} este mes?` : '¿Por qué aumentaron mis gastos este mes?'],
            provenance: {
                epistemicClass: 'Datos reales registrados',
                sourceFunctions: ['LumiAnalyticsCore.resolveThreeMonthTrend', 'LumiMemoryCore.getMonthlyExpenseBreakdown'],
                period: `${m2} a ${m0}`,
                filters: catClean ? [`Categoría: ${catClean}`] : ['Gasto global'],
                exclusions: exclLabels,
                assumptions: ['Valores netos de gastos cerrados en cada mes calendario.'],
                limitations: []
            }
        };
    };

    // =========================================================================
    // 5. MOTOR DE ALERTAS INTELIGENTES EXPLICABLES (CONTROL ANTI-FATIGA)
    // =========================================================================
    const SMART_ALERTS_RE = /\b(?:(?:que|mis|ver|revisa(?:r)?|dame)\s+alertas?(?:\s+(?:inteligentes?|financieras?|activas?|criticas?))?|alertas?\s+(?:inteligentes?|financieras?)|que\s+(?:requiere|necesita)\s+mi\s+atencion|senales\s+de\s+alerta|algo\s+(?:que\s+me\s+preocupe|raro\s+en\s+mis\s+finanzas))\b/;

    const resolveSmartAlerts = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!SMART_ALERTS_RE.test(q)) return null;

        const alerts = [];
        const dataSources = [];

        const cards = (ctx.data?.customAccounts || []).filter((a) => a && a.category === 'credit_card' && Number(a.creditLimit) > 0);
        cards.forEach((card) => {
            const bal = Math.max(0, r2(ctx.balances?.[card.id] || 0));
            const lim = r2(card.creditLimit);
            const utilPct = lim > 0 ? r2((bal / lim) * 100) : 0;
            if (utilPct >= 70) {
                dataSources.push('computeBalancesUpTo');
                alerts.push({
                    severity: utilPct >= 85 ? 3 : 2,
                    what: `Utilización elevada en ${cleanLbl(card.name)} (${fmtPct(utilPct)})`,
                    when: `Corte actual (${ctx.monthId})`,
                    dataTxt: `Saldo ${fmt(bal)} sobre cupo de ${fmt(lim)}`,
                    why: 'Superar el 70% de utilización presiona tu perfil crediticio estimado y reduce tu margen de maniobra.',
                    confidence: 'Alta',
                    suggestion: `Abonar ${fmt(Math.max(0, r2(bal - lim * 0.30)))} bajaría la utilización al 30%.`,
                    action: { cmd: 'openCardsOverviewFlow', args: [], label: 'Ver tarjetas', icon: 'card', variant: 'primary' }
                });
            }
        });

        if (globalThis.LumiMemoryCore?.getMonthlyExpenseBreakdown) {
            const expBk = globalThis.LumiMemoryCore.getMonthlyExpenseBreakdown(ctx.data, ctx.monthId, ctx.dataFingerprint);
            const expCats = Array.isArray(ctx.data?.categories?.expense) ? ctx.data.categories.expense : [];
            const spentMap = new Map((expBk.items || []).map((it) => [norm(it.cleanName), it.spent]));

            expCats.forEach((cat) => {
                if (!cat || cat.isArchived) return;
                const [mYrStr, mMoStr] = String(ctx.monthId || '').split('-');
                const mYr = parseInt(mYrStr, 10) || ctx.now.getFullYear();
                const mIdx = Math.max(0, Math.min(11, (parseInt(mMoStr, 10) || (ctx.now.getMonth() + 1)) - 1));
                const lim = typeof getCategoryLimitForMonth === 'function'
                    ? r2(getCategoryLimitForMonth(cat, mIdx, mYr) || 0)
                    : r2(cat.monthlyLimit || 0);
                if (!(lim > 0)) return;
                const cName = cleanLbl(cat.name);
                const spent = r2(spentMap.get(norm(cName)) || 0);
                const pct = r2((spent / lim) * 100);
                if (pct >= 85) {
                    dataSources.push('getCategoryLimitForMonth');
                    const over = r2(spent - lim);
                    alerts.push({
                        severity: pct >= 100 ? 3 : 2,
                        what: pct >= 100 ? `Presupuesto excedido en ${cName} (${fmtPct(pct)})` : `Presupuesto próximo al tope en ${cName} (${fmtPct(pct)})`,
                        when: `Mes en curso (${ctx.monthId})`,
                        dataTxt: `Gastado ${fmt(spent)} de ${fmt(lim)}${over > 0 ? ` (exceso ${fmt(over)})` : ''}`,
                        why: pct >= 100 ? 'El excedente está consumiendo margen de otras categorías o tu ahorro del mes.' : `Solo te quedan ${fmt(Math.max(0, r2(lim - spent)))} disponibles para cerrar el mes.`,
                        confidence: 'Alta',
                        suggestion: 'Revisa compras recientes de esta categoría o rebalancea desde un rubro con holgura.',
                        action: { cmd: 'openBudgetFlow', args: [], label: 'Revisar presupuesto', icon: 'target', variant: 'primary' }
                    });
                }
            });
        }

        if (typeof computeUpcoming7DaysCommitments === 'function') {
            const up = computeUpcoming7DaysCommitments(ctx.now, ctx.snap);
            const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
            const totalDue7d = r2(up?.total || 0);
            const liqNow = r2(safe?.liquidNow || 0);
            if (totalDue7d > 0 && (liqNow <= 0 || totalDue7d >= liqNow * 0.35 || up?.items?.length >= 2)) {
                dataSources.push('computeUpcoming7DaysCommitments');
                alerts.push({
                    severity: totalDue7d > liqNow ? 3 : 1,
                    what: `Compromisos próximos en 7 días por ${fmt(totalDue7d)}`,
                    when: 'Próximos 7 días',
                    dataTxt: `${plural(up?.items?.length || 1, 'vencimiento', 'vencimientos')} frente a liquidez actual de ${fmt(liqNow)}`,
                    why: totalDue7d > liqNow ? 'Los pagos próximos superan tu liquidez disponible hoy.' : 'Concentran una fracción relevante de tu caja de corto plazo.',
                    confidence: 'Alta',
                    suggestion: 'Reserva este monto antes de realizar compras discrecionales esta semana.',
                    action: { cmd: 'openCashProjectionFlow', args: [], label: 'Ver proyección', icon: 'calendar', variant: 'secondary' }
                });
            }
        }

        if (typeof evaluate90DayFinancialAnomalies === 'function') {
            const anom = evaluate90DayFinancialAnomalies({ refDate: ctx.now, maxAnomalies: 2 });
            if (anom && anom.status === 'ready' && Array.isArray(anom.anomalies) && anom.anomalies.length > 0) {
                dataSources.push('evaluate90DayFinancialAnomalies');
                anom.anomalies.forEach((a) => {
                    alerts.push({
                        severity: a.severity === 'high' ? 3 : 2,
                        what: cleanLbl(a.title || 'Cambio inusual en 90 días'),
                        when: 'Últimos 30 días vs. base 60 días previos',
                        dataTxt: cleanLbl(a.detail || a.summary || 'Desviación estadística en ventana de 90 días'),
                        why: 'Supera el umbral de variación habitual del historial reciente.',
                        confidence: anom.hasMatureHistory ? 'Alta' : 'Media',
                        suggestion: 'Audita los movimientos asociados para confirmar si fue un evento puntual o una tendencia nueva.',
                        action: null
                    });
                });
            }
        }

        alerts.sort((a, b) => b.severity - a.severity);
        const topAlerts = alerts.slice(0, 3);

        if (topAlerts.length === 0) {
            return {
                title: 'Sin alertas críticas activas',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Revisé tus presupuestos, utilización de tarjetas, vencimientos a 7 días y ventana de anomalías de 90 días: <b>no hay señales críticas activas hoy</b>.<br><br><small style="color:var(--text-muted);">Solo se emiten alertas ante desviaciones relevantes para evitar falsas alarmas.</small>`,
                intentId: 'H-SMART-ALERTS',
                provenance: {
                    epistemicClass: 'Datos reales registrados',
                    sourceFunctions: ['LumiAnalyticsCore.resolveSmartAlerts', 'evaluate90DayFinancialAnomalies'],
                    period: ctx.monthId,
                    filters: ['Umbrales: tarjetas >=70%, presupuesto >=85%, anomalías 90d'],
                    exclusions: [],
                    assumptions: ['Se omiten variaciones menores para evitar fatiga de alertas.'],
                    limitations: []
                }
            };
        }

        const blocksHtml = topAlerts.map((al, i) => {
            const sevColor = al.severity >= 3 ? 'var(--negative)' : (al.severity === 2 ? 'var(--warning)' : 'var(--accent)');
            return `<div style="margin-top:${i === 0 ? '2px' : '8px'}; padding-left:8px; border-left:2px solid ${sevColor};">` +
                `<b>${i + 1}. ${al.what}</b> <small style="color:var(--text-muted);">[Confianza: ${esc(al.confidence)}]</small><br>` +
                `<small style="color:var(--text-muted);"><b>Cuándo:</b> ${esc(al.when)} • <b>Datos:</b> ${al.dataTxt}</small><br>` +
                `${esc(al.why)} <i>Sugerencia: ${al.suggestion}</i></div>`;
        }).join('');

        const actions = [];
        const seenCmd = new Set();
        topAlerts.forEach((a) => {
            if (a.action && !seenCmd.has(a.action.cmd) && actions.length < 2) {
                seenCmd.add(a.action.cmd);
                actions.push(a.action);
            }
        });

        const hiddenCount = Math.max(0, alerts.length - topAlerts.length);
        const hiddenNote = hiddenCount > 0 ? `<br><small style="color:var(--text-muted);">Se priorizaron las 3 más relevantes (${plural(hiddenCount, 'aviso menor omitido', 'avisos menores omitidos')} para evitar saturación).</small>` : '';

        return {
            title: `Alertas prioritarias (${topAlerts.length})`,
            answer: `<span style="color:var(--warning);">${SVG.warn}</span> Detecté <b>${plural(topAlerts.length, 'situación', 'situaciones')}</b> que merecen tu revisión:<br><br>${blocksHtml}${hiddenNote}`,
            intentId: 'H-SMART-ALERTS',
            actions,
            quickOptions: ['¿De dónde salió ese número?'],
            provenance: {
                epistemicClass: 'Alertas explicables sobre datos reales',
                sourceFunctions: Array.from(new Set(['LumiAnalyticsCore.resolveSmartAlerts', ...dataSources])),
                period: ctx.monthId,
                filters: [`Priorizadas ${topAlerts.length} de ${alerts.length}`],
                exclusions: [],
                assumptions: ['Umbrales fijos: utilización tarjeta >=70%, presupuesto >=85%, vencimientos 7d >=35% de liquidez.'],
                limitations: ['Máximo 3 alertas simultáneas para evitar fatiga.']
            }
        };
    };

    // =========================================================================
    // 6. INTELIGENCIA DE CALENDARIO, LIQUIDEZ DIARIA, SEMANAS Y FECHA DE METAS
    // =========================================================================
    const formatIsoShortEs = (isoStr) => {
        const p = String(isoStr || '').split('-').map(Number);
        if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return String(isoStr || '');
        return `${p[2]} ${MONTH_SHORT_ES[p[1] - 1] || p[1]}`;
    };

    const nextCalendarDateForDay = (refDate, targetDay) => {
        const d = Math.max(1, Math.min(28, parseInt(targetDay, 10) || 1));
        const cand = new Date(refDate.getFullYear(), refDate.getMonth(), d, 12, 0, 0);
        if (cand < new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0)) {
            return new Date(refDate.getFullYear(), refDate.getMonth() + 1, d, 12, 0, 0);
        }
        return cand;
    };

    const buildDailyTimelineFromProjection = (proj) => {
        if (!proj || !proj.todayStr) return [];
        const list = [{
            dateStr: proj.todayStr,
            endBalance: r2(proj.startBalance || 0),
            dayIn: 0,
            dayOut: 0,
            items: []
        }];
        const sorted = Array.isArray(proj.sortedDays) ? proj.sortedDays : [];
        sorted.forEach((dg) => {
            let dIn = 0;
            let dOut = 0;
            (dg.items || []).forEach((it) => {
                if (it.type === 'income') dIn = r2(dIn + r2(it.amount || 0));
                else dOut = r2(dOut + r2(it.amount || 0));
            });
            if (dg.dateStr === proj.todayStr) {
                list[0] = { dateStr: dg.dateStr, endBalance: r2(dg.endBalance), dayIn: dIn, dayOut: dOut, items: dg.items || [] };
            } else {
                list.push({ dateStr: dg.dateStr, endBalance: r2(dg.endBalance), dayIn: dIn, dayOut: dOut, items: dg.items || [] });
            }
        });
        return list;
    };

    const CAL_BEST_DAY_RE = /\b(?:que\s+dia\s+(?:tengo|tendre)\s+(?:mayor|mas)\s+liquidez|mejor\s+dia\s+(?:para|del\s+mes\s+para)\s+comprar|cuando\s+(?:podria|puedo|me\s+conviene)\s+comprar|que\s+fecha\s+(?:seria|es)\s+(?:mas\s+conveniente|mejor)\s+para\s+(?:hacer\s+|realizar\s+)?(?:una\s+)?compra|cuando\s+reservar|cuanto\s+(?:dinero\s+)?deberia\s+reservar\s+para\s+(?:los\s+)?proximos\s+vencimientos|que\s+sucede\s+si\s+adelanto\s+el\s+pago\s+de\s+(?:esta|mi)\s+tarjeta)\b/;

    const resolveBestDayAndCalendar = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!CAL_BEST_DAY_RE.test(q)) return null;
        if (typeof computeCashProjectionData !== 'function') return null;

        // Subcaso A: Fecha optima de compra con tarjeta (corte + pago + cupo + liquidez)
        if ((/\b(?:tarjeta|tarjetas|corte)\b/.test(q) || ctx.entities?.cuentaOCard?.category === 'credit_card') && /\b(?:compra|comprar|fecha|conveniente|mejor\s+dia)\b/.test(q)) {
            const cards = (ctx.data?.customAccounts || []).filter((a) => a && a.category === 'credit_card');
            if (cards.length === 0) {
                return {
                    title: 'No tienes tarjetas registradas',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Registra al menos una tarjeta de crédito con su día de corte y fecha límite de pago para analizar la mejor fecha de compra.`,
                    intentId: 'H-CAL-BEST-DAY',
                    confidenceLevel: 'INSUFFICIENT_DATA'
                };
            }
            const targetCard = (ctx.entities?.cuentaOCard ? cards.find((c) => String(c.id) === String(ctx.entities.cuentaOCard.id)) : null) ||
                cards.find((c) => Number(c.cutoffDay) > 0) || cards[0];
            const cutDay = Math.max(1, Math.min(28, parseInt(targetCard.cutoffDay, 10) || 15));
            const payDay = Math.max(1, Math.min(30, parseInt(targetCard.paymentDay, 10) || 30));
            const bal = Math.max(0, r2(ctx.balances?.[targetCard.id] || 0));
            const lim = Math.max(0, r2(targetCard.creditLimit || 0));
            const avail = lim > 0 ? Math.max(0, r2(lim - bal)) : null;
            const buyAmt = r2(ctx.extAmt || 0);

            const idealDay = cutDay >= 28 ? 1 : cutDay + 1;
            const idealDate = nextCalendarDateForDay(ctx.now, idealDay);
            const idealIso = idealDate.toLocaleDateString('en-CA');
            const proj30 = computeCashProjectionData('30d');
            const lowest30 = r2(proj30?.lowestBalance || 0);

            const cupoAlert = (buyAmt > 0 && avail !== null && buyAmt > avail)
                ? `<br>• <strong style="color:var(--negative);">Alerta de cupo:</strong> la compra de ${fmt(buyAmt)} excede tu cupo disponible actual (${fmt(avail)}).`
                : (avail !== null ? `<br>• <b>Cupo disponible hoy:</b> ${fmt(avail)} (saldo actual ${fmt(bal)} de ${fmt(lim)}).` : '');

            const cashCheck = buyAmt > 0
                ? `<br>• <b>Respaldo en flujo de caja (30d):</b> tu liquidez mínima proyectada es ${fmt(lowest30)}; ${lowest30 >= buyAmt ? 'cubre la compra a 1 cuota sin comprometer vencimientos.' : 'no cubre el 100% de la compra de contado tras tus compromisos próximos.'}`
                : `<br>• <b>Liquidez mínima proyectada (30d):</b> ${fmt(lowest30)} (el ${esc(formatIsoShortEs(proj30?.lowestDateStr))}).`;

            return {
                title: `Fecha óptima con ${esc(cleanLbl(targetCard.name))}`,
                answer: `<span style="color:var(--accent);">${SVG.calendar || SVG.chart}</span> Tu tarjeta <b>${esc(cleanLbl(targetCard.name))}</b> corta el <b>día ${cutDay}</b> y tiene pago el <b>día ${payDay}</b>:<br><br>` +
                    `• <b>Mejor fecha de ciclo:</b> desde el <b>${esc(formatIsoShortEs(idealIso))}</b> (día ${idealDay}, justo después del corte), para maximizar el plazo de facturación sin intereses a 1 cuota.${cupoAlert}${cashCheck}<br><br>` +
                    `<small style="color:var(--text-muted);"><b>Regla de prudencia:</b> una fecha favorable de corte mejora el plazo de facturación, pero no reemplaza tu capacidad económica real ni autoriza descuidar vencimientos próximos.</small>`,
                intentId: 'H-CAL-BEST-DAY',
                actions: [{ cmd: 'openCardAdvisorModal', args: [], label: 'Asesor de tarjetas', icon: 'card', variant: 'primary' }],
                provenance: {
                    epistemicClass: 'Proyección basada en parámetros configurados',
                    sourceFunctions: ['computeCashProjectionData', 'computeBalancesUpTo'],
                    period: 'Próximos 30 días',
                    filters: [`Tarjeta: ${cleanLbl(targetCard.name)}`],
                    exclusions: [],
                    assumptions: [`Corte día ${cutDay}, pago día ${payDay}.`],
                    limitations: ['El plazo sin intereses aplica únicamente pagando a 1 cuota o con convenio 0% interés.']
                }
            };
        }

        // Subcaso B: Cuanto reservar para proximos vencimientos
        if (/\breservar\b/.test(q) && /\bvencimientos?\b/.test(q)) {
            const proj30 = computeCashProjectionData('30d');
            const up7 = typeof computeUpcoming7DaysCommitments === 'function' ? computeUpcoming7DaysCommitments(ctx.now, ctx.snap) : null;
            const total7 = r2(up7?.total || 0);
            const totalOut30 = r2(proj30?.totalOut || 0);
            return {
                title: 'Reserva sugerida para vencimientos',
                answer: `<span style="color:var(--accent);">${SVG.calendar || SVG.chart}</span> Según tu proyección de caja:<br><br>` +
                    `• <b>Próximos 7 días:</b> reserva <b>${fmt(total7)}</b> (${plural(up7?.items?.length || 0, 'compromiso', 'compromisos')}).<br>` +
                    `• <b>Próximos 30 días:</b> salidas programadas/estimadas por <b>${fmt(totalOut30)}</b> frente a liquidez inicial de ${fmt(proj30?.startBalance || 0)} (punto más bajo proyectado: <b>${fmt(proj30?.lowestBalance || 0)}</b> el ${esc(formatIsoShortEs(proj30?.lowestDateStr))}).`,
                intentId: 'H-CAL-BEST-DAY',
                actions: [{ cmd: 'openCashProjectionFlow', args: [], label: 'Ver proyección 30d', icon: 'calendar', variant: 'primary' }],
                provenance: {
                    epistemicClass: 'Proyección de flujo de caja',
                    sourceFunctions: ['computeCashProjectionData', 'computeUpcoming7DaysCommitments'],
                    period: '7d / 30d',
                    filters: [],
                    exclusions: [],
                    assumptions: ['Incluye movimientos pendientes confirmados, cuotas de deudas/tarjetas y pagos recurrentes activos.'],
                    limitations: ['Los ingresos recurrentes/nómina futuros son estimaciones sujetas a pago efectivo.']
                }
            };
        }

        // Subcaso C: Mejor dia de liquidez o cuando comprar $X sin comprometer obligaciones
        const proj = computeCashProjectionData('30d');
        const timeline = buildDailyTimelineFromProjection(proj);
        if (timeline.length === 0) return null;

        let peak = timeline[0];
        let trough = timeline[0];
        timeline.forEach((pt) => {
            if (pt.endBalance > peak.endBalance) peak = pt;
            if (pt.endBalance < trough.endBalance) trough = pt;
        });

        // Precomputar saldo minimo desde el dia i hasta el final del horizonte (sufijo minimo)
        const minSuffix = new Array(timeline.length);
        minSuffix[timeline.length - 1] = timeline[timeline.length - 1].endBalance;
        for (let i = timeline.length - 2; i >= 0; i--) {
            minSuffix[i] = Math.min(timeline[i].endBalance, minSuffix[i + 1]);
        }

        const buyAmt = r2(ctx.extAmt || 0);
        if (buyAmt >= 10000) {
            let bestViableIdx = -1;
            let bestViableMargin = -Infinity;
            for (let i = 0; i < timeline.length; i++) {
                const marginAfter = r2(minSuffix[i] - buyAmt);
                if (marginAfter >= 0 && bestViableIdx === -1) {
                    bestViableIdx = i;
                    bestViableMargin = marginAfter;
                    break;
                }
            }
            const viz = renderCompareBarsSvg({
                caption: 'Curva de liquidez 30 días vs. compra',
                items: [
                    { label: `Pico (${formatIsoShortEs(peak.dateStr)})`, value: Math.max(0, peak.endBalance), tone: 'positive' },
                    { label: `Valle (${formatIsoShortEs(trough.dateStr)})`, value: Math.max(0, trough.endBalance), tone: trough.endBalance < buyAmt ? 'warning' : 'accent' },
                    { label: 'Compra evaluada', value: buyAmt, tone: bestViableIdx !== -1 ? 'accent' : 'negative' }
                ]
            });

            if (bestViableIdx !== -1) {
                const chosen = timeline[bestViableIdx];
                return {
                    title: `Mejor ventana para comprar ${fmtPlain(buyAmt)}`,
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> <b>Ventana segura detectada (horizonte 30 días):</b><br><br>` +
                        `• <b>Fecha sugerida:</b> desde el <b>${esc(formatIsoShortEs(chosen.dateStr))}</b> (saldo proyectado ese día: ${fmt(chosen.endBalance)}).<br>` +
                        `• <b>Colchón mínimo posterior:</b> incluso cubriendo todos los vencimientos del horizonte, tu saldo no bajaría de <strong style="color:var(--positive);">${fmt(bestViableMargin)}</strong>.<br>` +
                        `• <b>Pico máximo de caja:</b> ${fmt(peak.endBalance)} el ${esc(formatIsoShortEs(peak.dateStr))}.${viz}` +
                        `<small style="color:var(--text-muted); display:block; margin-top:6px;">Proyección basada en saldo líquido actual (${fmt(proj.startBalance)}), pendientes confirmados y nómina/recurrentes estimados.</small>`,
                    intentId: 'H-CAL-BEST-DAY',
                    actions: [{ cmd: 'openCashProjectionFlow', args: [], label: 'Abrir proyección', icon: 'calendar', variant: 'primary' }],
                    provenance: {
                        epistemicClass: 'Proyección de flujo de caja',
                        sourceFunctions: ['computeCashProjectionData', 'LumiAnalyticsCore.resolveBestDayAndCalendar'],
                        period: `${proj.todayStr} a ${proj.endDate.toLocaleDateString('en-CA')}`,
                        filters: [`Compra: ${buyAmt}`],
                        exclusions: [],
                        assumptions: ['Se exige saldo mínimo futuro >= $0 tras descontar la compra y todos los compromisos programados.'],
                        limitations: ['No contempla gastos variables futuros no registrados ni retrasos en ingresos estimados.']
                    }
                };
            }

            const shortfall = r2(buyAmt - Math.max(0, minSuffix[timeline.length - 1]));
            return {
                title: `Sin ventana segura en 30 días para ${fmtPlain(buyAmt)}`,
                answer: `<span style="color:var(--negative);">${SVG.warn}</span> En los próximos 30 días <b>no hay una fecha que cubra ${fmt(buyAmt)} de contado sin comprometer tus obligaciones proyectadas</b>:<br><br>` +
                    `• <b>Saldo inicial hoy:</b> ${fmt(proj.startBalance)} • <b>Pico máximo:</b> ${fmt(peak.endBalance)} (${esc(formatIsoShortEs(peak.dateStr))}).<br>` +
                    `• <b>Punto más bajo proyectado:</b> ${fmt(trough.endBalance)} (${esc(formatIsoShortEs(trough.dateStr))}); faltarían aprox. <strong style="color:var(--negative);">${fmt(shortfall)}</strong> para sostener el gasto con margen positivo.${viz}`,
                intentId: 'H-CAL-BEST-DAY',
                actions: [{ cmd: 'openCashProjectionFlow', args: [], label: 'Revisar calendario', icon: 'calendar', variant: 'primary' }],
                provenance: {
                    epistemicClass: 'Proyección de flujo de caja',
                    sourceFunctions: ['computeCashProjectionData'],
                    period: 'Próximos 30 días',
                    filters: [`Compra: ${buyAmt}`],
                    exclusions: [],
                    assumptions: ['Criterio estricto: no recomendar fecha si deja saldo proyectado negativo frente a compromisos.'],
                    limitations: []
                }
            };
        }

        // Consulta pura de mayor liquidez
        const vizLiq = renderCompareBarsSvg({
            caption: 'Liquidez proyectada (próximos 30 días)',
            items: [
                { label: `Hoy (${formatIsoShortEs(proj.todayStr)})`, value: Math.max(0, proj.startBalance), tone: 'accent' },
                { label: `Pico (${formatIsoShortEs(peak.dateStr)})`, value: Math.max(0, peak.endBalance), tone: 'positive' },
                { label: `Valle (${formatIsoShortEs(trough.dateStr)})`, value: Math.max(0, trough.endBalance), tone: trough.endBalance < 0 ? 'negative' : 'muted' }
            ]
        });

        return {
            title: `Mayor liquidez: ${esc(formatIsoShortEs(peak.dateStr))}`,
            answer: `<span style="color:var(--positive);">${SVG.calendar || SVG.chart}</span> Según tu proyección a 30 días:<br><br>` +
                `• <b>Día de mayor liquidez:</b> <b>${esc(formatIsoShortEs(peak.dateStr))}</b> con <strong style="color:var(--positive);">${fmt(peak.endBalance)}</strong>.<br>` +
                `• <b>Día más ajustado:</b> <b>${esc(formatIsoShortEs(trough.dateStr))}</b> con <b>${fmt(trough.endBalance)}</b>.<br>` +
                `• <b>Flujo proyectado 30d:</b> entradas ${fmt(proj.totalIn)} − salidas ${fmt(proj.totalOut)} → cierre estimado ${fmt(proj.endBalance)}.${vizLiq}`,
            intentId: 'H-CAL-BEST-DAY',
            actions: [{ cmd: 'openCashProjectionFlow', args: [], label: 'Ver proyección', icon: 'calendar', variant: 'primary' }],
            provenance: {
                epistemicClass: 'Proyección de flujo de caja',
                sourceFunctions: ['computeCashProjectionData'],
                period: 'Próximos 30 días',
                filters: [],
                exclusions: [],
                assumptions: ['Combina saldo real actual con eventos pendientes y nómina/recurrentes estimados.'],
                limitations: []
            }
        };
    };

    // =========================================================================
    // 7. CONCENTRACION SEMANAL Y PATRON POST-QUINCENA (ULTIMOS 3 MESES)
    // =========================================================================
    const WEEKLY_PATTERN_RE = /\b(?:que\s+semana\s+(?:del\s+mes\s+)?(?:concentra|gasto\s+mas|se\s+me\s+va)|semanas?\s+de\s+mayor\s+gasto|despues\s+de\s+(?:cada\s+)?quincena|patron\s+post[\s-]?quincena|gastos?\s+por\s+semana\s+del\s+mes)\b/;

    const analyzeWeeklyDistribution = (data, refMonthId, fp) => {
        if (!globalThis.LumiMemoryCore?.getMonthlyLedgerIndex) return null;
        const ledger = globalThis.LumiMemoryCore.getMonthlyLedgerIndex(data, fp);
        const months = [shiftMonthId(refMonthId, -2), shiftMonthId(refMonthId, -1), refMonthId];
        const weeks = [
            { key: 'S1', label: 'Sem 1 (días 1-7)', sum: 0, count: 0 },
            { key: 'S2', label: 'Sem 2 (días 8-15)', sum: 0, count: 0 },
            { key: 'S3', label: 'Sem 3 (días 16-23)', sum: 0, count: 0 },
            { key: 'S4', label: 'Sem 4 (días 24-31)', sum: 0, count: 0 }
        ];
        let postQuincenaSum = 0;
        let totalSum = 0;
        let totalCount = 0;

        months.forEach((mId) => {
            const b = ledger.byMonth.get(mId);
            if (!b) return;
            b.expenseRows.forEach((row) => {
                const dayNum = parseInt(String(row.dateIso || '').slice(8, 10), 10);
                if (!Number.isFinite(dayNum) || dayNum < 1 || dayNum > 31) return;
                const wIdx = dayNum <= 7 ? 0 : (dayNum <= 15 ? 1 : (dayNum <= 23 ? 2 : 3));
                weeks[wIdx].sum = r2(weeks[wIdx].sum + row.amount);
                weeks[wIdx].count += 1;
                if ((dayNum >= 1 && dayNum <= 5) || (dayNum >= 16 && dayNum <= 20)) {
                    postQuincenaSum = r2(postQuincenaSum + row.amount);
                }
                totalSum = r2(totalSum + row.amount);
                totalCount += 1;
            });
        });

        const sorted = [...weeks].sort((a, b) => b.sum - a.sum);
        return {
            months,
            weeks,
            topWeek: sorted[0],
            totalSum,
            totalCount,
            postQuincenaSum,
            postQuincenaPct: totalSum > 0 ? r2((postQuincenaSum / totalSum) * 100) : 0
        };
    };

    const resolveWeeklySpendPattern = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!WEEKLY_PATTERN_RE.test(q)) return null;
        const dist = analyzeWeeklyDistribution(ctx.data, ctx.targetMonthId || ctx.monthId, ctx.dataFingerprint);
        if (!dist || dist.totalCount < 3 || dist.totalSum <= 0) {
            return {
                title: 'Historial insuficiente por semanas',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Necesito al menos 3 gastos cerrados con fecha en los últimos 3 meses para identificar en qué semana del mes concentras tus salidas.`,
                intentId: 'H-CAL-WEEKLY-PATTERN',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const topShare = r2((dist.topWeek.sum / dist.totalSum) * 100);
        const viz = renderCompareBarsSvg({
            caption: 'Concentración de gasto por semana (3 meses)',
            items: dist.weeks.map((w) => ({
                label: w.label,
                value: w.sum,
                tone: w.key === dist.topWeek.key ? 'negative' : 'accent'
            }))
        });

        return {
            title: `Pico de gasto: ${esc(dist.topWeek.label)}`,
            answer: `<span style="color:var(--accent);">${SVG.chart}</span> Analizando <b>${plural(dist.totalCount, 'gasto cerrado', 'gastos cerrados')}</b> de los últimos 3 meses (${fmt(dist.totalSum)}):<br><br>` +
                `• <b>Semana de mayor concentración:</b> <b>${esc(dist.topWeek.label)}</b> acumula <b>${fmt(dist.topWeek.sum)}</b> (<b>${fmtPct(topShare)}</b> del total, ${plural(dist.topWeek.count, 'movimiento', 'movimientos')}).<br>` +
                `• <b>Efecto post-quincena (días 1-5 y 16-20):</b> concentra el <b>${fmtPct(dist.postQuincenaPct)}</b> de tus salidas (${fmt(dist.postQuincenaSum)}).${viz}`,
            intentId: 'H-CAL-WEEKLY-PATTERN',
            provenance: {
                epistemicClass: 'Estimación estadística sobre datos reales',
                sourceFunctions: ['LumiAnalyticsCore.analyzeWeeklyDistribution', 'LumiMemoryCore.getMonthlyLedgerIndex'],
                period: `${dist.months[0]} a ${dist.months[2]}`,
                filters: [`n=${dist.totalCount} gastos`],
                exclusions: [],
                assumptions: ['Ventana post-quincena definida como días 1-5 y 16-20 de cada mes.'],
                limitations: ['Pagos fijos como arriendo en los primeros días elevan naturalmente la Semana 1.']
            }
        };
    };

    // =========================================================================
    // 8. FECHA ESTIMADA DE CUMPLIMIENTO DE META / FONDO DE EMERGENCIA
    // =========================================================================
    const GOAL_ETA_RE = /\b(?:en\s+que\s+fecha\s+(?:completare|completo|alcanzare|logro|termino)\s+(?:mi\s+)?(?:fondo|meta|bolsillo)|cuando\s+(?:completare|completo|alcanzo|termino)\s+(?:mi\s+)?(?:fondo\s+de\s+emergencia|meta\s+de\s+ahorro|bolsillo))\b/;

    const resolveGoalEtaProjection = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!GOAL_ETA_RE.test(q)) return null;

        const pockets = (ctx.data?.pockets || []).filter((p) => p && !p.isArchived);
        if (pockets.length === 0) {
            return {
                title: 'No tienes bolsillos o metas configuradas',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Crea un bolsillo con valor objetivo (por ejemplo tu Fondo de Emergencia) en <b>Ahorro y Bolsillos</b> para proyectar su fecha estimada de cumplimiento.`,
                intentId: 'H-CAL-GOAL-ETA',
                confidenceLevel: 'INSUFFICIENT_DATA',
                actions: [{ cmd: 'openPocketsFlow', args: [], label: 'Abrir bolsillos', icon: 'piggy-bank', variant: 'primary' }]
            };
        }

        let targetPk = null;
        if (/emergencia/.test(q)) {
            targetPk = pockets.find((p) => /emergencia|reserva|colchon/.test(norm(cleanLbl(p.name)))) || null;
        }
        if (!targetPk) {
            targetPk = pockets.find((p) => norm(cleanLbl(p.name)).split(/\s+/).some((w) => w.length >= 4 && q.includes(w))) ||
                pockets.find((p) => Number(p.goal) > 0) || pockets[0];
        }

        const pName = cleanLbl(targetPk.name || 'Meta de ahorro');
        const currentBal = Math.max(0, r2((Number(targetPk.principal) || 0) + (Number(targetPk.yields) || 0)));
        const goalAmt = Math.max(0, r2(targetPk.goal || 0));

        if (!(goalAmt > 0)) {
            return {
                title: `Falta monto objetivo en ${esc(pName)}`,
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Tu bolsillo <b>${esc(pName)}</b> tiene hoy ${fmt(currentBal)}, pero no tiene una meta definida. Configura el monto objetivo para estimar la fecha de cumplimiento.`,
                intentId: 'H-CAL-GOAL-ETA',
                confidenceLevel: 'INSUFFICIENT_DATA',
                actions: [{ cmd: 'openPocketsFlow', args: [], label: 'Editar meta', icon: 'piggy-bank', variant: 'primary' }]
            };
        }

        if (currentBal >= goalAmt) {
            return {
                title: `Meta cumplida: ${esc(pName)}`,
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Ya completaste tu meta <b>${esc(pName)}</b>: tienes <b>${fmt(currentBal)}</b> sobre un objetivo de ${fmt(goalAmt)} (100%+).`,
                intentId: 'H-CAL-GOAL-ETA'
            };
        }

        // Calcular ritmo mensual: 1) transferencias reales ultimos 3 meses al bolsillo, 2) cuota configurada customQuota
        const txs = Array.isArray(ctx.data?.transactions) ? ctx.data.transactions : [];
        const cutoffMs = new Date(ctx.now.getFullYear(), ctx.now.getMonth() - 3, ctx.now.getDate()).getTime();
        let realContributions3m = 0;
        let realCount = 0;
        txs.forEach((t) => {
            if (!t || t.isDeleted || t.status === 'pending') return;
            const tMs = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, ctx.now).getTime() : Number(t.id || 0);
            if (tMs < cutoffMs || tMs > ctx.now.getTime()) return;
            if (t.type === 'transfer' && String(t.toAccount) === String(targetPk.id)) {
                realContributions3m = r2(realContributions3m + r2(t.amount || 0));
                realCount++;
            }
        });

        const avgRealMonthly = realCount > 0 ? r2(realContributions3m / 3) : 0;
        const customQuota = Math.max(0, r2(targetPk.customQuota || 0));
        const monthlyPace = avgRealMonthly > 0 ? avgRealMonthly : customQuota;
        const paceSource = avgRealMonthly > 0
            ? `ritmo real promedio de los últimos 3 meses (${plural(realCount, 'aporte', 'aportes')})`
            : 'cuota mensual configurada en el bolsillo';

        const remaining = r2(goalAmt - currentBal);
        if (!(monthlyPace > 0)) {
            return {
                title: `Sin ritmo de aporte en ${esc(pName)}`,
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Te faltan <b>${fmt(remaining)}</b> para completar <b>${esc(pName)}</b> (${fmt(currentBal)} de ${fmt(goalAmt)}), pero no registras aportes en los últimos 3 meses ni una cuota mensual configurada. Define un aporte mensual para proyectar la fecha.`,
                intentId: 'H-CAL-GOAL-ETA',
                confidenceLevel: 'INSUFFICIENT_DATA',
                actions: [{ cmd: 'openPocketsFlow', args: [], label: 'Configurar aporte', icon: 'piggy-bank', variant: 'primary' }]
            };
        }

        const monthsNeeded = Math.ceil(remaining / monthlyPace);
        const etaDate = new Date(ctx.now.getFullYear(), ctx.now.getMonth() + monthsNeeded, 1);
        const etaLabel = `${MONTH_SHORT_ES[etaDate.getMonth()]} ${etaDate.getFullYear()}`;
        const progressPct = r2((currentBal / goalAmt) * 100);

        const viz = renderCompareBarsSvg({
            caption: `Avance de ${pName} (${fmtPct(progressPct)})`,
            items: [
                { label: 'Ahorro actual', value: currentBal, tone: 'positive' },
                { label: 'Meta objetivo', value: goalAmt, tone: 'muted' }
            ]
        });

        return {
            title: `Fecha estimada: ${esc(etaLabel)} (${esc(pName)})`,
            answer: `<span style="color:var(--positive);">${SVG.calendar || SVG.chart}</span> Proyección para <b>${esc(pName)}</b>:<br><br>` +
                `• <b>Avance actual:</b> ${fmt(currentBal)} de ${fmt(goalAmt)} (<b>${fmtPct(progressPct)}</b>) • faltan <b>${fmt(remaining)}</b>.<br>` +
                `• <b>Ritmo mensual usado:</b> <b>${fmt(monthlyPace)}/mes</b> (${esc(paceSource)}).<br>` +
                `• <b>Fecha estimada de cumplimiento:</b> <b>${esc(etaLabel)}</b> (en aprox. <b>${plural(monthsNeeded, 'mes', 'meses')}</b>).${viz}` +
                `<small style="color:var(--text-muted); display:block; margin-top:6px;">Proyección lineal sin asumir rendimientos futuros ni aportes extraordinarios.</small>`,
            intentId: 'H-CAL-GOAL-ETA',
            actions: [{ cmd: 'openPocketsFlow', args: [], label: 'Ver bolsillo', icon: 'piggy-bank', variant: 'primary' }],
            provenance: {
                epistemicClass: 'Proyección matemática',
                sourceFunctions: ['LumiAnalyticsCore.resolveGoalEtaProjection'],
                period: `${monthsNeeded} meses`,
                filters: [`Bolsillo: ${pName}`],
                exclusions: [],
                assumptions: [`Aporte mensual constante de ${fmtPlain(monthlyPace)} (${paceSource}).`],
                limitations: ['No garantiza cumplimiento; depende de sostener el ritmo de aporte mensual.']
            }
        };
    };

    const tryResolveAnalyticsQuery = (ctx, sessionCtx, SVG) => {
        if (!ctx || !ctx.data) return null;
        return (
            resolveSmartAlerts(ctx, SVG) ||
            resolveBestDayAndCalendar(ctx, SVG) ||
            resolveWeeklySpendPattern(ctx, SVG) ||
            resolveGoalEtaProjection(ctx, SVG) ||
            resolveExpenseRootCause(ctx, sessionCtx, SVG) ||
            resolveThreeMonthTrend(ctx, SVG) ||
            null
        );
    };

    const api = Object.freeze({
        computeDescriptiveStats,
        renderCompareBarsSvg,
        renderThreeMonthTrendSvg,
        analyzeWeeklyDistribution,
        tryResolveAnalyticsQuery
    });

    try {
        Object.defineProperty(globalThis, 'LumiAnalyticsCore', {
            value: api, writable: false, configurable: false, enumerable: true
        });
    } catch {
        globalThis.LumiAnalyticsCore = api;
    }
})();