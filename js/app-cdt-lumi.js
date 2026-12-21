// ============================================================
// JS/APP-CDT-LUMI.JS — CDT/CDAT, UI DEL ASISTENTE LUMI Y TIPS DE QUINCENA
// Propósito único: controlador UI del portafolio CDT/CDAT, interfaz de hilo
// y sugerencias contextuales de Lumi, pulso diario y motor de tips 1Q vs. 2Q.
// ============================================================

// ============================================================================
// PLANIFICADOR INTELIGENTE POR QUINCENA (TIP DE LUMI 1Q VS 2Q EN MODALES)
// ============================================================================
// (Estilos .lumi-quincena-tip servidos desde css/views.css — 0 <style> inyectados desde JS)
window.getQuincenaPlanSummary = (extraAmount = 0, extraDay = null, splitBothQuincenas = false, options = {}) => {
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('payroll_basic')) return null;
    let salCfg = {};
    try { salCfg = JSON.parse(localStorage.getItem('myFinancesSalary') || '{}'); } catch {}

    const savedFreq = String(salCfg.frequency || '').toLowerCase().trim();
    const domFreq = String(document.getElementById('profile-pay-frequency')?.value || '').toLowerCase().trim();
    const activeFreq = savedFreq || domFreq;
    const isExplicitMonthly = activeFreq === 'monthly' || activeFreq === 'mensual' || salCfg.isBiweekly === false;
    const isExplicitBiweekly = activeFreq === 'biweekly' || activeFreq === 'quincenal' || activeFreq === 'semi-monthly' || salCfg.isBiweekly === true;

    const rawDays = String(salCfg.payDays || salCfg.paymentDays || '');
    const nums = (rawDays.match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= 31);
    const isDynamicSingleMode = ['antepenultimate', 'penultimate', 'last'].includes(String(salCfg.payDay || ''));
    const isMonthly = isExplicitMonthly || (!isExplicitBiweekly && (nums.length === 1 || (isDynamicSingleMode && !activeFreq)));

    const refNow = new Date();
    const currMonthIdPre = getMonthId(refNow);
    const targetEvalMId = options.targetMonthId || currMonthIdPre;
    const [evY, evM] = /^\d{4}-\d{2}$/.test(targetEvalMId)
        ? targetEvalMId.split('-').map(Number)
        : [refNow.getFullYear(), refNow.getMonth() + 1];

    const resolvedDays = typeof window.getResolvedSalaryPayDays === 'function'
        ? window.getResolvedSalaryPayDays({ ...salCfg, frequency: isMonthly ? 'monthly' : 'biweekly' }, evY, evM - 1)
        : (isMonthly ? [nums[0] || Number(salCfg.payDay) || 30] : [nums[0] || 15, nums[1] || 30]);

    const d1 = resolvedDays[0] || 15;
    const d2 = resolvedDays[1] || 30;
    const payDayMonthly = resolvedDays[0] || 30;

    let netMonthlyBase = 0;
    let baseQ1 = 0, baseQ2 = 0;
    if (typeof calculateLaborMetrics === 'function' && Object.keys(salCfg).length > 0) {
        const m = calculateLaborMetrics(salCfg, refNow);
        if (m && m.net > 0) {
            netMonthlyBase = round2(m.net);
            baseQ1 = round2(m.net1Q ?? (netMonthlyBase / 2));
            baseQ2 = round2(m.net2Q ?? (netMonthlyBase - baseQ1));
        }
    }
    if (!netMonthlyBase) {
        const payrollTxs = (financeData.transactions || [])
            .filter(t => !t.isDeleted && t.type === 'income' && /salario|n[oó]mina|quincena/i.test(`${t.category || ''} ${t.description || ''}`))
            .slice(-4);
        if (payrollTxs.length > 0) {
            const avg = round2(payrollTxs.reduce((s, t) => s + round2(t.amount || 0), 0) / payrollTxs.length);
            netMonthlyBase = isMonthly ? avg : round2(avg * 2);
            baseQ1 = round2(netMonthlyBase / 2);
            baseQ2 = round2(netMonthlyBase - baseQ1);
        }
    }

    const currMonthId = getMonthId(refNow);
    const evalMonthId = options.targetMonthId || currMonthId;
    const applyCurrentMonthContext = !!(options.deductCurrentAdvances && evalMonthId === currMonthId);

    let monthAdvances = 0;
    let adv1Q = 0, adv2Q = 0;
    if (applyCurrentMonthContext) {
        (financeData.transactions || []).forEach(t => {
            if (!t.isDeleted && getTxMonthId(t) === currMonthId && t.type === 'income' && stripLeadingEmoji(t.category || '') === 'Salario / Nómina' && t.subcategory === 'Anticipo' && t.status !== 'pending') {
                const amt = round2(t.amount || 0);
                monthAdvances = round2(monthAdvances + amt);
                const txEffDate = typeof getTxEffectiveDateObj === 'function'
                    ? getTxEffectiveDateObj(t, refNow)
                    : new Date(Number(t.id) || Date.now());
                const txDay = txEffDate.getDate();
                if (txDay <= d1) adv1Q = round2(adv1Q + amt);
                else adv2Q = round2(adv2Q + amt);
            }
        });
    }

    const effectiveMonthly = Math.max(0, round2(netMonthlyBase - monthAdvances));
    const rawQ1 = round2(baseQ1 - adv1Q);
    const rawQ2 = round2(baseQ2 - adv2Q);
    const q1Income = Math.max(0, rawQ1 < 0 ? 0 : (rawQ2 < 0 ? round2(rawQ1 + rawQ2) : rawQ1));
    const q2Income = Math.max(0, rawQ1 < 0 ? round2(rawQ2 + rawQ1) : rawQ2);

    const classifyDayToQuincena = (dayNum) => {
        const day = Math.max(1, Math.min(31, Number(dayNum) || 1));
        return (day >= d1 && day < d2) ? '1Q' : '2Q';
    };

    let q1Committed = 0;
    let q2Committed = 0;
    const currSnap = computeBalancesUpTo(currMonthId);

    const addCommitment = (day, amt) => {
        if (amt <= 0) return;
        if (classifyDayToQuincena(day) === '1Q') q1Committed = round2(q1Committed + amt);
        else q2Committed = round2(q2Committed + amt);
    };

    // 1. Pagos recurrentes de gasto activos (excluye ingresos recurrentes, cesantías y los ya pagados este mes)
    (financeData.subscriptions || []).filter(s => s.status === 'active' && s.type !== 'income' && !s.isPatrimonialOnly).forEach(sub => {
        if (sub.nextBillingDate && typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(sub, sub.nextBillingDate)) {
            return;
        }
        if (applyCurrentMonthContext && sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && isRecurringPaidInMonth(sub, currMonthId)) {
            return;
        }
        const nextDate = String(sub.nextBillingDate || '');
        const isDueThisMonth = !nextDate || nextDate.startsWith(currMonthId) || sub.cycle === 'monthly' || sub.cycle === 'weekly';
        if (!isDueThisMonth) return;

        const day = nextDate ? Number(nextDate.split('-')[2]) : 1;
        const mult = sub.cycle === 'weekly' ? 4 : 1;
        const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount || 0);
        addCommitment(day, round2(amtCop * mult));
    });

    // 2. Gastos pendientes del mes actual (excluye el movimiento en edición para no duplicarlo)
    (financeData.transactions || []).filter(t => !t.isDeleted && (!options.excludeTxId || String(t.id) !== String(options.excludeTxId)) && t.type === 'expense' && t.status === 'pending' && getTxMonthId(t) === currMonthId).forEach(tx => {
        const txEffDate = typeof getTxEffectiveDateObj === 'function'
            ? getTxEffectiveDateObj(tx, refNow)
            : new Date(Number(tx.id) || Date.now());
        addCommitment(txEffDate.getDate(), round2(tx.budgetedAmount || tx.amount || 0));
    });

    // 3. Cuotas de Tarjetas de Crédito
    const maxDaysRef = new Date(refNow.getFullYear(), refNow.getMonth() + 1, 0).getDate();
    (financeData.customAccounts || []).filter(a => a.category === 'credit_card' && a.paymentDay).forEach(c => {
        const bal = round2(currSnap.bals[c.id] || 0);
        if (bal > 0) {
            if (applyCurrentMonthContext && typeof getLiabilityDueCycleState === 'function') {
                const dueThisM = new Date(refNow.getFullYear(), refNow.getMonth(), Math.min(c.paymentDay, maxDaysRef), 12, 0, 0);
                const st = getLiabilityDueCycleState(c, bal, dueThisM, refNow);
                if (st.isPaid) return;
                addCommitment(c.paymentDay, round2(st.remainingQuota));
            } else {
                const est = calculateCardMinPaymentEstimate(c, bal);
                addCommitment(c.paymentDay, round2(est.totalMinPayment || 0));
            }
        }
    });

    // 4. Cuotas de Préstamos activos (no libranza)
    (financeData.customAccounts || []).filter(a => a.category === 'debt' && !a.payrollDeduction).forEach(d => {
        const bal = round2(currSnap.bals[d.id] || 0);
        if (bal > 0) {
            const targetDay = Number(d.paymentDay) || d2;
            if (applyCurrentMonthContext && d.paymentDay && typeof getLiabilityDueCycleState === 'function') {
                const dueThisM = new Date(refNow.getFullYear(), refNow.getMonth(), Math.min(d.paymentDay, maxDaysRef), 12, 0, 0);
                const st = getLiabilityDueCycleState(d, bal, dueThisM, refNow);
                if (st.isPaid) return;
                addCommitment(targetDay, round2(st.remainingQuota));
            } else {
                const qInfo = typeof getDebtMonthlyQuotaBreakdown === 'function'
                    ? getDebtMonthlyQuotaBreakdown(d, bal)
                    : { totalQuota: round2(d.debtMonthlyPayment || 0) };
                addCommitment(targetDay, round2(qInfo.totalQuota || 0));
            }
        }
    });

    if (isMonthly) {
        const monthlyCommitted = round2(q1Committed + q2Committed + (extraAmount > 0 ? extraAmount : 0));
        return {
            isMonthly: true,
            payDayMonthly,
            baseMonthlyIncome: netMonthlyBase,
            monthAdvances,
            isStructuralPlan: !options.deductCurrentAdvances,
            monthlyIncome: effectiveMonthly,
            monthlyCommitted,
            monthlyFree: round2(effectiveMonthly - monthlyCommitted),
            targetQ: 'Mes',
            splitBothQuincenas: false
        };
    }

    const targetQ = extraDay ? classifyDayToQuincena(extraDay) : (q1Income - q1Committed >= q2Income - q2Committed ? '1Q' : '2Q');
    if (extraAmount > 0) {
        if (splitBothQuincenas) {
            const half = round2(extraAmount / 2);
            q1Committed = round2(q1Committed + half);
            q2Committed = round2(q2Committed + half);
        } else if (targetQ === '1Q') {
            q1Committed = round2(q1Committed + extraAmount);
        } else {
            q2Committed = round2(q2Committed + extraAmount);
        }
    }

    return {
        isMonthly: false,
        d1, d2,
        baseMonthlyIncome: netMonthlyBase,
        monthAdvances,
        isStructuralPlan: !options.deductCurrentAdvances,
        q1Income, q2Income, q1Committed, q2Committed,
        q1Free: round2(q1Income - q1Committed),
        q2Free: round2(q2Income - q2Committed),
        targetQ,
        splitBothQuincenas
    };
};

