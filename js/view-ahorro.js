// ============================================================
// JS/VIEW-AHORRO.JS — BOLSILLOS, RENDIMIENTOS, INTERÉS COMPUESTO Y RECAP
// Propósito único: interfaz del Módulo 6 (bolsillos, metas, rendimientos,
// escalera de ahorro, simulador compuesto y filtro mensual Bento) y bloque
// de Resumen de Cierre Mensual/Anual (Recap + bloque CDT/CDAT).
// ============================================================

// ============================================================
// BLOQUE DE CDT / CDAT PARA EL RESUMEN DEL MES (RECAP)
// ============================================================
function buildCDTRecapBlock(monthlyNetBalance = 0) {
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('cdt_portfolio')) return '';
    if (typeof getCDTPortfolioInsights !== 'function') return '';
    const info = getCDTPortfolioInsights();

    const fmt = (n) => new Intl.NumberFormat('es-CO', {
        style: 'currency', currency: 'COP', maximumFractionDigits: 0
    }).format(Math.round(Number(n) || 0));

    const esc = window.escapeHtml || ((s) => String(s ?? ''));

    if (info.cantidadActivos === 0) {
        if (monthlyNetBalance < 300000) return '';
        return `
            <div style="background:var(--accent-soft); border:1px solid var(--accent-border); border-radius:16px; padding:12px 14px; margin-top:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <div>
                        <strong style="display:block; font-size:0.7812rem; color:var(--text-main); margin-bottom:2px;">Pon a rendir tu excedente</strong>
                        <span style="font-size:0.7188rem; color:var(--text-muted); line-height:1.4;">Cerraste en positivo. Simula un CDAT digital desde 30 días para ganar sin comprometer flujo.</span>
                    </div>
                    <button type="button" data-recap-open-cdt="1" class="mini-action-btn" style="flex-shrink:0; color:var(--accent); font-weight:800;">Simular</button>
                </div>
            </div>
        `;
    }

    const alertaClave = info.alertas.find(a => a.tipo === 'vencido' || a.tipo === 'proximo_vencer' || a.tipo === 'corte_intereses');

    return `
        <div style="background:var(--surface-subtle); border:1px solid var(--border-color); border-radius:16px; padding:12px 14px; margin-top:10px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <span style="font-size:0.75rem; font-weight:800; color:var(--text-main);">Renta Fija (${info.cantidadActivos} título${info.cantidadActivos === 1 ? '' : 's'})</span>
                <span class="privacy-sensitive" style="font-size:0.7188rem; font-weight:800; color:var(--sem-income);">+${fmt(info.rendimientoCausadoTotal)} causados</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:0.6875rem; color:var(--text-muted); margin-bottom:${alertaClave ? '8px' : '0'};">
                <span>Capital invertido: <b class="privacy-sensitive" style="color:var(--text-main);">${fmt(info.capitalTotal)}</b></span>
                <span>Proyección neta: <b class="privacy-sensitive" style="color:var(--sem-income);">+${fmt(info.rendimientoProyectadoTotal)}</b></span>
            </div>
            ${alertaClave ? `
                <div style="background:var(--sem-alert-soft); border-radius:11px; padding:8px 10px; font-size:0.6875rem; color:var(--text-main); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span><b>${esc(alertaClave.titulo)}:</b> ${esc(alertaClave.mensaje)}</span>
                    <button type="button" data-recap-open-cdt="1" class="mini-action-btn" style="flex-shrink:0;">Ver</button>
                </div>
            ` : ''}
        </div>
    `;
}

let activeRecapSlide = 0;
let activeRecapMode = 'monthly';
let isAutoWelcomeRecap = false;

