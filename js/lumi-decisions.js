// ============================================================
// js/lumi-decisions.js - ARBITRAJE FINANCIERO A VS B Y ESCENARIOS ACUMULABLES
// Arquitectura Local-First | Solo lectura, 0 mutacion de registros reales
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
    const fmtPlain = (v) => (typeof formatMoney === 'function' ? formatMoney(r2(v)) : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`);
    const fmtPct = (v) => esc(String(r2(v)).replace('.', ',')) + '%';
    const plural = (n, s, p) => `${n} ${Math.abs(Number(n) || 0) === 1 ? s : p}`;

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

    const monthlyDecToEA = (mDec) => (mDec > 0 ? r2((Math.pow(1 + mDec, 12) - 1) * 100) : 0);

    const getActiveLiabilities = (ctx) => {
        return (ctx.data?.customAccounts || [])
            .filter((a) => a && (a.category === 'credit_card' || a.category === 'debt') && r2(ctx.balances?.[a.id] || 0) > 0)
            .map((acc) => {
                const bal = Math.abs(r2(ctx.balances[acc.id] || 0));
                const mRate = getDebtMonthlyRateDec(acc);
                const ea = monthlyDecToEA(mRate);
                return { acc, id: String(acc.id), name: cleanLbl(acc.name), bal, mRate, ea };
            });
    };

    const parseExplicitHorizonDays = (ctx) => {
        if (ctx.entities?.plazoDias > 0) {
            return { days: Math.max(5, Math.min(3650, Math.round(ctx.entities.plazoDias))), explicit: true };
        }
        const raw = norm(ctx.raw);
        const mMonths = raw.match(/\b(?:a|en|por|durante)\s+(\d{1,2}|un|uno|dos|tres|seis|doce|dieciocho|veinticuatro)\s+(mes|meses|ano|anos)\b/);
        if (mMonths) {
            const wordMap = { un: 1, uno: 1, dos: 2, tres: 3, seis: 6, doce: 12, dieciocho: 18, veinticuatro: 24 };
            const qty = wordMap[mMonths[1]] || parseInt(mMonths[1], 10) || 1;
            const isYear = mMonths[2].startsWith('ano');
            return { days: Math.max(30, Math.min(3650, qty * (isYear ? 360 : 30))), explicit: true };
        }
        return { days: 360, explicit: false };
    };

    const parseExplicitWithholdingPct = (rawText) => {
        const clean = String(rawText || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const m = clean.match(/retencion(?:\s+en\s+la\s+fuente)?\s+(?:del?\s+)?(\d+(?:[.,]\d+)?)\s*%/);
        if (!m) return null;
        const val = parseFloat(m[1].replace(',', '.'));
        return Number.isFinite(val) && val >= 0 && val <= 35 ? r2(val) : null;
    };

    const extractExplicitRateEA = (ctx) => {
        if (ctx.entities?.tasa?.valor > 0) {
            const v = ctx.entities.tasa.valor;
            if (ctx.entities.tasa.tipo === 'monthly') {
                return { ea: r2((Math.pow(1 + v / 100, 12) - 1) * 100), explicit: true };
            }
            return { ea: r2(v), explicit: true };
        }
        return { ea: 0, explicit: false };
    };

    const calcInvestmentProjection = (kind, capital, eaRate, days, customWithholdingPct, remAcc) => {
        if (kind === 'remunerada') {
            const wh = customWithholdingPct !== null
                ? customWithholdingPct
                : ((remAcc && remAcc.remuneratedWithholdingPct !== undefined && remAcc.remuneratedWithholdingPct !== '')
                    ? Math.max(0, Math.min(35, Number(remAcc.remuneratedWithholdingPct) || 0))
                    : 7);
            const effEA = eaRate > 0 ? eaRate : (Number(remAcc?.remuneratedRateEA) || 0);
            if (effEA <= 0) return null;

            let gross = 0;
            let net = 0;
            if (typeof calculateRemuneratedAccountProjection === 'function' && days === 360 && remAcc && eaRate <= 0) {
                const proj = calculateRemuneratedAccountProjection(remAcc, capital);
                gross = r2(proj.annualGross);
                net = r2(proj.annualNet);
            } else {
                const dailyRate = Math.pow(1 + effEA / 100, 1 / 365) - 1;
                gross = r2(capital * (Math.pow(1 + dailyRate, days) - 1));
                net = Math.max(0, r2(gross * (1 - wh / 100)));
            }
            const tax = Math.max(0, r2(gross - net));
            return {
                kind: 'remunerada',
                label: remAcc ? `Cuenta remunerada (${cleanLbl(remAcc.name)})` : 'Cuenta remunerada',
                ea: effEA,
                withholdingPct: wh,
                gross,
                tax,
                net,
                liquidityNote: 'Liquidez a la vista (disponible en cualquier momento).',
                taxRuleNote: `Retención aplicada: ${fmtPct(wh)} (regla configurada para cuentas remuneradas en Colombia; no se aplica 4% de CDT).`
            };
        }

        const wh = customWithholdingPct !== null ? customWithholdingPct : 4;
        if (eaRate <= 0) return null;
        const sim = typeof calculateCDTReturns === 'function'
            ? calculateCDTReturns({ capital, tasaEA: eaRate, plazoDias: days, baseDias: 360, retefuentePct: wh, periodicidad: 'vencimiento' })
            : (() => {
                const gross = r2(capital * (Math.pow(1 + eaRate / 100, days / 360) - 1));
                const tax = r2(gross * (wh / 100));
                return { rendimientoBruto: gross, retefuente: tax, rendimientoNeto: r2(gross - tax) };
            })();

        const isCdat = kind === 'cdat';
        return {
            kind: isCdat ? 'cdat' : 'cdt',
            label: isCdat ? 'CDAT' : 'CDT',
            ea: eaRate,
            withholdingPct: wh,
            gross: r2(sim.rendimientoBruto),
            tax: r2(sim.retefuente),
            net: r2(sim.rendimientoNeto),
            liquidityNote: isCdat
                ? `Capital inmovilizado ${plural(days, 'día', 'días')} sin endoso hasta vencimiento.`
                : `Capital inmovilizado ${plural(days, 'día', 'días')} (en CDT solo recuperable antes mediante cesión/endoso).`,
            taxRuleNote: `Retención aplicada: ${fmtPct(wh)} (tarifa estándar de renta fija para títulos CDT/CDAT en Colombia).`
        };
    };

    const buildLiquidityCheckLine = (ctx, capital) => {
        const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
        if (!safe) return '';
        const safeNow = r2(safe.safeToSpend || 0);
        const after = r2(safeNow - capital);
        if (after >= 0) {
            return `<br>• <b>Impacto en liquidez (Libre Seguro Hoy):</b> pasaría de ${fmt(safeNow)} a <strong style="color:var(--positive);">${fmt(after)}</strong> (cubre compromisos del ciclo).`;
        }
        return `<br>• <b>Alerta de liquidez:</b> tu Libre Seguro Hoy actual es ${fmt(safeNow)}; comprometer ${fmt(capital)} completos dejaría un déficit operativo de <strong style="color:var(--negative);">${fmt(Math.abs(after))}</strong> frente a tus compromisos del mes (evalúa usar solo el excedente libre).`;
    };

    // =========================================================================
    // 1. ARBITRAJE: INVERSION (CDT/CDAT/REMUNERADA) VS. ABONO A DEUDA/TARJETA
    // =========================================================================
    const resolveInvestVsDebtArbitrage = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        const mentionsInv = /\b(cdt|cdat|invertir|invierto|inversion|cuenta\s+remunerada|remunerada|bolsillo\s+remunerado)\b/.test(q);
        const mentionsDebt = /\b(tarjeta|tarjetas|deuda|deudas|credito|prestamo|abonar|abono|pagar\s+(?:mi|la)\s+(?:tarjeta|deuda))\b/.test(q);
        const isComparison = /\b(o\s+(?:abonar|abono|pagar|pago|invertir|invierto|meter|meto|dejar|dejo|ahorrar|ahorro)|vs\.?|versus|frente\s+a|me\s+conviene|que\s+conviene\s+mas|mejor)\b/.test(q);
        if (!mentionsInv || !mentionsDebt || !isComparison) return null;

        const liabs = getActiveLiabilities(ctx);
        if (liabs.length === 0) {
            return {
                title: 'No registras deudas activas para comparar',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Actualmente no tienes tarjetas ni préstamos con saldo pendiente, por lo que no hay costo de intereses contra el cual competir; puedes evaluar directamente opciones de ahorro o inversión.`,
                intentId: 'H-ARB-INV-DEBT'
            };
        }

        // Seleccionar deuda especifica mencionada o la de mayor tasa efectiva
        let targetDebt = null;
        if (ctx.entities?.cuentaOCard) {
            targetDebt = liabs.find((l) => l.id === String(ctx.entities.cuentaOCard.id)) || null;
        }
        if (!targetDebt) {
            const onlyCards = /\btarjetas?\b/.test(q) && !/\b(prestamo|credito\s+vehiculo|deudas?)\b/.test(q);
            const pool = onlyCards ? liabs.filter((l) => l.acc.category === 'credit_card') : liabs;
            const srcPool = pool.length > 0 ? pool : liabs;
            targetDebt = [...srcPool].sort((a, b) => b.mRate - a.mRate || b.bal - a.bal)[0];
        }

        if (!(targetDebt.mRate > 0)) {
            return {
                title: `Falta tasa de interés en ${esc(targetDebt.name)}`,
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Para comparar con precisión si conviene invertir o abonar a <b>${esc(targetDebt.name)}</b> (saldo ${fmt(targetDebt.bal)}), primero configura su tasa de interés (% E.A. o % M.V.) en Cuentas y Deudas. Sin tasa real no puedo declarar un ganador financiero.`,
                intentId: 'H-ARB-INV-DEBT',
                confidenceLevel: 'INSUFFICIENT_DATA',
                actions: [{ cmd: targetDebt.acc.category === 'credit_card' ? 'openCardsOverviewFlow' : 'openDebtsOverviewFlow', args: [], label: 'Configurar tasa', icon: 'card', variant: 'primary' }]
            };
        }

        const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
        const capital = ctx.extAmt > 0 ? r2(ctx.extAmt) : (safe && safe.safeToSpend > 0 ? r2(safe.safeToSpend) : 0);
        if (!(capital >= 10000)) {
            return {
                title: 'Indica el capital a comparar',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Dime qué monto quieres evaluar (ej. <i>"Tengo $ 2.000.000, ¿los meto a un CDT al 10,5 % E.A. o los abono a mi tarjeta?"</i>) para calcular la diferencia exacta en pesos.`,
                intentId: 'H-ARB-INV-DEBT',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const invKind = /\bremunerad/.test(q) ? 'remunerada' : (/\bcdat\b/.test(q) ? 'cdat' : 'cdt');
        const remSummary = typeof getRemuneratedPortfolioSummary === 'function' ? getRemuneratedPortfolioSummary(ctx.balances) : null;
        const bestRemAcc = remSummary?.items?.[0]?.account || null;

        const rateInfo = extractExplicitRateEA(ctx);
        const horizon = parseExplicitHorizonDays(ctx);
        const customWh = parseExplicitWithholdingPct(ctx.raw);

        let invRateEA = rateInfo.ea;
        let rateSource = rateInfo.explicit ? 'Tasa indicada por ti' : '';
        if (invRateEA <= 0 && invKind === 'remunerada' && bestRemAcc) {
            invRateEA = Number(bestRemAcc.remuneratedRateEA) || 0;
            rateSource = `Tasa configurada en ${cleanLbl(bestRemAcc.name)}`;
        }
        if (invRateEA <= 0) {
            return {
                title: 'Falta la tasa de la inversión',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Tu deuda <b>${esc(targetDebt.name)}</b> cuesta hoy <b>${fmtPct(targetDebt.ea)} E.A.</b> Indícame la tasa % E.A. del ${invKind.toUpperCase()} o cuenta remunerada que estás evaluando (ej. <i>"al 10,5 % E.A."</i>) para calcular la comparación exacta en pesos.`,
                intentId: 'H-ARB-INV-DEBT',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const invProj = calcInvestmentProjection(invKind, capital, invRateEA, horizon.days, customWh, bestRemAcc);
        const appliedToDebt = Math.min(capital, targetDebt.bal);
        const leftoverCash = Math.max(0, r2(capital - appliedToDebt));
        const leftoverInv = leftoverCash >= 10000
            ? calcInvestmentProjection(invKind, leftoverCash, invRateEA, horizon.days, customWh, bestRemAcc)
            : null;

        // Costo financiero evitado en la deuda en el mismo horizonte comparable
        const debtHorizonAvoided = r2(appliedToDebt * (Math.pow(1 + targetDebt.mRate, horizon.days / 30) - 1));
        const totalOptionBDebtBenefit = r2(debtHorizonAvoided + (leftoverInv ? leftoverInv.net : 0));

        // Tambien consultar ahorro real total en el plan de amortizacion si el motor oficial lo soporta
        let extraPlanNote = '';
        if ((targetDebt.acc.category === 'credit_card' || targetDebt.acc.debtType === 'revolving') && typeof simulateExtraPaymentCardOrRevolving === 'function') {
            const simExtra = simulateExtraPaymentCardOrRevolving(targetDebt.id, appliedToDebt, ctx.now);
            if (simExtra && simExtra.valid && simExtra.hasPromptInput && simExtra.termPlan?.interestSaved > 0) {
                extraPlanNote = `<br>• <b>Ahorro acumulado en tus cuotas actuales (motor rotativos):</b> ${fmt(simExtra.termPlan.interestSaved)} en intereses${simExtra.termPlan.monthsSaved > 0 ? ` y sales <b>${plural(simExtra.termPlan.monthsSaved, 'mes', 'meses')} antes</b>` : ''}.`;
            }
        }

        const diffPesos = r2(totalOptionBDebtBenefit - invProj.net);
        const debtWins = diffPesos > 0;
        const absDiff = Math.abs(diffPesos);
        const horizonLabel = horizon.explicit ? plural(horizon.days, 'día', 'días') : '12 meses (360 días, horizonte base)';
        const liqLine = buildLiquidityCheckLine(ctx, capital);
        const leftoverTxt = leftoverCash > 0 ? ` (liquidas el 100% de la deuda con ${fmt(appliedToDebt)} e inviertes el sobrante de ${fmt(leftoverCash)})` : '';
        const arbViz = globalThis.LumiAnalyticsCore?.renderCompareBarsSvg ? globalThis.LumiAnalyticsCore.renderCompareBarsSvg({ caption: 'Beneficio neto estimado (A vs. B)', items: [{ label: invProj.label, value: invProj.net, tone: debtWins ? 'muted' : 'positive' }, { label: `Abonar a ${targetDebt.name}`, value: totalOptionBDebtBenefit, tone: debtWins ? 'positive' : 'muted' }] }) : '';

        return {
            title: debtWins ? `Arbitraje: conviene más abonar a ${esc(targetDebt.name)}` : `Arbitraje: conviene más ${esc(invProj.label)}`,
            answer: `<span style="color:${debtWins ? 'var(--positive)' : 'var(--accent)'};">${SVG.chart}</span> <b>[Comparación A vs. B — horizonte ${esc(horizonLabel)}]</b> Evaluando <b>${fmt(capital)}</b>:<br><br>• <b>Opción A — ${esc(invProj.label)} (${fmtPct(invProj.ea)} E.A.):</b> rendimiento bruto ${fmt(invProj.gross)} − retención (${fmtPct(invProj.withholdingPct)}) ${fmt(invProj.tax)} = <strong style="color:var(--positive);">+${fmt(invProj.net)} netos</strong>.<br>• <b>Opción B — Abonar a ${esc(targetDebt.name)} (${fmtPct(targetDebt.ea)} E.A.):</b> evitas aprox. <strong style="color:var(--positive);">${fmt(totalOptionBDebtBenefit)}</strong> en intereses comparables a ${horizon.days} días${leftoverTxt}.${extraPlanNote}<br><br><b>Diferencia neta a favor de ${debtWins ? `abonar a ${esc(targetDebt.name)}` : esc(invProj.label)}:</b> <strong style="color:var(--positive);">+${fmt(absDiff)}</strong>.${liqLine}${arbViz}<br><small style="color:var(--text-muted);"><b>Supuestos y liquidez:</b> ${esc(invProj.taxRuleNote)} ${esc(invProj.liquidityNote)} En deuda se compara contra el costo efectivo configurado de ${esc(targetDebt.name)} (asumiendo saldo financiado con intereses).</small>`,
            intentId: 'H-ARB-INV-DEBT',
            copilotMeta: { family: 'simulacion', inheritableEntities: ['monto', 'cuentaOCard', 'tasa', 'plazoDias'] },
            quickOptions: ['¿De dónde salió ese número?', '¿Conviene reducir plazo o reducir cuota?'],
            actions: [
                { cmd: 'openDebtPlannerFlow', args: [], label: 'Plan de deudas', icon: 'scale', variant: 'primary' },
                { cmd: 'openCdtPortfolioFlow', args: [], label: 'Simular CDT', icon: 'trending-up', variant: 'secondary' }
            ],
            provenance: {
                epistemicClass: 'Comparación matemática con supuestos explícitos',
                sourceFunctions: [invKind === 'remunerada' ? 'calculateRemuneratedAccountProjection' : 'calculateCDTReturns', 'simulateExtraPaymentCardOrRevolving', 'computeSafeToSpendToday'],
                period: horizonLabel,
                filters: [`Capital: ${capital}`, `Deuda: ${targetDebt.name}`],
                exclusions: [],
                assumptions: [invProj.taxRuleNote, `Tasa deuda ${targetDebt.name}: ${targetDebt.ea}% E.A.`, rateSource || `Tasa inversión: ${invProj.ea}% E.A.`],
                limitations: ['Si la compra de tarjeta está a 1 cuota o 0% interés, el ahorro financiero sería $0 y conviene invertir.']
            }
        };
    };

    // =========================================================================
    // 2. ARBITRAJE: CDT / CDAT VS. CUENTA REMUNERADA
    // =========================================================================
    const resolveCdtVsRemunerada = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!(/\b(cdt|cdat)\b/.test(q) && /\b(remunerada|remuneradas|cuenta\s+de\s+ahorros?)\b/.test(q))) return null;
        if (!/\b(o\b|vs\.?|versus|frente\s+a|conviene|mejor|compar)/.test(q)) return null;

        const remSummary = typeof getRemuneratedPortfolioSummary === 'function' ? getRemuneratedPortfolioSummary(ctx.balances) : null;
        const bestRem = remSummary?.items?.[0] || null;
        const capital = ctx.extAmt > 0 ? r2(ctx.extAmt) : (bestRem?.balance > 0 ? r2(bestRem.balance) : 1000000);
        const capitalAssumed = !(ctx.extAmt > 0) && !(bestRem?.balance > 0);
        const rateInfo = extractExplicitRateEA(ctx);
        const cdtEA = rateInfo.explicit ? rateInfo.ea : 10.5;
        const remEA = bestRem?.rateEA > 0 ? bestRem.rateEA : 0;

        if (remEA <= 0) {
            return {
                title: 'Falta tasa de cuenta remunerada',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> No tienes una cuenta remunerada con tasa % E.A. configurada en Lumen para compararla contra un CDT. Actívala en <b>Cuentas y Liquidez</b> para medir la diferencia neta real (4% retención CDT vs. 7% cuenta remunerada).`,
                intentId: 'H-ARB-CDT-REM',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const horizon = parseExplicitHorizonDays(ctx);
        const projCdt = calcInvestmentProjection(/\bcdat\b/.test(q) ? 'cdat' : 'cdt', capital, cdtEA, horizon.days, null, null);
        const projRem = calcInvestmentProjection('remunerada', capital, remEA, horizon.days, null, bestRem.account);
        const diff = r2(projCdt.net - projRem.net);
        const cdtWins = diff > 0;
        const horizonLbl = horizon.explicit ? plural(horizon.days, 'día', 'días') : '12 meses (360 días)';
        const cdtRemViz = globalThis.LumiAnalyticsCore?.renderCompareBarsSvg ? globalThis.LumiAnalyticsCore.renderCompareBarsSvg({ caption: 'Rendimiento neto comparado', items: [{ label: projCdt.label, value: projCdt.net, tone: cdtWins ? 'positive' : 'muted' }, { label: cleanLbl(bestRem.account.name), value: projRem.net, tone: cdtWins ? 'muted' : 'positive' }] }) : '';

        return {
            title: cdtWins ? `Por rendimiento neto gana ${projCdt.label}` : `Por rendimiento neto y liquidez gana ${cleanLbl(bestRem.account.name)}`,
            answer: `<span style="color:var(--accent);">${SVG.chart}</span> <b>[Comparación ${projCdt.label} vs. Cuenta Remunerada — ${esc(horizonLbl)}]</b> Sobre <b>${fmt(capital)}</b>${capitalAssumed ? ' <i>(monto base referencial)</i>' : ''}:<br><br>• <b>${projCdt.label} (${fmtPct(projCdt.ea)} E.A., ret. ${fmtPct(projCdt.withholdingPct)}):</b> <strong style="color:var(--positive);">+${fmt(projCdt.net)} netos</strong> (retención ${fmt(projCdt.tax)}).<br>• <b>${esc(cleanLbl(bestRem.account.name))} (${fmtPct(projRem.ea)} E.A., ret. ${fmtPct(projRem.withholdingPct)}):</b> <strong style="color:var(--positive);">+${fmt(projRem.net)} netos</strong> (retención ${fmt(projRem.tax)}).<br><br><b>Diferencia neta:</b> <b>${fmt(Math.abs(diff))}</b> a favor de <b>${cdtWins ? projCdt.label : esc(cleanLbl(bestRem.account.name))}</b>.${cdtRemViz}<small style="color:var(--text-muted);">${esc(projCdt.liquidityNote)} En cambio, tu cuenta remunerada mantiene liquidez inmediata (tasa variable sujeta a cambios del banco).</small>`,
            intentId: 'H-ARB-CDT-REM',
            copilotMeta: { family: 'simulacion', inheritableEntities: ['monto', 'tasa', 'plazoDias'] },
            provenance: {
                epistemicClass: 'Comparación matemática con supuestos explícitos',
                sourceFunctions: ['calculateCDTReturns', 'calculateRemuneratedAccountProjection'],
                period: horizonLbl,
                filters: [`Capital: ${capital}`],
                exclusions: [],
                assumptions: [projCdt.taxRuleNote, projRem.taxRuleNote, rateInfo.explicit ? 'Tasa CDT indicada por ti.' : 'Tasa CDT referencial 10,5% E.A.'],
                limitations: ['La tasa de cuenta remunerada es variable; la del CDT es fija durante el plazo pactado.']
            }
        };
    };

    // =========================================================================
    // 3. ARBITRAJE: REDUCIR PLAZO VS. REDUCIR CUOTA EN ABONO EXTRA
    // =========================================================================
    const resolveTermVsQuotaArbitrage = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!(/\breducir\s+plazo\b/.test(q) && /\breducir\s+cuota\b/.test(q)) &&
            !/\b(?:plazo\s+o\s+(?:reducir\s+)?cuota|cuota\s+o\s+(?:reducir\s+)?plazo|abono\s+a\s+capital\s+(?:frente\s+a|vs\.?)\s+reduccion\s+de\s+cuota)\b/.test(q)) {
            return null;
        }
        const liabs = getActiveLiabilities(ctx);
        if (liabs.length === 0) return null;

        let target = ctx.entities?.cuentaOCard
            ? liabs.find((l) => l.id === String(ctx.entities.cuentaOCard.id))
            : null;
        if (!target) target = [...liabs].sort((a, b) => b.mRate - a.mRate || b.bal - a.bal)[0];

        const extra = ctx.extAmt > 0 ? r2(ctx.extAmt) : Math.min(target.bal, Math.max(100000, r2(target.bal * 0.25)));
        const extraAssumed = !(ctx.extAmt > 0);

        if ((target.acc.category === 'credit_card' || target.acc.debtType === 'revolving') && typeof simulateExtraPaymentCardOrRevolving === 'function') {
            const sim = simulateExtraPaymentCardOrRevolving(target.id, extra, ctx.now);
            if (sim && sim.valid && sim.hasPromptInput) {
                const extraSavedByTerm = Math.max(0, r2(sim.termPlan.interestSaved - sim.quotaPlan.interestSaved));
                return {
                    title: `Reducir plazo vs. cuota en ${esc(target.name)}`,
                    answer: `<span style="color:var(--accent);">${SVG.chart}</span> <b>[Simulación sobre ${esc(target.name)}]</b> Aplicando un abono extra de <b>${fmt(extra)}</b>${extraAssumed ? ' <i>(25% referencial de tu saldo)</i>' : ''}:<br><br>• <b>Opción A — Reducir plazo:</b> ahorras <strong style="color:var(--positive);">${fmt(sim.termPlan.interestSaved)}</strong> en intereses y terminas <b>${plural(sim.termPlan.monthsSaved, 'mes', 'meses')} antes</b> (${sim.termPlan.months} vs. ${sim.basePlan.months}).<br>• <b>Opción B — Reducir cuota:</b> bajas tu cuota en <strong style="color:var(--positive);">${fmt(sim.quotaPlan.quotaSavedMonthly)}/mes</strong> (queda en ${fmt(sim.quotaPlan.monthlyQuota)}) y ahorras ${fmt(sim.quotaPlan.interestSaved)} en intereses.<br><br><b>Conclusión:</b> Reducir plazo ahorra <b>${fmt(extraSavedByTerm)} adicionales</b> en intereses totales; reducir cuota conviene solo si hoy necesitas liberar <b>${fmt(sim.quotaPlan.quotaSavedMonthly)}/mes</b> de flujo de caja.`,
                    intentId: 'H-ARB-TERM-QUOTA',
                    copilotMeta: { family: 'simulacion', inheritableEntities: ['monto', 'cuentaOCard'] },
                    provenance: {
                        epistemicClass: 'Cálculo sobre tus registros (amortización)',
                        sourceFunctions: ['simulateExtraPaymentCardOrRevolving'],
                        period: ctx.monthId,
                        filters: [`Producto: ${target.name}`, `Abono: ${extra}`],
                        exclusions: [],
                        assumptions: [extraAssumed ? 'Abono referencial del 25% del saldo al no indicarse monto.' : 'Abono indicado por ti.'],
                        limitations: ['Al pagar en el banco debes solicitar expresamente la modalidad elegida.']
                    }
                };
            }
        }
        return null;
    };

    // =========================================================================
    // 4. ARBITRAJE: COMPRA DE CONTADO VS. FINANCIADA A CUOTAS
    // =========================================================================
    const resolveCashVsInstallments = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!(/\b(de\s+contado|en\s+efectivo)\b/.test(q) && /\b(cuotas?|financiad[ao]|diferir|credito)\b/.test(q))) return null;
        const amt = r2(ctx.extAmt || 0);
        if (!(amt >= 10000)) return null;

        const months = Math.max(2, Math.min(72, Number(ctx.entities?.cuotas) || 12));
        const cards = (ctx.data?.customAccounts || []).filter((a) => a.category === 'credit_card');
        const refCard = (ctx.entities?.cuentaOCard ? cards.find((c) => String(c.id) === String(ctx.entities.cuentaOCard.id)) : null) ||
            cards.find((c) => parseFloat(c.rate) > 0) || cards[0] || null;
        const customRate = ctx.entities?.tasa?.valor > 0 ? ctx.entities.tasa : null;
        const effRate = customRate ? customRate.valor : (parseFloat(refCard?.rate || 0) || 2.2);
        const effType = customRate ? (customRate.tipo === 'annual' ? 'annual' : 'monthly') : (String(refCard?.rateType || 'monthly').toLowerCase() === 'annual' ? 'annual' : 'monthly');
        const isZero = Boolean(ctx.entities?.sinInteres || (refCard && Number(refCard.zeroInterestMax) >= months));

        const amort = (!isZero && typeof calculateAmortization === 'function')
            ? calculateAmortization(amt, months, effRate, effType)
            : { payment: r2(amt / months), totalInterest: 0, totalWithInterest: amt };

        const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(ctx.monthId, ctx.snap) : null;
        const safeNow = safe ? r2(safe.safeToSpend) : 0;
        const cashFits = safeNow >= amt;
        const remSummary = typeof getRemuneratedPortfolioSummary === 'function' ? getRemuneratedPortfolioSummary(ctx.balances) : null;
        let oppCostLine = '';
        if (isZero && remSummary && remSummary.avgRateEA > 0) {
            const approxOppGain = r2(amt * (remSummary.avgRateEA / 100) * (months / 24) * 0.93);
            oppCostLine = `<br>• <b>Costo de oportunidad:</b> al ser 0% interés, diferirlo mientras el capital rinde en tu cuenta remunerada (${fmtPct(remSummary.avgRateEA)} E.A.) puede dejarte ~<b>${fmt(approxOppGain)}</b> netos adicionales.`;
        }

        const verdict = isZero
            ? 'Al ser 0% interés, financiarlo conserva tu liquidez sin sobrecosto financiero.'
            : (cashFits
                ? `Pagar de contado te ahorra <strong style="color:var(--positive);">${fmt(amort.totalInterest)}</strong> en intereses y cabe dentro de tu Libre Seguro Hoy (${fmt(safeNow)}).`
                : `Aunque financiar cuesta <strong style="color:var(--negative);">${fmt(amort.totalInterest)}</strong> en intereses, tu Libre Seguro Hoy actual (${fmt(safeNow)}) no cubre ${fmt(amt)} de contado sin afectar compromisos del mes.`);

        return {
            title: `Contado vs. ${plural(months, 'cuota', 'cuotas')} (${fmtPlain(amt)})`,
            answer: `<span style="color:var(--accent);">${SVG.chart}</span> <b>[Comparación de compra]</b><br><br>• <b>Opción A — De contado:</b> pagas exactamente <b>${fmt(amt)}</b> ($0 intereses). Tu Libre Seguro Hoy pasaría de ${fmt(safeNow)} a <strong style="color:${cashFits ? 'var(--positive)' : 'var(--negative)'};">${fmt(r2(safeNow - amt))}</strong>.<br>• <b>Opción B — A ${plural(months, 'cuota', 'cuotas')}:</b> cuota mensual de <b>${fmt(amort.payment)}</b>, total a pagar <b>${fmt(amort.totalWithInterest)}</b> (intereses: <strong style="color:${amort.totalInterest > 0 ? 'var(--negative)' : 'var(--positive)'};">${fmt(amort.totalInterest)}</strong>).${oppCostLine}<br><br><b>Lectura:</b> ${verdict}`,
            intentId: 'H-ARB-CASH-FINANCE',
            copilotMeta: { family: 'simulacion', inheritableEntities: ['monto', 'cuotas', 'cuentaOCard'] },
            provenance: {
                epistemicClass: 'Comparación matemática con supuestos explícitos',
                sourceFunctions: ['calculateAmortization', 'computeSafeToSpendToday'],
                period: `${months} meses`,
                filters: [`Monto: ${amt}`],
                exclusions: [],
                assumptions: [isZero ? 'Tasa 0% interés.' : `Tasa aplicada: ${effRate}% ${effType === 'annual' ? 'E.A.' : 'M.V.'}`],
                limitations: ['No incluye posibles descuentos por pago en efectivo ni seguros bancarios externos.']
            }
        };
    };

    // =========================================================================
    // 5. ARBITRAJE: QUE DEUDA PAGAR PRIMERO (DEUDA A VS. DEUDA B)
    // =========================================================================
    const resolveDebtVsDebt = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!/\b(que\s+(?:deuda|tarjeta|credito)?\s*(?:me\s+conviene\s+)?pagar\s+primero|cual\s+(?:pago|pagar|abono)\s+primero|entre\s+.+\s+y\s+.+\s+(?:cual|que))\b/.test(q)) {
            return null;
        }
        const liabs = getActiveLiabilities(ctx);
        if (liabs.length < 2) return null;

        // Detectar si el usuario nombro dos obligaciones concretas
        const mentioned = liabs.filter((l) => {
            const tokens = norm(l.name).split(/\s+/).filter((w) => w.length >= 3 && !['tarjeta', 'credito', 'prestamo', 'banco'].includes(w));
            return tokens.some((tk) => q.includes(tk));
        });
        const pool = mentioned.length >= 2 ? mentioned : liabs;
        const byRate = [...pool].sort((a, b) => b.mRate - a.mRate || b.bal - a.bal);
        const bySmall = [...pool].sort((a, b) => a.bal - b.bal || b.mRate - a.mRate);
        const topAvalanche = byRate[0];
        const topSnowball = bySmall[0];

        if (!(topAvalanche.mRate > 0)) {
            return {
                title: 'Falta registrar tasas en tus deudas',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Ninguna de las obligaciones comparadas tiene tasa configurada. Por saldo menor (Bola de Nieve), la más rápida de cancelar es <b>${esc(topSnowball.name)}</b> (${fmt(topSnowball.bal)}).`,
                intentId: 'H-ARB-DEBT-VS-DEBT',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        const rows = byRate.slice(0, 3).map((d, i) => {
            const costPer100k = r2(100000 * (Math.pow(1 + d.mRate, 12) - 1));
            return `${i + 1}. <b>${esc(d.name)}</b>: tasa <b>${fmtPct(d.ea)} E.A.</b> • saldo ${fmt(d.bal)} (${fmt(costPer100k)}/año por cada $ 100.000)`;
        }).join('<br>');

        const sameWinner = topAvalanche.id === topSnowball.id;
        const summary = sameWinner
            ? `<b>${esc(topAvalanche.name)}</b> gana en ambos criterios: es la más costosa (${fmtPct(topAvalanche.ea)} E.A.) y además la de menor saldo (${fmt(topAvalanche.bal)}).`
            : `Para <b>ahorrar más dinero en intereses (Avalancha)</b>, prioriza <b>${esc(topAvalanche.name)}</b> (${fmtPct(topAvalanche.ea)} E.A.). Si prefieres <b>liberar una cuota rápido (Bola de Nieve)</b>, cancela primero <b>${esc(topSnowball.name)}</b> (${fmt(topSnowball.bal)}).`;

        return {
            title: `Prioridad de pago: ${esc(topAvalanche.name)}`,
            answer: `<span style="color:var(--accent);">${SVG.chart}</span> <b>[Comparación de obligaciones activas]</b><br><br>${rows}<br><br>${summary}`,
            intentId: 'H-ARB-DEBT-VS-DEBT',
            copilotMeta: { family: 'deudas', inheritableEntities: ['cuentaOCard'] },
            actions: [{ cmd: 'openDebtPlannerFlow', args: [], label: 'Abrir planificador', icon: 'scale', variant: 'primary' }],
            provenance: {
                epistemicClass: 'Cálculo sobre tus registros',
                sourceFunctions: ['LumiDecisionsCore.resolveDebtVsDebt'],
                period: ctx.monthId,
                filters: pool.map((p) => p.name),
                exclusions: [],
                assumptions: ['Tasas mensuales convertidas a E.A. para comparación homogénea.'],
                limitations: []
            }
        };
    };

    // =========================================================================
    // 6. ESCENARIOS ACUMULABLES EN RAM (STACK MULTI-TURNO + COMPARACION + DESCARTE)
    // =========================================================================
    const resolveAccumulableScenario = (ctx, SVG) => {
        const mem = globalThis.LumiMemoryCore;
        if (!mem) return null;
        const q = ctx.canonicalQ || ctx.q;

        // 6A. Descartar o reiniciar escenario hipotetico
        if (/\b(descarta(?:r)?|borra(?:r)?|reinicia(?:r)?|limpia(?:r)?|cancela(?:r)?)\s+(?:el\s+|este\s+|mi\s+)?(?:escenario|simulacion)\b/.test(q)) {
            const had = mem.getActiveScenario();
            mem.clearScenarios();
            return {
                title: had ? 'Escenario hipotético descartado' : 'Sin escenarios activos',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> ${had ? `Se descartó el escenario <code>${esc(had.id)}</code> (${plural(had.layers.length, 'ajuste', 'ajustes')}). Tus datos reales nunca fueron modificados.` : 'No tenías ningún escenario hipotético activo en memoria.'}`,
                intentId: 'H-SCENARIO-DISCARD'
            };
        }

        // 6B. Listar o comparar escenarios en memoria
        if (/\b(compara(?:r)?|muestra|lista|ver)\s+(?:mis\s+|los\s+)?escenarios\b/.test(q)) {
            const list = mem.listScenarios();
            if (list.length === 0) {
                return {
                    title: 'Sin escenarios guardados en sesión',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Aún no has creado escenarios hipotéticos en esta conversación. Prueba con <i>"¿Qué pasa si reduzco entretenimiento un 20 %?"</i>.`,
                    intentId: 'H-SCENARIO-LIST'
                };
            }
            const rows = list.map((s) => `• <b>${esc(s.id)}</b> (${s.horizonMonths}m): flujo liberado <b>${fmt(s.totalMonthlyDelta)}/mes</b> — ${esc(s.labels.join(' + '))}`).join('<br>');
            return {
                title: `Escenarios activos en memoria (${list.length})`,
                answer: `<span style="color:var(--accent);">${SVG.chart}</span> <b>[Historial de simulaciones en RAM]</b><br><br>${rows}`,
                intentId: 'H-SCENARIO-LIST',
                quickOptions: ['Descarta el escenario']
            };
        }

        const activeSc = mem.getActiveScenario();
        if (!activeSc) return null;

        // 6C. Encadenar abono del ahorro del escenario a una deuda/tarjeta ("?Y si adem?s utilizo ese ahorro para abonar a la Visa?")
        const isChainToDebt = /\b(?:y\s+si\s+ademas|ademas|tambien|si\s+(?:uso|utilizo|destino|abono|meto)\s+(?:ese\s+ahorro|eso|esa\s+plata|ese\s+dinero))\b/.test(q) &&
            /\b(abonar|abono|pagar|tarjeta|deuda|credito|visa|mastercard|la\s+mas\s+costosa)\b/.test(q);

        if (isChainToDebt && activeSc.totalMonthlyDelta > 0) {
            const liabs = getActiveLiabilities(ctx);
            let targetDebt = ctx.entities?.cuentaOCard
                ? liabs.find((l) => l.id === String(ctx.entities.cuentaOCard.id))
                : null;
            if (!targetDebt && liabs.length > 0) {
                targetDebt = [...liabs].sort((a, b) => b.mRate - a.mRate || b.bal - a.bal)[0];
            }
            if (!targetDebt) {
                return {
                    title: 'Sin deuda activa para aplicar el ahorro',
                    answer: `<span style="color:var(--positive);">${SVG.ok}</span> Conservo tu escenario de <b>${fmt(activeSc.totalMonthlyDelta)}/mes</b>, pero no tienes tarjetas ni préstamos con saldo activo; podrías destinarlo a ahorro o inversión.`,
                    intentId: 'H-SCENARIO-CHAIN'
                };
            }

            const monthlyExtra = r2(activeSc.totalMonthlyDelta);
            const updatedSc = mem.pushScenarioLayer({
                kind: 'redirect_to_debt',
                label: `Abonar ahorro (${fmt(monthlyExtra).replace(/<[^>]+>/g, '')}/mes) a ${targetDebt.name}`,
                monthlyDelta: 0,
                targetAccountId: targetDebt.id,
                horizonMonths: activeSc.horizonMonths || 12
            }, true);

            const baseSim = typeof computeDebtPlannerSimulation === 'function'
                ? computeDebtPlannerSimulation({ monthId: ctx.monthId, strategy: 'avalanche', extraMonthly: 0, primaMode: 'none' })
                : null;
            const accelSim = typeof computeDebtPlannerSimulation === 'function'
                ? computeDebtPlannerSimulation({ monthId: ctx.monthId, strategy: 'avalanche', extraMonthly: monthlyExtra, primaMode: 'none' })
                : null;

            let debtImpactBlock = '';
            if (baseSim?.optRes && accelSim?.optRes && !baseSim.optRes.isUnpayable && !accelSim.optRes.isUnpayable) {
                const mSaved = Math.max(0, baseSim.optRes.months - accelSim.optRes.months);
                const iSaved = Math.max(0, r2(baseSim.optRes.interest - accelSim.optRes.interest));
                debtImpactBlock = `<br>• <b>Impacto en tu plan de deudas (Avalancha):</b> ahorras <strong style="color:var(--positive);">${fmt(iSaved)}</strong> en intereses totales${mSaved > 0 ? ` y recortas <b>${plural(mSaved, 'mes', 'meses')}</b> del plazo` : ''}.`;
            } else if (targetDebt.mRate > 0) {
                const yearlyAvoided = r2(monthlyExtra * 6 * targetDebt.mRate * 12);
                debtImpactBlock = `<br>• <b>Ahorro estimado sobre ${esc(targetDebt.name)} (${fmtPct(targetDebt.ea)} E.A.):</b> cada mes reduces capital en ${fmt(monthlyExtra)} adicionales (efecto estimado ~${fmt(yearlyAvoided)} menos en intereses al año).`;
            }

            const layersTxt = updatedSc.layers.map((l, idx) => `${idx + 1}. ${esc(l.label)}`).join('<br>');
            return {
                title: `Escenario combinado (${esc(updatedSc.id)})`,
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> <b>[Simulación acumulable en RAM — sin modificar registros]</b><br>Integré ambos ajustes en un solo escenario:<br><br>${layersTxt}<br><br>• <b>Excedente mensual redirigido a ${esc(targetDebt.name)}:</b> <b>${fmt(monthlyExtra)}/mes</b>${debtImpactBlock}`,
                intentId: 'H-SCENARIO-CHAIN',
                copilotMeta: { family: 'simulacion', inheritableEntities: ['cuentaOCard', 'monto'] },
                quickOptions: ['¿Y si lo hago durante seis meses?', 'Compara mis escenarios', 'Descarta el escenario'],
                provenance: {
                    epistemicClass: 'Supuestos hipotéticos (escenario acumulable)',
                    sourceFunctions: ['LumiMemoryCore.pushScenarioLayer', 'computeDebtPlannerSimulation'],
                    period: `${updatedSc.horizonMonths} meses`,
                    filters: [`Escenario: ${updatedSc.id}`, `Destino: ${targetDebt.name}`],
                    exclusions: [],
                    assumptions: updatedSc.layers.map((l) => l.label),
                    limitations: ['Simulación volátil en memoria RAM; no genera abonos ni modifica presupuestos reales.']
                }
            };
        }

        // 6D. Ampliar horizonte temporal del escenario acumulado ("?Y si lo hago durante seis meses?")
        const horizonMatch = q.match(/\b(?:y\s+si\s+lo\s+hago\s+|manteniendo(?:lo)?\s+|sosteniendo(?:lo)?\s+)?(?:durante|por|en)\s+(\d{1,2}|un|uno|dos|tres|cuatro|cinco|seis|nueve|doce|dieciocho|veinticuatro)\s+(mes|meses|ano|anos)\b/);
        if (horizonMatch && ctx.qTokens.length <= 12) {
            const wMap = { un: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, nueve: 9, doce: 12, dieciocho: 18, veinticuatro: 24 };
            const qty = wMap[horizonMatch[1]] || parseInt(horizonMatch[1], 10) || 6;
            const nMonths = Math.max(1, Math.min(60, horizonMatch[2].startsWith('ano') ? qty * 12 : qty));

            const updatedSc = mem.pushScenarioLayer({
                kind: 'extend_horizon',
                label: `Sostener escenario durante ${plural(nMonths, 'mes', 'meses')}`,
                monthlyDelta: 0,
                horizonMonths: nMonths
            }, true);

            const monthlyFlow = Math.max(0, r2(updatedSc.totalMonthlyDelta));
            const totalInjected = r2(monthlyFlow * nMonths);
            const debtLayer = [...updatedSc.layers].reverse().find((l) => l.targetAccountId);
            const targetDebt = debtLayer ? getActiveLiabilities(ctx).find((d) => d.id === debtLayer.targetAccountId) : null;

            let debtProjectionLine = '';
            if (targetDebt) {
                const capReduced = Math.min(targetDebt.bal, totalInjected);
                const estIntAvoided = targetDebt.mRate > 0 ? r2(capReduced * targetDebt.mRate * ((nMonths + 1) / 2)) : 0;
                const remBalEst = Math.max(0, r2(targetDebt.bal - capReduced));
                debtProjectionLine = `<br>• <b>Capital adicional amortizado en ${esc(targetDebt.name)}:</b> <strong style="color:var(--positive);">${fmt(capReduced)}</strong> (saldo proyectado bajaría hacia ${fmt(remBalEst)})` +
                    (estIntAvoided > 0 ? `<br>• <b>Intereses evitados estimados en el periodo:</b> <strong style="color:var(--positive);">~${fmt(estIntAvoided)}</strong>` : '');
            }

            return {
                title: `Proyección a ${plural(nMonths, 'mes', 'meses')} (${esc(updatedSc.id)})`,
                answer: `<span style="color:var(--positive);">${SVG.chart}</span> <b>[Simulación acumulable — ${plural(updatedSc.layers.length, 'capa activa', 'capas activas')}]</b><br>Manteniendo tus ajustes (${fmt(monthlyFlow)}/mes) durante <b>${plural(nMonths, 'mes', 'meses')}</b>:<br><br>• <b>Flujo total acumulado liberado:</b> <strong style="color:var(--positive);">${fmt(totalInjected)}</strong>${debtProjectionLine}`,
                intentId: 'H-SCENARIO-HORIZON',
                copilotMeta: { family: 'simulacion', inheritableEntities: ['cuentaOCard'] },
                quickOptions: ['Compara mis escenarios', '¿De dónde salió ese número?', 'Descarta el escenario'],
                provenance: {
                    epistemicClass: 'Supuestos hipotéticos (proyección acumulable)',
                    sourceFunctions: ['LumiMemoryCore.pushScenarioLayer'],
                    period: `${nMonths} meses`,
                    filters: [`Escenario: ${updatedSc.id}`],
                    exclusions: [],
                    assumptions: updatedSc.layers.map((l) => l.label),
                    limitations: ['Proyección lineal de aportes mensuales constantes; no modifica cuentas reales.']
                }
            };
        }

        return null;
    };

    // =========================================================================
    // 7. SIMULADOR CONVERSACIONAL DE PERFIL CREDITICIO ESTIMADO (150-950)
    // =========================================================================
    const CREDIT_SIM_RE = /\b(?:(?:que\s+pasaria|que\s+impacto|cuantos\s+puntos|como\s+(?:cambia|mejora|sube|subiria|mejoraria))\b.*\b(?:puntaje|perfil\s+crediticio|score)|(?:puntaje|perfil\s+crediticio|score)\b.*\b(?:utilizacion|30\s*%|abono|abonar|pagar\s+mi\s+deuda|consolidar|mejorar\s+primero|que\s+factores|afectando)|que\s+deberia\s+mejorar\s+primero\s+(?:en\s+mi\s+)?(?:perfil|puntaje)\s+crediticio)\b/;

    const resolveCreditScoreSimulation = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!CREDIT_SIM_RE.test(q)) return null;
        if (typeof evaluateEstimatedCreditScore !== 'function' || typeof simulateCreditScoreScenario !== 'function') return null;

        const base = evaluateEstimatedCreditScore(ctx.now);
        if (!base || !base.hasData) {
            return {
                title: 'Sin obligaciones para estimar perfil crediticio',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> No registras tarjetas de crédito ni préstamos activos para estimar tu perfil crediticio local (escala educativa 150–950).`,
                intentId: 'H-CREDIT-SCORE-SIM',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        // Subcaso A: Que factores afectan o que mejorar primero (sin simulacion de pago)
        const isPlanOrFactors = /\b(que\s+factores|afectando|que\s+deberia\s+mejorar\s+primero)\b/.test(q) && !/\b(si\s+|30\s*%|abono|abonar|pagar\s+mi\s+deuda)\b/.test(q);
        if (isPlanOrFactors) {
            const plan = typeof buildCreditScorePlan === 'function' ? buildCreditScorePlan(base) : [];
            const weakFactors = [...(base.factors || [])].sort((a, b) => a.score100 - b.score100).slice(0, 3);
            const factorLines = weakFactors.map((f) => `• <b>${esc(f.label)}:</b> ${f.score100}/100 — ${esc(f.detail || '')}`).join('<br>');
            const planLines = plan.length > 0
                ? '<br><br><b>Prioridades sugeridas por el motor:</b><br>' + plan.slice(0, 2).map((p, i) => `${i + 1}. <b>${esc(p.title)}</b>: ${esc(p.detail)}`).join('<br>')
                : '';

            return {
                title: `Perfil crediticio estimado: ${base.centerScore} (${esc(base.band?.label || '')})`,
                answer: `<span style="color:var(--accent);">${SVG.chart}</span> Tu estimación actual es <b>${base.centerScore}</b> (rango ${base.minScore}–${base.maxScore}, completitud ${base.completenessPct}%). Factores con mayor margen de mejora:<br><br>${factorLines}${planLines}<br><br>` +
                    `<small style="color:var(--text-muted);">Estimación educativa local de Lumen (150–950). No es un puntaje oficial de DataCrédito ni TransUnion y no garantiza aprobación bancaria.</small>`,
                intentId: 'H-CREDIT-SCORE-SIM',
                actions: [{ cmd: 'openCreditScoreFlow', args: [], label: 'Abrir Mi puntaje', icon: 'shield', variant: 'primary' }],
                provenance: {
                    epistemicClass: 'Estimación educativa sobre datos reales',
                    sourceFunctions: ['evaluateEstimatedCreditScore', 'buildCreditScorePlan'],
                    period: ctx.monthId,
                    filters: [],
                    exclusions: [],
                    assumptions: ['Basado en utilización rotativa, carga de cuotas, antigüedad observable y mezcla de productos.'],
                    limitations: ['No consulta centrales de riesgo externas ni historial bancario fuera de Lumen.']
                }
            };
        }

        // Subcaso B: Simulacion puntual (bajar utilizacion a X%, abonar monto o liquidar deuda mas costosa)
        let extraPay = 0;
        let simLabel = '';
        const pctTargetMatch = String(ctx.raw || '').match(/\bal\s+(\d{1,2})\s*%/i);
        if (pctTargetMatch || /\b30\s*%|utilizacion\b/.test(q)) {
            const targetPct = pctTargetMatch ? Math.max(0, Math.min(90, parseInt(pctTargetMatch[1], 10))) : 30;
            const lim = Number(base.metrics?.totalRevolvingLimit || 0);
            const debt = Number(base.metrics?.totalRevolvingDebtWithLimit || 0);
            if (!(lim > 0)) {
                return {
                    title: 'Falta cupo total en tarjetas',
                    answer: `<span style="color:var(--accent);">${SVG.info}</span> Para simular reducción de utilización al ${targetPct}%, primero configura el cupo total de tus tarjetas en Cuentas y Deudas.`,
                    intentId: 'H-CREDIT-SCORE-SIM',
                    confidenceLevel: 'INSUFFICIENT_DATA'
                };
            }
            const targetDebt = r2(lim * (targetPct / 100));
            extraPay = Math.max(0, r2(debt - targetDebt));
            simLabel = `Bajar utilización rotativa al ${targetPct}% (abono de ${fmtPlain(extraPay)})`;
        } else if (ctx.extAmt > 0) {
            extraPay = r2(ctx.extAmt);
            simLabel = `Abonar ${fmtPlain(extraPay)} a tarjetas/rotativos`;
        } else if (/\bdeuda\s+mas\s+costosa\b/.test(q)) {
            const liabs = getActiveLiabilities(ctx);
            const top = [...liabs].sort((a, b) => b.mRate - a.mRate || b.bal - a.bal)[0];
            if (top) {
                extraPay = top.bal;
                simLabel = `Liquidar ${top.name} (${fmtPlain(top.bal)})`;
            }
        }

        if (!(extraPay > 0)) {
            return {
                title: 'Tu utilización ya cumple el objetivo',
                answer: `<span style="color:var(--positive);">${SVG.ok}</span> Tu utilización rotativa actual es <b>${fmtPct(base.metrics?.utilPct || 0)}</b> y tu estimación actual es <b>${base.centerScore}/950</b>; no requiere abono adicional para alcanzar esa meta.`,
                intentId: 'H-CREDIT-SCORE-SIM'
            };
        }

        const sim = simulateCreditScoreScenario({ extraCardPayment: extraPay, refDate: ctx.now, baselineOverride: base });
        if (!sim || !sim.valid) return null;

        const delta = sim.deltaCenter || 0;
        const deltaTxt = delta > 0 ? `+${delta} pts estimados` : (delta < 0 ? `${delta} pts estimados` : 'sin cambio significativo');
        const viz = globalThis.LumiAnalyticsCore?.renderCompareBarsSvg
            ? globalThis.LumiAnalyticsCore.renderCompareBarsSvg({
                caption: 'Perfil crediticio estimado (escala 150-950)',
                items: [
                    { label: 'Estimación actual', value: base.centerScore, formattedValue: `${base.centerScore} / 950`, tone: 'muted' },
                    { label: 'Escenario simulado', value: sim.simulated.centerScore, formattedValue: `${sim.simulated.centerScore} / 950`, tone: delta >= 0 ? 'positive' : 'warning' }
                ]
            })
            : '';

        const changesHtml = (sim.changes || []).slice(0, 3).map((ch) => `• ${esc(ch)}`).join('<br>');

        return {
            title: `Simulación perfil crediticio: ${base.centerScore} → ${sim.simulated.centerScore}`,
            answer: `<span style="color:var(--positive);">${SVG.chart}</span> <b>[Simulación educativa local — sin modificar registros]</b><br>Escenario: <b>${esc(simLabel)}</b>.<br><br>` +
                `• <b>Resultado estimado:</b> pasaría de <b>${base.centerScore}</b> a <strong style="color:var(--positive);">${sim.simulated.centerScore}</strong> (<b>${esc(deltaTxt)}</b>; rango ${sim.simulated.minScore}–${sim.simulated.maxScore}).<br>` +
                `• <b>Utilización rotativa:</b> de ${fmtPct(base.metrics?.utilPct || 0)} a <b>${fmtPct(sim.simulated.metrics?.utilPct || 0)}</b>.` +
                (changesHtml ? `<br><br>${changesHtml}` : '') + viz +
                `<small style="color:var(--text-muted); display:block; margin-top:6px;">Modelo orientativo interno de Lumen (150–950). No constituye un reporte oficial de centrales de riesgo ni una promesa de incremento real de puntaje.</small>`,
            intentId: 'H-CREDIT-SCORE-SIM',
            actions: [{ cmd: 'openCreditScoreFlow', args: [], label: 'Abrir simulador', icon: 'shield', variant: 'primary' }],
            quickOptions: ['¿De dónde salió ese número?'],
            provenance: {
                epistemicClass: 'Supuestos hipotéticos sobre modelo educativo local',
                sourceFunctions: ['evaluateEstimatedCreditScore', 'simulateCreditScoreScenario'],
                period: ctx.monthId,
                filters: [simLabel],
                exclusions: [],
                assumptions: [`Abono simulado de ${fmtPlain(extraPay)} aplicado en orden de mayor utilización.`],
                limitations: ['No accede a DataCrédito ni TransUnion; el puntaje bancario real depende de modelos propietarios externos.']
            }
        };
    };

    // =========================================================================
    // 8. CUENTAS MULTIDIVISA (USD/EUR) Y SENSIBILIDAD CAMBIARIA
    // =========================================================================
    const FX_QUERY_RE = /\b(?:dolar|dolares|usd|euro|euros|eur|divisa|divisas|otras\s+monedas|moneda\s+extranjera|exposicion\s+cambiaria|tipo\s+de\s+cambio|trm)\b/;

    const resolveMultiCurrencyFx = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!FX_QUERY_RE.test(q)) return null;
        if (/\b(viaje|modo\s+viaje|vacaciones)\b/.test(q)) return null;

        const rates = {
            USD: Number(ctx.data?.exchangeRates?.USD) || 4150,
            EUR: Number(ctx.data?.exchangeRates?.EUR) || 4420
        };

        const fxAccounts = (ctx.data?.customAccounts || [])
            .filter((a) => a && !a.isArchived && ['USD', 'EUR'].includes(String(a.currency || '').toUpperCase()));

        if (fxAccounts.length === 0) {
            return {
                title: 'Sin cuentas en moneda extranjera',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> No tienes cuentas configuradas en <b>USD</b> ni <b>EUR</b> en Lumen. Las tasas de referencia locales configuradas son USD = ${fmt(rates.USD)} y EUR = ${fmt(rates.EUR)}.`,
                intentId: 'H-FX-PORTFOLIO',
                confidenceLevel: 'INSUFFICIENT_DATA'
            };
        }

        // Calcular patrimonio total en COP y exposicion por divisa
        let totalNetWorthCop = 0;
        (ctx.data?.customAccounts || []).forEach((a) => {
            if (!a || a.isArchived || String(a.id).startsWith('CxC_')) return;
            const b = r2(ctx.balances?.[a.id] || 0);
            if (a.category === 'credit_card' || a.category === 'debt') totalNetWorthCop = r2(totalNetWorthCop - Math.abs(b));
            else totalNetWorthCop = r2(totalNetWorthCop + b);
        });
        (ctx.data?.pockets || []).forEach((p) => {
            if (p && !p.isArchived) totalNetWorthCop = r2(totalNetWorthCop + r2((Number(p.principal) || 0) + (Number(p.yields) || 0)));
        });

        const byCode = { USD: { native: 0, cop: 0, accounts: [] }, EUR: { native: 0, cop: 0, accounts: [] } };
        fxAccounts.forEach((acc) => {
            const code = String(acc.currency).toUpperCase();
            const isLiab = acc.category === 'credit_card' || acc.category === 'debt';
            const rawCop = r2(ctx.balances?.[acc.id] || 0);
            const signedCop = isLiab ? -Math.abs(rawCop) : rawCop;
            const rateNow = rates[code];
            const nativeBal = ctx.snap?.nativeBals && Number.isFinite(Number(ctx.snap.nativeBals[acc.id]))
                ? r2(ctx.snap.nativeBals[acc.id] * (isLiab ? -1 : 1))
                : (rateNow > 0 ? r2(signedCop / rateNow) : 0);

            byCode[code].native = r2(byCode[code].native + nativeBal);
            byCode[code].cop = r2(byCode[code].cop + signedCop);
            byCode[code].accounts.push({ name: cleanLbl(acc.name), native: nativeBal, cop: signedCop, isLiab });
        });

        const targetCode = /\b(euro|euros|eur)\b/.test(q) ? 'EUR' : (/\b(dolar|dolares|usd|trm)\b/.test(q) ? 'USD' : null);

        // Detectar escenario hipotetico de tasa absoluta ("si el dolar llega a 4300") o variacion % ("sube un 5%")
        const pctMoveMatch = String(ctx.raw || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .match(/\b(sube|subiera|aumenta|baja|bajara|cae)\s+(?:un\s+)?(\d+(?:[.,]\d+)?)\s*%/);
        const absRateTarget = (/\b(llega|llegue|sube|baja|queda|estuviera)\s+a\b/.test(q) && ctx.extAmt >= 1000 && ctx.extAmt <= 25000)
            ? r2(ctx.extAmt)
            : 0;

        if ((pctMoveMatch || absRateTarget > 0) && (targetCode || byCode.USD.native !== 0 || byCode.EUR.native !== 0)) {
            const code = targetCode || (byCode.USD.native !== 0 ? 'USD' : 'EUR');
            const bucket = byCode[code];
            const curRate = rates[code];
            let newRate = curRate;
            let scenarioDesc = '';
            if (absRateTarget > 0) {
                newRate = absRateTarget;
                const pctChg = curRate > 0 ? r2(((newRate - curRate) / curRate) * 100) : 0;
                scenarioDesc = `${code} a ${fmtPlain(newRate)} (${pctChg >= 0 ? '+' : ''}${String(pctChg).replace('.', ',')}%)`;
            } else if (pctMoveMatch) {
                const dir = /(baja|cae)/.test(pctMoveMatch[1]) ? -1 : 1;
                const pctVal = parseFloat(pctMoveMatch[2].replace(',', '.')) || 0;
                newRate = r2(curRate * (1 + (dir * pctVal) / 100));
                scenarioDesc = `${code} ${dir > 0 ? '+' : '-'}${String(pctVal).replace('.', ',')}% (${fmtPlain(newRate)})`;
            }

            const newCopVal = r2(bucket.native * newRate);
            const deltaCop = r2(newCopVal - bucket.cop);
            const newNetWorth = r2(totalNetWorthCop + deltaCop);
            const tone = deltaCop >= 0 ? 'var(--positive)' : 'var(--negative)';
            const sign = deltaCop >= 0 ? '+' : '-';

            const viz = globalThis.LumiAnalyticsCore?.renderCompareBarsSvg
                ? globalThis.LumiAnalyticsCore.renderCompareBarsSvg({
                    caption: `Valor posición ${code} en COP`,
                    items: [
                        { label: `Tasa actual (${fmtPlain(curRate)})`, value: Math.abs(bucket.cop), tone: 'muted' },
                        { label: `Escenario (${fmtPlain(newRate)})`, value: Math.abs(newCopVal), tone: deltaCop >= 0 ? 'positive' : 'negative' }
                    ]
                })
                : '';

            return {
                title: `Sensibilidad cambiaria: ${esc(scenarioDesc)}`,
                answer: `<span style="color:${tone};">${SVG.chart}</span> <b>[Escenario hipotético cambiario — tasa local no modificada]</b><br><br>` +
                    `• <b>Posición actual en ${code}:</b> <b>${esc(bucket.native.toLocaleString('es-CO', { maximumFractionDigits: 2 }))} ${code}</b> (hoy ${fmt(bucket.cop)} a tasa configurada ${fmt(curRate)}).<br>` +
                    `• <b>Con ${esc(scenarioDesc)}:</b> equivaldría a <b>${fmt(newCopVal)}</b> → impacto en tu patrimonio: <strong style="color:${tone};">${sign}${fmt(Math.abs(deltaCop))}</strong>.<br>` +
                    `• <b>Patrimonio financiero proyectado:</b> pasaría de ${fmt(totalNetWorthCop)} a <b>${fmt(newNetWorth)}</b>.${viz}` +
                    `<small style="color:var(--text-muted); display:block; margin-top:6px;">Cálculo 100% local usando tu tasa configurada en Lumen; no consulta TRM externa.</small>`,
                intentId: 'H-FX-PORTFOLIO',
                provenance: {
                    epistemicClass: 'Supuestos hipotéticos sobre parámetros locales',
                    sourceFunctions: ['LumiDecisionsCore.resolveMultiCurrencyFx', 'computeBalancesUpTo'],
                    period: ctx.monthId,
                    filters: [`Divisa: ${code}`, scenarioDesc],
                    exclusions: [],
                    assumptions: [`Tasa base local ${code}=${curRate}, escenario ${newRate}.`],
                    limitations: ['Solo incluye cuentas marcadas con divisa nativa en Lumen.']
                }
            };
        }

        // Resumen de tenencias en divisas y exposicion patrimonial
        const totalFxCop = r2(byCode.USD.cop + byCode.EUR.cop);
        const sharePct = totalNetWorthCop > 0 ? r2((Math.abs(totalFxCop) / totalNetWorthCop) * 100) : 0;
        const lines = [];
        ['USD', 'EUR'].forEach((code) => {
            if (byCode[code].accounts.length > 0 && (!targetCode || targetCode === code)) {
                const accNames = byCode[code].accounts.map((a) => esc(a.name)).join(', ');
                lines.push(`• <b>${code}:</b> <b>${esc(byCode[code].native.toLocaleString('es-CO', { maximumFractionDigits: 2 }))} ${code}</b> ≈ ${fmt(byCode[code].cop)} (tasa local ${fmt(rates[code])} • ${accNames})`);
            }
        });

        return {
            title: targetCode ? `Posición en ${targetCode}` : 'Exposición multidivisa',
            answer: `<span style="color:var(--accent);">${SVG.chart}</span> Tus cuentas en moneda extranjera:<br><br>${lines.join('<br>')}<br><br>` +
                `• <b>Exposición total en divisas:</b> ${fmt(totalFxCop)} (<b>${fmtPct(sharePct)}</b> de tu patrimonio financiero de ${fmt(totalNetWorthCop)}).`,
            intentId: 'H-FX-PORTFOLIO',
            quickOptions: ['¿Qué sucede si el dólar llega a $ 4.300?'],
            provenance: {
                epistemicClass: 'Datos reales con tasas locales configuradas',
                sourceFunctions: ['LumiDecisionsCore.resolveMultiCurrencyFx', 'computeBalancesUpTo'],
                period: ctx.monthId,
                filters: targetCode ? [targetCode] : ['USD', 'EUR'],
                exclusions: [],
                assumptions: [`Tasas locales configuradas: USD=${rates.USD}, EUR=${rates.EUR}.`],
                limitations: ['Actualiza las tasas manualmente en Perfil › Moneda y Divisas.']
            }
        };
    };

    // =========================================================================
    // 9. COMPARATIVO SALARIAL Y TRIBUTARIO PERSONALIZADO 2026 VS. 2027
    // =========================================================================
    const TAX_COMPARE_RE = /\b(?:2026\b.*\b2027|2027\b.*\b2026)\b/;
    const TAX_SUBJECT_RE = /\b(?:ingreso\s+neto|salario|sueldo|nomina|retencion|impuesto|impuestos|desprendible|tributa|cambia|compar)\b/;

    const readMetricNum = (obj, keys) => {
        for (const k of keys) {
            if (obj && Number.isFinite(Number(obj[k]))) return r2(Number(obj[k]));
        }
        return 0;
    };

    const resolveSalaryTaxCompare2627 = (ctx, SVG) => {
        const q = ctx.canonicalQ || ctx.q;
        if (!TAX_COMPARE_RE.test(q) || !TAX_SUBJECT_RE.test(q)) return null;
        if (typeof calculateLaborMetrics !== 'function' || typeof getTaxParamsForYear !== 'function') return null;

        let salCfg = null;
        try {
            const rawSal = localStorage.getItem('myFinancesSalary');
            if (rawSal) salCfg = JSON.parse(rawSal);
        } catch (_e) {}

        const explicitSalary = ctx.extAmt >= 500000 ? r2(ctx.extAmt) : 0;
        const hasSavedSalary = Boolean(salCfg && Number(salCfg.basicSalary) > 0);
        if (!hasSavedSalary && !(explicitSalary > 0)) {
            return {
                title: 'Falta configurar tu salario base',
                answer: `<span style="color:var(--accent);">${SVG.info}</span> Para comparar tu ingreso neto entre <b>2026 y 2027</b>, configura tu salario en <b>Perfil › Mi Salario</b> o escríbeme un salario referencial (ej. <i>"¿Cómo cambia mi ingreso neto entre 2026 y 2027 con un salario de 8 millones?"</i>).`,
                intentId: 'H-TAX-COMPARE-26-27',
                confidenceLevel: 'INSUFFICIENT_DATA',
                actions: [{ cmd: 'openPayrollView', args: [], label: 'Configurar salario', icon: 'briefcase', variant: 'primary' }]
            };
        }

        const evalCfg = explicitSalary > 0
            ? { ...(salCfg || { contractType: 'fixed', payFrequency: 'monthly' }), basicSalary: explicitSalary }
            : { ...salCfg };

        const p26 = getTaxParamsForYear(2026);
        const p27 = getTaxParamsForYear(2027);
        const m26 = calculateLaborMetrics(evalCfg, new Date(2026, 6, 15), p26);
        const m27 = calculateLaborMetrics(evalCfg, new Date(2027, 6, 15), p27);
        if (!m26 || !m27) return null;

        const pkg26 = typeof computeSteadyAnnualLaborPackage === 'function' ? computeSteadyAnnualLaborPackage(m26) : null;
        const pkg27 = typeof computeSteadyAnnualLaborPackage === 'function' ? computeSteadyAnnualLaborPackage(m27) : null;

        const net26 = readMetricNum(m26, ['grossNet', 'netMonthly', 'monthlyNet']);
        const net27 = readMetricNum(m27, ['grossNet', 'netMonthly', 'monthlyNet']);
        const ret26 = readMetricNum(m26, ['retefuente', 'monthlyRetefuente', 'retencionFuente', 'withholding', 'retencion']);
        const ret27 = readMetricNum(m27, ['retefuente', 'monthlyRetefuente', 'retencionFuente', 'withholding', 'retencion']);
        const ss26 = r2(readMetricNum(m26, ['health', 'salud']) + readMetricNum(m26, ['pension']) + readMetricNum(m26, ['fsp']));
        const ss27 = r2(readMetricNum(m27, ['health', 'salud']) + readMetricNum(m27, ['pension']) + readMetricNum(m27, ['fsp']));
        const tr26 = readMetricNum(m26, ['effectiveTransport']);
        const tr27 = readMetricNum(m27, ['effectiveTransport']);

        const diffMonth = r2(net27 - net26);
        const diffYear = pkg26 && pkg27 ? r2(pkg27.annualTotalComp - pkg26.annualTotalComp) : r2(diffMonth * 12);
        const tone = diffMonth >= 0 ? 'var(--positive)' : 'var(--negative)';
        const signM = diffMonth >= 0 ? '+' : '-';
        const signY = diffYear >= 0 ? '+' : '-';

        const viz = globalThis.LumiAnalyticsCore?.renderCompareBarsSvg
            ? globalThis.LumiAnalyticsCore.renderCompareBarsSvg({
                caption: 'Ingreso neto mensual (2026 vs. 2027)',
                items: [
                    { label: 'Neto mensual 2026', value: Math.max(0, net26), tone: 'muted' },
                    { label: 'Neto mensual 2027', value: Math.max(0, net27), tone: diffMonth >= 0 ? 'positive' : 'negative' }
                ]
            })
            : '';

        const transpLine = (tr26 > 0 || tr27 > 0)
            ? `<br>• <b>Auxilio de transporte:</b> 2026 = ${fmt(tr26)} → 2027 = ${fmt(tr27)}.`
            : '';

        return {
            title: 'Comparativo neto 2026 vs. 2027',
            answer: `<span style="color:${tone};">${SVG.chart}</span> Comparación sobre salario base de <b>${fmt(evalCfg.basicSalary)}</b>${explicitSalary > 0 ? ' <i>(hipotético)</i>' : ' <i>(tu perfil)</i>'}:<br><br>` +
                `• <b>Año 2026 (UVT ${fmt(p26.uvt)} • SMMLV ${fmt(p26.smmlv)}):</b> neto mensual <b>${fmt(net26)}</b> (seg. social ${fmt(ss26)}, retención ${fmt(ret26)}).<br>` +
                `• <b>Año 2027 (UVT ${fmt(p27.uvt)} • SMMLV ${fmt(p27.smmlv)}):</b> neto mensual <b>${fmt(net27)}</b> (seg. social ${fmt(ss27)}, retención ${fmt(ret27)}).${transpLine}<br><br>` +
                `• <b>Variación neta mensual:</b> <strong style="color:${tone};">${signM}${fmt(Math.abs(diffMonth))}/mes</strong> (${signY}${fmt(Math.abs(diffYear))} en paquete anual total).${viz}` +
                `<small style="color:var(--text-muted); display:block; margin-top:6px;">Parámetros cargados desde tu configuración tributaria local de Lumen (2026: ${esc(p26.taxRegime || 'ley2277')} vs. 2027: ${esc(p27.taxRegime || 'rescate2027')}). Verifica cambios definitivos en Perfil › Topes y UVT.</small>`,
            intentId: 'H-TAX-COMPARE-26-27',
            actions: [{ cmd: 'openPayrollView', args: [], label: 'Ver Nómina CO', icon: 'briefcase', variant: 'primary' }],
            quickOptions: ['¿De dónde salió ese número?'],
            provenance: {
                epistemicClass: 'Parámetros tributarios locales configurados',
                sourceFunctions: ['getTaxParamsForYear', 'calculateLaborMetrics', 'computeSteadyAnnualLaborPackage'],
                period: '2026 vs. 2027',
                filters: [`Salario base: ${evalCfg.basicSalary}`],
                exclusions: [],
                assumptions: [`2026 UVT=${p26.uvt} / SMMLV=${p26.smmlv}`, `2027 UVT=${p27.uvt} / SMMLV=${p27.smmlv}`],
                limitations: ['Los valores de 2027 corresponden a los parámetros configurados en Lumen y pueden ajustarse según decretos vigentes.']
            }
        };
    };

    const tryResolveDecisionQuery = (ctx, sessionCtx, SVG) => {
        if (!ctx || !ctx.data) return null;
        return (
            resolveAccumulableScenario(ctx, SVG) ||
            resolveInvestVsDebtArbitrage(ctx, SVG) ||
            resolveCdtVsRemunerada(ctx, SVG) ||
            resolveTermVsQuotaArbitrage(ctx, SVG) ||
            resolveCashVsInstallments(ctx, SVG) ||
            resolveDebtVsDebt(ctx, SVG) ||
            resolveCreditScoreSimulation(ctx, SVG) ||
            resolveMultiCurrencyFx(ctx, SVG) ||
            resolveSalaryTaxCompare2627(ctx, SVG) ||
            null
        );
    };

    const api = Object.freeze({
        tryResolveDecisionQuery
    });

    try {
        Object.defineProperty(globalThis, 'LumiDecisionsCore', {
            value: api, writable: false, configurable: false, enumerable: true
        });
    } catch {
        globalThis.LumiDecisionsCore = api;
    }
})();