const LUMI_SPARKLE_SVG = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`;

window.buildLumiHealthPillsHTML = (pills = []) => {
    const valid = (pills || []).filter(p => p && p.label && p.value);
    if (valid.length === 0) return '';
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    return `<div class="lumi-health-strip">${valid.slice(0, 4).map(p =>
        `<span class="lumi-health-pill ${esc(p.tone || '')}">${esc(p.label)}: <b>${esc(p.value)}</b></span>`
    ).join('')}</div>`;
};

window.getLumiFinancialHealthContext = (monthId) => {
    const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(monthId) : { bals: currentBalances || {}, assetsTotal: 0, liabilitiesTotal: 0, allPocketsTotal: 0, netWorth: 0 };
    const health = typeof calculateFinancialHealth === 'function' ? calculateFinancialHealth(monthId, snap) : null;
    const cap = typeof calculateBorrowingCapacity === 'function' ? calculateBorrowingCapacity(monthId) : null;
    const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, false) : { inc: 0, exp: 0, net: 0 };
    const safe = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(monthId, snap) : null;
    const goals = financeData.healthGoals || { margin: 15, liquidity: 3, debt: 30, networth: 10 };
    const liquidTotal = round2((snap.assetsTotal || 0) + (snap.allPocketsTotal || 0));
    const baseMonths = health?.metrics?.monthsReserve || 0;
    const estMonthlyBurn = baseMonths > 0 ? round2(liquidTotal / baseMonths) : Math.max(flow.exp || 0, 1000000);
    return { snap, health, cap, flow, safe, goals, liquidTotal, baseMonths, estMonthlyBurn };
};

window.buildLumiQuincenaTipHTML = ({ plan, label = '', payDay = null, amount = 0, customNote = '', healthPills = [], tone = '', actionHtml = '', headerTitle = '' }) => {
    const safeLabel = window.escapeHtml ? window.escapeHtml(stripLeadingEmoji(label)) : stripLeadingEmoji(label);
    const hasAdvanceApplied = (plan.monthAdvances || 0) > 0;
    const healthHtml = window.buildLumiHealthPillsHTML(healthPills);

    // MODO NÓMINA MENSUAL
    if (plan.isMonthly) {
        const netLabelTitle = hasAdvanceApplied
            ? 'Neto por Recibir'
            : (plan.isStructuralPlan ? 'Neto Base Mes' : 'Neto Mensual');
        const netTermInText = hasAdvanceApplied ? 'neto restante a recibir' : 'neto mensual';

        let advice = customNote;
        if (!advice) {
            advice = payDay
                ? `Con fecha de pago el <b>día ${payDay}</b>, este compromiso se cubre con tu nómina mensual (día ${plan.payDayMonthly}).`
                : `Este presupuesto${amount > 0 ? ` (${formatMoney(amount)})` : ''} se integra directamente a tu flujo neto mensual.`;
        }
        if (hasAdvanceApplied) {
            advice += ` <span style="color:var(--text-muted);">(Base ${formatCompact(plan.baseMonthlyIncome)} − ${formatCompact(plan.monthAdvances)} anticipo).</span>`;
        }
        if ((plan.monthlyIncome > 0 || hasAdvanceApplied) && plan.monthlyFree < 0) {
            advice += ` <span style="color:var(--negative); font-weight:700;">Atención:</span> con este monto tus compromisos pendientes superan tu ${netTermInText} por <b>${formatMoney(Math.abs(plan.monthlyFree))}</b>.`;
        } else if (plan.monthlyIncome > 0 && payDay) {
            advice += ` Te queda un saldo libre proyectado de <b>${formatMoney(plan.monthlyFree)}</b>.`;
        }

        const autoTone = tone || ((plan.monthlyIncome > 0 && plan.monthlyFree < 0) ? 'danger' : (plan.monthlyIncome > 0 && plan.monthlyFree < plan.monthlyIncome * 0.1 ? 'warn' : 'good'));
        const pillsHtml = (plan.monthlyIncome > 0 || hasAdvanceApplied) ? `
            <div class="lumi-quincena-grid">
                <div class="lumi-q-pill">
                    <span>${netLabelTitle}</span>
                    <strong style="color:var(--text-main);">${formatMoney(plan.monthlyIncome)}</strong>
                </div>
                <div class="lumi-q-pill recommended">
                    <span>Neto Libre Mes</span>
                    <strong style="color:${plan.monthlyFree >= 0 ? 'var(--positive)' : 'var(--negative)'};">${formatMoney(plan.monthlyFree)}</strong>
                </div>
            </div>` : '';

        return `
            <div class="lumi-quincena-tip ${autoTone ? `is-${autoTone}` : ''}">
                <div class="lumi-quincena-header">
                    <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} ${headerTitle || 'Tip de Lumi • Plan Mensual'}</span>
                    <span class="lumi-quincena-badge">Nómina Mensual</span>
                </div>
                <div>${safeLabel ? `<b>${safeLabel}:</b> ` : ''}${advice}</div>
                ${pillsHtml}
                ${healthHtml}
                ${actionHtml || ''}
            </div>`;
    }

    // MODO NÓMINA QUINCENAL (1Q / 2Q)
    const is1Q = plan.targetQ === '1Q';
    const chosenFree = is1Q ? plan.q1Free : plan.q2Free;
    const otherFree = is1Q ? plan.q2Free : plan.q1Free;
    const otherQName = is1Q ? `2Q (día ${plan.d2})` : `1Q (día ${plan.d1})`;
    const badgeLabel = plan.splitBothQuincenas ? '1Q y 2Q' : `Usar ${plan.targetQ}`;

    let advice = customNote;
    if (!advice) {
        if (payDay) {
            advice = is1Q
                ? `Como el pago es el <b>día ${payDay}</b> (antes de fin de mes), cúbrelo con tu <b>1Q</b> para respetar la fecha límite.`
                : `Como el pago es el <b>día ${payDay}</b> (antes del pago del día ${plan.d1}), resérvalo desde tu <b>2Q</b> para no violar el corte.`;
        } else {
            advice = `Tu <b>${plan.targetQ}</b> tiene más holgura para asumir este presupuesto${amount > 0 ? ` (${formatMoney(amount)})` : ''}. Si prefieres equilibrar el mes, puedes dividirlo en <b>${formatMoney(round2(amount / 2))}</b> por quincena.`;
        }
    }
    if (hasAdvanceApplied) {
        advice += ` <span style="color:var(--text-muted);">(Incluye descuento de ${formatCompact(plan.monthAdvances)} en anticipos).</span>`;
    }

    if ((plan.q1Income > 0 || plan.q2Income > 0) && chosenFree < 0 && otherFree > Math.abs(chosenFree) && !plan.splitBothQuincenas) {
        advice += ` <span style="color:var(--negative); font-weight:700;">Atención:</span> esta quincena queda en déficit; si puedes elegir fecha, muévelo a la <b>${otherQName}</b>.`;
    } else if ((plan.q1Income > 0 || plan.q2Income > 0) && chosenFree >= 0 && payDay) {
        advice += ` Te queda un saldo libre proyectado de <b>${formatMoney(chosenFree)}</b>.`;
    }

    const chosenInc = is1Q ? plan.q1Income : plan.q2Income;
    const autoTone = tone || ((chosenInc > 0 && chosenFree < 0) ? 'danger' : (chosenInc > 0 && chosenFree < chosenInc * 0.1 ? 'warn' : 'good'));

    const pillsHtml = (plan.q1Income > 0 || plan.q2Income > 0 || hasAdvanceApplied) ? `
        <div class="lumi-quincena-grid">
            <div class="lumi-q-pill ${is1Q || plan.splitBothQuincenas ? 'recommended' : ''}">
                <span>1Q (Día ${plan.d1}) Libre</span>
                <strong style="color:${plan.q1Free >= 0 ? 'var(--positive)' : 'var(--negative)'};">${formatMoney(plan.q1Free)}</strong>
            </div>
            <div class="lumi-q-pill ${!is1Q || plan.splitBothQuincenas ? 'recommended' : ''}">
                <span>2Q (Día ${plan.d2}) Libre</span>
                <strong style="color:${plan.q2Free >= 0 ? 'var(--positive)' : 'var(--negative)'};">${formatMoney(plan.q2Free)}</strong>
            </div>
        </div>` : '';

    return `
        <div class="lumi-quincena-tip ${autoTone ? `is-${autoTone}` : ''}">
            <div class="lumi-quincena-header">
                <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} ${headerTitle || 'Tip de Lumi • Plan Quincenal'}</span>
                <span class="lumi-quincena-badge">${badgeLabel}</span>
            </div>
            <div>${safeLabel ? `<b>${safeLabel}:</b> ` : ''}${advice}</div>
            ${pillsHtml}
            ${healthHtml}
            ${actionHtml || ''}
        </div>`;
};

// 1B. Tip de Lumi en Transferencia hacia Tarjetas de Crédito o Préstamos (Auditado)
window.renderLumiDebtPaymentTipTx = () => {
    const box = document.getElementById('lumi-quincena-tip-tx');
    if (!box) return;

    const editId = document.getElementById('edit-id')?.value || '';
    const fromAccId = document.getElementById('account')?.value || '';
    const toAccId = document.getElementById('to-account')?.value || '';
    if (editId || !toAccId || String(fromAccId) === String(toAccId)) {
        box.innerHTML = '';
        return;
    }

    const dateVal = document.getElementById('trans-date')?.value || '';
    const refDate = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : new Date(currentDate);
    const refMonthId = typeof getMonthId === 'function' ? getMonthId(refDate) : getMonthId(currentDate);
    const hCtx = window.getLumiFinancialHealthContext(refMonthId);
    const liveSnap = hCtx.snap;
    const rawAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
    const fxRate = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP')
        ? (typeof window.resolveActiveTxCurrencyRate === 'function'
            ? window.resolveActiveTxCurrencyRate(activeTxCurrency)
            : ((financeData.exchangeRates && financeData.exchangeRates[activeTxCurrency]) || (activeTxCurrency === 'USD' ? 4150 : 4420)))
        : 1;
    const amountCop = round2(rawAmt * fxRate);

    const fromAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(fromAccId));
    const toAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(toAccId));
    const fromPocket = (financeData.pockets || []).find(p => String(p.id) === String(fromAccId));
    const toPocket = (financeData.pockets || []).find(p => String(p.id) === String(toAccId));
    const escT = window.escapeHtml || ((s) => String(s ?? ''));
    const escTA = window.escapeAttr || escT;

    const findExemptGmfAlt = (needAmt) => {
        if (!fromAcc || fromAcc.category !== 'asset' || needAmt <= 0 || typeof getGmfAccountInfo !== 'function') return null;
        const gInfo = getGmfAccountInfo(fromAcc);
        if (!gInfo.applies) return null;
        const used = typeof getMonthlyGmfUsedOutflows === 'function' ? getMonthlyGmfUsedOutflows(fromAcc.id, refMonthId) : 0;
        const taxable = gInfo.isExempt ? Math.max(0, round2((used + needAmt) - (gInfo.monthlyCapCop || 0))) : needAmt;
        const rawTax = taxable * 0.004;
        const roundGmf = window.LumenCalc?.getCalcOptions ? window.LumenCalc.getCalcOptions().gmfRoundToPeso !== false : true;
        const taxAmt = roundGmf ? Math.round(rawTax) : round2(rawTax);
        if (taxAmt <= 0) return null;

        const alt = (financeData.customAccounts || []).find(a => {
            if (a.category !== 'asset' || String(a.id) === String(fromAcc.id) || String(a.id) === String(toAccId) || String(a.id).startsWith('CxC_')) return false;
            const b = round2(liveSnap.bals[a.id] || 0);
            if (b < needAmt) return false;
            const ai = getGmfAccountInfo(a);
            if (!ai.applies) return true;
            if (!ai.isExempt) return false;
            const u = typeof getMonthlyGmfUsedOutflows === 'function' ? getMonthlyGmfUsedOutflows(a.id, refMonthId) : 0;
            return (u + needAmt) <= (ai.monthlyCapCop || 0);
        });
        return { taxAmt, alt };
    };

    const bindQuickSwitchBtns = (container) => {
        container.querySelectorAll('[data-lumi-switch-acc]').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.getAttribute('data-lumi-switch-acc');
                const accSel = document.getElementById('account');
                if (!accSel || !targetId) return;
                if (typeof tripUserOverrodeAccount !== 'undefined') tripUserOverrodeAccount = true;
                accSel.value = targetId;
                accSel.dispatchEvent(new Event('change', { bubbles: true }));
                window.renderLumiQuincenaTipTx?.();
            });
        });
    };

    // Caso 1: Transferencia que NO es pago a tarjeta/préstamo (Bolsillo, Avance TC, Cuenta↔Cuenta, CxC)
    if (!toAcc || (toAcc.category !== 'credit_card' && toAcc.category !== 'debt')) {
        const fromBal = fromPocket
            ? (typeof computePocketMetrics === 'function' ? computePocketMetrics(fromPocket).balance : round2((fromPocket.principal || 0) + (fromPocket.yields || 0)))
            : round2(liveSnap.bals[fromAccId] || 0);
        const fromName = escT(stripLeadingEmoji((fromAcc || fromPocket)?.name || 'Origen'));
        const toName = escT(stripLeadingEmoji((toAcc || toPocket)?.name || 'Destino'));
        const gmfCheck = findExemptGmfAlt(amountCop);
        const switchHtml = (gmfCheck?.alt)
            ? `<div class="lumi-action-row"><button type="button" class="lumi-quick-switch-btn" data-lumi-switch-acc="${escTA(gmfCheck.alt.id)}">Usar ${escT(stripLeadingEmoji(gmfCheck.alt.name))} (ahorras ${formatCompact(gmfCheck.taxAmt)} 4x1000)</button></div>`
            : '';

        // 1A-0. Préstamo de Tarjeta de Crédito / Cupo Rotativo / Crédito hacia CxC_
        if (fromAcc && isLiabilityCategory(fromAcc.category) && toAcc && String(toAcc.id).startsWith('CxC_')) {
            const isCardSrc = fromAcc.category === 'credit_card';
            const isCompact = amountCop <= 0;
            const inst = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
            const isZero = !!document.getElementById('trans-zero-interest')?.checked;
            const waiveInt = isCardSrc && inst > 1 && !isZero && !!document.getElementById('tx-cxc-waive-interest')?.checked;
            const repayMode = document.getElementById('tx-cxc-repay-mode')?.value || 'direct_to_lender';
            const pills = isCompact ? [] : [
                { label: 'Patrimonio', value: '$ 0 neto (espejo)', tone: 'good' },
                isCardSrc ? { label: 'DIAN TC', value: `+${formatCompact(amountCop)}`, tone: 'warn' } : { label: 'Flujo hoy', value: 'Sin gasto', tone: 'good' },
                { label: 'Cobro', value: repayMode === 'direct_to_lender' ? 'Directo entidad' : 'A tu cuenta', tone: 'neutral' }
            ];
            box.innerHTML = `
                <div class="lumi-quincena-tip ${isCardSrc ? 'is-warn' : 'is-good'} ${isCompact ? 'is-compact' : ''}">
                    <div class="lumi-quincena-header">
                        <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • ${isCardSrc ? 'Tarjeta Prestada' : 'Cupo / Crédito Prestado'}</span>
                        <span class="lumi-quincena-badge">${inst} ${inst === 1 ? 'cuota' : 'cuotas'}</span>
                    </div>
                    <div>${isCompact
                        ? `Prestar <b>${fromName}</b> a <b>${toName}</b> crea un pasivo espejo (Patrimonio Neto $0) y no toca tu presupuesto de gastos.`
                        : `Sube tu deuda en <b>${fromName}</b> y tu saldo por cobrar en <b>${toName}</b> por el mismo valor.${isCardSrc ? ` Recuerda que suma <b>${formatMoney(amountCop)}</b> a tu tope DIAN de Consumos con TC.` : ''}${waiveInt ? ' Como marcaste <b>solo cobrar capital</b>, tú asumirás los intereses en tu extracto.' : ''}`
                    }</div>
                    ${window.buildLumiHealthPillsHTML(pills)}
                </div>`;
            return;
        }

        // 1A. Avance de Tarjeta de Crédito -> Cuenta líquida
        if (fromAcc && fromAcc.category === 'credit_card') {
            const limit = round2(fromAcc.creditLimit || 0);
            const curDebt = Math.max(0, round2(liveSnap.bals[fromAcc.id] || 0));
            const feeChkEl = document.getElementById('tx-apply-tc-advance-fee');
            const applyFee = feeChkEl ? !!feeChkEl.checked : true;
            const advFee = (applyFee && fromAcc.hasAdvanceFee && fromAcc.advanceFee > 0) ? round2(fromAcc.advanceFee) : 0;
            const inst = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
            const isZero = !!document.getElementById('trans-zero-interest')?.checked;
            const rateVal = isZero ? 0 : (typeof parseRateInput === 'function'
                ? parseRateInput(document.getElementById('trans-rate')?.value || fromAcc.rate || '0')
                : (parseFloat(String(document.getElementById('trans-rate')?.value || fromAcc.rate || '0').replace(',', '.')) || 0));
            const rateType = document.getElementById('trans-rate-type')?.value || fromAcc.rateType || 'monthly';
            const advAmortMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(fromAcc) : 'french';
            const amortAdv = (amountCop > 0 && typeof calculateAmortization === 'function')
                ? calculateAmortization(amountCop, inst, rateVal, rateType, advAmortMethod)
                : { payment: 0, totalInterest: 0 };

            const nextDebt = round2(curDebt + amountCop + advFee);
            const utilBefore = limit > 0 ? Math.round((curDebt / limit) * 100) : 0;
            const utilAfter = limit > 0 ? Math.round((nextDebt / limit) * 100) : 0;
            const isOverLimit = limit > 0 && nextDebt > limit;
            const isCompact = amountCop <= 0;
            const baseInc = hCtx.cap?.baseIncome || hCtx.flow.inc || 0;
            const curDebtPct = hCtx.cap?.usedPct || 0;
            const nextDebtPct = (baseInc > 0 && amortAdv.payment > 0)
                ? round2(((round2(hCtx.cap?.committedMonthly || 0) + amortAdv.payment) / baseInc) * 100)
                : curDebtPct;
            const maxDebtPct = hCtx.goals.debt || 30;
            const totalExtraCost = round2(advFee + amortAdv.totalInterest);

            const pills = isCompact ? [] : [
                limit > 0 ? { label: 'Deuda (Cupo TC)', value: `${utilBefore}% → ${utilAfter}%`, tone: isOverLimit || utilAfter > 70 ? 'danger' : 'warn' } : null,
                baseInc > 0 ? { label: 'Carga Deuda', value: `${Math.round(curDebtPct)}% → ${Math.round(nextDebtPct)}%`, tone: nextDebtPct > maxDebtPct ? 'danger' : 'warn' } : null,
                { label: 'Costo extra', value: totalExtraCost > 0 ? `−${formatCompact(totalExtraCost)}` : '0% interés', tone: totalExtraCost > 0 ? 'danger' : 'warn' }
            ];
            const cuotaTxt = inst > 1
                ? ` en <b>${inst} cuotas</b> de <b>${formatMoney(amortAdv.payment)}/mes</b>${amortAdv.totalInterest > 0 ? ` (intereses est.: <b style="color:var(--negative);">+${formatMoney(amortAdv.totalInterest)}</b>)` : ''}`
                : (amortAdv.totalInterest > 0 ? ` a <b>1 cuota</b> (interés est.: <b style="color:var(--negative);">+${formatMoney(amortAdv.totalInterest)}</b>)` : ` a <b>1 cuota</b>`);
            box.innerHTML = `
                <div class="lumi-quincena-tip is-danger ${isCompact ? 'is-compact' : ''}">
                    <div class="lumi-quincena-header">
                        <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • Avance de Tarjeta</span>
                        <span class="lumi-quincena-badge">${inst > 1 ? `${inst} cuotas` : (advFee > 0 ? `Comisión ${formatCompact(advFee)}` : 'Interés día 1')}</span>
                    </div>
                    <div>${isCompact
                        ? `Retirar desde <b>${fromName}</b> genera intereses desde el primer día${advFee > 0 ? ` y comisión de <b>${formatMoney(advFee)}</b>` : ''}. Puedes diferirlo arriba en <b>Cuotas</b>.`
                        : `Este avance${cuotaTxt} suma <b>${formatMoney(round2(amountCop + advFee))}</b> a <b>${fromName}</b>${advFee > 0 ? ` (incluye ${formatMoney(advFee)} de comisión)` : ''}.${isOverLimit ? ` <b style="color:var(--negative);">Supera el cupo disponible.</b>` : ''}`
                    }</div>
                    ${window.buildLumiHealthPillsHTML(pills)}
                </div>`;
            return;
        }

        // 1B. Aporte a Bolsillo de Ahorro
        if (toPocket) {
            const pMet = typeof computePocketMetrics === 'function' ? computePocketMetrics(toPocket) : { balance: round2((toPocket.principal || 0) + (toPocket.yields || 0)) };
            const goal = round2(toPocket.goal || toPocket.goalAmount || 0);
            const afterBal = round2(pMet.balance + amountCop);
            const pctBefore = goal > 0 ? Math.min(100, Math.round((pMet.balance / goal) * 100)) : 0;
            const pctAfter = goal > 0 ? Math.min(100, Math.round((afterBal / goal) * 100)) : 0;
            const lowSource = amountCop > 0 && fromAcc && fromAcc.category === 'asset' && amountCop > fromBal;
            const tone = lowSource ? 'danger' : (gmfCheck ? 'warn' : 'good');
            const isCompact = amountCop <= 0;
            const pills = isCompact ? [] : [
                { label: 'Ahorro', value: goal > 0 ? `${pctBefore}% → ${pctAfter}%` : formatCompact(afterBal), tone: 'good' },
                { label: 'Patrimonio', value: gmfCheck ? `−${formatCompact(gmfCheck.taxAmt)} GMF` : 'Protegido', tone: gmfCheck ? 'warn' : 'good' },
                { label: 'Liquidez', value: `${hCtx.baseMonths.toFixed(1).replace('.', ',')}m reserva`, tone: hCtx.baseMonths >= hCtx.goals.liquidity ? 'good' : 'neutral' }
            ];
            box.innerHTML = `
                <div class="lumi-quincena-tip is-${tone} ${isCompact ? 'is-compact' : ''}">
                    <div class="lumi-quincena-header">
                        <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • Ahorro a Bolsillo</span>
                        <span class="lumi-quincena-badge">${goal > 0 ? `Meta ${pctAfter}%` : 'Ahorro protegido'}</span>
                    </div>
                    <div>${isCompact
                        ? `<b>${toName}</b> tiene <b>${formatMoney(pMet.balance)}</b>${goal > 0 ? ` de ${formatMoney(goal)} (${pctBefore}%)` : ''}. Disponible en ${fromName}: <b>${formatMoney(fromBal)}</b>.`
                        : `Proteges <b>${formatMoney(amountCop)}</b> en <b>${toName}</b> (nuevo saldo: <b>${formatMoney(afterBal)}</b>).${lowSource ? ` <b style="color:var(--negative);">Supera el saldo de ${fromName} (${formatMoney(fromBal)}).</b>` : ''}${gmfCheck ? ` Esta salida genera <b>${formatMoney(gmfCheck.taxAmt)}</b> de 4x1000.` : ''}`
                    }</div>
                    ${window.buildLumiHealthPillsHTML(pills)}
                    ${switchHtml}
                </div>`;
            bindQuickSwitchBtns(box);
            return;
        }

        // 1C. Préstamo a un tercero o Cobro de CxC_
        const isToCxC = toAcc && String(toAcc.id).startsWith('CxC_');
        const isFromCxC = fromAcc && String(fromAcc.id).startsWith('CxC_');
        if (isToCxC || isFromCxC) {
            const isCompact = amountCop <= 0;
            const nextLiqMonths = hCtx.estMonthlyBurn > 0
                ? round2(Math.max(0, hCtx.liquidTotal + (isFromCxC ? amountCop : -amountCop)) / hCtx.estMonthlyBurn)
                : hCtx.baseMonths;
            const lowSource = isToCxC && amountCop > 0 && amountCop > fromBal;
            const tone = lowSource ? 'danger' : (isFromCxC ? 'good' : (gmfCheck ? 'warn' : 'neutral'));
            const pills = isCompact ? [] : [
                { label: 'Liquidez', value: `${hCtx.baseMonths.toFixed(1).replace('.', ',')}m → ${nextLiqMonths.toFixed(1).replace('.', ',')}m`, tone: isFromCxC ? 'good' : (nextLiqMonths < hCtx.goals.liquidity ? 'warn' : 'neutral') },
                { label: 'Patrimonio', value: 'Intacto (CxC)', tone: 'neutral' }
            ];
            box.innerHTML = `
                <div class="lumi-quincena-tip ${tone !== 'neutral' ? `is-${tone}` : ''} ${isCompact ? 'is-compact' : ''}">
                    <div class="lumi-quincena-header">
                        <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • ${isFromCxC ? 'Cobro Recibido' : 'Préstamo a Favor'}</span>
                        <span class="lumi-quincena-badge">${isFromCxC ? '+Liquidez' : 'Por Cobrar'}</span>
                    </div>
                    <div>${isCompact
                        ? (isFromCxC ? `Registrar este pago de <b>${fromName}</b> recupera liquidez disponible en <b>${toName}</b>.` : `Prestar desde <b>${fromName}</b> (saldo ${formatMoney(fromBal)}) mueve tu dinero a Por Cobrar sin alterar tu gasto del mes.`)
                        : (isFromCxC ? `Recuperas <b>${formatMoney(amountCop)}</b> líquidos en <b>${toName}</b> sin alterar tu patrimonio total.` : `Salen <b>${formatMoney(amountCop)}</b> de tu liquidez inmediata hacia <b>${toName}</b>.${lowSource ? ` <b style="color:var(--negative);">Supera el saldo actual de ${fromName}.</b>` : ''}${gmfCheck ? ` Genera <b>${formatMoney(gmfCheck.taxAmt)}</b> de 4x1000.` : ''}`)
                    }</div>
                    ${window.buildLumiHealthPillsHTML(pills)}
                    ${switchHtml}
                </div>`;
            bindQuickSwitchBtns(box);
            return;
        }

        // 1D. Transferencia interna entre cuentas propias / retiro de bolsillo
        const isCompact = amountCop <= 0;
        const lowSource = amountCop > 0 && amountCop > fromBal;
        const tone = lowSource ? 'danger' : (gmfCheck ? 'warn' : 'good');
        const pills = isCompact ? [] : [
            { label: 'Flujo', value: 'Sin impacto', tone: 'neutral' },
            { label: 'Patrimonio', value: gmfCheck ? `−${formatCompact(gmfCheck.taxAmt)} GMF` : 'Intacto', tone: gmfCheck ? 'warn' : 'good' }
        ];
        box.innerHTML = `
            <div class="lumi-quincena-tip is-${tone} ${isCompact ? 'is-compact' : ''}">
                <div class="lumi-quincena-header">
                    <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • Movimiento Interno</span>
                    <span class="lumi-quincena-badge">${gmfCheck ? `GMF ${formatCompact(gmfCheck.taxAmt)}` : 'Sin costo'}</span>
                </div>
                <div>${isCompact
                    ? `<b>${fromName}</b> tiene <b>${formatMoney(fromBal)}</b> disponibles para trasladar a <b>${toName}</b>.`
                    : `Trasladas <b>${formatMoney(amountCop)}</b> de <b>${fromName}</b> a <b>${toName}</b> (saldo restante en origen: <b>${formatMoney(round2(fromBal - amountCop))}</b>).${lowSource ? ` <b style="color:var(--negative);">Sobregira tu cuenta origen.</b>` : ''}${gmfCheck ? ` Esta salida genera <b>${formatMoney(gmfCheck.taxAmt)}</b> de 4x1000.` : ''}`
                }</div>
                ${window.buildLumiHealthPillsHTML(pills)}
                ${switchHtml}
            </div>`;
        bindQuickSwitchBtns(box);
        return;
    }

    const curBal = Math.max(0, round2(liveSnap.bals[toAcc.id] || 0));
    if (curBal <= 0.01) {
        box.innerHTML = `
            <div class="lumi-quincena-tip is-good is-compact">
                <div class="lumi-quincena-header">
                    <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • Obligación en Ceros</span>
                    <span class="lumi-quincena-badge">Al día</span>
                </div>
                <div><b>${escT(stripLeadingEmoji(toAcc.name))}</b> no registra deuda pendiente en este corte.</div>
            </div>`;
        return;
    }

    if (fromAcc && String(fromAcc.id).startsWith('CxC_')) {
        const cxcBalNow = Math.max(0, round2(liveSnap.bals[fromAcc.id] || 0));
        const safeFrom = escT(stripLeadingEmoji(fromAcc.name).replace(/^Me debe:\s*/i, '').trim());
        const safeTo = escT(stripLeadingEmoji(toAcc.name));
        const overCxc = amountCop > round2(cxcBalNow + 0.01);
        const pills = amountCop > 0 ? [
            { label: 'Tus bancos', value: '$ 0 salida', tone: 'good' },
            { label: 'DIAN Consig.', value: '$ 0', tone: 'good' },
            { label: `Saldo ${safeFrom}`, value: formatCompact(Math.max(0, round2(cxcBalNow - amountCop))), tone: overCxc ? 'danger' : 'good' }
        ] : [];
        box.innerHTML = `
            <div class="lumi-quincena-tip is-${overCxc ? 'danger' : 'good'}">
                <div class="lumi-quincena-header">
                    <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • Pago Directo de Tercero</span>
                    <span class="lumi-quincena-badge">Sin 4x1000</span>
                </div>
                <div><b>${safeFrom}</b> paga directamente a <b>${safeTo}</b>: baja tu deuda y su saldo por cobrar (${formatMoney(cxcBalNow)}) sin mover tus cuentas bancarias ni sumar a Consignaciones DIAN.${overCxc ? ` <b style="color:var(--negative);">El capital ingresado supera el saldo por cobrar (${formatMoney(cxcBalNow)}).</b>` : ''}</div>
                ${window.buildLumiHealthPillsHTML(pills)}
            </div>`;
        return;
    }

    const payMode = document.getElementById('transfer-payment-mode')?.value || 'installments';
    const isExtraMode = payMode === 'extraordinary';
    const isLibranza = toAcc.category === 'debt' && !!toAcc.payrollDeduction;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const cleanName = stripLeadingEmoji(toAcc.name || 'Deuda');
    const safeName = esc(cleanName);
    const fmtShortPay = (dt) => `${dt.getDate()} ${getShortMonthLabel(dt).toLowerCase()}.`;

    let badgeLabel = 'Ciclo actual';
    let isCyclePaid = false;
    let suggestedMin = 0;
    let minExtraCharges = 0;
    let totalPayoff = curBal;
    let totalExtraCharges = 0;
    let paidSoFar = 0;
    let dueCycleTxIds = [];
    let allPendingTxIds = [];
    const parts = [];

    if (toAcc.category === 'credit_card') {
        const activeCyc = typeof getCardActivePayCycle === 'function' ? getCardActivePayCycle(toAcc, refDate) : null;
        const payDt = activeCyc?.activePayDate || null;
        const cutRef = activeCyc?.activeCutDate || refDate;
        const est = typeof calculateCardMinPaymentEstimate === 'function'
            ? calculateCardMinPaymentEstimate(toAcc, curBal, cutRef)
            : { totalMinPayment: 0 };
        const cycSt = (payDt && typeof getLiabilityDueCycleState === 'function')
            ? getLiabilityDueCycleState(toAcc, curBal, payDt, refDate)
            : null;

        const allPending = typeof getPendingCardPurchases === 'function' ? getPendingCardPurchases(toAcc.id, refDate) : [];
        allPendingTxIds = allPending.map(p => String(p.tx.id));
        dueCycleTxIds = allPending.filter(p => p.isDueInActiveCycle !== false).map(p => String(p.tx.id));

        isCyclePaid = !!(cycSt && cycSt.isPaid);
        paidSoFar = cycSt ? round2(cycSt.paidAmount || 0) : 0;
        suggestedMin = cycSt ? round2(cycSt.remainingQuota || 0) : round2(est.totalMinPayment || 0);
        if (payDt) badgeLabel = isCyclePaid ? 'Ciclo al día' : `Pago ${fmtShortPay(payDt)}`;

        if (est.deferredQuota > 0) parts.push(`Diferidos: <b>${formatMoney(est.deferredQuota)}</b>`);
        if (est.initialQuotaApplied > 0) parts.push(`Cuota inicial: <b>${formatMoney(est.initialQuotaApplied)}</b>`);
        if (est.mgmtFeeAmt > 0) parts.push(`Manejo: <b>${formatMoney(est.mgmtFeeAmt)}</b>`);
        if (est.insuranceAmt > 0) parts.push(`Seguro: <b>${formatMoney(est.insuranceAmt)}</b>`);

        // Solo cargos aún no asentados + interés de deuda inicial (los intereses de diferidos los crea applyTransferAllocatedItems)
        const unchargedFees = round2((est.mgmtFeeAmt || 0) + (est.insuranceAmt || 0));
        const rawMinExtra = round2(unchargedFees + (est.initialInterestApplied || 0));
        if (paidSoFar <= 0 && rawMinExtra > 0 && rawMinExtra < suggestedMin) {
            minExtraCharges = rawMinExtra;
        }
        if (unchargedFees > 0 && !isExtraMode) {
            totalPayoff = round2(curBal + unchargedFees);
            totalExtraCharges = unchargedFees;
        }
    } else {
        const qInfo = typeof getDebtMonthlyQuotaBreakdown === 'function'
            ? getDebtMonthlyQuotaBreakdown(toAcc, curBal)
            : { totalQuota: round2(toAcc.debtMonthlyPayment || 0), baseInterest: 0, totalPrincipal: 0, totalInterest: 0, subPurchases: [] };
        const allPendingRev = Array.isArray(qInfo.subPurchases) ? qInfo.subPurchases : [];
        allPendingTxIds = allPendingRev.map(p => String(p.tx.id));
        dueCycleTxIds = allPendingRev.filter(p => p.isDueInActiveCycle !== false).map(p => String(p.tx.id));

        const nextDue = typeof getNextUnpaidLiabilityCycle === 'function'
            ? getNextUnpaidLiabilityCycle(toAcc, curBal, refDate, 5)
            : null;

        if (isLibranza) {
            badgeLabel = 'Libranza';
        } else if (nextDue) {
            suggestedMin = round2(nextDue.amount || 0);
            badgeLabel = `Pago ${fmtShortPay(nextDue.dueDate)}`;
        } else if (toAcc.paymentDay) {
            const maxD = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0).getDate();
            const dueThisM = new Date(refDate.getFullYear(), refDate.getMonth(), Math.min(toAcc.paymentDay, maxD), 12, 0, 0);
            const stThisM = typeof getLiabilityDueCycleState === 'function'
                ? getLiabilityDueCycleState(toAcc, curBal, dueThisM, refDate)
                : null;
            isCyclePaid = !!(stThisM && stThisM.isPaid);
            suggestedMin = isCyclePaid ? 0 : round2(qInfo.totalQuota || 0);
            badgeLabel = isCyclePaid ? 'Ciclo al día' : `Día ${toAcc.paymentDay}`;
        } else {
            suggestedMin = round2(qInfo.totalQuota || 0);
            badgeLabel = 'Cuota del mes';
        }

        if (qInfo.totalPrincipal > 0) parts.push(`Capital: <b>${formatMoney(qInfo.totalPrincipal)}</b>`);
        if (qInfo.totalInterest > 0) parts.push(`Interés: <b>${formatMoney(qInfo.totalInterest)}</b>`);
        if ((qInfo.baseFixedFees || 0) > 0) parts.push(`Seguro/cargos: <b>${formatMoney(qInfo.baseFixedFees)}</b>`);

        // En préstamo fijo puro sin sub-compras, interés + seguro fijo van a cargos extra para que el capital baje exacto
        const fixedNonCap = round2((qInfo.baseInterest || 0) + (qInfo.baseFixedFees || 0));
        if (toAcc.debtType !== 'revolving' && allPendingTxIds.length === 0 && fixedNonCap > 0 && fixedNonCap < suggestedMin) {
            minExtraCharges = fixedNonCap;
        }
    }

    const sparkleSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`;
    const currentTyped = parseMoneyInput(document.getElementById('amount')?.value || '0');
    const isMinApplied = suggestedMin > 0 && Math.abs(currentTyped - suggestedMin) < 0.5;
    const isTotalApplied = totalPayoff > 0 && Math.abs(currentTyped - totalPayoff) < 0.5;

    let bodyText = '';
    if (isExtraMode) {
        badgeLabel = 'Capital directo';
        bodyText = `Estás en <b>abono extraordinario</b> a <b>${safeName}</b>: el 100% reduce capital (saldo vigente: <b>${formatMoney(curBal)}</b>). Si quieres pagar la cuota del mes, cambia Modalidad a <i>Cuota(s) del mes</i>.`;
    } else if (isLibranza) {
        bodyText = `<b>${safeName}</b> tiene <b>libranza</b> (su cuota ya se descuenta al registrar tu nómina). Usa esta transferencia solo si vas a hacer un abono manual o liquidar tu saldo de <b>${formatMoney(curBal)}</b>.`;
    } else if (isCyclePaid) {
        bodyText = `El ciclo actual de <b>${safeName}</b> ya está al día. Si deseas abonar extra o liquidar, tu saldo vigente es de <b>${formatMoney(curBal)}</b>.`;
    } else if (suggestedMin > 0) {
        const labelTipo = toAcc.category === 'credit_card' ? 'pago mínimo estimado' : 'cuota estimada';
        const breakdownStr = parts.length > 0 ? `<div style="margin-top:4px; font-size:0.6875rem; color:var(--text-muted);">${parts.join(' • ')}</div>` : '';
        const partialStr = paidSoFar > 0 ? ` <span style="color:var(--text-muted);">(Ya abonaste ${formatCompact(paidSoFar)} en este ciclo).</span>` : '';
        bodyText = `Para <b>${safeName}</b>, Lumen calcula un ${labelTipo} de <b>${formatMoney(suggestedMin)}</b> este ciclo.${partialStr}${breakdownStr}`;
    } else {
        bodyText = `Saldo vigente de <b>${safeName}</b>: <b>${formatMoney(curBal)}</b>.`;
    }

    const showMinBtn = !isExtraMode && !isLibranza && !isCyclePaid && suggestedMin > 0;
    const minLabel = toAcc.category === 'credit_card' ? 'Usar Mínimo' : 'Usar Cuota Mes';
    const totalLabel = isExtraMode
        ? 'Liquidar Capital Total'
        : (totalExtraCharges > 0 ? 'Pago Total (+cargos)' : 'Pago Total Deuda');
    const gridStyle = showMinBtn ? '' : 'style="grid-template-columns:1fr;"';

    const fromBalPay = fromPocket
        ? (typeof computePocketMetrics === 'function' ? computePocketMetrics(fromPocket).balance : round2((fromPocket.principal || 0) + (fromPocket.yields || 0)))
        : round2(liveSnap.bals[fromAccId] || 0);
    const evalPayAmt = amountCop > 0 ? amountCop : (showMinBtn ? suggestedMin : 0);
    const gmfPayCheck = findExemptGmfAlt(evalPayAmt);
    const overdrawSource = amountCop > 0 && fromAcc && fromAcc.category === 'asset' && amountCop > fromBalPay;

    const debtHealthPills = [];
    if (amountCop > 0) {
        const extraCh = parseMoneyInput(document.getElementById('transfer-extra-charges')?.value || '0');
        const capReduced = Math.min(curBal, Math.max(0, round2(amountCop - extraCh)));
        const remDebt = Math.max(0, round2(curBal - capReduced));
        if (toAcc.category === 'credit_card' && toAcc.creditLimit > 0) {
            const uBef = Math.round((curBal / toAcc.creditLimit) * 100);
            const uAft = Math.round((remDebt / toAcc.creditLimit) * 100);
            debtHealthPills.push({ label: 'Deuda (Cupo)', value: `${uBef}% → ${uAft}%`, tone: uAft <= 30 ? 'good' : (uAft <= 65 ? 'warn' : 'danger') });
        } else {
            debtHealthPills.push({ label: 'Deuda', value: remDebt <= 0 ? '¡Saldada!' : `Baja a ${formatCompact(remDebt)}`, tone: 'good' });
        }
        const nextLiqM = hCtx.estMonthlyBurn > 0 ? round2(Math.max(0, hCtx.liquidTotal - amountCop) / hCtx.estMonthlyBurn) : hCtx.baseMonths;
        debtHealthPills.push({ label: 'Liquidez', value: `${hCtx.baseMonths.toFixed(1).replace('.', ',')}m → ${nextLiqM.toFixed(1).replace('.', ',')}m`, tone: nextLiqM >= hCtx.goals.liquidity ? 'good' : (nextLiqM >= 1 ? 'warn' : 'danger') });
        debtHealthPills.push({ label: 'Patrimonio', value: extraCh > 0 ? `−${formatCompact(extraCh)} int.` : 'Protegido', tone: extraCh > 0 ? 'neutral' : 'good' });
    }

    const originNote = overdrawSource
        ? `<div style="margin-top:5px; font-size:0.6875rem; color:var(--negative); font-weight:700;">Atención: el monto supera el saldo de ${esc(stripLeadingEmoji(fromAcc.name))} (${formatMoney(fromBalPay)}).</div>`
        : (gmfPayCheck ? `<div style="margin-top:5px; font-size:0.6875rem; color:#d97706; font-weight:700;">4x1000: pagar desde ${esc(stripLeadingEmoji(fromAcc.name))} causaría ${formatMoney(gmfPayCheck.taxAmt)}.</div>` : '');
    const paySwitchHtml = gmfPayCheck?.alt
        ? `<div class="lumi-action-row"><button type="button" class="lumi-quick-switch-btn" data-lumi-switch-acc="${escA(gmfPayCheck.alt.id)}">Pagar desde ${esc(stripLeadingEmoji(gmfPayCheck.alt.name))} (sin 4x1000)</button></div>`
        : '';
    const payTone = overdrawSource ? 'danger' : (gmfPayCheck ? 'warn' : 'good');

    box.innerHTML = `
        <div class="lumi-quincena-tip is-${payTone}">
            <div class="lumi-quincena-header">
                <span style="display:inline-flex; align-items:center; gap:5px;">${sparkleSvg} Tip de Lumi • Pago del Ciclo</span>
                <span class="lumi-quincena-badge">${esc(badgeLabel)}</span>
            </div>
            <div>${bodyText}${originNote}</div>
            <div class="lumi-quincena-grid" ${gridStyle}>
                ${showMinBtn ? `
                <button type="button" class="lumi-q-pill ${isMinApplied ? '' : 'recommended'}" data-lumi-pay-kind="min" data-lumi-apply-amt="${suggestedMin}" data-lumi-apply-extra="${minExtraCharges}" data-lumi-apply-desc="Pago ${escA(cleanName)}" style="text-align:left; cursor:pointer; font-family:inherit; ${isMinApplied ? 'border-color:var(--positive);' : ''}">
                    <span>${isMinApplied ? '✓ Aplicado (Mín.)' : minLabel}</span>
                    <strong style="color:${isMinApplied ? 'var(--positive)' : 'var(--accent)'};">${formatMoney(suggestedMin)}</strong>
                </button>` : ''}
                <button type="button" class="lumi-q-pill" data-lumi-pay-kind="total" data-lumi-apply-amt="${totalPayoff}" data-lumi-apply-extra="${totalExtraCharges}" data-lumi-apply-desc="Pago total ${escA(cleanName)}" style="text-align:left; cursor:pointer; font-family:inherit; ${isTotalApplied ? 'border-color:var(--positive);' : ''}">
                    <span>${isTotalApplied ? '✓ Aplicado (Total)' : totalLabel}</span>
                    <strong style="color:${isTotalApplied ? 'var(--positive)' : 'var(--text-main)'};">${formatMoney(totalPayoff)}</strong>
                </button>
            </div>
            ${window.buildLumiHealthPillsHTML(debtHealthPills)}
            ${paySwitchHtml}
        </div>
    `;
    bindQuickSwitchBtns(box);

    box.querySelectorAll('[data-lumi-apply-amt]').forEach(btn => {
        btn.addEventListener('click', () => {
            const payKind = btn.getAttribute('data-lumi-pay-kind') || 'min';
            const targetAmt = round2(parseFloat(btn.getAttribute('data-lumi-apply-amt')) || 0);
            const targetExtra = round2(parseFloat(btn.getAttribute('data-lumi-apply-extra')) || 0);
            const suggestedDesc = btn.getAttribute('data-lumi-apply-desc') || '';

            if (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP') {
                activeTxCurrency = 'COP';
                document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(b => {
                    b.classList.toggle('active', b.getAttribute('data-curr') === 'COP');
                });
                document.getElementById('tx-currency-preview')?.classList.add('hidden');
            }

            // Si es Pago Total con compras diferidas pendientes, pasar a extraordinario para cerrarlas todas a $0
            const payModeSel = document.getElementById('transfer-payment-mode');
            if (payKind === 'total' && allPendingTxIds.length > 0 && payModeSel && payModeSel.value !== 'extraordinary') {
                payModeSel.value = 'extraordinary';
                document.getElementById('extraordinary-strategy-group')?.classList.remove('hidden');
                if (typeof updateTransferAllocationUI === 'function') {
                    updateTransferAllocationUI({ preserveSelection: false, keepProvidedAmount: true });
                }
            }

            // Sincronizar checkboxes de compras diferidas/rotativas según el botón pulsado
            const targetIds = new Set(payKind === 'total' ? allPendingTxIds : dueCycleTxIds);
            const allocChecks = Array.from(document.querySelectorAll('#transfer-pending-items-list .transfer-alloc-check'));
            if (allocChecks.length > 0 && targetIds.size > 0) {
                allocChecks.forEach(cb => {
                    cb.checked = targetIds.has(String(cb.value));
                });
                const badgeEl = document.getElementById('transfer-alloc-badge');
                const checkedCount = allocChecks.filter(cb => cb.checked).length;
                if (badgeEl) badgeEl.innerText = `${checkedCount}/${allocChecks.length} selec.`;
            }

            const extraInp = document.getElementById('transfer-extra-charges');
            if (extraInp) {
                extraInp.value = (targetExtra > 0 && targetExtra < targetAmt) ? formatNumberInput(targetExtra) : '';
            }

            const amtInp = document.getElementById('amount');
            if (amtInp && targetAmt > 0) {
                amtInp.value = formatNumberInput(targetAmt);
                amtInp.dispatchEvent(new Event('input', { bubbles: true }));
            }

            const descInp = document.getElementById('description');
            if (descInp && !descInp.value.trim() && suggestedDesc) {
                descInp.value = suggestedDesc;
            }
            if (typeof syncTransferAllocationSummary === 'function') {
                syncTransferAllocationSummary(false);
            }
        });
    });
};