const getMonthlyCelebrationTheme = (monthIndex) => {
    const themes = [
        { badge: 'Año Nuevo • Nuevos Comienzos', color: '#8b5cf6', seasonalTip: 'Enero trae pagos anuales (SOAT, predial, matrículas): aparta desde hoy un bolsillo dedicado para evitar desajustes.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>` },
        { badge: 'Febrero • Cesantías y Enfoque', color: '#ec4899', seasonalTip: 'Este mes se consignan las cesantías. Verifica tu fondo y cuida los gastos impulsivos de San Valentín.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>` },
        { badge: 'Marzo • Equilibrio Financiero', color: '#10b981', seasonalTip: 'Cierre de primer trimestre: audita suscripciones activas y recorta gastos hormiga antes de Semana Santa.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>` },
        { badge: 'Abril • Siembra de Ahorro', color: '#0ea5e9', seasonalTip: 'Mantén tus gastos variables bajo control y usa el Modo Viaje si sales en descanso para no alterar tus topes.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>` },
        { badge: 'Mayo • Mes de las Madres', color: '#f43f5e', seasonalTip: 'Celebra en familia sin desbordarte: asigna un tope fijo en el presupuesto para detalles y restaurantes.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>` },
        { badge: 'Junio • Mes de Prima', color: '#f59e0b', seasonalTip: 'Si recibes prima este mes, destina al menos el 50% a reducir tu deuda más cara o fortalecer tus bolsillos.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>` },
        { badge: 'Julio • Independencia Financiera', color: '#3b82f6', seasonalTip: 'Arranca el segundo semestre. Revisa qué tan cerca estás de tus metas de ahorro para diciembre.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>` },
        { badge: 'Agosto • Vientos Tributarios', color: '#06b6d4', seasonalTip: 'Inician los vencimientos de Renta DIAN. Revisa tu "Radar de Renta" en Parámetros UVT para anticipar saldos.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2"/><path d="M9.6 4.6A2 2 0 1 1 11 8H2"/><path d="M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>` },
        { badge: 'Septiembre • Amor y Amistad', color: '#ec4899', seasonalTip: 'Disfruta compartir, pero ponle límite a los gastos hormiga, regalos y salidas a comer fuera de casa.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>` },
        { badge: 'Octubre • Finanzas sin Sustos', color: '#f97316', seasonalTip: 'Que no te asuste fin de año: empieza a fondear desde ahora los regalos, vacaciones y gastos de diciembre.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>` },
        { badge: 'Noviembre • Compras Inteligentes', color: '#8b5cf6', seasonalTip: 'Mes de Black Friday: pasa toda oferta por el Simulador de Compra antes de diferirla a cuotas con interés.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>` },
        { badge: 'Diciembre • Cierre de Ciclo', color: '#10b981', seasonalTip: 'Mes de celebraciones y prima navideña. Protege una parte para arrancar enero sin deudas ni guayabo financiero.', svg: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>` }
    ];
    return themes[monthIndex] || themes[0];
};

const getLocalStorageUsageStats = () => {
    let totalBytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key) {
            const val = localStorage.getItem(key) ?? localStorage[key] ?? '';
            totalBytes += ((String(val).length + key.length) * 2);
        }
    }
    const usedKB = round2(totalBytes / 1024);
    const limitKB = 5120;
    const usedPct = round2(Math.min(100, (usedKB / limitKB) * 100));
    return { totalBytes, usedKB, limitKB, usedPct };
};

const buildProactiveClosingData = (refDate = currentDate) => {
    const incomingMonthId = getMonthId(refDate);
    const [incYear, incMonthNum] = incomingMonthId.split('-').map(Number);
    const incomingCycleDate = new Date(incYear, incMonthNum - 1, 1);
    const closedDate = new Date(incYear, incMonthNum - 2, 1);
    const priorDate = new Date(incYear, incMonthNum - 3, 1);

    const incomingMonthName = incomingCycleDate.toLocaleDateString('es-CO', { month: 'long' });
    const incomingMonthCap = incomingMonthName.charAt(0).toUpperCase() + incomingMonthName.slice(1);
    const closedMonthId = `${closedDate.getFullYear()}-${String(closedDate.getMonth() + 1).padStart(2, '0')}`;
    const priorMonthId = `${priorDate.getFullYear()}-${String(priorDate.getMonth() + 1).padStart(2, '0')}`;
    const closedMonthName = closedDate.toLocaleDateString('es-CO', { month: 'long' });
    const closedMonthCap = closedMonthName.charAt(0).toUpperCase() + closedMonthName.slice(1);

    const flow = getMonthlyFlow(closedMonthId, false);
    const priorFlow = getMonthlyFlow(priorMonthId, false);
    const surplus = round2(flow.inc - flow.exp);
    const savingsRate = flow.inc > 0 ? round2((surplus / flow.inc) * 100) : 0;
    const expChangePct = priorFlow.exp > 0 ? round2(((flow.exp - priorFlow.exp) / priorFlow.exp) * 100) : 0;
    const hasPriorActivity = priorFlow.inc > 0 || priorFlow.exp > 0;

    const trend3M = [];
    for (let i = 3; i >= 1; i--) {
        const d = new Date(incYear, incMonthNum - 1 - i, 1);
        const mId = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const f = getMonthlyFlow(mId, false);
        const lbl = getShortMonthLabel(d);
        trend3M.push({ label: lbl.charAt(0).toUpperCase() + lbl.slice(1), inc: f.inc, exp: f.exp, net: f.net });
    }

    const closedTxs = financeData.transactions.filter(t => !t.isDeleted && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === closedMonthId);
    const closedExpenses = closedTxs.filter(t => !t.isTripIsolated && t.type === 'expense' && !t.isAdjustment && isTxClosed(t));
    const pendingClosedCount = closedTxs.filter(t => t.status === 'pending').length;

    let fixedExp = 0, variableExp = 0, weekendExp = 0;
    let biggestExpense = null;

    closedExpenses.forEach(t => {
        const amt = round2(t.amount);
        if (isTxFixedExpense(t)) fixedExp = round2(fixedExp + amt);
        else variableExp = round2(variableExp + amt);

        const txDateObj = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, closedDate) : new Date(Number(t.id));
        const dow = Number.isNaN(txDateObj.getTime()) ? -1 : txDateObj.getDay();
        if (dow === 0 || dow === 6) weekendExp = round2(weekendExp + amt);

        if (!biggestExpense || amt > biggestExpense.amount) {
            biggestExpense = {
                desc: stripLeadingEmoji(t.description || t.category || 'Gasto'),
                amount: amt,
                category: cleanCatName(t.category || '')
            };
        }
    });

    const grossClassifiedExp = round2(fixedExp + variableExp);
    const fixedPct = (flow.exp > 0 && grossClassifiedExp > 0) ? Math.min(100, Math.max(0, Math.round((fixedExp / grossClassifiedExp) * 100))) : 0;
    const variablePct = (flow.exp > 0 && grossClassifiedExp > 0) ? Math.max(0, 100 - fixedPct) : 0;
    const weekendPct = (flow.exp > 0 && grossClassifiedExp > 0) ? Math.min(100, Math.max(0, Math.round((weekendExp / grossClassifiedExp) * 100))) : 0;

    const heatStats = computeCalendarHeatmapData(closedDate, 'total');
    const daysInClosedMonth = new Date(closedDate.getFullYear(), closedDate.getMonth() + 1, 0).getDate();
    const zeroSpendDays = closedExpenses.length > 0 ? heatStats.zeroSpendDays : daysInClosedMonth;
    const avgDailySpend = round2(flow.exp / daysInClosedMonth);

    const snapClosed = computeBalancesUpTo(closedMonthId);
    const snapPrior = computeBalancesUpTo(priorMonthId);
    const snapCurrent = computeBalancesUpTo(incomingMonthId);
    const safeTodayData = computeSafeToSpendToday(incomingMonthId, snapCurrent);

    const healthClosed = calculateFinancialHealth(closedMonthId, snapClosed);
    const healthPrior = calculateFinancialHealth(priorMonthId, snapPrior);
    const healthScore = healthClosed.isNeutral ? 0 : healthClosed.scores.global;
    const healthDelta = (!healthClosed.isNeutral && !healthPrior.isNeutral && hasPriorActivity)
        ? (healthClosed.scores.global - healthPrior.scores.global)
        : 0;
    const healthPillars = healthClosed.scores || { flow: 0, liquidity: 0, debt: 0, networth: 0 };
    const reserveDays = healthClosed.metrics?.daysReserve || 0;
    const reserveMonths = healthClosed.metrics?.monthsReserve || 0;

    const borrowCap = calculateBorrowingCapacity(closedMonthId);

    const debtClosed = round2(snapClosed.liabilitiesTotal || 0);
    const debtPrior = round2(snapPrior.liabilitiesTotal || 0);
    const debtDelta = round2(debtClosed - debtPrior);
    let debtStatus = 'neutral';
    let debtHeadline = 'Cero deudas';
    let debtSub = 'Pasivos en $ 0';
    let debtPct = 0;

    if (debtPrior > 0 || debtClosed > 0) {
        if (debtDelta < -0.01) {
            debtPct = debtPrior > 0 ? round2((Math.abs(debtDelta) / debtPrior) * 100) : 100;
            debtStatus = 'good';
            debtHeadline = `Bajó ${String(debtPct).replace('.', ',')}%`;
            debtSub = `-${formatCompact(Math.abs(debtDelta))} pagados`;
        } else if (debtDelta > 0.01) {
            debtPct = debtPrior > 0 ? round2((debtDelta / debtPrior) * 100) : 100;
            debtStatus = 'bad';
            debtHeadline = `Subió ${debtPrior > 0 ? String(debtPct).replace('.', ',') + '%' : ''}`.trim();
            debtSub = `+${formatCompact(debtDelta)} en saldo`;
        } else {
            debtStatus = 'neutral';
            debtHeadline = 'Sin variación';
            debtSub = `Saldo: ${formatCompact(debtClosed)}`;
        }
    }

    const cards = financeData.customAccounts.filter(a => a.category === 'credit_card');
    let ccLimitTotal = 0, ccDebtClosed = 0, ccDebtPrior = 0;
    let activeDeferredCount = 0, finishingSoonCount = 0;

    cards.forEach(c => {
        ccLimitTotal = round2(ccLimitTotal + round2(c.creditLimit || 0));
        ccDebtClosed = round2(ccDebtClosed + Math.max(0, round2(snapClosed.bals[c.id] || 0)));
        ccDebtPrior = round2(ccDebtPrior + Math.max(0, round2(snapPrior.bals[c.id] || 0)));
        const pendingCC = getPendingCardPurchases(c.id);
        activeDeferredCount += pendingCC.length;
        finishingSoonCount += pendingCC.filter(p => p.remainingInstallments === 1).length;
    });

    financeData.customAccounts.filter(a => a.category === 'debt').forEach(d => {
        const pendingRev = getPendingRevolvingPurchases(d.id);
        activeDeferredCount += pendingRev.length;
        finishingSoonCount += pendingRev.filter(p => p.remainingInstallments === 1).length;
    });

    const ccFreedAmt = round2(ccDebtPrior - ccDebtClosed);
    const ccUsagePct = ccLimitTotal > 0 ? round2((ccDebtClosed / ccLimitTotal) * 100) : 0;

    let ccStatus = 'neutral';
    let ccHeadline = cards.length === 0 ? 'Sin tarjetas' : `Uso ${String(ccUsagePct).replace('.', ',')}%`;
    let ccSub = cards.length === 0 ? 'Sin cupos activos' : `Libre: ${formatCompact(Math.max(0, ccLimitTotal - ccDebtClosed))}`;

    if (cards.length > 0 && Math.abs(ccFreedAmt) >= 1) {
        if (ccFreedAmt > 0) {
            ccStatus = 'good';
            ccHeadline = `+${formatCompact(ccFreedAmt)} libre`;
            ccSub = `Uso actual: ${String(ccUsagePct).replace('.', ',')}%`;
        } else {
            ccStatus = 'bad';
            ccHeadline = `-${formatCompact(Math.abs(ccFreedAmt))} cupo`;
            ccSub = `Uso actual: ${String(ccUsagePct).replace('.', ',')}%`;
        }
    }

    const pocketsClosed = round2(snapClosed.allPocketsTotal || snapClosed.pocketsTotal || 0);
    const pocketsPrior = round2(snapPrior.allPocketsTotal || snapPrior.pocketsTotal || 0);
    const pocketsDelta = round2(pocketsClosed - pocketsPrior);
    const totalPocketYields = round2((financeData.pockets || []).reduce((s, p) => s + round2(p.yields || 0), 0));

    let closestPocket = null;
    (financeData.pockets || []).forEach(p => {
        const m = computePocketMetrics(p);
        if (m.goal > 0 && m.remaining > 0) {
            const pct = Math.min(99, Math.round((m.balance / m.goal) * 100));
            if (!closestPocket || pct > closestPocket.pct) {
                closestPocket = { name: stripLeadingEmoji(p.name), pct, remaining: m.remaining, balance: m.balance, goal: m.goal };
            }
        }
    });

    const activeSubs = (financeData.subscriptions || []).filter(s => s.status === 'active');
    let subsMonthlyTotal = 0;
    activeSubs.forEach(sub => {
        const eq = typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(sub) : round2(sub.amount);
        subsMonthlyTotal = round2(subsMonthlyTotal + eq);
    });

    const cYear = closedDate.getFullYear();
    const cMIdx = closedDate.getMonth();
    let totalBudgetLimit = 0;
    const catBreakdown = (financeData.categories.expense || []).map(catObj => {
        const limit = getCategoryLimitForMonth(catObj, cMIdx, cYear);
        totalBudgetLimit = round2(totalBudgetLimit + limit);
        const rawSpent = round2(
            closedExpenses
                .filter(t => t.category === catObj.name)
                .reduce((s, t) => s + round2(t.amount), 0)
        );
        const refSpent = round2(
            closedTxs
                .filter(t => !t.isTripIsolated && t.type === 'income' && !t.isAdjustment && isTxClosed(t) && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name)
                .reduce((s, t) => s + round2(t.amount), 0)
        );
        const spent = Math.max(0, round2(rawSpent - refSpent));
        const sharePct = flow.exp > 0 ? Math.round((spent / flow.exp) * 100) : 0;
        const diff = limit > 0 ? round2(spent - limit) : 0;
        return { name: stripLeadingEmoji(catObj.name), rawName: catObj.name, limit, spent, sharePct, diff };
    }).filter(c => c.spent > 0).sort((a, b) => b.spent - a.spent);

    const topCategories = catBreakdown.slice(0, 3);
    const mostOverBudget = [...catBreakdown].filter(c => c.diff > 0).sort((a, b) => b.diff - a.diff)[0] || null;
    const withinBudgetAll = totalBudgetLimit > 0 && !mostOverBudget && flow.exp > 0;

    const antData = computeAntExpensesAndSubHikes(closedMonthId);

    let achievement = null;
    if (savingsRate >= 25 && flow.inc > 0) {
        achievement = { icon: 'award', color: 'var(--positive)', title: 'Ahorro Élite', text: `Retuviste el ${String(savingsRate).replace('.', ',')}% de tus ingresos. ¡Nivel superior!` };
    } else if (debtStatus === 'good' && debtPct >= 10) {
        achievement = { icon: 'trending-up', color: 'var(--positive)', title: 'Impulso Anti-Deuda', text: `Redujiste ${String(debtPct).replace('.', ',')}% de tus pasivos totales en 30 días.` };
    } else if (withinBudgetAll) {
        achievement = { icon: 'target', color: 'var(--positive)', title: 'Presupuesto Impecable', text: `Cumpliste al 100% tus topes sin pasarte en ninguna categoría.` };
    } else if (flow.exp > 0 && hasPriorActivity && expChangePct <= -8) {
        achievement = { icon: 'check', color: 'var(--positive)', title: 'Recorte Maestro', text: `Gastaste ${String(Math.abs(expChangePct)).replace('.', ',')}% menos que el mes anterior.` };
    } else if (surplus > 0) {
        achievement = { icon: 'check', color: 'var(--positive)', title: 'Cierre en Verde', text: `Cerraste con flujo positivo de +${formatCompact(surplus)}. ¡Buen ritmo!` };
    } else {
        achievement = { icon: 'calendar', color: 'var(--accent)', title: `Nuevo Comienzo en ${incomingMonthCap}`, text: `Cada mes es una oportunidad limpia para optimizar tu flujo.` };
    }

    const theme = getMonthlyCelebrationTheme(refDate.getMonth());
    const seasonalCard = {
        tag: `Enfoque ${incomingMonthCap}`,
        tagBg: `color-mix(in srgb, ${theme.color} 14%, transparent)`,
        tagColor: theme.color,
        icon: 'calendar',
        color: theme.color,
        title: theme.badge,
        text: theme.seasonalTip,
        isSeasonal: true
    };

    const diagnosticCards = [];

    if (antData.subHikes && antData.subHikes.length > 0) {
        const hike = antData.subHikes[0];
        diagnosticCards.push({
            tag: 'Alerta Suscripción',
            tagBg: 'var(--negative-bg)',
            tagColor: 'var(--negative)',
            icon: 'repeat',
            color: 'var(--negative)',
            title: `${hike.name} subió +${String(hike.pctIncrease).replace('.', ',')}%`,
            text: `Te cobraron ${formatMoney(hike.chargedAmt)} frente a ${formatMoney(hike.expectedAmt)} habituales (+${formatCompact(hike.delta)}).`
        });
    }

    if (surplus < 0) {
        diagnosticCards.push({
            tag: 'Advertencia',
            tagBg: 'var(--negative-bg)',
            tagColor: 'var(--negative)',
            icon: 'alert',
            color: 'var(--negative)',
            title: 'Déficit de caja en el cierre',
            text: `En ${closedMonthName} gastaste ${formatMoney(Math.abs(surplus))} más de lo que ingresó. Recorta gastos variables este mes.`
        });
    } else if (surplus > 0) {
        diagnosticCards.push({
            tag: 'Felicitación',
            tagBg: 'var(--positive-bg)',
            tagColor: 'var(--positive)',
            icon: 'piggy',
            color: 'var(--positive)',
            title: `Excedente listo (+${formatCompact(surplus)})`,
            text: `No lo dejes quieto en tu cuenta diaria: muévelo a un bolsillo apenas arranque ${incomingMonthName}.`
        });
    }

    if (antData.antCount >= 4) {
        diagnosticCards.push({
            tag: 'Gastos Hormiga',
            tagBg: 'rgba(245, 158, 11, 0.15)',
            tagColor: '#d97706',
            icon: 'coins',
            color: '#d97706',
            title: `${antData.antCount} compras pequeñas = ${formatCompact(antData.totalAntSpend)}`,
            text: `A este ritmo representan ${formatCompact(antData.annualizedAntSpend)} al año. Reducir la mitad impulsaría tus metas.`
        });
    }

    if (mostOverBudget) {
        diagnosticCards.push({
            tag: 'Presupuesto',
            tagBg: 'rgba(245, 158, 11, 0.15)',
            tagColor: '#d97706',
            icon: 'target',
            color: '#d97706',
            title: `Tope superado en ${mostOverBudget.name}`,
            text: `Te excediste por +${formatMoney(mostOverBudget.diff)}. Revisa si debes ajustar su límite para ${incomingMonthName}.`
        });
    } else if (finishingSoonCount > 0) {
        diagnosticCards.push({
            tag: 'Buena Noticia',
            tagBg: 'var(--positive-bg)',
            tagColor: 'var(--positive)',
            icon: 'award',
            color: 'var(--positive)',
            title: `${finishingSoonCount} compra${finishingSoonCount > 1 ? 's' : ''} en su última cuota`,
            text: `Este mes terminas de pagar ${finishingSoonCount} obligacion${finishingSoonCount > 1 ? 'es' : ''} y liberarás flujo mensual.`
        });
    }

    if (weekendPct >= 50 && closedExpenses.length >= 4) {
        diagnosticCards.push({
            tag: 'Hábito Detectado',
            tagBg: 'var(--accent-soft)',
            tagColor: 'var(--accent)',
            icon: 'clock',
            color: 'var(--accent)',
            title: `${weekendPct}% de tu gasto fue en fin de semana`,
            text: `Sábados y domingos concentraron ${formatCompact(weekendExp)}. Define un presupuesto de ocio antes del viernes.`
        });
    } else if (closestPocket && closestPocket.pct >= 50) {
        diagnosticCards.push({
            tag: 'Meta Cercana',
            tagBg: 'var(--positive-bg)',
            tagColor: 'var(--positive)',
            icon: 'target',
            color: 'var(--positive)',
            title: `"${closestPocket.name}" al ${closestPocket.pct}%`,
            text: `¡Ya casi lo logras! Solo te faltan ${formatMoney(closestPocket.remaining)} para completar esta meta.`
        });
    }

    if (pendingClosedCount > 0) {
        diagnosticCards.push({
            tag: 'Por Confirmar',
            tagBg: 'rgba(245, 158, 11, 0.15)',
            tagColor: '#d97706',
            icon: 'clock',
            color: '#d97706',
            title: `${pendingClosedCount} pendiente${pendingClosedCount > 1 ? 's' : ''} en ${closedMonthCap}`,
            text: `Confirma o limpia los movimientos programados del mes anterior para que tu historial quede cuadrado.`
        });
    } else if (snapClosed.cxcTotal > 0) {
        diagnosticCards.push({
            tag: 'Por Cobrar',
            tagBg: 'var(--accent-soft)',
            tagColor: 'var(--accent)',
            icon: 'users',
            color: 'var(--accent)',
            title: `Tienes ${formatCompact(snapClosed.cxcTotal)} a favor`,
            text: `Recuerda gestionar tus deudas por cobrar para recuperar esa liquidez en tus cuentas.`
        });
    }

    const smartFeed = [seasonalCard, ...diagnosticCards.slice(0, 3)];

    const lastBackup = financeData.lastBackupDate || 0;
    const daysSinceBackup = lastBackup > 0 ? Math.floor((Date.now() - lastBackup) / (1000 * 3600 * 24)) : null;
    const totalAllTxs = financeData.transactions.filter(t => !t.isDeleted).length;
    const totalAccountsCount = financeData.customAccounts.length + (financeData.pockets || []).length;

    return {
        incomingMonthCap, closedMonthId, closedMonthCap, closedYear: closedDate.getFullYear(), theme,
        flow, priorFlow, surplus, savingsRate, expChangePct, hasPriorActivity, trend3M,
        fixedExp, variableExp, fixedPct, variablePct, biggestExpense, weekendPct,
        zeroSpendDays, avgDailySpend, closedExpensesCount: closedExpenses.length, pendingClosedCount,
        netWorthClosed: snapClosed.netWorth, liquidClosed: snapClosed.assetsTotal,
        safeToday: safeTodayData.safeToSpend,
        activeSubsCount: activeSubs.length, subsMonthlyTotal,
        healthScore, healthDelta, healthPillars, reserveDays, reserveMonths, isHealthNeutral: healthClosed.isNeutral,
        borrowCap,
        debtClosed, debtDelta, debtStatus, debtHeadline, debtSub, debtPct,
        ccUsagePct, ccStatus, ccHeadline, ccSub, activeDeferredCount, finishingSoonCount,
        pocketsClosed, pocketsDelta, pockets: financeData.pockets || [], closestPocket, totalPocketYields,
        cxcTotal: snapClosed.cxcTotal,
        topCategories, mostOverBudget, antData,
        achievement, smartFeed,
        daysSinceBackup, totalAllTxs, totalAccountsCount
    };
};

const buildAnnualWrappedData = (targetYear) => {
    let annualInc = 0, annualExp = 0, txCount = 0;
    let bestMonth = null, highestExpMonth = null;
    const catTotals = {};
    const tagTotals = {};
    const monthlySeries = [];

    for (let m = 1; m <= 12; m++) {
        const mId = `${targetYear}-${String(m).padStart(2, '0')}`;
        const f = getMonthlyFlow(mId, false);
        annualInc = round2(annualInc + f.inc);
        annualExp = round2(annualExp + f.exp);
        const mDate = new Date(targetYear, m - 1, 1);
        const mLabel = mDate.toLocaleDateString('es-CO', { month: 'long' });
        const mCap = mLabel.charAt(0).toUpperCase() + mLabel.slice(1);
        const shortLetter = mCap.charAt(0);

        monthlySeries.push({ label: mCap, short: shortLetter, inc: f.inc, exp: f.exp, net: f.net });

        if ((f.inc > 0 || f.exp > 0) && (!bestMonth || f.net > bestMonth.net)) bestMonth = { label: mCap, net: f.net };
        if (f.exp > 0 && (!highestExpMonth || f.exp > highestExpMonth.exp)) highestExpMonth = { label: mCap, exp: f.exp };
    }

    let archivableYearCount = 0;
    let archivableYearBytes = 0;

    financeData.transactions.forEach(t => {
        const mId = getTxMonthId(t);
        if (!t.isDeleted && mId.startsWith(`${targetYear}-`) && isTxClosed(t)) {
            txCount++;
            if (!t.isAdjustment) {
                const isDeferred = (t.installments || 1) > 1;
                const isFullyPaid = isDeferred && ((t.paidInstallments || 0) >= t.installments);
                if (!isDeferred || isFullyPaid) {
                    archivableYearCount++;
                    archivableYearBytes += JSON.stringify(t).length * 2;
                }
            }
            if (!t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && !t.isAdjustment) {
                const amt = round2(t.amount);
                if (t.type === 'expense') {
                    const cName = cleanCatName(t.category || 'Otros Gastos');
                    catTotals[cName] = round2((catTotals[cName] || 0) + amt);
                    if (Array.isArray(t.tags)) {
                        t.tags.forEach(tg => {
                            tagTotals[tg] = round2((tagTotals[tg] || 0) + amt);
                        });
                    }
                } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory) {
                    const cName = cleanCatName(t.refundCategory || 'Otros Gastos');
                    if (catTotals[cName] !== undefined) {
                        catTotals[cName] = Math.max(0, round2(catTotals[cName] - amt));
                    }
                }
            }
        }
    });

    const topCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const topCategory = topCats.length > 0 ? { name: topCats[0][0], spent: topCats[0][1] } : null;
    const topTags = Object.entries(tagTotals).sort((a, b) => b[1] - a[1]);
    const topTag = topTags.length > 0 ? { tag: topTags[0][0], spent: topTags[0][1] } : null;

    const annualNet = round2(annualInc - annualExp);
    const annualSavingsRate = annualInc > 0 ? round2((annualNet / annualInc) * 100) : 0;
    const avgMonthlyExp = round2(annualExp / 12);
    const snapStart = computeBalancesUpTo(`${targetYear - 1}-12`);
    const snapEnd = computeBalancesUpTo(`${targetYear}-12`);

    let laborSnapshot = null;
    const salStr = localStorage.getItem('myFinancesSalary');
    if (salStr) {
        const cfg = typeof safeJsonParse === 'function' ? safeJsonParse(salStr, null) : (() => { try { return JSON.parse(salStr); } catch { return null; } })();
        if (cfg && cfg.basicSalary > 0) {
            const compDays = round2(cfg.vacDaysCompensated ?? cfg.vacDaysComp ?? 0);
            const effCfg = {
                ...cfg,
                _combinedVacDays: true,
                vacDaysComp: compDays,
                vacDaysTaken: round2((cfg.vacDaysTaken || 0) + compDays)
            };
            const m = calculateLaborMetrics(effCfg, new Date(targetYear, 11, 30));
            laborSnapshot = {
                cesantias: m.liqCesantias,
                intereses: m.liqIntereses,
                vacaciones: m.liqVacaciones,
                vacDays: m.vacDaysPending
            };
        }
    }

    const rentaInfo = typeof checkRentaDeclaration === 'function' ? checkRentaDeclaration(targetYear) : null;
    const storage = getLocalStorageUsageStats();
    const archivableKB = round2(archivableYearBytes / 1024);
    const isCurrentOngoingYear = targetYear >= currentDate.getFullYear();

    let archiveAdvice = {
        status: 'optional',
        badge: 'Opcional',
        badgeBg: 'var(--positive-bg)',
        badgeColor: 'var(--positive)',
        barColor: storage.usedPct >= 75 ? 'var(--negative)' : (storage.usedPct >= 50 ? '#f59e0b' : 'var(--positive)'),
        title: `Memoria al ${String(storage.usedPct).replace('.', ',')}% (${storage.usedKB} KB / 5.120 KB)`,
        text: ''
    };

    if (archivableYearCount === 0) {
        archiveAdvice.status = 'done';
        archiveAdvice.badge = 'Al día';
        archiveAdvice.text = `No hay movimientos pendientes por consolidar en ${targetYear}. Tu base local está limpia y optimizada.`;
    } else if (storage.usedPct >= 65 || archivableYearCount >= 400) {
        archiveAdvice.status = 'recommended';
        archiveAdvice.badge = 'Recomendado';
        archiveAdvice.badgeBg = 'rgba(245, 158, 11, 0.16)';
        archiveAdvice.badgeColor = '#d97706';
        archiveAdvice.text = `Se recomienda ejecutar el Cierre de Año para ${targetYear}: archivará ${archivableYearCount} mov. (~${archivableKB} KB) en IndexedDB dejando un saldo consolidado sin perder tus balances.`;
    } else if (isCurrentOngoingYear) {
        archiveAdvice.status = 'wait';
        archiveAdvice.badge = 'Aún no necesario';
        archiveAdvice.text = `Tienes ${archivableYearCount} mov. cerrados (~${archivableKB} KB), pero tu memoria está holgada. Es mejor esperar a enero ${targetYear + 1} para consolidar el año completo.`;
    } else {
        archiveAdvice.status = 'optional';
        archiveAdvice.badge = 'Opcional';
        archiveAdvice.text = `Tu memoria local está saludable (${storage.usedKB} KB usados). Puedes conservar los ${archivableYearCount} mov. de ${targetYear} visibles o consolidarlos (~${archivableKB} KB) en IndexedDB cuando quieras.`;
    }

    return {
        year: targetYear, annualInc, annualExp, annualNet, annualSavingsRate, txCount, avgMonthlyExp,
        bestMonth, highestExpMonth, topCategory, topTag, monthlySeries,
        netWorthEnd: snapEnd.netWorth, netWorthDelta: round2(snapEnd.netWorth - snapStart.netWorth),
        debtEnd: snapEnd.liabilitiesTotal, debtDelta: round2(snapEnd.liabilitiesTotal - snapStart.liabilitiesTotal),
        pocketsEnd: snapEnd.allPocketsTotal, fixedAssetsEnd: snapEnd.fixedAssetsTotal,
        laborSnapshot, rentaInfo, storage, archivableYearCount, archivableKB, archiveAdvice
    };
};

const buildRecap3MonthSvgChart = (trend3M) => {
    const maxVal = Math.max(...trend3M.flatMap(m => [m.inc, m.exp]), 1);
    const W = 300, H = 82, padX = 24, padTop = 10, padBot = 18;
    const chartH = H - padTop - padBot;
    const colW = (W - padX * 2) / trend3M.length;
    const barW = 16;

    const bars = trend3M.map((m, idx) => {
        const cx = padX + colW * idx + colW / 2;
        const incH = m.inc > 0 ? Math.max(4, Math.round((m.inc / maxVal) * chartH)) : 2;
        const expH = m.exp > 0 ? Math.max(4, Math.round((m.exp / maxVal) * chartH)) : 2;
        const incY = padTop + chartH - incH;
        const expY = padTop + chartH - expH;
        const isLast = idx === trend3M.length - 1;

        return `
            <g>
                <rect x="${cx - barW - 2}" y="${incY}" width="${barW}" height="${incH}" rx="4" fill="var(--positive)" opacity="${isLast ? '1' : '0.45'}"/>
                <rect x="${cx + 2}" y="${expY}" width="${barW}" height="${expH}" rx="4" fill="var(--negative)" opacity="${isLast ? '1' : '0.45'}"/>
                <text x="${cx}" y="${H - 3}" text-anchor="middle" font-size="10.5" font-weight="${isLast ? '800' : '600'}" fill="${isLast ? 'var(--text-main)' : 'var(--text-muted)'}">${m.label}</text>
            </g>
        `;
    }).join('');

    return `
        <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:78px; display:block; overflow:visible;">
            <line x1="8" y1="${padTop + chartH}" x2="${W - 8}" y2="${padTop + chartH}" stroke="var(--border-color)" stroke-width="1"/>
            ${bars}
        </svg>
    `;
};

const buildAnnual12MonthSvgChart = (monthlySeries) => {
    const maxAbs = Math.max(...monthlySeries.map(m => Math.max(m.inc, m.exp)), 1);
    const W = 310, H = 88, padX = 10, padTop = 8, padBot = 18;
    const chartH = H - padTop - padBot;
    const colW = (W - padX * 2) / 12;

    const cols = monthlySeries.map((m, idx) => {
        const cx = padX + colW * idx + colW / 2;
        const incH = m.inc > 0 ? Math.max(3, Math.round((m.inc / maxAbs) * chartH)) : 2;
        const expH = m.exp > 0 ? Math.max(3, Math.round((m.exp / maxAbs) * chartH)) : 2;
        const bw = 6;
        return `
            <g>
                <rect x="${cx - bw - 1}" y="${padTop + chartH - incH}" width="${bw}" height="${incH}" rx="2.5" fill="var(--positive)" opacity="0.85"/>
                <rect x="${cx + 1}" y="${padTop + chartH - expH}" width="${bw}" height="${expH}" rx="2.5" fill="var(--negative)" opacity="0.85"/>
                <text x="${cx}" y="${H - 3}" text-anchor="middle" font-size="9" font-weight="700" fill="var(--text-muted)">${m.short}</text>
            </g>
        `;
    }).join('');

    return `
        <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:84px; display:block;">
            <line x1="6" y1="${padTop + chartH}" x2="${W - 6}" y2="${padTop + chartH}" stroke="var(--border-color)" stroke-width="1"/>
            ${cols}
        </svg>
    `;
};

window.openMonthlyRecapModal = (forcedMode = null, autoWelcome = false) => {
    let modalEl = document.getElementById('monthly-recap-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'monthly-recap-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2000;';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    <button type="button" id="back-monthly-recap-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <div class="sim-sheet-head-copy">
                        <h3 id="recap-modal-main-title">Resumen de Cierre</h3>
                        <small id="recap-month-subtitle"></small>
                    </div>
                    <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>
                <div class="sim-sheet-body" style="gap:12px;">
                    <div class="segmented-control" id="recap-mode-switcher" style="flex-shrink:0;">
                        <button type="button" class="segmented-btn active" data-recap-mode="monthly" style="font-size:0.7812rem;">Cierre Mensual</button>
                        <button type="button" class="segmented-btn" data-recap-mode="annual" style="font-size:0.7812rem;">Resumen Anual</button>
                    </div>
                    <div id="recap-bento-container" style="flex:1; display:flex; flex-direction:column; justify-content:flex-start; min-height:0;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);
        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) { isAutoWelcomeRecap = false; modalEl.classList.add('hidden'); } });
        modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => { isAutoWelcomeRecap = false; modalEl.classList.add('hidden'); });
        modalEl.querySelector('#back-monthly-recap-btn')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            isAutoWelcomeRecap = false;
            modalEl.classList.add('hidden');
            if (modalEl.dataset.returnDrawer === '1' && typeof openSideDrawer === 'function') {
                openSideDrawer();
            }
        });
        modalEl.querySelectorAll('[data-recap-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                activeRecapMode = btn.getAttribute('data-recap-mode') || 'monthly';
                activeRecapSlide = 0;
                renderMonthlyRecapView();
            });
        });

        const stageEl = modalEl.querySelector('#recap-bento-container');
        stageEl?.addEventListener('click', (ev) => {
            if (ev.target.closest('[data-recap-open-cdt]')) {
                modalEl.classList.add('hidden');
                document.getElementById('drawer-cdt')?.click();
                window._returnToMonthlyRecapAfterCdt = true;
            }
        });
        let touchStartX = 0, touchStartY = 0;
        stageEl?.addEventListener('touchstart', (e) => {
            if (e.touches && e.touches[0]) {
                touchStartX = e.touches[0].clientX;
                touchStartY = e.touches[0].clientY;
            }
        }, { passive: true });
        stageEl?.addEventListener('touchend', (e) => {
            if (!e.changedTouches || !e.changedTouches[0]) return;
            const dx = e.changedTouches[0].clientX - touchStartX;
            const dy = e.changedTouches[0].clientY - touchStartY;
            if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
            const maxIdx = activeRecapMode === 'monthly' ? 3 : 2;
            if (dx < 0 && activeRecapSlide < maxIdx) {
                activeRecapSlide++;
                renderMonthlyRecapView();
            } else if (dx > 0 && activeRecapSlide > 0) {
                activeRecapSlide--;
                renderMonthlyRecapView();
            }
        }, { passive: true });
    }

    isAutoWelcomeRecap = !!autoWelcome;
    const fromDrawerRecap = !autoWelcome && (Date.now() - _ahorroLastDrawerClickAt) < 1000;
    modalEl.dataset.returnDrawer = fromDrawerRecap ? '1' : '0';
    modalEl.querySelector('#back-monthly-recap-btn')?.classList.toggle('hidden', !!autoWelcome);
    const isJanNow = currentDate.getMonth() === 0;
    activeRecapMode = (forcedMode === 'annual') ? 'annual' : 'monthly';
    if (!isJanNow && forcedMode !== 'annual') {
        activeRecapMode = 'monthly';
    }
    activeRecapSlide = 0;
    renderMonthlyRecapView();
    modalEl.classList.remove('hidden');
};

const renderMonthlyRecapView = () => {
    const container = document.getElementById('recap-bento-container');
    const subEl = document.getElementById('recap-month-subtitle');
    const titleEl = document.getElementById('recap-modal-main-title');
    if (!container) return;

    const refDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
    const isJanuary = refDate.getMonth() === 0;
    const data = buildProactiveClosingData(refDate);
    const annualYear = isJanuary ? refDate.getFullYear() - 1 : refDate.getFullYear();
    const annualData = buildAnnualWrappedData(annualYear);

    const switcherEl = document.getElementById('recap-mode-switcher');
    if (switcherEl) {
        switcherEl.classList.toggle('hidden', !isJanuary && activeRecapMode !== 'annual');
    }

    document.querySelectorAll('#recap-mode-switcher [data-recap-mode]').forEach(btn => {
        const m = btn.getAttribute('data-recap-mode');
        btn.classList.toggle('active', m === activeRecapMode);
        if (m === 'monthly') btn.textContent = isJanuary ? 'Cierre Diciembre' : 'Cierre Mensual';
        if (m === 'annual') btn.textContent = `Año ${annualYear}`;
    });

    const escRc = window.escapeHtml || ((s) => String(s ?? ''));
    const rawFirstName = (authData && authData.name) ? String(authData.name).trim().split(/\s+/)[0] : 'Hola';
    const userFirstName = escRc(rawFirstName || 'Hola');
    let slides = [];

    if (activeRecapMode === 'monthly') {
        if (titleEl) titleEl.textContent = `¡Hola, ${data.incomingMonthCap}!`;
        if (subEl) {
            subEl.textContent = isJanuary
                ? `Parte 1 de 2 • Cierre de ${data.closedMonthCap} ${data.closedYear}`
                : `Balance de ${data.closedMonthCap} ${data.closedYear}`;
        }

        const backupWarningHtml = data.daysSinceBackup === null
            ? `<span style="display:inline-flex; align-items:center; font-size:0.7188rem; font-weight:700; color:var(--sem-danger); background:var(--sem-danger-soft); border:none; border-left:3px solid var(--sem-danger); padding:0.3125rem 0.75rem 0.3125rem 0.625rem; border-radius:0.25rem 0.5rem 0.5rem 0.25rem;">Sin respaldos aún</span>`
            : (data.daysSinceBackup >= 20
                ? `<span style="display:inline-flex; align-items:center; font-size:0.7188rem; font-weight:700; color:var(--sem-alert); background:var(--sem-alert-soft); border:none; border-left:3px solid var(--sem-alert); padding:0.3125rem 0.75rem 0.3125rem 0.625rem; border-radius:0.25rem 0.5rem 0.5rem 0.25rem;">Último backup hace ${data.daysSinceBackup} días</span>`
                : `<span style="display:inline-flex; align-items:center; font-size:0.7188rem; font-weight:700; color:var(--sem-income); background:var(--sem-income-soft); border:none; border-left:3px solid var(--sem-income); padding:0.3125rem 0.75rem 0.3125rem 0.625rem; border-radius:0.25rem 0.5rem 0.5rem 0.25rem;">Respaldado hace ${data.daysSinceBackup}d</span>`);

        const expRatio = data.flow.inc > 0 ? Math.min(100, (data.flow.exp / data.flow.inc) * 100) : (data.flow.exp > 0 ? 100 : 0);
        const ringRadius = 24;
        const ringCirc = 2 * Math.PI * ringRadius;
        const ringOffset = ringCirc - (Math.min(100, Math.max(0, data.healthScore)) / 100) * ringCirc;
        const healthColor = data.healthScore >= 80 ? 'var(--positive)' : (data.healthScore >= 50 ? '#f59e0b' : 'var(--negative)');

        slides = [
            `
            <div class="onb-anim-enter" style="display:flex; flex-direction:column; gap:12px;">
                <div>
                    <span style="display:inline-flex; align-items:center; gap:0.375rem; background:color-mix(in srgb, ${data.theme.color} 12%, transparent); color:${data.theme.color}; border:none; border-left:3px solid ${data.theme.color}; font-weight:800; border-radius:0.25rem 0.5rem 0.5rem 0.25rem; margin-bottom:0.5rem; font-size:0.6875rem; padding:0.25rem 0.6875rem 0.25rem 0.5625rem;">
                        1 / 4 • ${data.theme.badge}
                    </span>
                    <h4 style="margin:0 0 2px 0; font-size:1.25rem; font-weight:800; color:var(--text-main); line-height:1.2; letter-spacing:-0.4px;">
                        ${userFirstName}, así cerró ${data.closedMonthCap}
                    </h4>
                    <div style="display:flex; align-items:baseline; gap:8px; flex-wrap:wrap;">
                        <span style="font-size:2rem; font-weight:800; color:${data.surplus >= 0 ? 'var(--positive)' : 'var(--negative)'}; letter-spacing:-1.2px; line-height:1.15;">
                            ${data.surplus >= 0 ? '+' : ''}${formatMoneyHtml(data.surplus)}
                        </span>
                        ${data.hasPriorActivity && data.expChangePct !== 0 ? `<span class="widget-badge ${data.expChangePct <= 0 ? 'good' : 'warn'}" style="font-size:0.625rem;">Gasto ${data.expChangePct > 0 ? '+' : ''}${String(data.expChangePct).replace('.', ',')}% vs ant.</span>` : ''}
                    </div>
                </div>

                ${data.achievement ? `
                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 14px; border-radius:16px; display:flex; align-items:center; gap:12px;">
                    <span class="drawer-icon-box" style="width:38px; height:38px; border-radius:11px; background:color-mix(in srgb, ${data.achievement.color} 14%, transparent); color:${data.achievement.color}; flex-shrink:0;">
                        ${renderIcon(data.achievement.icon, 19)}
                    </span>
                    <div style="min-width:0;">
                        <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main);">${data.achievement.title}</strong>
                        <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.3;">${data.achievement.text}</small>
                    </div>
                </div>
                ` : ''}

                <div style="display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; container-type:inline-size;">
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:11px 10px; border-radius:15px; min-width:0; overflow:hidden;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:3px;">Ingresos</small>
                        <strong class="positive privacy-sensitive" style="display:block; font-size:clamp(0.7188rem, 4.1cqi, 0.9375rem); font-weight:800; letter-spacing:-0.3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${formatMoney(data.flow.inc)}</strong>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:11px 10px; border-radius:15px; min-width:0; overflow:hidden;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:3px;">Gastos</small>
                        <strong class="negative privacy-sensitive" style="display:block; font-size:clamp(0.7188rem, 4.1cqi, 0.9375rem); font-weight:800; letter-spacing:-0.3px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${formatMoney(data.flow.exp)}</strong>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:11px 10px; border-radius:15px; min-width:0; overflow:hidden;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:2px;">Días sin gastar</small>
                        <strong style="display:block; font-size:clamp(0.75rem, 4.2cqi, 0.9062rem); font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${data.zeroSpendDays} días</strong>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:11px 10px; border-radius:15px; min-width:0; overflow:hidden;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:2px;">Ritmo diario</small>
                        <strong class="privacy-sensitive" style="display:block; font-size:clamp(0.7188rem, 4.1cqi, 0.9062rem); font-weight:800; color:var(--text-main); letter-spacing:-0.25px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${formatCompact(data.avgDailySpend)}/día</strong>
                    </div>
                </div>

                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:13px 14px; border-radius:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7188rem; font-weight:700; color:var(--text-muted); margin-bottom:6px;">
                        <span>Flujo últimos 3 meses</span>
                        <span>Ahorro: <b class="${data.savingsRate >= 0 ? 'positive' : 'negative'}">${String(data.savingsRate).replace('.', ',')}%</b></span>
                    </div>
                    ${buildRecap3MonthSvgChart(data.trend3M)}
                    ${data.flow.exp > 0 ? `
                    <div style="display:flex; justify-content:space-between; font-size:0.6562rem; color:var(--text-muted); font-weight:700; margin-top:6px;">
                        <span>Fijos: <b style="color:var(--text-main);">${data.fixedPct}%</b> (${formatCompact(data.fixedExp)})</span>
                        <span>Variables: <b style="color:var(--text-main);">${data.variablePct}%</b> (${formatCompact(data.variableExp)})</span>
                    </div>
                    ` : `
                    <div style="width:100%; height:6px; background:var(--positive-bg); border-radius:99px; display:flex; overflow:hidden; margin-top:6px;">
                        <div style="width:${expRatio}%; background:var(--negative); height:100%;"></div>
                        <div style="flex:1; background:var(--positive);"></div>
                    </div>
                    `}
                </div>
            </div>
            `,
            `
            <div class="onb-anim-enter" style="display:flex; flex-direction:column; gap:11px;">
                <div>
                    <span style="display:inline-flex; align-items:center; gap:0.375rem; background:var(--accent-soft); color:var(--accent); border:none; border-left:3px solid var(--accent); font-weight:800; border-radius:0.25rem 0.5rem 0.5rem 0.25rem; margin-bottom:0.375rem; font-size:0.6875rem; padding:0.25rem 0.6875rem 0.25rem 0.5625rem;">
                        2 / 4 • Radiografía y Patrimonio
                    </span>
                    <h4 style="margin:0; font-size:1.25rem; font-weight:800; color:var(--text-main); letter-spacing:-0.4px;">Salud y distribución</h4>
                </div>

                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:13px 14px; border-radius:18px;">
                    <div style="display:flex; align-items:center; gap:12px; margin-bottom:10px;">
                        <div style="position:relative; width:56px; height:56px; flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                            <svg width="56" height="56" viewBox="0 0 60 60" style="transform:rotate(-90deg);">
                                <circle cx="30" cy="30" r="${ringRadius}" fill="none" stroke="var(--hover-bg)" stroke-width="6"/>
                                <circle cx="30" cy="30" r="${ringRadius}" fill="none" stroke="${healthColor}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${ringCirc}" stroke-dashoffset="${ringOffset}"/>
                            </svg>
                            <strong style="position:absolute; font-size:0.9062rem; font-weight:800; color:var(--text-main);">${data.isHealthNeutral ? '--' : data.healthScore}</strong>
                        </div>
                        <div style="flex:1; min-width:0;">
                            <div style="display:flex; align-items:center; gap:6px; margin-bottom:2px;">
                                <strong style="font-size:0.875rem; font-weight:800; color:var(--text-main);">Salud Financiera</strong>
                                ${data.healthDelta !== 0 ? `<span class="widget-badge ${data.healthDelta > 0 ? 'good' : 'danger'}" style="font-size:0.5938rem; padding:1px 6px;">${data.healthDelta > 0 ? '+' : ''}${data.healthDelta} pts</span>` : ''}
                            </div>
                            <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.3;">
                                Fondo reserva: <b style="color:var(--text-main);">${data.reserveDays} días</b> (${String(data.reserveMonths).replace('.', ',')} meses)
                            </small>
                        </div>
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:6px; padding-top:9px; border-top:1px dashed var(--border-color); text-align:center;">
                        <div><small style="display:block; font-size:0.5938rem; color:var(--text-muted); font-weight:700;">Flujo</small><strong style="font-size:0.75rem; color:var(--text-main);">${data.healthPillars.flow}%</strong></div>
                        <div><small style="display:block; font-size:0.5938rem; color:var(--text-muted); font-weight:700;">Liquidez</small><strong style="font-size:0.75rem; color:var(--text-main);">${data.healthPillars.liquidity}%</strong></div>
                        <div><small style="display:block; font-size:0.5938rem; color:var(--text-muted); font-weight:700;">Deuda</small><strong style="font-size:0.75rem; color:var(--text-main);">${data.healthPillars.debt}%</strong></div>
                        <div><small style="display:block; font-size:0.5938rem; color:var(--text-muted); font-weight:700;">Patrim.</small><strong style="font-size:0.75rem; color:var(--text-main);">${data.healthPillars.networth}%</strong></div>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 13px; border-radius:16px;">
                        <div style="display:flex; align-items:center; gap:6px; margin-bottom:5px; color:${data.debtStatus === 'good' ? 'var(--positive)' : (data.debtStatus === 'bad' ? 'var(--negative)' : 'var(--text-muted)')};">
                            ${renderIcon('scale', 15)}
                            <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase;">Deudas</small>
                        </div>
                        <strong style="display:block; font-size:0.875rem; font-weight:800; color:var(--text-main); margin-bottom:2px;">${data.debtHeadline}</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">${data.debtSub}</small>
                        ${data.borrowCap.baseIncome > 0 ? `<small style="display:block; font-size:0.625rem; color:var(--accent); font-weight:700; margin-top:3px;">Carga: ${String(data.borrowCap.usedPct).replace('.', ',')}% / ${data.borrowCap.maxPct}%</small>` : ''}
                    </div>

                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 13px; border-radius:16px;">
                        <div style="display:flex; align-items:center; gap:6px; margin-bottom:5px; color:#3b82f6;">
                            ${renderIcon('card', 15)}
                            <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase;">Tarjetas</small>
                        </div>
                        <strong style="display:block; font-size:0.875rem; font-weight:800; color:var(--text-main); margin-bottom:2px;">${data.ccHeadline}</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">${data.ccSub}</small>
                        <small style="display:block; font-size:0.625rem; color:var(--text-muted); font-weight:700; margin-top:3px;">${data.activeDeferredCount > 0 ? `${data.activeDeferredCount} diferido${data.activeDeferredCount > 1 ? 's' : ''} activo${data.activeDeferredCount > 1 ? 's' : ''}` : 'Sin cuotas diferidas'}</small>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 13px; border-radius:16px;">
                        <div style="display:flex; align-items:center; gap:6px; margin-bottom:5px; color:var(--positive);">
                            ${renderIcon('bank', 15)}
                            <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase;">Patrimonio</small>
                        </div>
                        <strong class="${data.netWorthClosed >= 0 ? 'positive' : 'negative'}" style="display:block; font-size:0.875rem; font-weight:800; margin-bottom:2px;">${formatCompact(data.netWorthClosed)}</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">Liquidez: ${formatCompact(data.liquidClosed)}</small>
                    </div>

                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 13px; border-radius:16px;">
                        <div style="display:flex; align-items:center; gap:6px; margin-bottom:5px; color:#f59e0b;">
                            ${renderIcon('repeat', 15)}
                            <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase;">Suscripciones</small>
                        </div>
                        <strong style="display:block; font-size:0.875rem; font-weight:800; color:var(--text-main); margin-bottom:2px;">${formatCompact(data.subsMonthlyTotal)}/mes</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">${data.activeSubsCount} activa${data.activeSubsCount !== 1 ? 's' : ''} • Libre hoy: ${formatCompact(data.safeToday)}</small>
                    </div>
                </div>

                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:13px 14px; border-radius:18px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                        <strong style="font-size:0.8125rem; font-weight:800; color:var(--text-main);">Top gastos de ${data.closedMonthCap}</strong>
                        <small style="font-size:0.6875rem; color:var(--positive); font-weight:700;">Bolsillos: ${formatCompact(data.pocketsClosed)}${data.totalPocketYields > 0 ? ` (+${formatCompact(data.totalPocketYields)} int.)` : ''}</small>
                    </div>
                    ${data.topCategories.length > 0 ? data.topCategories.map((cat, idx) => `
                        <div style="margin-bottom:${idx === data.topCategories.length - 1 ? '0' : '8px'};">
                            <div style="display:flex; justify-content:space-between; font-size:0.7188rem; margin-bottom:3px;">
                                <span style="font-weight:700; color:var(--text-main);">${escRc(cat.name)}</span>
                                <span style="font-weight:700; color:var(--text-muted);">${formatCompact(cat.spent)} <small>(${cat.sharePct}%)</small></span>
                            </div>
                            <div style="width:100%; height:5px; background:var(--hover-bg); border-radius:99px; overflow:hidden;">
                                <div style="width:${Math.max(4, cat.sharePct)}%; height:100%; background:${idx === 0 ? 'var(--negative)' : (idx === 1 ? '#f59e0b' : 'var(--accent)')}; border-radius:99px;"></div>
                            </div>
                        </div>
                    `).join('') : `
                        <div style="font-size:0.75rem; color:var(--positive); font-weight:600; padding:2px 0;">
                            Sin gastos registrados en ${data.closedMonthCap}. ¡Excelente control!
                        </div>
                    `}
                    ${data.closestPocket ? `
                    <div style="margin-top:9px; padding-top:8px; border-top:1px dashed var(--border-color);">
                        <div style="display:flex; justify-content:space-between; font-size:0.6875rem; margin-bottom:4px;">
                            <span style="color:var(--text-muted);">Meta más cercana: <b style="color:var(--text-main);">${escRc(data.closestPocket.name)}</b></span>
                            <strong class="positive">${data.closestPocket.pct}%</strong>
                        </div>
                        <div style="width:100%; height:5px; background:var(--hover-bg); border-radius:99px; overflow:hidden;">
                            <div style="width:${Math.max(4, data.closestPocket.pct)}%; height:100%; background:var(--positive); border-radius:99px;"></div>
                        </div>
                    </div>
                    ` : ''}
                    ${data.biggestExpense ? `
                    <div style="margin-top:9px; padding-top:8px; border-top:1px dashed var(--border-color); display:flex; justify-content:space-between; align-items:center; font-size:0.6875rem; color:var(--text-muted);">
                        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-right:8px;">Mayor compra: <b style="color:var(--text-main);">${escRc(data.biggestExpense.desc)}</b></span>
                        <strong class="negative" style="flex-shrink:0;">${formatCompact(data.biggestExpense.amount)}</strong>
                    </div>
                    ` : ''}
                </div>

                ${buildCDTRecapBlock(data.surplus)}

            </div>
            `,
            `
            <div class="onb-anim-enter" style="display:flex; flex-direction:column; gap:10px;">
                <div>
                    <span style="display:inline-flex; align-items:center; gap:0.375rem; background:var(--accent-soft); color:var(--accent); border:none; border-left:3px solid var(--accent); font-weight:800; border-radius:0.25rem 0.5rem 0.5rem 0.25rem; margin-bottom:0.375rem; font-size:0.6875rem; padding:0.25rem 0.6875rem 0.25rem 0.5625rem;">
                        3 / 4 • Radar Inteligente
                    </span>
                    <h4 style="margin:0; font-size:1.25rem; font-weight:800; color:var(--text-main); letter-spacing:-0.4px;">Plan de acción para ${data.incomingMonthCap}</h4>
                </div>

                <div style="display:flex; flex-direction:column; gap:9px;">
                    ${data.smartFeed.map(item => `
                    <div style="background:var(--card-bg); border:1px solid ${item.isSeasonal ? `color-mix(in srgb, ${item.color} 35%, var(--border-color))` : 'var(--border-color)'}; padding:12px 13px; border-radius:16px; display:flex; align-items:flex-start; gap:11px;">
                        <span style="color:${item.color}; background:color-mix(in srgb, ${item.color} 15%, transparent); width:38px; height:38px; border-radius:11px; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:2px;">
                            ${renderIcon(item.icon, 18)}
                        </span>
                        <div style="min-width:0; flex:1;">
                            <span style="display:inline-block; font-size:0.5625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:${item.tagColor}; background:${item.tagBg}; border:none; border-left:2.5px solid ${item.tagColor}; padding:0.125rem 0.4375rem 0.125rem 0.375rem; border-radius:0.1875rem 0.375rem 0.375rem 0.1875rem; margin-bottom:0.1875rem;">
                                ${item.tag}
                            </span>
                            <strong style="display:block; font-size:0.8125rem; font-weight:800; color:var(--text-main); margin-bottom:2px; line-height:1.25;">${escRc(item.title)}</strong>
                            <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38;">${escRc(item.text)}</small>
                        </div>
                    </div>
                    `).join('')}
                </div>
            </div>
            `,
            `
            <div class="onb-anim-enter" style="display:flex; flex-direction:column; text-align:center; padding-top:8px;">
                <div style="display:flex; justify-content:center; margin-bottom:14px;">
                    <span style="width:68px; height:68px; border-radius:20px; background:var(--card-bg); border:1px solid color-mix(in srgb, var(--positive) 30%, transparent); color:var(--positive); display:flex; align-items:center; justify-content:center; box-shadow:0 8px 24px color-mix(in srgb, var(--positive) 12%, transparent);">
                        ${renderIcon('shield', 32)}
                    </span>
                </div>

                <span style="display:inline-flex; align-items:center; justify-content:center; width:fit-content; background:var(--sem-income-soft); color:var(--sem-income); border:none; border-left:3px solid var(--sem-income); border-radius:0.25rem 0.5rem 0.5rem 0.25rem; margin:0 auto 0.625rem auto; font-size:0.6875rem; padding:0.25rem 0.75rem 0.25rem 0.625rem; font-weight:800;">
                    4 / 4 • Privacidad Local-First
                </span>

                <h4 style="margin:0 0 6px 0; font-size:1.3125rem; font-weight:800; color:var(--text-main); letter-spacing:-0.4px;">Protege tu progreso</h4>
                <p style="font-size:0.7812rem; color:var(--text-muted); line-height:1.45; margin:0 auto 14px auto; max-width:92%;">
                    Tu información vive 100% en este dispositivo. Exporta una copia antes de arrancar ${data.incomingMonthCap}.
                </p>

                <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:14px; text-align:center;">
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:10px 6px; border-radius:14px;">
                        <strong style="display:block; font-size:0.9062rem; font-weight:800; color:var(--text-main);">${data.totalAllTxs}</strong>
                        <small style="font-size:0.625rem; color:var(--text-muted); font-weight:700;">Movimientos</small>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:10px 6px; border-radius:14px;">
                        <strong style="display:block; font-size:0.9062rem; font-weight:800; color:var(--text-main);">${data.totalAccountsCount}</strong>
                        <small style="font-size:0.625rem; color:var(--text-muted); font-weight:700;">Cuentas/Metas</small>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:10px 6px; border-radius:14px;">
                        <strong style="display:block; font-size:0.9062rem; font-weight:800; color:${data.daysSinceBackup !== null && data.daysSinceBackup < 20 ? 'var(--positive)' : '#d97706'};">${data.daysSinceBackup === null ? '0' : data.daysSinceBackup + 'd'}</strong>
                        <small style="font-size:0.625rem; color:var(--text-muted); font-weight:700;">Últ. Backup</small>
                    </div>
                </div>

                <div style="display:inline-flex; justify-content:center; margin-bottom:16px;">
                    ${backupWarningHtml}
                </div>

                <button type="button" id="btn-recap-do-backup" class="btn btn-primary" style="width:100%; font-size:0.9062rem; font-weight:800; padding:14px; border-radius:16px; margin-bottom:9px; background:var(--positive); border-color:var(--positive);">
                    Exportar Respaldo Cifrado (.lumen)
                </button>

                ${data.surplus > 0 && data.pockets.length > 0 ? `
                <button type="button" id="btn-recap-go-save" class="btn btn-secondary" style="width:100%; font-size:0.8125rem; font-weight:700; padding:13px; border-radius:16px; margin-bottom:9px; color:var(--positive); border:1px solid color-mix(in srgb, var(--positive) 30%, transparent); background:color-mix(in srgb, var(--positive) 8%, var(--card-bg));">
                    + Transferir sobrante (${formatCompact(data.surplus)}) a ${escRc(data.closestPocket ? data.closestPocket.name : stripLeadingEmoji(data.pockets[0].name))}
                </button>
                ` : (data.surplus > 0 ? `
                <button type="button" id="btn-recap-create-pocket" class="btn btn-secondary" style="width:100%; font-size:0.8125rem; font-weight:700; padding:13px; border-radius:16px; margin-bottom:9px; color:var(--accent);">
                    + Crear bolsillo para guardar ${formatCompact(data.surplus)}
                </button>
                ` : '')}

                ${data.pendingClosedCount > 0 ? `
                <button type="button" id="btn-recap-review-pending" class="btn btn-secondary" style="width:100%; font-size:0.7812rem; font-weight:700; padding:11px; border-radius:14px; color:#d97706;">
                    Revisar ${data.pendingClosedCount} pendiente${data.pendingClosedCount > 1 ? 's' : ''} de ${data.closedMonthCap} →
                </button>
                ` : ''}
            </div>
            `
        ];
    } else {
        if (titleEl) titleEl.textContent = `Resumen Anual ${annualData.year}`;
        if (subEl) {
            subEl.textContent = isJanuary
                ? `Parte 2 de 2 • Balance consolidado de ${annualData.year}`
                : `Balance consolidado de enero a diciembre`;
        }

        const annExpRatio = annualData.annualInc > 0 ? Math.min(100, (annualData.annualExp / annualData.annualInc) * 100) : (annualData.annualExp > 0 ? 100 : 0);
        const renta = annualData.rentaInfo;
        const exceededCount = renta ? Object.values(renta.exceeds).filter(Boolean).length : 0;
        const adv = annualData.archiveAdvice;

        slides = [
            `
            <div class="onb-anim-enter" style="display:flex; flex-direction:column; gap:12px;">
                <div>
                    <span style="display:inline-flex; align-items:center; gap:0.375rem; background:var(--accent-soft); color:var(--accent); border:none; border-left:3px solid var(--accent); font-weight:800; border-radius:0.25rem 0.5rem 0.5rem 0.25rem; margin-bottom:0.5rem; font-size:0.6875rem; padding:0.25rem 0.6875rem 0.25rem 0.5625rem;">
                        1 / 3 • Año ${annualData.year} en Cifras
                    </span>
                    <h4 style="margin:0 0 2px 0; font-size:1.25rem; font-weight:800; color:var(--text-main); line-height:1.2; letter-spacing:-0.4px;">
                        ${userFirstName}, así cerró tu ${annualData.year}
                    </h4>
                    <div style="font-size:2rem; font-weight:800; color:${annualData.annualNet >= 0 ? 'var(--positive)' : 'var(--negative)'}; letter-spacing:-1.2px;">
                        ${annualData.annualNet >= 0 ? '+' : ''}${formatMoneyHtml(annualData.annualNet)}
                    </div>
                </div>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:6px;">
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 14px; border-radius:15px;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:5px;">Ingresos Año</small>
                        <strong class="positive" style="font-size:max(16px, 1rem); font-weight:800;">${formatMoney(annualData.annualInc)}</strong>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 14px; border-radius:15px;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:5px;">Gastos Año</small>
                        <strong class="negative" style="font-size:max(16px, 1rem); font-weight:800;">${formatMoney(annualData.annualExp)}</strong>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 14px; border-radius:15px;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:5px;">Promedio Gasto</small>
                        <strong style="font-size:0.9375rem; font-weight:800; color:var(--text-main);">${formatMoney(annualData.avgMonthlyExp)}/mes</strong>
                    </div>
                    <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 14px; border-radius:15px;">
                        <small style="font-size:0.625rem; font-weight:800; text-transform:uppercase; color:var(--text-muted); display:block; margin-bottom:5px;">Actividad Total</small>
                        <strong style="font-size:0.9375rem; font-weight:800; color:var(--text-main);">${annualData.txCount} mov.</strong>
                    </div>
                </div>

                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:16px 14px 14px 14px; border-radius:16px; margin-top:4px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7188rem; font-weight:700; color:var(--text-muted); margin-bottom:12px;">
                        <span>Comportamiento 12 meses</span>
                        <span>Ahorro: <b class="${annualData.annualSavingsRate >= 0 ? 'positive' : 'negative'}">${String(annualData.annualSavingsRate).replace('.', ',')}%</b></span>
                    </div>
                    ${buildAnnual12MonthSvgChart(annualData.monthlySeries)}
                    <div style="width:100%; height:7px; background:var(--positive-bg); border-radius:99px; display:flex; overflow:hidden; margin-top:10px;">
                        <div style="width:${annExpRatio}%; background:var(--negative); height:100%;"></div>
                        <div style="flex:1; background:var(--positive);"></div>
                    </div>
                </div>
            </div>
            `,
            `
            <div class="onb-anim-enter" style="display:flex; flex-direction:column; gap:11px;">
                <div>
                    <span style="display:inline-flex; align-items:center; gap:0.375rem; background:var(--accent-soft); color:var(--accent); border:none; border-left:3px solid var(--accent); font-weight:800; border-radius:0.25rem 0.5rem 0.5rem 0.25rem; margin-bottom:0.375rem; font-size:0.6875rem; padding:0.25rem 0.6875rem 0.25rem 0.5625rem;">
                        2 / 3 • Evolución Patrimonial
                    </span>
                    <h4 style="margin:0; font-size:1.25rem; font-weight:800; color:var(--text-main); letter-spacing:-0.4px;">Hitos de enero a diciembre</h4>
                </div>

                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:14px; border-radius:18px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                        <span class="drawer-icon-box" style="width:40px; height:40px; border-radius:12px; background:var(--accent-soft); color:var(--accent); flex-shrink:0;">
                            ${renderIcon('trending-up', 19)}
                        </span>
                        <div style="min-width:0;">
                            <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main);">Crecimiento Neto</strong>
                            <small style="display:block; font-size:0.6875rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Cierre ${annualData.year}: ${formatCompact(annualData.netWorthEnd)}</small>
                        </div>
                    </div>
                    <strong class="${annualData.netWorthDelta >= 0 ? 'positive' : 'negative'}" style="font-size:0.9062rem; flex-shrink:0; text-align:right;">
                        ${annualData.netWorthDelta >= 0 ? '+' : ''}${formatCompact(annualData.netWorthDelta)}
                    </strong>
                </div>

                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:14px; border-radius:18px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                        <span class="drawer-icon-box" style="width:40px; height:40px; border-radius:12px; background:var(--negative-bg); color:var(--negative); flex-shrink:0;">
                            ${renderIcon('scale', 19)}
                        </span>
                        <div style="min-width:0;">
                            <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main);">Cambio en Deudas</strong>
                            <small style="display:block; font-size:0.6875rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Saldo final: ${formatCompact(annualData.debtEnd)}</small>
                        </div>
                    </div>
                    <strong class="${annualData.debtDelta <= 0 ? 'positive' : 'negative'}" style="font-size:0.9062rem; flex-shrink:0; text-align:right;">
                        ${annualData.debtDelta <= 0 ? '' : '+'}${formatCompact(annualData.debtDelta)}
                    </strong>
                </div>

                ${annualData.laborSnapshot ? `
                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:13px 14px; border-radius:18px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                        <span class="drawer-icon-box" style="width:40px; height:40px; border-radius:12px; background:var(--positive-bg); color:var(--positive); flex-shrink:0;">
                            ${renderIcon('briefcase', 19)}
                        </span>
                        <div style="min-width:0;">
                            <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main);">Prestaciones Causadas</strong>
                            <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">Cesantías + Int: ${formatCompact(annualData.laborSnapshot.cesantias + annualData.laborSnapshot.intereses)}</small>
                        </div>
                    </div>
                    <strong class="positive" style="font-size:0.8438rem; flex-shrink:0; text-align:right;">
                        Vac: ${formatCompact(annualData.laborSnapshot.vacaciones)}
                    </strong>
                </div>
                ` : ''}

                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:14px; border-radius:18px; font-size:0.7812rem; color:var(--text-muted); line-height:1.45;">
                    ${annualData.bestMonth ? `<div style="margin-bottom:8px; display:flex; align-items:center; gap:8px;"><span style="color:var(--positive); flex-shrink:0;">${renderIcon('award', 15)}</span> <span>Mejor mes de flujo: <b class="positive">${annualData.bestMonth.label} (+${formatCompact(annualData.bestMonth.net)})</b></span></div>` : ''}
                    ${annualData.highestExpMonth ? `<div style="margin-bottom:8px; display:flex; align-items:center; gap:8px;"><span style="color:#d97706; flex-shrink:0;">${renderIcon('alert', 15)}</span> <span>Mes con mayor gasto: <b style="color:var(--text-main);">${annualData.highestExpMonth.label} (${formatCompact(annualData.highestExpMonth.exp)})</b></span></div>` : ''}
                    ${annualData.topCategory ? `<div style="margin-bottom:${annualData.topTag ? '8px' : '0'}; display:flex; align-items:center; gap:8px;"><span style="color:var(--negative); flex-shrink:0;">${renderIcon('shopping-bag', 15)}</span> <span>Categoría #1: <b style="color:var(--text-main);">${escRc(annualData.topCategory.name)} (${formatCompact(annualData.topCategory.spent)})</b></span></div>` : ''}
                    ${annualData.topTag ? `<div style="display:flex; align-items:center; gap:8px;"><span style="color:var(--accent); flex-shrink:0;">${renderIcon('layers', 15)}</span> <span>Etiqueta líder: <b style="color:var(--accent);">#${escRc(annualData.topTag.tag)} (${formatCompact(annualData.topTag.spent)})</b></span></div>` : ''}
                </div>
            </div>
            `,
            `
            <div class="onb-anim-enter" style="display:flex; flex-direction:column; gap:10px; padding-top:2px;">
                <div>
                    <span style="font-size:0.625rem; font-weight:800; padding:2px 8px; border-radius:99px; background:${adv.badgeBg}; color:${adv.badgeColor}; flex-shrink:0;">
                        3 / 3 • Mantenimiento y Nuevo Ciclo
                    </span>
                    <h4 style="margin:0 0 2px 0; font-size:1.25rem; font-weight:800; color:var(--text-main); letter-spacing:-0.4px;">Prepara tu ${annualData.year + 1}</h4>
                    <small style="font-size:0.75rem; color:var(--text-muted);">Respalda tu historial, optimiza memoria y actualiza parámetros legales.</small>
                </div>

                ${renta ? `
                <div style="background:var(--card-bg); border:1px solid var(--border-color); padding:12px 13px; border-radius:16px; display:flex; align-items:center; gap:11px;">
                    <span class="drawer-icon-box" style="width:38px; height:38px; border-radius:11px; background:${renta.mustDeclare ? 'rgba(245, 158, 11, 0.15)' : 'var(--positive-bg)'}; color:${renta.mustDeclare ? '#d97706' : 'var(--positive)'}; flex-shrink:0;">
                        ${renderIcon('file-text', 18)}
                    </span>
                    <div style="min-width:0; flex:1;">
                        <strong style="display:block; font-size:0.8125rem; font-weight:800; color:var(--text-main);">
                            ${renta.mustDeclare ? `Radar DIAN: Superaste ${exceededCount} tope${exceededCount > 1 ? 's' : ''}` : 'Radar DIAN: Debajo de topes'}
                        </strong>
                        <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.35;">
                            ${renta.mustDeclare ? `Según tus registros de ${annualData.year}, deberás presentar Declaración de Renta.` : `Tus movimientos de ${annualData.year} no superan los topes UVT registrados.`}
                        </small>
                    </div>
                </div>
                ` : ''}

                <div style="background:var(--card-bg); border:1px solid ${adv.status === 'recommended' ? 'rgba(245, 158, 11, 0.45)' : 'var(--border-color)'}; padding:13px 14px; border-radius:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                        <strong style="font-size:0.8125rem; font-weight:800; color:var(--text-main); display:flex; align-items:center; gap:6px;">
                            <span style="color:#d97706; display:inline-flex;">${renderIcon('archive', 16)}</span>
                            <span>Cierre de Año (Liberar Memoria)</span>
                        </strong>
                        <span style="font-size:0.625rem; font-weight:800; padding:0.125rem 0.5rem 0.125rem 0.4375rem; border-radius:0.25rem 0.375rem 0.375rem 0.25rem; border:none; border-left:2.5px solid ${adv.badgeColor}; background:${adv.badgeBg}; color:${adv.badgeColor}; flex-shrink:0;">
                            ${adv.badge}
                        </span>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:0.6875rem; color:var(--text-muted); font-weight:700; margin-bottom:5px;">
                        <span>${adv.title}</span>
                        <span>${annualData.archivableYearCount} mov.</span>
                    </div>
                    <div style="width:100%; height:6px; background:var(--hover-bg); border-radius:99px; overflow:hidden; margin-bottom:8px;">
                        <div style="width:${Math.max(3, annualData.storage.usedPct)}%; height:100%; background:${adv.barColor}; border-radius:99px;"></div>
                    </div>
                    <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38;">
                        ${adv.text}
                    </small>
                </div>

                <button type="button" id="btn-recap-do-backup" class="btn btn-primary" style="width:100%; font-size:0.875rem; font-weight:800; padding:13px; border-radius:16px; background:#f59e0b; border-color:#f59e0b;">
                    Exportar Respaldo Cifrado ${annualData.year} (.lumen)
                </button>

                <div style="display:grid; grid-template-columns:1fr 1fr; gap:9px;">
                    <button type="button" id="btn-recap-go-archive" class="btn btn-secondary" style="width:100%; font-size:0.7812rem; font-weight:700; padding:12px 10px; border-radius:14px; color:#d97706;">
                        Liberar Memoria →
                    </button>
                    <button type="button" id="btn-recap-go-tax" class="btn btn-secondary" style="width:100%; font-size:0.7812rem; font-weight:700; padding:12px 10px; border-radius:14px;">
                        UVT / SMMLV ${annualData.year + 1} →
                    </button>
                </div>
            </div>
            `
        ];
    }

    const isLast = activeRecapSlide === slides.length - 1;
    const chainToAnnualInJan = isLast && activeRecapMode === 'monthly' && isJanuary;
    const nextBtnLabel = chainToAnnualInJan
        ? `Ver Resumen Anual ${annualYear} →`
        : (isLast ? (activeRecapMode === 'annual' ? `¡Listo para ${annualYear + 1}!` : '¡Listo, a romperla!') : 'Siguiente');

    container.innerHTML = `
        <div style="flex:1; overflow-y:auto; overflow-x:hidden; display:flex; flex-direction:column; justify-content:flex-start; padding-bottom:10px;">
            ${slides[activeRecapSlide]}
        </div>
        <div style="flex-shrink:0; padding-top:14px; border-top:1px solid var(--border-color); background:var(--bg-base); margin-top:auto;">
            <div class="onb-dots-row" style="margin-bottom:14px; display:flex; justify-content:center; gap:8px;">
                ${slides.map((_, i) => `<button type="button" class="onb-dot ${i === activeRecapSlide ? 'active' : ''}" data-recap-idx="${i}" style="width:${i === activeRecapSlide ? '22px' : '8px'}; height:8px; border-radius:99px; border:none; background:${i === activeRecapSlide ? 'var(--accent)' : 'color-mix(in srgb, var(--text-muted) 32%, transparent)'}; transition:all 0.25s ease; cursor:pointer; padding:0;"></button>`).join('')}
            </div>
            <div style="display:flex; gap:12px;">
                ${activeRecapSlide > 0 ? `<button type="button" id="btn-recap-prev" class="btn btn-secondary" style="flex:1; padding:14px; font-size:0.875rem; font-weight:700; border-radius:16px;">Anterior</button>` : ''}
                <button type="button" id="btn-recap-next" class="btn btn-primary" style="flex:2; padding:14px; font-size:0.9062rem; border-radius:16px; font-weight:800;">${nextBtnLabel}</button>
            </div>
        </div>
    `;

    container.querySelectorAll('.onb-dot').forEach(dot => {
        dot.addEventListener('click', () => {
            activeRecapSlide = parseInt(dot.getAttribute('data-recap-idx'), 10);
            renderMonthlyRecapView();
        });
    });
    container.querySelector('#btn-recap-prev')?.addEventListener('click', () => {
        activeRecapSlide = Math.max(0, activeRecapSlide - 1);
        renderMonthlyRecapView();
    });
    container.querySelector('#btn-recap-next')?.addEventListener('click', () => {
        if (!isLast) {
            activeRecapSlide++;
            renderMonthlyRecapView();
        } else if (chainToAnnualInJan) {
            activeRecapMode = 'annual';
            activeRecapSlide = 0;
            renderMonthlyRecapView();
        } else {
            isAutoWelcomeRecap = false;
            document.getElementById('monthly-recap-modal')?.classList.add('hidden');
        }
    });
    container.querySelector('#btn-recap-do-backup')?.addEventListener('click', () => {
        document.getElementById('btn-export-data')?.click();
    });
    container.querySelector('#btn-recap-go-archive')?.addEventListener('click', () => {
        isAutoWelcomeRecap = false;
        document.getElementById('monthly-recap-modal')?.classList.add('hidden');
        document.getElementById('drawer-backup')?.click();
        setTimeout(() => {
            const yearInput = document.getElementById('archive-year-input');
            if (yearInput) {
                yearInput.value = annualData.year;
                yearInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                yearInput.focus();
            }
        }, 120);
    });
    container.querySelector('#btn-recap-go-tax')?.addEventListener('click', () => {
        isAutoWelcomeRecap = false;
        document.getElementById('monthly-recap-modal')?.classList.add('hidden');
        document.getElementById('drawer-tax')?.click();
    });
    container.querySelector('#btn-recap-go-save')?.addEventListener('click', () => {
        const targetPocket = data.pockets.find(p => stripLeadingEmoji(p.name) === data.closestPocket?.name) || data.pockets[0];
        if (!targetPocket) return;
        isAutoWelcomeRecap = false;
        document.getElementById('monthly-recap-modal')?.classList.add('hidden');
        openOmniModal({
            type: 'transfer',
            toAccount: targetPocket.id,
            amount: data.surplus,
            description: `Ahorro excedente (${data.closedMonthCap})`,
            lockType: true,
            hideRecurrence: true
        });
    });
    container.querySelector('#btn-recap-create-pocket')?.addEventListener('click', () => {
        isAutoWelcomeRecap = false;
        document.getElementById('monthly-recap-modal')?.classList.add('hidden');
        document.getElementById('drawer-pockets')?.click();
    });
    container.querySelector('#btn-recap-review-pending')?.addEventListener('click', () => {
        isAutoWelcomeRecap = false;
        document.getElementById('monthly-recap-modal')?.classList.add('hidden');
        const [y, m] = data.closedMonthId.split('-').map(Number);
        viewDate = new Date(y, m - 1, 1);
        activeHistoryFilter = 'pending';
        document.querySelectorAll('.pill-btn[data-filter]').forEach(b => b.classList.toggle('active', b.getAttribute('data-filter') === 'pending'));
        updateDashboard();
    });
};

window.renderMonthlyRecapView = renderMonthlyRecapView;

const checkAutoMonthlyWelcomeRecap = () => {
    if (typeof authData === 'undefined' || !authData) return;
    if (document.body.classList.contains('app-locked')) return;

    const currMonthId = getMonthId(currentDate);
    const lastSeenMonth = localStorage.getItem('myFinancesAutoRecapSeenMonth');

    if (lastSeenMonth !== currMonthId) {
        localStorage.setItem('myFinancesAutoRecapSeenMonth', currMonthId);
        const hasMovements = Array.isArray(financeData?.transactions) && financeData.transactions.some(t => !t.isDeleted);
        if (hasMovements) {
            setTimeout(() => {
                if (!document.body.classList.contains('app-locked')) {
                    openMonthlyRecapModal('monthly', true);
                }
            }, 420);
        }
    }
};

const initMonthlyRecapEntryPoints = () => {
    if (typeof setupSmartAdvisorsDrawer === 'function') setupSmartAdvisorsDrawer();
    if (!document.getElementById('drawer-month-recap')) {
        const healthItem = document.getElementById('drawer-health');
        if (healthItem && healthItem.parentElement) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'drawer-item';
            btn.id = 'drawer-month-recap';
            btn.innerHTML = `
                <div class="drawer-item-left">
                    <span class="drawer-icon-box" style="background: color-mix(in srgb, var(--accent) 16%, transparent); color: var(--accent);">
                        ${renderIcon('award', 17)}
                    </span>
                    <span>Resumen de Cierre</span>
                </div>
            `;
            healthItem.insertAdjacentElement('afterend', btn);
        }
    }

    const currMonthId = getMonthId(currentDate);
    const [currCycleY, currCycleM] = currMonthId.split('-').map(Number);
    const isJanuary = currCycleM === 1;
    const closedDate = new Date(currCycleY, currCycleM - 2, 1);
    const closedMonthId = `${closedDate.getFullYear()}-${String(closedDate.getMonth() + 1).padStart(2, '0')}`;
    const prevYear = currCycleY - 1;

    const hasClosedPeriodData = (financeData.transactions || []).some(t => {
        if (t.isDeleted || !isTxClosed(t)) return false;
        const txMId = getTxMonthId(t);
        return isJanuary
            ? (txMId === closedMonthId || txMId.startsWith(`${prevYear}-`))
            : (txMId === closedMonthId);
    });

    // El aviso de cierre mensual/anual vive únicamente en la campana de notificaciones (cero tarjetas en Resumen)
    document.getElementById('proactive-recap-banner')?.remove();

    document.getElementById('welcome-form')?.addEventListener('submit', () => {
        localStorage.setItem('myFinancesAutoRecapSeenMonth', getMonthId(currentDate));
    });

    if (hasClosedPeriodData && typeof authData !== 'undefined' && authData) {
        if (!document.body.classList.contains('app-locked')) {
            checkAutoMonthlyWelcomeRecap();
        } else {
            const unlockObserver = new MutationObserver(() => {
                if (!document.body.classList.contains('app-locked')) {
                    unlockObserver.disconnect();
                    checkAutoMonthlyWelcomeRecap();
                }
            });
            unlockObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
        }
    }
};

// ==========================================
// MÓDULO 6: BOLSILLOS DE AHORRO, RENDIMIENTOS E INTERÉS COMPUESTO
// ==========================================
let userEditedNewPocketQuota = false;

const updateNewPocketQuotaPreview = (forceRecalc = false) => {
    const goal = parseMoneyInput(document.getElementById('new-pocket-goal')?.value);
    const initial = parseMoneyInput(document.getElementById('new-pocket-initial')?.value);
    const startStr = document.getElementById('new-pocket-start-date')?.value || currentDate.toLocaleDateString('en-CA');
    const endStr = document.getElementById('new-pocket-date')?.value || '';
    const quotaInput = document.getElementById('new-pocket-quota');
    const hintEl = document.getElementById('new-pocket-quota-hint');
    if (!quotaInput) return;

    const needed = Math.max(0, round2(goal - initial));
    if (needed > 0 && endStr) {
        const months = calcMonthsBetweenDates(startStr, endStr);
        const calcQuota = round2(needed / months);
        if (hintEl) hintEl.innerText = `${months} mes${months !== 1 ? 'es' : ''} • Auto: ${formatMoney(calcQuota)}`;
        if (forceRecalc || !userEditedNewPocketQuota) {
            quotaInput.value = formatNumberInput(calcQuota);
        }
    } else {
        if (hintEl) hintEl.innerText = '';
        if (forceRecalc || !userEditedNewPocketQuota) {
            quotaInput.value = '';
        }
    }
};

['new-pocket-goal', 'new-pocket-initial', 'new-pocket-start-date', 'new-pocket-date'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => updateNewPocketQuotaPreview(false));
    document.getElementById(id)?.addEventListener('change', () => updateNewPocketQuotaPreview(false));
});

document.getElementById('new-pocket-quota')?.addEventListener('input', () => {
    userEditedNewPocketQuota = true;
});

const renderPocketsView = () => {
    if (typeof initPocketsAndSimulatorTabs === 'function') initPocketsAndSimulatorTabs();
    const newPkGrid = document.getElementById('new-pocket-icon-picker');
    if (newPkGrid && !newPkGrid.children.length) {
        window.mountLumenIconPicker?.('new-pocket-icon-picker', 'new-pocket-icon', 'piggy');
    }
    const list = document.getElementById('pockets-list-container');
    if (!list) return;
    list.innerHTML = '';
    let totalSaved = 0, totalYields = 0, totalMonthlySuggested = 0, totalGoals = 0;

    if (!financeData.pockets || financeData.pockets.length === 0) {
        list.innerHTML = `
            <div class="pockets-empty-card">
                <span class="entity-icon-box" style="--entity-soft:var(--accent-soft); --entity-fg:var(--accent); width:48px; height:48px; border-radius:14px;">
                    ${renderIcon('trending-up', 22)}
                </span>
                <h4>Dale un propósito a tu dinero</h4>
                <p>El saldo libre en tu cuenta de gastos es una tentación constante. <b>Aísla tus excedentes</b>, ponles una fecha límite y míralos crecer a tu favor.</p>
                <button type="button" id="btn-empty-create-pocket" class="btn btn-primary" style="width:100%;">+ Crear mi primer bolsillo</button>
            </div>
        `;
        list.querySelector('#btn-empty-create-pocket')?.addEventListener('click', () => {
            const formDet = document.getElementById('add-pocket-form')?.closest('details');
            if (formDet) formDet.open = true;
            setTimeout(() => document.getElementById('new-pocket-name')?.focus(), 100);
        });
    } else {
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const pocketParts = [];

        financeData.pockets.forEach(p => {
            const m = computePocketMetrics(p);
            totalSaved = round2(totalSaved + m.balance);
            totalYields = round2(totalYields + m.yields);
            if (m.goal > 0) totalGoals = round2(totalGoals + m.goal);

            const refDate = typeof viewDate !== 'undefined' ? viewDate : new Date();
            const currM = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}`;
            let isFuture = false;
            if (p.startDate && p.startDate.slice(0, 7) > currM) {
                isFuture = true;
            }

            if (!isFuture && (m.remaining > 0 || m.customQuota > 0)) {
                totalMonthlySuggested = round2(totalMonthlySuggested + m.activeQuota);
            }

            let dateLabel = 'Sin fecha límite';
            if (p.targetDate && p.startDate) {
                dateLabel = `${p.startDate} → ${p.targetDate} (${m.monthsLeft}m rest.)`;
            } else if (p.targetDate) {
                dateLabel = `Meta: ${p.targetDate} (${m.monthsLeft}m rest.)`;
            } else if (p.startDate) {
                dateLabel = `Inicio: ${p.startDate}`;
            }
            if (p.payrollDeduction) dateLabel += ' · Nómina';
            if (p.excludeFromBalance) dateLabel += ' · Oculto del Balance';

            const cleanName = stripLeadingEmoji(p.name || '');
            const safeName = esc(cleanName);
            const safeEntity = p.entity ? ` (${esc(p.entity)})` : '';
            const tokens = window.LumenTheme?.resolveEntityTokens
                ? window.LumenTheme.resolveEntityTokens(p, p.id || cleanName)
                : { solid: 'var(--sem-income)', softBg: 'var(--sem-income-soft)', fgOnCard: 'var(--sem-income)' };

            const paceBadge = m.paceStatus
                ? `<span class="widget-badge ${escA(m.paceStatus.cls)}" style="font-size:0.5938rem; padding:1px 7px;">${esc(m.paceStatus.label)}</span>`
                : '';
            const customTag = m.customQuota > 0 ? ' (Fija)' : '';

            let barHtml = '';
            if (m.goal > 0) {
                const pct = Math.min(100, (m.balance / m.goal) * 100);
                const fillBg = pct >= 100 ? 'var(--sem-income)' : tokens.solid;
                const quotaText = m.remaining <= 0
                    ? `<span style="display:inline-flex; align-items:center; gap:4px; color:var(--sem-income); font-weight:700;">${renderIcon('check', 13)}<span>Meta alcanzada</span></span>`
                    : (m.activeQuota > 0 ? `Cuota${customTag}: <b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(m.activeQuota)}/m</b>` : 'Define fecha o cuota');
                barHtml = `
                    <div>
                        <div class="tc-mini-bar" style="margin:0 0 6px 0;">
                            <div class="tc-mini-bar-fill" style="width:${pct.toFixed(1)}%; background-color:${escA(fillBg)};"></div>
                        </div>
                        <div class="pocket-mate-progress-meta">
                            <span>Meta: <b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(m.goal)}</b> (${pct.toFixed(0)}%)</span>
                            <span>${quotaText}</span>
                        </div>
                    </div>`;
            } else if (m.activeQuota > 0) {
                barHtml = `<div class="pocket-mate-progress-meta"><span>Ahorro planeado: <b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(m.activeQuota)}/m</b></span></div>`;
            }

            const pocketTxCount = financeData.transactions.filter(
                t => !t.isDeleted && (t.account === p.id || t.toAccount === p.id) && isTxClosed(t)
            ).length;

            const idArg = escA(JSON.stringify([p.id]));
            const depArgs = escA(JSON.stringify([p.id, 'deposit']));
            const yldArgs = escA(JSON.stringify([p.id, 'yield']));
            const wdrArgs = escA(JSON.stringify([p.id, 'withdraw']));

            const yieldsTag = m.yields > 0
                ? ` · Rend: <span class="privacy-sensitive" style="color:var(--sem-income); font-weight:700;">+${formatMoney(m.yields)}</span>`
                : '';

            pocketParts.push(`
                <article class="pocket-mate-card">
                    <div class="pocket-mate-top">
                        <div class="acc-mate-left">
                            <span class="entity-icon-box" style="--entity-soft:${escA(tokens.softBg)}; --entity-fg:${escA(tokens.fgOnCard)};">
                                ${renderIcon(p.icon || 'piggy', 18)}
                            </span>
                            <div class="acc-mate-copy">
                                <div class="acc-mate-title" style="flex-wrap:wrap;">
                                    <span>${safeName}${safeEntity}</span>
                                    ${paceBadge}
                                </div>
                                <div class="acc-mate-sub">${esc(dateLabel)}${yieldsTag}</div>
                            </div>
                        </div>
                        <div class="pocket-mate-right">
                            <strong class="acc-mate-bal privacy-sensitive" style="color:var(--sem-income);">${formatMoneyHtml(m.balance)}</strong>
                            <div class="pocket-mate-tools">
                                <button type="button" class="btn-icon-only" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${escA(JSON.stringify(['pocket', String(p.id), cleanName]))}" data-lumen-stop="1" title="Cambiar color mate" aria-label="Cambiar color de ${escA(cleanName)}">${window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('palette', 13) : renderIcon('sliders', 13)}</button>
                                <button type="button" class="btn-icon-only" data-lumen-cmd="openEditPocket" data-lumen-args="${idArg}" title="Editar bolsillo" aria-label="Editar ${escA(cleanName)}">${renderIcon('edit', 13)}</button>
                                <button type="button" class="btn-icon-only" style="color:var(--sem-danger);" data-lumen-cmd="deletePocket" data-lumen-args="${idArg}" title="Eliminar bolsillo" aria-label="Eliminar ${escA(cleanName)}">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                                </button>
                            </div>
                        </div>
                    </div>
                    ${barHtml}
                    <button type="button" class="pocket-history-trigger" data-lumen-cmd="openPocketHistoryModal" data-lumen-args="${idArg}">
                        <span style="display:inline-flex; align-items:center; gap:6px; color:var(--text-muted);">
                            ${renderIcon('clock', 14)} Historial de ahorro${pocketTxCount > 0 ? ` (${pocketTxCount})` : ''}
                        </span>
                        <span style="font-size:0.9375rem; color:var(--accent); font-weight:800; line-height:1;" aria-hidden="true">›</span>
                    </button>
                    <div class="pocket-actions-row" style="margin-top:0;">
                        <button type="button" class="pocket-mini-btn is-primary" data-lumen-cmd="openPocketAction" data-lumen-args="${depArgs}">+ Abonar</button>
                        <button type="button" class="pocket-mini-btn is-accent" data-lumen-cmd="openPocketAction" data-lumen-args="${yldArgs}" style="display:inline-flex; align-items:center; justify-content:center; gap:4px;">${renderIcon('trending-up', 13)} Rendim.</button>
                        <button type="button" class="pocket-mini-btn is-danger" data-lumen-cmd="openPocketAction" data-lumen-args="${wdrArgs}">− Retirar</button>
                    </div>
                </article>`);
        });
        list.innerHTML = pocketParts.join('');
    }

    const totalEl = document.getElementById('pockets-modal-total');
    if (totalEl) {
        totalEl.innerHTML = formatMoneyHtml(totalSaved);
        totalEl.className = 'hero-amount privacy-sensitive';
        totalEl.style.color = 'var(--hero-ink)';
        if (typeof fitAmountTextSize === 'function') {
            fitAmountTextSize(totalEl, totalSaved, 30, 19);
        }
    }

    const yieldsEl = document.getElementById('pockets-modal-yields');
    if (yieldsEl) yieldsEl.innerHTML = `+${formatMoneyHtml(totalYields)}`;

    const quotaEl = document.getElementById('pockets-modal-quota');
    if (quotaEl) {
        quotaEl.innerHTML = totalMonthlySuggested > 0
            ? `${formatMoneyHtml(totalMonthlySuggested)}<span style="font-size:0.6875rem; font-weight:600; color:var(--hero-muted);">/m</span>`
            : '$ 0/m';
    }

    const globalGoalPct = totalGoals > 0 ? Math.min(100, Math.round((totalSaved / totalGoals) * 100)) : (totalSaved > 0 ? 100 : 0);
    const goalPillEl = document.getElementById('pockets-modal-goal-pill');
    const goalBarEl = document.getElementById('pockets-modal-goal-bar');

    if (goalPillEl) {
        if (totalGoals > 0) {
            goalPillEl.innerText = `${globalGoalPct}% de ${formatCompact(totalGoals)}`;
            goalPillEl.className = `hero-status-pill${globalGoalPct >= 100 ? ' is-good' : ''}`;
        } else if (totalSaved > 0) {
            goalPillEl.innerText = 'Ahorro libre · 100%';
            goalPillEl.className = 'hero-status-pill is-good';
        } else {
            goalPillEl.innerText = 'Sin metas activas';
            goalPillEl.className = 'hero-status-pill';
        }
    }

    if (goalBarEl) {
        const barWidth = totalGoals > 0 ? Math.max(2, globalGoalPct) : (totalSaved > 0 ? 100 : 0);
        goalBarEl.style.width = `${barWidth}%`;
        goalBarEl.style.backgroundColor = 'var(--hero-accent)';
    }

    if (typeof renderPocketsSavingsLadder === 'function') renderPocketsSavingsLadder();
    window.syncPocketsSurfaceByMode?.();
};

let savingsLadderSelectedMonths = null;
let savingsLadderSelectedPace = 'balanced';
let savingsLadderIsOpen = false;

const renderPocketsSavingsLadder = () => {
    const box = document.getElementById('pockets-savings-ladder-box');
    if (!box || typeof computeSavingsLadderAndPaces !== 'function') return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const data = computeSavingsLadderAndPaces({
        monthId: getMonthId(currentDate),
        refDate: currentDate,
        targetMonths: savingsLadderSelectedMonths
    });

    if (!data || data.status === 'locked') {
        box.innerHTML = '';
        return;
    }

    if (data.status === 'needs_data') {
        box.innerHTML = '';
        return;
    }

    const activeStep = data.activeStep;
    const monthsCovStr = Number(data.monthsCovered || 0).toFixed(1).replace('.', ',');
    const allReached = data.steps.every(s => s.reached);

    const stepPillsHtml = data.steps.map(st => {
        const isActive = st.months === activeStep.months;
        const borderCss = isActive ? '1.5px solid var(--accent)' : '1px solid var(--border-color)';
        const bgCss = isActive
            ? 'color-mix(in srgb, var(--accent) 10%, var(--card-bg))'
            : (st.reached ? 'rgba(16, 185, 129, 0.08)' : 'var(--card-bg)');
        const titleColor = st.reached ? 'var(--positive)' : (isActive ? 'var(--accent)' : 'var(--text-main)');
        return `
            <button type="button" data-ladder-step="${st.months}" style="appearance:none; -webkit-appearance:none; text-align:left; padding:7px 8px; border-radius:10px; border:${borderCss}; background:${bgCss}; cursor:pointer; width:100%; font-family:inherit;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
                    <strong style="font-size:0.6875rem; font-weight:800; color:${titleColor};">${esc(st.label)}</strong>
                    <span style="font-size:0.5938rem; font-weight:800; color:${st.reached ? 'var(--positive)' : 'var(--text-muted)'};">${st.reached ? '✓' : `${st.pct}%`}</span>
                </div>
                <small style="display:block; font-size:0.5938rem; color:var(--text-muted); margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${formatCompact(st.targetAmount)}</small>
            </button>
        `;
    }).join('');

    let bodyContentHtml = '';
    const activePace = data.paces.find(p => p.key === savingsLadderSelectedPace) || data.paces[1] || data.paces[0] || null;

    if (activeStep.reached) {
        bodyContentHtml = `
            <div style="margin-top:9px; padding:10px 11px; border-radius:11px; background:rgba(16,185,129,0.09); border:1px solid rgba(16,185,129,0.28); font-size:0.6875rem; line-height:1.4; color:var(--text-main);">
                <strong style="color:var(--positive); display:block; margin-bottom:2px;">Escalón de ${esc(activeStep.label)} completado</strong>
                <span style="color:var(--text-muted);">${esc(data.savedSourceLabel)} (${formatMoney(data.currentSaved)}) ya cubre esta meta de ${formatMoney(activeStep.targetAmount)}.${allReached ? ' Tu fondo de 6 meses está completo.' : ' Selecciona el siguiente escalón arriba para proyectar tu nuevo ritmo.'}</span>
            </div>
        `;
    } else if (!data.hasCapacity) {
        bodyContentHtml = `
            <div style="margin-top:9px; padding:10px 11px; border-radius:11px; background:rgba(245,158,11,0.09); border:1px solid rgba(245,158,11,0.3); font-size:0.6875rem; line-height:1.4; color:var(--text-muted);">
                <strong style="color:#d97706; display:block; margin-bottom:2px;">Flujo mensual al límite hoy</strong>
                Tus gastos fijos y cuotas de deuda cubren prácticamente todo tu ingreso mensual actual. Prioriza liberar caja o cerrar una cuota antes de comprometer una cuota fija de ahorro.
            </div>
        `;
    } else if (data.paces.length > 0 && activePace) {
        const pacesGridHtml = data.paces.map(p => {
            const isSel = p.key === activePace.key;
            const borderCss = isSel ? '1.5px solid var(--positive)' : '1px solid var(--border-color)';
            const bgCss = isSel ? 'rgba(16, 185, 129, 0.09)' : 'var(--card-bg)';
            const dailyLine = p.dailyMarginAfter !== null
                ? `<small style="display:block; font-size:0.5938rem; font-weight:700; color:${p.exceedsDailyMargin ? '#d97706' : 'var(--text-muted)'}; margin-top:2px;">Libre: ${formatCompact(p.dailyMarginAfter)}/d</small>`
                : `<small style="display:block; font-size:0.5938rem; color:var(--text-muted); margin-top:2px;">≈ ${formatCompact(p.dailyCost)}/día</small>`;

            return `
                <button type="button" data-ladder-pace="${esc(p.key)}" style="appearance:none; -webkit-appearance:none; text-align:left; padding:8px 7px; border-radius:11px; border:${borderCss}; background:${bgCss}; cursor:pointer; width:100%; font-family:inherit; display:flex; flex-direction:column; justify-content:space-between;">
                    <div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
                            <strong style="font-size:0.6562rem; font-weight:800; color:${isSel ? 'var(--positive)' : 'var(--text-main)'};">${esc(p.label)}</strong>
                            ${isSel ? `<span style="width:6px; height:6px; border-radius:50%; background:var(--positive); flex-shrink:0;"></span>` : ''}
                        </div>
                        <span style="display:block; font-size:0.7188rem; font-weight:800; color:var(--text-main); margin-top:3px; white-space:nowrap;">${formatCompact(p.monthlyAmount)}/m</span>
                    </div>
                    <div style="margin-top:5px; padding-top:4px; border-top:1px dashed var(--border-color);">
                        <strong style="display:block; font-size:0.625rem; color:var(--accent);">${p.monthsToGoal} mes${p.monthsToGoal === 1 ? '' : 'es'}</strong>
                        <small style="display:block; font-size:0.5938rem; color:var(--text-muted);">${esc(p.targetDateLabel)}</small>
                        ${dailyLine}
                    </div>
                </button>
            `;
        }).join('');

        let marginSummaryLine = '';
        if (data.currentDailyMargin > 0 && activePace.dailyMarginAfter !== null) {
            marginSummaryLine = `Tu margen diario libre hoy es <b>${formatMoney(data.currentDailyMargin)}/día</b>; apartando <b>${formatMoney(activePace.monthlyAmount)}/mes</b> (~${formatCompact(activePace.dailyCost)}/día) te quedan <b>${formatMoney(activePace.dailyMarginAfter)}/día</b>.`;
        } else if (!data.hasIncomeData) {
            marginSummaryLine = `Apartando <b>${formatMoney(activePace.monthlyAmount)}/mes</b> completas <b>${formatMoney(activeStep.remaining)}</b> faltantes en <b>${esc(activePace.targetDateLabel)}</b>. Configura tu nómina para cruzar con tu ingreso real.`;
        } else {
            marginSummaryLine = `Apartando <b>${formatMoney(activePace.monthlyAmount)}/mes</b> (~${formatCompact(activePace.dailyCost)}/día) completas <b>${formatMoney(activeStep.remaining)}</b> faltantes en <b>${esc(activePace.targetDateLabel)}</b>.`;
        }

        const debtNote = data.committedDebtMonthly > 0
            ? `<small style="display:block; font-size:0.625rem; color:var(--text-muted); margin-top:4px;">Al terminar tus cuotas de deuda (${formatCompact(data.committedDebtMonthly)}/mes), podrás redirigir parte de ese flujo a este fondo.</small>`
            : '';

        const ctaLabel = data.hasDedicatedPocket
            ? `Aplicar a ${esc(data.dedicatedPocketName)} →`
            : `Usar en «Fondo de Emergencia» →`;

        bodyContentHtml = `
            <div style="margin-top:9px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px 8px; margin-bottom:6px; font-size:0.6562rem;">
                    <span style="color:var(--text-muted); min-width:0;">Faltan <b class="privacy-sensitive" style="color:var(--text-main); white-space:nowrap; font-variant-numeric:tabular-nums;">${formatMoney(activeStep.remaining)}</b> para ${esc(activeStep.label)}</span>
                    <span style="font-size:0.625rem; color:var(--text-muted); flex-shrink:0;">Elige ritmo</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:clamp(4px, 1.6vw, 7px);">
                    ${pacesGridHtml}
                </div>
                <div style="margin-top:8px; padding:8px 10px; border-radius:10px; background:var(--card-bg); border:1px solid var(--border-color); font-size:0.6562rem; line-height:1.4; color:var(--text-muted);">
                    <div>${marginSummaryLine}</div>
                    ${debtNote}
                </div>
                <button type="button" id="btn-apply-savings-ladder" class="btn btn-secondary" style="width:100%; margin-top:8px; padding:9px 12px; font-size:0.7188rem; font-weight:800; color:var(--positive); border-color:rgba(16,185,129,0.35);">
                    ${ctaLabel}
                </button>
            </div>
        `;
    }

    const summaryStatusBadge = allReached
        ? `<span class="widget-badge good" style="font-size:0.5938rem; padding:2px 7px; flex-shrink:0;">${monthsCovStr} meses ✓</span>`
        : `<span class="widget-badge" style="font-size:0.5938rem; padding:2px 7px; flex-shrink:0;">${monthsCovStr} / ${activeStep.months}m</span>`;

    box.innerHTML = `
        <details id="pockets-ladder-details" class="changelog-accordion" ${savingsLadderIsOpen ? 'open' : ''} style="margin:0; padding:10px 12px; border-radius:16px; background:var(--card-inner-bg); border:1px solid var(--border-color); box-shadow:none;">
            <summary style="display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer;">
                <div style="min-width:0;">
                    <strong style="font-size:0.7812rem; font-weight:800; color:var(--text-main); display:block;">Fondo de Emergencia</strong>
                    <small class="privacy-sensitive" style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:1px;">Base: ${formatCompact(data.essentialMonthly)}/mes (${esc(data.essentialSourceLabel)})</small>
                </div>
                <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                    ${summaryStatusBadge}
                    <span style="font-size:0.6875rem; color:var(--text-muted);">▾</span>
                </div>
            </summary>
            <div style="margin-top:9px; padding-top:9px; border-top:1px dashed var(--border-color);">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:4px 8px; margin-bottom:6px; font-size:0.6562rem; color:var(--text-muted);">
                    <span style="min-width:0;">${esc(data.savedSourceLabel)}: <b class="privacy-sensitive" style="color:var(--positive); white-space:nowrap; font-variant-numeric:tabular-nums;">${formatMoney(data.currentSaved)}</b></span>
                    <span style="white-space:nowrap; flex-shrink:0;"><b>${monthsCovStr}</b> meses cubiertos</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:clamp(4px, 1.6vw, 6px);">
                    ${stepPillsHtml}
                </div>
                ${bodyContentHtml}
            </div>
        </details>
    `;

    box.querySelector('#pockets-ladder-details')?.addEventListener('toggle', (e) => {
        savingsLadderIsOpen = !!e.target.open;
    });

    box.querySelectorAll('[data-ladder-step]').forEach(btn => {
        btn.addEventListener('click', () => {
            const mVal = parseInt(btn.getAttribute('data-ladder-step'), 10);
            if ([1, 3, 6].includes(mVal)) {
                savingsLadderSelectedMonths = mVal;
                savingsLadderIsOpen = true;
                renderPocketsSavingsLadder();
            }
        });
    });

    box.querySelectorAll('[data-ladder-pace]').forEach(btn => {
        btn.addEventListener('click', () => {
            const pKey = btn.getAttribute('data-ladder-pace');
            if (pKey) {
                savingsLadderSelectedPace = pKey;
                savingsLadderIsOpen = true;
                renderPocketsSavingsLadder();
            }
        });
    });

    box.querySelector('#btn-apply-savings-ladder')?.addEventListener('click', () => {
        if (!activePace || !activeStep) return;
        if (data.hasDedicatedPocket && data.dedicatedPocketId && typeof window.openEditPocket === 'function') {
            window.openEditPocket(data.dedicatedPocketId);
            const gEl = document.getElementById('edit-pocket-goal');
            const dEl = document.getElementById('edit-pocket-date');
            const qEl = document.getElementById('edit-pocket-quota');
            if (gEl) gEl.value = formatNumberInput(activeStep.targetAmount);
            if (dEl) dEl.value = activePace.targetDateIso;
            if (qEl) qEl.value = formatNumberInput(activePace.monthlyAmount);
            return;
        }
        const addDetails = document.getElementById('add-pocket-accordion');
        if (addDetails) addDetails.setAttribute('open', 'open');
        const nameEl = document.getElementById('new-pocket-name');
        const goalEl = document.getElementById('new-pocket-goal');
        const startEl = document.getElementById('new-pocket-start-date');
        const dateEl = document.getElementById('new-pocket-date');
        const quotaEl = document.getElementById('new-pocket-quota');
        if (nameEl) nameEl.value = 'Fondo de Emergencia';
        if (goalEl) goalEl.value = formatNumberInput(activeStep.targetAmount);
        if (startEl) startEl.value = data.todayIso;
        if (dateEl) dateEl.value = activePace.targetDateIso;
        if (quotaEl) {
            quotaEl.value = formatNumberInput(activePace.monthlyAmount);
            if (typeof userEditedNewPocketQuota !== 'undefined') userEditedNewPocketQuota = true;
        }
        addDetails?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
};

window._lumenMountEntityMonthBentoFilter = ({
    barId,
    anchorEl,
    stateKey,
    entityTitle = '',
    transactions = [],
    onRenderRows
}) => {
    if (!anchorEl || typeof onRenderRows !== 'function') return;

    if (!window._lumenEntityMonthFilter) window._lumenEntityMonthFilter = new Map();
    if (!window._lumenEntityMonthVaultBound) {
        window._lumenEntityMonthVaultBound = true;
        window.addEventListener('lumen:vault-locked', () => {
            window._lumenEntityMonthFilter?.clear();
            ['detail-account-month-filter', 'pocket-history-month-filter'].forEach((id) => {
                const el = document.getElementById(id);
                if (el) {
                    el.innerHTML = '';
                    el.classList.add('hidden');
                }
            });
            const sheetModal = document.getElementById('entity-month-bento-modal');
            if (sheetModal) {
                const sc = sheetModal.querySelector('#entity-month-bento-scroll');
                if (sc) sc.innerHTML = '';
                sheetModal.classList.add('hidden');
            }
        });
    }

    let filterBar = document.getElementById(barId);
    if (!filterBar) {
        filterBar = document.createElement('div');
        filterBar.id = barId;
        anchorEl.insertAdjacentElement('beforebegin', filterBar);
    }
    filterBar.className = 'history-bento-filters-grid is-single-col entity-bento-filter-wrap hidden';
    filterBar.removeAttribute('role');

    if (!Array.isArray(transactions) || transactions.length === 0) {
        filterBar.innerHTML = '';
        filterBar.classList.add('hidden');
        filterBar._openSheet = null;
        onRenderRows([], 'all');
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const MONTHS_FULL_ES = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];

    const resolveTxMonthKey = (txObj) => {
        if (typeof getTxMonthId === 'function') return String(getTxMonthId(txObj) || '');
        if (txObj?.monthId && /^\d{4}-\d{2}$/.test(String(txObj.monthId))) return String(txObj.monthId);
        const dt = typeof getTxEffectiveDateObj === 'function'
            ? getTxEffectiveDateObj(txObj, currentDate)
            : new Date(Number(txObj?.id) || Date.now());
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
    };

    const formatMonthFullLabel = (mKey) => {
        if (mKey === 'all') return 'Todo el historial';
        const [yS, mS] = String(mKey || '').split('-');
        const yN = parseInt(yS, 10);
        const mN = parseInt(mS, 10);
        if (!yN || !mN || mN < 1 || mN > 12) return String(mKey || '');
        return `${MONTHS_FULL_ES[mN - 1]} ${yN}`;
    };

    const txMonthById = new Map();
    const monthCounts = new Map();
    transactions.forEach((t) => {
        const mKey = resolveTxMonthKey(t);
        txMonthById.set(String(t.id), mKey);
        if (mKey) monthCounts.set(mKey, (monthCounts.get(mKey) || 0) + 1);
    });

    const monthsList = Array.from(monthCounts.keys()).sort((a, b) => b.localeCompare(a));
    const viewMId = (typeof getMonthId === 'function' && typeof viewDate !== 'undefined' && viewDate) ? getMonthId(viewDate) : '';
    const currMId = typeof getMonthId === 'function' ? getMonthId(currentDate) : '';
    const defaultMonth = monthCounts.has(viewMId)
        ? viewMId
        : (monthCounts.has(currMId) ? currMId : (monthsList[0] || 'all'));

    const savedMonth = window._lumenEntityMonthFilter.get(stateKey);
    let activeMonth = (savedMonth === 'all' || (savedMonth && monthCounts.has(savedMonth)))
        ? savedMonth
        : defaultMonth;
    if (monthsList.length <= 1 && monthsList[0]) activeMonth = monthsList[0];

    const calSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
    const allGridSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
    const chevSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
    const checkSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

    if (!filterBar.dataset.bentoFilterBound) {
        filterBar.dataset.bentoFilterBound = '1';
        filterBar.addEventListener('click', (ev) => {
            const trig = ev.target.closest('.history-bento-trigger');
            if (!trig || typeof filterBar._openSheet !== 'function') return;
            ev.preventDefault();
            filterBar._openSheet();
        });
    }

    const applySelection = (nextKey) => {
        activeMonth = nextKey;
        const visibleTxs = nextKey === 'all'
            ? transactions
            : transactions.filter((t) => txMonthById.get(String(t.id)) === nextKey);
        const activeLabel = formatMonthFullLabel(nextKey);
        const activeCount = nextKey === 'all' ? transactions.length : (monthCounts.get(nextKey) || 0);
        const isChangedFromDefault = monthsList.length > 1 && nextKey !== defaultMonth;

        filterBar.classList.remove('hidden');
        filterBar.innerHTML = `
            <button type="button" class="history-bento-trigger${isChangedFromDefault ? ' is-active' : ''}" aria-haspopup="dialog">
                <span class="history-bento-trigger-left">
                    <span class="history-bento-trigger-icon">${calSvg}</span>
                    <span class="history-bento-trigger-copy">
                        <small>PERIODO</small>
                        <strong>${esc(activeLabel)}</strong>
                    </span>
                </span>
                <span class="history-bento-trigger-right">
                    <span class="history-bento-count-pill">${activeCount}</span>
                    <span class="history-bento-chev">${chevSvg}</span>
                </span>
            </button>
        `;

        onRenderRows(visibleTxs, nextKey);
    };

    filterBar._openSheet = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;

        let modalEl = document.getElementById('entity-month-bento-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'entity-month-bento-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.innerHTML = `
                <div class="bento-picker-sheet">
                    <div class="bento-picker-handle" aria-hidden="true"></div>
                    <div class="bento-picker-header">
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Filtrar por periodo</strong>
                            <small id="entity-month-bento-sub" style="display:block; font-size:0.7188rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Elige el mes que deseas consultar</small>
                        </div>
                        <button type="button" id="close-entity-month-bento-btn" class="btn-close-modal">Listo</button>
                    </div>
                    <div class="bento-picker-scroll" id="entity-month-bento-scroll"></div>
                </div>
            `;
            modalEl.addEventListener('click', (ev) => {
                if (ev.target === modalEl || ev.target.closest('#close-entity-month-bento-btn')) {
                    ev.stopPropagation();
                    modalEl.classList.add('hidden');
                }
            });
        }
        document.body.appendChild(modalEl);

        const subEl = modalEl.querySelector('#entity-month-bento-sub');
        if (subEl) {
            const cleanTitle = String(entityTitle || '').trim();
            subEl.textContent = cleanTitle
                ? `${cleanTitle} · ${transactions.length} movimiento${transactions.length === 1 ? '' : 's'} en total`
                : 'Elige el mes que deseas consultar';
        }

        const options = [];
        if (monthsList.length > 1) {
            options.push({ key: 'all', label: 'Todo el historial', count: transactions.length, isAll: true });
        }
        monthsList.forEach((mKey) => {
            options.push({
                key: mKey,
                label: formatMonthFullLabel(mKey),
                count: monthCounts.get(mKey) || 0,
                isAll: false
            });
        });

        const rowsHtml = options.map((opt) => {
            const isAct = opt.key === activeMonth;
            return `
                <button type="button" class="hbf-option-row${isAct ? ' is-active' : ''}" data-em-key="${escA(opt.key)}">
                    <span class="hbf-opt-left">
                        <span class="hbf-opt-icon is-accent">${opt.isAll ? allGridSvg : calSvg}</span>
                        <span class="hbf-opt-label">${esc(opt.label)}</span>
                    </span>
                    <span class="hbf-opt-right">
                        <span class="history-bento-count-pill">${opt.count}</span>
                        ${isAct ? `<span class="hbf-opt-check" aria-hidden="true">${checkSvg}</span>` : ''}
                    </span>
                </button>`;
        }).join('');

        const scrollEl = modalEl.querySelector('#entity-month-bento-scroll');
        if (scrollEl) {
            scrollEl.innerHTML = `
                <div class="hbf-section-block">
                    <div class="hbf-section-head">${calSvg}<span>MESES CON MOVIMIENTOS</span></div>
                    <div class="hbf-group-card">${rowsHtml}</div>
                </div>
            `;
            scrollEl.querySelectorAll('[data-em-key]').forEach((btn) => {
                btn.addEventListener('click', (ev) => {
                    ev.stopPropagation();
                    const chosenKey = btn.getAttribute('data-em-key') || 'all';
                    window._lumenEntityMonthFilter.set(stateKey, chosenKey);
                    applySelection(chosenKey);
                    modalEl.classList.add('hidden');
                });
            });
        }

        modalEl.classList.remove('hidden');
    };

    applySelection(activeMonth);
};

window.openPocketHistoryModal = (pocketId) => {
    const p = (financeData.pockets || []).find(x => String(x.id) === String(pocketId));
    const modal = document.getElementById('pocket-history-modal');
    const listEl = document.getElementById('pocket-history-list');
    if (!p || !modal || !listEl) return;

    const pIdStr = String(p.id);
    const cleanPocketName = stripLeadingEmoji(p.name);
    const m = computePocketMetrics(p);
    const titleEl = document.getElementById('pocket-history-title');
    const subEl = document.getElementById('pocket-history-subtitle');
    if (titleEl) titleEl.innerText = cleanPocketName;
    if (subEl) subEl.innerText = p.entity ? `${p.entity} • Historial de Ahorro` : 'Historial completo de movimientos';

    const balEl = document.getElementById('pocket-history-balance');
    if (balEl) {
        balEl.classList.add('privacy-sensitive');
        balEl.innerText = formatMoney(m.balance);
    }
    const prinEl = document.getElementById('pocket-history-principal');
    if (prinEl) {
        prinEl.classList.add('privacy-sensitive');
        prinEl.innerText = formatMoney(m.principal);
    }
    const yldEl = document.getElementById('pocket-history-yields');
    if (yldEl) {
        yldEl.classList.add('privacy-sensitive');
        yldEl.innerText = `+${formatMoney(m.yields)}`;
    }

    const isClosedFn = typeof isTxClosed === 'function' ? isTxClosed : ((txObj) => txObj.status !== 'pending');
    const getSortKey = (txObj, fallbackIdx) => {
        const n = Number(txObj.id);
        if (Number.isFinite(n) && n > 946684800000) return n;
        if (typeof getTxEffectiveDateObj === 'function') {
            return getTxEffectiveDateObj(txObj, currentDate).getTime();
        }
        return fallbackIdx;
    };

    const chronoPocketTxs = (financeData.transactions || [])
        .map((txObj, idx) => ({ txObj, idx }))
        .filter(({ txObj }) =>
            txObj &&
            !txObj.isDeleted &&
            isClosedFn(txObj) &&
            (String(txObj.account) === pIdStr || String(txObj.toAccount || '') === pIdStr)
        )
        .sort((a, b) => {
            const diff = getSortKey(a.txObj, a.idx) - getSortKey(b.txObj, b.idx);
            if (diff !== 0) return diff;
            const idDiff = (Number(a.txObj.id) || 0) - (Number(b.txObj.id) || 0);
            return idDiff !== 0 ? idDiff : (a.idx - b.idx);
        });

    const pocketPostBalMap = new Map();
    let runPocketBal = round2((p.principal || 0) + (p.yields || 0));
    for (let i = chronoPocketTxs.length - 1; i >= 0; i--) {
        const { txObj } = chronoPocketTxs[i];
        if (txObj.isSharedTrip && txObj.paidBy === 'companion') continue;

        pocketPostBalMap.set(String(txObj.id), Math.max(0, round2(runPocketBal)));

        const amt = round2(txObj.amount || 0);
        const fromIsPck = String(txObj.account) === pIdStr;
        const toIsPck = Boolean(txObj.toAccount && String(txObj.toAccount) === pIdStr);

        if (txObj.type === 'transfer') {
            if (fromIsPck) runPocketBal = round2(runPocketBal + amt);
            if (toIsPck) runPocketBal = round2(runPocketBal - amt);
        } else if (fromIsPck) {
            if (txObj.type === 'income') runPocketBal = round2(runPocketBal - amt);
            else if (txObj.type === 'expense') runPocketBal = round2(runPocketBal + amt);
        }
    }

    const pocketTxs = [...chronoPocketTxs].reverse().map(({ txObj }) => txObj);

    listEl._currentPocketId = p.id;
    if (!listEl.dataset.pocketTxBound) {
        listEl.dataset.pocketTxBound = '1';
        listEl.addEventListener('click', (ev) => {
            const row = ev.target.closest('[data-pocket-tx-id]');
            if (!row) return;
            const txId = row.getAttribute('data-pocket-tx-id');
            if (txId && typeof openEditModal === 'function') {
                const clickedTx = (financeData.transactions || []).find(x => x && !x.isDeleted && String(x.id) === String(txId));
                let targetOpenId = txId;
                if (clickedTx && (clickedTx.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(clickedTx.description || '')))) {
                    const parentPayroll = (financeData.transactions || []).find(pTx => pTx && !pTx.isDeleted && (
                        (clickedTx.parentId && String(pTx.id) === String(clickedTx.parentId)) ||
                        (Array.isArray(pTx.linkedLibranzas) && pTx.linkedLibranzas.some(l => String(l?.txId || '') === String(txId)))
                    ));
                    if (parentPayroll) {
                        targetOpenId = parentPayroll.id;
                        window.showLumenToast?.('Abriendo el pago de n\u00f3mina donde se descont\u00f3 este ahorro', 'info');
                    }
                }
                window.returnToPocketHistoryId = listEl._currentPocketId;
                openEditModal(targetOpenId);
            }
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    window._lumenMountEntityMonthBentoFilter({
        barId: 'pocket-history-month-filter',
        anchorEl: listEl,
        stateKey: `pck:${pIdStr}`,
        entityTitle: cleanPocketName,
        transactions: pocketTxs,
        onRenderRows: (visibleTxs) => {
            if (pocketTxs.length === 0) {
                listEl.innerHTML = '<div class="glass-sub-box" style="text-align:center; padding:24px 14px; color:var(--text-muted); font-size:0.75rem;">Sin movimientos registrados en este bolsillo.</div>';
                return;
            }
            if (visibleTxs.length === 0) {
                listEl.innerHTML = '<div class="glass-sub-box" style="text-align:center; padding:20px 14px; color:var(--text-muted); font-size:0.75rem;">Sin movimientos en este periodo.</div>';
                return;
            }
            listEl.innerHTML = visibleTxs.map((t) => {
                let sign = '-', colorClass = 'negative', kindLabel = 'Retiro', badgeBg = 'var(--sem-danger-soft)';
                if (t.type === 'income' && String(t.account) === pIdStr) {
                    const isPaySav = Boolean(t.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(t.description || '')));
                    sign = '+'; colorClass = 'positive';
                    kindLabel = isPaySav ? 'Ahorro N\u00f3mina' : 'Rendimiento';
                    badgeBg = isPaySav ? 'var(--accent-soft)' : 'var(--sem-income-soft)';
                } else if (t.type === 'transfer' && String(t.toAccount || '') === pIdStr) {
                    sign = '+'; colorClass = 'positive';
                    kindLabel = String(t.account || '') === '__PAYROLL_DEDUCTION__' ? 'Ahorro N\u00f3mina' : 'Abono';
                    badgeBg = 'var(--accent-soft)';
                } else if (t.type === 'expense' && String(t.account) === pIdStr) {
                    kindLabel = 'Gasto';
                }

                const postBalHtml = pocketPostBalMap.has(String(t.id))
                    ? `<div class="history-post-bal"><span class="history-post-bal-part"><span>Saldo</span><span class="privacy-sensitive">${esc(formatMoney(pocketPostBalMap.get(String(t.id))))}</span></span></div>`
                    : '';

                return `
                    <div data-pocket-tx-id="${escA(t.id)}" style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; padding:11px 12px; background:var(--card-inner-bg); border:1px solid var(--border-color); border-radius:12px; cursor:pointer;">
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; color:var(--text-main); font-size:0.7812rem; line-height:1.35; word-break:break-word;">${esc(stripLeadingEmoji(t.description))}</strong>
                            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-top:4px;">
                                <span style="font-size:0.625rem; font-weight:700; padding:0.125rem 0.5rem 0.125rem 0.4375rem; border-radius:0.25rem 0.375rem 0.375rem 0.25rem; border:none; border-left:2.5px solid var(--accent); background:${badgeBg}; color:var(--text-main);">${kindLabel}</span>
                                <small style="color:var(--text-muted); font-size:0.6562rem;">${esc(t.date || '')}</small>
                            </div>
                            ${postBalHtml}
                        </div>
                        <div class="${colorClass} privacy-sensitive" style="font-weight:800; font-size:0.8125rem; white-space:nowrap; flex-shrink:0; padding-top:1px;">
                            ${sign} ${formatMoney(t.amount)}
                        </div>
                    </div>
                `;
            }).join('');
        }
    });

    modal.classList.remove('hidden');
};

let earningsChartOffset = 0;
let selectedEarningsMonthKey = null;

const getAllPocketYieldEntries = (pocketFilter = 'all') => {
    const entries = [];
    const activeTxMap = new Map();
    (financeData.transactions || []).forEach(t => {
        if (!t.isDeleted) activeTxMap.set(String(t.id), t);
    });
    (financeData.pockets || []).forEach(p => {
        if (pocketFilter !== 'all' && String(p.id) !== String(pocketFilter)) return;
        const hist = Array.isArray(p.yieldHistory) ? p.yieldHistory : [];
        let histSum = 0;
        hist.forEach(h => {
            if (h.txId && !activeTxMap.has(String(h.txId))) return;
            const linkedTx = h.txId ? activeTxMap.get(String(h.txId)) : null;
            const amt = round2(linkedTx ? linkedTx.amount : (h.amount || 0));
            if (amt > 0) {
                histSum = round2(histSum + amt);
                entries.push({ pocketId: p.id, pocketName: stripLeadingEmoji(p.name), dateStr: h.dateStr, monthId: (h.dateStr || '').slice(0, 7), amount: amt });
            }
        });
        const unallocatedYields = round2((p.yields || 0) - histSum);
        if (unallocatedYields > 0.01) {
            const fallbackDate = currentDate.toLocaleDateString('en-CA');
            entries.push({ pocketId: p.id, pocketName: stripLeadingEmoji(p.name), dateStr: fallbackDate, monthId: fallbackDate.slice(0, 7), amount: unallocatedYields });
        }
    });
    return entries;
};

window.renderPocketsEarningsDashboard = () => {
    const filterSel = document.getElementById('earnings-pocket-filter');
    const selectedPocket = filterSel ? filterSel.value : 'all';

    if (filterSel && filterSel.options.length <= 1) {
        (financeData.pockets || []).forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.id;
            opt.textContent = stripLeadingEmoji(p.name);
            filterSel.appendChild(opt);
        });
        filterSel.value = selectedPocket;
    }

    const entries = getAllPocketYieldEntries(selectedPocket);
    const totalReceived = round2(entries.reduce((s, e) => s + e.amount, 0));
    const heroEl = document.getElementById('earnings-hero-total');
    if (heroEl) {
        heroEl.innerHTML = formatMoneyHtml(totalReceived);
        heroEl.className = 'hero-amount privacy-sensitive';
        heroEl.style.color = 'var(--hero-ink)';
        if (typeof fitAmountTextSize === 'function') {
            fitAmountTextSize(heroEl, totalReceived, 30, 19);
        }
    }

    const months = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(currentDate.getFullYear(), currentDate.getMonth() - i - (earningsChartOffset * 6), 1);
        const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const monthSum = round2(entries.filter(e => e.monthId === mKey).reduce((s, e) => s + e.amount, 0));
        months.push({
            mKey,
            shortLabel: getShortMonthLabel(d),
            fullLabel: `${getShortMonthLabel(d).toUpperCase()} ${d.getFullYear()}`,
            amount: monthSum
        });
    }

    if (!selectedEarningsMonthKey || !months.some(m => m.mKey === selectedEarningsMonthKey)) {
        const lastWithData = [...months].reverse().find(m => m.amount > 0);
        selectedEarningsMonthKey = lastWithData ? lastWithData.mKey : months[months.length - 1].mKey;
    }

    const activeMonth = months.find(m => m.mKey === selectedEarningsMonthKey) || months[months.length - 1];
    const calloutEl = document.getElementById('earnings-selected-callout');
    if (calloutEl) {
        calloutEl.innerHTML = `
            <div style="display:inline-block; padding:5px 12px; border-radius:12px; background:var(--surface-card); border:1px solid var(--border-color);">
                <strong class="positive privacy-sensitive" style="display:block; font-size:0.8438rem;">${formatMoneyHtml(activeMonth.amount)}</strong>
                <small style="font-size:0.5938rem; font-weight:800; color:var(--text-muted);">${activeMonth.fullLabel}</small>
            </div>
        `;
    }

    const maxVal = Math.max(...months.map(m => m.amount), 1);
    const barsEl = document.getElementById('earnings-bars-chart');
    if (barsEl) {
        barsEl.innerHTML = months.map(m => {
            const hPct = m.amount > 0 ? Math.max(14, Math.round((m.amount / maxVal) * 100)) : 6;
            const isSel = m.mKey === selectedEarningsMonthKey;
            return `
                <button type="button" class="earnings-bar-btn ${isSel ? 'is-active' : ''}" data-earn-month="${m.mKey}">
                    <div class="earnings-bar-fill" style="height:${hPct}%;"></div>
                    <span class="earnings-bar-lbl">${m.shortLabel}</span>
                </button>
            `;
        }).join('');
    }

    const winLabel = document.getElementById('earnings-window-label');
    if (winLabel && months.length > 0) winLabel.textContent = `${months[0].fullLabel} – ${months[months.length - 1].fullLabel}`;

    const targetPockets = (financeData.pockets || []).filter(p => selectedPocket === 'all' || String(p.id) === String(selectedPocket));
    let weightedBalance = 0, weightedRateSum = 0, estNextMonth = 0;
    targetPockets.forEach(p => {
        const bal = round2((p.principal || 0) + (p.yields || 0));
        const rate = parseFloat(p.annualRate) || 0;
        if (rate > 0 && bal > 0) {
            weightedBalance = round2(weightedBalance + bal);
            weightedRateSum = round2(weightedRateSum + (bal * rate));
            const mRate = Math.pow(1 + rate / 100, 1 / 12) - 1;
            estNextMonth = round2(estNextMonth + (bal * mRate));
        }
    });
    const avgRate = weightedBalance > 0 ? round2(weightedRateSum / weightedBalance) : (targetPockets[0]?.annualRate || 0);
    if (document.getElementById('earnings-avg-rate')) document.getElementById('earnings-avg-rate').textContent = `${String(avgRate).replace('.', ',')}% E.A.`;
    const estEl = document.getElementById('earnings-est-next-month');
    if (estEl) {
        estEl.classList.add('privacy-sensitive');
        estEl.innerHTML = `+${formatMoneyHtml(estNextMonth)}`;
    }
};

document.getElementById('btn-open-earnings-dashboard')?.addEventListener('click', () => {
    earningsChartOffset = 0;
    const filterSel = document.getElementById('earnings-pocket-filter');
    if (filterSel) filterSel.innerHTML = '<option value="all">Todos los bolsillos</option>';
    renderPocketsEarningsDashboard();
    document.getElementById('pockets-earnings-modal')?.classList.remove('hidden');
});

document.getElementById('earnings-pocket-filter')?.addEventListener('change', () => {
    selectedEarningsMonthKey = null;
    renderPocketsEarningsDashboard();
});

document.getElementById('earnings-bars-chart')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-earn-month]');
    if (btn) {
        selectedEarningsMonthKey = btn.getAttribute('data-earn-month');
        renderPocketsEarningsDashboard();
    }
});

document.getElementById('close-pocket-yield-btn')?.addEventListener('click', () => document.getElementById('pocket-yield-modal')?.classList.add('hidden'));

document.getElementById('btn-earnings-prev-window')?.addEventListener('click', () => {
    earningsChartOffset += 1;
    selectedEarningsMonthKey = null;
    renderPocketsEarningsDashboard();
});

document.getElementById('btn-earnings-next-window')?.addEventListener('click', () => {
    if (earningsChartOffset > 0) {
        earningsChartOffset -= 1;
        selectedEarningsMonthKey = null;
        renderPocketsEarningsDashboard();
    }
});

document.getElementById('close-pockets-earnings-btn')?.addEventListener('click', () => {
    document.getElementById('pockets-earnings-modal')?.classList.add('hidden');
});

document.getElementById('pocket-yield-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const pId = document.getElementById('pocket-yield-id')?.value;
    const p = (financeData.pockets || []).find(x => String(x.id) === String(pId));
    if (!p) return;

    const amt = parseMoneyInput(document.getElementById('pocket-yield-amount')?.value);
    const dateStr = document.getElementById('pocket-yield-date')?.value || currentDate.toLocaleDateString('en-CA');
    const syncIncome = !!document.getElementById('pocket-yield-sync-income')?.checked;
    if (amt <= 0) { alert('Ingresa un monto mayor a $ 0.'); return; }

    p.yields = round2((p.yields || 0) + amt);
    if (!Array.isArray(p.yieldHistory)) p.yieldHistory = [];

    let createdYieldTxId = null;
    if (syncIncome) {
        const dObj = new Date(`${dateStr}T12:00:00`);
        const yieldCat = (financeData.categories.income || []).find(c => stripLeadingEmoji(c.name) === 'Rendimientos');
        createdYieldTxId = dObj.getTime() + Math.floor(Math.random() * 500);
        financeData.transactions.push({
            id: createdYieldTxId,
            monthId: getMonthId(dObj),
            type: 'income',
            status: 'closed',
            account: p.id,
            category: yieldCat ? yieldCat.name : 'Rendimientos',
            subcategory: 'General',
            description: `Rendimientos: ${stripLeadingEmoji(p.name)}`,
            amount: amt,
            date: `${dObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, 12:00`,
            isAdjustment: false
        });
    }

    p.yieldHistory.push({ id: Date.now(), ...(createdYieldTxId ? { txId: createdYieldTxId } : {}), dateStr, amount: amt });

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;
    document.getElementById('pocket-yield-modal')?.classList.add('hidden');
    renderPocketsView();
    renderAccountSelects();
    updateDashboard();
});

window.openEditPocket = (id) => {
    const p = financeData.pockets.find(x => String(x.id) === String(id));
    if (!p) return;
    const m = computePocketMetrics(p);
    document.getElementById('edit-pocket-id').value = p.id;
    document.getElementById('edit-pocket-name').value = p.name || '';
    document.getElementById('edit-pocket-entity').value = p.entity || '';
    window.mountLumenIconPicker?.('edit-pocket-icon-picker', 'edit-pocket-icon', p.icon || 'piggy');
    document.getElementById('edit-pocket-goal').value = p.goal > 0 ? formatNumberInput(p.goal) : '';
    document.getElementById('edit-pocket-start-date').value = p.startDate || '';
    document.getElementById('edit-pocket-date').value = p.targetDate || '';
    document.getElementById('edit-pocket-quota').value = m.activeQuota > 0 ? formatNumberInput(m.activeQuota) : '';
    if (document.getElementById('edit-pocket-rate')) {
        document.getElementById('edit-pocket-rate').value = p.annualRate > 0 ? formatNumberInput(p.annualRate) : '';
    }
    if (document.getElementById('edit-pocket-payroll')) {
        document.getElementById('edit-pocket-payroll').checked = !!p.payrollDeduction;
    }
    if (document.getElementById('edit-pocket-include-balance')) {
        document.getElementById('edit-pocket-include-balance').checked = !p.excludeFromBalance;
    }

    const hintEl = document.getElementById('edit-pocket-quota-hint');
    if (hintEl) {
        hintEl.innerText = m.suggestedQuota > 0
            ? `Cuota sugerida según saldo pendiente (${formatMoney(m.remaining)} en ${m.monthsLeft}m): ${formatMoney(m.suggestedQuota)}/m`
            : 'Define meta y fecha objetivo para calcular cuota automática.';
    }
    hasUnsavedChanges = false;
    document.getElementById('pocket-edit-modal')?.classList.remove('hidden');
};

document.getElementById('btn-recalc-edit-pocket-quota')?.addEventListener('click', () => {
    const id = document.getElementById('edit-pocket-id').value;
    const p = financeData.pockets.find(x => String(x.id) === String(id));
    if (!p) return;
    const goal = parseMoneyInput(document.getElementById('edit-pocket-goal').value);
    const startStr = document.getElementById('edit-pocket-start-date').value;
    const endStr = document.getElementById('edit-pocket-date').value;
    const balance = round2((p.principal || 0) + (p.yields || 0));
    const rem = Math.max(0, round2(goal - balance));
    if (rem > 0 && endStr) {
        const months = calcMonthsBetweenDates(getEffectiveStartStr(startStr), endStr);
        document.getElementById('edit-pocket-quota').value = formatNumberInput(round2(rem / months));
    } else {
        document.getElementById('edit-pocket-quota').value = '';
    }
});

document.getElementById('edit-pocket-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-pocket-id').value;
    const p = financeData.pockets.find(x => String(x.id) === String(id));
    if (!p) return;

    p.name = document.getElementById('edit-pocket-name').value.trim();
    p.entity = document.getElementById('edit-pocket-entity').value.trim();
    const pickedEditIcon = String(document.getElementById('edit-pocket-icon')?.value || '').trim();
    if (pickedEditIcon) p.icon = pickedEditIcon;
    else delete p.icon;
    p.goal = parseMoneyInput(document.getElementById('edit-pocket-goal').value);
    p.startDate = document.getElementById('edit-pocket-start-date').value;
    p.targetDate = document.getElementById('edit-pocket-date').value;
    p.annualRate = parseMoneyInput(document.getElementById('edit-pocket-rate')?.value);

    const enteredQuota = parseMoneyInput(document.getElementById('edit-pocket-quota').value);
    const balance = round2((p.principal || 0) + (p.yields || 0));
    const rem = Math.max(0, round2(p.goal - balance));
    let autoQuota = 0;
    if (rem > 0 && p.targetDate) {
        autoQuota = round2(rem / calcMonthsBetweenDates(getEffectiveStartStr(p.startDate), p.targetDate));
    }
    /* === FIX R91: POCKET PAYROLL QUOTA LOCK & HISTORY LABEL === */
    const editPayrollOn = document.getElementById('edit-pocket-payroll')
        ? !!document.getElementById('edit-pocket-payroll').checked
        : !!p.payrollDeduction;
    if (editPayrollOn && enteredQuota <= 0 && autoQuota <= 0) {
        alert('Para activar el descuento por n\u00f3mina, indica la cuota mensual total (o define meta y fecha objetivo).');
        return;
    }
    p.payrollDeduction = editPayrollOn;
    p.customQuota = editPayrollOn
        ? (enteredQuota > 0 ? enteredQuota : autoQuota)
        : ((enteredQuota > 0 && Math.abs(enteredQuota - autoQuota) > 1) ? enteredQuota : 0);
    if (document.getElementById('edit-pocket-include-balance')) {
        p.excludeFromBalance = !document.getElementById('edit-pocket-include-balance').checked;
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;
    document.getElementById('pocket-edit-modal')?.classList.add('hidden');
    renderSalaryUI(true);
    renderPocketsView();
    renderAccountSelects();
    updateDashboard();
});

document.getElementById('close-pocket-edit-btn')?.addEventListener('click', () => {
    hasUnsavedChanges = false;
    document.getElementById('pocket-edit-modal')?.classList.add('hidden');
});

window.openPocketAction = (id, actionType) => {
    const p = financeData.pockets.find(x => String(x.id) === String(id));
    if (!p) return;
    const metrics = computePocketMetrics(p);
    
    if (actionType === 'deposit') {
        let depAmt = metrics.activeQuota > 0 ? metrics.activeQuota : '';
        let depOrigin = '';
        let depDesc = `Abono a bolsillo: ${p.name}`;
        if (p.payrollDeduction) {
            depOrigin = '__PAYROLL_DEDUCTION__';
            depDesc = `Ahorro N\u00f3mina: ${stripLeadingEmoji(p.name)}`;
            const qM = typeof getPocketPayrollMonthlyQuota === 'function' ? getPocketPayrollMonthlyQuota(p, currentDate) : (metrics.activeQuota || 0);
            const salCfgP = typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null) : null;
            if (qM > 0) {
                if (salCfgP?.frequency === 'biweekly') {
                    const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(getMonthId(currentDate), salCfgP) : null;
                    const is2Q = Boolean((pSt?.paid1Q && !pSt?.paid2Q) || (!pSt?.paid1Q && !pSt?.paid2Q && currentDate.getDate() > (pSt?.splitBoundary || 16)));
                    const h1 = round2(qM * 0.5);
                    const rawHalf = is2Q ? round2(qM - h1) : h1;
                    depAmt = round2(p.goal || 0) > 0 ? Math.min(Math.max(0, round2(p.goal - metrics.balance)), rawHalf) : rawHalf;
                } else {
                    depAmt = round2(p.goal || 0) > 0 ? Math.min(Math.max(0, round2(p.goal - metrics.balance)), qM) : qM;
                }
            }
        }
        openOmniModal({
            type: 'transfer',
            title: `Abonar a ${p.name}`,
            ...(depOrigin ? { account: depOrigin } : {}),
            toAccount: p.id,
            amount: depAmt > 0 ? depAmt : '',
            description: depDesc,
            lockType: true,
            hideRecurrence: true
        });
    } else if (actionType === 'withdraw') {
        openOmniModal({
            type: 'transfer',
            title: `Retirar de ${p.name}`,
            account: p.id,
            description: `Retiro de bolsillo: ${p.name}`,
            lockType: true,
            hideRecurrence: true
        });
    } else if (actionType === 'yield') {
        const bal = round2((p.principal || 0) + (p.yields || 0));
        const rate = parseFloat(p.annualRate) || 0;
        const estBanner = document.getElementById('pocket-yield-estimate-banner');
        let estMonthly = 0;

        if (rate > 0 && bal > 0) {
            const mRate = Math.pow(1 + rate / 100, 1 / 12) - 1;
            estMonthly = round2(bal * mRate);
            estBanner?.classList.remove('hidden');
            if (document.getElementById('pocket-yield-estimate-val')) {
                document.getElementById('pocket-yield-estimate-val').textContent = `+${formatMoney(estMonthly)} (${String(rate).replace('.', ',')}% E.A.)`;
            }
        } else {
            estBanner?.classList.add('hidden');
        }

        document.getElementById('pocket-yield-id').value = p.id;
        document.getElementById('pocket-yield-title').textContent = `Rendimiento • ${stripLeadingEmoji(p.name)}`;
        document.getElementById('pocket-yield-amount').value = estMonthly > 0 ? formatNumberInput(estMonthly) : '';
        document.getElementById('pocket-yield-date').value = currentDate.toLocaleDateString('en-CA');
        const syncCheck = document.getElementById('pocket-yield-sync-income');
        if (syncCheck) syncCheck.checked = !p.excludeFromBalance;
        hasUnsavedChanges = false;
        document.getElementById('pocket-yield-modal')?.classList.remove('hidden');
    }
};

document.getElementById('add-pocket-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('new-pocket-name').value.trim();
    if (!name) return;

    const goal = parseMoneyInput(document.getElementById('new-pocket-goal').value);
    const initial = parseMoneyInput(document.getElementById('new-pocket-initial').value);
    const startDate = document.getElementById('new-pocket-start-date').value;
    const targetDate = document.getElementById('new-pocket-date').value;
    const enteredQuota = parseMoneyInput(document.getElementById('new-pocket-quota').value);
    const annualRate = parseMoneyInput(document.getElementById('new-pocket-rate')?.value);

    const needed = Math.max(0, round2(goal - initial));
    const effectiveStart = startDate || currentDate.toLocaleDateString('en-CA');
    const autoQuota = (needed > 0 && targetDate) ? round2(needed / calcMonthsBetweenDates(effectiveStart, targetDate)) : 0;
        const payrollDeduction = !!document.getElementById('new-pocket-payroll')?.checked;
    if (payrollDeduction && enteredQuota <= 0 && autoQuota <= 0) {
        alert('Para activar el descuento por n\u00f3mina, indica la cuota mensual total (o define meta y fecha objetivo).');
        return;
    }
    const customQuota = payrollDeduction
        ? (enteredQuota > 0 ? enteredQuota : autoQuota)
        : ((enteredQuota > 0 && Math.abs(enteredQuota - autoQuota) > 1) ? enteredQuota : 0);
    const excludeFromBalance = !document.getElementById('new-pocket-include-balance').checked;

    const newPocketIcon = String(document.getElementById('new-pocket-icon')?.value || '').trim();
    financeData.pockets.push({
        id: 'Pocket_' + Date.now(),
        name,
        ...(newPocketIcon ? { icon: newPocketIcon } : {}),
        entity: document.getElementById('new-pocket-entity').value.trim(),
        goal,
        startDate,
        targetDate,
        customQuota,
        annualRate,
        principal: initial,
        yields: 0,
        payrollDeduction,
        excludeFromBalance
    });
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('add-pocket-form').reset();
    window.mountLumenIconPicker?.('new-pocket-icon-picker', 'new-pocket-icon', 'piggy');
    e.target.closest('details')?.removeAttribute('open');
    userEditedNewPocketQuota = false;
    if (document.getElementById('new-pocket-quota-hint')) document.getElementById('new-pocket-quota-hint').innerText = '';
    hasUnsavedChanges = false;
    renderSalaryUI(true);
    renderPocketsView();
    renderAccountSelects();
    updateDashboard();
});

window.deletePocket = (id) => {
    const pocket = (financeData.pockets || []).find(x => String(x.id) === String(id));
    if (!pocket) return;
    const pocketName = stripLeadingEmoji(pocket.name);

    const executeDelete = () => {
        (financeData.transactions || []).forEach(t => {
            if (String(t.account) === String(id)) t._accLabel = pocketName;
            if (String(t.toAccount) === String(id)) t._toAccLabel = pocketName;
        });
        financeData.pockets = financeData.pockets.filter(x => String(x.id) !== String(id));
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        renderSalaryUI(true);
        renderPocketsView(); renderAccountSelects(); updateDashboard();
    };

    if (typeof window.openBentoConfirmModal === 'function') {
        const escP = window.escapeHtml || ((s) => String(s ?? ''));
        window.openBentoConfirmModal({
            title: 'Eliminar bolsillo',
            subtitle: pocketName,
            message: `¿Confirmas que deseas eliminar el bolsillo <b>${escP(pocketName)}</b>? Sus movimientos históricos conservarán su nombre en el historial.`,
            confirmText: 'Eliminar',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: executeDelete
        });
    } else if (confirm('¿Eliminar este bolsillo de ahorro?')) {
        executeDelete();
    }
};

// Calculadora de Ahorro e Interés Compuesto
const setupSavingsDrawerAccordion = () => {
    const pocketsBtn = document.getElementById('drawer-pockets');
    if (!pocketsBtn) return;
    pocketsBtn.childNodes.forEach(node => {
        if (node.nodeType === Node.TEXT_NODE && /metas de ahorro/i.test(node.textContent)) {
            node.textContent = ' Bolsillos de Ahorro';
        }
    });
    const spanLabel = pocketsBtn.querySelector('span:not(.drawer-icon-box):not(.widget-badge)');
    if (spanLabel && /metas de ahorro/i.test(spanLabel.textContent)) {
        spanLabel.textContent = 'Bolsillos de Ahorro';
    }
};