// 1. Tip para Ingresos y Reembolsos (invocado desde el motor unificado renderLumiQuincenaTipTx)
window.renderLumiIncomeTipTx = (box) => {
    if (typeof window.getLumenMode === 'function' && window.getLumenMode() === 'essential') {
        if (box) box.innerHTML = '';
        return;
    }
    const dateVal = document.getElementById('trans-date')?.value || '';
    const accVal = document.getElementById('account')?.value || '';
    if (!box || !dateVal || accVal === 'CxC_Gastos_Acompanante') {
        if (box) box.innerHTML = '';
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const editId = document.getElementById('edit-id')?.value || '';
    const editingClosedTx = editId
        ? (financeData.transactions || []).find(t => String(t.id) === String(editId) && t.status !== 'pending')
        : null;

    const refDate = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : new Date(currentDate);
    const txMonthId = typeof getMonthId === 'function' ? getMonthId(refDate) : getMonthId(currentDate);
    const rawAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
    const fxRate = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP')
        ? (typeof window.resolveActiveTxCurrencyRate === 'function'
            ? window.resolveActiveTxCurrencyRate(activeTxCurrency)
            : ((financeData.exchangeRates && financeData.exchangeRates[activeTxCurrency]) || (activeTxCurrency === 'USD' ? 4150 : 4420)))
        : 1;
    const amountCop = round2(rawAmt * fxRate);
    const deltaAmount = editingClosedTx ? Math.max(0, round2(amountCop - round2(editingClosedTx.amount || 0))) : amountCop;

    const hCtx = window.getLumiFinancialHealthContext(txMonthId);
    const accObj = (financeData.customAccounts || []).find(a => String(a.id) === String(accVal));
    const pocketObj = (financeData.pockets || []).find(p => String(p.id) === String(accVal));
    const isRefund = !!document.getElementById('tx-is-refund-check')?.checked;
    const accName = esc(stripLeadingEmoji((accObj || pocketObj)?.name || 'Cuenta'));
    const curAccBal = pocketObj
        ? (typeof computePocketMetrics === 'function' ? computePocketMetrics(pocketObj).balance : round2((pocketObj.principal || 0) + (pocketObj.yields || 0)))
        : round2(hCtx.snap.bals[accVal] || 0);

    if (accObj && String(accObj.id).startsWith('CxC_') && !isRefund) {
        const isCompactCxc = amountCop <= 0;
        const cxcPills = isCompactCxc ? [] : [
            { label: 'Patrimonio', value: `+${formatCompact(deltaAmount)}`, tone: 'good' },
            { label: 'Flujo hoy', value: 'Al cobrar', tone: 'neutral' },
            { label: 'Tope DIAN', value: 'Al cobrar', tone: 'neutral' }
        ];
        box.innerHTML = `
            <div class="lumi-quincena-tip ${isCompactCxc ? 'is-compact' : ''}">
                <div class="lumi-quincena-header">
                    <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • Venta por Cobrar</span>
                    <span class="lumi-quincena-badge">${isCompactCxc ? accName : `+${formatCompact(amountCop)} CxC`}</span>
                </div>
                <div>${isCompactCxc
                    ? `Se causará en <b>${accName}</b> (saldo actual: <b>${formatMoney(curAccBal)}</b>). Suma hoy a tu Patrimonio y reconocerá el ingreso real cuando te paguen.`
                    : `<b>${accName}</b> sube a <b>${formatMoney(round2(curAccBal + deltaAmount))}</b> en tu Patrimonio sin inflar hoy tu Liquidez ni tu Libre Seguro. Cuando registres el cobro, sumará automáticamente a tus Ingresos del mes.`
                }</div>
                ${window.buildLumiHealthPillsHTML(cxcPills)}
            </div>`;
        return;
    }

    if (amountCop <= 0) {
        box.innerHTML = `
            <div class="lumi-quincena-tip is-good is-compact">
                <div class="lumi-quincena-header">
                    <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • ${isRefund ? 'Modo Reembolso' : 'Nuevo Ingreso'}</span>
                    <span class="lumi-quincena-badge">${accName}</span>
                </div>
                <div>${isRefund
                    ? `Compensará el gasto neto de la categoría elegida sin inflar ingresos ni tu tope DIAN. Saldo actual: <b>${formatMoney(curAccBal)}</b>.`
                    : `Entrará a <b>${accName}</b> (saldo actual: <b>${formatMoney(curAccBal)}</b>). Escribe el monto para ver cuánto impulsa tu Salud Financiera.`
                }</div>
            </div>`;
        return;
    }

    const incAfter = round2(hCtx.flow.inc + (isRefund ? 0 : deltaAmount));
const expAfter = Math.max(0, round2(hCtx.flow.exp - (isRefund ? deltaAmount : 0)));
const obligations = round2(hCtx.safe?.obligations || 0);
const curLiquidSafe = round2(hCtx.safe?.liquidAssets || 0);
const addsToLiquidSafe = Boolean(accObj && accObj.category === 'asset' && !accObj.excludeFromLiquidity && !String(accObj.id).startsWith('CxC_'));
const deltaSafeLiquid = addsToLiquidSafe ? deltaAmount : 0;
const curSafe = round2(hCtx.safe?.safeToSpend || 0);
const netAfterOblig = round2((curLiquidSafe + deltaSafeLiquid) - obligations);
const nextSafe = Math.max(0, netAfterOblig);
const shortfall = netAfterOblig < 0 ? Math.abs(netAfterOblig) : 0;

// Margen realista: si el ciclo tiene obligaciones/presupuesto aún sin ejecutar, proyectar contra gasto + compromisos restantes
const projectedExp = round2(expAfter + obligations);
const refExpForMargin = (!isRefund && obligations > 0) ? projectedExp : expAfter;
const estMargin = incAfter > 0 ? Math.round(((incAfter - refExpForMargin) / incAfter) * 100) : 0;

const pills = [
    obligations > 0
        ? { label: 'Libre Seguro', value: shortfall > 0 ? `Falta ${formatCompact(shortfall)}` : `${formatCompact(curSafe)} → ${formatCompact(nextSafe)}`, tone: shortfall > 0 ? 'warn' : 'good' }
        : { label: 'Liquidez', value: `${hCtx.baseMonths.toFixed(1).replace('.', ',')}m`, tone: hCtx.baseMonths >= hCtx.goals.liquidity ? 'good' : 'neutral' },
    { label: obligations > 0 && !isRefund ? 'Margen est.' : 'Flujo', value: `${estMargin}%`, tone: estMargin >= hCtx.goals.margin ? 'good' : (estMargin >= 0 ? 'warn' : 'danger') },
    { label: 'Patrimonio', value: `+${formatCompact(deltaAmount)}`, tone: 'good' }
];

const targetPct = Math.max(5, Math.min(50, Number(hCtx.goals?.margin) || 15));
const idealSave = round2(amountCop * (targetPct / 100));
const hasDebts = (hCtx.snap.liabilitiesTotal || 0) > 0;
const debtPct = Number(hCtx.cap?.usedPct || 0);
const debtOverLimit = hasDebts && debtPct > (Number(hCtx.goals?.debt) || 30);
const lowLiquidity = hCtx.baseMonths < (Number(hCtx.goals?.liquidity) || 3);

let actionAdvice = '';
if (!editingClosedTx && !isRefund) {
    if (shortfall > 0) {
        actionAdvice = ` Cubre parte de tus compromisos pendientes del ciclo (${formatMoney(obligations)}); aún quedan <b>${formatMoney(shortfall)}</b> por respaldar antes de apartar ahorro.`;
    } else if (obligations > 0 && nextSafe < 20000) {
        actionAdvice = ` Con este ingreso cubres tus compromisos presupuestados del ciclo (${formatMoney(obligations)}) sin margen sobrante para ahorro extra.`;
    } else {
        const realisticSave = obligations > 0 ? Math.min(idealSave, nextSafe) : idealSave;
        const targetDest = debtOverLimit
            ? `para abonar a tu deuda más cara (tu endeudamiento está en ${Math.round(debtPct)}%)`
            : (lowLiquidity
                ? `para fortalecer tu colchón de emergencia (hoy en ${hCtx.baseMonths.toFixed(1).replace('.', ',')} meses)`
                : 'para tus bolsillos de ahorro o inversión');
        const capNote = (obligations > 0 && realisticSave < idealSave)
            ? ` (ajustado a tu excedente libre real tras cubrir ${formatCompact(obligations)} en compromisos)`
            : ` (meta del ${targetPct}%)`;
        actionAdvice = ` Tras cubrir tus compromisos del ciclo${obligations > 0 ? ` (${formatCompact(obligations)})` : ''}, puedes apartar hasta <b>${formatMoney(realisticSave)}</b>${capNote} ${targetDest}.`;
    }
}

const bodyTxt = isRefund
    ? `Este reembolso reduce en <b>${formatMoney(amountCop)}</b> el gasto neto del mes sin sumar al tope de 1.400 UVT y deja <b>${accName}</b> en <b>${formatMoney(round2(curAccBal + deltaAmount))}</b>.`
    : `<b>${accName}</b> sube a <b>${formatMoney(round2(curAccBal + deltaAmount))}</b>.${actionAdvice}`;

const tipTone = (!isRefund && shortfall > 0) ? 'is-warn' : 'is-good';

box.innerHTML = `
    <div class="lumi-quincena-tip ${tipTone}">
        <div class="lumi-quincena-header">
            <span style="display:inline-flex; align-items:center; gap:5px;">${LUMI_SPARKLE_SVG} Tip de Lumi • ${isRefund ? 'Impacto Reembolso' : (shortfall > 0 ? 'Respaldo de Compromisos' : 'Impulso Financiero')}</span>
            <span class="lumi-quincena-badge">+${formatCompact(amountCop)}</span>
        </div>
        <div>${bodyTxt}</div>
        ${window.buildLumiHealthPillsHTML(pills)}
    </div>`;
};

document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => setTimeout(() => window.renderLumiQuincenaTipTx?.(), 30));
});
document.getElementById('account')?.addEventListener('change', () => window.renderLumiQuincenaTipTx?.());
// 2. Tip en Nueva Suscripción / Recurrente (con impacto en Flujo)
window.renderLumiQuincenaTipSub = () => {
    const box = document.getElementById('lumi-quincena-tip-sub');
    if (!box) return;
    if (document.getElementById('new-sub-type')?.value === 'income') {
        box.innerHTML = '';
        return;
    }
    const dateVal = document.getElementById('new-sub-next-date')?.value || '';
    const rawAmt = parseMoneyInput(document.getElementById('new-sub-amount')?.value || '0');
    const curr = document.getElementById('new-sub-currency')?.value || 'COP';
    const amount = typeof getRecurringAmountInCOP === 'function'
        ? getRecurringAmountInCOP({ amount: rawAmt, currency: curr })
        : rawAmt;
    if (!dateVal && amount <= 0) { box.innerHTML = ''; return; }

    const payDay = dateVal ? (Number(dateVal.split('-')[2]) || 1) : null;
    const label = document.getElementById('new-sub-name')?.value?.trim() || 'Pago recurrente';
    const plan = window.getQuincenaPlanSummary(amount, payDay);
    const hCtx = window.getLumiFinancialHealthContext(getMonthId(currentDate));
    const baseInc = hCtx.cap?.baseIncome || plan?.baseMonthlyIncome || hCtx.flow.inc || 0;
    const pctInc = (baseInc > 0 && amount > 0) ? round2((amount / baseInc) * 100) : 0;
    const healthPills = amount > 0 ? [
        baseInc > 0 ? { label: 'Flujo fijo', value: `${String(pctInc).replace('.', ',')}% ingreso`, tone: pctInc > 15 ? 'warn' : 'good' } : null,
        { label: 'Impacto anual', value: formatCompact(round2(amount * 12)), tone: 'neutral' }
    ] : [];
    box.innerHTML = plan ? window.buildLumiQuincenaTipHTML({ plan, label, payDay, amount, healthPills }) : '';
};
document.getElementById('new-sub-currency')?.addEventListener('change', () => window.renderLumiQuincenaTipSub?.());