let _ahorroLastDrawerClickAt = 0;
if (!window._lumenAhorroDrawerTrackerInit) {
    window._lumenAhorroDrawerTrackerInit = true;
    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#drawer-pockets, #drawer-savings-calc, #drawer-month-recap')) {
            _ahorroLastDrawerClickAt = Date.now();
        }
    }, true);
}

const switchPocketsModalTab = (tabName = 'pockets') => {
    const modalContent = document.querySelector('#pockets-modal .modal-content');
    const headerTitle = document.getElementById('pockets-modal-title') || modalContent?.querySelector('.sim-sheet-head h3, .modal-header h3, .modal-header h2');
    const headerSub = document.getElementById('pockets-modal-subtitle');
    const faqBtn = document.getElementById('btn-pockets-faq');
    const tabsBar = document.getElementById('pockets-mode-tabs');
    const listView = document.getElementById('pockets-tab-list-view');
    const simView = document.getElementById('pockets-tab-sim-view');

    if (tabsBar) tabsBar.classList.add('hidden');

    if (tabName === 'simulator') {
        if (headerTitle) headerTitle.textContent = 'Calculadora de Ahorro';
        if (headerSub) headerSub.textContent = 'Proyección con interés compuesto e inflación';
        if (faqBtn) faqBtn.classList.add('hidden');
        listView?.classList.add('hidden');
        simView?.classList.remove('hidden');
    } else {
        if (headerTitle) headerTitle.textContent = 'Bolsillos de Ahorro';
        if (headerSub) headerSub.textContent = 'Metas, aportes y rendimientos';
        if (faqBtn) faqBtn.classList.remove('hidden');
        simView?.classList.add('hidden');
        listView?.classList.remove('hidden');
    }
};