// 3. Tip en Nueva Categoría, Editar Categoría y Editar Subcategoría
window.renderLumiQuincenaTipCat = () => {
    const hCtx = window.getLumiFinancialHealthContext(getMonthId(currentDate));
    const baseInc = hCtx.cap?.baseIncome || hCtx.flow.inc || 0;
    const makeCatPills = (amt) => (baseInc > 0 && amt > 0)
        ? [{ label: 'Peso en ingreso', value: `${Math.round((amt / baseInc) * 100)}%`, tone: (amt / baseInc) > 0.35 ? 'warn' : 'good' }]
        : [];

    const box = document.getElementById('lumi-quincena-tip-cat');
    if (box) {
        const amount = parseMoneyInput(document.getElementById('new-cat-limit')?.value || '0');
        const label = document.getElementById('new-cat-name')?.value?.trim() || 'Categoría';
        if (amount > 0) {
            const plan = window.getQuincenaPlanSummary(amount, null);
            box.innerHTML = plan ? window.buildLumiQuincenaTipHTML({ plan, label, payDay: null, amount, healthPills: makeCatPills(amount) }) : '';
        } else {
            box.innerHTML = '';
        }
    }

    const editCatBox = document.getElementById('lumi-quincena-tip-edit-cat');
    if (editCatBox) {
        const amount = parseMoneyInput(document.getElementById('cat-general-limit-input')?.value || '0');
        const label = document.getElementById('cat-edit-name-input')?.value?.trim() || 'Categoría';
        if (amount > 0) {
            const plan = window.getQuincenaPlanSummary(amount, null);
            editCatBox.innerHTML = plan ? window.buildLumiQuincenaTipHTML({ plan, label, payDay: null, amount, healthPills: makeCatPills(amount) }) : '';
        } else {
            editCatBox.innerHTML = '';
        }
    }

    const subcatBox = document.getElementById('lumi-quincena-tip-subcat');
    if (subcatBox) {
        const amount = parseMoneyInput(document.getElementById('subcat-general-limit-input')?.value || '0');
        const label = document.getElementById('subcat-edit-name-input')?.value?.trim() || 'Subcategoría';
        if (amount > 0) {
            const plan = window.getQuincenaPlanSummary(amount, null);
            subcatBox.innerHTML = plan ? window.buildLumiQuincenaTipHTML({ plan, label, payDay: null, amount, healthPills: makeCatPills(amount) }) : '';
        } else {
            subcatBox.innerHTML = '';
        }
    }
};

// 4. Tip en Nuevo Préstamo / Crédito (con impacto real en pilar Deuda)
window.renderLumiQuincenaTipDebt = () => {
    const box = document.getElementById('lumi-quincena-tip-debt');
    if (!box) return;

    const orig = parseMoneyInput(document.getElementById('new-debt-original')?.value || '0');
    const curr = parseMoneyInput(document.getElementById('new-debt-current')?.value || '0');
    const principal = curr > 0 ? curr : orig;
    let quota = parseMoneyInput(document.getElementById('new-debt-monthly-payment')?.value || '0');

    if (quota <= 0 && principal > 0) {
        const quotes = Math.max(1, Number(document.getElementById('new-debt-total-quotes')?.value) || 12);
        const rate = typeof parseRateInput === 'function'
            ? parseRateInput(document.getElementById('new-debt-rate')?.value || '0')
            : parseMoneyInput(document.getElementById('new-debt-rate')?.value || '0');
        const rType = document.getElementById('new-debt-rate-type')?.value || 'monthly';
        const mRate = rate > 0 ? (rType === 'annual' ? Math.pow(1 + rate / 100, 1 / 12) - 1 : rate / 100) : 0;
        quota = mRate > 0 ? round2((principal * mRate) / (1 - Math.pow(1 + mRate, -quotes))) : round2(principal / quotes);
    }

    if (quota <= 0) { box.innerHTML = ''; return; }

    const isPayroll = !!document.getElementById('new-debt-payroll')?.checked;
    const payDay = Number(document.getElementById('new-debt-payment-day')?.value) || null;
    const label = document.getElementById('new-debt-name')?.value?.trim() || 'Nuevo Crédito';
    const plan = window.getQuincenaPlanSummary(quota, isPayroll ? null : payDay, isPayroll);

    if (!plan) { box.innerHTML = ''; return; }

    const hCtx = window.getLumiFinancialHealthContext(getMonthId(currentDate));
    const baseInc = hCtx.cap?.baseIncome || plan.baseMonthlyIncome || 0;
    const curDebtPct = hCtx.cap?.usedPct || 0;
    const nextDebtPct = baseInc > 0 ? round2(((round2(hCtx.cap?.committedMonthly || 0) + quota) / baseInc) * 100) : 0;
    const maxDebt = hCtx.goals.debt || 30;
    const healthPills = [
        baseInc > 0 ? { label: 'Deuda', value: `${Math.round(curDebtPct)}% → ${Math.round(nextDebtPct)}% (tope ${maxDebt}%)`, tone: nextDebtPct > maxDebt ? 'danger' : (nextDebtPct > maxDebt * 0.85 ? 'warn' : 'good') } : null,
        principal > 0 ? { label: 'Patrimonio', value: `−${formatCompact(principal)} pasivo`, tone: 'neutral' } : null
    ];
    const tone = (baseInc > 0 && nextDebtPct > maxDebt) ? 'danger' : '';

    let customNote = '';
    if (plan.isMonthly) {
        customNote = isPayroll
            ? `Al ser <b>libranza</b>, descontará <b>${formatMoney(quota)}/mes</b> directamente de tu nómina mensual.`
            : `Una cuota estimada de <b>${formatMoney(quota)}/mes</b>${payDay ? ` (día de pago ${payDay})` : ''} se suma a tus compromisos del mes. Así queda tu neto libre proyectado:`;
    } else {
        customNote = isPayroll
            ? `Al ser <b>libranza</b>, descontará <b>${formatMoney(round2(quota / 2))}</b> en cada quincena (${formatMoney(quota)}/mes) directamente de tu nómina.`
            : `Una cuota estimada de <b>${formatMoney(quota)}/mes</b> encaja mejor en tu <b>${plan.targetQ}</b>${payDay ? ` (día de pago ${payDay})` : ''}. Así quedan tus saldos libres proyectados:`;
    }

    box.innerHTML = window.buildLumiQuincenaTipHTML({ plan, label, payDay: isPayroll ? null : payDay, amount: quota, customNote, healthPills, tone });
};

// 5. Tip en Nueva Tarjeta de Crédito (con impacto en Deuda)
window.renderLumiQuincenaTipCard = () => {
    const box = document.getElementById('lumi-quincena-tip-card');
    if (!box) return;

    const payDay = Number(document.getElementById('new-card-payment')?.value) || 0;
    const debt = parseMoneyInput(document.getElementById('new-card-debt')?.value || '0');
    let initQuota = parseMoneyInput(document.getElementById('new-card-initial-quota')?.value || '0');
    const mgmtFee = document.getElementById('new-card-has-mgmt-fee')?.checked
        ? parseMoneyInput(document.getElementById('new-card-mgmt-fee')?.value || '0')
        : 0;

    if (!payDay && debt <= 0 && initQuota <= 0 && mgmtFee <= 0) { box.innerHTML = ''; return; }
    if (initQuota <= 0 && debt > 0) initQuota = round2(debt / 12);

    const monthlyEst = round2(initQuota + mgmtFee);
    const label = document.getElementById('new-card-name')?.value?.trim() || 'Nueva Tarjeta';
    const plan = window.getQuincenaPlanSummary(monthlyEst, payDay || null);
    if (!plan) { box.innerHTML = ''; return; }

    const hCtx = window.getLumiFinancialHealthContext(getMonthId(currentDate));
    const baseInc = hCtx.cap?.baseIncome || plan.baseMonthlyIncome || 0;
    const curDebtPct = hCtx.cap?.usedPct || 0;
    const nextDebtPct = (baseInc > 0 && monthlyEst > 0) ? round2(((round2(hCtx.cap?.committedMonthly || 0) + monthlyEst) / baseInc) * 100) : curDebtPct;
    const maxDebt = hCtx.goals.debt || 30;
    const healthPills = monthlyEst > 0 && baseInc > 0
        ? [{ label: 'Deuda', value: `${Math.round(curDebtPct)}% → ${Math.round(nextDebtPct)}%`, tone: nextDebtPct > maxDebt ? 'danger' : (nextDebtPct > maxDebt * 0.85 ? 'warn' : 'good') }]
        : [];
    const tone = (baseInc > 0 && monthlyEst > 0 && nextDebtPct > maxDebt) ? 'danger' : '';

    let customNote = '';
    if (plan.isMonthly) {
        customNote = payDay
            ? `Con fecha límite el <b>día ${payDay}</b>, el extracto de esta tarjeta se cubrirá dentro de tu presupuesto mensual${monthlyEst > 0 ? ` (compromiso est. ${formatMoney(monthlyEst)}/mes)` : ''}.`
            : `Así queda tu neto libre mensual disponible para respaldar esta tarjeta:`;
    } else {
        customNote = payDay
            ? `Con fecha límite el <b>día ${payDay}</b>, el extracto de esta tarjeta se cubrirá con tu <b>${plan.targetQ}</b>${monthlyEst > 0 ? ` (compromiso est. ${formatMoney(monthlyEst)}/mes)` : ''}.`
            : `Tu <b>${plan.targetQ}</b> tiene más margen disponible para respaldar esta tarjeta.`;
    }

    box.innerHTML = window.buildLumiQuincenaTipHTML({ plan, label, payDay: payDay || null, amount: monthlyEst, customNote, healthPills, tone });
};

document.addEventListener('lumen:tx-modal-open', () => {
    setTimeout(() => {
        if (typeof window.scheduleTxLiveTipsUpdate === 'function') window.scheduleTxLiveTipsUpdate(true);
        else window.renderLumiQuincenaTipTx?.();
    }, 60);
});

['input', 'change'].forEach(evt => {
    document.addEventListener(evt, (e) => {
        const id = e.target?.id;
        if (['type', 'account', 'to-account', 'transfer-payment-mode', 'transfer-extra-charges', 'trans-category', 'trans-date', 'amount', 'description', 'trans-recurrence', 'trans-installments', 'trans-rate', 'trans-rate-type', 'trans-zero-interest', 'tx-is-refund-check', 'is-shared-expense', 'shared-owed-amount', 'tx-apply-tc-advance-fee'].includes(id)) {
            const isFastTyping = evt === 'input' && (id === 'amount' || id === 'description');
            if (typeof window.scheduleTxLiveTipsUpdate === 'function') window.scheduleTxLiveTipsUpdate(!isFastTyping);
            else window.renderLumiQuincenaTipTx?.();
        }
        if (['new-sub-name', 'new-sub-amount', 'new-sub-next-date'].includes(id)) window.renderLumiQuincenaTipSub();
        if (['new-cat-name', 'new-cat-limit', 'cat-edit-name-input', 'cat-general-limit-input', 'subcat-edit-name-input', 'subcat-general-limit-input'].includes(id)) window.renderLumiQuincenaTipCat();
        if (['new-debt-name', 'new-debt-original', 'new-debt-current', 'new-debt-total-quotes', 'new-debt-rate', 'new-debt-rate-type', 'new-debt-monthly-payment', 'new-debt-payment-day', 'new-debt-payroll'].includes(id)) window.renderLumiQuincenaTipDebt();
        if (['new-card-name', 'new-card-debt', 'new-card-initial-quota', 'new-card-payment', 'new-card-has-mgmt-fee', 'new-card-mgmt-fee'].includes(id)) window.renderLumiQuincenaTipCard();
    });
});

document.addEventListener('click', (e) => {
    if (e.target.closest('#fab-btn, .tx-type-btn')) setTimeout(() => window.renderLumiQuincenaTipTx(), 120);
    if (e.target.closest('#drawer-budget, #nav-budget, summary')) setTimeout(() => {
        window.renderLumiQuincenaTipCat();
        window.renderLumiQuincenaTipSub();
        window.renderLumiQuincenaTipDebt();
        window.renderLumiQuincenaTipCard();
    }, 120);
});

// Cierre limpio de Lumi (conservando RAM) o graduación en vivo de 1 toque desde sus burbujas
(() => {
    const lumiModal = document.getElementById('lumen-assistant-modal');
    if (!lumiModal || lumiModal.dataset.lumiActionBridgeBound === '1') return;
    lumiModal.dataset.lumiActionBridgeBound = '1';
    lumiModal.addEventListener('click', (e) => {
        const actBtn = e.target.closest('.lumi-action-btn[data-lumen-cmd]');
        if (!actBtn) return;
        if (isLumiVaultBlocked()) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }

        const cmdName = actBtn.getAttribute('data-lumen-cmd') || '';
        if (cmdName === 'setLumenMode' || cmdName === 'switchLumenModeFlow') {
            e.preventDefault();
            e.stopPropagation();

            let parsedArgs = [];
            try { parsedArgs = JSON.parse(actBtn.getAttribute('data-lumen-args') || '[]'); } catch (_) {}
            const targetMode = Array.isArray(parsedArgs) ? String(parsedArgs[0] || '').trim() : '';
            if (!targetMode) return;

            const lumiRow = actBtn.closest('.lumi-msg-row.is-lumi');
            const prevUserRow = lumiRow?.previousElementSibling;
            const replayQ = prevUserRow?.classList?.contains('is-user')
                ? (prevUserRow.querySelector('.lumi-bubble-user')?.textContent || '').trim()
                : '';

            cancelPendingLumiReply(false);
            if (typeof window.switchLumenModeFlow === 'function') {
                window.switchLumenModeFlow(targetMode, { source: 'lumi_bridge', skipConfirm: true });
            } else if (typeof window.setLumenMode === 'function') {
                window.setLumenMode(targetMode, { source: 'lumi_bridge' });
            }

            if (typeof syncLumiContextualChips === 'function') syncLumiContextualChips();
            renderLumiThreadFromHistory();

            if (replayQ) {
                scheduleLumiQuestion(replayQ, 140);
            }
            return;
        }

        cancelPendingLumiReply(false);
        lumiModal.classList.add('hidden');
    });
})();

const buildLumiMessageNode = (msg, isLastItem, allowActions = false) => {
    const row = document.createElement('div');
    row.className = `lumi-msg-row ${msg.role === 'user' ? 'is-user' : 'is-lumi'}`;

    if (msg.role === 'user') {
        const bubble = document.createElement('div');
        bubble.className = 'lumi-bubble-user';
        bubble.textContent = String(msg.text || '');
        row.appendChild(bubble);
        return row;
    }

    const bubble = document.createElement('div');
    bubble.className = 'lumi-bubble-lumi';

    const titleEl = document.createElement('strong');
    titleEl.className = 'lumi-bubble-title';
    titleEl.textContent = extractSafePlainTitle(msg.title || 'Lumi');

    const bodyEl = document.createElement('div');
    bodyEl.className = 'lumi-bubble-body';
    bodyEl.innerHTML = sanitizeLumiHtml(msg.answer || '');

    bubble.appendChild(titleEl);
    bubble.appendChild(bodyEl);

    const hasQuickOptions = isLastItem && Array.isArray(msg.quickOptions) && msg.quickOptions.length > 0;
    if (hasQuickOptions) {
        const optsWrap = document.createElement('div');
        optsWrap.className = 'lumi-quick-options';
        msg.quickOptions.forEach((opt) => {
            const optBtn = document.createElement('button');
            optBtn.type = 'button';
            optBtn.className = 'lumi-quick-opt-btn';
            optBtn.dataset.lumiQuickQ = String(opt.query || opt.label || '');
            optBtn.textContent = String(opt.label || '');
            optsWrap.appendChild(optBtn);
        });
        bubble.appendChild(optsWrap);
    } else if (allowActions && Array.isArray(msg.actions) && msg.actions.length > 0) {
        const actionsWrap = document.createElement('div');
        actionsWrap.className = 'lumi-action-bar';
        msg.actions.slice(0, 2).forEach((act) => {
            const actBtn = buildSafeLumiActionButton(act);
            if (actBtn) actionsWrap.appendChild(actBtn);
        });
        if (actionsWrap.childElementCount > 0) {
            bubble.appendChild(actionsWrap);
        }
    }

    row.appendChild(bubble);
    return row;
};

const renderLumiThreadFromHistory = () => {
    const threadEl = document.getElementById('lumen-assistant-thread');
    if (!threadEl) return false;

    const history = typeof window.LumiEngine?.getHistory === 'function' ? window.LumiEngine.getHistory() : [];
    threadEl.innerHTML = '';

    if (history.length === 0) {
        syncLumiThreadChrome(0);
        return false;
    }

    const recentLumiIds = new Set(
        history.filter((m) => m.role === 'lumi').slice(-3).map((m) => m.id)
    );

    const frag = document.createDocumentFragment();
    history.forEach((msg, idx) => {
        const allowActions = msg.role === 'lumi' && recentLumiIds.has(msg.id);
        frag.appendChild(buildLumiMessageNode(msg, idx === history.length - 1, allowActions));
    });
    threadEl.appendChild(frag);

    const userTurns = history.filter((m) => m.role === 'user').length;
    syncLumiThreadChrome(userTurns);
    return true;
};

const resetLumiThreadUi = (restoreWelcome = false) => {
    const threadEl = document.getElementById('lumen-assistant-thread');
    if (threadEl) threadEl.innerHTML = '';
    const respBox = document.getElementById('lumen-assistant-response');
    if (respBox) respBox.innerHTML = '';
    syncLumiThreadChrome(0);
    if (restoreWelcome) {
        renderLumiWelcomeCard();
        const scrollEl = document.getElementById('lumen-assistant-scroll');
        if (scrollEl) scrollEl.scrollTop = 0;
    }
};

window.addEventListener('lumen:vault-locked', () => {
    cancelPendingLumiReply(true);
    document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
    resetLumiThreadUi(false);
    window._lumenPulseBellSignals = [];
    window._lumenActiveSmartAlerts = [];
    clearDailyPulseDom();
    window.syncNotificationBellBadge?.();
});

const renderAssistantReply = (question) => {
    if (isLumiVaultBlocked() || typeof window.askLumi !== 'function') return;
    const res = window.askLumi(question);
    const threadEl = document.getElementById('lumen-assistant-thread');

    if (threadEl && typeof window.LumiEngine?.getHistory === 'function') {
        renderLumiThreadFromHistory();
        requestAnimationFrame(() => scrollLumiThreadToLatest(false));
        return;
    }

    const box = document.getElementById('lumen-assistant-response');
    if (box) {
        box.innerHTML = '';
        const titleEl = document.createElement('strong');
        titleEl.style.cssText = 'display:block; color:var(--accent); font-size:0.8125rem; margin-bottom:5px;';
        titleEl.textContent = extractSafePlainTitle(res?.title || 'Lumi');

        const bodyEl = document.createElement('div');
        bodyEl.innerHTML = sanitizeLumiHtml(res?.answer || '');

        box.appendChild(titleEl);
        box.appendChild(bodyEl);
    }
    document.getElementById('lumen-suggestions-wrap')?.classList.add('is-compact');
};

const appendPendingLumiTurnPreview = (questionText) => {
    const threadEl = document.getElementById('lumen-assistant-thread');
    if (!threadEl) return;

    const currentTurns = (typeof window.LumiEngine?.getHistory === 'function' ? window.LumiEngine.getHistory() : [])
        .filter((m) => m.role === 'user').length;
    syncLumiThreadChrome(currentTurns + 1);

    threadEl.querySelectorAll('.lumi-pending-preview').forEach((n) => n.remove());

    const userRow = document.createElement('div');
    userRow.className = 'lumi-msg-row is-user lumi-pending-preview';
    const userBubble = document.createElement('div');
    userBubble.className = 'lumi-bubble-user';
    userBubble.textContent = questionText;
    userRow.appendChild(userBubble);

    const thinkRow = document.createElement('div');
    thinkRow.className = 'lumi-msg-row is-lumi lumi-thinking-row lumi-pending-preview';
    const thinkBubble = document.createElement('div');
    thinkBubble.className = 'lumi-bubble-lumi';
    thinkBubble.innerHTML = `
        <div class="lumi-thinking lumi-thinking-indicator">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
            </svg>
            <span>Analizando tus cifras...</span>
        </div>
    `;
    thinkRow.appendChild(thinkBubble);

    threadEl.appendChild(userRow);
    threadEl.appendChild(thinkRow);

    const scrollEl = document.getElementById('lumen-assistant-scroll');
    if (scrollEl) {
        const noAnim = Boolean(document.body?.classList.contains('no-animations') || document.documentElement?.classList.contains('is-android'));
        scrollEl.scrollTo({ top: scrollEl.scrollHeight, behavior: noAnim ? 'auto' : 'smooth' });
    }
};

const scheduleLumiQuestion = (rawQuestion, baseDelayMs = 220) => {
    if (isLumiVaultBlocked()) return;
    const question = String(rawQuestion || '').trim();
    const fabBtn = document.getElementById('btn-open-lumi');
    const modalEl = document.getElementById('lumen-assistant-modal');
    if (!question) return;

    cancelPendingLumiReply(false);
    const scheduledEpoch = window.LumiEngine?.getEpoch?.() ?? 0;
    const noAnim = Boolean(document.body?.classList.contains('no-animations') || document.documentElement?.classList.contains('is-android'));
    const delay = noAnim ? 0 : baseDelayMs;

    if (delay === 0) {
        renderAssistantReply(question);
        return;
    }

    appendPendingLumiTurnPreview(question);
    if (fabBtn) fabBtn.classList.add('lumi-thinking');

    lumiReplyTimer = setTimeout(() => {
        lumiReplyTimer = null;
        if (fabBtn) fabBtn.classList.remove('lumi-thinking');
        if (isLumiVaultBlocked()) return;
        if ((window.LumiEngine?.getEpoch?.() ?? 0) !== scheduledEpoch) return;
        if (modalEl && modalEl.classList.contains('hidden')) return;
        renderAssistantReply(question);
    }, delay);
};

document.getElementById('lumen-assistant-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isLumiVaultBlocked()) return;
    const input = document.getElementById('lumen-assistant-input');
    if (!input || !input.value.trim()) return;
    const question = input.value;
    input.value = '';
    scheduleLumiQuestion(question, 220);
});

(() => {
    const lumiModal = document.getElementById('lumen-assistant-modal');
    if (!lumiModal || lumiModal.dataset.lumiDelegateBound === '1') return;
    lumiModal.dataset.lumiDelegateBound = '1';

    lumiModal.addEventListener('click', (e) => {
        if (isLumiVaultBlocked()) return;

        const clearBtn = e.target.closest('#btn-clear-lumi-chat');
        if (clearBtn) {
            cancelPendingLumiReply(true);
            window.LumiEngine?.clearSession?.();
            resetLumiThreadUi(true);
            if (typeof syncLumiContextualChips === 'function') syncLumiContextualChips();
            return;
        }

        const quickOptBtn = e.target.closest('.lumi-quick-opt-btn');
        if (quickOptBtn) {
            const q = quickOptBtn.dataset.lumiQuickQ;
            if (q) scheduleLumiQuestion(q, 180);
            return;
        }

        const chipBtn = e.target.closest('.lumen-chip-btn');
        if (chipBtn) {
            const q = chipBtn.getAttribute('data-q');
            if (q) scheduleLumiQuestion(q, 200);
        }
    });
})();