window.openSavingsSection = (section = 'pockets') => {
    const modalEl = document.getElementById('pockets-modal');
    if (!modalEl) return;
    modalEl.dataset.returnDrawer = (Date.now() - _ahorroLastDrawerClickAt) < 1000 ? '1' : '0';

    const tabs = document.querySelectorAll('#pockets-mode-tabs .segmented-btn');
    if (tabs.length > 0) {
        tabs.forEach(t => t.classList.remove('active'));
        const activeTab = Array.from(tabs).find(t => t.getAttribute('data-ptab') === section);
        if (activeTab) activeTab.classList.add('active');
    }

    modalEl.classList.remove('hidden');
    renderPocketsView();
    switchPocketsModalTab(section);

    const listView = document.getElementById('pockets-tab-list-view');
    const simView = document.getElementById('pockets-tab-sim-view');
    if (listView) listView.scrollTop = 0;
    if (simView) simView.scrollTop = 0;

    if (section === 'simulator') {
        ['sav-sim-age-now', 'sav-sim-age-goal', 'sav-sim-initial', 'sav-sim-contrib', 'sav-sim-rate'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        const freqEl = document.getElementById('sav-sim-freq');
        if (freqEl) freqEl.value = '12';
        const pill = document.getElementById('sav-sim-years-badge');
        if (pill) pill.classList.add('hidden');
        document.querySelector('#pockets-tab-sim-view details')?.removeAttribute('open');
        renderEmptySavingsPlaceholder();
    }
};

const initPocketsAndSimulatorTabs = () => {
    setupSavingsDrawerAccordion();
    const modalEl = document.getElementById('pockets-modal');
    const modalContent = document.querySelector('#pockets-modal .modal-content');
    if (!modalContent || document.getElementById('pockets-mode-tabs')) return;

    const headerEl = modalContent.querySelector('.sim-sheet-head, .modal-header');
    const existingNodes = Array.from(modalContent.children).filter(el => el !== headerEl);

    modalContent.classList.add('sim-modal-shell');

    const backBtn = document.getElementById('back-pockets-modal-btn');
    if (backBtn && !backBtn.dataset.bound) {
        backBtn.dataset.bound = '1';
        backBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            hasUnsavedChanges = false;
            modalEl?.classList.add('hidden');
            if (modalEl?.dataset.returnDrawer === '1' && typeof openSideDrawer === 'function') {
                openSideDrawer();
            }
        });
    }

    const listWrapper = document.createElement('div');
    listWrapper.id = 'pockets-tab-list-view';
    listWrapper.className = 'sim-sheet-body';
    existingNodes.forEach(node => listWrapper.appendChild(node));

    const tabsBar = document.createElement('div');
    tabsBar.id = 'pockets-mode-tabs';
    tabsBar.className = 'segmented-control hidden';
    tabsBar.style.margin = '12px 18px 0 18px';
    tabsBar.style.flexShrink = '0';
    tabsBar.innerHTML = `
        <button type="button" class="segmented-btn active" data-ptab="pockets">Mis Bolsillos</button>
        <button type="button" class="segmented-btn" data-ptab="simulator">Calculadora</button>
    `;

    const simWrapper = document.createElement('div');
    simWrapper.id = 'pockets-tab-sim-view';
    simWrapper.className = 'sim-sheet-body hidden';
    simWrapper.innerHTML = `
        <details class="pe-ia-guide">
            <summary>
                <span style="display:inline-flex; align-items:center; gap:6px;">
                    ${renderIcon('help', 14)}
                    <span>¿Cómo funciona esta calculadora?</span>
                </span>
                <span style="color:var(--text-muted);">▾</span>
            </summary>
            <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7188rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:8px;">
                <span>• <strong style="color:var(--text-main);">Efecto bola de nieve:</strong> tus rendimientos se suman al saldo en cada periodo y generan intereses sobre capital más intereses previos.</span>
                <span>• <strong style="color:var(--text-main);">Retención e inflación:</strong> la retención se descuenta del interés ganado y la inflación calcula el poder adquisitivo equivalente a pesos de hoy.</span>
                <span>• <strong style="color:var(--text-main);">Ejemplo rápido:</strong> de 30 a 40 años con $ 1.000.000 inicial y $ 300.000/mes al 8% E.A. (7% retención y 5% inflación).</span>
                <button type="button" id="btn-sav-sim-load-example" class="btn btn-secondary" style="width:100%; min-height:38px; padding:7px 12px; font-size:0.75rem; margin-top:2px;">
                    Probar ejemplo (10 años al 8% E.A.)
                </button>
            </div>
        </details>

        <form id="savings-simulator-form" class="pe-sav-sim-form">
            <div class="pe-section-head">
                <span class="pe-section-label">Tu escenario</span>
                <span id="sav-sim-years-badge" class="sav-sim-horizon-pill hidden"></span>
            </div>

            <div class="form-row" style="gap:10px;">
                <div class="form-group">
                    <label for="sav-sim-age-now">Edad actual</label>
                    <input type="number" id="sav-sim-age-now" min="15" max="90" placeholder="Ej. 30" required>
                </div>
                <div class="form-group">
                    <label for="sav-sim-age-goal">Edad objetivo</label>
                    <input type="number" id="sav-sim-age-goal" min="16" max="100" placeholder="Ej. 60" required>
                </div>
            </div>

            <div class="form-group">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:2px;">
                    <label for="sav-sim-initial" style="margin:0;">Ahorro actual ($)</label>
                    <div style="display:flex; align-items:center; gap:7px;">
                        <span style="font-size:0.6875rem; font-weight:700; color:var(--text-muted);">Importar bolsillo</span>
                        <label class="switch" style="transform:scale(0.84); transform-origin:right center; margin:0;"><input type="checkbox" id="toggle-sav-sim-pocket"><span class="slider"></span></label>
                    </div>
                </div>
                <div id="sav-sim-pocket-select-box" class="hidden" style="margin-bottom:6px;">
                    <select id="sav-sim-pocket-select">
                        <option value="">Selecciona un bolsillo...</option>
                    </select>
                </div>
                <input type="text" id="sav-sim-initial" class="money-input sim-money-input" inputmode="decimal" placeholder="0,00">
            </div>

            <div class="form-row">
                <div class="form-group">
                    <label style="white-space:nowrap;">Frecuencia aporte</label>
                    <select id="sav-sim-freq">
                        <option value="24">Quincenal</option>
                        <option value="12" selected>Mensual</option>
                        <option value="4">Trimestral</option>
                        <option value="1">Anual</option>
                    </select>
                </div>
                <div class="form-group">
                    <label style="white-space:nowrap;">Aporte ($)</label>
                    <input type="text" id="sav-sim-contrib" class="money-input" inputmode="decimal" placeholder="Ej. 300.000">
                </div>
            </div>

            <div class="form-row">
                <div class="form-group" style="margin-bottom:12px;">
                    <label>Rendimiento (% E.A.)</label>
                    <input type="text" id="sav-sim-rate" inputmode="decimal" placeholder="Ej. 8">
                </div>
                <div class="form-group" style="margin-bottom:12px;">
                    <label>Inflación esperada (%)</label>
                    <input type="text" id="sav-sim-inflation" inputmode="decimal" placeholder="Ej. 5">
                </div>
            </div>

            <div class="form-group" style="margin-bottom:14px; background:rgba(245, 158, 11, 0.05); padding:8px 10px; border-radius:10px; border:1px dashed rgba(245, 158, 11, 0.25);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                    <label style="margin:0; color:#d97706; display:flex; align-items:center; gap:4px;">${renderIcon('file-text', 14)} Retención en la fuente</label>
                </div>
                <small style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-bottom:6px; line-height:1.2;">Tarifa sobre rendimientos (descontada cada periodo).</small>
                <select id="sav-sim-tax" style="background:var(--card-bg); font-size:max(16px, 1rem); padding:8px; border-color:rgba(245, 158, 11, 0.25);">
                    <option value="0">Sin retención (0%) — Ej. AFC / FPV</option>
                    <option value="7">Cuentas de Ahorro / Cajitas (7%)</option>
                    <option value="4">Certificados a Término / CDT (4%)</option>
                </select>
            </div>

            <button type="submit" class="btn btn-primary" style="width:100%; display:flex; align-items:center; justify-content:center; gap:6px;">
                ${renderIcon('calculator', 15)} Calcular ahorro
            </button>
        </form>

        <div id="sav-sim-results-box"></div>

        <div class="sav-sim-note">
            <span style="color:var(--accent); flex-shrink:0; margin-top:1px;">${renderIcon('info', 15)}</span>
            <div>
                <strong style="display:block; color:var(--text-main); margin-bottom:2px;">Estimación referencial, no garantía</strong>
                <span>La proyección es informativa y no reemplaza asesoría tributaria. No contempla exenciones por componente inflacionario anual, topes diarios de UVT ni comisiones.</span>
            </div>
        </div>
    `;

    modalContent.appendChild(tabsBar);
    modalContent.appendChild(listWrapper);
    modalContent.appendChild(simWrapper);

    tabsBar.querySelectorAll('.segmented-btn').forEach(btn => {
        btn.addEventListener('click', () => switchPocketsModalTab(btn.getAttribute('data-ptab')));
    });

    const syncHorizonLabel = () => {
        const rawNow = (document.getElementById('sav-sim-age-now')?.value || '').trim();
        const rawGoal = (document.getElementById('sav-sim-age-goal')?.value || '').trim();
        const pill = document.getElementById('sav-sim-years-badge');
        if (!pill) return;

        if (!rawNow || !rawGoal) {
            pill.classList.add('hidden');
            return;
        }
        const aNow = parseInt(rawNow, 10) || 0;
        const aGoal = parseInt(rawGoal, 10) || 0;
        const diff = aGoal - aNow;
        pill.classList.remove('hidden');
        pill.textContent = diff > 0 ? `Horizonte: ${diff} año${diff !== 1 ? 's' : ''}` : 'Revisa las edades';
    };

    ['sav-sim-age-now', 'sav-sim-age-goal'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', syncHorizonLabel);
    });
    syncHorizonLabel();

    const togglePocket = document.getElementById('toggle-sav-sim-pocket');
    const pocketBox = document.getElementById('sav-sim-pocket-select-box');
    const pocketSelect = document.getElementById('sav-sim-pocket-select');

    if (togglePocket && pocketBox && pocketSelect) {
        togglePocket.addEventListener('change', (e) => {
            const isChecked = e.target.checked;
            pocketBox.classList.toggle('hidden', !isChecked);
            
            if (isChecked) {
                const totalPockets = typeof getPocketsTotalSaved === 'function' ? getPocketsTotalSaved() : 0;
                let html = `<option value="">Selecciona un bolsillo...</option>`;
                
                if (totalPockets > 0) {
                    const escSimP = window.escapeHtml || ((s) => String(s ?? ''));
                    html += `<option value="${totalPockets}">Todos los bolsillos (${formatCompact(totalPockets)})</option>`;
                    if (financeData.pockets && financeData.pockets.length > 0) {
                        financeData.pockets.forEach(p => {
                            const m = computePocketMetrics(p);
                            if (m.balance > 0) {
                                html += `<option value="${m.balance}">• ${escSimP(stripLeadingEmoji(p.name))} (${formatCompact(m.balance)})</option>`;
                            }
                        });
                    }
                } else {
                    html += `<option value="" disabled>No hay saldo en bolsillos</option>`;
                }
                pocketSelect.innerHTML = html;
            }
        });

        pocketSelect.addEventListener('change', (e) => {
            const val = e.target.value;
            if (val) {
                const initInput = document.getElementById('sav-sim-initial');
                if (initInput) {
                    initInput.value = formatNumberInput(parseFloat(val));
                    runSavingsSimulation();
                }
            }
        });
    }

    document.getElementById('btn-sav-sim-load-example')?.addEventListener('click', (e) => {
        document.getElementById('sav-sim-age-now').value = '30';
        document.getElementById('sav-sim-age-goal').value = '40';
        document.getElementById('sav-sim-initial').value = formatNumberInput(1000000);
        document.getElementById('sav-sim-freq').value = '12';
        document.getElementById('sav-sim-contrib').value = formatNumberInput(300000);
        document.getElementById('sav-sim-rate').value = '8';
        
        const storedInf = (financeData.exchangeRates && financeData.exchangeRates.infCurr > 0) 
            ? financeData.exchangeRates.infCurr 
            : 5;
            
        if (document.getElementById('sav-sim-inflation')) document.getElementById('sav-sim-inflation').value = String(storedInf).replace('.', ',');
        if (document.getElementById('sav-sim-tax')) document.getElementById('sav-sim-tax').value = '7';
        
        syncHorizonLabel();
        e.target.closest('details')?.removeAttribute('open');
        runSavingsSimulation(true);
    });

    document.getElementById('savings-simulator-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        runSavingsSimulation(true);
    });

    renderEmptySavingsPlaceholder();
};