// ============================================================
// CONTROLADOR UI: MODAL DE CDT Y CDAT
// ============================================================
(function initCDTModule() {
    const STORAGE_KEY = 'lumen_cdts_v1';

    const loadCDTs = () => {
        try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
        catch (e) { return []; }
    };

    const saveCDTs = (list) => {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
    };

    const parseMoneyVal = (raw) => (typeof parseMoneyInput === 'function' ? parseMoneyInput(raw) : (parseFloat(String(raw || '').replace(/[^\d.-]/g, '')) || 0));
    const getLocalDateISO = () => new Date().toLocaleDateString('en-CA');

    // Convierte tasas como "11,5" o "11.5" -> 11.5
    const parseDecimalVal = (raw) => {
        if (typeof raw === 'number') return raw;
        const clean = String(raw || '').trim().replace(',', '.');
        return parseFloat(clean) || 0;
    };

    const fmtCOP = (val) => {
        const num = Number(val) || 0;
        const privOn = (typeof isPrivacyMode !== 'undefined' && isPrivacyMode)
            || localStorage.getItem('myFinancesPrivacyMode') === 'true';
        if (privOn) return num < 0 ? '-****' : '****';
        if (typeof formatMoney === 'function') return formatMoney(num);
        return new Intl.NumberFormat('es-CO', {
            style: 'currency',
            currency: 'COP',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(num);
    };

    const updateLivePreview = () => {
        if (typeof calculateCDTReturns !== 'function') return;

        const res = calculateCDTReturns({
            capital: parseMoneyVal(document.getElementById('cdt-capital')?.value),
            tasaEA: parseDecimalVal(document.getElementById('cdt-tasa')?.value),
            plazoDias: document.getElementById('cdt-plazo')?.value,
            baseDias: document.getElementById('cdt-base')?.value,
            retefuentePct: parseDecimalVal(document.getElementById('cdt-retefuente')?.value),
            periodicidad: document.getElementById('cdt-periodicidad')?.value
        });

        const brutoEl = document.getElementById('prev-cdt-bruto');
        const retEl = document.getElementById('prev-cdt-ret');
        const netoEl = document.getElementById('prev-cdt-neto');
        const totalEl = document.getElementById('prev-cdt-total');

        if (brutoEl) { brutoEl.classList.add('privacy-sensitive'); brutoEl.innerHTML = formatMoneyHtml(res.rendimientoBruto); }
        if (retEl) { retEl.classList.add('privacy-sensitive'); retEl.innerHTML = `-${formatMoneyHtml(res.retefuente)}`; }
        if (netoEl) { netoEl.classList.add('privacy-sensitive'); netoEl.innerHTML = `+${formatMoneyHtml(res.rendimientoNeto)}`; }
        if (totalEl) { totalEl.classList.add('privacy-sensitive'); totalEl.innerHTML = formatMoneyHtml(res.totalAcumulado); }
    };

    const renderCDTList = () => {
    const container = document.getElementById('cdt-list-container');
    if (!container) return;

    const fmtCOPHtml = (val) => (typeof formatMoneyHtml === 'function' ? formatMoneyHtml(Number(val) || 0) : fmtCOP(val));
    const list = loadCDTs();
    let totalCap = 0;
    let totalCausado = 0;
    let totalProyectado = 0;
    let totalWeightedRate = 0;
    let totalNextMonthEst = 0;
    let yieldsHtml = '';

    if (list.length === 0) {
        container.innerHTML = `<div class="extra-widget-empty">Aún no tienes CDT ni CDAT registrados.</div>`;
    } else {
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;

        const mappedHtml = list.map(item => {
            const isLiquidated = item.estado === 'liquidado';
            const status = typeof evaluateCDTStatus === 'function'
                ? evaluateCDTStatus(item)
                : { progresoPct: 0, diasRestantes: item.plazoDias, fechaVencimiento: '', estaVencido: false, rendimientoCausadoNeto: 0, proyeccionTotal: { rendimientoNeto: 0, totalAcumulado: item.capital } };

            const cleanEntity = String(item.entidad || 'Entidad').trim();
            const safeEntity = esc(cleanEntity);
            const tokens = window.LumenTheme?.resolveEntityTokens
                ? window.LumenTheme.resolveEntityTokens(item, item.id || cleanEntity)
                : { solid: 'var(--accent)', softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };

            const iconSoft = isLiquidated ? 'var(--sem-income-soft)' : tokens.softBg;
            const iconFg = isLiquidated ? 'var(--sem-income)' : tokens.fgOnCard;
            const iconSvg = typeof renderIcon === 'function'
                ? renderIcon(isLiquidated ? 'check' : 'trending-up', 17)
                : '';

            if (!isLiquidated) {
                const cap = Number(item.capital) || 0;
                totalCap += cap;
                totalCausado += status.rendimientoCausadoNeto || 0;
                totalProyectado += status.proyeccionTotal.rendimientoNeto || 0;
                totalWeightedRate += cap * (Number(item.tasaEA) || 0);

                if (typeof calculateCDTReturns === 'function' && !status.estaVencido) {
                    const next30 = calculateCDTReturns({ ...item, plazoDias: 30, periodicidad: 'vencimiento' });
                    totalNextMonthEst += next30.rendimientoNeto || 0;
                }

                yieldsHtml += `
                    <div class="acc-mate-row" style="cursor:default; margin-bottom:0;">
                        <div class="acc-mate-left">
                            <span class="entity-icon-box" style="--entity-soft:${escA(iconSoft)}; --entity-fg:${escA(iconFg)};">${iconSvg}</span>
                            <div class="acc-mate-copy">
                                <div class="acc-mate-title"><span>${safeEntity}</span></div>
                                <div class="acc-mate-sub">${esc(item.tipo)} · ${status.progresoPct}% completado</div>
                            </div>
                        </div>
                        <strong class="acc-mate-bal privacy-sensitive" style="color:var(--sem-income);">+${fmtCOPHtml(status.rendimientoCausadoNeto)}</strong>
                    </div>
                `;
            }

            const badgeCls = isLiquidated ? 'good' : (item.tipo === 'CDAT' ? 'neutral' : '');
            const tasaFormatted = esc(String(item.tasaEA).replace('.', ','));
            const liqBtnStyle = status.estaVencido
                ? 'color:var(--sem-income); border-color:var(--sem-income-soft); background-color:var(--sem-income-soft); font-weight:800;'
                : '';
            const settledGain = Math.max(0, round2((Number(item.montoLiquidado) || 0) - (Number(item.capital) || 0)));
            const progressPct = isLiquidated ? 100 : Math.min(100, Math.max(0, Number(status.progresoPct) || 0));

            return `
                <article class="cdt-mate-card ${isLiquidated ? 'is-settled' : ''}">
                    <div class="cdt-mate-top">
                        <div class="acc-mate-left">
                            <span class="entity-icon-box" style="--entity-soft:${escA(iconSoft)}; --entity-fg:${escA(iconFg)};">${iconSvg}</span>
                            <div class="acc-mate-copy">
                                <div class="acc-mate-title" style="flex-wrap:wrap;">
                                    <span>${safeEntity}</span>
                                    <span class="widget-badge ${badgeCls}" style="font-size:0.5938rem; padding:1px 7px;">${esc(isLiquidated ? `${item.tipo} · Liquidado` : item.tipo)}</span>
                                </div>
                                <div class="acc-mate-sub">${tasaFormatted}% E.A. · ${Number(item.plazoDias) || 0} días · <span style="white-space:nowrap;">${isLiquidated ? `Liquidado ${esc(item.fechaLiquidacion || '')}` : `Vence ${esc(status.fechaVencimiento)}`}</span></div>
                            </div>
                        </div>
                        <div class="pocket-mate-tools">
                            ${!isLiquidated ? `<button type="button" class="mini-action-btn" data-liq-cdt="${escA(item.id)}" style="padding:5px 10px; font-size:0.6875rem; ${liqBtnStyle}">Liquidar</button>` : ''}
                            <button type="button" class="btn-icon-only" style="color:var(--sem-danger);" title="Eliminar título" aria-label="Eliminar ${escA(cleanEntity)}" data-del-cdt="${escA(item.id)}">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                            </button>
                        </div>
                    </div>
                    <div class="cdt-meta-row">
                        <span>Capital: <b class="privacy-sensitive">${fmtCOPHtml(item.capital)}</b></span>
                        <strong class="privacy-sensitive" style="color:var(--sem-income);">+${fmtCOPHtml(isLiquidated ? settledGain : status.proyeccionTotal.rendimientoNeto)} neto</strong>
                    </div>
                    <div class="cdt-bar-track">
                        <div class="cdt-bar-fill ${isLiquidated || status.estaVencido ? 'is-done' : ''}" style="width:${progressPct}%;"></div>
                    </div>
                    <div class="cdt-foot-row">
                        <span class="privacy-sensitive">${isLiquidated ? `Recibido: ${fmtCOP(item.montoLiquidado || item.capital)}` : `Causado hoy: +${fmtCOP(status.rendimientoCausadoNeto)}`}</span>
                        <span>${isLiquidated ? 'Cerrado ✓' : (status.estaVencido ? '¡Vencido!' : `Faltan ${status.diasRestantes} días (${status.progresoPct}%)`)}</span>
                    </div>
                </article>
            `;
        }).join('');
        container.innerHTML = mappedHtml;
    }

    // Totales en Hero principal
    const capEl = document.getElementById('cdt-total-capital');
    const netEl = document.getElementById('cdt-total-net-return');
    const projEl = document.getElementById('cdt-total-projected');
    if (capEl) {
        capEl.innerHTML = fmtCOPHtml(totalCap);
        capEl.className = 'hero-amount privacy-sensitive';
        capEl.style.color = 'var(--hero-ink)';
        if (typeof fitAmountTextSize === 'function') {
            fitAmountTextSize(capEl, totalCap, 30, 19);
        }
    }
    if (netEl) { netEl.classList.add('privacy-sensitive'); netEl.innerHTML = `+${fmtCOPHtml(totalCausado)}`; }
    if (projEl) { projEl.classList.add('privacy-sensitive'); projEl.innerHTML = `+${fmtCOPHtml(totalProyectado)}`; }

    // Totales en subvista de Rendimientos
    const detEl = document.getElementById('cdt-yields-detail-total');
    const listEl = document.getElementById('cdt-yields-list');
    const avgRateEl = document.getElementById('cdt-avg-rate');
    const nextMonthEl = document.getElementById('cdt-next-month-est');

    const avgRate = totalCap > 0 ? (totalWeightedRate / totalCap).toFixed(2) : '0';

    if (detEl) {
        detEl.innerHTML = fmtCOPHtml(totalCausado);
        detEl.className = 'hero-amount privacy-sensitive';
        detEl.style.color = 'var(--hero-ink)';
        if (typeof fitAmountTextSize === 'function') {
            fitAmountTextSize(detEl, totalCausado, 30, 19);
        }
    }
    if (avgRateEl) avgRateEl.textContent = `${avgRate.replace('.', ',')}% E.A.`;
    if (nextMonthEl) {
        nextMonthEl.classList.add('privacy-sensitive');
        nextMonthEl.innerHTML = `+${fmtCOPHtml(totalNextMonthEst)}`;
    }
    if (listEl) listEl.innerHTML = yieldsHtml || '<div class="extra-widget-empty">Aún no hay ganancias causadas.</div>';

    // Gráfica de barras con el rendimiento mensual real de los últimos 6 meses
    const chartEl = document.getElementById('cdt-yields-chart');
    if (chartEl) {
        const refNow = typeof currentDate !== 'undefined' ? new Date(currentDate) : new Date();
        const todayEnd = new Date(refNow.getFullYear(), refNow.getMonth(), refNow.getDate(), 23, 59, 59);
        const monthsMeta = [];

        for (let i = 5; i >= 0; i--) {
            const mStart = new Date(refNow.getFullYear(), refNow.getMonth() - i, 1, 0, 0, 0);
            const mEndRaw = new Date(refNow.getFullYear(), refNow.getMonth() - i + 1, 0, 23, 59, 59);
            const mEnd = i === 0 ? todayEnd : mEndRaw;
            let monthNet = 0;

            if (typeof calculateCDTReturns === 'function') {
                list.forEach(item => {
                    if (!item.fechaApertura || !(Number(item.capital) > 0)) return;
                    const [oy, om, od] = String(item.fechaApertura).split('-').map(Number);
                    if (!oy || !om || !od) return;
                    const openDt = new Date(oy, om - 1, od, 0, 0, 0);
                    const termDays = Math.max(1, Number(item.plazoDias) || 1);
                    let capEndDt = new Date(openDt.getTime() + termDays * 86400000);

                    if (item.estado === 'liquidado' && item.fechaLiquidacion) {
                        const [ly, lm, ld] = String(item.fechaLiquidacion).split('-').map(Number);
                        if (ly && lm && ld) {
                            const liqDt = new Date(ly, lm - 1, ld, 23, 59, 59);
                            if (liqDt < capEndDt) capEndDt = liqDt;
                        }
                    }

                    const effStart = mStart > openDt ? mStart : openDt;
                    const effEnd = mEnd < capEndDt ? mEnd : capEndDt;
                    if (effEnd <= effStart) return;

                    const daysAtStart = Math.max(0, Math.min(termDays, Math.floor((effStart - openDt) / 86400000)));
                    const daysAtEnd = Math.max(daysAtStart, Math.min(termDays, Math.ceil((effEnd - openDt) / 86400000)));
                    if (daysAtEnd <= daysAtStart) return;

                    const yEnd = calculateCDTReturns({ ...item, plazoDias: daysAtEnd, periodicidad: 'vencimiento' }).rendimientoNeto || 0;
                    const yStart = daysAtStart > 0
                        ? (calculateCDTReturns({ ...item, plazoDias: daysAtStart, periodicidad: 'vencimiento' }).rendimientoNeto || 0)
                        : 0;
                    monthNet = round2(monthNet + Math.max(0, round2(yEnd - yStart)));
                });
            }

            monthsMeta.push({
                label: mStart.toLocaleDateString('es-CO', { month: 'short' }).replace('.', ''),
                fullLabel: `${mStart.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '').toUpperCase()} ${mStart.getFullYear()}`,
                value: monthNet
            });
        }

        const maxV = Math.max(...monthsMeta.map(m => m.value), 1);
        const tooltipEl = document.getElementById('cdt-chart-tooltip-val');
        const tooltipDateEl = document.getElementById('cdt-chart-tooltip-date');
        const lastMonth = monthsMeta[monthsMeta.length - 1] || { value: 0, fullLabel: 'HOY' };
        if (tooltipEl) {
            tooltipEl.classList.add('privacy-sensitive');
            tooltipEl.innerHTML = fmtCOPHtml(lastMonth.value);
        }
        if (tooltipDateEl) tooltipDateEl.textContent = lastMonth.fullLabel;

        chartEl.innerHTML = monthsMeta.map((m, i) => {
            const h = m.value > 0 ? Math.max(8, Math.round((m.value / maxV) * 56)) : 4;
            const isLast = i === monthsMeta.length - 1;
            return `
                <button type="button" class="earnings-bar-btn ${isLast ? 'is-active' : ''}" data-cdt-bar-val="${m.value}" data-cdt-bar-label="${m.fullLabel}" style="flex:1; height:100%;">
                    <div class="earnings-bar-fill" style="height:${h}px;"></div>
                    <span class="earnings-bar-lbl" style="text-transform:uppercase;">${m.label}</span>
                </button>
            `;
        }).join('');

        chartEl.onclick = (ev) => {
            const barBtn = ev.target.closest('[data-cdt-bar-val]');
            if (!barBtn || !tooltipEl) return;
            chartEl.querySelectorAll('.earnings-bar-btn').forEach(b => b.classList.remove('is-active'));
            barBtn.classList.add('is-active');
            tooltipEl.innerHTML = fmtCOPHtml(parseFloat(barBtn.getAttribute('data-cdt-bar-val')) || 0);
            if (tooltipDateEl) tooltipDateEl.textContent = barBtn.getAttribute('data-cdt-bar-label') || 'HOY';
        };
    }

    // Eventos para liquidar títulos (abona capital como ajuste + rendimientos como ingreso)
    container.querySelectorAll('[data-liq-cdt]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-liq-cdt');
            const currentList = loadCDTs();
            const target = currentList.find(x => String(x.id) === String(id));
            if (!target || target.estado === 'liquidado' || typeof openQuickActionModal !== 'function') return;

            const st = typeof evaluateCDTStatus === 'function'
                ? evaluateCDTStatus(target)
                : { estaVencido: false, rendimientoCausadoNeto: 0, proyeccionTotal: { totalAcumulado: target.capital } };
            const suggestedTotal = st.estaVencido
                ? round2(st.proyeccionTotal.totalAcumulado || target.capital)
                : round2((Number(target.capital) || 0) + (st.rendimientoCausadoNeto || 0));

            openQuickActionModal({
                title: `Liquidar ${target.tipo}`,
                subtitle: `${target.entidad} • Capital ${fmtCOP(target.capital)}`,
                infoLabel: st.estaVencido ? 'Total proyectado al vencimiento:' : 'Capital + causado a hoy:',
                infoValue: fmtCOP(suggestedTotal),
                showAccountSelect: true,
                accountLabel: 'Cuenta donde ingresa el dinero',
                amountLabel: 'Monto neto total recibido ($)',
                defaultAmount: suggestedTotal,
                submitLabel: 'Confirmar Liquidación',
                onConfirm: (receivedAmt, destAccId) => {
                    if (receivedAmt <= 0 || !destAccId) return false;
                    const now = new Date();
                    const mId = getMonthId(now);
                    const dateFmt = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
                    const capOrig = round2(Number(target.capital) || 0);
                    const returnedCap = Math.min(receivedAmt, capOrig);
                    const netYield = Math.max(0, round2(receivedAmt - capOrig));
                    const allocId = (off) => (typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime() + off) : (now.getTime() + off));

                    if (returnedCap > 0) {
                        financeData.transactions.push({
                            id: allocId(0),
                            monthId: mId,
                            type: 'income',
                            status: 'closed',
                            account: destAccId,
                            description: `Capital ${target.tipo} (${target.entidad})`,
                            amount: returnedCap,
                            date: dateFmt,
                            isAdjustment: true
                        });
                    }
                    if (netYield > 0) {
                        const yieldCat = (financeData.categories?.income || []).find(c => stripLeadingEmoji(c.name) === 'Rendimientos');
                        financeData.transactions.push({
                            id: allocId(10),
                            monthId: mId,
                            type: 'income',
                            status: 'closed',
                            account: destAccId,
                            category: yieldCat ? yieldCat.name : 'Rendimientos',
                            subcategory: 'General',
                            description: `Rendimientos ${target.tipo} (${target.entidad})`,
                            amount: netYield,
                            date: dateFmt,
                            isAdjustment: false
                        });
                    }

                    target.estado = 'liquidado';
                    target.fechaLiquidacion = getLocalDateISO();
                    target.montoLiquidado = round2(receivedAmt);
                    target.cuentaDestino = destAccId;
                    saveCDTs(currentList);
                    localStorage.setItem('myFinances', JSON.stringify(financeData));

                    renderCDTList();
                    if (typeof updateDashboard === 'function') updateDashboard();
                    return true;
                }
            });
        });
    });

    // Eventos para eliminar títulos con confirmación segura
    container.querySelectorAll('[data-del-cdt]').forEach(btn => {
        btn.addEventListener('click', () => {
            const id = btn.getAttribute('data-del-cdt');
            const targetItem = loadCDTs().find(x => String(x.id) === String(id));
            const executeDel = () => {
                saveCDTs(loadCDTs().filter(x => String(x.id) !== String(id)));
                renderCDTList();
                if (typeof updateLivePreview === 'function') updateLivePreview();
                if (typeof updateDashboard === 'function') updateDashboard();
            };
            if (typeof window.openBentoConfirmModal === 'function') {
                const escC = window.escapeHtml || ((s) => String(s ?? ''));
                window.openBentoConfirmModal({
                    title: 'Eliminar título de Renta Fija',
                    subtitle: targetItem ? `${targetItem.tipo} • ${targetItem.entidad}` : 'CDT / CDAT',
                    message: `¿Confirmas que deseas eliminar este registro${targetItem ? ` de <b>${escC(targetItem.entidad)}</b>` : ''}? Recuerda registrar primero el ingreso en tu cuenta si ya venció.`,
                    confirmText: 'Sí, eliminar',
                    cancelText: 'Cancelar',
                    danger: true,
                    onConfirm: executeDel
                });
            } else if (confirm('¿Eliminar este título CDT/CDAT?')) {
                executeDel();
            }
        });
    });
};

    const bindCDTEvents = () => {
        const modal = document.getElementById('cdt-modal');
        const openBtn = document.getElementById('drawer-cdt');
        const closeBtn = document.getElementById('close-cdt-modal-btn');
        const form = document.getElementById('cdt-form');
        const fechaInput = document.getElementById('cdt-fecha');

        if (!modal || modal.dataset.cdtBound === '1') return;
        modal.dataset.cdtBound = '1';

        const syncDefaultCdtBaseSelect = () => {
            const baseSel = document.getElementById('cdt-base');
            const prefBase = window.LumenCalc?.getCalcOptions?.()?.cdtYearBase;
            if (baseSel && (prefBase === 360 || prefBase === 365)) {
                baseSel.value = String(prefBase);
            }
        };

        if (fechaInput && !fechaInput.value) {
            fechaInput.value = getLocalDateISO();
        }
        syncDefaultCdtBaseSelect();

        openBtn?.addEventListener('click', () => {
            if (typeof closeSideDrawer === 'function') closeSideDrawer();
            if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
            
            document.getElementById('cdt-yields-view')?.classList.add('hidden');
            document.getElementById('cdt-main-view')?.classList.remove('hidden');
            if (!parseMoneyVal(document.getElementById('cdt-capital')?.value)) {
                syncDefaultCdtBaseSelect();
            }
            
            modal.classList.remove('hidden');
            renderCDTList();
            if (typeof updateLivePreview === 'function') updateLivePreview();
        });

        const closeCdtModal = (e) => {
            if (e) e.stopPropagation();
            modal.classList.add('hidden');
            if (window._returnToMonthlyRecapAfterCdt) {
                window._returnToMonthlyRecapAfterCdt = false;
                const recapEl = document.getElementById('monthly-recap-modal');
                if (recapEl) {
                    recapEl.classList.remove('hidden');
                    if (typeof window.renderMonthlyRecapView === 'function') window.renderMonthlyRecapView();
                }
            }
        };
        closeBtn?.addEventListener('click', closeCdtModal);
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeCdtModal(e);
        });

        document.getElementById('btn-open-cdt-yields')?.addEventListener('click', () => {
            document.getElementById('cdt-main-view')?.classList.add('hidden');
            document.getElementById('cdt-yields-view')?.classList.remove('hidden');
            modal.querySelector('.modal-content')?.scrollTo({ top: 0, behavior: 'smooth' });
        });

        document.getElementById('btn-close-cdt-yields')?.addEventListener('click', () => {
            document.getElementById('cdt-yields-view')?.classList.add('hidden');
            document.getElementById('cdt-main-view')?.classList.remove('hidden');
        });

        // EVENTO DEL BOTÓN (?)
        document.getElementById('btn-help-cdt-yields')?.addEventListener('click', () => {
        alert('¿Cómo se calcula esto?\n\nLa "Ganancia total recibida" es el dinero que ya es tuyo matemáticamente a la fecha de hoy, basado en los días transcurridos desde que abriste cada título.\n\nLumen calcula el interés compuesto diario y le resta automáticamente la retención en la fuente (si aplica).');
    });

        document.querySelectorAll('.cdt-type-pill').forEach(pill => {
            pill.addEventListener('click', () => {
                document.querySelectorAll('.cdt-type-pill').forEach(p => {
                    p.style.background = 'transparent';
                    p.style.color = 'var(--text-muted)';
                });
                pill.style.background = 'var(--accent)';
                pill.style.color = '#ffffff';
                const plazoEl = document.getElementById('cdt-plazo');
                if (pill.dataset.type === 'CDAT' && plazoEl && Number(plazoEl.value) === 90) plazoEl.value = 30;
                if (pill.dataset.type === 'CDT' && plazoEl && Number(plazoEl.value) < 30) plazoEl.value = 90;
                if (typeof updateLivePreview === 'function') updateLivePreview();
            });
        });

        document.querySelectorAll('.cdt-quick-days').forEach(btn => {
            btn.addEventListener('click', () => {
                const plazoEl = document.getElementById('cdt-plazo');
                if (plazoEl) plazoEl.value = btn.dataset.days;
                if (typeof updateLivePreview === 'function') updateLivePreview();
            });
        });

        ['input', 'change', 'keyup'].forEach(evt => {
            form?.addEventListener(evt, () => {
                if (typeof updateLivePreview === 'function') setTimeout(updateLivePreview, 0);
            });
        });

        form?.addEventListener('submit', (e) => {
            e.preventDefault();
            const capital = parseMoneyVal(document.getElementById('cdt-capital')?.value);
            const tasaEA = Math.max(0, Math.min(100, parseDecimalVal(document.getElementById('cdt-tasa')?.value)));
            const plazoDias = Math.max(1, Math.min(3650, Math.round(Number(document.getElementById('cdt-plazo')?.value) || 0)));
            const retefuentePct = Math.max(0, Math.min(50, parseDecimalVal(document.getElementById('cdt-retefuente')?.value)));

            if (capital <= 0) {
                alert('Ingresa un capital invertido mayor a $0.');
                return;
            }
            if (tasaEA <= 0) {
                alert('Ingresa una tasa Efectiva Anual (E.A.) válida.');
                return;
            }

            const tipo = document.querySelector('input[name="cdt-tipo"]:checked')?.value || 'CDT';
            const list = loadCDTs();
            list.unshift({
                id: 'cdt_' + Date.now(),
                tipo,
                entidad: (document.getElementById('cdt-entidad')?.value.trim() || 'Entidad').slice(0, 80),
                capital,
                tasaEA,
                plazoDias,
                baseDias: Number(document.getElementById('cdt-base')?.value) === 365 ? 365 : 360,
                retefuentePct,
                periodicidad: document.getElementById('cdt-periodicidad')?.value || 'vencimiento',
                fechaApertura: document.getElementById('cdt-fecha')?.value || getLocalDateISO(),
                estado: 'activo'
            });
            saveCDTs(list);
            form.reset();
            document.querySelectorAll('.cdt-type-pill').forEach(p => {
                const isDefault = p.dataset.type === 'CDT';
                p.style.background = isDefault ? 'var(--accent)' : 'transparent';
                p.style.color = isDefault ? '#ffffff' : 'var(--text-muted)';
            });
            if (fechaInput) fechaInput.value = getLocalDateISO();
            if (typeof updateLivePreview === 'function') updateLivePreview();
            renderCDTList();
            if (typeof updateDashboard === 'function') updateDashboard();
        });
    };

    window.renderCDTModule = () => {
        renderCDTList();
        updateLivePreview();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindCDTEvents);
    } else {
        bindCDTEvents();
    }
})();

// ==========================================
// UI DEL ASISTENTE LOCAL LUMI (CON SUGERENCIAS CONTEXTUALES)
// ==========================================
let lastLumiContext = { key: 'home', at: 0 };

document.addEventListener('click', (e) => {
    const el = e.target.closest('#nav-home, #nav-movements, #drawer-cards, #drawer-debts, #drawer-debt-planner, #drawer-salary, #menu-salary-btn, #drawer-tax, #menu-tax-params-btn, #drawer-budget, #nav-budget, #drawer-expenses, #drawer-cdt, #drawer-trip-mode, #widget-financial-health, #drawer-health');
    if (!el) return;
    const id = el.id;
    let ctx = 'home';
    if (id === 'drawer-cards') ctx = 'cards';
    else if (id === 'drawer-debts' || id === 'drawer-debt-planner') ctx = 'debts';
    else if (id === 'drawer-salary' || id === 'menu-salary-btn' || id === 'drawer-tax' || id === 'menu-tax-params-btn') ctx = 'salary';
    else if (id === 'drawer-budget' || id === 'nav-budget' || id === 'drawer-expenses') ctx = 'budget';
    else if (id === 'drawer-cdt') ctx = 'cdt';
    else if (id === 'drawer-trip-mode') ctx = 'trip';
    else if (id === 'widget-financial-health' || id === 'drawer-health') ctx = 'health';
    lastLumiContext = { key: ctx, at: Date.now() };
}, true);

const detectActiveLumiContext = () => {
    const isVis = (id) => {
        const el = document.getElementById(id);
        return !!(el && !el.classList.contains('hidden'));
    };
    if (isVis('health-modal')) return 'health';
    if (isVis('cards-modal') || isVis('card-extra-info')) return 'cards';
    if (isVis('debts-modal') || isVis('debt-planner-modal') || isVis('debt-extra-info')) return 'debts';
    if (isVis('profile-salary-view') || isVis('profile-tax-params-view')) return 'salary';
    if (isVis('budget-page-view') || isVis('expenses-modal') || isVis('budget-calibrator-modal')) return 'budget';
    if (isVis('cdt-modal')) return 'cdt';
    if (typeof financeData !== 'undefined' && financeData?.tripMode?.active) return 'trip';
    if (lastLumiContext.key !== 'home' && (Date.now() - lastLumiContext.at) < 120000) return lastLumiContext.key;
    return 'home';
};

const syncLumiContextualChips = () => {
    const activeMode = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'expert';
    const rawCtx = detectActiveLumiContext();
    const hasActiveCdt = typeof getCDTPortfolioInsights === 'function' && getCDTPortfolioInsights().cantidadActivos > 0;
    const cdtDefaultQ = hasActiveCdt ? '¿Cómo van los rendimientos de mis CDTs?' : '¿Qué diferencia hay entre un CDT y CDAT?';

    const presetsByMode = {
        essential: {
            cards: {
                heading: 'Sugerencias para tus Tarjetas:',
                items: [
                    { q: '¿Cuánto debo en mis tarjetas?', label: '¿Cuánto debo en mis tarjetas?' },
                    { q: '¿Cuánto puedo gastar hoy sin descuadrarme?', label: '¿Cuánto puedo gastar hoy?' },
                    { q: '¿Me alcanza para comprar algo de 50.000?', label: '¿Me alcanza para comprar algo de $ 50.000?' },
                    { q: '¿Cómo voy con mi presupuesto?', label: '¿Cómo voy con mi presupuesto?' },
                    { q: '¿Cómo está mi salud financiera?', label: '¿Cómo está mi salud financiera?' }
                ]
            },
            debts: {
                heading: 'Sugerencias para tus Préstamos:',
                items: [
                    { q: '¿Cuánto debo en total?', label: '¿Cuánto debo en préstamos y tarjetas?' },
                    { q: '¿Cómo está mi salud financiera?', label: '¿Cómo está mi salud financiera?' },
                    { q: '¿Cuánto puedo gastar hoy sin descuadrarme?', label: '¿Cuánto puedo gastar hoy?' },
                    { q: '¿Qué es el método avalancha?', label: '¿Qué es el método Avalancha?' },
                    { q: '¿Cuánto tengo ahorrado en bolsillos?', label: '¿Cuánto tengo ahorrado en bolsillos?' }
                ]
            },
            budget: {
                heading: 'Sugerencias para tu Presupuesto:',
                items: [
                    { q: '¿Cómo voy con mi presupuesto?', label: '¿Cómo voy con mi presupuesto?' },
                    { q: '¿En qué se me fue la plata este mes?', label: '¿En qué gasté más este mes?' },
                    { q: '¿Cómo voy a cerrar el mes?', label: '¿Cómo voy a cerrar el mes?' },
                    { q: '¿Cuál es mi tasa de ahorro este mes?', label: '¿Cuál es mi tasa de ahorro este mes?' },
                    { q: '¿Cuánto recibí este mes?', label: '¿Cuáles fueron mis ingresos este mes?' }
                ]
            },
            health: {
                heading: 'Sugerencias de Salud Financiera:',
                items: [
                    { q: '¿Cómo está mi salud financiera?', label: 'Ver mi puntaje de Salud Financiera' },
                    { q: '¿Cuánto puedo gastar hoy sin descuadrarme?', label: '¿Cuál es mi Libre Seguro Hoy?' },
                    { q: '¿Cuál es mi tasa de ahorro este mes?', label: '¿Cuál es mi tasa de ahorro este mes?' },
                    { q: '¿Cuánto debo en total?', label: '¿Cuánto debo en total?' },
                    { q: '¿Cuánto tengo ahorrado en bolsillos?', label: '¿Cuánto tengo ahorrado en bolsillos?' }
                ]
            },
            home: {
                heading: 'Prueba preguntarme:',
                items: [
                    { q: '¿Cuánto puedo gastar hoy sin descuadrarme?', label: '¿Cuánto puedo gastar hoy?' },
                    { q: '¿Me alcanza para comprar algo de 50.000?', label: '¿Me alcanza para comprar algo de $ 50.000?' },
                    { q: '¿Cómo voy con mi presupuesto?', label: '¿Cómo voy con mi presupuesto este mes?' },
                    { q: '¿En qué se me fue la plata este mes?', label: '¿En qué gasté más este mes?' },
                    { q: '¿Cuánto debo en total?', label: '¿Cuánto debo en tarjetas y préstamos?' }
                ]
            }
        },
        intermediate: {
            cards: {
                heading: 'Sugerencias para tus Tarjetas:',
                items: [
                    { q: '¿Con qué tarjeta me conviene pagar hoy?', label: '¿Con qué tarjeta me conviene pagar hoy?' },
                    { q: '¿Cuándo cortan mis tarjetas?', label: '¿Cuándo cortan y vencen mis tarjetas?' },
                    { q: '¿Qué termino de pagar este mes?', label: '¿Qué cuotas termino de pagar este mes?' },
                    { q: '¿Cuánto pago si difiero 600.000 a 6 cuotas?', label: '¿Cuánto pago si difiero $ 600.000 a 6 cuotas?' },
                    { q: '¿Cuánto debo en mis tarjetas?', label: '¿Cuánto debo en mis tarjetas?' }
                ]
            },
            debts: {
                heading: 'Sugerencias para tus Deudas:',
                items: [
                    { q: '¿Cuánto debo en total?', label: '¿Cuánto debo en total?' },
                    { q: '¿Qué termino de pagar este mes?', label: '¿Qué obligaciones termino este mes?' },
                    { q: '¿Cómo está mi salud financiera?', label: 'Ver puntaje y 3 pilares de salud' },
                    { q: '¿Qué es el método avalancha?', label: '¿Qué es el método Avalancha?' },
                    { q: '¿Cuánto puedo gastar hoy sin descuadrarme?', label: '¿Cuál es mi Libre Seguro Hoy?' }
                ]
            },
            budget: {
                heading: 'Sugerencias para tu Presupuesto:',
                items: [
                    { q: '¿Cómo voy con mi presupuesto?', label: '¿Cómo voy con mi presupuesto?' },
                    { q: '¿En qué se me fue la plata este mes?', label: '¿En qué se me fue la plata este mes?' },
                    { q: '¿Tengo gasto hormiga este mes?', label: '¿Tengo gasto hormiga este mes?' },
                    { q: '¿Cuánto pago en suscripciones al mes?', label: '¿Cuánto pago en recurrentes al mes?' },
                    { q: '¿Cómo voy a cerrar el mes?', label: '¿Cómo voy a cerrar el mes?' }
                ]
            },
            health: {
                heading: 'Sugerencias de Salud Financiera:',
                items: [
                    { q: '¿Cómo está mi salud financiera?', label: 'Ver puntaje y 3 pilares de salud' },
                    { q: 'Dame mi pulso de hoy', label: 'Dame mi pulso financiero de hoy' },
                    { q: '¿Cuánto puedo gastar hoy sin descuadrarme?', label: '¿Cuál es mi Libre Seguro Hoy?' },
                    { q: '¿Cuál es mi tasa de ahorro este mes?', label: '¿Cuál es mi tasa de ahorro este mes?' },
                    { q: '¿Cuánto tengo en mi fondo de emergencia?', label: '¿Cuántos meses cubre mi liquidez?' }
                ]
            },
            trip: {
                heading: 'Sugerencias para tu Modo Viaje:',
                items: [
                    { q: '¿Cómo va mi viaje activo?', label: '¿Cómo va el gasto de mi viaje activo?' },
                    { q: '¿Con qué tarjeta me conviene pagar hoy?', label: '¿Con qué tarjeta me conviene pagar hoy?' },
                    { q: '¿Me alcanza para comprar algo de 100.000?', label: '¿Me alcanza para un gusto de $ 100.000?' },
                    { q: '¿Cuánto tengo ahorrado en bolsillos?', label: '¿Cuánto tengo ahorrado en bolsillos?' },
                    { q: '¿Cómo va mi mapa de calor este mes?', label: '¿Cómo va mi mapa de calor este mes?' }
                ]
            },
            home: {
                heading: 'Prueba preguntarme:',
                items: [
                    { q: 'Dame mi pulso de hoy', label: 'Dame mi pulso financiero de hoy' },
                    { q: '¿Me alcanza para comprar algo de 50.000?', label: '¿Me alcanza para comprar algo de $ 50.000?' },
                    { q: '¿Con qué tarjeta me conviene pagar hoy?', label: '¿Con qué tarjeta me conviene pagar hoy?' },
                    { q: '¿Cuánto pago en suscripciones al mes?', label: '¿Cuánto pago en recurrentes al mes?' },
                    { q: '¿Tengo gasto hormiga este mes?', label: '¿Tengo gasto hormiga este mes?' }
                ]
            }
        },
        expert: {
            cards: {
                heading: 'Sugerencias para tus Tarjetas:',
                items: [
                    { q: '¿Con qué tarjeta me conviene pagar hoy?', label: '¿Con qué tarjeta me conviene pagar hoy?' },
                    { q: '¿Cuándo cortan mis tarjetas?', label: '¿Cuándo cortan y vencen mis tarjetas?' },
                    { q: '¿Qué termino de pagar este mes?', label: '¿Qué cuotas termino de pagar este mes?' },
                    { q: '¿Qué pasa si abono 500.000 a mi tarjeta?', label: '¿Qué pasa si abono $ 500.000 a mi tarjeta?' },
                    { q: '¿Cuánto pago si difiero 600.000 a 6 cuotas?', label: '¿Cuánto pago si difiero $ 600.000 a 6 cuotas?' }
                ]
            },
            debts: {
                heading: 'Sugerencias para tus Deudas:',
                items: [
                    { q: '¿Cómo hago mi plan de salida de deudas?', label: '¿Cómo hago mi plan de salida de deudas?' },
                    { q: '¿Qué pasa si abono 1 millón a mi deuda?', label: '¿Qué pasa si abono $ 1 millón a mi deuda?' },
                    { q: '¿Cómo está mi capacidad de endeudamiento?', label: '¿Cómo está mi capacidad de endeudamiento?' },
                    { q: '¿Qué es el método avalancha?', label: '¿Qué es el método Avalancha?' },
                    { q: '¿Qué termino de pagar este mes?', label: '¿Qué obligaciones termino de pagar este mes?' }
                ]
            },
            salary: {
                heading: 'Sugerencias de Nómina e Impuestos:',
                items: [
                    { q: '¿Cómo va mi resumen de nómina?', label: '¿Cómo va mi resumen de nómina?' },
                    { q: '¿Cuál es mi plan de pagos del mes?', label: '¿Cuál es mi plan de pagos del mes?' },
                    { q: '¿Cuánto me descuentan de retefuente?', label: '¿Cuánto me descuentan de retefuente?' },
                    { q: '¿Cuánto me llega de prima?', label: '¿Cuánto me llega de prima?' },
                    { q: '¿Cómo evitar pagar el 4x1000?', label: '¿Cómo evitar pagar el 4x1000?' }
                ]
            },
            budget: {
                heading: 'Sugerencias para tu Presupuesto:',
                items: [
                    { q: '¿Cómo voy con mi presupuesto?', label: '¿Cómo voy con mi presupuesto?' },
                    { q: '¿Qué topes debería calibrar según mi historial?', label: 'Calibrar mis topes con medianas' },
                    { q: '¿En qué se me fue la plata este mes?', label: '¿En qué se me fue la plata este mes?' },
                    { q: '¿Tengo gasto hormiga este mes?', label: '¿Tengo gasto hormiga este mes?' },
                    { q: '¿Cómo voy a cerrar el mes?', label: '¿Cómo voy a cerrar el mes?' }
                ]
            },
            health: {
                heading: 'Sugerencias de Salud Financiera:',
                items: [
                    { q: '¿Cuál es mi siguiente mejor acción financiera?', label: '¿Cuál es mi siguiente mejor acción hoy?' },
                    { q: '¿Cómo está mi salud financiera?', label: 'Ver puntaje y 4 pilares de salud' },
                    { q: '¿Qué topes debería calibrar según mi historial?', label: 'Calibrar mis topes con medianas' },
                    { q: '¿Cómo hago mi plan de salida de deudas?', label: '¿Cómo hago mi plan de salida de deudas?' },
                    { q: '¿Cuánto puedo gastar hoy sin descuadrarme?', label: '¿Cuál es mi Libre Seguro Hoy?' }
                ]
            },
            cdt: {
                heading: 'Sugerencias de Renta Fija (CDT / CDAT):',
                items: [
                    { q: '¿Cómo van los rendimientos de mis CDTs?', label: '¿Cómo van los rendimientos de mis CDTs?' },
                    { q: '¿Qué diferencia hay entre un CDT y CDAT?', label: '¿Qué diferencia hay entre un CDT y CDAT?' },
                    { q: '¿Cómo liquidar un CDT vencido?', label: '¿Cómo liquidar un CDT vencido?' },
                    { q: '¿Cuánto rinde un CDT de 5.000.000 al 10,5% a 180 días?', label: 'Simular CDT $ 5M al 10,5% a 180 días' },
                    { q: '¿Cómo va mi patrimonio neto?', label: '¿Cómo va mi patrimonio neto?' }
                ]
            },
            trip: {
                heading: 'Sugerencias para tu Modo Viaje:',
                items: [
                    { q: '¿Cómo va mi viaje activo?', label: '¿Cómo va el gasto de mi viaje activo?' },
                    { q: '¿Con qué tarjeta me conviene pagar hoy?', label: '¿Con qué tarjeta me conviene pagar hoy?' },
                    { q: '¿Me alcanza para comprar algo de 100.000?', label: '¿Me alcanza para un gusto de $ 100.000?' },
                    { q: '¿Cuánto tengo ahorrado en bolsillos?', label: '¿Cuánto tengo ahorrado en bolsillos?' },
                    { q: '¿Cómo va mi mapa de calor este mes?', label: '¿Cómo va mi mapa de calor este mes?' }
                ]
            },
            home: {
                heading: 'Prueba preguntarme:',
                items: [
                    { q: '¿Cuál es mi siguiente mejor acción financiera?', label: '¿Cuál es mi siguiente mejor acción hoy?' },
                    { q: '¿Me alcanza para comprar algo de 50.000?', label: '¿Me alcanza para comprar algo de $ 50.000?' },
                    { q: '¿Con qué tarjeta me conviene pagar hoy?', label: '¿Con qué tarjeta me conviene pagar hoy?' },
                    { q: cdtDefaultQ, label: cdtDefaultQ },
                    { q: '¿En qué se me fue la plata este mes?', label: '¿En qué se me fue la plata este mes?' }
                ]
            }
        }
    };

    const modeMap = presetsByMode[activeMode] || presetsByMode.expert;
    const chosen = modeMap[rawCtx] || modeMap.home;
    const titleEl = document.querySelector('#lumen-suggestions-wrap .lumen-suggestions-title');
    if (titleEl) titleEl.textContent = chosen.heading;

    const btns = document.querySelectorAll('#lumen-suggestions-wrap .lumen-chip-btn');
    btns.forEach((btn, idx) => {
        const item = chosen.items[idx];
        if (!item) return;
        btn.setAttribute('data-q', item.q);
        const labelSpan = btn.querySelector('span:last-child');
        if (labelSpan) labelSpan.textContent = item.label;
    });
};
window.syncLumiContextualChips = syncLumiContextualChips;

const isLumiVaultBlocked = () => Boolean(
    window.LumenSecurity?.isVaultLocked?.() ||
    document.body?.classList.contains('app-locked')
);

// ============================================================
// SUBVISTA MI PERFIL: COPILOTO LUMI (FUNCIONES OPCIONALES)
// ============================================================
(() => {
    const LUMI_PREF_MAP = Object.freeze({
        fab: { prop: 'showLumiFab', minRank: 1, toggleId: 'pref-lumi-show-fab' },
        suggestions: { prop: 'showLumiSuggestions', minRank: 1, toggleId: 'pref-lumi-show-suggestions' },
        liveTips: { prop: 'showLumiLiveTips', minRank: 1, toggleId: 'pref-lumi-live-tips' },
        dailyPulse: { prop: 'showLumiDailyPulse', minRank: 2, toggleId: 'pref-lumi-daily-pulse' },
        healthNba: { prop: 'showHealthNba', minRank: 3, toggleId: 'pref-lumi-health-nba' }
    });

    const getModeRank = () => {
        const m = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'expert';
        return m === 'essential' ? 1 : (m === 'intermediate' ? 2 : 3);
    };

    const ensureLumiPrefsStyle = () => {
        if (document.getElementById('lumen-lumi-prefs-style')) return;
        const st = document.createElement('style');
        st.id = 'lumen-lumi-prefs-style';
        st.textContent = `
            } else if (key === 'liveTips') {
                if (!nextVal) window.purgeAllLiveTipsDom?.();
                else window.scheduleTxLiveTipsUpdate?.(true);
            }
            body.lumi-hide-suggestions #lumen-suggestions-wrap {
                display: none !important;
            }
            body.lumi-hide-live-tips .lumi-quincena-tip,
            body.lumi-hide-live-tips .lumi-tx-tip,
            body.lumi-hide-live-tips [id*="lumi-tip"],
            body.lumi-hide-live-tips [id*="quincena-tip"] {
                display: none !important;
            }
        `;
        document.head?.appendChild(st);
    };

    window.isLumiPrefEnabled = (key) => {
        const meta = LUMI_PREF_MAP[key];
        if (!meta) return true;
        if (typeof financeData === 'undefined' || !financeData) return true;
        return financeData.preferences?.[meta.prop] !== false;
    };

    const applyLumiBodyPrefClasses = () => {
        ensureLumiPrefsStyle();
        if (!document.body) return;
        document.body.classList.toggle('lumi-hide-fab', !window.isLumiPrefEnabled('fab'));
        document.body.classList.toggle('lumi-hide-suggestions', !window.isLumiPrefEnabled('suggestions'));
        document.body.classList.toggle('lumi-hide-live-tips', !window.isLumiPrefEnabled('liveTips'));
    };

    window.syncLumiPrefsUI = () => {
        applyLumiBodyPrefClasses();
        const rank = getModeRank();
        let activeCount = 0;
        let totalAvailable = 0;

        Object.keys(LUMI_PREF_MAP).forEach((key) => {
            const meta = LUMI_PREF_MAP[key];
            const enabled = window.isLumiPrefEnabled(key);
            const inp = document.getElementById(meta.toggleId);
            if (inp) inp.checked = enabled;

            const row = document.querySelector(`[data-lumi-pref-row="${key}"]`);
            if (row) row.classList.toggle('hidden', rank < meta.minRank);

            if (rank >= meta.minRank) {
                totalAvailable += 1;
                if (enabled) activeCount += 1;
            }
        });

        const pillEl = document.getElementById('menu-lumi-pill');
        if (pillEl && totalAvailable > 0) {
            pillEl.textContent = `${activeCount}/${totalAvailable}`;
            pillEl.className = `profile-row-pill ${activeCount > 0 ? 'is-accent' : ''}`;
        }

        const subEl = document.getElementById('menu-lumi-sub');
        if (subEl) {
            const fabTxt = window.isLumiPrefEnabled('fab') ? 'Botón visible' : 'Botón oculto';
            subEl.textContent = `${fabTxt} · ${activeCount} de ${totalAvailable} ayudas activas`;
        }
    };

    window.setLumiPrefEnabled = (key, enabled, options = {}) => {
        if (isLumiVaultBlocked()) return;
        const meta = LUMI_PREF_MAP[key];
        if (!meta || typeof financeData === 'undefined' || !financeData) return;

        if (!financeData.preferences || typeof financeData.preferences !== 'object' || Array.isArray(financeData.preferences)) {
            financeData.preferences = {};
        }
        const nextVal = Boolean(enabled);
        financeData.preferences[meta.prop] = nextVal;
        try {
            localStorage.setItem('myFinances', JSON.stringify(financeData));
        } catch (_) {}

        window.syncLumiPrefsUI();

        if (!options.silent) {
            if (key === 'healthNba' && typeof window.renderHealthNextBestAction === 'function') {
                const mId = (typeof getMonthId === 'function' && typeof viewDate !== 'undefined') ? getMonthId(viewDate) : undefined;
                const snap = (typeof computeBalancesUpTo === 'function' && mId) ? computeBalancesUpTo(mId) : null;
                window.renderHealthNextBestAction(mId, snap);
            } else if (key === 'dailyPulse' && typeof window.updateDashboard === 'function') {
                window.updateDashboard();
            }
        }
    };

    window.isHealthNbaEnabled = () => window.isLumiPrefEnabled('healthNba');
    window.setHealthNbaEnabled = (enabled) => window.setLumiPrefEnabled('healthNba', enabled);

    const wrapLiveTipGenerators = () => {
        if (typeof window.buildLumiQuincenaTipHTML === 'function' && !window.buildLumiQuincenaTipHTML._lumiPrefWrapped) {
            const origBuild = window.buildLumiQuincenaTipHTML;
            const wrappedBuild = function (...args) {
                if (!window.isLumiPrefEnabled('liveTips')) return '';
                return origBuild.apply(this, args);
            };
            wrappedBuild._lumiPrefWrapped = true;
            window.buildLumiQuincenaTipHTML = wrappedBuild;
        }
        [
            'renderLumiDebtPaymentTipTx',
            'renderLumiIncomeTipTx',
            'renderLumiQuincenaTipSub',
            'renderLumiQuincenaTipCat',
            'renderLumiQuincenaTipDebt',
            'renderLumiQuincenaTipCard'
        ].forEach((fnName) => {
            const origFn = window[fnName];
            if (typeof origFn === 'function' && !origFn._lumiPrefWrapped) {
                const wrappedFn = function (...args) {
                    if (!window.isLumiPrefEnabled('liveTips')) return;
                    return origFn.apply(this, args);
                };
                wrappedFn._lumiPrefWrapped = true;
                window[fnName] = wrappedFn;
            }
        });
    };
    queueMicrotask(wrapLiveTipGenerators);

    const ensureProfileLumiDOM = () => {
        const profModal = document.getElementById('profile-modal');
        const mainView = document.getElementById('profile-main-view');
        const modalContent = profModal?.querySelector('.modal-content');
        if (!profModal || !mainView || !modalContent) return;

        if (!document.getElementById('menu-lumi-btn')) {
            const anchor = document.getElementById('menu-widgets-btn')
                || document.getElementById('menu-theme-btn')
                || document.getElementById('menu-notifications-btn');
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'profile-menu-btn';
            btn.id = 'menu-lumi-btn';
            btn.innerHTML = `
                <div class="profile-row-main">
                    <span class="profile-menu-icon" style="background:var(--accent-soft); color:var(--accent);">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
                    </span>
                    <div class="profile-menu-text">
                        <strong>Copiloto Lumi</strong>
                        <small id="menu-lumi-sub">Botón flotante, sugerencias y ayudas proactivas</small>
                    </div>
                </div>
                <div class="profile-row-end">
                    <span id="menu-lumi-pill" class="profile-row-pill is-accent">5/5</span>
                    <span class="profile-menu-arrow" aria-hidden="true">›</span>
                </div>
            `;
            if (anchor && anchor.parentElement) {
                anchor.insertAdjacentElement('afterend', btn);
            } else {
                mainView.querySelector('.profile-sec-items')?.appendChild(btn);
            }
        }

        if (!document.getElementById('profile-lumi-view')) {
            const view = document.createElement('div');
            view.id = 'profile-lumi-view';
            view.className = 'profile-body hidden';
            view.innerHTML = `
                <div class="card" style="padding:15px; margin-bottom:12px; border:1px solid var(--border-color); background:var(--surface-card);">
                    <div style="display:flex; align-items:flex-start; gap:12px; margin-bottom:13px;">
                        <span class="lumi-icon-container" style="width:38px; height:38px; border-radius:12px; flex-shrink:0; margin-top:1px;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
                        </span>
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.9063rem; font-weight:800; color:var(--text-main); margin-bottom:3px; line-height:1.25;">Local y bajo tu control</strong>
                            <small style="display:block; font-size:0.75rem; color:var(--text-muted); line-height:1.42;">Lumi analiza tus cifras en tu dispositivo, sin servidores externos. Elige qué ayudas automáticas quieres ver.</small>
                        </div>
                    </div>
                    <button type="button" id="btn-open-lumi-from-profile" class="btn btn-primary" style="width:100%; min-height:42px; padding:10px 14px; border-radius:12px; font-size:0.8125rem; font-weight:800; display:inline-flex; align-items:center; justify-content:center; gap:7px;">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>
                        <span>Abrir chat con Lumi</span>
                    </button>
                    <button type="button" id="btn-reset-lumi-prefs" class="hidden" aria-hidden="true" tabindex="-1">Restaurar</button>
                </div>

                <div class="card" style="padding:14px; margin-bottom:12px;">
                    <span style="display:block; font-size:0.6875rem; font-weight:800; text-transform:uppercase; letter-spacing:0.5px; color:var(--text-muted); margin-bottom:10px; padding-left:2px;">Acceso y conversación</span>
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div class="switch-row" data-lumi-pref-row="fab" style="margin:0;">
                            <div style="padding-right:12px; min-width:0; flex:1;">
                                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">Botón flotante en pantalla</strong>
                                <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38;">Muestra el acceso directo de Lumi en la esquina inferior</small>
                            </div>
                            <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="pref-lumi-show-fab" data-lumi-pref-key="fab" checked><span class="slider"></span></label>
                        </div>

                        <div class="switch-row" data-lumi-pref-row="suggestions" style="margin:0;">
                            <div style="padding-right:12px; min-width:0; flex:1;">
                                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">Preguntas sugeridas en el chat</strong>
                                <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38;">Muestra chips contextuales según el módulo abierto</small>
                            </div>
                            <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="pref-lumi-show-suggestions" data-lumi-pref-key="suggestions" checked><span class="slider"></span></label>
                        </div>
                    </div>
                </div>

                <div class="card" style="padding:14px; margin-bottom:6px;">
                    <span style="display:block; font-size:0.6875rem; font-weight:800; text-transform:uppercase; letter-spacing:0.5px; color:var(--text-muted); margin-bottom:10px; padding-left:2px;">Sugerencias proactivas</span>
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        <div class="switch-row" data-lumi-pref-row="liveTips" style="margin:0;">
                            <div style="padding-right:12px; min-width:0; flex:1;">
                                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">Tips en vivo en formularios</strong>
                                <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38;">Avisos de quincena, flujo y abonos al registrar o presupuestar</small>
                            </div>
                            <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="pref-lumi-live-tips" data-lumi-pref-key="liveTips" checked><span class="slider"></span></label>
                        </div>

                        <div class="switch-row" data-lumi-pref-row="dailyPulse" data-min-mode="intermediate" style="margin:0;">
                            <div style="padding-right:12px; min-width:0; flex:1;">
                                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">Pulso del Día en Inicio</strong>
                                <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38;">Alertas tempranas de liquidez, vencimientos y sobrante mensual</small>
                            </div>
                            <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="pref-lumi-daily-pulse" data-lumi-pref-key="dailyPulse" checked><span class="slider"></span></label>
                        </div>

                        <div class="switch-row" data-lumi-pref-row="healthNba" data-min-mode="expert" style="margin:0;">
                            <div style="padding-right:12px; min-width:0; flex:1;">
                                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">«Siguiente mejor acción» en Salud Financiera</strong>
                                <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38;">Tarjeta automática con la prioridad #1 sobre tus 4 pilares</small>
                            </div>
                            <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="pref-lumi-health-nba" data-lumi-pref-key="healthNba" checked><span class="slider"></span></label>
                        </div>
                    </div>
                </div>
            `;
            modalContent.appendChild(view);

            const syncLumiHeaderTitle = () => {
                if (!view.classList.contains('hidden')) {
                    const titleEl = document.getElementById('profile-sheet-title');
                    if (titleEl) titleEl.textContent = 'Copiloto Lumi';
                }
            };
            new MutationObserver(() => {
                requestAnimationFrame(syncLumiHeaderTitle);
            }).observe(view, { attributes: true, attributeFilter: ['class'] });

            view.addEventListener('change', (ev) => {
                const inp = ev.target.closest('input[data-lumi-pref-key]');
                if (!inp) return;
                const key = inp.getAttribute('data-lumi-pref-key');
                if (isLumiVaultBlocked()) {
                    inp.checked = window.isLumiPrefEnabled(key);
                    return;
                }
                window.setLumiPrefEnabled(key, Boolean(inp.checked));
            });

            view.querySelector('#btn-open-lumi-from-profile')?.addEventListener('click', () => {
                if (isLumiVaultBlocked()) return;
                profModal.classList.add('hidden');
                window.openLumenAssistant?.();
            });

            view.querySelector('#btn-reset-lumi-prefs')?.addEventListener('click', () => {
                if (isLumiVaultBlocked()) return;
                Object.keys(LUMI_PREF_MAP).forEach((k) => window.setLumiPrefEnabled(k, true, { silent: true }));
                if (typeof window.updateDashboard === 'function') window.updateDashboard();
                if (typeof window.renderHealthNextBestAction === 'function') window.renderHealthNextBestAction();
                window.showLumenToast?.('Opciones de Lumi restauradas', 'success');
            });
        }

        const gearBtn = document.getElementById('btn-lumi-settings');
        if (gearBtn && !gearBtn.dataset.lumiPrefsBound) {
            gearBtn.dataset.lumiPrefsBound = '1';
            gearBtn.addEventListener('click', (ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                if (isLumiVaultBlocked()) return;
                if (typeof cancelPendingLumiReply === 'function') cancelPendingLumiReply(false);
                document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
                window.openProfileLumiView?.();
            });
        }

        if (typeof window.syncProfileMenuMeta === 'function' && !window.syncProfileMenuMeta._lumiMetaWrapped) {
            const origMeta = window.syncProfileMenuMeta;
            const wrappedMeta = function (...args) {
                const res = origMeta.apply(this, args);
                window.syncLumiPrefsUI?.();
                return res;
            };
            wrappedMeta._lumiMetaWrapped = true;
            window.syncProfileMenuMeta = wrappedMeta;
        }

        if (typeof window.updateDashboard === 'function' && !window.updateDashboard._lumiPrefsWrapped) {
            const origUpd = window.updateDashboard;
            const wrappedUpd = function (...args) {
                applyLumiBodyPrefClasses();
                return origUpd.apply(this, args);
            };
            wrappedUpd._lumiPrefsWrapped = true;
            window.updateDashboard = wrappedUpd;
        }

        if (typeof window.startAppCoachmarks === 'function' && !window.startAppCoachmarks._lumiFabSafe) {
            const origCoach = window.startAppCoachmarks;
            const wrappedCoach = function (...args) {
                document.body?.classList.add('lumi-coachmarks-running');
                const release = () => document.body?.classList.remove('lumi-coachmarks-running');
                setTimeout(() => {
                    const ov = document.getElementById('coachmark-overlay');
                    if (!ov || ov.classList.contains('hidden')) {
                        release();
                    } else {
                        const obs = new MutationObserver(() => {
                            if (ov.classList.contains('hidden')) {
                                obs.disconnect();
                                release();
                            }
                        });
                        obs.observe(ov, { attributes: true, attributeFilter: ['class'] });
                    }
                }, 80);
                return origCoach.apply(this, args);
            };
            wrappedCoach._lumiFabSafe = true;
            window.startAppCoachmarks = wrappedCoach;
        }

        window.syncLumiPrefsUI();
    };

    window.openProfileLumiView = () => {
        if (isLumiVaultBlocked()) return;
        ensureProfileLumiDOM();
        const profModal = document.getElementById('profile-modal');
        const mainView = document.getElementById('profile-main-view');
        const lumiView = document.getElementById('profile-lumi-view');
        if (!profModal || !lumiView) return;

        profModal.classList.remove('hidden');
        mainView?.classList.add('hidden');
        profModal.querySelectorAll('.profile-body').forEach((v) => v.classList.add('hidden'));
        lumiView.classList.remove('hidden');
        window.syncLumiPrefsUI();
        window.syncProfileDynamicHeader?.();
        requestAnimationFrame(() => {
            const titleEl = document.getElementById('profile-sheet-title');
            if (titleEl) titleEl.textContent = 'Copiloto Lumi';
        });
    };

    window.addEventListener('lumen:mode-changed', () => {
        ensureProfileLumiDOM();
        window.syncLumiPrefsUI();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => setTimeout(ensureProfileLumiDOM, 0), { once: true });
    } else {
        setTimeout(ensureProfileLumiDOM, 0);
    }
})();