const renderEmptySavingsPlaceholder = () => {
    const box = document.getElementById('sav-sim-results-box');
    if (!box) return;
    box.innerHTML = `
        <div class="sim-empty-state">
            <span class="sim-empty-icon">${renderIcon('piggy', 18)}</span>
            <strong>Tu proyección aparecerá aquí</strong>
            <small>Completa el escenario y toca <b>Calcular ahorro</b> para ver el crecimiento compuesto.</small>
        </div>
    `;
};

const runSavingsSimulation = (showAlertOnError = false) => {
    const box = document.getElementById('sav-sim-results-box');
    if (!box) return;

    const currentAge = parseInt(document.getElementById('sav-sim-age-now')?.value, 10) || 0;
    const targetAge = parseInt(document.getElementById('sav-sim-age-goal')?.value, 10) || 0;
    const initial = parseMoneyInput(document.getElementById('sav-sim-initial')?.value);
    const periodsPerYear = parseInt(document.getElementById('sav-sim-freq')?.value, 10) || 12;
    const contribution = parseMoneyInput(document.getElementById('sav-sim-contrib')?.value);
    const rawRateStr = (document.getElementById('sav-sim-rate')?.value || '0').replace(',', '.');
    const annualRate = Math.max(0, Math.min(30, parseFloat(rawRateStr) || 0));
    
    // Nuevos valores: Inflación y Retención
    const rawInfStr = (document.getElementById('sav-sim-inflation')?.value || '0').replace(',', '.');
    const inflationRate = Math.max(0, Math.min(30, parseFloat(rawInfStr) || 0));
    const taxRate = parseFloat(document.getElementById('sav-sim-tax')?.value || '0') / 100;

    if (currentAge <= 0 || targetAge <= currentAge) {
        if (showAlertOnError) alert('La edad objetivo debe ser mayor a la edad actual (máximo 70 años de proyección).');
        return;
    }

    const simRes = calculateCompoundSavingsProjection({
        currentAge, targetAge, initial, periodsPerYear, contribution, annualRate, taxRate
    });

    if (!simRes.valid) {
        if (showAlertOnError) alert('La edad objetivo debe ser mayor a la edad actual (máximo 70 años de proyección).');
        return;
    }

    const { years, totalAdded, totalTax, finalSnap, principalPct, interestPct, timeline } = simRes;
    
    // Cálculo de poder adquisitivo descontando la inflación
    const purchasingPower = finalSnap.balance / Math.pow(1 + (inflationRate / 100), years);

    const W = 340, H = 118, padL = 76, padR = 10, padT = 12, padB = 20;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const maxVal = Math.max(finalSnap.balance, 1000);
    const getX = (idx) => padL + (idx / Math.max(1, timeline.length - 1)) * plotW;
    const getY = (val) => padT + ((maxVal - val) / maxVal) * plotH;

    const balPts = timeline.map((pt, idx) => `${getX(idx).toFixed(1)},${getY(pt.balance).toFixed(1)}`);
    const capPts = timeline.map((pt, idx) => `${getX(idx).toFixed(1)},${getY(pt.contributed).toFixed(1)}`);
    const baseY = (padT + plotH).toFixed(1);
    const areaPath = `M ${padL},${baseY} L ${balPts.join(' L ')} L ${(padL + plotW).toFixed(1)},${baseY} Z`;

    const svgChart = `
        <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block; margin-top:10px;">
            <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="rgba(255,255,255,0.18)" stroke-dasharray="3,3"/>
            <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="rgba(255,255,255,0.34)"/>
            <text x="${padL - 6}" y="${padT + 4}" text-anchor="end" font-size="8" fill="rgba(255,255,255,0.75)">${formatCompact(maxVal)}</text>
            <text x="${padL - 6}" y="${baseY}" text-anchor="end" font-size="8" fill="rgba(255,255,255,0.75)">$0</text>
            <path d="${areaPath}" fill="var(--hero-accent, #00C49F)" fill-opacity="0.16"/>
            <polyline fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="1.8" stroke-dasharray="4,3" points="${capPts.join(' ')}"/>
            <polyline fill="none" stroke="var(--hero-accent, #00C49F)" stroke-width="2.4" stroke-linecap="round" points="${balPts.join(' ')}"/>
            <text x="${padL}" y="${H - 4}" text-anchor="start" font-size="9" fill="rgba(255,255,255,0.75)">${currentAge} años</text>
            <text x="${W - padR}" y="${H - 4}" text-anchor="end" font-size="9" font-weight="700" fill="var(--hero-ink, #FFFFFF)">${targetAge} años</text>
        </svg>
    `;

    const rowsHtml = timeline.slice(1).map(r => `
        <tr>
            <td style="text-align:left; white-space:nowrap;">Año ${r.year}</td>
            <td style="white-space:nowrap;">${formatCompact(r.contributed)}</td>
            <td class="positive" style="white-space:nowrap;">+${formatCompact(r.interest)}</td>
            <td style="white-space:nowrap;"><b>${formatCompact(r.balance)}</b></td>
        </tr>
    `).join('');

    box.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:12px;">
            <section class="lumen-hero-card" style="margin:0; padding:15px 16px;" aria-label="Capital proyectado">
                <div class="hero-kicker-row">
                    <span class="hero-kicker" style="margin:0;">Capital proyectado a los ${targetAge} años</span>
                    <span class="hero-status-pill">${years} ${years === 1 ? 'año' : 'años'}</span>
                </div>
                <div class="hero-amount privacy-sensitive" style="font-size:1.5rem; margin-top:4px; color:var(--hero-ink);">
                    ${formatMoneyHtml(finalSnap.balance)}
                </div>
                ${inflationRate > 0 ? `
                <div style="font-size:0.7188rem; color:rgba(255,255,255,0.82); margin-top:4px;">
                    Poder adquisitivo real (${String(inflationRate).replace('.', ',')}% infl.): <b style="color:var(--hero-accent, #00C49F);">${formatMoney(purchasingPower)}</b>
                </div>
                ` : ''}
                <div class="sim-hero-bar">
                    <div class="sim-hero-bar-cap" style="width:${principalPct}%; background:rgba(255,255,255,0.75);"></div>
                    <div class="sim-hero-bar-int" style="width:${interestPct}%; background:var(--hero-accent, #00C49F);"></div>
                </div>
                <div class="sim-hero-legend">
                    <span><i class="sim-legend-dot" style="background:rgba(255,255,255,0.8);"></i>Capital aportado ${principalPct}%</span>
                    <span><i class="sim-legend-dot" style="background:var(--hero-accent, #00C49F);"></i>Rendimientos ${interestPct}%</span>
                </div>
                ${svgChart}
            </section>

            <div class="sim-metric-list">
                <div class="sim-metric-item">
                    <div class="sim-metric-row">
                        <span class="sim-metric-lbl">Saldo inicial</span>
                        <strong class="sim-metric-val privacy-sensitive">${formatMoneyHtml(initial)}</strong>
                    </div>
                </div>
                <div class="sim-metric-item">
                    <div class="sim-metric-row">
                        <span class="sim-metric-lbl">Aportes nuevos</span>
                        <strong class="sim-metric-val privacy-sensitive" style="color:var(--accent-text, var(--accent));">${formatMoneyHtml(totalAdded)}</strong>
                    </div>
                </div>
                ${totalTax > 0 ? `
                <div class="sim-metric-item">
                    <div class="sim-metric-row">
                        <span class="sim-metric-lbl">Retención en la fuente</span>
                        <strong class="sim-metric-val negative privacy-sensitive">-${formatMoneyHtml(totalTax)}</strong>
                    </div>
                </div>
                ` : ''}
                <div class="sim-metric-item">
                    <div class="sim-metric-row">
                        <span class="sim-metric-lbl" style="color:var(--text-main); font-weight:800;">Interés neto ganado</span>
                        <strong class="sim-metric-val positive privacy-sensitive" style="font-size:0.9375rem;">+${formatMoneyHtml(finalSnap.interest)}</strong>
                    </div>
                </div>
            </div>

            <details class="pe-accordion">
                <summary class="pe-accordion-sum">
                    <span class="pe-section-label">Evolución año por año (${years} años)</span>
                    <span class="pe-accordion-chev" aria-hidden="true">▾</span>
                </summary>
                <div class="pe-accordion-body" style="padding:10px;">
                    <div class="table-responsive" style="max-height:190px; overflow-y:auto;">
                        <table class="amort-table" style="font-size:0.6562rem;">
                            <thead>
                                <tr>
                                    <th style="text-align:left; white-space:nowrap;">Edad</th>
                                    <th style="white-space:nowrap;">Aportado</th>
                                    <th style="white-space:nowrap;">Int. Neto</th>
                                    <th style="white-space:nowrap;">Total</th>
                                </tr>
                            </thead>
                            <tbody>${rowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            </details>
        </div>
    `;
};


// ============================================================
// BOLSILLOS Y AHORRO PROGRESIVOS POR MODO DE USO (v2.3.1)
// ============================================================
(() => {
    'use strict';

    const getActiveRank = () => {
        if (window.LumenModes?.getRank && window.LumenModes?.getMode) {
            return window.LumenModes.getRank(window.LumenModes.getMode());
        }
        const raw = document.documentElement.getAttribute('data-lumen-mode') || 'expert';
        return raw === 'essential' ? 1 : (raw === 'intermediate' ? 2 : 3);
    };

    const getModeRank = (modeName) => {
        if (window.LumenModes?.getRank) return window.LumenModes.getRank(modeName);
        return modeName === 'essential' ? 1 : (modeName === 'intermediate' ? 2 : 3);
    };

    const setMinMode = (el, minMode) => {
        if (el && el.getAttribute('data-min-mode') !== minMode) {
            el.setAttribute('data-min-mode', minMode);
        }
    };

    const markFieldMinMode = (controlId, minMode) => {
        const ctrl = document.getElementById(controlId);
        if (!ctrl) return;
        const grp = ctrl.closest('.form-group, .switch-row, .pe-flat-row') || ctrl;
        setMinMode(grp, minMode);
    };

    const balancePocketFormRows = (formId, activeRank) => {
        const formEl = document.getElementById(formId);
        if (!formEl) return;

        formEl.querySelectorAll('.form-row').forEach((row) => {
            const groups = Array.from(row.children).filter((ch) => ch.classList?.contains('form-group'));
            if (groups.length === 0) return;
            const visibleGroups = groups.filter((g) => {
                if (g.classList.contains('hidden')) return false;
                const minM = g.getAttribute('data-min-mode');
                return !minM || getModeRank(minM) <= activeRank;
            });
            row.classList.toggle('lumen-mode-empty-group', visibleGroups.length === 0);
            groups.forEach((g) => { g.style.gridColumn = ''; });
            if (visibleGroups.length === 1 && groups.length > 1) {
                visibleGroups[0].style.gridColumn = '1 / -1';
            }
        });
    };

    const syncPocketsSurfaceByMode = () => {
        const rank = getActiveRank();
        const allowYields = rank >= 2;

        // 1. Pestañas (Mis Bolsillos | Calculadora), Escalera y Panel de Ganancias -> desde Intermedio
        setMinMode(document.getElementById('pockets-mode-tabs'), 'intermediate');
        setMinMode(document.getElementById('pockets-savings-ladder-box'), 'intermediate');
        setMinMode(document.getElementById('btn-open-earnings-dashboard'), 'intermediate');

        const quotaStatCell = document.getElementById('pockets-modal-quota')?.parentElement;
        if (quotaStatCell && !quotaStatCell.querySelector('#pockets-modal-total')) {
            setMinMode(quotaStatCell, 'intermediate');
        }
        const yieldsStatCell = document.getElementById('pockets-modal-yields')?.parentElement;
        if (yieldsStatCell && !yieldsStatCell.querySelector('#pockets-modal-total')) {
            setMinMode(yieldsStatCell, 'intermediate');
        }

        if (rank < 2) {
            const simView = document.getElementById('pockets-tab-sim-view');
            if (simView && !simView.classList.contains('hidden') && typeof switchPocketsModalTab === 'function') {
                switchPocketsModalTab('pockets');
            }
            document.getElementById('pocket-yield-modal')?.classList.add('hidden');
            document.getElementById('pockets-earnings-modal')?.classList.add('hidden');
        }

        // 2. Botón "Rendim." dentro de cada tarjeta de bolsillo -> desde Intermedio
        document.querySelectorAll('#pockets-list-container .pocket-actions-row').forEach((row) => {
            row.querySelectorAll('[data-lumen-cmd="openPocketAction"]').forEach((btn) => {
                const argsRaw = btn.getAttribute('data-lumen-args') || '';
                if (argsRaw.includes('"yield"')) {
                    setMinMode(btn, 'intermediate');
                }
            });
            row.style.gridTemplateColumns = allowYields ? '' : 'repeat(2, minmax(0, 1fr))';
        });

        // 3. Formularios de creación y edición de bolsillo
        ['new-pocket-quota', 'new-pocket-rate', 'new-pocket-include-balance', 'edit-pocket-quota', 'edit-pocket-rate', 'edit-pocket-include-balance'].forEach((id) => {
            markFieldMinMode(id, 'intermediate');
        });
        setMinMode(document.getElementById('new-pocket-quota-hint'), 'intermediate');
        setMinMode(document.getElementById('edit-pocket-quota-hint'), 'intermediate');
        setMinMode(document.getElementById('btn-recalc-edit-pocket-quota'), 'intermediate');

        ['new-pocket-payroll', 'edit-pocket-payroll'].forEach((id) => {
            markFieldMinMode(id, 'expert');
        });

        balancePocketFormRows('add-pocket-form', rank);
        balancePocketFormRows('edit-pocket-form', rank);
    };

    window.syncPocketsSurfaceByMode = syncPocketsSurfaceByMode;

    if (typeof window.openPocketAction === 'function' && !window.openPocketAction._modeGuarded) {
        const origPocketAct = window.openPocketAction;
        const wrappedPocketAct = function (id, actionType) {
            if (actionType === 'yield' && typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('pockets_yields')) {
                return;
            }
            return origPocketAct.apply(this, arguments);
        };
        wrappedPocketAct._modeGuarded = true;
        window.openPocketAction = wrappedPocketAct;
    }

    if (typeof window.openEditPocket === 'function' && !window.openEditPocket._modeWrapped) {
        const origOpenEdit = window.openEditPocket;
        const wrappedOpenEdit = function (...args) {
            const res = origOpenEdit.apply(this, args);
            syncPocketsSurfaceByMode();
            return res;
        };
        wrappedOpenEdit._modeWrapped = true;
        window.openEditPocket = wrappedOpenEdit;
    }

    if (typeof window.openSavingsSection === 'function' && !window.openSavingsSection._modeWrapped) {
        const origOpenSav = window.openSavingsSection;
        const wrappedOpenSav = function (section = 'pockets') {
            const allowCalc = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('advisors_basic');
            const safeSec = (!allowCalc && section === 'simulator') ? 'pockets' : section;
            const res = origOpenSav.call(this, safeSec);
            syncPocketsSurfaceByMode();
            return res;
        };
        wrappedOpenSav._modeWrapped = true;
        window.openSavingsSection = wrappedOpenSav;
    }

    window.addEventListener('lumen:mode-changed', () => {
        if (!document.getElementById('pockets-modal')?.classList.contains('hidden')) {
            renderPocketsView();
        } else {
            syncPocketsSurfaceByMode();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => syncPocketsSurfaceByMode(), { once: true });
    } else {
        syncPocketsSurfaceByMode();
    }
})();

globalThis.LumenViewAhorro = Object.freeze({
    renderPocketsView,
    setupSavingsDrawerAccordion,
    openPocketHistoryModal: window.openPocketHistoryModal,
    renderPocketsEarningsDashboard: window.renderPocketsEarningsDashboard,
    openEditPocket: window.openEditPocket,
    openPocketAction: window.openPocketAction,
    deletePocket: window.deletePocket,
    openSavingsSection: window.openSavingsSection,
    _lumenMountEntityMonthBentoFilter: window._lumenMountEntityMonthBentoFilter,
    buildCDTRecapBlock,
    openMonthlyRecapModal: window.openMonthlyRecapModal,
    renderMonthlyRecapView,
    checkAutoMonthlyWelcomeRecap,
    initMonthlyRecapEntryPoints
});
/* === BLOQUE 1C: INICIADORES RAPIDOS DE BOLSILLOS === */
(() => {
    'use strict';

    const LUMEN_POCKET_PRESETS = Object.freeze([
        Object.freeze({ id: 'emergency', label: 'Fondo de respaldo', icon: 'shield', monthsAhead: 12 }),
        Object.freeze({ id: 'travel', label: 'Viaje', icon: 'plane', monthsAhead: 6 }),
        Object.freeze({ id: 'study', label: 'Estudio', icon: 'book-open', monthsAhead: 12 }),
        Object.freeze({ id: 'home', label: 'Vivienda / Hogar', icon: 'home', monthsAhead: 24 }),
        Object.freeze({ id: 'gear', label: 'Renovación / Equipo', icon: 'layers', monthsAhead: 6 })
    ]);

    const computePresetTargetDateIso = (monthsAhead = 6, baseDate = null) => {
        const base = baseDate instanceof Date && !Number.isNaN(baseDate.getTime()) ? baseDate : new Date();
        const mAdd = Math.max(1, parseInt(monthsAhead, 10) || 6);
        const dt = new Date(base.getFullYear(), base.getMonth() + mAdd, Math.min(28, base.getDate()));
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, '0');
        const d = String(dt.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    };

    const mountPocketPresetsStrip = () => {
        const strip = document.getElementById('new-pocket-presets-strip');
        if (!strip || strip.dataset.presetsMounted === '1') return;
        strip.dataset.presetsMounted = '1';

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const iconFn = (k) => (typeof window.renderIcon === 'function' ? window.renderIcon(k, 13) : '');

        strip.innerHTML = LUMEN_POCKET_PRESETS.map((p) => `
            <button type="button" class="pocket-preset-chip" data-pocket-preset="${escA(p.id)}">
                <span aria-hidden="true">${iconFn(p.icon)}</span>
                <span>${esc(p.label)}</span>
            </button>
        `).join('');

        strip.addEventListener('click', (ev) => {
            const btn = ev.target.closest('.pocket-preset-chip[data-pocket-preset]');
            if (!btn) return;
            const id = btn.getAttribute('data-pocket-preset');
            const preset = LUMEN_POCKET_PRESETS.find((x) => x.id === id);
            if (!preset) return;

            strip.querySelectorAll('.pocket-preset-chip').forEach((c) => c.classList.toggle('is-active', c === btn));

            const nameInp = document.getElementById('new-pocket-name');
            const dateInp = document.getElementById('new-pocket-date');
            const goalInp = document.getElementById('new-pocket-goal');
            if (nameInp) {
                nameInp.value = preset.label;
                nameInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
            if (typeof window.mountLumenIconPicker === 'function') {
                window.mountLumenIconPicker('new-pocket-icon-picker', 'new-pocket-icon', preset.icon);
            } else {
                const iconHidden = document.getElementById('new-pocket-icon');
                if (iconHidden) iconHidden.value = preset.icon;
            }
            if (dateInp && !dateInp.value) {
                dateInp.value = computePresetTargetDateIso(preset.monthsAhead, typeof currentDate !== 'undefined' ? currentDate : new Date());
                dateInp.dispatchEvent(new Event('change', { bubbles: true }));
            }
            goalInp?.focus();
        });

        document.getElementById('add-pocket-form')?.addEventListener('reset', () => {
            strip.querySelectorAll('.pocket-preset-chip.is-active').forEach((c) => c.classList.remove('is-active'));
        });
    };

    globalThis.LumenPocketPresetsHelper = Object.freeze({
        LUMEN_POCKET_PRESETS,
        computePresetTargetDateIso
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountPocketPresetsStrip, { once: true });
        else mountPocketPresetsStrip();
    }
})();

/* === FIX R91: GUIA VIVA QUINCENAL EN BOLSILLOS CON DESCUENTO DE NOMINA === */
(() => {
    'use strict';
    if (typeof document === 'undefined') return;

    const resolveEffectiveFormMonthlyQuota = (prefix) => {
        const qRaw = typeof parseMoneyInput === 'function'
            ? parseMoneyInput(document.getElementById(`${prefix}-pocket-quota`)?.value || '')
            : 0;
        if (qRaw > 0) return round2(qRaw);
        const goal = typeof parseMoneyInput === 'function'
            ? parseMoneyInput(document.getElementById(`${prefix}-pocket-goal`)?.value || '')
            : 0;
        const endStr = document.getElementById(`${prefix}-pocket-date`)?.value || '';
        if (goal <= 0 || !endStr || typeof calcMonthsBetweenDates !== 'function') return 0;
        let curBal = 0;
        if (prefix === 'new') {
            curBal = typeof parseMoneyInput === 'function'
                ? parseMoneyInput(document.getElementById('new-pocket-initial')?.value || '')
                : 0;
        } else {
            const editId = document.getElementById('edit-pocket-id')?.value || '';
            const p = (typeof financeData !== 'undefined' && Array.isArray(financeData?.pockets))
                ? financeData.pockets.find(x => String(x.id) === String(editId))
                : null;
            curBal = p ? round2((p.principal || 0) + (p.yields || 0)) : 0;
        }
        const rem = Math.max(0, round2(goal - curBal));
        const startStr = document.getElementById(`${prefix}-pocket-start-date`)?.value || '';
        const effStart = typeof getEffectiveStartStr === 'function' ? getEffectiveStartStr(startStr) : startStr;
        const months = Math.max(1, calcMonthsBetweenDates(effStart, endStr));
        return rem > 0 ? round2(rem / months) : 0;
    };

    const syncPocketPayrollSubHint = (prefix) => {
        const chk = document.getElementById(`${prefix}-pocket-payroll`);
        if (!chk) return;
        const smallEl = chk.closest('.switch-row')?.querySelector('small');
        if (!smallEl) return;

        const quotaGrp = document.getElementById(`${prefix}-pocket-quota`)?.closest('.form-group');
        if (quotaGrp && chk.checked) {
            quotaGrp.removeAttribute('data-min-mode');
            quotaGrp.classList.remove('hidden');
        }

        if (!chk.checked) {
            smallEl.textContent = 'Resta cuota del salario neto y abona al bolsillo autom\u00e1ticamente';
            smallEl.style.color = '';
            return;
        }

        let isBi = false;
        try {
            const salCfg = JSON.parse(localStorage.getItem('myFinancesSalary') || 'null');
            isBi = Boolean(salCfg && salCfg.frequency === 'biweekly');
        } catch (_) {}

        const monthlyQ = resolveEffectiveFormMonthlyQuota(prefix);
        const fmt = typeof formatMoney === 'function'
            ? formatMoney
            : ((v) => '$ ' + Math.round(Number(v) || 0).toLocaleString('es-CO'));

        smallEl.style.color = 'var(--accent-text, var(--accent))';
        if (monthlyQ > 0) {
            const q1 = round2(monthlyQ * 0.5);
            const q2 = round2(monthlyQ - q1);
            smallEl.textContent = isBi
                ? `N\u00f3mina quincenal activa: descontar\u00e1 ${fmt(q1)} en 1Q y ${fmt(q2)} en 2Q (${fmt(monthlyQ)}/mes).`
                : `Cuota mensual total: ${fmt(monthlyQ)} (si cobras quincenal 1Q/2Q, descuenta ${fmt(q1)} por quincena).`;
        } else {
            smallEl.textContent = 'Ingresa arriba la cuota MENSUAL total; en n\u00f3mina quincenal Lumen descuenta 50% en 1Q y 50% en 2Q.';
        }
    };

    ['new', 'edit'].forEach((pref) => {
        ['payroll', 'quota', 'goal', 'initial', 'start-date', 'date'].forEach((field) => {
            const el = document.getElementById(`${pref}-pocket-${field}`);
            if (!el) return;
            el.addEventListener('input', () => syncPocketPayrollSubHint(pref));
            el.addEventListener('change', () => syncPocketPayrollSubHint(pref));
        });
    });

    document.getElementById('btn-recalc-edit-pocket-quota')?.addEventListener('click', () => {
        setTimeout(() => syncPocketPayrollSubHint('edit'), 0);
    });

    if (typeof window.openEditPocket === 'function' && !window.openEditPocket._payrollHintWrapped) {
        const origOpen = window.openEditPocket;
        const wrapped = function (...args) {
            const res = origOpen.apply(this, args);
            syncPocketPayrollSubHint('edit');
            return res;
        };
        wrapped._payrollHintWrapped = true;
        window.openEditPocket = wrapped;
    }
})();