const renderLumiWelcomeCard = () => {
    const box = document.getElementById('lumen-assistant-response');
    if (!box) return;
    let firstName = '';
    try {
        const rawAuth = JSON.parse(localStorage.getItem('myFinancesAuth') || 'null');
        if (rawAuth && rawAuth.name) {
            firstName = String(rawAuth.name).trim().split(/\s+/)[0];
        }
    } catch (e) {}

    const activeMode = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'expert';
    const hello = firstName ? `¡Hola, ${firstName}!` : '¡Hola!';
    box.innerHTML = '';

    const titleEl = document.createElement('strong');
    titleEl.style.cssText = 'display:block; font-size:0.9375rem; font-weight:800; color:var(--text-main); margin-bottom:6px; letter-spacing:-0.2px;';
    titleEl.textContent = `${hello} Soy Lumi, tu copiloto financiero.`;

    const descEl = document.createElement('span');
    descEl.style.cssText = 'color:var(--text-muted); display:block; font-size:0.8125rem; line-height:1.48;';
    if (activeMode === 'essential') {
        descEl.textContent = 'Estoy aquí para ayudarte a tomar decisiones tranquilas con tu plata, sin enredos ni regaños. Pregúntame cuánto puedes gastar hoy, si te alcanza para un gusto, cómo va tu presupuesto o cuánto debes en tus tarjetas.';
    } else if (activeMode === 'intermediate') {
        descEl.textContent = 'Estoy aquí para ayudarte a tomar decisiones tranquilas con tu plata, sin enredos ni regaños. Pregúntame si te alcanza para un gusto, qué tarjeta te conviene usar hoy, cuánto pagas en recurrentes o cómo va tu mapa de calor.';
    } else {
        descEl.textContent = 'Estoy aquí para ayudarte a tomar decisiones tranquilas con tu plata, sin enredos ni regaños. Puedes preguntarme si te alcanza para un gusto, qué tarjeta te conviene usar hoy, cómo va el mapa de calor de tus gastos o quién te debe plata.';
    }

    box.appendChild(titleEl);
    box.appendChild(descEl);
};

window.openLumenAssistant = () => {
    if (isLumiVaultBlocked()) return;

    renderLumiWelcomeCard();
    if (typeof syncLumiContextualChips === 'function') {
        syncLumiContextualChips();
    }

    const hasHistory = typeof renderLumiThreadFromHistory === 'function' ? renderLumiThreadFromHistory() : false;

    hideLumiGreetingBubble(true);
    document.getElementById('lumen-assistant-modal')?.classList.remove('hidden');

    if (hasHistory && typeof scrollLumiThreadToLatest === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(() => scrollLumiThreadToLatest(true)));
    }
    if (!window.matchMedia?.('(pointer: coarse)')?.matches) {
        setTimeout(() => document.getElementById('lumen-assistant-input')?.focus(), 180);
    }
};

let lumiBubbleDelayTimer = null;
let lumiBubbleHideTimer = null;
let lumiBubbleShownThisSession = false;

const hideLumiGreetingBubble = (markSessionSeen = false) => {
    if (lumiBubbleDelayTimer) {
        clearTimeout(lumiBubbleDelayTimer);
        lumiBubbleDelayTimer = null;
    }
    if (lumiBubbleHideTimer) {
        clearTimeout(lumiBubbleHideTimer);
        lumiBubbleHideTimer = null;
    }
    if (markSessionSeen) lumiBubbleShownThisSession = true;
    document.getElementById('lumi-hello-tooltip')?.classList.remove('is-visible');
};

const scheduleLumiGreetingBubble = () => {
    if (lumiBubbleShownThisSession || lumiBubbleDelayTimer) return;
    if (isLumiVaultBlocked()) return;

    lumiBubbleDelayTimer = setTimeout(() => {
        lumiBubbleDelayTimer = null;
        if (lumiBubbleShownThisSession || isLumiVaultBlocked()) return;

        const splash = document.getElementById('lumen-splash-screen');
        if (splash && !splash.classList.contains('splash-hide')) {
            setTimeout(scheduleLumiGreetingBubble, 800);
            return;
        }
        const anyModalOpen = typeof isAnyModalOpen === 'function'
            ? isAnyModalOpen()
            : Boolean(document.querySelector('.modal:not(.hidden)'));
        const drawerOpen = Boolean(document.getElementById('side-drawer') && !document.getElementById('side-drawer').classList.contains('closed'));
        if (anyModalOpen || drawerOpen) return;

        const tipEl = document.getElementById('lumi-hello-tooltip');
        if (!tipEl) return;

        lumiBubbleShownThisSession = true;
        tipEl.classList.add('is-visible');
        lumiBubbleHideTimer = setTimeout(() => {
            tipEl.classList.remove('is-visible');
            lumiBubbleHideTimer = null;
        }, 6500);
    }, 5000);
};

if (document.body) {
    new MutationObserver(() => {
        if (!isLumiVaultBlocked() && !lumiBubbleShownThisSession) {
            scheduleLumiGreetingBubble();
        }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
}

document.addEventListener('click', (ev) => {
    if (ev.target.closest('#nav-home, #nav-movements, #nav-budget, #fab-btn, #hamburger-btn, #profile-trigger-btn')) {
        hideLumiGreetingBubble(false);
    }
}, true);

window.addEventListener('lumen:vault-locked', () => {
    lumiBubbleShownThisSession = false;
    hideLumiGreetingBubble(false);
});

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleLumiGreetingBubble, { once: true });
} else {
    scheduleLumiGreetingBubble();
}

let lumiReplyTimer = null;

const cancelPendingLumiReply = (clearInput = false) => {
    if (lumiReplyTimer) {
        clearTimeout(lumiReplyTimer);
        lumiReplyTimer = null;
    }
    document.getElementById('btn-open-lumi')?.classList.remove('lumi-thinking');
    if (clearInput) {
        const input = document.getElementById('lumen-assistant-input');
        if (input) input.value = '';
    }
};

document.getElementById('close-lumen-assistant-btn')?.addEventListener('click', () => {
    cancelPendingLumiReply(true);
    document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
});

(() => {
    const lumiModalEl = document.getElementById('lumen-assistant-modal');
    if (lumiModalEl && !lumiModalEl.dataset.lumiCloseObs) {
        lumiModalEl.dataset.lumiCloseObs = '1';
        new MutationObserver(() => {
            if (lumiModalEl.classList.contains('hidden')) {
                cancelPendingLumiReply(true);
            }
        }).observe(lumiModalEl, { attributes: true, attributeFilter: ['class'] });
    }
})();

const sanitizeLumiHtml = (rawHtml) => {
    if (typeof window.LumiEngine?.sanitizeFragment === 'function') {
        return window.LumiEngine.sanitizeFragment(rawHtml);
    }
    return (window.escapeHtml || ((s) => String(s ?? '')))(rawHtml);
};

const extractSafePlainTitle = (rawTitle) => {
    const cleanHtml = sanitizeLumiHtml(rawTitle || 'Lumi');
    if (typeof DOMParser !== 'undefined') {
        const parsed = new DOMParser().parseFromString(`<div>${cleanHtml}</div>`, 'text/html');
        const txt = parsed.body.firstElementChild?.textContent;
        if (txt) return txt.trim();
    }
    return String(rawTitle || 'Lumi').replace(/<[^>]*>/g, '').trim() || 'Lumi';
};

const syncLumiThreadChrome = (turnCount) => {
    const hasTurns = turnCount > 0;
    document.getElementById('lumen-welcome-wrap')?.classList.toggle('hidden', hasTurns);
    document.getElementById('lumen-assistant-thread')?.classList.toggle('hidden', !hasTurns);
    document.getElementById('btn-clear-lumi-chat')?.classList.toggle('hidden', !hasTurns);
    document.getElementById('lumen-suggestions-wrap')?.classList.toggle('is-compact', hasTurns);

    const subEl = document.getElementById('lumi-assistant-subtitle');
    if (subEl) {
        if (!hasTurns) {
            subEl.textContent = 'Tu copiloto financiero';
        } else {
            const label = turnCount === 1 ? '1 consulta en sesión' : `${turnCount} consultas en sesión`;
            subEl.textContent = label;
        }
    }
};

const scrollLumiThreadToLatest = (instant = false) => {
    const scrollEl = document.getElementById('lumen-assistant-scroll');
    const threadEl = document.getElementById('lumen-assistant-thread');
    if (!scrollEl || !threadEl || threadEl.classList.contains('hidden')) return;

    const noAnim = instant || Boolean(document.body?.classList.contains('no-animations') || document.documentElement?.classList.contains('is-android'));
    const behavior = noAnim ? 'auto' : 'smooth';
    const lastLumiRow = threadEl.querySelector('.lumi-msg-row.is-lumi:last-of-type') || threadEl.lastElementChild;

    if (lastLumiRow) {
        const targetTop = Math.max(0, lastLumiRow.offsetTop - 8);
        scrollEl.scrollTo({ top: targetTop, behavior });
    } else {
        scrollEl.scrollTo({ top: scrollEl.scrollHeight, behavior });
    }
};

const isSafeUiCmdPrimitive = (val) => {
    if (val === null || typeof val === 'boolean') return true;
    if (typeof val === 'number') return Number.isFinite(val);
    if (typeof val === 'string') return val.length <= 120 && !/[<>]/.test(val);
    return false;
};

const buildSafeLumiActionButton = (act) => {
    if (!act || typeof act !== 'object') return null;
    const cmd = String(act.cmd || '').trim();
    if (!cmd || !window.LumenSecurity?.isAllowedCommand?.(cmd)) return null;

    const args = Array.isArray(act.args) ? act.args.slice(0, 3) : [];
    if (!args.every(isSafeUiCmdPrimitive)) return null;

    if (cmd === 'setLumenMode' || cmd === 'switchLumenModeFlow') {
        const curMode = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'expert';
        const rankOf = (m) => (m === 'essential' ? 1 : (m === 'intermediate' ? 2 : 3));
        if (rankOf(String(args[0] || '')) <= rankOf(curMode)) return null;
    }

    const label = String(act.label || '').replace(/[<>]/g, '').trim().slice(0, 38);
    if (!label) return null;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `lumi-action-btn ${act.variant === 'primary' ? 'is-primary' : 'is-secondary'}`;
    btn.dataset.lumenCmd = cmd;
    btn.dataset.lumenArgs = JSON.stringify(args);

    if (typeof renderIcon === 'function') {
        const iconWrap = document.createElement('span');
        iconWrap.style.cssText = 'display:inline-flex; align-items:center; flex-shrink:0;';
        iconWrap.innerHTML = renderIcon(act.icon || 'layers', 13);
        btn.appendChild(iconWrap);
    }

    const labelEl = document.createElement('span');
    labelEl.textContent = label;
    btn.appendChild(labelEl);
    return btn;
};

const appendPulseStructuredParts = (container, parts) => {
    if (!container || !Array.isArray(parts)) return;
    parts.forEach((part) => {
        if (!part) return;
        if (part.t === 'money') {
            const moneySpan = document.createElement('span');
            moneySpan.className = 'privacy-sensitive';
            moneySpan.style.fontWeight = '800';
            moneySpan.textContent = part.compact ? formatCompact(part.v) : formatMoney(part.v);
            container.appendChild(moneySpan);
        } else {
            container.appendChild(document.createTextNode(String(part.v ?? '')));
        }
    });
};

const clearDailyPulseDom = () => {
    const host = document.getElementById('lumen-daily-pulse');
    if (host) {
        host.innerHTML = '';
        host.classList.add('hidden');
    }
};

let _lumenDailyPulseTimer = null;
let _lumenDailyPulseToken = 0;

const renderDailyPulse = (viewMonthId, currSnap) => {
    clearDailyPulseDom();
    const myToken = ++_lumenDailyPulseToken;
    if (_lumenDailyPulseTimer) {
        clearTimeout(_lumenDailyPulseTimer);
        _lumenDailyPulseTimer = null;
    }

    if (isLumiVaultBlocked() || typeof evaluateDailyPulse !== 'function') {
        window._lumenPulseBellSignals = [];
        window.syncNotificationBellBadge?.();
        return false;
    }

    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('pulse_daily')) {
        window._lumenPulseBellSignals = [];
        window.syncNotificationBellBadge?.();
        return false;
    }

    const runPulseEval = () => {
        if (myToken !== _lumenDailyPulseToken || isLumiVaultBlocked()) return;
        const urgentStripActive = Boolean(document.querySelector('#ios-alerts-container .urgent-alerts-strip'));
        const pulse = evaluateDailyPulse({
            monthId: viewMonthId,
            snap: currSnap,
            urgentStripActive
        });

        if (pulse && (pulse.status === 'ready' || pulse.status === 'empty')) {
            const isExpert = typeof window.getLumenMode !== 'function' || window.getLumenMode() === 'expert';
            const rawSignals = Array.isArray(pulse.bellSignals) ? pulse.bellSignals : [];
            window._lumenPulseBellSignals = isExpert
                ? rawSignals
                : rawSignals.filter((sig) => {
                    const hay = `${sig?.id || ''} ${sig?.dismissKey || ''} ${sig?.title || ''} ${sig?.cmd || ''}`.toLowerCase();
                    return !/(4x1000|gmf|dian|uvt|cdt|cdat|cxc|receivable|payroll|nomina|asset)/.test(hay);
                });
            window.syncNotificationBellBadge?.();
            if (!document.getElementById('notifications-center-modal')?.classList.contains('hidden')) {
                window.renderNotificationsCenter?.();
            }
        }
    };

    const notifModalOpen = !document.getElementById('notifications-center-modal')?.classList.contains('hidden');
    if (notifModalOpen) {
        runPulseEval();
    } else {
        _lumenDailyPulseTimer = setTimeout(() => {
            _lumenDailyPulseTimer = null;
            runPulseEval();
        }, 180);
    }
    return false;
};

window.addEventListener('lumen:mode-changed', () => {
    if (isLumiVaultBlocked()) return;
    renderLumiWelcomeCard();
    syncLumiContextualChips();
    if (!document.getElementById('lumen-assistant-modal')?.classList.contains('hidden')) {
        renderLumiThreadFromHistory();
    }
});



globalThis.LumenAppCdtLumi = Object.freeze({
    renderCDTModule: window.renderCDTModule,
    openLumenAssistant: window.openLumenAssistant,
    renderDailyPulse,
    isLumiVaultBlocked,
    cancelPendingLumiReply,
    scheduleLumiQuestion,
    renderLumiThreadFromHistory,
    getQuincenaPlanSummary: window.getQuincenaPlanSummary,
    buildLumiHealthPillsHTML: window.buildLumiHealthPillsHTML,
    getLumiFinancialHealthContext: window.getLumiFinancialHealthContext,
    buildLumiQuincenaTipHTML: window.buildLumiQuincenaTipHTML,
    renderLumiDebtPaymentTipTx: window.renderLumiDebtPaymentTipTx,
    renderLumiIncomeTipTx: window.renderLumiIncomeTipTx,
    renderLumiQuincenaTipSub: window.renderLumiQuincenaTipSub,
    renderLumiQuincenaTipCat: window.renderLumiQuincenaTipCat,
    renderLumiQuincenaTipDebt: window.renderLumiQuincenaTipDebt,
    renderLumiQuincenaTipCard: window.renderLumiQuincenaTipCard
});