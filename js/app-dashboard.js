// ============================================================
// JS/APP-DASHBOARD.JS — TABLERO PERSONALIZABLE, CALENDARIO Y BALANCE EN INICIO
// Propósito único: gestor de orden y visibilidad de widgets en Resumen,
// ciclo principal updateDashboard, calendario mensual/ampliado y tarjetas
// de Hoja de Balance, Tarjetas, Préstamos y widgets extra en Inicio.
// ============================================================

// --- 9. DASHBOARD PRINCIPAL Y CALENDARIO ---
window.reconcileSplitRecurringPayments = (refDate = currentDate) => {
    if (window.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.subscriptions) || !Array.isArray(financeData.transactions)) {
        return false;
    }
    const currMonthId = getMonthId(refDate);
    let mutated = false;

    financeData.subscriptions.forEach(sub => {
        if (!sub || sub.status !== 'active' || sub.isPayrollAuto || sub.isPatrimonialOnly || sub.cycle === 'weekly' || !sub.nextBillingDate) return;
        const dueMonthId = String(sub.nextBillingDate).slice(0, 7);
        if (!/^\d{4}-\d{2}$/.test(dueMonthId) || dueMonthId > currMonthId) return;
        if (sub.lastPaidMonthId === dueMonthId) return;

        const subType = sub.type === 'income' ? 'income' : 'expense';
        const sCat = String(sub.category || '').split('::')[0];
        const sSub = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General');
        const normSubName = typeof normalizeCategoryName === 'function'
            ? normalizeCategoryName(stripLeadingEmoji(sub.name || ''))
            : stripLeadingEmoji(sub.name || '').toLowerCase().trim();

        const matchingSplits = financeData.transactions.filter(t => {
            if (!t || t.isDeleted || t.isAdjustment || !t.splitGroupId || t.type !== subType || !isTxClosed(t)) return false;
            if (t.linkedSubscriptionId) return false;
            if (getTxMonthId(t) !== dueMonthId) return false;
            if (sCat && sSub !== 'General' && t.category === sCat && t.subcategory === sSub) return true;
            if (sCat && sSub === 'General' && t.category === sCat && (!t.subcategory || t.subcategory === 'General') && normSubName.length >= 3) {
                const normDesc = typeof normalizeCategoryName === 'function'
                    ? normalizeCategoryName(stripLeadingEmoji(t.description || ''))
                    : stripLeadingEmoji(t.description || '').toLowerCase();
                if (normDesc.includes(normSubName)) return true;
            }
            return false;
        });

        if (matchingSplits.length > 0) {
            const prevBilling = sub.nextBillingDate;
            matchingSplits.forEach(t => {
                if (!t.linkedSubscriptionId) {
                    t.linkedSubscriptionId = sub.id;
                    t.prevSubscriptionBillingDate = prevBilling;
                }
            });
            sub.lastPaidMonthId = dueMonthId;
            if (typeof advanceSubscriptionNextDate === 'function') {
                advanceSubscriptionNextDate(sub, prevBilling);
            } else if (typeof advanceRecurringDatePure === 'function') {
                advanceRecurringDatePure(sub, prevBilling);
            }
            mutated = true;
        }
    });

    if (mutated) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
    return mutated;
};

const clearAllWidgetErrorBoundaries = () => {
    if (typeof document === 'undefined') return;
    document.querySelectorAll('.widget-error-boundary').forEach((n) => n.remove());
};

const safeRenderWidget = (widgetKey, widgetLabel, hostSelector, renderFn) => {
    const safeKey = String(widgetKey || 'widget').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'widget';
    if (typeof document !== 'undefined') {
        document.querySelectorAll(`.widget-error-boundary[data-boundary-for="${safeKey}"]`).forEach((n) => n.remove());
    }
    try {
        return renderFn();
    } catch (err) {
        console.error(`[Lumen Boundary:${safeKey}]`, err);
        window.LumenSecurity?.recordTechError?.(err, `widget_${safeKey}`);

        if (
            !hostSelector ||
            typeof document === 'undefined' ||
            window.LumenSecurity?.isVaultLocked?.() ||
            document.body?.classList?.contains('app-locked')
        ) {
            return false;
        }

        const hostEl = document.querySelector(hostSelector);
        if (!hostEl || hostEl.classList.contains('widget-user-hidden')) return false;

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const card = document.createElement('div');
        card.className = 'widget-error-boundary';
        card.setAttribute('data-boundary-for', safeKey);
        card.setAttribute('role', 'alert');
        card.innerHTML = `
            <div class="widget-error-boundary-main">
                <span class="widget-error-boundary-icon" aria-hidden="true">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                </span>
                <div class="widget-error-boundary-copy">
                    <strong>No pudimos cargar ${esc(widgetLabel || 'este bloque')}</strong>
                    <small>Tus datos siguen a salvo. Puedes reintentar sin perder tu información.</small>
                </div>
            </div>
            <button type="button" class="widget-error-retry-btn" data-lumen-cmd="retryDashboardWidget" data-lumen-args="${escA(JSON.stringify([safeKey]))}" data-lumen-stop="1">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg>
                <span>Reintentar</span>
            </button>
        `;
        hostEl.appendChild(card);
        return false;
    }
};
window.safeRenderWidget = safeRenderWidget;

window.retryDashboardWidget = (widgetKey) => {
    if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
    const key = String(widgetKey || '').replace(/[^a-zA-Z0-9_-]/g, '');
    if (key) {
        document.querySelectorAll(`.widget-error-boundary[data-boundary-for="${key}"]`).forEach((n) => n.remove());
    }
    if (key && key.startsWith('analytics-')) {
        window.renderAllAnalyticsCharts?.();
        return;
    }
    if (typeof window.updateDashboard === 'function') {
        window.updateDashboard();
    }
};

window.updateDashboard = () => {
    const nowReal = new Date();
    if (currentDate.toDateString() !== nowReal.toDateString()) {
        currentDate = nowReal;
    }
    const viewMonthId = getMonthId(viewDate);
    const currentMonthId = getMonthId(currentDate);
    const isFuture = viewMonthId > currentMonthId;
    const toIsoLocal = (d) => (typeof toLocalIsoDateStr === 'function'
        ? toLocalIsoDateStr(d)
        : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);

    if (typeof window.syncPayrollToRecurring === 'function' && localStorage.getItem('myFinancesSalary')) {
        const autoSubs = Array.isArray(financeData.subscriptions) ? financeData.subscriptions.filter(s => s && s.isPayrollAuto) : [];
        const activeSalarySubs = autoSubs.filter(s => s.status === 'active' && /^salary_/.test(String(s.payrollKind || '')));
        const needsPayrollAutoRefresh = autoSubs.length === 0 || activeSalarySubs.some(s =>
            s.payrollEvalMonth !== currentMonthId ||
            s.payrollBillingMonth !== String(s.nextBillingDate || '').slice(0, 7)
        );
        if (needsPayrollAutoRefresh) {
            try { window.syncPayrollToRecurring(); } catch (e) { console.error(e); window.LumenSecurity?.recordTechError?.(e, 'auto_payroll_sub'); }
        }
    }
    if (typeof window.syncPayrollAdvancesToRecurringAndPending === 'function') {
        try { window.syncPayrollAdvancesToRecurringAndPending(currentDate); } catch (e) { console.error(e); window.LumenSecurity?.recordTechError?.(e, 'auto_payroll_adv_sync'); }
    }
    if (typeof window.reconcileSplitRecurringPayments === 'function') {
        try { window.reconcileSplitRecurringPayments(currentDate); } catch (e) { console.error(e); window.LumenSecurity?.recordTechError?.(e, 'auto_split_rec'); }
    }
    if (typeof processAutoAccountMgmtFees === 'function') {
        try { processAutoAccountMgmtFees(currentDate); } catch (e) { console.error(e); window.LumenSecurity?.recordTechError?.(e, 'auto_mgmt_fee'); }
    }
    if (typeof processAutoRecurringEntries === 'function') {
        try {
            const autoRecRes = processAutoRecurringEntries(currentDate);
            if (typeof window.scheduleAutoRecurringReviewModal === 'function') {
                window.scheduleAutoRecurringReviewModal(autoRecRes?.count > 0 ? 220 : 420);
            } else if (autoRecRes && autoRecRes.count > 0 && typeof window.showLumenToast === 'function') {
                const firstRec = autoRecRes.items[0];
                const msg = autoRecRes.count === 1 && firstRec
                    ? `Recurrente automático registrado: ${firstRec.name}`
                    : `${autoRecRes.count} recurrentes automáticos registrados`;
                setTimeout(() => window.showLumenToast?.(msg, 'success'), 220);
            }
        } catch (e) {
            console.error(e);
            window.LumenSecurity?.recordTechError?.(e, 'auto_rec_entry');
        }
    }

    // Título editorial limpio en Tu resumen ("Diciembre 2026") y etiqueta corta en secundarias
    const [vYrNum, vMoNum] = viewMonthId.split('-').map(Number);
    const cycleAnchorDate = new Date(vYrNum, (vMoNum || 1) - 1, 1);
    const rawLongMonth = cycleAnchorDate.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' }).replace(/\s+de\s+/i, ' ');
    const editorialMonth = rawLongMonth.charAt(0).toUpperCase() + rawLongMonth.slice(1);
    const formattedViewMonth = formatMonthName(viewDate);

    if (document.getElementById('current-month-display')) document.getElementById('current-month-display').textContent = editorialMonth;
    if (document.getElementById('mov-current-month-display')) document.getElementById('mov-current-month-display').textContent = formattedViewMonth;
    if (document.getElementById('bud-current-month-display')) document.getElementById('bud-current-month-display').textContent = formattedViewMonth;

    // Días restantes integrados dentro del Super-Calendario desplegable
    const daysBar = document.getElementById('days-remaining-bar');
    const daysMonthEl = document.getElementById('days-left-month');
    const daysYearEl = document.getElementById('days-left-year');
    if (daysBar && daysMonthEl && daysYearEl) {
        if (viewMonthId === currentMonthId) {
            const startOfToday = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
            const lastDayOfMonth = new Date(startOfToday.getFullYear(), startOfToday.getMonth() + 1, 0);
            const daysLeftMonth = lastDayOfMonth.getDate() - startOfToday.getDate() + 1;
            const lastDayOfYear = new Date(startOfToday.getFullYear(), 11, 31);
            const daysLeftYear = Math.round((lastDayOfYear.getTime() - startOfToday.getTime()) / 86400000) + 1;
            const fmtRemDays = (days, periodLabel) => {
                if (typeof formatRemainingDaysLabel === 'function') return formatRemainingDaysLabel(days, periodLabel);
                const n = Math.max(0, Math.round(Number(days) || 0));
                if (n === 0) return `Último día ${periodLabel}`;
                if (n === 1) return `Falta 1 día ${periodLabel}`;
                return `Faltan ${n} días ${periodLabel}`;
            };
            daysMonthEl.textContent = fmtRemDays(daysLeftMonth, 'del mes');
            daysYearEl.textContent = fmtRemDays(daysLeftYear, 'del año');
            daysBar.classList.remove('hidden');
        } else {
            daysBar.classList.add('hidden');
        }
    }

    if (document.getElementById('quick-month-input')) document.getElementById('quick-month-input').value = viewMonthId;
    if (document.getElementById('analytics-month-label')) document.getElementById('analytics-month-label').textContent = formattedViewMonth;

    document.querySelectorAll('#quick-jump-pills .pill-btn').forEach(btn => {
        const offset = parseInt(btn.getAttribute('data-offset'), 10);
        const targetD = new Date(currentDate.getFullYear(), currentDate.getMonth() + offset, 1);
        btn.classList.toggle('active', getMonthId(targetD) === viewMonthId);
    });

    [
        [document.getElementById('period-status-badge'), document.getElementById('today-month-btn')],
        [document.getElementById('mov-period-status-badge'), document.getElementById('mov-today-month-btn')],
        [document.getElementById('bud-period-status-badge'), document.getElementById('bud-today-month-btn')]
    ].forEach(([bEl, tBtn]) => {
        if (!bEl || !tBtn) return;
        if (selectedCalendarDay) { bEl.textContent = `Día: ${selectedCalendarDay.split('-')[2]}`; bEl.className = 'period-badge day'; tBtn.classList.remove('hidden'); }
        else if (isFuture) { bEl.textContent = 'Proyección'; bEl.className = 'period-badge future'; tBtn.classList.remove('hidden'); }
        else if (viewMonthId < currentMonthId) { bEl.textContent = 'Histórico'; bEl.className = 'period-badge past'; tBtn.classList.remove('hidden'); }
        else { bEl.textContent = 'Actual'; bEl.className = 'period-badge'; tBtn.classList.add('hidden'); }
    });

    const currSnap = computeBalancesUpTo(viewMonthId);
    currentBalances = currSnap.bals;
    const prevDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);

    // 1. BLOQUE PRINCIPAL (HERO): DISPONIBLE TOTAL, LIBRE SEGURO, TENDENCIA Y FLUJO
    const headerLiquidTotal = round2(
        financeData.customAccounts
            .filter(a => a.category === 'asset' && !a.id.startsWith('CxC_') && a.excludeFromLiquidity !== true)
            .reduce((sum, a) => sum + round2(currSnap.bals[a.id] || 0), 0)
    );
    const headerBalEl = document.getElementById('net-worth-header');
    if (headerBalEl) {
        headerBalEl.innerHTML = formatMoneyHtml(headerLiquidTotal);
        headerBalEl.style.color = headerLiquidTotal < 0 ? 'var(--sem-danger)' : 'var(--hero-ink)';
        fitAmountTextSize(headerBalEl, headerLiquidTotal, 30, 19);

        let secEl = document.getElementById('net-worth-header-secondary');
        const secTxt = typeof formatSecondaryCurrency === 'function' ? formatSecondaryCurrency(headerLiquidTotal) : '';
        if (secTxt) {
            if (!secEl) {
                secEl = document.createElement('small');
                secEl.id = 'net-worth-header-secondary';
                secEl.className = 'privacy-sensitive';
                secEl.style.cssText = 'display:block; font-size:0.7188rem; font-weight:700; opacity:0.82; color:var(--hero-ink); margin-top:2px; font-variant-numeric:tabular-nums lining-nums;';
                headerBalEl.insertAdjacentElement('afterend', secEl);
            }
            secEl.textContent = secTxt;
            secEl.classList.remove('hidden');
        } else if (secEl) {
            secEl.textContent = '';
            secEl.classList.add('hidden');
        }
    }

    const headerLiqBtn = document.getElementById('header-liquidity-trigger');
    if (headerLiqBtn && !headerLiqBtn.dataset.bound) {
        headerLiqBtn.dataset.bound = '1';
        headerLiqBtn.addEventListener('click', () => document.getElementById('drawer-accounts')?.click());
    }

    const bsCutoffEl = document.getElementById('bs-cutoff-badge');
    if (bsCutoffEl) {
        const now = new Date();
        const realCurrId = getMonthId(now);
        const activeMonthId = viewMonthId || realCurrId;
        if (!bsCutoffEl.dataset.histBound) {
            bsCutoffEl.dataset.histBound = '1';
            bsCutoffEl.style.cursor = 'pointer';
            bsCutoffEl.title = 'Toca para consultar la Hoja de Balance en otra fecha';
            bsCutoffEl.addEventListener('click', (e) => {
                e.stopPropagation();
                if (typeof toggleBalanceSheetDatePicker === 'function') toggleBalanceSheetDatePicker();
            });
        }
        bsCutoffEl.classList.toggle('hidden', !window.bsHistoricalDateStr && activeMonthId === realCurrId);
        if (window.bsHistoricalDateStr) {
            const [hy, hm, hd] = window.bsHistoricalDateStr.split('-').map(Number);
            const hDate = new Date(hy, hm - 1, hd);
            const mShort = hDate.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
            bsCutoffEl.innerHTML = `${renderIcon('calendar', 11)} ${hd} ${mShort}. ${String(hy).slice(-2)}`;
        } else if (activeMonthId !== realCurrId) {
            bsCutoffEl.innerHTML = `${renderIcon('calendar', 11)} ${activeMonthId > realCurrId ? 'Proyectado' : 'Cierre'}`;
        }
    }

    const currFlow = getMonthlyFlow(viewMonthId, false);
    let monthlyIncome = currFlow.inc, monthlyExpense = currFlow.exp, projectionData = null;

    if (isFuture) {
        const sim = simulateFutureLiquidity(currentMonthId, viewMonthId, currSnap.assetsTotal);
        const scheduledFlow = getMonthlyFlow(viewMonthId, true);
        if (scheduledFlow.inc > 0 || scheduledFlow.exp > 0) {
            monthlyIncome = scheduledFlow.inc;
            monthlyExpense = scheduledFlow.exp;
        } else {
            monthlyIncome = sim.avgInc;
            monthlyExpense = sim.avgExp;
        }
        projectionData = {
            mode: 'hybrid',
            avgIncome: sim.avgInc,
            avgExpense: sim.avgExp,
            avgCashFlow: sim.avgNet,
            monthsDiff: sim.monthsDiff,
            currentLiquidity: currSnap.assetsTotal,
            projectedLiquidity: sim.projectedLiquidity
        };
    }

    const cashFlow = round2(monthlyIncome - monthlyExpense);

    safeRenderWidget('cash-flow', 'Flujo de Caja', '.lumen-hero-card', () => {
        const incEl = document.getElementById('monthly-income');
        const expEl = document.getElementById('monthly-expense');
        if (incEl) {
            incEl.innerHTML = formatMoneyHtml(monthlyIncome);
            fitAmountTextSize(incEl, monthlyIncome, 15, 11);
        }
        if (expEl) {
            expEl.innerHTML = formatMoneyHtml(monthlyExpense);
            fitAmountTextSize(expEl, monthlyExpense, 15, 11);
        }
        const netEl = document.getElementById('monthly-net');
        if (netEl) netEl.innerHTML = formatMoneyHtml(cashFlow);

        const maxFlow = Math.max(monthlyIncome, monthlyExpense, 1);
        if (document.getElementById('flow-income-bar')) document.getElementById('flow-income-bar').style.width = `${(monthlyIncome / maxFlow) * 100}%`;
        if (document.getElementById('flow-expense-bar')) document.getElementById('flow-expense-bar').style.width = `${(monthlyExpense / maxFlow) * 100}%`;

        // Subtítulo Libre seguro hoy en la tarjeta Hero
        const heroSafeEl = document.getElementById('home-hero-safe-daily');
        if (heroSafeEl) {
            if (!heroSafeEl.dataset.bound) {
                heroSafeEl.dataset.bound = '1';
                heroSafeEl.style.cursor = 'pointer';
                heroSafeEl.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (typeof openCashProjectionModal === 'function') openCashProjectionModal();
                });
            }
            if (viewMonthId === currentMonthId) {
                const marginInfo = typeof computeDailyMarginUntilNextPayday === 'function'
                    ? computeDailyMarginUntilNextPayday(currentMonthId, currSnap)
                    : { ...computeSafeToSpendToday(currentMonthId, currSnap), dailyAllowance: 0 };
                if (marginInfo.safeToSpend > 0) {
                    heroSafeEl.textContent = `Libre seguro hoy: ${formatMoney(marginInfo.dailyAllowance)} / día`;
                    heroSafeEl.style.color = 'var(--hero-accent)';
                } else {
                    heroSafeEl.innerHTML = '<span>Libre seguro hoy: $ 0 / día</span><span class="hero-safe-note">Sin margen libre</span>';
                    heroSafeEl.style.color = 'var(--hero-alert, var(--hero-ink))';
                }
            } else if (isFuture) {
                heroSafeEl.textContent = `Proyección estimada · Neto ${formatCompact(cashFlow)}`;
                heroSafeEl.style.color = 'var(--hero-accent)';
            } else {
                heroSafeEl.textContent = `Resultado neto del mes: ${formatMoney(cashFlow)}`;
                heroSafeEl.style.color = 'var(--hero-accent)';
            }
        }

        // Enlace discreto de Cuentas por Cobrar dentro del Hero
        const cxcDashPill = document.getElementById('dash-receivables-pill');
        if (cxcDashPill) {
            const cxcDashTotal = round2(currSnap.cxcTotal || 0);
            if (cxcDashTotal > 0.01) {
                cxcDashPill.classList.remove('hidden');
                const cxcAmtEl = document.getElementById('dash-receivables-pill-amount');
                if (cxcAmtEl) cxcAmtEl.innerHTML = formatMoneyHtml(cxcDashTotal);
                const cxcBadgeEl = document.getElementById('dash-receivables-pill-badge');
                if (cxcBadgeEl && typeof getAllActiveReceivablesSummary === 'function') {
                    const cxcSum = getAllActiveReceivablesSummary({ bals: currentBalances || {} }, currentDate);
                    const nDebtors = (cxcSum?.items || []).length;
                    cxcBadgeEl.textContent = `${nDebtors} deudor${nDebtors === 1 ? '' : 'es'} ›`;
                }
            } else {
                cxcDashPill.classList.add('hidden');
            }
            if (!cxcDashPill.dataset.bound) {
                cxcDashPill.dataset.bound = '1';
                cxcDashPill.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (isDashboardEditMode) return;
                    if (attemptCloseModals() && typeof window.openReceivablesModal === 'function') {
                        window.openReceivablesModal();
                    }
                });
            }
        }
    });

    // 2. GASTOS DE LA SEMANA (LUN-DOM) Y MOVIMIENTOS RECIENTES (TOP 3 MATE)
    safeRenderWidget('weekly-and-recent', 'Semana y Recientes', '#home-weekly-spend-card', () => {
        const dailyExpMap = new Map();
        (financeData.transactions || []).forEach((t) => {
            if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || !isTxClosed(t)) return;
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
            const eff = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, currentDate) : new Date(Number(t.id) || Date.now());
            const iso = toIsoLocal(eff);
            if (t.type === 'expense') {
                dailyExpMap.set(iso, round2((dailyExpMap.get(iso) || 0) + round2(t.amount || 0)));
            } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                dailyExpMap.set(iso, round2((dailyExpMap.get(iso) || 0) - round2(t.amount || 0)));
            }
        });

        const weekStartPref = typeof getWeekStartDay === 'function' ? getWeekStartDay() : 'monday';
        const dayNames = weekStartPref === 'sunday'
            ? ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
            : ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
        const refDay = viewMonthId === currentMonthId
            ? new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate(), 12, 0, 0)
            : new Date(vYrNum, vMoNum, 0, 12, 0, 0);
        const dow = refDay.getDay();
        const offsetFromStart = weekStartPref === 'sunday' ? dow : (dow === 0 ? 6 : dow - 1);
        const weekStartDt = new Date(refDay.getFullYear(), refDay.getMonth(), refDay.getDate() - offsetFromStart, 12, 0, 0);
        const weekEndDt = new Date(weekStartDt.getFullYear(), weekStartDt.getMonth(), weekStartDt.getDate() + 6, 12, 0, 0);

        let weekTotal = 0;
        let maxDayAmt = 0;
        let peakIdx = offsetFromStart;
        const weekDays = dayNames.map((lbl, idx) => {
            const dObj = new Date(weekStartDt.getFullYear(), weekStartDt.getMonth(), weekStartDt.getDate() + idx, 12, 0, 0);
            const iso = toIsoLocal(dObj);
            const amt = Math.max(0, round2(dailyExpMap.get(iso) || 0));
            weekTotal = round2(weekTotal + amt);
            if (amt > maxDayAmt) {
                maxDayAmt = amt;
                peakIdx = idx;
            }
            return { label: lbl, amount: amt, isoDate: iso, isActive: false };
        });

        const selIdx = selectedCalendarDay ? weekDays.findIndex((d) => d.isoDate === selectedCalendarDay) : -1;
        const activeIdx = selIdx !== -1 ? selIdx : (maxDayAmt > 0 ? peakIdx : offsetFromStart);
        if (weekDays[activeIdx]) weekDays[activeIdx].isActive = true;

        let prevWeekTotal = 0;
        for (let p = 1; p <= 7; p++) {
            const pDt = new Date(weekStartDt.getFullYear(), weekStartDt.getMonth(), weekStartDt.getDate() - p, 12, 0, 0);
            prevWeekTotal = round2(prevWeekTotal + Math.max(0, round2(dailyExpMap.get(toIsoLocal(pDt)) || 0)));
        }

        const rangeEl = document.getElementById('home-weekly-range');
        if (rangeEl) {
            const sMo = getShortMonthLabel(weekStartDt).toLowerCase();
            const eMo = getShortMonthLabel(weekEndDt).toLowerCase();
            rangeEl.textContent = weekStartDt.getMonth() === weekEndDt.getMonth()
                ? `${weekStartDt.getDate()}–${weekEndDt.getDate()} ${eMo}`
                : `${weekStartDt.getDate()} ${sMo}–${weekEndDt.getDate()} ${eMo}`;
        }

        const weekTotalEl = document.getElementById('home-weekly-total');
        if (weekTotalEl) weekTotalEl.innerHTML = formatMoneyHtml(weekTotal);

        const weekDeltaEl = document.getElementById('home-weekly-delta-badge');
        if (weekDeltaEl) {
            if (weekTotal <= 0 && prevWeekTotal <= 0) {
                weekDeltaEl.textContent = 'Semana en $0';
                weekDeltaEl.className = 'widget-badge';
            } else if (prevWeekTotal <= 0) {
                weekDeltaEl.textContent = 'Sin sem. anterior';
                weekDeltaEl.className = 'widget-badge neutral';
            } else {
                const pctDiff = Math.round(((weekTotal - prevWeekTotal) / prevWeekTotal) * 100);
                if (pctDiff < 0) {
                    weekDeltaEl.textContent = `↓ ${Math.abs(pctDiff)}% vs. sem. anterior`;
                    weekDeltaEl.className = 'widget-badge good';
                } else if (pctDiff === 0) {
                    weekDeltaEl.textContent = 'Igual a sem. anterior';
                    weekDeltaEl.className = 'widget-badge neutral';
                } else {
                    weekDeltaEl.textContent = `↑ ${pctDiff}% vs. sem. anterior`;
                    weekDeltaEl.className = 'widget-badge warn';
                }
            }
        }

        const barsMount = document.getElementById('home-weekly-bars-mount');
        if (barsMount && window.LumenUI?.renderWeeklyBarsHtml) {
            barsMount.innerHTML = window.LumenUI.renderWeeklyBarsHtml(weekDays);
            if (!barsMount.dataset.bound) {
                barsMount.dataset.bound = '1';
                barsMount.addEventListener('click', (ev) => {
                    const col = ev.target.closest('[data-week-day]');
                    if (!col) return;
                    const dStr = col.getAttribute('data-week-day');
                    if (!dStr) return;
                    selectedCalendarDay = dStr;
                    window.switchMainTab?.('movements');
                    updateDashboard();
                });
            }
        }

        // Movimientos recientes (Top 3 del periodo con iconos mate por categoría/cuenta)
        const viewAllBtn = document.getElementById('home-view-all-tx-btn');
        if (viewAllBtn && !viewAllBtn.dataset.bound) {
            viewAllBtn.dataset.bound = '1';
            viewAllBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                window.switchMainTab?.('movements');
            });
        }

        const recentListEl = document.getElementById('home-recent-tx-list');
        if (recentListEl && window.LumenUI?.buildTransactionRowHtml) {
            const recentTxs = (financeData.transactions || [])
                .filter((t) => t && !t.isDeleted && !t.isAdjustment && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === viewMonthId)
                .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))
                .slice(0, 3);

            if (recentTxs.length === 0) {
                recentListEl.innerHTML = '<div class="extra-widget-empty">Aún no hay movimientos registrados en este periodo.</div>';
            } else {
                recentListEl.innerHTML = recentTxs.map((tx) => {
                    const tone = tx.type === 'income' ? 'inc' : (tx.type === 'transfer' ? 'trf' : 'exp');
                    const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(tx, currentDate) : new Date(Number(tx.id) || Date.now());
                    const shortDt = `${effDt.getDate()} ${getShortMonthLabel(effDt).toLowerCase()}`;

                    let iconName = 'receipt';
                    let entityRef = null;
                    let catLabel = '';

                    if (tx.type === 'transfer') {
                        iconName = 'transfer';
                        const destAcc = getAccountObj(tx.toAccount || tx.account);
                        entityRef = destAcc;
                        catLabel = 'Transferencia';
                    } else {
                        const catList = financeData.categories?.[tx.type] || [];
                        const catObj = catList.find((c) => c && c.name === tx.category) || null;
                        entityRef = catObj;
                        iconName = catObj?.icon || (typeof inferCategoryIcon === 'function' ? inferCategoryIcon(tx.category || '', tx.type) : 'receipt');
                        catLabel = cleanCatName(tx.subcategory && tx.subcategory !== 'General' ? tx.subcategory : (tx.category || 'General'));
                    }

                    const rawTitle = stripLeadingEmoji(tx.description || catLabel || 'Movimiento');
                    const absAmt = Math.abs(round2(tx.amount || 0));
                    const amtHtml = tone === 'inc'
                        ? `+${formatMoneyHtml(absAmt)}`
                        : (tone === 'exp' ? `-${formatMoneyHtml(absAmt)}` : formatMoneyHtml(absAmt));

                    return window.LumenUI.buildTransactionRowHtml({
                        txId: tx.id,
                        title: rawTitle,
                        subtitle: `${catLabel} · ${shortDt}`,
                        amountHtml: amtHtml,
                        tone,
                        iconName,
                        entityColor: entityRef,
                        fallbackKey: catLabel || rawTitle,
                        isPending: !isTxClosed(tx)
                    });
                }).join('');
            }
        }
    });

    safeRenderWidget('accounts-breakdown', 'Resumen de Cuentas', null, () => {
        let positiveAssetTotal = 0;
        financeData.customAccounts.forEach(acc => {
            const b = round2(currentBalances[acc.id] || 0);
            if (acc.category === 'asset' && b > 0) positiveAssetTotal = round2(positiveAssetTotal + b);
        });

        let emptyDemoBanner = document.getElementById('dashboard-empty-demo-banner');
        if (financeData.transactions.length === 0 && !financeData.isDemoMode) {
            if (!emptyDemoBanner) {
                const dashContainer = document.getElementById('dashboard-widgets-container');
                emptyDemoBanner = document.createElement('div');
                emptyDemoBanner.id = 'dashboard-empty-demo-banner';
                emptyDemoBanner.className = 'card';
                emptyDemoBanner.style.textAlign = 'center';
                emptyDemoBanner.innerHTML = `
                    <strong style="color:var(--text-main); font-size:0.9375rem; display:block; margin-bottom:5px;">Tu tablero está en blanco</strong>
                    <small style="color:var(--text-muted); font-size:0.7812rem; display:block; margin-bottom:14px;">Registra tu primer movimiento con <b>+ Añadir</b> o carga datos de prueba para explorar Lumen.</small>
                    <button type="button" id="btn-dash-load-demo" class="btn btn-primary" style="width:100%;">Poblar con datos de prueba</button>
                `;
                dashContainer?.insertBefore(emptyDemoBanner, dashContainer.firstChild);

                emptyDemoBanner.querySelector('#btn-dash-load-demo')?.addEventListener('click', () => {
                    if (typeof applyDemoData === 'function') {
                        applyDemoData();
                        emptyDemoBanner.remove();
                        renderAccountSelects();
                        renderCategoryOptions('expense');
                        syncUserUI();
                        updateDashboard();
                    }
                });
            }
        } else if (emptyDemoBanner) {
            emptyDemoBanner.remove();
        }

        if (typeof renderAccountsBreakdown === 'function') renderAccountsBreakdown(currentBalances, positiveAssetTotal);
    });

    // 3. METAS DE AHORRO
    safeRenderWidget('savings-goals', 'Metas de Ahorro', '[data-widget-id="savings-goals"]', () => {
        let totalPocketsGoal = 0;
        financeData.pockets.forEach(p => {
            totalPocketsGoal = round2(totalPocketsGoal + round2(p.goal ? p.goal : 0));
        });
        const totalSavedPockets = round2(currSnap ? (currSnap.allPocketsTotal || currSnap.pocketsTotal || 0) : 0);
        let pocketsPct = 0;
        if (totalPocketsGoal > 0) pocketsPct = Math.min(100, Math.round((totalSavedPockets / totalPocketsGoal) * 100));
        else if (totalSavedPockets > 0) pocketsPct = 100;

        if (document.getElementById('pockets-ring-pct')) document.getElementById('pockets-ring-pct').textContent = `${pocketsPct}%`;
        if (document.getElementById('pockets-saved-total')) {
            document.getElementById('pockets-saved-total').textContent = `${formatCompact(totalSavedPockets)} de ${formatCompact(totalPocketsGoal)}`;
        }
        const goalsCircle = document.getElementById('pockets-ring-progress');
        if (goalsCircle) {
            goalsCircle.style.stroke = 'var(--sem-savings)';
            const visualPct = totalSavedPockets > 0 ? Math.max(2, pocketsPct) : 0;
            goalsCircle.style.strokeDashoffset = String(251.2 - (251.2 * visualPct / 100));
        }
    });

    // 3.5 SALUD FINANCIERA
    window._lumenDashSnapCache = { monthId: viewMonthId, snap: currSnap };
    window._lumenDashHealthCache = null;
    safeRenderWidget('financial-health', 'Salud Financiera', '[data-widget-id="financial-health"]', () => {
        if (!isDashboardEditMode && typeof isDashboardWidgetEnabled === 'function' && !isDashboardWidgetEnabled('financial-health')) return;
        const healthData = calculateFinancialHealth(viewMonthId, currSnap);
        window._lumenDashHealthCache = { monthId: viewMonthId, data: healthData };
        const hScoreEl = document.getElementById('health-score-val');
        const hBadgeEl = document.getElementById('health-score-badge');
        const hCircleEl = document.getElementById('health-ring-progress');
        const hBarFill = document.getElementById('dash-health-bar-fill');

        if (hScoreEl && hBadgeEl) {
            if (healthData.isNeutral) {
                hScoreEl.textContent = '--';
                hBadgeEl.className = 'widget-badge neutral';
                hBadgeEl.textContent = 'Faltan datos';
                if (hCircleEl) hCircleEl.style.strokeDashoffset = '251.2';
                if (hBarFill) hBarFill.style.width = '0%';
            } else {
                const gScore = Math.max(0, Math.min(100, Math.round(healthData.scores.global || 0)));
                hScoreEl.textContent = String(gScore);
                const toneColor = gScore >= 80 ? 'var(--sem-income)' : (gScore >= 50 ? 'var(--sem-alert)' : 'var(--sem-danger)');
                if (hCircleEl) {
                    hCircleEl.style.stroke = toneColor;
                    hCircleEl.style.strokeDashoffset = String(251.2 - (251.2 * Math.max(2, gScore) / 100));
                }
                if (hBarFill) {
                    hBarFill.style.width = `${gScore}%`;
                    hBarFill.style.backgroundColor = toneColor;
                }
                if (gScore >= 80) { hBadgeEl.className = 'widget-badge good'; hBadgeEl.textContent = 'Excelente'; }
                else if (gScore >= 50) { hBadgeEl.className = 'widget-badge warn'; hBadgeEl.textContent = 'Aceptable'; }
                else { hBadgeEl.className = 'widget-badge danger'; hBadgeEl.textContent = 'En riesgo'; }
            }
        }
    });

    // 4. PRESUPUESTO DEL MES (VISTA PREVIA EN RESUMEN)
    safeRenderWidget('budget-preview', 'Presupuesto de Gastos', '[data-widget-id="budget-preview"]', () => {
        const [bYear, bMonthNum] = viewMonthId.split('-').map(Number);
        let globalLimit = 0, totalSpentExp = 0, totalRefundExpDash = 0;
        financeData.categories.expense.forEach(c => {
            if (!c || c.isArchived) return;
            globalLimit = round2(globalLimit + getCategoryLimitForMonth(c, bMonthNum - 1, bYear));
        });
        financeData.transactions.forEach(t => {
            if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion') || t.isTripIsolated || getTxMonthId(t) !== viewMonthId || t.isAdjustment || !isTxClosed(t)) return;
            if (t.type === 'expense') {
                if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
                totalSpentExp = round2(totalSpentExp + round2(t.amount));
            } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                totalRefundExpDash = round2(totalRefundExpDash + round2(t.amount));
            }
        });
        totalSpentExp = Math.max(0, round2(totalSpentExp - totalRefundExpDash));

        const budgetPct = globalLimit > 0 ? Math.min(100, (totalSpentExp / globalLimit) * 100) : 0;
        const bFill = document.getElementById('dash-budget-fill');
        const bBadge = document.getElementById('dash-budget-badge');
        const bPace = document.getElementById('dash-budget-pace-marker');

        if (document.getElementById('dash-budget-spent-text')) {
            document.getElementById('dash-budget-spent-text').textContent = `Gastado: ${formatMoney(totalSpentExp)}`;
        }
        if (document.getElementById('dash-budget-rem-text')) {
            const remBudget = Math.max(0, round2(globalLimit - totalSpentExp));
            document.getElementById('dash-budget-rem-text').textContent = `Disponible: ${formatMoney(remBudget)}`;
        }

        if (bFill) {
            if (globalLimit > 0) {
                bFill.style.backgroundColor = budgetPct > 90 ? 'var(--sem-danger)' : (budgetPct > 75 ? 'var(--sem-alert)' : 'var(--sem-savings)');
                bFill.style.width = `${budgetPct}%`;
                const rawDiff = round2(globalLimit - totalSpentExp);
                const mDays = new Date(bYear, bMonthNum, 0).getDate();
                if (bBadge) {
                    if (rawDiff >= 0) {
                        bBadge.textContent = `${Math.round(budgetPct)}% usado`;
                        bBadge.className = rawDiff === 0 ? 'widget-badge warn' : 'widget-badge good';
                    } else {
                        bBadge.textContent = `Excedido ${formatCompact(Math.abs(rawDiff))}`;
                        bBadge.className = 'widget-badge danger';
                    }
                }
                if (bPace) {
                    bPace.classList.remove('hidden');
                    const todayPos = viewMonthId === currentMonthId ? Math.min(100, (currentDate.getDate() / mDays) * 100) : 100;
                    bPace.style.left = `${todayPos}%`;
                }
            } else {
                bFill.style.width = '0%';
                if (bPace) bPace.classList.add('hidden');
                if (bBadge) { bBadge.textContent = 'Sin definir'; bBadge.className = 'widget-badge neutral'; }
            }
        }
    });

    // 5. ALERTAS, CALENDARIO, HOJA DE BALANCE Y TARJETAS/PRÉSTAMOS
    safeRenderWidget('smart-alerts', 'Alertas Inteligentes', null, () => renderSmartAlerts(viewMonthId, currSnap));
    let dailyPulseRendered = false;
    safeRenderWidget('daily-pulse', 'Pulso del Día', '#lumen-daily-pulse', () => {
        const pulseHost = document.getElementById('lumen-daily-pulse');
        if (typeof window.isLumiPrefEnabled === 'function' && !window.isLumiPrefEnabled('dailyPulse')) {
            if (pulseHost) {
                pulseHost.innerHTML = '';
                pulseHost.classList.add('hidden');
            }
            window._lumenPulseBellSignals = [];
            window.syncNotificationBellBadge?.();
            return;
        }
        if (typeof renderDailyPulse === 'function') {
            dailyPulseRendered = Boolean(renderDailyPulse(viewMonthId, currSnap));
            if (pulseHost && (pulseHost.querySelector('.is-calm') || document.querySelector('#ios-alerts-container .urgent-alerts-strip'))) {
                pulseHost.classList.add('hidden');
            }
        }
    });
    safeRenderWidget('unassigned-surplus', 'Sobrante mensual', null, () => {
        const surplusInBell = Array.isArray(window._lumenPulseBellSignals)
            && window._lumenPulseBellSignals.some(s => s && s.kind === 'unassigned_surplus');
        if (dailyPulseRendered || surplusInBell) {
            document.getElementById('unassigned-surplus-banner')?.remove();
        } else if (typeof renderUnassignedSurplusBanner === 'function') {
            renderUnassignedSurplusBanner(viewMonthId);
        }
    });
    safeRenderWidget('upcoming-7d', 'Próximos 7 Días', '[data-widget-id="upcoming-7d"]', () => {
        if (typeof renderUpcoming7DaysWidget === 'function') renderUpcoming7DaysWidget(viewMonthId);
    });
    safeRenderWidget('calendar', 'Calendario', '#quick-calendar-popover', () => {
        const qPop = document.getElementById('quick-calendar-popover');
        if (qPop && qPop.classList.contains('hidden')) {
            qPop.dataset.needsRender = '1';
            const clearBtn = document.getElementById('clear-day-filter-btn');
            if (clearBtn) clearBtn.classList.toggle('hidden', !selectedCalendarDay);
            return;
        }
        if (qPop) qPop.dataset.needsRender = '0';
        renderCalendar(viewDate, 'calendar-days-grid');
    });
    safeRenderWidget('balance-sheet', 'Hoja de Balance', '[data-widget-id="balance-sheet"]', () => renderBalanceSheet(currentBalances, currSnap.netWorth, currSnap));
    safeRenderWidget('credit-cards', 'Tarjetas de Crédito', '#dashboard-cards-widget', () => renderDashboardCardsSummary(currentBalances));
    safeRenderWidget('debts-summary', 'Préstamos Vigentes', '#dashboard-debts-widget', () => renderDashboardDebtsSummary(currentBalances));

    window._latestAnalyticsRenderState = {
        viewDate: new Date(viewDate),
        prevDate,
        viewMonthId,
        currSnap,
        monthlyExpense
    };
    window.renderAllAnalyticsCharts = () => {
        const st = window._latestAnalyticsRenderState;
        if (!st) return;
        window._analyticsNeedsRender = false;
        const pSnap = computeBalancesUpTo(getMonthId(st.prevDate));
        safeRenderWidget('analytics-networth', 'Evolución Patrimonial', '[data-analytics-id="analytics-networth"]', () => renderNetWorthChart(st.viewDate, st.prevDate, pSnap, st.currSnap));
        safeRenderWidget('analytics-cashflow', 'Flujo Comparativo', '[data-analytics-id="analytics-cashflow"]', () => renderCashFlowChart(st.viewDate, st.prevDate));
        safeRenderWidget('analytics-daily', 'Ritmo Diario', '[data-analytics-id="analytics-daily"]', () => renderDailySummary());
        safeRenderWidget('analytics-donut', 'Distribución de Gastos', '[data-analytics-id="analytics-donut"]', () => renderBudgetDonut(st.viewMonthId, st.monthlyExpense));
        safeRenderWidget('analytics-balancesheet', 'Balance Comparativo', '[data-analytics-id="analytics-balancesheet"]', () => renderAnalyticsBalanceSheet(currentBalances, st.currSnap.netWorth, st.currSnap));
        safeRenderWidget('analytics-tags', 'Proyectos y Etiquetas', '[data-analytics-id="analytics-tags"]', () => { if (typeof renderAnalyticsTagsCard === 'function') renderAnalyticsTagsCard(); });
        safeRenderWidget('analytics-ant', 'Gastos Hormiga', '[data-analytics-id="analytics-ant"]', () => { if (typeof renderAnalyticsAntExpensesCard === 'function') renderAnalyticsAntExpensesCard(); });
    };

    const analyticsModalEl = document.getElementById('analytics-modal');
    if (analyticsModalEl && !analyticsModalEl.dataset.lazyAnalyticsBound) {
        analyticsModalEl.dataset.lazyAnalyticsBound = '1';
        new MutationObserver(() => {
            if (!analyticsModalEl.classList.contains('hidden') && window._analyticsNeedsRender) {
                requestAnimationFrame(() => window.renderAllAnalyticsCharts?.());
            }
        }).observe(analyticsModalEl, { attributes: true, attributeFilter: ['class'] });
    }

    if (analyticsModalEl && !analyticsModalEl.classList.contains('hidden')) {
        window.renderAllAnalyticsCharts();
    } else {
        window._analyticsNeedsRender = true;
    }

    // 6. HISTORIAL, PRESUPUESTO ACTIVO Y NOTIFICACIONES LOCALES
    safeRenderWidget('history-list', 'Movimientos del Mes', '[data-widget-id="history-list"]', () => renderTransactionHistory(viewMonthId, currSnap, projectionData));
    if (!isFuture) {
        document.getElementById('projection-summary-box')?.classList.add('hidden');
    }
    if (activeMainTab === 'budget' && typeof renderBudgetView === 'function') {
        safeRenderWidget('budget-view', 'Presupuesto', '#budget-categories-list', () => renderBudgetView());
    }
    safeRenderWidget('trip-banner', 'Modo Viaje', null, () => { if (typeof renderTripModeBanner === 'function') renderTripModeBanner(); });
    safeRenderWidget('native-notifs', 'Notificaciones', null, () => { if (typeof window.syncNativeLocalNotifications === 'function') window.syncNativeLocalNotifications(); });
};

let calendarHeatmapMode = 'variable'; // 'variable' | 'total'
let superCalViewMode = 'heat'; // 'heat' | 'flow' | 'balance'
let superCalScope = 'liquidity'; // 'liquidity' | 'cards'
let superCalInspectedDay = null;

const formatSuperCalMicro = (rawVal, withSign = false) => {
    if (isPrivacyMode || localStorage.getItem('myFinancesPrivacyMode') === 'true') return '•••';
    const val = round2(rawVal || 0);
    if (Math.abs(val) < 0.5) return '0';
    const abs = Math.abs(val);
    let txt = '';
    if (abs >= 1000000) {
        const dec = abs >= 10000000 ? 1 : 2;
        txt = `${(abs / 1000000).toFixed(dec).replace(/\.?0+$/, '').replace('.', ',')}M`;
    } else if (abs >= 1000) {
        txt = `${Math.round(abs / 1000)}k`;
    } else {
        txt = String(Math.round(abs));
    }
    const prefix = val < 0 ? '−' : (withSign && val > 0 ? '+' : '');
    return `${prefix}${txt}`;
};

const syncWeekStartPreferenceUI = () => {
    const sel = document.getElementById('pref-week-start-day');
    const wk = typeof getWeekStartDay === 'function' ? getWeekStartDay() : 'monday';
    if (sel) {
        sel.value = wk;
        const trigTxt = document.querySelector('#bento-trigger-pref-week-start-day .bento-trigger-text');
        const chosenOpt = Array.from(sel.options).find(o => o.value === wk);
        if (trigTxt && chosenOpt) trigTxt.textContent = chosenOpt.textContent;
    }
    const wkRow = document.getElementById('calendar-weekdays-row');
    if (wkRow) {
        const names = wk === 'sunday'
            ? ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
            : ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
        wkRow.innerHTML = names.map(n => `<span>${n}</span>`).join('');
    }
};

const renderCalendar = (baseDate, containerId) => {
    const grid = document.getElementById(containerId);
    if (!grid) return;
    grid.innerHTML = '';

    syncWeekStartPreferenceUI();

    const allowCalBasic = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('calendar_basic');
    const allowCalProj = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('calendar_projected_balance');

    if (!allowCalBasic) {
        superCalViewMode = 'heat';
        superCalScope = 'liquidity';
    } else if (!allowCalProj) {
        if (superCalViewMode === 'balance') superCalViewMode = 'flow';
        superCalScope = 'liquidity';
    }

    const qToolbar = document.querySelector('#quick-calendar-popover .super-cal-toolbar');
    if (qToolbar) qToolbar.setAttribute('data-min-mode', 'intermediate');
    document.querySelector('#super-cal-mode-tabs [data-cal-view="balance"]')?.setAttribute('data-min-mode', 'expert');
    document.getElementById('super-cal-scope-wrap')?.setAttribute('data-min-mode', 'expert');
    document.getElementById('open-full-cal-from-pop-btn')?.setAttribute('data-min-mode', 'intermediate');

    const isHeat = superCalViewMode === 'heat';
    const isFlow = superCalViewMode === 'flow';
    const isBal = superCalViewMode === 'balance';
    const isCardsScope = superCalScope === 'cards';
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const privOn = isPrivacyMode || localStorage.getItem('myFinancesPrivacyMode') === 'true';

    grid.classList.toggle('is-dense-metrics', !isHeat);

    document.querySelectorAll('#super-cal-mode-tabs .super-cal-tab').forEach(btn => {
        const active = btn.getAttribute('data-cal-view') === superCalViewMode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    const scopeWrap = document.getElementById('super-cal-scope-wrap');
    if (scopeWrap) {
        scopeWrap.classList.toggle('hidden', isHeat);
        scopeWrap.querySelectorAll('.super-cal-scope-btn').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-cal-scope') === superCalScope);
        });
    }

    const matrix = typeof computeCalendarMonthMatrix === 'function'
        ? computeCalendarMonthMatrix(baseDate, { scope: superCalScope, heatSubMode: calendarHeatmapMode })
        : null;

    if (!matrix || matrix.status === 'locked') {
        document.getElementById('calendar-heatmap-footer')?.classList.add('hidden');
        document.getElementById('super-cal-eom-strip')?.classList.add('hidden');
        document.getElementById('super-cal-day-agenda')?.classList.add('hidden');
        document.getElementById('super-cal-empty-guide')?.classList.add('hidden');
        return;
    }

    const { offset, days, avgDailySpend, zeroSpendDays, maxElapsedDay } = matrix;
    const viewMonthPrefix = `${matrix.year}-${String(matrix.month + 1).padStart(2, '0')}-`;

    let activeInspectStr = null;
    if (!isHeat) {
        if (superCalInspectedDay && superCalInspectedDay.startsWith(viewMonthPrefix)) {
            activeInspectStr = superCalInspectedDay;
        } else if (selectedCalendarDay && selectedCalendarDay.startsWith(viewMonthPrefix)) {
            activeInspectStr = selectedCalendarDay;
        } else if (!isCardsScope && matrix.lowestDateStr && matrix.lowestDateStr.startsWith(viewMonthPrefix)) {
            activeInspectStr = matrix.lowestDateStr;
        } else {
            const todayCell = days.find(d => d.isToday && d.agenda && d.agenda.length > 0);
            if (todayCell) activeInspectStr = todayCell.dStr;
        }
    }

    const emptyGuideEl = document.getElementById('super-cal-empty-guide');
    if (emptyGuideEl) {
        emptyGuideEl.classList.toggle('hidden', isHeat || Boolean(matrix.hasProjectionDrivers));
    }

    for (let i = 0; i < offset; i++) {
        const blank = document.createElement('div');
        blank.className = 'cal-day empty';
        grid.appendChild(blank);
    }

    days.forEach((d) => {
        const { day, dStr, act, daySpend, heatClass, isToday } = d;
        const isSelected = isHeat ? (selectedCalendarDay === dStr) : (activeInspectStr === dStr);
        const lowCls = (!isHeat && !isCardsScope && d.isLowestDay)
            ? `is-lowest-day ${d.displayBalance < 0 ? 'is-negative-bal' : ''}`
            : '';
        const classes = `cal-day ${isHeat ? (heatClass || '') : lowCls} ${isToday ? 'today' : ''} ${isSelected ? 'selected' : ''}`.trim();

        const cell = document.createElement('div');
        cell.className = classes;

        if (isHeat) {
            let dots = '';
            if (act) {
                if (act.inc) dots += `<span class="cal-dot positive-bg"></span>`;
                if (act.exp) dots += `<span class="cal-dot negative-bg"></span>`;
                if (act.pend) dots += `<span class="cal-dot" style="background:#f59e0b;"></span>`;
                if (act.trf && !act.pend) dots += `<span class="cal-dot" style="background:var(--accent);"></span>`;
            }
            if (!privOn && daySpend > 0) {
                cell.title = `${day}/${baseDate.getMonth() + 1}: ${formatMoney(daySpend)}`;
            }
            cell.innerHTML = `<span>${day}</span><div class="cal-dots">${dots}</div>`;
            cell.addEventListener('click', () => {
                selectedCalendarDay = (selectedCalendarDay === dStr) ? null : dStr;
                forceCloseAllModals();
                if (selectedCalendarDay) window.switchMainTab?.('movements');
                updateDashboard();
            });
        } else {
            let cycleTagHtml = '';
            if (isCardsScope) {
                if (Array.isArray(d.payCards) && d.payCards.length > 0) {
                    cycleTagHtml = `<span class="cal-card-cycle-tag is-pay"></span>`;
                } else if (Array.isArray(d.cutCards) && d.cutCards.length > 0) {
                    cycleTagHtml = `<span class="cal-card-cycle-tag is-cut"></span>`;
                }
            }

            let microHtml = `<span class="cal-day-micro">&nbsp;</span>`;
            if (isFlow) {
                if (d.hasFlow) {
                    const signedVal = isCardsScope ? round2(d.flowOut - d.flowIn) : d.flowNet;
                    const toneCls = isCardsScope
                        ? (signedVal > 0 ? 'is-neg' : (signedVal < 0 ? 'is-pos' : ''))
                        : (signedVal > 0 ? 'is-pos' : (signedVal < 0 ? 'is-neg' : ''));
                    microHtml = `<span class="cal-day-micro ${toneCls} privacy-sensitive">${esc(formatSuperCalMicro(signedVal, true))}</span>`;
                }
            } else if (isBal) {
                const balVal = d.displayBalance;
                const balTone = isCardsScope
                    ? (balVal > 0 ? 'is-neg' : '')
                    : (balVal < 0 ? 'is-neg' : (d.isLowestDay ? 'is-warn' : ''));
                microHtml = `<span class="cal-day-micro ${balTone} privacy-sensitive">${esc(formatSuperCalMicro(balVal, false))}</span>`;
            }

            if (!privOn) {
                const tipParts = [`${day}/${baseDate.getMonth() + 1}`];
                if (isCardsScope && d.cutCards?.length) tipParts.push(`Corte: ${d.cutCards.join(', ')}`);
                if (isCardsScope && d.payCards?.length) tipParts.push(`Pago: ${d.payCards.join(', ')}`);
                tipParts.push(`${isCardsScope ? 'Deuda TC' : 'Liquidez'}: ${formatMoney(d.displayBalance)}`);
                cell.title = tipParts.join(' · ');
            }

            cell.innerHTML = `${cycleTagHtml}<span class="cal-day-num">${day}</span>${microHtml}`;
            cell.addEventListener('click', (e) => {
                e.stopPropagation();
                superCalInspectedDay = (superCalInspectedDay === dStr) ? null : dStr;
                renderCalendar(baseDate, containerId);
            });
        }

        grid.appendChild(cell);
    });

    // Leyenda inferior dinámica según modo
    const legendDotsRow = document.getElementById('cal-legend-dots-row');
    if (legendDotsRow) {
        if (isHeat) {
            legendDotsRow.innerHTML = `
                <span><i class="dot positive-bg"></i>Ingreso</span>
                <span><i class="dot negative-bg"></i>Gasto</span>
                <span><i class="dot" style="background:var(--sem-alert);"></i>Pendiente</span>
            `;
        } else if (isCardsScope) {
            legendDotsRow.innerHTML = `
                <span><i class="dot" style="background:var(--accent);"></i>Día de corte</span>
                <span><i class="dot" style="background:var(--sem-alert);"></i>Día de pago</span>
            `;
        } else {
            legendDotsRow.innerHTML = `
                <span><i class="dot positive-bg"></i>Entrada</span>
                <span><i class="dot negative-bg"></i>Salida</span>
                <span><i class="dot" style="background:var(--sem-alert);"></i>Día apretado</span>
            `;
        }
    }

    // Pie de Mapa de Calor (solo visible en modo Calor)
    let footerEl = document.getElementById('calendar-heatmap-footer');
    if (!footerEl && grid) {
        footerEl = document.createElement('div');
        footerEl.id = 'calendar-heatmap-footer';
        footerEl.className = 'cal-heatmap-footer';
        grid.insertAdjacentElement('afterend', footerEl);
    }
    if (footerEl) {
        footerEl.classList.toggle('hidden', !isHeat);
        if (isHeat) {
            const isVarMode = calendarHeatmapMode === 'variable';
            const modeLabel = isVarMode ? 'Solo variable' : 'Gasto total';
            const tooltipText = isVarMode
                ? '<b>Solo Variable:</b> Mide tu intensidad de gasto diario ignorando gastos fijos marcados en tu presupuesto y viajes. (Mide tus hábitos/fugas)'
                : '<b>Gasto Total:</b> Incluye todo: fijos, suscripciones, compras y viajes. (Mide el impacto real en tu bolsillo)';
            const zeroText = maxElapsedDay > 0 ? `<b class="positive">${zeroSpendDays}d</b> sin gasto` : 'Mes futuro';

            footerEl.innerHTML = `
                <div class="cal-heatmap-row">
                    <div class="cal-heat-scale">
                        <span class="cal-heat-item"><i class="cal-heat-swatch zero"></i>Sin gasto</span>
                        <span class="cal-heat-item"><i class="cal-heat-swatch low"></i>Bajo</span>
                        <span class="cal-heat-item"><i class="cal-heat-swatch med"></i>Medio</span>
                        <span class="cal-heat-item"><i class="cal-heat-swatch high"></i>Alto</span>
                    </div>
                    <div style="display:flex; align-items:center;">
                        <button type="button" id="toggle-cal-heat-mode" class="mini-action-btn" style="font-size:0.625rem; padding:2px 8px;">${modeLabel}</button>
                        <span class="cal-heat-info-icon" id="info-cal-heat-mode">i
                            <span class="cal-heat-tooltip">${tooltipText}</span>
                        </span>
                    </div>
                </div>
                <div class="cal-heatmap-row">
                    <span>${zeroText}</span>
                    <span>Prom. día activo: <b class="privacy-sensitive" style="color:var(--text-main);">${formatCompact(avgDailySpend)}</b></span>
                </div>
            `;

            footerEl.querySelector('#toggle-cal-heat-mode')?.addEventListener('click', (e) => {
                e.stopPropagation();
                calendarHeatmapMode = calendarHeatmapMode === 'variable' ? 'total' : 'variable';
                renderCalendar(baseDate, containerId);
            });

            footerEl.querySelector('#info-cal-heat-mode')?.addEventListener('click', (e) => {
                e.stopPropagation();
                const icon = e.currentTarget;
                const wasActive = icon.classList.contains('active');
                document.querySelectorAll('.cal-heat-info-icon').forEach(el => el.classList.remove('active'));
                if (!wasActive) icon.classList.add('active');
            });

            grid.parentNode?.addEventListener('click', () => {
                document.querySelectorAll('.cal-heat-info-icon').forEach(el => el.classList.remove('active'));
            }, { once: true });
        }
    }

    // Barra Bento de cierre proyectado al final del mes (Flujo y Saldo)
    const eomStrip = document.getElementById('super-cal-eom-strip');
    if (eomStrip) {
        eomStrip.classList.toggle('hidden', isHeat);
        if (!isHeat) {
            const endDt = new Date(matrix.year, matrix.month, matrix.daysInMonth);
            const endLbl = `${matrix.daysInMonth} ${getShortMonthLabel(endDt).toLowerCase()}.`;
            let lowestPillHtml = '';

            if (!isCardsScope && matrix.lowestDateStr) {
                const [ly, lm, ld] = matrix.lowestDateStr.split('-').map(Number);
                const lowDt = new Date(ly, lm - 1, ld);
                const lowLbl = `${ld} ${getShortMonthLabel(lowDt).toLowerCase()}.`;
                const isDanger = matrix.lowestBalance < 0;
                lowestPillHtml = `
                    <div class="super-cal-lowest-pill ${isDanger ? 'is-danger' : ''}" data-min-mode="expert" data-jump-lowest="${escA(matrix.lowestDateStr)}" title="Toca para ver qué pagos ocurren ese día">
                        <span>Día más apretado · <b>${esc(lowLbl)}</b></span>
                        <strong class="${isDanger ? 'negative' : ''} privacy-sensitive">${formatMoneyHtml(matrix.lowestBalance)}</strong>
                    </div>
                `;
            }

            eomStrip.innerHTML = `
                <div class="super-cal-eom-grid">
                    <div class="super-cal-eom-col">
                        <small>Cierre al</small>
                        <strong>${esc(endLbl)}</strong>
                    </div>
                    <div class="super-cal-eom-col is-right">
                        <small>Liquidez</small>
                        <strong class="${matrix.endOfMonthLiquid >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoneyHtml(matrix.endOfMonthLiquid)}</strong>
                    </div>
                    <div class="super-cal-eom-col is-right">
                        <small>Tarjetas</small>
                        <strong class="${matrix.endOfMonthCards > 0 ? 'negative' : ''} privacy-sensitive">${formatMoneyHtml(matrix.endOfMonthCards)}</strong>
                    </div>
                </div>
                ${lowestPillHtml}
            `;

            eomStrip.querySelector('[data-jump-lowest]')?.addEventListener('click', (e) => {
                e.stopPropagation();
                superCalInspectedDay = e.currentTarget.getAttribute('data-jump-lowest');
                renderCalendar(baseDate, containerId);
            });
        }
    }

    // Mini-agenda del día seleccionado con estado (Pagado / Próximo) y saldo resultante
    const agendaBox = document.getElementById('super-cal-day-agenda');
    if (agendaBox) {
        const inspectedObj = !isHeat && activeInspectStr
            ? days.find(d => d.dStr === activeInspectStr)
            : null;

        if (!inspectedObj) {
            agendaBox.classList.add('hidden');
            agendaBox.innerHTML = '';
        } else {
            agendaBox.classList.remove('hidden');
            const [ay, am, ad] = inspectedObj.dStr.split('-').map(Number);
            const agDate = new Date(ay, am - 1, ad);
            const agDateLbl = `${ad} ${getShortMonthLabel(agDate).toLowerCase()}.`;
            const items = inspectedObj.agenda || [];
            const paidCount = items.filter(i => i.status === 'paid').length;
            const upCount = items.length - paidCount;
            const summaryTag = items.length === 0
                ? 'Sin movimientos'
                : [paidCount > 0 ? `Pagado · ${paidCount}` : '', upCount > 0 ? `Próximo · ${upCount}` : ''].filter(Boolean).join(' - ');

            const rowsHtml = items.length === 0
                ? `<div style="font-size:0.6875rem; color:var(--text-muted); padding:4px 2px;">Sin cargos ni entradas en esta fecha. ${isCardsScope ? 'Deuda TC' : 'Saldo'} al cierre: <b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(inspectedObj.displayBalance)}</b></div>`
                : `<div class="super-cal-agenda-list">
                    ${items.map(it => {
                        const delta = isCardsScope ? it.cardDelta : it.liqDelta;
                        const isPositiveMove = isCardsScope ? (delta < 0) : (delta > 0);
                        const signChar = isCardsScope
                            ? (delta > 0 ? '+' : '−')
                            : (delta >= 0 ? '+' : '−');
                        const statusPill = it.status === 'paid'
                            ? `<span class="widget-badge good" style="font-size:0.5625rem; padding:1px 5px;">Pagado</span>`
                            : `<span class="widget-badge warn" style="font-size:0.5625rem; padding:1px 5px;">Próximo</span>`;
                        const afterPrefix = isCardsScope ? 'Deuda:' : 'Queda:';
                        return `
                            <div class="super-cal-agenda-row">
                                <div class="super-cal-agenda-left">
                                    <span class="super-cal-agenda-title">${esc(it.label)}</span>
                                    <span class="super-cal-agenda-sub">
                                        ${statusPill}
                                        ${it.accountName ? `<span>${esc(it.accountName)}</span>` : ''}
                                    </span>
                                </div>
                                <div class="super-cal-agenda-right">
                                    <span class="super-cal-agenda-amt ${isPositiveMove ? 'positive' : 'negative'} privacy-sensitive">${signChar}${formatMoneyHtml(it.amount)}</span>
                                    <span class="super-cal-agenda-after privacy-sensitive">${afterPrefix} ${formatMoney(it.balanceAfter)}</span>
                                </div>
                            </div>
                        `;
                    }).join('')}
                   </div>`;

            agendaBox.innerHTML = `
                <div class="super-cal-agenda-head">
                    <strong>${esc(agDateLbl)} <span style="font-weight:600; color:var(--text-muted);">· ${esc(summaryTag)}</span></strong>
                    <button type="button" id="btn-super-cal-open-day-movs" class="mini-action-btn" style="font-size:0.625rem; padding:3px 8px; color:var(--accent); font-weight:800;">Movimientos ›</button>
                </div>
                ${rowsHtml}
            `;

            agendaBox.querySelector('#btn-super-cal-open-day-movs')?.addEventListener('click', (e) => {
                e.stopPropagation();
                selectedCalendarDay = inspectedObj.dStr;
                forceCloseAllModals();
                document.getElementById('quick-calendar-popover')?.classList.add('hidden');
                window.switchMainTab?.('movements');
                updateDashboard();
            });
        }
    }

    const clearBtn = document.getElementById('clear-day-filter-btn');
    if (clearBtn) { if (selectedCalendarDay) clearBtn.classList.remove('hidden'); else clearBtn.classList.add('hidden'); }
};

// Controles internos del Super-Calendario (pestañas, alcance, guía vacía, flechas de mes y preferencia de semana)
document.getElementById('super-cal-mode-tabs')?.addEventListener('click', (e) => {
    const tab = e.target.closest('.super-cal-tab[data-cal-view]');
    if (!tab) return;
    e.stopPropagation();
    const nextMode = tab.getAttribute('data-cal-view') || 'heat';
    if (superCalViewMode === nextMode) return;
    superCalViewMode = nextMode;
    renderCalendar(viewDate, 'calendar-days-grid');
});

document.getElementById('super-cal-scope-wrap')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.super-cal-scope-btn[data-cal-scope]');
    if (!btn) return;
    e.stopPropagation();
    const nextScope = btn.getAttribute('data-cal-scope') === 'cards' ? 'cards' : 'liquidity';
    if (superCalScope === nextScope) return;
    superCalScope = nextScope;
    superCalInspectedDay = null;
    renderCalendar(viewDate, 'calendar-days-grid');
});

document.getElementById('btn-cal-setup-recurring')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('quick-calendar-popover')?.classList.add('hidden');
    if (typeof window.openSubscriptionsFlow === 'function') {
        window.openSubscriptionsFlow();
    } else {
        document.getElementById('drawer-subscriptions')?.click();
    }
});

document.getElementById('btn-cal-setup-salary')?.addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('quick-calendar-popover')?.classList.add('hidden');
    const salDrawer = document.getElementById('drawer-salary') || document.getElementById('menu-salary-btn');
    salDrawer?.click();
});

document.getElementById('pref-week-start-day')?.addEventListener('change', (e) => {
    if (!financeData.preferences) financeData.preferences = {};
    financeData.preferences.weekStartDay = e.target.value === 'sunday' ? 'sunday' : 'monday';
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    syncWeekStartPreferenceUI();
    updateDashboard();
});
document.getElementById('menu-notifications-btn')?.addEventListener('click', syncWeekStartPreferenceUI);

const stepViewMonthBy = (delta) => {
    viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + delta, 1);
    selectedCalendarDay = null;
    superCalInspectedDay = null;
    updateDashboard();
};
['prev-month', 'mov-prev-month', 'bud-prev-month'].forEach(id => document.getElementById(id)?.addEventListener('click', () => stepViewMonthBy(-1)));
['next-month', 'mov-next-month', 'bud-next-month'].forEach(id => document.getElementById(id)?.addEventListener('click', () => stepViewMonthBy(1)));
document.getElementById('cal-pop-prev-month')?.addEventListener('click', (e) => { e.stopPropagation(); stepViewMonthBy(-1); });
document.getElementById('cal-pop-next-month')?.addEventListener('click', (e) => { e.stopPropagation(); stepViewMonthBy(1); });

const triggerBtn = document.getElementById('month-picker-trigger');
const movTriggerBtn = document.getElementById('mov-month-picker-trigger');
const budTriggerBtn = document.getElementById('bud-month-picker-trigger');
const popover = document.getElementById('quick-calendar-popover');
if (popover) {
    let calBackdrop = document.getElementById('quick-calendar-backdrop');
    if (!calBackdrop) {
        calBackdrop = document.createElement('div');
        calBackdrop.id = 'quick-calendar-backdrop';
        calBackdrop.className = 'quick-cal-backdrop hidden';
        calBackdrop.setAttribute('aria-hidden', 'true');
        document.body.appendChild(calBackdrop);
    }

    const syncQuickCalBackdrop = () => {
        const isOpen = !popover.classList.contains('hidden');
        calBackdrop.classList.toggle('hidden', !isOpen);
        document.body.classList.toggle('quick-cal-open', isOpen);
    };

    calBackdrop.addEventListener('click', (e) => {
        e.stopPropagation();
        popover.classList.add('hidden');
    });

    new MutationObserver(syncQuickCalBackdrop).observe(popover, {
        attributes: true,
        attributeFilter: ['class']
    });

    const positionFloatingQuickCal = () => {
        if (calBackdrop.parentElement !== document.body) {
            document.body.appendChild(calBackdrop);
        }
        if (popover.parentElement !== document.body) {
            document.body.appendChild(popover);
        }
        popover.classList.add('is-floating-sheet');
        const topBar = document.querySelector('.top-bar');
        const topPx = topBar ? Math.max(72, Math.round(topBar.getBoundingClientRect().bottom) + 8) : 118;
        popover.style.top = `${topPx}px`;
        popover.style.maxHeight = `calc(100dvh - ${topPx + 24}px - env(safe-area-inset-bottom, 0px))`;
    };

    [triggerBtn, movTriggerBtn, budTriggerBtn].forEach(btn => {
        btn?.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = popover.classList.contains('hidden');
            if (willOpen) {
                if (popover.dataset.needsRender !== '0') {
                    popover.dataset.needsRender = '0';
                    renderCalendar(viewDate, 'calendar-days-grid');
                }
                positionFloatingQuickCal();
                popover.classList.remove('hidden');
            } else {
                popover.classList.add('hidden');
            }
        });
    });
    window.addEventListener('resize', () => {
        if (!popover.classList.contains('hidden')) positionFloatingQuickCal();
    });
    document.addEventListener('click', (e) => {
        if (
            !popover.classList.contains('hidden') &&
            !popover.contains(e.target) &&
            !e.target.closest?.('#month-picker-trigger, #mov-month-picker-trigger, #bud-month-picker-trigger, #bento-month-picker-modal')
        ) {
            popover.classList.add('hidden');
        }
    });
}

const toCycleViewDate = (dateObj, monthOffset = 0) => {
    const [cy, cm] = getMonthId(dateObj).split('-').map(Number);
    return new Date(cy, cm - 1 + monthOffset, 1);
};

const goToday = () => { viewDate = toCycleViewDate(currentDate, 0); selectedCalendarDay = null; superCalInspectedDay = null; if (popover) popover.classList.add('hidden'); updateDashboard(); };
['today-month-btn', 'mov-today-month-btn', 'bud-today-month-btn'].forEach(id => document.getElementById(id)?.addEventListener('click', goToday));

document.getElementById('quick-month-input')?.addEventListener('change', (e) => {
    if (e.target.value) {
        const [y, m] = e.target.value.split('-');
        viewDate = new Date(y, m - 1, 1);
        selectedCalendarDay = null;
        superCalInspectedDay = null;
        if (popover && superCalViewMode === 'heat') popover.classList.add('hidden');
        updateDashboard();
    }
});

const pillsWrap = document.getElementById('quick-jump-pills');
if (pillsWrap) {
    const jumpOptions = [
        { offset: -1, label: 'Mes ant.' },
        { offset: 0, label: 'Mes actual' },
        { offset: 3, label: '+3 Meses' },
        { offset: 6, label: '+6 Meses' },
        { offset: 12, label: '+1 Año' }
    ];
    pillsWrap.innerHTML = jumpOptions.map(j => `<button type="button" class="pill-btn" data-offset="${j.offset}"${j.offset > 0 ? ' data-min-mode="expert"' : ''}>${j.label}</button>`).join('');
    pillsWrap.querySelectorAll('.pill-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const offset = parseInt(btn.getAttribute('data-offset'), 10);
            viewDate = toCycleViewDate(currentDate, offset);
            selectedCalendarDay = null;
            superCalInspectedDay = null;
            if (popover && superCalViewMode === 'heat') popover.classList.add('hidden');
            updateDashboard();
        });
    });
}
document.getElementById('close-quick-cal-btn')?.addEventListener('click', () => { if (popover) popover.classList.add('hidden'); });
document.getElementById('clear-day-filter-btn')?.addEventListener('click', () => { selectedCalendarDay = null; superCalInspectedDay = null; updateDashboard(); });

document.getElementById('open-full-cal-from-pop-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    popover?.classList.add('hidden');
    window.openFullCalendarModal?.({
        baseDate: new Date(viewDate.getFullYear(), viewDate.getMonth(), 1),
        viewMode: superCalViewMode,
        scope: superCalScope,
        heatSubMode: calendarHeatmapMode,
        inspectedDay: superCalInspectedDay
    });
});

// ============================================================
// CALENDARIO FINANCIERO AMPLIADO (MODAL COMPLETO DESDE MENÚ LATERAL)
// ============================================================
const fullCalState = {
    baseDate: new Date(viewDate.getFullYear(), viewDate.getMonth(), 1),
    viewMode: 'flow', // 'heat' | 'flow' | 'balance'
    scope: 'liquidity', // 'liquidity' | 'cards'
    heatSubMode: 'variable', // 'variable' | 'total'
    agendaFilter: 'all', // 'all' | 'paid' | 'upcoming'
    inspectedDay: null
};

const ensureFullCalendarModalDom = () => {
    let modal = document.getElementById('full-calendar-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'full-calendar-modal';
    modal.className = 'modal hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.style.cssText = 'z-index: 2560;';

    modal.innerHTML = `
        <div class="modal-content full-cal-modal-card" style="max-width:35rem;">
            <div class="sim-sheet-head">
            <button type="button" id="back-full-cal-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
            </button>
            <div class="sim-sheet-head-copy">
                <h3>Calendario Financiero</h3>
                <small id="full-cal-header-sub">Vista ampliada y agenda diaria</small>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                <button type="button" id="full-cal-today-btn" class="mini-action-btn hidden" style="color:var(--accent); font-weight:800;">Hoy</button>
                <button type="button" id="close-full-cal-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
            </div>
        </div>

            <div id="full-cal-scroll-body" class="full-cal-scroll">
                <div class="full-cal-nav-bar">
                    <button type="button" id="full-cal-prev-month" class="cal-pop-nav-btn" aria-label="Mes anterior">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <span id="full-cal-month-title" class="full-cal-month-title">--</span>
                    <button type="button" id="full-cal-next-month" class="cal-pop-nav-btn" aria-label="Mes siguiente">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                    </button>
                </div>

                <div id="full-cal-jump-pills" class="quick-jump-pills"></div>
                <div id="full-cal-kpi-grid" class="full-cal-kpi-grid"></div>

                <div class="super-cal-toolbar" style="margin:0;">
                    <div id="full-cal-mode-tabs" class="super-cal-tabs" role="tablist" aria-label="Modo de calendario ampliado">
                        <button type="button" class="super-cal-tab" data-fcal-view="heat" role="tab">Calor</button>
                        <button type="button" class="super-cal-tab active" data-fcal-view="flow" role="tab">Flujo</button>
                        <button type="button" class="super-cal-tab" data-fcal-view="balance" role="tab">Saldo</button>
                    </div>
                    <div id="full-cal-scope-wrap" class="super-cal-scope" role="group" aria-label="Alcance">
                        <button type="button" class="super-cal-scope-btn active" data-fcal-scope="liquidity">Liquidez</button>
                        <button type="button" class="super-cal-scope-btn" data-fcal-scope="cards">Tarjetas</button>
                    </div>
                    <button type="button" id="full-cal-heat-toggle" class="mini-action-btn hidden" style="font-size:0.6562rem; padding:0.25rem 0.5625rem; font-weight:700;">Solo variable</button>
                </div>

                <div class="full-cal-board">
                    <div id="full-cal-weekdays-row" class="cal-weekdays" style="margin-bottom:0.4375rem;"></div>
                    <div id="full-cal-grid" class="full-cal-grid"></div>
                    <div id="full-cal-legend-row" class="cal-legend-row" style="justify-content:space-between; flex-wrap:wrap;"></div>
                </div>

                <div id="full-cal-day-panel" class="full-cal-day-panel"></div>

                <details id="full-cal-milestones-box" class="full-cal-milestones-box">
                    <summary>
                        <span id="full-cal-milestones-title">Fechas clave del mes</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="opacity:0.8; flex-shrink:0;"><path d="m6 9 6 6 6-6"/></svg>
                    </summary>
                    <div id="full-cal-milestones-list" style="margin-top:0.5625rem; display:flex; flex-direction:column; gap:0.375rem;"></div>
                </details>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    let pressedBackdrop = false;
    modal.addEventListener('pointerdown', (ev) => { pressedBackdrop = (ev.target === modal); });
    modal.addEventListener('click', (ev) => {
        if (ev.target === modal && pressedBackdrop) {
            modal.classList.add('hidden');
        }
        pressedBackdrop = false;
    });

    modal.querySelector('#close-full-cal-btn')?.addEventListener('click', () => modal.classList.add('hidden'));
    modal.querySelector('#full-cal-prev-month')?.addEventListener('click', () => {
        fullCalState.baseDate = new Date(fullCalState.baseDate.getFullYear(), fullCalState.baseDate.getMonth() - 1, 1);
        fullCalState.inspectedDay = null;
        fullCalState.agendaFilter = 'all';
        window.renderFullCalendarModal();
    });
    modal.querySelector('#full-cal-next-month')?.addEventListener('click', () => {
        fullCalState.baseDate = new Date(fullCalState.baseDate.getFullYear(), fullCalState.baseDate.getMonth() + 1, 1);
        fullCalState.inspectedDay = null;
        fullCalState.agendaFilter = 'all';
        window.renderFullCalendarModal();
    });
    modal.querySelector('#full-cal-today-btn')?.addEventListener('click', () => {
        fullCalState.baseDate = toCycleViewDate(currentDate, 0);
        fullCalState.inspectedDay = currentDate.toLocaleDateString('en-CA');
        fullCalState.agendaFilter = 'all';
        window.renderFullCalendarModal();
    });

    modal.querySelector('#full-cal-mode-tabs')?.addEventListener('click', (ev) => {
        const tab = ev.target.closest('[data-fcal-view]');
        if (!tab) return;
        fullCalState.viewMode = tab.getAttribute('data-fcal-view') || 'flow';
        window.renderFullCalendarModal();
    });

    modal.querySelector('#full-cal-scope-wrap')?.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-fcal-scope]');
        if (!btn) return;
        fullCalState.scope = btn.getAttribute('data-fcal-scope') === 'cards' ? 'cards' : 'liquidity';
        fullCalState.inspectedDay = null;
        fullCalState.agendaFilter = 'all';
        window.renderFullCalendarModal();
    });

    modal.querySelector('#full-cal-heat-toggle')?.addEventListener('click', () => {
        fullCalState.heatSubMode = fullCalState.heatSubMode === 'variable' ? 'total' : 'variable';
        window.renderFullCalendarModal();
    });

    return modal;
};

window.renderFullCalendarModal = () => {
    const modal = document.getElementById('full-calendar-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    const allowCalBasic = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('calendar_basic');
    const allowCalProj = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('calendar_projected_balance');
    if (!allowCalBasic || window.LumenSecurity?.isVaultLocked?.() || typeof computeCalendarMonthMatrix !== 'function') {
        modal.classList.add('hidden');
        return;
    }
    if (!allowCalProj) {
        if (fullCalState.viewMode === 'balance') fullCalState.viewMode = 'flow';
        fullCalState.scope = 'liquidity';
    }
    modal.querySelector('#full-cal-mode-tabs [data-fcal-view="balance"]')?.setAttribute('data-min-mode', 'expert');
    modal.querySelector('#full-cal-scope-wrap')?.setAttribute('data-min-mode', 'expert');

    const matrix = computeCalendarMonthMatrix(fullCalState.baseDate, {
        scope: fullCalState.scope,
        heatSubMode: fullCalState.heatSubMode
    });
    if (!matrix || matrix.status === 'locked') {
        modal.classList.add('hidden');
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const privOn = Boolean(isPrivacyMode || localStorage.getItem('myFinancesPrivacyMode') === 'true');
    const isHeat = fullCalState.viewMode === 'heat';
    const isFlow = fullCalState.viewMode === 'flow';
    const isBal = fullCalState.viewMode === 'balance';
    const isCards = fullCalState.scope === 'cards';
    const monthId = `${matrix.year}-${String(matrix.month + 1).padStart(2, '0')}`;
    const currMId = getMonthId(currentDate);
    const monthPrefix = `${monthId}-`;

    const titleEl = modal.querySelector('#full-cal-month-title');
    if (titleEl) {
        const rawMonthLbl = fullCalState.baseDate.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
        titleEl.textContent = rawMonthLbl.charAt(0).toUpperCase() + rawMonthLbl.slice(1);
    }
    const subEl = modal.querySelector('#full-cal-header-sub');
    if (subEl) {
        const cycleTxt = typeof getCycleRangeText === 'function' ? getCycleRangeText(monthId) : '';
        subEl.textContent = cycleTxt
            ? `Ciclo: ${cycleTxt}`
            : (isCards ? 'Cortes, pagos y deuda en tarjetas' : 'Entradas, salidas y saldo diario');
    }
    modal.querySelector('#full-cal-today-btn')?.classList.toggle('hidden', monthId === currMId);

    // Pills de salto rápido
    const jumpWrap = modal.querySelector('#full-cal-jump-pills');
    if (jumpWrap) {
        const opts = [
            { offset: -1, label: 'Mes ant.' },
            { offset: 0, label: 'Mes actual' },
            { offset: 3, label: '+3 Meses' },
            { offset: 6, label: '+6 Meses' },
            { offset: 12, label: '+1 Año' }
        ];
        jumpWrap.innerHTML = opts.map(j => {
            const probe = toCycleViewDate(currentDate, j.offset);
            const active = getMonthId(probe) === monthId;
            return `<button type="button" class="pill-btn ${active ? 'active' : ''}" data-fcal-jump="${j.offset}"${j.offset > 0 ? ' data-min-mode="expert"' : ''}>${j.label}</button>`;
        }).join('');
        jumpWrap.onclick = (ev) => {
            const btn = ev.target.closest('[data-fcal-jump]');
            if (!btn) return;
            const off = parseInt(btn.getAttribute('data-fcal-jump'), 10) || 0;
            fullCalState.baseDate = toCycleViewDate(currentDate, off);
            fullCalState.inspectedDay = null;
            fullCalState.agendaFilter = 'all';
            window.renderFullCalendarModal();
        };
    }

    // Tabs y controles
    modal.querySelectorAll('#full-cal-mode-tabs [data-fcal-view]').forEach(btn => {
        const active = btn.getAttribute('data-fcal-view') === fullCalState.viewMode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    modal.querySelector('#full-cal-scope-wrap')?.classList.toggle('hidden', isHeat);
    modal.querySelectorAll('#full-cal-scope-wrap [data-fcal-scope]').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-fcal-scope') === fullCalState.scope);
    });
    const heatToggle = modal.querySelector('#full-cal-heat-toggle');
    if (heatToggle) {
        heatToggle.classList.toggle('hidden', !isHeat);
        heatToggle.textContent = fullCalState.heatSubMode === 'variable' ? 'Solo variable' : 'Gasto total';
    }

    // Selección del día inspeccionado por defecto
    if (!fullCalState.inspectedDay || !fullCalState.inspectedDay.startsWith(monthPrefix)) {
        const todayCell = matrix.days.find(d => d.isToday);
        if (todayCell) fullCalState.inspectedDay = todayCell.dStr;
        else if (!isCards && matrix.lowestDateStr && matrix.lowestDateStr.startsWith(monthPrefix)) fullCalState.inspectedDay = matrix.lowestDateStr;
        else fullCalState.inspectedDay = (matrix.days.find(d => (d.agenda || []).length > 0) || matrix.days[0])?.dStr || null;
    }

    // KPIs mensuales agregados sobre matrix.days (cero matemática duplicada)
    let monthTotalIn = 0;
    let monthTotalOut = 0;
    let cardEventsCount = 0;
    matrix.days.forEach(d => {
        monthTotalIn = round2(monthTotalIn + round2(d.flowIn || 0));
        monthTotalOut = round2(monthTotalOut + round2(d.flowOut || 0));
        if (Array.isArray(d.cutCards)) cardEventsCount += d.cutCards.length;
        if (Array.isArray(d.payCards)) cardEventsCount += d.payCards.length;
    });

    const kpiGrid = modal.querySelector('#full-cal-kpi-grid');
    if (kpiGrid) {
        const k1Lbl = isCards ? 'Abonos a TC' : 'Entradas del mes';
        const k2Lbl = isCards ? 'Cargos en TC' : 'Salidas del mes';
        const k3Lbl = isCards ? 'Deuda TC al cierre' : 'Liquidez al cierre';
        const k3Val = isCards ? matrix.endOfMonthCards : matrix.endOfMonthLiquid;
        const k3Cls = isCards ? (k3Val > 0 ? 'negative' : 'positive') : (k3Val >= 0 ? 'positive' : 'negative');

        let k4Html = '';
        if (!isCards && matrix.lowestDateStr) {
            const [ly, lm, ld] = matrix.lowestDateStr.split('-').map(Number);
            const lowDt = new Date(ly, lm - 1, ld);
            const lowLbl = `${ld} ${getShortMonthLabel(lowDt).toLowerCase()}.`;
            const isDanger = matrix.lowestBalance < 0;
            k4Html = `
                <div class="full-cal-kpi-card is-clickable ${isDanger ? 'is-danger' : 'is-warn'}" id="full-cal-jump-lowest-kpi" data-min-mode="expert" title="Toca para inspeccionar este día">
                    <small>Día más apretado · ${esc(lowLbl)}</small>
                    <strong class="${isDanger ? 'negative' : ''} privacy-sensitive">${formatMoneyHtml(matrix.lowestBalance)}</strong>
                </div>
            `;
        } else {
            k4Html = `
                <div class="full-cal-kpi-card">
                    <small>${isCards ? 'Cortes y pagos en mes' : 'Días sin gasto variable'}</small>
                    <strong class="positive">${isCards ? `${cardEventsCount} evento${cardEventsCount === 1 ? '' : 's'}` : `${matrix.zeroSpendDays || 0} días`}</strong>
                </div>
            `;
        }

        kpiGrid.innerHTML = `
            <div class="full-cal-kpi-card">
                <small>${esc(k1Lbl)}</small>
                <strong class="positive privacy-sensitive">+${formatMoneyHtml(monthTotalIn)}</strong>
            </div>
            <div class="full-cal-kpi-card">
                <small>${esc(k2Lbl)}</small>
                <strong class="negative privacy-sensitive">−${formatMoneyHtml(monthTotalOut)}</strong>
            </div>
            <div class="full-cal-kpi-card">
                <small>${esc(k3Lbl)}</small>
                <strong class="${k3Cls} privacy-sensitive">${formatMoneyHtml(k3Val)}</strong>
            </div>
            ${k4Html}
        `;

        kpiGrid.querySelector('#full-cal-jump-lowest-kpi')?.addEventListener('click', () => {
            if (matrix.lowestDateStr) {
                fullCalState.inspectedDay = matrix.lowestDateStr;
                fullCalState.agendaFilter = 'all';
                window.renderFullCalendarModal();
                modal.querySelector('#full-cal-day-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    }

    // Cabecera de días de semana (respeta Lunes / Domingo)
    const wkRow = modal.querySelector('#full-cal-weekdays-row');
    if (wkRow) {
        const wk = typeof getWeekStartDay === 'function' ? getWeekStartDay() : 'monday';
        const names = wk === 'sunday'
            ? ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
            : ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
        wkRow.innerHTML = names.map(n => `<span>${n}</span>`).join('');
    }

    // Cuadrícula ampliada
    const grid = modal.querySelector('#full-cal-grid');
    if (grid) {
        grid.innerHTML = '';
        for (let i = 0; i < matrix.offset; i++) {
            const blank = document.createElement('div');
            blank.className = 'full-cal-cell empty';
            grid.appendChild(blank);
        }

        matrix.days.forEach((d) => {
            const isSel = fullCalState.inspectedDay === d.dStr;
            const lowCls = (!isHeat && !isCards && d.isLowestDay)
                ? `is-lowest-day ${d.displayBalance < 0 ? 'is-negative-bal' : ''}`
                : '';
            const cell = document.createElement('button');
            cell.type = 'button';
            cell.className = `full-cal-cell ${isHeat ? (d.heatClass || '') : lowCls} ${d.isToday ? 'today' : ''} ${isSel ? 'selected' : ''}`.trim();

            let cycleTagHtml = '';
            if (isCards) {
                if (Array.isArray(d.payCards) && d.payCards.length > 0) {
                    cycleTagHtml = `<span class="cal-card-cycle-tag is-pay"></span>`;
                } else if (Array.isArray(d.cutCards) && d.cutCards.length > 0) {
                    cycleTagHtml = `<span class="cal-card-cycle-tag is-cut"></span>`;
                }
            }

            let metricsHtml = '';
            if (isHeat) {
                let dots = '';
                if (d.act) {
                    if (d.act.inc) dots += `<span class="cal-dot positive-bg"></span>`;
                    if (d.act.exp) dots += `<span class="cal-dot negative-bg"></span>`;
                    if (d.act.pend) dots += `<span class="cal-dot" style="background:#f59e0b;"></span>`;
                    if (d.act.trf && !d.act.pend) dots += `<span class="cal-dot" style="background:var(--accent);"></span>`;
                }
                const spendTxt = d.daySpend > 0
                    ? `<span class="full-cal-val privacy-sensitive">${esc(formatSuperCalMicro(d.daySpend, false))}</span>`
                    : '';
                metricsHtml = `${spendTxt}<div class="cal-dots">${dots}</div>`;
            } else if (isFlow) {
                const lines = [];
                if (d.flowIn > 0.5) {
                    lines.push(`<span class="full-cal-val is-pos privacy-sensitive">${esc(formatSuperCalMicro(d.flowIn, true))}</span>`);
                }
                if (d.flowOut > 0.5) {
                    lines.push(`<span class="full-cal-val is-neg privacy-sensitive">${esc(formatSuperCalMicro(-d.flowOut, false))}</span>`);
                }
                metricsHtml = lines.length > 0 ? lines.join('') : `<span class="full-cal-val" style="opacity:0.25;">·</span>`;
            } else if (isBal) {
                const balVal = d.displayBalance;
                const balTone = isCards
                    ? (balVal > 0 ? 'is-neg' : '')
                    : (balVal < 0 ? 'is-neg' : (d.isLowestDay ? 'is-warn' : ''));
                const dotMark = (d.agenda && d.agenda.length > 0)
                    ? `<span class="cal-dot" style="background:${d.flowNet >= 0 ? 'var(--positive)' : 'var(--negative)'};"></span>`
                    : '';
                metricsHtml = `<span class="full-cal-val ${balTone} privacy-sensitive">${esc(formatSuperCalMicro(balVal, false))}</span><div class="cal-dots">${dotMark}</div>`;
            }

            cell.innerHTML = `
                ${cycleTagHtml}
                <div class="full-cal-cell-top"><span class="full-cal-day-num">${d.day}</span></div>
                <div class="full-cal-metrics">${metricsHtml}</div>
            `;

            cell.addEventListener('click', () => {
                fullCalState.inspectedDay = d.dStr;
                fullCalState.agendaFilter = 'all';
                window.renderFullCalendarModal();
            });
            grid.appendChild(cell);
        });
    }

    // Leyenda inferior
    const legendRow = modal.querySelector('#full-cal-legend-row');
    if (legendRow) {
        if (isHeat) {
            const zeroStr = matrix.maxElapsedDay > 0 ? `<b class="positive">${matrix.zeroSpendDays}d</b> sin gasto` : 'Mes futuro';
            legendRow.innerHTML = `
                <div class="cal-heat-scale">
                    <span class="cal-heat-item"><i class="cal-heat-swatch zero"></i>Sin gasto</span>
                    <span class="cal-heat-item"><i class="cal-heat-swatch low"></i>Bajo</span>
                    <span class="cal-heat-item"><i class="cal-heat-swatch med"></i>Medio</span>
                    <span class="cal-heat-item"><i class="cal-heat-swatch high"></i>Alto</span>
                </div>
                <span class="privacy-sensitive">${zeroStr} · Prom.: <b style="color:var(--text-main);">${formatCompact(matrix.avgDailySpend || 0)}</b></span>
            `;
        } else if (isCards) {
            legendRow.innerHTML = `
                <div style="display:flex; gap:10px; align-items:center;">
                    <span><i class="dot" style="background:#0ea5e9;"></i>Día de corte</span>
                    <span><i class="dot" style="background:#f59e0b;"></i>Día de pago</span>
                </div>
                <span>Toca un día para ver su detalle</span>
            `;
        } else {
            legendRow.innerHTML = `
                <div style="display:flex; gap:10px; align-items:center;">
                    <span><i class="dot positive-bg"></i>Entrada</span>
                    <span><i class="dot negative-bg"></i>Salida</span>
                    <span><i class="dot" style="background:#f59e0b;"></i>Día apretado</span>
                </div>
                <span>Toca un día para ver agenda</span>
            `;
        }
    }

    // Panel completo del día inspeccionado
    const dayPanel = modal.querySelector('#full-cal-day-panel');
    const dayObj = matrix.days.find(d => d.dStr === fullCalState.inspectedDay) || matrix.days[0];
    if (dayPanel && dayObj) {
        const [dy, dm, dd] = dayObj.dStr.split('-').map(Number);
        const dDateObj = new Date(dy, dm - 1, dd, 12, 0, 0);
        const fullDateTitle = dDateObj.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });
        const capTitle = fullDateTitle.charAt(0).toUpperCase() + fullDateTitle.slice(1);

        const allItems = dayObj.agenda || [];
        const paidCount = allItems.filter(i => i.status === 'paid').length;
        const upCount = allItems.length - paidCount;
        const filteredItems = fullCalState.agendaFilter === 'paid'
            ? allItems.filter(i => i.status === 'paid')
            : (fullCalState.agendaFilter === 'upcoming' ? allItems.filter(i => i.status !== 'paid') : allItems);

        const cycleBadges = [];
        if (Array.isArray(dayObj.cutCards) && dayObj.cutCards.length > 0) {
            cycleBadges.push(`<span class="widget-badge neutral" style="font-size:0.5938rem; color:#0284c7; background:rgba(14,165,233,0.12);">Corte TC: ${esc(dayObj.cutCards.join(', '))}</span>`);
        }
        if (Array.isArray(dayObj.payCards) && dayObj.payCards.length > 0) {
            cycleBadges.push(`<span class="widget-badge warn" style="font-size:0.5938rem;">Pago TC: ${esc(dayObj.payCards.join(', '))}</span>`);
        }

        const filterPillsHtml = (paidCount > 0 && upCount > 0) ? `
            <div class="full-cal-filter-row">
                <button type="button" class="pill-btn ${fullCalState.agendaFilter === 'all' ? 'active' : ''}" data-fcal-af="all" style="font-size:0.6562rem; padding:3px 9px;">Todos (${allItems.length})</button>
                <button type="button" class="pill-btn ${fullCalState.agendaFilter === 'paid' ? 'active' : ''}" data-fcal-af="paid" style="font-size:0.6562rem; padding:3px 9px;">Pagados (${paidCount})</button>
                <button type="button" class="pill-btn ${fullCalState.agendaFilter === 'upcoming' ? 'active' : ''}" data-fcal-af="upcoming" style="font-size:0.6562rem; padding:3px 9px;">Próximos (${upCount})</button>
            </div>
        ` : '';

        const itemsHtml = filteredItems.length === 0
            ? `<div style="font-size:0.75rem; color:var(--text-muted); padding:6px 2px;">Sin movimientos ni compromisos en esta fecha.</div>`
            : `<div class="super-cal-agenda-list" style="max-height:210px;">
                ${filteredItems.map(it => {
                    const delta = isCards ? it.cardDelta : it.liqDelta;
                    const isPosMove = isCards ? (delta < 0) : (delta > 0);
                    const signChar = isCards ? (delta > 0 ? '+' : '−') : (delta >= 0 ? '+' : '−');
                    const stPill = it.status === 'paid'
                        ? `<span class="widget-badge good" style="font-size:0.5625rem; padding:1px 5px;">Pagado</span>`
                        : `<span class="widget-badge warn" style="font-size:0.5625rem; padding:1px 5px;">Próximo</span>`;
                    const afterLbl = isCards ? 'Deuda:' : 'Queda:';
                    const clickAttr = it.txId ? `data-fcal-edit-tx="${escA(it.txId)}" style="cursor:pointer;"` : '';
                    return `
                        <div class="super-cal-agenda-row" ${clickAttr}>
                            <div class="super-cal-agenda-left">
                                <span class="super-cal-agenda-title">${esc(it.label)}</span>
                                <span class="super-cal-agenda-sub">
                                    ${stPill}
                                    ${it.accountName ? `<span>${esc(it.accountName)}</span>` : ''}
                                </span>
                            </div>
                            <div class="super-cal-agenda-right">
                                <span class="super-cal-agenda-amt ${isPosMove ? 'positive' : 'negative'} privacy-sensitive">${signChar}${formatMoneyHtml(it.amount)}</span>
                                <span class="super-cal-agenda-after privacy-sensitive">${afterLbl} ${formatMoney(it.balanceAfter)}</span>
                            </div>
                        </div>
                    `;
                }).join('')}
               </div>`;

        dayPanel.innerHTML = `
            <div class="full-cal-day-head">
                <div style="min-width:0;">
                    <strong style="display:block; font-size:0.875rem; font-weight:800; color:var(--text-main);">${esc(capTitle)}</strong>
                    ${cycleBadges.length > 0 ? `<div style="display:flex; flex-wrap:wrap; gap:5px; margin-top:4px;">${cycleBadges.join('')}</div>` : ''}
                </div>
                <span class="widget-badge ${dayObj.isToday ? 'good' : 'neutral'}" style="font-size:0.625rem; flex-shrink:0;">
                    ${dayObj.isToday ? 'Hoy' : `${allItems.length} mov.`}
                </span>
            </div>

            <div class="full-cal-day-stats">
                ${dayObj.flowIn > 0 ? `<span class="full-cal-stat-pill">Entradas: <b class="positive privacy-sensitive">+${formatCompact(dayObj.flowIn)}</b></span>` : ''}
                ${dayObj.flowOut > 0 ? `<span class="full-cal-stat-pill">Salidas: <b class="negative privacy-sensitive">−${formatCompact(dayObj.flowOut)}</b></span>` : ''}
                <span class="full-cal-stat-pill">${isCards ? 'Deuda TC' : 'Cierre día'}: <b class="privacy-sensitive">${formatMoney(dayObj.displayBalance)}</b></span>
            </div>

            ${filterPillsHtml}
            ${itemsHtml}

            <div class="full-cal-day-actions">
                <button type="button" id="btn-fcal-add-tx-day" class="btn btn-primary">+ Registrar este día</button>
                <button type="button" id="btn-fcal-open-movs-day" class="btn btn-secondary">Ver en Movimientos ›</button>
            </div>
        `;

        dayPanel.querySelectorAll('[data-fcal-af]').forEach(btn => {
            btn.addEventListener('click', () => {
                fullCalState.agendaFilter = btn.getAttribute('data-fcal-af') || 'all';
                window.renderFullCalendarModal();
            });
        });

        dayPanel.querySelectorAll('[data-fcal-edit-tx]').forEach(row => {
            row.addEventListener('click', () => {
                const txId = row.getAttribute('data-fcal-edit-tx');
                if (!txId || typeof openEditModal !== 'function') return;
                window._returnToFullCalendarState = { ...fullCalState, baseDate: new Date(fullCalState.baseDate) };
                modal.classList.add('hidden');
                openEditModal(txId);
            });
        });

        dayPanel.querySelector('#btn-fcal-add-tx-day')?.addEventListener('click', () => {
            window._returnToFullCalendarState = { ...fullCalState, baseDate: new Date(fullCalState.baseDate) };
            modal.classList.add('hidden');
            window.openOmniModal?.({
                type: 'expense',
                dateMs: dDateObj.getTime()
            });
        });

        dayPanel.querySelector('#btn-fcal-open-movs-day')?.addEventListener('click', () => {
            viewDate = new Date(dy, dm - 1, 1);
            selectedCalendarDay = dayObj.dStr;
            modal.classList.add('hidden');
            window.switchMainTab?.('movements');
            updateDashboard();
        });
    }

    // Fechas clave del mes (cortes TC, pagos TC, día apretado y próximos compromisos)
    const mileBox = modal.querySelector('#full-cal-milestones-box');
    const mileTitle = modal.querySelector('#full-cal-milestones-title');
    const mileList = modal.querySelector('#full-cal-milestones-list');
    if (mileBox && mileList && mileTitle) {
        const milestones = [];
        matrix.days.forEach(d => {
            const [my, mm, md] = d.dStr.split('-').map(Number);
            const dt = new Date(my, mm - 1, md);
            const dShort = `${md} ${getShortMonthLabel(dt).toLowerCase()}.`;

            if (Array.isArray(d.cutCards) && d.cutCards.length > 0) {
                milestones.push({
                    dStr: d.dStr,
                    dateShort: dShort,
                    title: `Corte TC: ${d.cutCards.join(', ')}`,
                    badge: 'Corte',
                    badgeCls: 'neutral',
                    amtText: ''
                });
            }
            if (Array.isArray(d.payCards) && d.payCards.length > 0) {
                milestones.push({
                    dStr: d.dStr,
                    dateShort: dShort,
                    title: `Pago TC: ${d.payCards.join(', ')}`,
                    badge: 'Vence',
                    badgeCls: 'warn',
                    amtText: ''
                });
            }
            (d.agenda || []).filter(it => it.status !== 'paid').forEach(it => {
                const delta = isCards ? it.cardDelta : it.liqDelta;
                const isPos = isCards ? (delta < 0) : (delta > 0);
                milestones.push({
                    dStr: d.dStr,
                    dateShort: dShort,
                    title: it.label,
                    badge: 'Próximo',
                    badgeCls: isPos ? 'good' : 'warn',
                    amtText: `${isPos ? '+' : '−'}${formatCompact(it.amount)}`
                });
            });
        });

        mileTitle.textContent = `Fechas clave y próximos del mes (${milestones.length})`;
        if (milestones.length === 0) {
            mileBox.classList.add('hidden');
        } else {
            mileBox.classList.remove('hidden');
            mileList.innerHTML = milestones.slice(0, 15).map(m => `
                <button type="button" class="full-cal-milestone-row" data-fcal-jump-day="${escA(m.dStr)}">
                    <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                        <span class="widget-badge ${m.badgeCls}" style="font-size:0.5938rem; padding:2px 6px; flex-shrink:0;">${esc(m.dateShort)}</span>
                        <span style="font-size:0.75rem; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(m.title)}</span>
                    </div>
                    ${m.amtText ? `<strong class="privacy-sensitive" style="font-size:0.7188rem; flex-shrink:0;">${esc(m.amtText)}</strong>` : `<span style="font-size:0.6875rem; color:var(--text-muted);">${esc(m.badge)} ›</span>`}
                </button>
            `).join('');

            mileList.onclick = (ev) => {
                const row = ev.target.closest('[data-fcal-jump-day]');
                if (!row) return;
                fullCalState.inspectedDay = row.getAttribute('data-fcal-jump-day');
                fullCalState.agendaFilter = 'all';
                window.renderFullCalendarModal();
                modal.querySelector('#full-cal-day-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            };
        }
    }
};

window.openFullCalendarModal = (opts = {}) => {
    if (window.LumenSecurity?.isVaultLocked?.()) return;
    const modal = ensureFullCalendarModalDom();
    if (opts.baseDate instanceof Date && !Number.isNaN(opts.baseDate.getTime())) {
        fullCalState.baseDate = new Date(opts.baseDate.getFullYear(), opts.baseDate.getMonth(), 1);
    } else {
        fullCalState.baseDate = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    }
    if (opts.viewMode) fullCalState.viewMode = opts.viewMode;
    else if (!opts.preserveMode) fullCalState.viewMode = 'flow';
    if (opts.scope) fullCalState.scope = opts.scope;
    if (opts.heatSubMode) fullCalState.heatSubMode = opts.heatSubMode;
    fullCalState.inspectedDay = opts.inspectedDay || null;
    fullCalState.agendaFilter = 'all';

    document.body.appendChild(modal);
    modal.classList.remove('hidden');
    window.renderFullCalendarModal();
    const scrollEl = modal.querySelector('#full-cal-scroll-body');
    if (scrollEl) scrollEl.scrollTop = 0;
};

if (typeof window.updateDashboard === 'function' && !window.updateDashboard._fullCalWrapped) {
    const _prevUpdDashFullCal = window.updateDashboard;
    const wrappedFullCalDash = function (...args) {
        const res = _prevUpdDashFullCal.apply(this, args);
        if (!document.getElementById('full-calendar-modal')?.classList.contains('hidden')) {
            window.renderFullCalendarModal?.();
        }
        return res;
    };
    wrappedFullCalDash._fullCalWrapped = true;
    window.updateDashboard = wrappedFullCalDash;
}

window.addEventListener('lumen:vault-locked', () => {
    clearAllWidgetErrorBoundaries();
    superCalInspectedDay = null;
    fullCalState.inspectedDay = null;
    window._returnToFullCalendarState = null;
    popover?.classList.add('hidden');
    const fullModal = document.getElementById('full-calendar-modal');
    if (fullModal) {
        fullModal.classList.add('hidden');
        ['full-cal-kpi-grid', 'full-cal-grid', 'full-cal-day-panel', 'full-cal-milestones-list'].forEach(id => {
            const node = fullModal.querySelector(`#${id}`);
            if (node) node.innerHTML = '';
        });
    }
    ['calendar-days-grid', 'calendar-heatmap-footer', 'super-cal-eom-strip', 'super-cal-day-agenda'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = '';
    });
});

// --- 10. HOJA DE BALANCE, TARJETAS Y PRÉSTAMOS EN INICIO ---
document.getElementById('toggle-zero-accounts-btn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    financeData.hideZeroAccounts = !financeData.hideZeroAccounts;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    updateDashboard();
});

window.bsHistoricalDateStr = null;

const toggleBalanceSheetDatePicker = () => {
    const widget = document.getElementById('balance-sheet-list')?.closest('.dashboard-widget, .chart-card, section, div.card')
        || document.getElementById('bs-cutoff-badge')?.closest('div')?.parentElement;
    if (!widget) return;

    const getFreshTodayIso = () => (typeof toLocalIsoDateStr === 'function'
        ? toLocalIsoDateStr(new Date())
        : new Date().toLocaleDateString('en-CA'));

    let pickerBar = document.getElementById('bs-historical-date-bar');
    if (!pickerBar) {
        pickerBar = document.createElement('div');
        pickerBar.id = 'bs-historical-date-bar';
        pickerBar.className = 'glass-sub-box hidden';
        pickerBar.style.cssText = 'margin:8px 0 10px 0; padding:10px 12px; border-color:var(--accent-border); background:var(--card-inner-bg);';

        const todayStr = getFreshTodayIso();
        pickerBar.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:7px;">
                <strong style="font-size:0.7188rem; color:var(--text-main);">Ver Hoja de Balance en otra fecha</strong>
                <button type="button" id="btn-bs-reset-today" class="mini-action-btn" style="font-size:0.6562rem; color:var(--accent); font-weight:800; padding:3px 8px;">Volver a Hoy</button>
            </div>
            <div style="display:flex; gap:6px; align-items:center; margin-bottom:7px;">
                <input type="date" id="bs-historical-date-input" max="${todayStr}" value="${todayStr}" style="flex:1; min-width:0; min-height:38px; font-size:max(16px, 1rem) !important; padding:6px 10px; border:1px solid var(--border-color); border-radius:12px; background:var(--card-bg); color:var(--text-main); box-sizing:border-box;">
                <button type="button" id="btn-bs-apply-date" class="mini-action-btn" style="background:var(--accent-soft); color:var(--accent); border-color:var(--accent-border); font-weight:800; font-size:0.7188rem; padding:8px 12px; min-height:38px; flex-shrink:0;">Ver</button>
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:5px;">
                <button type="button" class="pill-btn bs-quick-date-btn" data-days-ago="7" style="font-size:0.625rem; padding:3px 8px;">Hace 7 días</button>
                <button type="button" class="pill-btn bs-quick-date-btn" data-days-ago="30" style="font-size:0.625rem; padding:3px 8px;">Hace 30 días</button>
                <button type="button" class="pill-btn bs-quick-date-btn" data-days-ago="prev_month_end" style="font-size:0.625rem; padding:3px 8px;">Fin mes anterior</button>
            </div>
        `;

        const listEl = document.getElementById('balance-sheet-list');
        const heroBox = listEl?.previousElementSibling;
        if (heroBox) heroBox.insertAdjacentElement('beforebegin', pickerBar);
        else listEl?.insertAdjacentElement('beforebegin', pickerBar);

        pickerBar.addEventListener('click', (ev) => ev.stopPropagation());

        const applyHistoricalDate = (rawVal, closeBar = true) => {
            const val = String(rawVal || '').trim();
            const todayIso = getFreshTodayIso();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(val) || val >= todayIso) {
                window.bsHistoricalDateStr = null;
            } else {
                window.bsHistoricalDateStr = val;
            }
            if (closeBar) pickerBar.classList.add('hidden');
            updateDashboard();
        };

        const dateInpEl = pickerBar.querySelector('#bs-historical-date-input');
        dateInpEl?.addEventListener('change', (ev) => {
            ev.stopPropagation();
            if (/^\d{4}-\d{2}-\d{2}$/.test(dateInpEl.value)) {
                applyHistoricalDate(dateInpEl.value, false);
            }
        });
        dateInpEl?.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') {
                ev.preventDefault();
                applyHistoricalDate(dateInpEl.value, true);
            }
        });

        pickerBar.querySelector('#btn-bs-apply-date')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            applyHistoricalDate(dateInpEl?.value, true);
        });

        pickerBar.querySelector('#btn-bs-reset-today')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (dateInpEl) dateInpEl.value = getFreshTodayIso();
            applyHistoricalDate('', true);
        });

        pickerBar.querySelectorAll('.bs-quick-date-btn').forEach(btn => {
            btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const nowDt = new Date();
                const mode = btn.getAttribute('data-days-ago');
                let dt;
                if (mode === 'prev_month_end') {
                    dt = new Date(nowDt.getFullYear(), nowDt.getMonth(), 0);
                } else {
                    const offset = parseInt(mode, 10) || 7;
                    dt = new Date(nowDt.getFullYear(), nowDt.getMonth(), nowDt.getDate() - offset);
                }
                const iso = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(dt) : dt.toLocaleDateString('en-CA');
                if (dateInpEl) dateInpEl.value = iso;
                applyHistoricalDate(iso, true);
            });
        });
    }

    const inp = document.getElementById('bs-historical-date-input');
    const freshToday = getFreshTodayIso();
    if (inp) {
        inp.max = freshToday;
        inp.value = window.bsHistoricalDateStr || freshToday;
    }
    pickerBar.classList.toggle('hidden');
};

const renderBalanceSheet = (balancesInput, netWorthInput, snapInput) => {
    const list = document.getElementById('balance-sheet-list');
    const totalEl = document.getElementById('bs-net-worth');
    const toggleZeroBtn = document.getElementById('toggle-zero-accounts-btn');
    if (!list || !totalEl) return;

    let balances = balancesInput;
    let netWorth = netWorthInput;
    let snap = snapInput;

    let histBanner = document.getElementById('bs-historical-active-banner');
    if (window.bsHistoricalDateStr && typeof computeBalancesUpToDate === 'function') {
        const histSnap = computeBalancesUpToDate(window.bsHistoricalDateStr);
        balances = histSnap.bals;
        netWorth = histSnap.netWorth;
        snap = histSnap;

        if (!histBanner) {
            histBanner = document.createElement('div');
            histBanner.id = 'bs-historical-active-banner';
            histBanner.className = 'glass-sub-box';
            histBanner.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; margin:0 0 8px 0; padding:8px 11px; font-size:0.7188rem;';
            list.insertAdjacentElement('beforebegin', histBanner);
        }
        const [hy, hm, hd] = window.bsHistoricalDateStr.split('-').map(Number);
        const hLabel = new Date(hy, hm - 1, hd).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
        histBanner.classList.remove('hidden');
        histBanner.innerHTML = `
            <span>Corte histórico al <b>${hLabel}</b></span>
            <button type="button" id="btn-bs-banner-back-today" class="section-link-btn">Volver a hoy</button>
        `;
        histBanner.querySelector('#btn-bs-banner-back-today')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            window.bsHistoricalDateStr = null;
            updateDashboard();
        });
    } else if (histBanner) {
        histBanner.classList.add('hidden');
    }

    totalEl.innerHTML = formatMoneyHtml(netWorth);
    totalEl.className = netWorth < 0 ? 'negative privacy-sensitive' : 'privacy-sensitive';
    {
        let bsSecEl = document.getElementById('bs-net-worth-secondary');
        const bsSecTxt = typeof formatSecondaryCurrency === 'function' ? formatSecondaryCurrency(netWorth) : '';
        if (bsSecTxt) {
            if (!bsSecEl) {
                bsSecEl = document.createElement('small');
                bsSecEl.id = 'bs-net-worth-secondary';
                bsSecEl.className = 'privacy-sensitive';
                bsSecEl.style.cssText = 'display:block; font-size:0.6875rem; font-weight:700; color:var(--text-muted); margin-top:1px; font-variant-numeric:tabular-nums lining-nums;';
                totalEl.insertAdjacentElement('afterend', bsSecEl);
            }
            bsSecEl.textContent = bsSecTxt;
            bsSecEl.classList.remove('hidden');
        } else if (bsSecEl) {
            bsSecEl.textContent = '';
            bsSecEl.classList.add('hidden');
        }
    }

    const totalAssets = round2(snap.assetsTotal + snap.cxcTotal + snap.visibleFixedAssetsTotal + snap.pocketsTotal);
    const totalLiabilities = round2(snap.liabilitiesTotal);

    if (document.getElementById('bs-kpi-assets')) document.getElementById('bs-kpi-assets').innerHTML = formatMoneyHtml(totalAssets);
    if (document.getElementById('bs-kpi-liabilities')) document.getElementById('bs-kpi-liabilities').innerHTML = formatMoneyHtml(totalLiabilities);

    const bsRing = document.getElementById('bs-ring-progress');
    const bsPct = document.getElementById('bs-ring-pct');
    if (bsRing && bsPct) {
        let p = 100;
        if (totalAssets > 0) p = Math.max(0, 100 - Math.round((totalLiabilities / totalAssets) * 100));
        else if (totalLiabilities > 0) p = 0;

        bsPct.textContent = `${p}%`;
        bsRing.style.strokeDashoffset = String(251.2 - (251.2 * p / 100));
        bsRing.style.stroke = p >= 80 ? 'var(--sem-income)' : (p >= 50 ? 'var(--sem-alert)' : 'var(--sem-danger)');
    }

    const bsAssetsSeg = document.getElementById('bs-ratio-assets-seg');
    const bsLiabSeg = document.getElementById('bs-ratio-liab-seg');
    if (bsAssetsSeg && bsLiabSeg) {
        const gross = round2(Math.max(0, totalAssets) + Math.max(0, totalLiabilities));
        const aPct = gross > 0 ? Math.round((Math.max(0, totalAssets) / gross) * 100) : 100;
        const lPct = gross > 0 ? Math.max(0, 100 - aPct) : 0;
        bsAssetsSeg.style.width = `${aPct}%`;
        bsLiabSeg.style.width = `${lPct}%`;
    }

    const prevOpenGroups = new Set(
        Array.from(list.querySelectorAll('details.bs-group-card[open]'))
            .map(el => el.getAttribute('data-bs-group'))
            .filter(Boolean)
    );

    list.innerHTML = '';
    let hiddenCount = 0;

    const keepInBs = (a) => !a.isArchived || Math.abs(round2(balances[a.id] || 0)) >= 0.01;
    const assets = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_') && keepInBs(a)));
    const cxcAccounts = financeData.customAccounts.filter(a => a.id.startsWith('CxC_'));
    const cards = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'credit_card' && keepInBs(a)));
    const debts = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'debt' && balances[a.id] > 0));

    const iconKeyByCat = { asset: 'bank', credit_card: 'card', debt: 'scale', pocket: 'piggy' };
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const chevronSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

    const buildMateIconBox = (iconName, entityRef, fallbackKey) => (
        window.LumenUI?.buildEntityIconBoxHtml
            ? window.LumenUI.buildEntityIconBoxHtml({ iconName, entity: entityRef, fallbackKey, iconSize: 16 })
            : `<span class="entity-icon-box">${renderIcon(iconName, 16)}</span>`
    );

    const buildCleanBsRow = ({ label, iconHtml, amountVal, toneColor, isDefault = false, onClickFn }) => {
        const row = document.createElement('div');
        row.className = 'bs-row';
        row.setAttribute('role', 'button');
        row.tabIndex = 0;

        const activateRow = (e) => {
            e.stopPropagation();
            if (typeof onClickFn === 'function') onClickFn();
        };

        row.addEventListener('click', activateRow);
        row.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activateRow(e);
            }
        });

        const defaultStarHtml = isDefault
            ? '<span class="bs-default-star" title="Cuenta predeterminada" aria-label="Cuenta predeterminada" style="color:var(--accent); display:inline-flex; align-items:center; flex-shrink:0;"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>'
            : '';

        row.innerHTML = `
            <span class="bs-row-left" style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                ${iconHtml}
                <strong class="bs-row-label" style="font-size:0.8125rem; font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${label}</strong>
                ${defaultStarHtml}
            </span>
            <strong class="bs-row-amount privacy-sensitive" style="color:${toneColor}; font-size:0.8438rem; font-weight:800; white-space:nowrap; flex-shrink:0; font-variant-numeric:tabular-nums lining-nums;">${formatMoneyHtml(amountVal)}</strong>
        `;
        return row;
    };

    const collectAccItems = (accGroup) => {
        const items = [];
        let groupTotal = 0;

        accGroup.forEach(acc => {
            const bal = round2(balances[acc.id] || 0);
            const isZero = Math.abs(bal) < 0.01;

            if (financeData.hideZeroAccounts && isZero && !acc.showWhenZero) {
                hiddenCount++;
                return;
            }

            const isLiab = isLiabilityCategory(acc.category);
            const displayVal = isZero ? 0 : (isLiab ? -bal : bal);
            groupTotal = round2(groupTotal + displayVal);

            const toneColor = isZero
                ? 'var(--text-muted)'
                : (displayVal < 0 ? 'var(--sem-danger)' : 'var(--text-main)');
            const safeAccLabel = esc(stripLeadingEmoji(acc.name));
            const iconHtml = buildMateIconBox(iconKeyByCat[acc.category] || 'bank', acc, acc.id);

            items.push({
                label: safeAccLabel,
                iconHtml,
                amountVal: displayVal,
                toneColor,
                isDefault: Boolean(acc.isDefault),
                onClickFn: () => { if (attemptCloseModals()) openAccountDetail(acc.id, 'home'); }
            });
        });

        return { items, groupTotal };
    };

    const appendCollapsibleGroup = ({ groupKey, title, subtitle, iconHtml, totalVal, totalColor, items }) => {
        if (!Array.isArray(items) || items.length === 0) return;

        const det = document.createElement('details');
        det.className = 'bs-group-card';
        det.setAttribute('data-bs-group', groupKey);
        if (prevOpenGroups.has(groupKey)) det.open = true;

        det.addEventListener('click', (e) => e.stopPropagation());

        const sum = document.createElement('summary');
        sum.className = 'bs-group-head';
        sum.innerHTML = `
            <span class="bs-group-left">
                ${iconHtml}
                <span class="bs-group-copy">
                    <span class="bs-group-title">${esc(title)}</span>
                    <span class="bs-group-sub">${esc(subtitle)}</span>
                </span>
            </span>
            <span class="bs-group-right">
                <strong class="bs-group-total privacy-sensitive" style="color:${totalColor};">${formatMoneyHtml(totalVal)}</strong>
                <span class="bs-group-chevron" aria-hidden="true">${chevronSvg}</span>
            </span>
        `;

        const body = document.createElement('div');
        body.className = 'bs-group-body';
        items.forEach(item => body.appendChild(buildCleanBsRow(item)));

        det.appendChild(sum);
        det.appendChild(body);
        list.appendChild(det);
    };

    const assetGroup = collectAccItems(assets);
    const cardGroup = collectAccItems(cards);
    const debtGroup = collectAccItems(debts);

    if (toggleZeroBtn) {
        toggleZeroBtn.textContent = financeData.hideZeroAccounts
            ? (hiddenCount > 0 ? `Ver todas (+${hiddenCount})` : 'Ver todas')
            : 'Ocultar $0';
    }

    appendCollapsibleGroup({
        groupKey: 'assets',
        title: 'Cuentas',
        subtitle: `${assetGroup.items.length} ${assetGroup.items.length === 1 ? 'cuenta' : 'cuentas'}`,
        iconHtml: buildMateIconBox('bank', assets[0] || null, 'Cuentas'),
        totalVal: assetGroup.groupTotal,
        totalColor: assetGroup.groupTotal < 0 ? 'var(--sem-danger)' : (Math.abs(assetGroup.groupTotal) < 0.01 ? 'var(--text-muted)' : 'var(--text-main)'),
        items: assetGroup.items
    });

    appendCollapsibleGroup({
        groupKey: 'cards',
        title: 'Tarjetas',
        subtitle: `${cardGroup.items.length} ${cardGroup.items.length === 1 ? 'tarjeta' : 'tarjetas'}`,
        iconHtml: buildMateIconBox('card', cards[0] || null, 'Tarjetas'),
        totalVal: cardGroup.groupTotal,
        totalColor: cardGroup.groupTotal < 0 ? 'var(--sem-danger)' : (Math.abs(cardGroup.groupTotal) < 0.01 ? 'var(--text-muted)' : 'var(--sem-income)'),
        items: cardGroup.items
    });

    appendCollapsibleGroup({
        groupKey: 'debts',
        title: 'Préstamos',
        subtitle: `${debtGroup.items.length} ${debtGroup.items.length === 1 ? 'crédito' : 'créditos'}`,
        iconHtml: buildMateIconBox('scale', debts[0] || null, 'Préstamos'),
        totalVal: debtGroup.groupTotal,
        totalColor: debtGroup.groupTotal < 0 ? 'var(--sem-danger)' : 'var(--text-muted)',
        items: debtGroup.items
    });

    const otherItems = [];
    let otherTotal = 0;

    const cxcTotal = round2(cxcAccounts.reduce((sum, a) => sum + Math.max(0, round2(balances[a.id] || 0)), 0));
    if (cxcTotal > 0) {
        otherTotal = round2(otherTotal + cxcTotal);
        otherItems.push({
            label: 'Deudas a favor',
            iconHtml: buildMateIconBox('users', null, 'Deudas a favor'),
            amountVal: cxcTotal,
            toneColor: 'var(--sem-income)',
            onClickFn: () => { if (attemptCloseModals()) openReceivablesModal(); }
        });
    }

    if (snap.pocketsTotal > 0) {
        otherTotal = round2(otherTotal + snap.pocketsTotal);
        otherItems.push({
            label: 'Bolsillos de ahorro',
            iconHtml: buildMateIconBox('piggy', (financeData.pockets || [])[0] || null, 'Bolsillos'),
            amountVal: snap.pocketsTotal,
            toneColor: 'var(--sem-savings)',
            onClickFn: () => {
                if (attemptCloseModals()) {
                    document.getElementById('pockets-modal')?.classList.remove('hidden');
                    renderPocketsView();
                }
            }
        });
    }

    if (snap.visibleFixedAssetsTotal > 0) {
        otherTotal = round2(otherTotal + snap.visibleFixedAssetsTotal);
        otherItems.push({
            label: 'Activos fijos',
            iconHtml: buildMateIconBox('diamond', null, 'Activos fijos'),
            amountVal: snap.visibleFixedAssetsTotal,
            toneColor: 'var(--text-main)',
            onClickFn: () => {
                if (attemptCloseModals()) {
                    document.getElementById('assets-modal')?.classList.remove('hidden');
                    renderAssetsBreakdown();
                }
            }
        });
    }

    appendCollapsibleGroup({
        groupKey: 'other_assets',
        title: 'Otros activos',
        subtitle: otherItems.length === 1 ? otherItems[0].label : `${otherItems.length} rubros`,
        iconHtml: buildMateIconBox('piggy', (financeData.pockets || [])[0] || null, 'Otros activos'),
        totalVal: otherTotal,
        totalColor: 'var(--sem-income)',
        items: otherItems
    });

    if (list.children.length === 0) {
        list.innerHTML = '<div class="extra-widget-empty">Todas las cuentas están en $ 0,00.</div>';
    }
};

const renderDashboardCardsSummary = (balances) => {
    if (typeof syncDashboardWidgetsVisibility === 'function') syncDashboardWidgetsVisibility();
    const widget = document.getElementById('dashboard-cards-widget');
    const badge = document.getElementById('dash-tc-count-badge');
    const list = document.getElementById('dash-tc-list');
    if (!widget || !list) return;

    const cards = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'credit_card'));
    if (cards.length === 0) {
        widget.classList.add('hidden');
        return;
    }

    widget.classList.remove('hidden');
    if (!isDashboardEditMode && typeof isDashboardWidgetEnabled === 'function' && !isDashboardWidgetEnabled('credit-cards')) return;

    let totalCardsDebt = 0, totalCardsLimit = 0, totalMinQuotas = 0;
    cards.forEach(card => {
        const debt = Math.max(0, round2(balances[card.id] || 0));
        totalCardsDebt = round2(totalCardsDebt + debt);
        totalCardsLimit = round2(totalCardsLimit + round2(card.creditLimit || 0));
        const activeCyc = typeof getCardActivePayCycle === 'function' ? getCardActivePayCycle(card, currentDate) : null;
        const cycSt = (activeCyc && debt > 0 && typeof getLiabilityDueCycleState === 'function')
            ? getLiabilityDueCycleState(card, debt, activeCyc.activePayDate, currentDate)
            : null;
        const remMin = cycSt ? cycSt.remainingQuota : calculateCardMinPaymentEstimate(card, debt).totalMinPayment;
        totalMinQuotas = round2(totalMinQuotas + remMin);
    });

    const totalCardsAvailable = Math.max(0, round2(totalCardsLimit - totalCardsDebt));
    const utilPct = totalCardsLimit > 0 ? Math.min(100, (totalCardsDebt / totalCardsLimit) * 100) : 0;

    if (badge) {
        badge.innerText = `${utilPct.toFixed(0)}% cupo usado`;
        badge.className = '';
        badge.style.color = utilPct <= 30 ? 'var(--sem-income)' : (utilPct <= 70 ? 'var(--sem-alert)' : 'var(--sem-danger)');
    }

    if (document.getElementById('dash-tc-total-debt')) document.getElementById('dash-tc-total-debt').innerHTML = formatMoneyHtml(totalCardsDebt);
    if (document.getElementById('dash-tc-total-avail')) document.getElementById('dash-tc-total-avail').innerHTML = formatMoneyHtml(totalCardsAvailable);
    if (document.getElementById('dash-tc-monthly-quota')) document.getElementById('dash-tc-monthly-quota').innerHTML = formatMoneyHtml(totalMinQuotas);

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const isExpanded = widget.dataset.cardsExpanded === '1';
    const visibleCards = isExpanded ? cards : cards.slice(0, 3);

    document.getElementById('dash-tc-deck-nav')?.remove();
    list.className = 'lw-cc-list';
    list.innerHTML = '';

    visibleCards.forEach(card => {
        const debt = Math.max(0, round2(balances[card.id] || 0));
        const limit = round2(card.creditLimit || 0);
        const pct = limit > 0 ? Math.min(100, Math.max(0, Math.round((debt / limit) * 100))) : 0;
        const barColor = pct > 80 ? 'var(--sem-danger)' : (pct > 50 ? 'var(--sem-alert)' : 'var(--sem-income)');
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(card, card.id)
            : { softBg: 'var(--surface-subtle)', fgOnCard: 'var(--accent)' };

        const activeCyc = typeof getCardActivePayCycle === 'function' ? getCardActivePayCycle(card, currentDate) : null;
        const cycSt = (activeCyc && debt > 0 && typeof getLiabilityDueCycleState === 'function')
            ? getLiabilityDueCycleState(card, debt, activeCyc.activePayDate, currentDate)
            : null;
        const payMeta = (cycSt && cycSt.isPaid && debt > 0)
            ? `<span style="color:var(--sem-income); font-weight:700;">Al día</span>`
            : `<span>Pago ${card.paymentDay || '-'}</span>`;

        const row = document.createElement('div');
        row.className = 'lw-cc-row';
        row.onclick = (e) => {
            e.stopPropagation();
            if (attemptCloseModals()) openAccountDetail(card.id, 'home');
        };
        row.innerHTML = `
            <span class="lw-cc-glyph" style="--entity-fg:${tokens.fgOnCard};" aria-hidden="true"></span>
            <div class="lw-cc-body">
                <div class="lw-cc-top">
                    <strong class="lw-cc-name">${esc(stripLeadingEmoji(card.name))}</strong>
                    <strong class="lw-cc-debt privacy-sensitive">${formatMoneyHtml(debt)}</strong>
                </div>
                <div class="lw-cc-bottom">
                    <span class="lw-cc-util-inline">
                        <span class="lw-cc-micro-track" aria-hidden="true"><span class="lw-cc-micro-fill" style="display:block; width:${pct}%; background-color:${barColor};"></span></span>
                        <span>${pct}% ·</span>
                        ${payMeta}
                    </span>
                    <span class="lw-cc-avail privacy-sensitive">Disp. ${formatCompact(Math.max(0, limit - debt))}</span>
                </div>
            </div>
        `;
        list.appendChild(row);
    });

    if (cards.length > 3) {
        const moreBtn = document.createElement('button');
        moreBtn.type = 'button';
        moreBtn.className = 'lw-inline-more-btn';
        const hiddenCnt = cards.length - 3;
        moreBtn.textContent = isExpanded
            ? 'Mostrar menos ▴'
            : `Ver ${hiddenCnt} tarjeta${hiddenCnt === 1 ? '' : 's'} más (${cards.length}) ▾`;
        moreBtn.onclick = (ev) => {
            ev.stopPropagation();
            widget.dataset.cardsExpanded = isExpanded ? '0' : '1';
            renderDashboardCardsSummary(balances);
        };
        list.appendChild(moreBtn);
    }
    syncDashboardBentoLayout();
};

const renderDashboardDebtsSummary = (balances) => {
    const widget = document.getElementById('dashboard-debts-widget');
    const badge = document.getElementById('dash-debts-count-badge');
    const list = document.getElementById('dash-debts-list');

    // Actualizar en paralelo los widgets enriquecidos y los 5 nuevos widgets de consulta
    renderExpandedAndExtraWidgets(balances);

    if (!widget || !list) return;

    const debts = sortAlphabeticallyWithDefault(
        /* === AUDIT R90: FORMAL DEBTS WIDGET === */ financeData.customAccounts.filter(a => a.category === 'debt' && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_') && (round2(balances[a.id] || 0) > 0 || a.showWhenZero))
    );
    if (debts.length === 0) {
        widget.classList.add('hidden');
        return;
    }

    widget.classList.remove('hidden');
    if (!isDashboardEditMode && typeof isDashboardWidgetEnabled === 'function' && !isDashboardWidgetEnabled('debts-summary')) return;
    const wasDebtsOpen = Boolean(list.querySelector('details.dash-collapse-list')?.open);
    list.innerHTML = '';
    const debtsChevronSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
    const debtsDetails = document.createElement('details');
    debtsDetails.className = 'dash-collapse-list';
    debtsDetails.style.marginTop = '0';
    const defaultOpenOnDesktop = Boolean(window.matchMedia?.('(min-width: 1024px)')?.matches) && list.dataset.userToggledDebts !== 'closed';
    if (wasDebtsOpen || defaultOpenOnDesktop) debtsDetails.open = true;
    debtsDetails.addEventListener('toggle', () => {
        list.dataset.userToggledDebts = debtsDetails.open ? 'open' : 'closed';
    });
    debtsDetails.addEventListener('click', (e) => e.stopPropagation());
    debtsDetails.innerHTML = `
        <summary class="dash-collapse-head">
            <span>Ver ${debts.length} préstamo${debts.length !== 1 ? 's' : ''}</span>
            <span class="bs-group-chevron" aria-hidden="true">${debtsChevronSvg}</span>
        </summary>
        <div class="dash-collapse-body"></div>
    `;
    const debtsBody = debtsDetails.querySelector('.dash-collapse-body');
    list.appendChild(debtsDetails);

    let totalDebtsBalance = 0, totalOriginalDebts = 0, totalMonthlyQuotas = 0;
    debts.forEach(debt => {
        const bal = Math.max(0, round2(balances[debt.id] || 0));
        const qInfo = getDebtMonthlyQuotaBreakdown(debt, bal);
        const isRevolving = debt.debtType === 'revolving';
        const sumActiveOrig = isRevolving
            ? round2((qInfo.subPurchases || []).reduce((s, p) => s + round2(p.tx?.amount || 0), 0))
            : 0;
        const amortRef = Math.max(round2(debt.debtOriginal || 0), sumActiveOrig, bal);

        totalDebtsBalance = round2(totalDebtsBalance + bal);
        totalOriginalDebts = round2(totalOriginalDebts + amortRef);
        if (bal > 0) totalMonthlyQuotas = round2(totalMonthlyQuotas + qInfo.totalQuota);
    });

    const amortPct = totalOriginalDebts > 0 ? Math.min(100, (Math.max(0, round2(totalOriginalDebts - totalDebtsBalance)) / totalOriginalDebts) * 100) : 0;
    if (badge) badge.innerText = `${debts.length} activo${debts.length !== 1 ? 's' : ''}`;
    const amortBar = document.getElementById('dash-debts-amort-bar');
    if (amortBar) amortBar.style.width = `${amortPct.toFixed(1)}%`;
    if (document.getElementById('dash-debts-total-bal')) document.getElementById('dash-debts-total-bal').innerHTML = formatMoneyHtml(totalDebtsBalance);
    if (document.getElementById('dash-debts-monthly-quota')) document.getElementById('dash-debts-monthly-quota').innerHTML = formatMoneyHtml(totalMonthlyQuotas);
    if (document.getElementById('dash-debts-avg-progress')) document.getElementById('dash-debts-avg-progress').innerText = `${amortPct.toFixed(0)}%`;

    const escD = window.escapeHtml || ((s) => String(s ?? ''));
    const compBar = document.getElementById('dash-debts-comp-bar');
    const compParts = [];

    debts.forEach(debt => {
        const bal = Math.max(0, round2(balances[debt.id] || 0));
        const totQ = debt.debtTotalQuotes || 1, paidQ = debt.debtPaidQuotes || 0;
        const rate = debt.debtRate || 0;
        const qInfo = getDebtMonthlyQuotaBreakdown(debt, bal);
        const isRevolving = debt.debtType === 'revolving';
        const hasRevLimit = isRevolving && debt.hasCreditLimit && round2(debt.creditLimit || 0) > 0;
        const sumActiveOrig = isRevolving
            ? round2((qInfo.subPurchases || []).reduce((s, p) => s + round2(p.tx?.amount || 0), 0))
            : 0;
        const amortRef = Math.max(bal, round2(debt.debtOriginal || 0), sumActiveOrig);

        const pctNum = hasRevLimit
            ? Math.min(100, Math.max(0, Math.round((bal / Math.max(1, round2(debt.creditLimit))) * 100)))
            : (amortRef > 0 ? Math.min(100, Math.max(0, Math.round((Math.max(0, round2(amortRef - bal)) / amortRef) * 100))) : 0);

        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(debt, debt.id)
            : { softBg: 'var(--surface-subtle)', fgOnCard: 'var(--accent)' };

        if (bal > 0 && totalDebtsBalance > 0) {
            const shareW = Math.max(4, Math.round((bal / totalDebtsBalance) * 100));
            compParts.push(`<div class="lw-seg-part" style="width:${shareW}%; background-color:${tokens.fgOnCard};" title="${escD(stripLeadingEmoji(debt.name))}"></div>`);
        }

        const monthlyPay = qInfo.totalQuota;
        const labelProgress = qInfo.subPurchases.length > 0
            ? (isRevolving ? `${qInfo.subPurchases.length} comp.` : `${paidQ}/${totQ}c`)
            : `${paidQ}/${totQ} cuotas`;
        const metaParts = [];
        if (debt.paymentDay) metaParts.push(`Pago ${debt.paymentDay}`);
        metaParts.push(labelProgress);
        if (rate > 0) metaParts.push(`${String(rate).replace('.', ',')}%`);
        if (debt.payrollDeduction) metaParts.push('Libranza');

        const row = document.createElement('div');
        row.className = 'lw-loan-row';
        row.onclick = (e) => {
            e.stopPropagation();
            if (attemptCloseModals()) openAccountDetail(debt.id, 'home');
        };
        row.innerHTML = `
            <span class="lw-loan-pct-badge" style="--entity-soft:${tokens.softBg}; --entity-fg:${tokens.fgOnCard};">${pctNum}%</span>
            <div class="lw-loan-copy">
                <strong class="lw-loan-title">${escD(stripLeadingEmoji(debt.name))}${isRevolving ? ' <small style="color:var(--sem-alert); font-weight:700;">· Rotativo</small>' : ''}</strong>
                <span class="lw-loan-sub">${escD(metaParts.join(' · '))}</span>
            </div>
            <div class="lw-loan-right">
                <strong class="lw-loan-bal privacy-sensitive">${formatCompact(bal)}</strong>
                <span class="lw-loan-quota privacy-sensitive">${formatCompact(monthlyPay)}/m</span>
            </div>
        `;
        debtsBody.appendChild(row);
    });

    if (compBar) {
        compBar.innerHTML = compParts.join('');
    }
};

const renderExpandedAndExtraWidgets = (balances = currentBalances) => {
    ensureCustomDashboardWidgetShells();
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const vMonthId = getMonthId(viewDate);
    const cMonthId = getMonthId(currentDate);
    const cachedSnap = window._lumenDashSnapCache;
    const snap = (cachedSnap && cachedSnap.monthId === vMonthId && cachedSnap.snap)
        ? cachedSnap.snap
        : (typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(vMonthId) : { bals: balances || {}, assetsTotal: 0, liabilitiesTotal: 0, allPocketsTotal: 0, pocketsTotal: 0, cxcTotal: 0, fixedAssetsTotal: 0, visibleFixedAssetsTotal: 0, netWorth: 0 });

    // A. Enriquecer Metas de Ahorro (savings-goals · Barra segmentada + filas planas)
    if (isDashboardEditMode || isDashboardWidgetEnabled('savings-goals')) {
        const pockets = Array.isArray(financeData.pockets) ? financeData.pockets : [];
        let totalSaved = 0, totalGoals = 0, totalYields = 0, totalQuota = 0;
        const enrichedPockets = pockets.map(p => {
            const m = typeof computePocketMetrics === 'function'
                ? computePocketMetrics(p)
                : { balance: round2((p.principal || 0) + (p.yields || 0)), goal: round2(p.goal || 0), yields: round2(p.yields || 0), pct: 0, suggestedQuota: 0 };
            totalSaved = round2(totalSaved + m.balance);
            totalGoals = round2(totalGoals + m.goal);
            totalYields = round2(totalYields + (p.yields || 0));
            totalQuota = round2(totalQuota + (m.activeQuota || p.customQuota || m.suggestedQuota || 0));
            const pct = m.goal > 0 ? Math.min(100, Math.round((m.balance / m.goal) * 100)) : (m.balance > 0 ? 100 : 0);
            const tokens = window.LumenTheme?.resolveEntityTokens
                ? window.LumenTheme.resolveEntityTokens(p, p.id || p.name)
                : { fgOnCard: 'var(--accent)' };
            return { name: stripLeadingEmoji(p.name), balance: m.balance, goal: m.goal, pct, color: tokens.fgOnCard };
        }).sort((a, b) => b.balance - a.balance);

        const savBadge = document.getElementById('dash-savings-count-badge');
        if (savBadge) {
            savBadge.textContent = pockets.length > 0 ? `${pockets.length} bolsillo${pockets.length === 1 ? '' : 's'} ›` : 'Crear ›';
            savBadge.className = 'section-link-btn';
        }
        const savTotalEl = document.getElementById('dash-savings-total-val');
        const savGoalEl = document.getElementById('dash-savings-goal-val');
        const savYieldsEl = document.getElementById('dash-savings-yields-val');
        if (savTotalEl) savTotalEl.innerHTML = formatMoneyHtml(totalSaved);
        if (savGoalEl) {
            savGoalEl.textContent = totalGoals > 0 ? `de ${formatCompact(totalGoals)}` : 'Sin meta global';
        }
        if (savYieldsEl) {
            savYieldsEl.textContent = (totalQuota > 0 && totalYields === 0)
                ? `· Cuota ${formatCompact(totalQuota)}/m`
                : (totalYields > 0 ? `· +${formatCompact(totalYields)} rendim.` : '');
        }

        const compBar = document.getElementById('dash-savings-comp-bar');
        if (compBar) {
            const denom = Math.max(totalGoals, totalSaved, 1);
            const segs = enrichedPockets
                .filter(pk => pk.balance > 0)
                .map(pk => {
                    const w = Math.max(1.5, (pk.balance / denom) * 100);
                    return `<div class="lw-sav-comp-seg" style="width:${w.toFixed(1)}%; background-color:${pk.color};" title="${esc(pk.name)}"></div>`;
                });
            compBar.innerHTML = segs.join('');
            compBar.classList.toggle('hidden', segs.length === 0);
        }

        document.getElementById('dash-pockets-rail-nav')?.remove();
        const topPocketsEl = document.getElementById('dash-savings-top-pockets');
        if (topPocketsEl) {
            if (enrichedPockets.length === 0) {
                topPocketsEl.className = '';
                topPocketsEl.innerHTML = `<small style="display:block; color:var(--text-muted); font-size:0.7188rem;">Crea un bolsillo para seguir tus objetivos mes a mes.</small>`;
            } else {
                const savWidget = document.getElementById('widget-savings-goals');
                const savExpanded = savWidget?.dataset.pocketsExpanded === '1';
                const visiblePockets = savExpanded ? enrichedPockets : enrichedPockets.slice(0, 3);

                topPocketsEl.className = 'lw-sav-list';
                topPocketsEl.innerHTML = visiblePockets.map(pk => `
                    <div class="lw-sav-row">
                        <span class="lw-sav-row-left">
                            <span class="lw-sav-dot" style="--entity-fg:${pk.color};" aria-hidden="true"></span>
                            <span class="lw-sav-name">${esc(pk.name)}</span>
                        </span>
                        <span class="lw-sav-row-right">
                            <strong class="lw-sav-amt privacy-sensitive">${formatMoneyHtml(pk.balance)}</strong>
                            <span class="lw-sav-pct ${pk.pct >= 100 ? 'is-done' : ''}">${pk.pct}%</span>
                        </span>
                    </div>
                `).join('');

                if (enrichedPockets.length > 3) {
                    const moreBtn = document.createElement('button');
                    moreBtn.type = 'button';
                    moreBtn.className = 'lw-inline-more-btn';
                    moreBtn.textContent = savExpanded
                        ? 'Mostrar menos ▴'
                        : `Ver los ${enrichedPockets.length} bolsillos ▾`;
                    moreBtn.onclick = (ev) => {
                        ev.stopPropagation();
                        if (savWidget) {
                            savWidget.dataset.pocketsExpanded = savExpanded ? '0' : '1';
                            renderExpandedAndExtraWidgets(balances);
                        }
                    };
                    topPocketsEl.appendChild(moreBtn);
                }
            }
        }
    }

    // B. Enriquecer Salud Financiera (financial-health)
    if (isDashboardEditMode || isDashboardWidgetEnabled('financial-health')) {
        const pillarsBox = document.getElementById('dash-health-pillars-mini');
        const capStrip = document.getElementById('dash-health-capacity-strip');
        const cachedHealth = window._lumenDashHealthCache;
        const hData = (cachedHealth && cachedHealth.monthId === vMonthId && cachedHealth.data)
            ? cachedHealth.data
            : (typeof calculateFinancialHealth === 'function' ? calculateFinancialHealth(vMonthId, snap) : null);
        const capData = typeof calculateBorrowingCapacity === 'function' ? calculateBorrowingCapacity(vMonthId) : null;

        if (pillarsBox && hData) {
            const sc = hData.scores || { flow: 0, liquidity: 0, debt: 0, networth: 0 };
            const mt = hData.metrics || {};
            const toneColor = (val) => hData.isNeutral ? 'var(--text-muted)' : (val >= 80 ? 'var(--sem-income)' : (val >= 50 ? 'var(--sem-alert)' : 'var(--sem-danger)'));
            const items = [
                { label: 'Flujo', val: hData.isNeutral ? '--' : `${Math.round(mt.savingsMargin ?? sc.flow)}%`, score: sc.flow },
                { label: 'Liquidez', val: hData.isNeutral ? '--' : `${Number(mt.monthsReserve || 0).toFixed(1).replace('.', ',')}m`, score: sc.liquidity },
                { label: 'Deuda', val: hData.isNeutral ? '--' : `${Math.round(capData?.usedPct ?? mt.debtBurden ?? 0)}%`, score: sc.debt },
                { label: 'Solvencia', val: hData.isNeutral ? '--' : `${Math.round(sc.networth)}/100`, score: sc.networth }
            ];
            pillarsBox.className = 'lw-pillar-grid';
            pillarsBox.innerHTML = items.map(p => {
                const pct = hData.isNeutral ? 0 : Math.max(4, Math.min(100, Math.round(Number(p.score) || 0)));
                const clr = toneColor(p.score);
                return `
                    <div class="lw-pillar-item">
                        <div class="lw-pillar-top">
                            <small>${p.label}</small>
                            <strong style="color:${clr};">${p.val}</strong>
                        </div>
                        <div class="lw-pillar-track">
                            <div class="lw-pillar-fill" style="width:${pct}%; background-color:${clr};"></div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        const arcFill = document.getElementById('dash-health-arc-fill');
        if (arcFill && hData) {
            const gScore = hData.isNeutral ? 0 : Math.max(0, Math.min(100, Number(hData.scores?.global) || 0));
            arcFill.style.strokeDashoffset = String((150.8 - (150.8 * gScore / 100)).toFixed(1));
            arcFill.style.stroke = hData.isNeutral
                ? 'var(--border-color)'
                : (gScore >= 80 ? 'var(--sem-income)' : (gScore >= 50 ? 'var(--sem-alert)' : 'var(--sem-danger)'));
        }

        if (capStrip && capData) {
            if (capData.baseIncome <= 0) {
                capStrip.className = 'widget-mini-footer-pill';
                capStrip.innerHTML = `<span>Capacidad de cuota mensual</span><strong style="color:var(--text-muted);">Configura ingresos</strong>`;
            } else if (capData.availableMonthlyCapacity > 0) {
                capStrip.className = 'lw-flow-inline';
                capStrip.innerHTML = `<span>Cupo cuota libre (${capData.maxPct}% máx.)</span><strong class="positive privacy-sensitive">${formatCompact(capData.availableMonthlyCapacity)}/mes</strong>`;
            } else {
                capStrip.className = 'lw-alert-strip is-danger';
                capStrip.innerHTML = `<span style="color:var(--text-main); font-weight:600;">Carga de deuda (${Math.round(capData.usedPct)}%)</span><strong class="negative">Cupo al límite</strong>`;
            }
        }
    }

    // Limpiar prefijo "Disponible:" / "Sobregiro:" del monto en Presupuesto del mes
    const budRemEl = document.getElementById('dash-budget-rem-text');
    const budKickEl = document.getElementById('dash-budget-rem-kicker');
    if (budRemEl && budKickEl) {
        const rawTxt = (budRemEl.textContent || '').trim();
        const mPref = rawTxt.match(/^([^:$]+):\s*(.+)$/);
        if (mPref) {
            budKickEl.textContent = mPref[1].trim();
            budRemEl.textContent = mPref[2].trim();
        }
    }

    // C. Widget Nuevo 1: Pagos Recurrentes (recurring-summary)
    const recWidgetBody = document.querySelector('#dashboard-recurring-widget .extra-widget-body');
    if (recWidgetBody && (isDashboardEditMode || isDashboardWidgetEnabled('recurring-summary'))) {
        const activeSubs = (financeData.subscriptions || []).filter(s => s && s.status === 'active' && s.type !== 'income' && !s.isPatrimonialOnly);
        let monthlyTotal = 0, paidMonthAmt = 0, pendMonthAmt = 0, paidCount = 0;
        const upcomingRows = [];

        activeSubs.forEach(s => {
            const eq = typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(s) : round2(s.amount || 0);
            const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(s) : round2(s.amount || 0);
            monthlyTotal = round2(monthlyTotal + eq);
            const paidNow = typeof isRecurringPaidInMonth === 'function' ? isRecurringPaidInMonth(s, vMonthId) : (s.lastPaidMonthId === vMonthId);
            const dueThisMonth = typeof isRecurringDueInMonth === 'function'
                ? (isRecurringDueInMonth(s, vMonthId) || s.cycle === 'monthly' || s.cycle === 'weekly')
                : (!s.nextBillingDate || s.nextBillingDate.startsWith(vMonthId) || s.cycle === 'monthly' || s.cycle === 'weekly');
            if (paidNow) {
                paidCount++;
                paidMonthAmt = round2(paidMonthAmt + amtCop);
            } else if (dueThisMonth) {
                pendMonthAmt = round2(pendMonthAmt + amtCop);
            }
            upcomingRows.push({ sub: s, amtCop, paidNow });
        });

        upcomingRows.sort((a, b) => {
            if (a.paidNow !== b.paidNow) return a.paidNow ? 1 : -1;
            return String(a.sub.nextBillingDate || '9999').localeCompare(String(b.sub.nextBillingDate || '9999'));
        });

        const totalCycle = round2(paidMonthAmt + pendMonthAmt);
        const pctPaid = totalCycle > 0 ? Math.min(100, Math.round((paidMonthAmt / totalCycle) * 100)) : (activeSubs.length > 0 && pendMonthAmt === 0 ? 100 : 0);

        recWidgetBody.innerHTML = `
            <div class="lw-head">
                <div class="lw-head-left">
                    <span class="lw-head-icon" aria-hidden="true">${renderIcon('repeat', 14)}</span>
                    <h3 class="lw-head-title">Pagos recurrentes</h3>
                </div>
                <div class="lw-head-right">
                    <span class="widget-badge ${pendMonthAmt === 0 && activeSubs.length > 0 ? 'good' : 'neutral'}">
                        ${activeSubs.length > 0 ? `${paidCount}/${activeSubs.length}` : '0'}
                    </span>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            </div>
            ${activeSubs.length === 0
                ? `<div class="extra-widget-empty">Sin pagos recurrentes. Toca para agregarlos.</div>`
                : `
                    <div class="lw-hero-block">
                        <strong class="lw-val-lg privacy-sensitive">${formatCompact(monthlyTotal)}<span style="font-size:0.6875rem; font-weight:600; color:var(--text-muted);">/mes</span></strong>
                        <span class="lw-sub-line">Por pagar: <b class="${pendMonthAmt > 0 ? 'negative' : 'positive'} privacy-sensitive">${formatCompact(pendMonthAmt)}</b></span>
                    </div>
                    <div class="lw-bar-track" aria-hidden="true">
                        <div class="lw-bar-fill" style="width:${pctPaid}%; background-color:var(--sem-income);"></div>
                    </div>
                    <div>
                        ${upcomingRows.slice(0, 2).map(({ sub, amtCop, paidNow }) => {
                            const dLabel = sub.nextBillingDate ? `Día ${parseInt(sub.nextBillingDate.split('-')[2], 10) || ''}` : 'Mes';
                            return `
                                <div class="extra-widget-row">
                                    <span style="min-width:0; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:700; color:var(--text-main);">
                                        ${esc(stripLeadingEmoji(sub.name))} <small style="color:var(--text-muted); font-weight:600;">· ${dLabel}</small>
                                    </span>
                                    <span class="privacy-sensitive" style="font-weight:800; flex-shrink:0; color:${paidNow ? 'var(--sem-income)' : 'var(--text-main)'};">
                                        ${formatCompact(amtCop)}
                                    </span>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `}
        `;
    }

// D. Widget Nuevo 2: Top Gastos del Mes (top-expenses · Arquetipo B / tira colapsable en vacío)
    const topExpBody = document.querySelector('#dashboard-top-expenses-widget .extra-widget-body');
    if (topExpBody && (isDashboardEditMode || isDashboardWidgetEnabled('top-expenses'))) {
        const [vY, vM] = vMonthId.split('-').map(Number);
        const catTotals = [];
        let grandExp = 0;

        (financeData.categories?.expense || []).filter(c => !c.isArchived).forEach(cat => {
            let raw = 0, ref = 0;
            (financeData.transactions || []).forEach(t => {
                if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || getTxMonthId(t) !== vMonthId || t.isAdjustment || !isTxClosed(t)) return;
                if (t.type === 'expense' && t.category === cat.name) raw = round2(raw + round2(t.amount));
                else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === cat.name) ref = round2(ref + round2(t.amount));
            });
            const net = Math.max(0, round2(raw - ref));
            if (net > 0) {
                const lim = typeof getCategoryLimitForMonth === 'function' ? getCategoryLimitForMonth(cat, vM - 1, vY) : 0;
                grandExp = round2(grandExp + net);
                catTotals.push({ name: cleanCatName(cat.name), spent: net, limit: lim, over: lim > 0 && net > lim });
            }
        });
        catTotals.sort((a, b) => b.spent - a.spent);

        const heat = typeof computeCalendarHeatmapData === 'function' ? computeCalendarHeatmapData(viewDate, 'variable') : { avgDailySpend: 0, zeroSpendDays: 0 };

        if (catTotals.length === 0) {
            topExpBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('trending-up', 15)}</span>
                        <div class="lw-empty-copy">
                            <strong>Top gastos del mes</strong>
                            <small>Sin gastos cerrados en este periodo</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            topExpBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('trending-up', 14)}</span>
                        <h3 class="lw-head-title">Top gastos del mes</h3>
                    </div>
                    <div class="lw-head-right">
                        <strong class="privacy-sensitive" style="font-size:0.7812rem; font-weight:800; color:var(--text-main);">${formatCompact(grandExp)}</strong>
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:9px;">
                    ${catTotals.slice(0, 4).map(c => {
                        const share = grandExp > 0 ? Math.round((c.spent / grandExp) * 100) : 0;
                        return `
                            <div style="display:flex; flex-direction:column; gap:4px;">
                                <div style="display:flex; justify-content:space-between; align-items:baseline; font-size:0.7812rem; gap:8px;">
                                    <span style="min-width:0; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--text-main);">
                                        ${esc(c.name)}${c.over ? ' <b class="negative" style="font-size:0.6562rem;">· Excedido</b>' : ''}
                                    </span>
                                    <span class="privacy-sensitive" style="flex-shrink:0; font-variant-numeric:tabular-nums;"><b style="color:var(--text-main);">${formatCompact(c.spent)}</b> <small style="color:var(--text-muted);">${share}%</small></span>
                                </div>
                                <div class="lw-pillar-track">
                                    <div class="lw-pillar-fill" style="width:${share}%; background-color:${c.over ? 'var(--sem-danger)' : 'var(--accent)'};"></div>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="lw-flow-inline">
                    <span>Días en $0: <b class="positive">${heat.zeroSpendDays || 0}d</b></span>
                    <span class="privacy-sensitive">Ritmo activo: <b style="color:var(--text-main);">${formatCompact(heat.avgDailySpend || 0)}/d</b></span>
                </div>
            `;
        }
    }

    // E. Widget Nuevo 3: Renta Fija CDT / CDAT (cdt-portfolio · Arquetipo D con madurez)
    const cdtBody = document.querySelector('#dashboard-cdt-widget .extra-widget-body');
    if (cdtBody && (isDashboardEditMode || isDashboardWidgetEnabled('cdt-portfolio'))) {
        const info = typeof getCDTPortfolioInsights === 'function' ? getCDTPortfolioInsights(currentDate) : null;
        let rawList = [];
        try { rawList = JSON.parse(localStorage.getItem('lumen_cdts_v1') || '[]'); } catch (_) { rawList = []; }
        const activeCdts = (Array.isArray(rawList) ? rawList : [])
            .filter(c => c && c.estado !== 'liquidado')
            .map(c => ({ c, st: typeof evaluateCDTStatus === 'function' ? evaluateCDTStatus(c, currentDate) : null }))
            .sort((a, b) => (a.st?.diasRestantes ?? 9999) - (b.st?.diasRestantes ?? 9999));

        const nextOne = activeCdts[0] || null;

        if (!info || info.cantidadActivos === 0) {
            cdtBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('award', 15)}</span>
                        <div class="lw-empty-copy">
                            <strong>Renta fija (CDT / CDAT)</strong>
                            <small>Sin títulos activos · Toca para simular</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            const matPct = info.rendimientoProyectadoTotal > 0
                ? Math.min(100, Math.round((info.rendimientoCausadoTotal / info.rendimientoProyectadoTotal) * 100))
                : 0;
            const dueTone = nextOne?.st?.estaVencido ? 'is-danger' : ((nextOne?.st?.diasRestantes ?? 99) <= 15 ? 'is-warn' : '');
            cdtBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('award', 14)}</span>
                        <h3 class="lw-head-title">Renta fija · ${info.cantidadActivos} activo${info.cantidadActivos === 1 ? '' : 's'}</h3>
                    </div>
                    <div class="lw-head-right">
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="lw-hero-split" style="align-items:flex-end;">
                    <div class="lw-hero-block" style="min-width:0;">
                        <span class="lw-sub-line">Capital invertido</span>
                        <strong class="lw-val-xl privacy-sensitive">${formatMoneyHtml(info.capitalTotal)}</strong>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                        <span class="lw-sub-line">Causado hoy</span>
                        <strong class="positive privacy-sensitive" style="font-size:0.9375rem; font-weight:800;">+${formatCompact(info.rendimientoCausadoTotal)}</strong>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; gap:4px;">
                    <div class="lw-bar-track" aria-hidden="true">
                        <div class="lw-bar-fill" style="width:${matPct}%; background-color:var(--sem-income);"></div>
                    </div>
                    <div style="display:flex; justify-content:space-between; font-size:0.6562rem; font-weight:600; color:var(--text-muted);">
                        <span>Madurez ${matPct}%</span>
                        <span class="privacy-sensitive">Meta neta: <b class="positive">+${formatCompact(info.rendimientoProyectadoTotal)}</b></span>
                    </div>
                </div>
                ${nextOne && nextOne.st ? `
                    <div class="lw-alert-strip ${dueTone}">
                        <span style="min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--text-muted);">
                            Próx.: <b style="color:var(--text-main);">${esc(nextOne.c.entidad || nextOne.c.nombre || nextOne.c.tipo || 'CDT')}</b>
                        </span>
                        <strong style="color:${nextOne.st.estaVencido ? 'var(--sem-danger)' : 'var(--accent-text, var(--accent))'}; flex-shrink:0;">
                            ${nextOne.st.estaVencido ? 'Vencido' : `En ${nextOne.st.diasRestantes}d`}
                        </strong>
                    </div>
                ` : ''}
            `;
        }
    }

    // F. Widget Nuevo 4: Cupo 4x1000 y Radar DIAN (tax-gmf-radar · Arquetipo B regulatorio)
    const taxBody = document.querySelector('#dashboard-tax-radar-widget .extra-widget-body');
    if (taxBody && (isDashboardEditMode || isDashboardWidgetEnabled('tax-gmf-radar'))) {
        let gmfHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7812rem;">
                <span style="color:var(--text-muted); font-weight:600;">Cuenta exenta 4×1000</span>
                <strong style="color:var(--accent-text, var(--accent)); font-weight:800;">Configurar ›</strong>
            </div>
        `;
        if (typeof getGmfAccountInfo === 'function' && typeof getMonthlyGmfUsedOutflows === 'function') {
            const exemptAcc = (financeData.customAccounts || []).find(a => a.category === 'asset' && a.gmfExempt)
                || (financeData.customAccounts || []).find(a => a.category === 'asset' && a.accountSubType === 'wallet');
            if (exemptAcc) {
                const gInfo = getGmfAccountInfo(exemptAcc);
                const used = getMonthlyGmfUsedOutflows(exemptAcc.id, cMonthId);
                const rem = Math.max(0, round2(gInfo.monthlyCapCop - used));
                const gPct = gInfo.monthlyCapCop > 0 ? Math.min(100, Math.round((used / gInfo.monthlyCapCop) * 100)) : 0;
                const barClr = gPct >= 90 ? 'var(--sem-danger)' : (gPct >= 75 ? 'var(--sem-alert)' : 'var(--sem-income)');
                gmfHtml = `
                    <div style="display:flex; flex-direction:column; gap:5px;">
                        <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
                            <span style="font-size:0.7812rem; font-weight:700; color:var(--text-main); min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                Libre 4×1000 · ${esc(stripLeadingEmoji(exemptAcc.name))}
                            </span>
                            <strong class="${rem > 0 ? 'positive' : 'negative'} privacy-sensitive" style="font-size:0.8438rem; font-weight:800; flex-shrink:0;">${formatCompact(rem)}</strong>
                        </div>
                        <div class="lw-pillar-track">
                            <div class="lw-pillar-fill" style="width:${gPct}%; background-color:${barClr};"></div>
                        </div>
                        <small style="font-size:0.6562rem; font-weight:600; color:var(--text-muted);">Tope exento: ${gInfo.capUvt} UVT/mes (${gPct}% usado)</small>
                    </div>
                `;
            }
        }

        const activeYr = viewDate.getFullYear();
        const renta = typeof checkRentaDeclaration === 'function' ? checkRentaDeclaration(activeYr) : null;
        let rentaHtml = '';
        let declares = false;
        if (renta && renta.limits && renta.current) {
            declares = !!renta.mustDeclare;
            const labels = {
                patrimonio: 'Patrimonio Bruto',
                ingresos: 'Ingresos Brutos',
                tarjetas: 'Consumos TC',
                compras: 'Compras Totales',
                consignaciones: 'Consignaciones'
            };
            const ranked = Object.keys(labels).map(k => {
                const cur = round2(renta.current[k] || 0);
                const lim = round2(renta.limits[k] || 1);
                return { key: k, label: labels[k], cur, lim, rawPct: Math.round((cur / lim) * 100), barPct: Math.min(100, Math.round((cur / lim) * 100)) };
            }).sort((a, b) => b.rawPct - a.rawPct);
            const topR = ranked[0];
            const rClr = topR.rawPct >= 100 ? 'var(--sem-danger)' : (topR.rawPct >= 80 ? 'var(--sem-alert)' : 'var(--accent)');
            rentaHtml = `
                <div style="display:flex; flex-direction:column; gap:5px; padding-top:9px; border-top:1px solid var(--border-color);">
                    <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; font-size:0.75rem;">
                        <span style="color:var(--text-muted); font-weight:600;">Renta ${activeYr} · <b style="color:var(--text-main);">${topR.label}</b></span>
                        <strong class="privacy-sensitive" style="color:${rClr}; font-weight:800;">${topR.rawPct}%</strong>
                    </div>
                    <div class="lw-pillar-track">
                        <div class="lw-pillar-fill" style="width:${topR.barPct}%; background-color:${rClr};"></div>
                    </div>
                </div>
            `;
        }

        taxBody.innerHTML = `
            <div class="lw-head">
                <div class="lw-head-left">
                    <span class="lw-head-icon" aria-hidden="true">${renderIcon('lock', 14)}</span>
                    <h3 class="lw-head-title">4×1000 y Radar DIAN</h3>
                </div>
                <div class="lw-head-right">
                    ${declares ? `<span class="widget-badge warn">Supera tope</span>` : `<span style="font-size:0.6875rem; font-weight:700; color:var(--sem-income);">En regla</span>`}
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            </div>
            ${gmfHtml}
            ${rentaHtml}
        `;
    }

    // G. Widget Nuevo 5: Deudas a Favor / Por Cobrar (receivables-summary · Avatares + Cobrar)
    const recvBody = document.querySelector('#dashboard-receivables-widget .extra-widget-body');
    if (recvBody && (isDashboardEditMode || isDashboardWidgetEnabled('receivables-summary'))) {
        const escAttrLocal = window.escapeAttr || esc;
        const cxcSum = typeof getAllActiveReceivablesSummary === 'function'
            ? getAllActiveReceivablesSummary({ bals: balances || {} }, currentDate)
            : {
                totalReceivable: 0,
                totalPendingSales: 0,
                overdueCount: 0,
                items: (financeData.customAccounts || [])
                    .filter(a => a && String(a.id).startsWith('CxC_') && round2((balances || {})[a.id] || 0) > 0)
                    .map(a => ({ id: a.id, name: stripLeadingEmoji(a.name).replace(/^Me debe:\s*/i, '').trim(), balance: round2((balances || {})[a.id] || 0), originSubtitle: 'Por cobrar', dueInfo: { hasDueDate: false } }))
            };
        const debtors = cxcSum.items || [];

        if (debtors.length === 0) {
            recvBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-empty-dot is-good" aria-hidden="true"></span>
                        <div class="lw-empty-copy">
                            <strong>Deudas a favor</strong>
                            <small>Nadie tiene saldo pendiente contigo</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            const totalRecv = cxcSum.totalReceivable || debtors.reduce((s, d) => round2(s + d.balance), 0);
            recvBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('users', 14)}</span>
                        <h3 class="lw-head-title">Deudas a favor</h3>
                    </div>
                    <div class="lw-head-right">
                        ${cxcSum.overdueCount > 0 ? `<span class="widget-badge danger">${cxcSum.overdueCount} vencido${cxcSum.overdueCount === 1 ? '' : 's'}</span>` : ''}
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="lw-hero-block">
                    <strong class="lw-val-xl positive privacy-sensitive">${formatMoneyHtml(totalRecv)}</strong>
                    <span class="lw-sub-line">${debtors.length} ${debtors.length === 1 ? 'persona te debe' : 'personas te deben'}${cxcSum.totalPendingSales > 0.01 ? ` · Ventas ${formatCompact(cxcSum.totalPendingSales)}` : ''}</span>
                </div>
                <div>
                    ${debtors.slice(0, 3).map(d => {
                        const initial = (String(d.name || 'P').trim().charAt(0) || 'P').toUpperCase();
                        const isOverdue = d.dueInfo?.tone === 'danger';
                        const dueColor = isOverdue ? 'var(--sem-danger)' : (d.dueInfo?.tone === 'warn' ? 'var(--sem-alert)' : 'var(--text-muted)');
                        const dueSub = d.dueInfo?.hasDueDate
                            ? `<small style="color:${dueColor};">${esc(d.dueInfo.label)}</small>`
                            : `<small style="color:var(--text-muted);">${esc(d.originSubtitle || 'Por cobrar')}</small>`;
                        return `
                            <div class="lw-person-row">
                                <span class="lw-person-avatar ${isOverdue ? 'is-overdue' : ''}" aria-hidden="true">${esc(initial)}</span>
                                <div class="lw-person-copy">
                                    <strong>${esc(d.name)}</strong>
                                    ${dueSub}
                                </div>
                                <div class="lw-person-right">
                                    <strong class="positive privacy-sensitive" style="font-size:0.8125rem; font-weight:800; white-space:nowrap;">${formatCompact(d.balance)}</strong>
                                    <button type="button" class="lw-collect-btn" data-lumen-cmd="openCxcCollectAction" data-lumen-args='${escAttrLocal(JSON.stringify([d.id, "home"]))}' data-lumen-stop="1">Cobrar</button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }
    }

    // H. Widget Nuevo 6: Proyección de Caja 30 Días (cash-projection · Curva SVG real)
    const projBody = document.querySelector('#dashboard-cash-proj-widget .extra-widget-body');
    if (projBody && (isDashboardEditMode || isDashboardWidgetEnabled('cash-projection'))) {
        const pData = typeof computeCashProjectionData === 'function' ? computeCashProjectionData('30d') : null;
        if (!pData) {
            projBody.innerHTML = `<div class="extra-widget-empty">Proyección no disponible.</div>`;
        } else {
            const isDeficit = pData.lowestBalance < 0;
            const [ly, lm, ld] = String(pData.lowestDateStr || '').split('-').map(Number);
            const lowDt = (ly && lm && ld) ? new Date(ly, lm - 1, ld) : currentDate;
            const lowLbl = `${lowDt.getDate()} ${getShortMonthLabel(lowDt).toLowerCase()}.`;
            const netDelta = round2((pData.totalIn || 0) - (pData.totalOut || 0));

            // Construir curva sparkline real sobre los saldos de los próximos 30 días
            const series = [round2(pData.startBalance || 0)];
            (Array.isArray(pData.sortedDays) ? pData.sortedDays : []).forEach(dg => series.push(round2(dg.endBalance || 0)));
            if (series.length < 2) series.push(round2(pData.endBalance || 0));

            const minV = Math.min(...series, isDeficit ? 0 : series[0]);
            const maxV = Math.max(...series, minV + 1);
            const spanV = Math.max(1, maxV - minV);
            const W = 280, H = 48, padX = 4, padY = 6;
            const toX = (idx) => padX + (idx / Math.max(1, series.length - 1)) * (W - padX * 2);
            const toY = (v) => padY + ((maxV - v) / spanV) * (H - padY * 2);
            const pts = series.map((v, idx) => `${toX(idx).toFixed(1)},${toY(v).toFixed(1)}`).join(' ');
            const lowIdx = series.reduce((bestI, v, idx) => (v < series[bestI] ? idx : bestI), 0);
            const lowX = toX(lowIdx).toFixed(1);
            const lowY = toY(series[lowIdx]).toFixed(1);
            const strokeClr = isDeficit ? 'var(--sem-danger)' : 'var(--sem-income)';
            const zeroLine = (minV < 0 && maxV > 0)
                ? `<line x1="${padX}" y1="${toY(0).toFixed(1)}" x2="${W - padX}" y2="${toY(0).toFixed(1)}" stroke="var(--border-color)" stroke-width="1" stroke-dasharray="3,3"/>`
                : '';

            projBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('chart', 14)}</span>
                        <h3 class="lw-head-title">Proyección de caja (30d)</h3>
                    </div>
                    <div class="lw-head-right">
                        ${isDeficit ? `<span class="widget-badge danger">Riesgo bache</span>` : `<span style="font-size:0.6875rem; font-weight:700; color:var(--sem-income);">Sana</span>`}
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="lw-hero-split" style="align-items:baseline;">
                    <strong class="lw-val-xl ${pData.endBalance >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoneyHtml(pData.endBalance)}</strong>
                    <span class="privacy-sensitive" style="font-size:0.75rem; font-weight:800; color:${netDelta >= 0 ? 'var(--sem-income)' : 'var(--sem-danger)'};">
                        ${netDelta >= 0 ? '+' : '−'}${formatCompact(Math.abs(netDelta))}
                    </span>
                </div>
                <div class="lw-spark-wrap" aria-hidden="true">
                    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="lw-spark-svg">
                        ${zeroLine}
                        <polyline fill="none" stroke="${strokeClr}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
                        <circle cx="${lowX}" cy="${lowY}" r="3.6" fill="${isDeficit ? 'var(--sem-danger)' : 'var(--accent)'}"/>
                    </svg>
                </div>
                <div class="lw-flow-inline">
                    <span class="privacy-sensitive">Entra <b class="positive">+${formatCompact(pData.totalIn)}</b> · Sale <b class="negative">−${formatCompact(pData.totalOut)}</b></span>
                    <span class="privacy-sensitive">Mín. (${lowLbl}): <b class="${isDeficit ? 'negative' : ''}" style="${!isDeficit ? 'color:var(--text-main);' : ''}">${formatCompact(pData.lowestBalance)}</b></span>
                </div>
            `;
        }
    }

    // I. Widget Nuevo 7: ¿Con qué Tarjeta Pago Hoy? (card-advisor-today · Identidad mate de marca)
    const advBody = document.querySelector('#dashboard-card-advisor-widget .extra-widget-body');
    if (advBody && (isDashboardEditMode || isDashboardWidgetEnabled('card-advisor-today'))) {
        const cards = (financeData.customAccounts || []).filter(a => a && a.category === 'credit_card');
        if (cards.length === 0) {
            advBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('card', 15)}</span>
                        <div class="lw-empty-copy">
                            <strong>¿Con qué tarjeta pago hoy?</strong>
                            <small>Registra tus tarjetas para ver más días al 0%</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            const y = currentDate.getFullYear(), m = currentDate.getMonth(), d = currentDate.getDate();
            const daysInM = new Date(y, m + 1, 0).getDate();
            const rankedCards = cards.map(c => {
                const debt = Math.max(0, round2((balances || {})[c.id] || 0));
                const limit = round2(c.creditLimit || 0);
                const avail = limit > 0 ? Math.max(0, round2(limit - debt)) : 0;
                const cDay = Math.max(1, Math.min(31, parseInt(c.cutoffDay, 10) || 15));
                const pDay = Math.max(1, Math.min(31, parseInt(c.paymentDay, 10) || 30));
                const effCut = Math.min(cDay, daysInM);
                const beforeOrOnCut = d <= effCut;
                const nearCutDays = beforeOrOnCut ? (effCut - d) : 99;

                const cutProbe = new Date(y, m + (beforeOrOnCut ? 0 : 1), 1);
                const closeCut = new Date(cutProbe.getFullYear(), cutProbe.getMonth(), Math.min(cDay, new Date(cutProbe.getFullYear(), cutProbe.getMonth() + 1, 0).getDate()), 12, 0, 0);
                const payShift = pDay <= cDay ? 1 : 0;
                const payProbe = new Date(closeCut.getFullYear(), closeCut.getMonth() + payShift, 1);
                const payDt = new Date(payProbe.getFullYear(), payProbe.getMonth(), Math.min(pDay, new Date(payProbe.getFullYear(), payProbe.getMonth() + 1, 0).getDate()), 12, 0, 0);
                const daysToPay = Math.max(1, Math.round((payDt.getTime() - new Date(y, m, d, 12, 0, 0).getTime()) / 86400000));
                const payLbl = `${payDt.getDate()} ${getShortMonthLabel(payDt).toLowerCase()}.`;

                let remWaiver = 0;
                if (c.hasMgmtFee && (c.mgmtFeeWaiverType === 'spend' || c.mgmtFeeWaiverType === 'either') && round2(c.mgmtFeeWaiverSpend || 0) > 0 && typeof getCardCycleActivity === 'function') {
                    const act = getCardCycleActivity(c, currentDate);
                    remWaiver = Math.max(0, round2(c.mgmtFeeWaiverSpend - (act.cycleSpend || 0)));
                }
                const hasAvail = limit <= 0 || avail > 10000;
                const score = daysToPay - (nearCutDays <= 2 ? 12 : 0) + (remWaiver > 0 ? 3 : 0);
                return { card: c, name: stripLeadingEmoji(c.name), avail, limit, daysToPay, nearCutDays, payLbl, remWaiver, hasAvail, score };
            }).sort((a, b) => (b.hasAvail ? 1 : 0) - (a.hasAvail ? 1 : 0) || b.score - a.score);

            const best = rankedCards[0];
            const second = rankedCards[1] || null;
            const tokens = window.LumenTheme?.resolveEntityTokens
                ? window.LumenTheme.resolveEntityTokens(best.card, best.card.id)
                : { softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };
            const escAttrLocal = window.escapeAttr || esc;

            advBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('card', 14)}</span>
                        <h3 class="lw-head-title">Mejor tarjeta para pagar hoy</h3>
                    </div>
                    <div class="lw-head-right">
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="lw-advisor-banner" style="--entity-soft:${escAttrLocal(tokens.softBg)}; --entity-fg:${escAttrLocal(tokens.fgOnCard)};">
                    <div class="lw-advisor-left">
                        <strong>${esc(best.name)}</strong>
                        <small>Pagas el ${esc(best.payLbl)} · Disp. <b class="positive privacy-sensitive">${formatCompact(best.avail)}</b></small>
                    </div>
                    <div class="lw-advisor-days">
                        <strong>${best.daysToPay}d</strong>
                        <small>al 0%</small>
                    </div>
                </div>
                ${best.remWaiver > 0 || second ? `
                    <div class="lw-flow-inline" style="padding-top:6px; border-top:none;">
                        ${best.remWaiver > 0 ? `<span class="privacy-sensitive">Exonera manejo con <b style="color:var(--accent-text, var(--accent));">${formatCompact(best.remWaiver)}</b></span>` : '<span></span>'}
                        ${second ? `<span>2.ª: <b style="color:var(--text-main);">${esc(second.name)}</b> (${second.daysToPay}d)</span>` : ''}
                    </div>
                ` : ''}
            `;
        }
    }

    // J. Widget Nuevo 8: Nómina y Prestaciones (payroll-benefits · Barra segmentada 3 tramos)
    const payBody = document.querySelector('#dashboard-payroll-widget .extra-widget-body');
    if (payBody && (isDashboardEditMode || isDashboardWidgetEnabled('payroll-benefits'))) {
        let rawSal = null;
        try { rawSal = JSON.parse(localStorage.getItem('myFinancesSalary') || 'null'); } catch (_) { rawSal = null; }
        if (!rawSal || !(Number(rawSal.basicSalary) > 0) || typeof calculateLaborMetrics !== 'function') {
            payBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('briefcase', 15)}</span>
                        <div class="lw-empty-copy">
                            <strong>Nómina y prestaciones</strong>
                            <small>Configura tu salario para calcular prima y cesantías</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            const compD = round2(rawSal.vacDaysCompensated ?? rawSal.vacDaysComp ?? 0);
            const normCfg = { ...rawSal, _combinedVacDays: true, vacDaysComp: compD, vacDaysTaken: round2((rawSal.vacDaysTaken || 0) + compD) };
            const m = calculateLaborMetrics(normCfg, currentDate);
            const primaV = round2(m.liqPrima || 0);
            const cesV = round2((m.liqCesantias || 0) + (m.liqIntereses || 0));
            const vacV = round2(m.liqVacaciones || 0);
            const totalLiq = round2(primaV + cesV + vacV);
            const isBi = rawSal.frequency === 'biweekly';

            const denom = Math.max(1, totalLiq);
            const pPct = Math.round((primaV / denom) * 100);
            const cPct = Math.round((cesV / denom) * 100);
            const vPct = Math.max(0, 100 - pPct - cPct);

            payBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('briefcase', 14)}</span>
                        <h3 class="lw-head-title">Nómina · ${isBi ? 'Quincenal' : 'Mensual'}</h3>
                    </div>
                    <div class="lw-head-right">
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="lw-hero-split" style="align-items:flex-end;">
                    <div class="lw-hero-block">
                        <span class="lw-sub-line">Neto mensual</span>
                        <strong class="lw-val-xl positive privacy-sensitive">${formatMoneyHtml(m.net || 0)}</strong>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                        <span class="lw-sub-line">Prestaciones hoy</span>
                        <strong class="privacy-sensitive" style="font-size:0.9375rem; font-weight:800; color:var(--accent-text, var(--accent));">${formatCompact(totalLiq)}</strong>
                    </div>
                </div>
                <div class="lw-seg-bar" aria-hidden="true">
                    ${primaV > 0 ? `<div class="lw-seg-part" style="width:${pPct}%; background-color:var(--sem-income);"></div>` : ''}
                    ${cesV > 0 ? `<div class="lw-seg-part" style="width:${cPct}%; background-color:var(--accent);"></div>` : ''}
                    ${vacV > 0 ? `<div class="lw-seg-part" style="width:${vPct}%; background-color:var(--sem-savings, var(--sem-alert));"></div>` : ''}
                </div>
                <div class="lw-seg-legend">
                    <div class="lw-seg-col">
                        <span class="lw-seg-label"><i class="lw-seg-dot" style="background:var(--sem-income);"></i>Prima</span>
                        <strong class="privacy-sensitive">${formatCompact(primaV)}</strong>
                    </div>
                    <div class="lw-seg-col">
                        <span class="lw-seg-label"><i class="lw-seg-dot" style="background:var(--accent);"></i>Cesantías</span>
                        <strong class="privacy-sensitive">${formatCompact(cesV)}</strong>
                    </div>
                    <div class="lw-seg-col">
                        <span class="lw-seg-label"><i class="lw-seg-dot" style="background:var(--sem-savings, var(--sem-alert));"></i>Vac. (${String(round2(m.vacDaysPending || 0)).replace('.', ',')}d)</span>
                        <strong class="privacy-sensitive">${formatCompact(vacV)}</strong>
                    </div>
                </div>
            `;
        }
    }

    // K. Widget Nuevo 9: Detector de Gasto Hormiga (ant-expenses · Tira colapsable en 0)
    const antBody = document.querySelector('#dashboard-ant-expenses-widget .extra-widget-body');
    if (antBody && (isDashboardEditMode || isDashboardWidgetEnabled('ant-expenses'))) {
        const capAnt = (typeof antExpenseThresholdPref === 'number' && antExpenseThresholdPref > 0) ? antExpenseThresholdPref : 35000;
        let antTotal = 0, antCount = 0, varExpTotal = 0;
        const groupedAnt = {};

        (financeData.transactions || []).forEach(t => {
            if (t.isDeleted || t.isAdjustment || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isGmfTax || t.isAccountMgmtFee || t.isInterestCharge) return;
            if (getTxMonthId(t) !== vMonthId || t.type !== 'expense' || !isTxClosed(t)) return;
            if (typeof isTxFixedExpense === 'function' && isTxFixedExpense(t)) return;

            const amt = round2(t.amount || 0);
            if (amt <= 0) return;
            varExpTotal = round2(varExpTotal + amt);
            if (amt <= capAnt) {
                antTotal = round2(antTotal + amt);
                antCount++;
                const rawKey = stripLeadingEmoji(t.description || (t.subcategory && t.subcategory !== 'General' ? t.subcategory : t.category) || 'Micro-gasto').trim();
                const normK = rawKey.toLowerCase();
                if (!groupedAnt[normK]) groupedAnt[normK] = { label: rawKey, sum: 0, count: 0 };
                groupedAnt[normK].sum = round2(groupedAnt[normK].sum + amt);
                groupedAnt[normK].count++;
            }
        });

        const topAnt = Object.values(groupedAnt).sort((a, b) => b.sum - a.sum);
        const shareVar = varExpTotal > 0 ? Math.round((antTotal / varExpTotal) * 100) : 0;

        if (antCount === 0) {
            antBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-empty-dot is-good" aria-hidden="true"></span>
                        <div class="lw-empty-copy">
                            <strong>Cero gastos hormiga este mes</strong>
                            <small>Ninguna compra variable ≤ ${formatCompact(capAnt)}</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            antBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('coins', 14)}</span>
                        <h3 class="lw-head-title">Gasto hormiga · ${antCount} compras</h3>
                    </div>
                    <div class="lw-head-right">
                        ${shareVar >= 25 ? `<span class="widget-badge warn">${shareVar}% var.</span>` : ''}
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="lw-hero-split" style="align-items:baseline;">
                    <strong class="lw-val-xl negative privacy-sensitive">${formatMoneyHtml(antTotal)}</strong>
                    <span class="privacy-sensitive" style="font-size:0.75rem; font-weight:700; color:var(--sem-alert);">≈ ${formatCompact(round2(antTotal * 12))}/año</span>
                </div>
                <div>
                    ${topAnt.slice(0, 2).map(it => `
                        <div class="extra-widget-row">
                            <span style="min-width:0; flex:1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:700; color:var(--text-main);">
                                ${esc(it.label)} <small style="color:var(--text-muted); font-weight:600;">· ${it.count}x</small>
                            </span>
                            <strong class="negative privacy-sensitive" style="flex-shrink:0;">${formatCompact(it.sum)}</strong>
                        </div>
                    `).join('')}
                </div>
            `;
        }
    }

    // L. Widget Nuevo 10: Mapa de Calor Diario Interactivo (calendar-heatmap)
    const heatBody = document.querySelector('#dashboard-heatmap-widget .extra-widget-body');
    if (heatBody && (isDashboardEditMode || isDashboardWidgetEnabled('calendar-heatmap'))) {
        const hm = typeof computeCalendarHeatmapData === 'function'
            ? computeCalendarHeatmapData(viewDate, 'variable')
            : { offset: 0, weekdayLabels: ['L', 'M', 'X', 'J', 'V', 'S', 'D'], days: [], avgDailySpend: 0, zeroSpendDays: 0 };
        const dowLabels = Array.isArray(hm.weekdayLabels) && hm.weekdayLabels.length === 7
            ? hm.weekdayLabels
            : (typeof getWeekdayShortLabels === 'function' ? getWeekdayShortLabels() : ['L', 'M', 'X', 'J', 'V', 'S', 'D']);
        const dowHeaders = dowLabels.map(l => `<span class="mini-hm-dow">${l}</span>`).join('');
        const blanks = Array.from({ length: hm.offset || 0 }, () => `<span class="mini-hm-cell is-empty"></span>`).join('');
        const cells = (hm.days || []).map(d => {
            const isSel = selectedCalendarDay === d.dStr;
            return `<button type="button" class="mini-hm-cell ${d.heatClass || ''} ${d.isToday ? 'is-today' : ''} ${isSel ? 'is-selected' : ''}" data-mini-cal-day="${esc(d.dStr)}" title="${d.daySpend > 0 ? formatMoney(d.daySpend) : 'Sin gasto variable'}">${d.day}</button>`;
        }).join('');

        heatBody.innerHTML = `
            <div class="lw-head">
                <div class="lw-head-left">
                    <span class="lw-head-icon" aria-hidden="true">${renderIcon('calendar', 14)}</span>
                    <h3 class="lw-head-title">Ritmo diario del mes</h3>
                </div>
                <div class="lw-head-right">
                    ${selectedCalendarDay
                        ? `<button type="button" data-clear-mini-cal="1" class="mini-action-btn" style="font-size:0.6562rem; padding:2px 8px; color:var(--accent-text, var(--accent));">✕ Quitar filtro</button>`
                        : `<span style="font-size:0.7188rem; font-weight:800; color:var(--sem-income);">${hm.zeroSpendDays || 0}d sin gasto</span>`}
                </div>
            </div>
            <div class="mini-hm-grid">
                ${dowHeaders}
                ${blanks}
                ${cells}
            </div>
            <div class="lw-flow-inline" style="padding-top:7px;">
                <span>Toca un día para filtrar</span>
                <span class="privacy-sensitive">Prom. activo: <b style="color:var(--text-main);">${formatCompact(hm.avgDailySpend || 0)}</b></span>
            </div>
        `;
    }

    // M. Widget Nuevo 11: Patrimonio Físico y Agenda SOAT / Predial (fixed-assets-ob)
    const astBody = document.querySelector('#dashboard-fixed-assets-widget .extra-widget-body');
    if (astBody && (isDashboardEditMode || isDashboardWidgetEnabled('fixed-assets-ob'))) {
        const activeAssets = (financeData.fixedAssets || []).filter(a => a && a.status === 'active');
        let curVal = 0, costVal = 0;
        activeAssets.forEach(a => {
            curVal = round2(curVal + round2(a.currentValue || 0));
            costVal = round2(costVal + round2(a.purchaseValue || 0) + round2(a.linkedExpenses || 0));
        });
        const gain = round2(curVal - costVal);
        const upcomingObs = typeof getAllUpcomingAssetObligations === 'function' ? getAllUpcomingAssetObligations(90, currentDate) : [];
        const nextOb = upcomingObs[0] || null;
        const escAttrLocal = window.escapeAttr || esc;

        if (activeAssets.length === 0) {
            astBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('diamond', 15)}</span>
                        <div class="lw-empty-copy">
                            <strong>Activos fijos y agenda</strong>
                            <small>Registra bienes para seguir valorización y SOAT</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            const obUrgent = nextOb && nextOb.metrics.daysToDue <= 7;
            astBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('diamond', 14)}</span>
                        <h3 class="lw-head-title">Activos fijos · ${activeAssets.length} ${activeAssets.length === 1 ? 'bien' : 'bienes'}</h3>
                    </div>
                    <div class="lw-head-right">
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="lw-hero-split" style="align-items:baseline;">
                    <strong class="lw-val-xl privacy-sensitive">${formatMoneyHtml(curVal)}</strong>
                    <span class="${gain >= 0 ? 'positive' : 'negative'} privacy-sensitive" style="font-size:0.7812rem; font-weight:800;">
                        ${gain >= 0 ? '+' : ''}${formatCompact(gain)}
                    </span>
                </div>
                ${nextOb
                    ? `<div class="lw-alert-strip ${obUrgent ? 'is-danger' : 'is-warn'}" data-open-asset-id="${escAttrLocal(nextOb.assetId)}" style="cursor:pointer;">
                        <span style="min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--text-muted);">
                            <b style="color:var(--text-main);">${esc(nextOb.obligation.label)}</b> · ${esc(stripLeadingEmoji(nextOb.assetName))}
                        </span>
                        <strong style="color:${obUrgent ? 'var(--sem-danger)' : 'var(--sem-alert)'}; flex-shrink:0;">
                            ${nextOb.metrics.daysToDue < 0 ? `Venció (${Math.abs(nextOb.metrics.daysToDue)}d)` : (nextOb.metrics.daysToDue === 0 ? 'Hoy' : `En ${nextOb.metrics.daysToDue}d`)}
                        </strong>
                       </div>`
                    : `<span class="lw-sub-line" style="color:var(--sem-income);">Obligaciones de los próximos 90d al día</span>`}
            `;
        }
    }

    // N. Widget Nuevo 12: Modo Viaje y Proyectos #Tags (tags-and-trips · Chips envolventes)
    const tagsBody = document.querySelector('#dashboard-tags-trips-widget .extra-widget-body');
    if (tagsBody && (isDashboardEditMode || isDashboardWidgetEnabled('tags-and-trips'))) {
        const trip = financeData.tripMode || { active: false };
        const escAttrLocal = window.escapeAttr || esc;
        let tripBlockHtml = '';

        if (trip.active && trip.name) {
            const slug = trip.tag || (typeof getTripTagSlug === 'function' ? getTripTagSlug(trip.name) : String(trip.name).toLowerCase().replace(/\s+/g, ''));
            let tripSpent = 0;
            (financeData.transactions || []).forEach(t => {
                if (t.isDeleted || t.type !== 'expense' || t.isAdjustment || (t.isSharedTrip && t.paidBy === 'companion')) return;
                const match = t.isTripIsolated || t.tripName === trip.name || (Array.isArray(t.tags) && t.tags.includes(slug));
                if (match) tripSpent = round2(tripSpent + round2(t.status === 'pending' ? (t.budgetedAmount || t.amount) : t.amount));
            });
            const tBudget = round2(trip.budget || 0);
            const tPct = tBudget > 0 ? Math.min(100, Math.round((tripSpent / tBudget) * 100)) : 0;
            tripBlockHtml = `
                <div class="lw-alert-strip ${tripSpent > tBudget && tBudget > 0 ? 'is-danger' : ''}" style="flex-direction:column; align-items:stretch; gap:6px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <strong style="color:var(--accent-text, var(--accent)); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Viaje · ${esc(trip.name)}</strong>
                        <strong class="privacy-sensitive" style="color:var(--text-main); flex-shrink:0;">${formatCompact(tripSpent)}${tBudget > 0 ? ` / ${formatCompact(tBudget)}` : ''}</strong>
                    </div>
                    ${tBudget > 0 ? `<div class="lw-pillar-track"><div class="lw-pillar-fill" style="width:${tPct}%; background-color:${tripSpent > tBudget ? 'var(--sem-danger)' : 'var(--accent)'};"></div></div>` : ''}
                </div>
            `;
        }

        const collectTags = (monthOnly) => {
            const map = {};
            (financeData.transactions || []).forEach(t => {
                if (t.isDeleted || t.isAdjustment || (t.isSharedTrip && t.paidBy === 'companion') || !Array.isArray(t.tags) || t.tags.length === 0) return;
                if (monthOnly && getTxMonthId(t) !== vMonthId) return;
                const amt = round2(t.status === 'pending' ? (t.budgetedAmount || t.amount) : t.amount);
                t.tags.forEach(raw => {
                    const tg = String(raw || '').toLowerCase().trim();
                    if (!tg) return;
                    if (!map[tg]) map[tg] = { tag: tg, exp: 0, inc: 0, count: 0 };
                    map[tg].count++;
                    if (t.type === 'expense') map[tg].exp = round2(map[tg].exp + amt);
                    else if (t.type === 'income') map[tg].inc = round2(map[tg].inc + amt);
                });
            });
            return Object.values(map).sort((a, b) => (b.exp + b.inc) - (a.exp + a.inc));
        };

        let tagList = collectTags(true);
        let isHistoricalScope = false;
        if (tagList.length === 0) {
            tagList = collectTags(false);
            isHistoricalScope = tagList.length > 0;
        }

        if (tagList.length === 0 && !trip.active) {
            tagsBody.innerHTML = `
                <div class="lw-empty-strip">
                    <div class="lw-empty-strip-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('target', 15)}</span>
                        <div class="lw-empty-copy">
                            <strong>Viajes y proyectos</strong>
                            <small>Usa #etiquetas o activa Modo Viaje para agrupar gastos</small>
                        </div>
                    </div>
                    <span class="lw-chev" aria-hidden="true">›</span>
                </div>
            `;
        } else {
            tagsBody.innerHTML = `
                <div class="lw-head">
                    <div class="lw-head-left">
                        <span class="lw-head-icon" aria-hidden="true">${renderIcon('target', 14)}</span>
                        <h3 class="lw-head-title">Viajes y proyectos · ${trip.active ? 'En viaje' : (isHistoricalScope ? 'Histórico' : 'Este mes')}</h3>
                    </div>
                    <div class="lw-head-right">
                        <span class="lw-chev" aria-hidden="true">›</span>
                    </div>
                </div>
                ${tripBlockHtml}
                ${tagList.length > 0 ? `
                    <div class="lw-tags-cloud">
                        ${tagList.slice(0, 4).map(it => {
                            const isExp = it.exp >= it.inc;
                            return `
                                <button type="button" class="lw-tag-chip" data-dash-tag="${escAttrLocal(it.tag)}">
                                    <span class="lw-tag-name">#${esc(it.tag)}</span>
                                    <span class="lw-tag-amt ${isExp ? 'negative' : 'positive'} privacy-sensitive">${isExp ? `−${formatCompact(it.exp)}` : `+${formatCompact(it.inc)}`}</span>
                                </button>
                            `;
                        }).join('')}
                    </div>
                ` : ''}
            `;
        }
    }
};

// --- 7. TABLERO PERSONALIZABLE (PREDEFINIDOS + WIDGETS EN RESUMEN) ---
const DEFAULT_WIDGET_ORDER = [
    'cash-flow',
    'recent-movements',
    'upcoming-7d',
    'savings-goals',
    'financial-health',
    'budget-preview',
    'balance-sheet',
    'credit-cards',
    'debts-summary',
    'cash-projection',
    'card-advisor-today',
    'payroll-benefits',
    'recurring-summary',
    'top-expenses',
    'ant-expenses',
    'calendar-heatmap',
    'cdt-portfolio',
    'fixed-assets-ob',
    'tax-gmf-radar',
    'receivables-summary',
    'tags-and-trips'
];
const DEFAULT_ACTIVE_DASHBOARD_WIDGETS = [
    'cash-flow',
    'financial-health',
    'budget-preview',
    'balance-sheet'
];
const LOCKED_CORE_WIDGETS = new Set(['cash-flow']);
const DEFAULT_ANALYTICS_ORDER = ['analytics-networth', 'analytics-cashflow', 'analytics-balancesheet', 'analytics-daily', 'analytics-donut', 'analytics-tags', 'analytics-ant'];
let analyticsOrder = [];
let _lastHiddenWidgetsSignature = null;

const LUMEN_WIDGET_NAMES = {
    ...(typeof WIDGET_NAMES !== 'undefined' && WIDGET_NAMES ? WIDGET_NAMES : {}),
    'cash-flow': 'Flujo de Caja',
    'recent-movements': 'Movimientos Recientes',
    'upcoming-7d': 'Próximos 7 Días',
    'savings-goals': 'Metas de Ahorro',
    'financial-health': 'Salud Financiera',
    'budget-preview': 'Presupuesto de Gastos',
    'balance-sheet': 'Hoja de Balance',
    'credit-cards': 'Tarjetas de Crédito',
    'debts-summary': 'Préstamos Vigentes',
    'cash-projection': 'Proyección de Caja (30d)',
    'card-advisor-today': '¿Con qué Tarjeta Pago Hoy?',
    'payroll-benefits': 'Nómina y Prestaciones',
    'recurring-summary': 'Pagos Recurrentes',
    'top-expenses': 'Top Gastos del Mes',
    'ant-expenses': 'Detector Gasto Hormiga',
    'calendar-heatmap': 'Mapa de Calor Diario',
    'cdt-portfolio': 'Renta Fija (CDT / CDAT)',
    'fixed-assets-ob': 'Activos Fijos y SOAT/Predial',
    'tax-gmf-radar': 'Cupo 4x1000 y Radar DIAN',
    'receivables-summary': 'Deudas a Favor',
    'tags-and-trips': 'Viajes y Proyectos (#Tags)',
    'analytics-networth': 'Patrimonio Neto',
    'analytics-cashflow': 'Flujo de Caja',
    'analytics-balancesheet': 'Hoja de Balance',
    'analytics-daily': 'Resumen Diario',
    'analytics-donut': 'Distribución de Gastos',
    'analytics-tags': 'Proyectos (#Tags)',
    'analytics-ant': 'Gastos Hormiga y Suscripciones'
};

const DASHBOARD_WIDGET_CATALOG = [
    { id: 'cash-flow', title: 'Flujo de Caja', desc: 'Ingresos, gastos, selector de mes y Libre Seguro Hoy', icon: 'trending-up' },
    { id: 'recent-movements', title: 'Movimientos Recientes', desc: 'Últimos 3 movimientos del periodo con acceso directo al historial', icon: 'receipt' },
    { id: 'savings-goals', title: 'Metas de Ahorro', desc: 'Capital ahorrado, ganancias recibidas y avance de bolsillos', icon: 'piggy' },
    { id: 'financial-health', title: 'Salud Financiera', desc: 'Puntaje 0 a 100, los 4 pilares y cupo de endeudamiento libre', icon: 'shield' },
    { id: 'budget-preview', title: 'Presupuesto de Gastos', desc: 'Avance del gasto mensual frente a tu límite', icon: 'calculator' },
    { id: 'balance-sheet', title: 'Hoja de Balance', desc: 'Patrimonio neto, solvencia y saldos por cuenta', icon: 'eye' },
    { id: 'upcoming-7d', title: 'Próximos 7 Días', desc: 'Agenda inmediata de pagos recurrentes y cuotas', icon: 'clock' },
    { id: 'credit-cards', title: 'Tarjetas de Crédito', desc: 'Cupo disponible, fechas de corte/pago y mínimo', icon: 'card' },
    { id: 'debts-summary', title: 'Préstamos Vigentes', desc: 'Saldo total, capital amortizado y cuotas mensuales', icon: 'scale' },
    { id: 'cash-projection', title: 'Proyección de Caja (30d)', desc: 'Liquidez futura y alerta temprana de tu día de menor saldo', icon: 'chart' },
    { id: 'card-advisor-today', title: '¿Con qué Tarjeta Pago Hoy?', desc: 'Tarjeta con más días sin interés hoy según su fecha de corte', icon: 'card' },
    { id: 'payroll-benefits', title: 'Nómina y Prestaciones', desc: 'Salario neto y acumulado a hoy de prima, cesantías y vacaciones', icon: 'briefcase' },
    { id: 'recurring-summary', title: 'Pagos Recurrentes', desc: 'Compromiso mensual fijo, cobros al día y pendientes', icon: 'repeat' },
    { id: 'top-expenses', title: 'Top Gastos del Mes', desc: 'Las 4 categorías de mayor consumo, ritmo diario y días $0', icon: 'trending-up' },
    { id: 'ant-expenses', title: 'Detector Gasto Hormiga', desc: 'Micro-gastos repetidos del mes, impacto anual y fugas', icon: 'coins' },
    { id: 'calendar-heatmap', title: 'Mapa de Calor Diario', desc: 'Calendario interactivo de intensidad diaria y racha sin gasto', icon: 'calendar' },
    { id: 'cdt-portfolio', title: 'Renta Fija (CDT / CDAT)', desc: 'Capital invertido, intereses causados a hoy y vencimientos', icon: 'award' },
    { id: 'fixed-assets-ob', title: 'Activos Fijos y SOAT/Predial', desc: 'Valor comercial, plusvalía y agenda anual de obligaciones', icon: 'diamond' },
    { id: 'tax-gmf-radar', title: 'Cupo 4x1000 y Radar DIAN', desc: 'Saldo exento mensual de 4x1000 y termómetro de Renta UVT', icon: 'lock' },
    { id: 'receivables-summary', title: 'Deudas a Favor', desc: 'Total por cobrar y personas con saldo pendiente contigo', icon: 'users' },
    { id: 'tags-and-trips', title: 'Viajes y Proyectos (#Tags)', desc: 'Modo Viaje 50/50 activo y acceso directo a tus #etiquetas', icon: 'target' }
];

const expandLegacySummaryRings = (arr) => {
    if (!Array.isArray(arr)) return arr;
    const out = [];
    arr.forEach(item => {
        const s = String(item || '');
        if (s === 'history-list') return;
        if (s === 'summary-rings') {
            if (!out.includes('savings-goals')) out.push('savings-goals');
            if (!out.includes('financial-health')) out.push('financial-health');
        } else if (s && !out.includes(s)) {
            out.push(s);
        }
    });
    return out;
};

const openAnalyticsAtWidget = (analyticsId) => {
    if (!attemptCloseModals()) return;
    document.getElementById('analytics-modal')?.classList.remove('hidden');
    setTimeout(() => {
        const target = document.querySelector(`[data-analytics-id="${analyticsId}"]`);
        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
};

const ensureCustomDashboardWidgetShells = () => {
    const container = document.getElementById('dashboard-widgets-container');
    if (!container) return;

    // Crear contenedores de los 12 widgets adicionales de consulta si aún no existen
    const extraSpecs = [
        {
            id: 'cash-projection',
            domId: 'dashboard-cash-proj-widget',
            onOpen: () => {
                if (attemptCloseModals() && typeof window.openCashProjectionModal === 'function') {
                    window.openCashProjectionModal();
                }
            }
        },
        {
            id: 'card-advisor-today',
            domId: 'dashboard-card-advisor-widget',
            onOpen: () => {
                if (attemptCloseModals() && typeof window.openCardAdvisorModal === 'function') {
                    window.openCardAdvisorModal();
                }
            }
        },
        {
            id: 'payroll-benefits',
            domId: 'dashboard-payroll-widget',
            onOpen: () => {
                if (attemptCloseModals()) {
                    document.getElementById('profile-modal')?.classList.remove('hidden');
                    document.getElementById('profile-main-view')?.classList.add('hidden');
                    document.querySelectorAll('.profile-body').forEach(v => v.classList.add('hidden'));
                    const salView = document.getElementById('profile-salary-view');
                    if (salView) {
                        salView.classList.remove('hidden');
                        salView.scrollTop = 0;
                    }
                    if (typeof renderSalaryUI === 'function') renderSalaryUI(false);
                }
            }
        },
        {
            id: 'recurring-summary',
            domId: 'dashboard-recurring-widget',
            onOpen: () => {
                if (attemptCloseModals()) {
                    document.getElementById('subscriptions-modal')?.classList.remove('hidden');
                    if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
                }
            }
        },
        {
            id: 'top-expenses',
            domId: 'dashboard-top-expenses-widget',
            onOpen: () => {
                if (attemptCloseModals()) {
                    document.getElementById('expenses-modal')?.classList.remove('hidden');
                    if (typeof renderExpensesBreakdown === 'function') renderExpensesBreakdown(getMonthId(viewDate));
                }
            }
        },
        {
            id: 'ant-expenses',
            domId: 'dashboard-ant-expenses-widget',
            onOpen: () => openAnalyticsAtWidget('analytics-ant')
        },
        {
            id: 'calendar-heatmap',
            domId: 'dashboard-heatmap-widget',
            onOpen: () => {}
        },
        {
            id: 'cdt-portfolio',
            domId: 'dashboard-cdt-widget',
            onOpen: () => {
                document.getElementById('drawer-cdt')?.click();
            }
        },
        {
            id: 'fixed-assets-ob',
            domId: 'dashboard-fixed-assets-widget',
            onOpen: () => {
                if (attemptCloseModals()) {
                    document.getElementById('assets-modal')?.classList.remove('hidden');
                    if (typeof renderAssetsBreakdown === 'function') renderAssetsBreakdown();
                }
            }
        },
        {
            id: 'tax-gmf-radar',
            domId: 'dashboard-tax-radar-widget',
            onOpen: () => {
                if (attemptCloseModals()) {
                    document.getElementById('profile-modal')?.classList.remove('hidden');
                    document.getElementById('profile-main-view')?.classList.add('hidden');
                    document.querySelectorAll('.profile-body').forEach(v => v.classList.add('hidden'));
                    const taxView = document.getElementById('profile-tax-params-view');
                    if (taxView) {
                        taxView.classList.remove('hidden');
                        taxView.scrollTop = 0;
                    }
                    if (typeof renderTaxParamsUI === 'function') renderTaxParamsUI();
                    if (typeof renderRentaProjection === 'function') renderRentaProjection();
                }
            }
        },
        {
            id: 'receivables-summary',
            domId: 'dashboard-receivables-widget',
            onOpen: () => {
                if (attemptCloseModals() && typeof openReceivablesModal === 'function') {
                    openReceivablesModal();
                }
            }
        },
        {
            id: 'tags-and-trips',
            domId: 'dashboard-tags-trips-widget',
            onOpen: () => {
                if (financeData.tripMode?.active) {
                    document.getElementById('drawer-trip-mode')?.click();
                } else {
                    openAnalyticsAtWidget('analytics-tags');
                }
            }
        }
    ];

    const histEl = container.querySelector('[data-widget-id="history-list"]');
    extraSpecs.forEach(spec => {
        if (document.getElementById(spec.domId)) return;
        const layoutMeta = WIDGET_BENTO_LAYOUT[spec.id] || { size: 'wide', archetype: 'specialized' };
        const sec = document.createElement('section');
        sec.id = spec.domId;
        sec.className = `card bento-card dashboard-widget-card${spec.id === 'calendar-heatmap' ? '' : ' is-tappable'}`;
        sec.setAttribute('data-widget-id', spec.id);
        sec.setAttribute('data-widget-size', layoutMeta.size);
        sec.setAttribute('data-widget-archetype', layoutMeta.archetype);
        sec.style.cursor = spec.id === 'calendar-heatmap' ? 'default' : 'pointer';
        sec.innerHTML = `<div class="extra-widget-body"></div>`;
        sec.addEventListener('click', (ev) => {
            if (isDashboardEditMode) return;
            if (spec.id === 'calendar-heatmap') {
                const dayCell = ev.target.closest('[data-mini-cal-day]');
                if (dayCell) {
                    ev.stopPropagation();
                    const dStr = dayCell.getAttribute('data-mini-cal-day');
                    selectedCalendarDay = (selectedCalendarDay === dStr) ? null : dStr;
                    if (selectedCalendarDay) window.switchMainTab?.('movements');
                    updateDashboard();
                    return;
                }
                if (ev.target.closest('[data-clear-mini-cal]')) {
                    ev.stopPropagation();
                    selectedCalendarDay = null;
                    updateDashboard();
                }
                return;
            }
            const assetJump = ev.target.closest('[data-open-asset-id]');
            if (assetJump && typeof window.openAssetDetail === 'function') {
                ev.stopPropagation();
                if (attemptCloseModals()) window.openAssetDetail(assetJump.getAttribute('data-open-asset-id'));
                return;
            }
            const tagJump = ev.target.closest('[data-dash-tag]');
            if (tagJump && typeof window.filterByTxTag === 'function') {
                ev.stopPropagation();
                window.filterByTxTag(tagJump.getAttribute('data-dash-tag'), ev);
                return;
            }
            spec.onOpen();
        });
        if (histEl) container.insertBefore(sec, histEl);
        else container.appendChild(sec);
    });
};

const sanitizeEnabledWidgetsList = (rawList) => {
    if (!Array.isArray(rawList)) return null;
    const expanded = expandLegacySummaryRings(rawList);
    const validSet = new Set(DEFAULT_WIDGET_ORDER);
    const cleaned = [];
    expanded.forEach(id => {
        const sId = String(id || '');
        if (validSet.has(sId) && !cleaned.includes(sId)) cleaned.push(sId);
    });
    LOCKED_CORE_WIDGETS.forEach(coreId => {
        if (!cleaned.includes(coreId)) cleaned.push(coreId);
    });
    return cleaned.length > 0 ? cleaned : [...DEFAULT_ACTIVE_DASHBOARD_WIDGETS];
};

const ANALYTICS_MIN_MODES = Object.freeze({
    'analytics-cashflow': 'essential',
    'analytics-donut': 'essential',
    'analytics-daily': 'intermediate',
    'analytics-ant': 'intermediate',
    'analytics-networth': 'expert',
    'analytics-balancesheet': 'expert',
    'analytics-tags': 'expert'
});

const getModeAllowedWidgetSet = () => {
    const allowed = window.LumenModes?.getModeMeta?.()?.allowedWidgets;
    return new Set(Array.isArray(allowed) && allowed.length > 0 ? allowed : DEFAULT_WIDGET_ORDER);
};

const getModeFilteredWidgetCatalog = () => {
    const allowedSet = getModeAllowedWidgetSet();
    return DASHBOARD_WIDGET_CATALOG.filter(item => allowedSet.has(item.id));
};

const getModeDefaultActiveWidgets = () => {
    const modeDefs = window.LumenModes?.getModeMeta?.()?.defaultWidgets;
    if (Array.isArray(modeDefs) && modeDefs.length > 0) return [...modeDefs];
    return [...DEFAULT_ACTIVE_DASHBOARD_WIDGETS];
};

const getStoredEnabledDashboardWidgets = () => {
    const fromPrefs = (typeof financeData !== 'undefined' && financeData?.preferences)
        ? sanitizeEnabledWidgetsList(financeData.preferences.dashboardWidgetsV2)
        : null;
    return fromPrefs || [...DEFAULT_ACTIVE_DASHBOARD_WIDGETS];
};

const getEnabledDashboardWidgets = () => {
    const stored = getStoredEnabledDashboardWidgets();
    const allowedSet = getModeAllowedWidgetSet();
    const filtered = stored.filter(id => allowedSet.has(id));
    LOCKED_CORE_WIDGETS.forEach(coreId => {
        if (!filtered.includes(coreId)) filtered.unshift(coreId);
    });
    return filtered.length > 0 ? filtered : getModeDefaultActiveWidgets();
};
let _previewingWidgetId = null;
const isDashboardWidgetEnabled = (widgetId) => {
    if (_previewingWidgetId && widgetId === _previewingWidgetId) return true;
    if (LOCKED_CORE_WIDGETS.has(widgetId)) return true;
    return getEnabledDashboardWidgets().includes(widgetId);
};

const WIDGET_BENTO_LAYOUT = Object.freeze({
    'cash-flow': { size: 'full', archetype: 'featured' },
    'recent-movements': { size: 'wide', archetype: 'temporal' },
    'balance-sheet': { size: 'full', archetype: 'featured' },
    'calendar-heatmap': { size: 'full', archetype: 'temporal' },
    'savings-goals': { size: 'wide', archetype: 'tracking' },
    'financial-health': { size: 'wide', archetype: 'tracking' },
    'budget-preview': { size: 'wide', archetype: 'tracking' },
    'credit-cards': { size: 'wide', archetype: 'specialized' },
    'debts-summary': { size: 'wide', archetype: 'specialized' },
    'upcoming-7d': { size: 'wide', archetype: 'temporal' },
    'cash-projection': { size: 'wide', archetype: 'temporal' },
    'payroll-benefits': { size: 'wide', archetype: 'specialized' },
    'top-expenses': { size: 'wide', archetype: 'tracking' },
    'cdt-portfolio': { size: 'wide', archetype: 'specialized' },
    'fixed-assets-ob': { size: 'wide', archetype: 'specialized' },
    'tax-gmf-radar': { size: 'wide', archetype: 'tracking' },
    'card-advisor-today': { size: 'half', archetype: 'specialized' },
    'recurring-summary': { size: 'half', archetype: 'temporal' },
    'ant-expenses': { size: 'half', archetype: 'tracking' },
    'receivables-summary': { size: 'half', archetype: 'featured' },
    'tags-and-trips': { size: 'half', archetype: 'specialized' }
});

const syncDashboardBentoLayout = () => {
    const container = document.getElementById('dashboard-widgets-container');
    if (!container) return;

    container.classList.toggle('is-edit-mode', Boolean(isDashboardEditMode));

    const visibleNodes = Array.from(container.children).filter((el) => {
        const wId = el.getAttribute?.('data-widget-id');
        if (!wId) return false;
        const meta = WIDGET_BENTO_LAYOUT[wId] || { size: 'wide', archetype: 'specialized' };
        el.setAttribute('data-widget-size', meta.size);
        el.setAttribute('data-widget-archetype', meta.archetype);
        el.classList.remove('is-paired-half', 'is-solo-row', 'is-triplet-half');
        if (wId === 'cash-flow') return false;
        return !el.classList.contains('hidden') && !el.classList.contains('widget-user-hidden');
    });

    if (isDashboardEditMode) return;

    // 1. Emparejar adyacentes "half" en móvil (si sobra 1 queda a ancho completo sin hueco)
    let i = 0;
    while (i < visibleNodes.length) {
        if (visibleNodes[i].getAttribute('data-widget-size') === 'half') {
            let runEnd = i;
            while (runEnd < visibleNodes.length && visibleNodes[runEnd].getAttribute('data-widget-size') === 'half') {
                runEnd++;
            }
            const runLen = runEnd - i;
            const pairLimit = runLen - (runLen % 2);
            for (let k = 0; k < pairLimit; k++) {
                visibleNodes[i + k].classList.add('is-paired-half');
            }
            if (runLen >= 3 && runLen % 3 === 0) {
                for (let k = 0; k < runLen; k++) {
                    visibleNodes[i + k].classList.add('is-triplet-half');
                }
            }
            i = runEnd;
        } else {
            i++;
        }
    }

    // 2. Evitar huecos huérfanos en tablet/escritorio (runs impares de wide/half entre bloques full)
    let j = 0;
    while (j < visibleNodes.length) {
        if (visibleNodes[j].getAttribute('data-widget-size') !== 'full') {
            let runEnd = j;
            while (runEnd < visibleNodes.length && visibleNodes[runEnd].getAttribute('data-widget-size') !== 'full') {
                runEnd++;
            }
            const runLen = runEnd - j;
            if (runLen % 2 === 1 && !visibleNodes[runEnd - 1].classList.contains('is-triplet-half')) {
                visibleNodes[runEnd - 1].classList.add('is-solo-row');
            }
            j = runEnd;
        } else {
            j++;
        }
    }
};

const syncDashboardWidgetsVisibility = () => {
    const enabled = new Set(getEnabledDashboardWidgets());
    const disabledIds = DEFAULT_WIDGET_ORDER.filter(id => !enabled.has(id));
    const sig = disabledIds.join(',');

    if (sig !== _lastHiddenWidgetsSignature) {
        _lastHiddenWidgetsSignature = sig;
        let styleEl = document.getElementById('lumen-hidden-widgets-style');
        if (!styleEl) {
            styleEl = document.createElement('style');
            styleEl.id = 'lumen-hidden-widgets-style';
            document.head.appendChild(styleEl);
        }
        styleEl.textContent = disabledIds.length > 0
            ? `${disabledIds.map(id => `#dashboard-widgets-container > [data-widget-id="${id}"]`).join(',\n')} { display: none !important; }`
            : '';
    }

    const container = document.getElementById('dashboard-widgets-container');
    if (container) {
        DEFAULT_WIDGET_ORDER.forEach(id => {
            const el = container.querySelector(`[data-widget-id="${id}"]`);
            if (el) el.classList.toggle('widget-user-hidden', !enabled.has(id));
        });
    }

    const analyticsContainer = document.getElementById('analytics-widgets-container');
    if (analyticsContainer) {
        DEFAULT_ANALYTICS_ORDER.forEach(id => {
            const el = analyticsContainer.querySelector(`[data-analytics-id="${id}"]`);
            if (!el) return;
            const minM = ANALYTICS_MIN_MODES[id] || 'expert';
            if (minM !== 'essential') el.setAttribute('data-min-mode', minM);
            const allowed = typeof window.LumenModes?.isAnalyticsAllowed === 'function'
                ? window.LumenModes.isAnalyticsAllowed(id)
                : true;
            el.classList.toggle('widget-user-hidden', !allowed);
        });
    }
    syncDashboardBentoLayout();
};

const persistEnabledDashboardWidgets = (nextIds) => {
    const clean = sanitizeEnabledWidgetsList(nextIds) || [...DEFAULT_ACTIVE_DASHBOARD_WIDGETS];
    if (typeof financeData !== 'undefined' && financeData) {
        if (!financeData.preferences || typeof financeData.preferences !== 'object') {
            financeData.preferences = {};
        }
        financeData.preferences.dashboardWidgetsV2 = clean;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
    localStorage.removeItem('myFinancesVisibleWidgetsV2');
    syncDashboardWidgetsVisibility();
};

document.addEventListener('click', (e) => {
    if (!isDashboardEditMode) return;
    const inDash = e.target.closest?.('#dashboard-widgets-container');
    if (inDash && !e.target.closest?.('.widget-edit-controls, #dashboard-widgets-picker-panel')) {
        e.preventDefault();
        e.stopPropagation();
        return;
    }
    if (e.target.closest?.('#open-drawer-btn, #nav-movements, #nav-budget, #fab-btn, #btn-open-lumi, #profile-trigger-btn')) {
        toggleDashboardEditMode(false);
    }
}, true);

const setDashboardWidgetEnabled = (widgetId, shouldEnable) => {
    if (LOCKED_CORE_WIDGETS.has(widgetId) && !shouldEnable) return;
    const current = getStoredEnabledDashboardWidgets();
    const next = shouldEnable
        ? (current.includes(widgetId) ? current : [...current, widgetId])
        : current.filter(id => id !== widgetId);

    if (shouldEnable && Array.isArray(widgetOrder)) {
        const histIdx = widgetOrder.indexOf('history-list');
        const curIdx = widgetOrder.indexOf(widgetId);
        if (widgetId !== 'history-list' && histIdx !== -1 && curIdx > histIdx) {
            widgetOrder.splice(curIdx, 1);
            widgetOrder.splice(histIdx, 0, widgetId);
            localStorage.setItem('myFinancesWidgetOrder', JSON.stringify(widgetOrder));
        }
    }

    const dashContainer = document.getElementById('dashboard-widgets-container');
    runPreservingWidgetViewport(dashContainer, null, () => {
        persistEnabledDashboardWidgets(next);
        applyWidgetOrder();
        if (typeof updateDashboard === 'function') updateDashboard();
        if (isDashboardEditMode) toggleDashboardEditMode(true);
    });
};

const resetDashboardWidgetsToDefault = () => {
    widgetOrder = [...DEFAULT_WIDGET_ORDER];
    localStorage.removeItem('myFinancesWidgetOrder');
    const allowedSet = getModeAllowedWidgetSet();
    const higherModeSaved = getStoredEnabledDashboardWidgets().filter(id => !allowedSet.has(id));
    const nextDefaults = [...getModeDefaultActiveWidgets(), ...higherModeSaved];
    persistEnabledDashboardWidgets(nextDefaults);
    applyWidgetOrder();
    if (typeof updateDashboard === 'function') updateDashboard();
    if (isDashboardEditMode) toggleDashboardEditMode(true);
};
const isDashboardLayoutAtDefault = () => {
    const modeDefaults = getModeDefaultActiveWidgets();
    const enabled = getEnabledDashboardWidgets();
    if (enabled.length !== modeDefaults.length) return false;
    const sameSet = modeDefaults.every(id => enabled.includes(id));
    if (!sameSet) return false;
    const activeOrdered = (Array.isArray(widgetOrder) ? widgetOrder : DEFAULT_WIDGET_ORDER).filter(id => enabled.includes(id));
    const defaultOrdered = DEFAULT_WIDGET_ORDER.filter(id => modeDefaults.includes(id));
    return activeOrdered.every((id, idx) => id === defaultOrdered[idx]);
};

const isWidgetEffectivelyVisible = (el) => Boolean(
    el && !el.classList.contains('hidden') && !el.classList.contains('widget-user-hidden')
);

const findWidgetScrollContainer = (el) => {
    let cur = el?.parentElement || null;
    while (cur && cur !== document.body && cur !== document.documentElement) {
        const cs = window.getComputedStyle(cur);
        if ((cs.overflowY === 'auto' || cs.overflowY === 'scroll') && cur.scrollHeight > cur.clientHeight + 2) {
            return cur;
        }
        cur = cur.parentElement;
    }
    return null;
};

const getWidgetScrollTop = (scroller) => (
    scroller
        ? scroller.scrollTop
        : (window.scrollY || document.documentElement?.scrollTop || document.body?.scrollTop || 0)
);

const setWidgetScrollTop = (scroller, top) => {
    const safeTop = Math.max(0, Math.round(Number(top) || 0));
    if (scroller) {
        scroller.scrollTop = safeTop;
    } else {
        window.scrollTo({ top: safeTop, behavior: 'auto' });
        if (document.documentElement) document.documentElement.scrollTop = safeTop;
        if (document.body) document.body.scrollTop = safeTop;
    }
};

const reorderDomChildrenMinimally = (container, orderedNodes) => {
    if (!container || !Array.isArray(orderedNodes)) return;
    let cursor = container.firstElementChild;
    orderedNodes.forEach((node) => {
        if (!node) return;
        if (node === cursor) {
            cursor = cursor.nextElementSibling;
            return;
        }
        container.insertBefore(node, cursor || null);
    });
};

const runPreservingWidgetViewport = (container, anchorEl, mutatorFn) => {
    const scroller = findWidgetScrollContainer(container);
    const beforeScroll = getWidgetScrollTop(scroller);
    const beforeTop = anchorEl ? anchorEl.getBoundingClientRect().top : null;

    if (document.activeElement && container?.contains(document.activeElement)) {
        try { document.activeElement.blur(); } catch (_) {}
    }

    mutatorFn();

    const syncTargetScroll = () => {
        let targetScroll = beforeScroll;
        if (anchorEl && anchorEl.isConnected && beforeTop !== null) {
            const afterTop = anchorEl.getBoundingClientRect().top;
            targetScroll = Math.max(0, Math.round(getWidgetScrollTop(scroller) + (afterTop - beforeTop)));
        }
        setWidgetScrollTop(scroller, targetScroll);
    };

    syncTargetScroll();
    requestAnimationFrame(syncTargetScroll);
};

const applyWidgetOrder = () => {
    ensureCustomDashboardWidgetShells();
    syncDashboardWidgetsVisibility();

    // 1. Dashboard Principal (mutación mínima: solo mueve el nodo cuyo orden cambió)
    const container = document.getElementById('dashboard-widgets-container');
    if (container) {
        let saved = null;
        try { saved = JSON.parse(localStorage.getItem('myFinancesWidgetOrder') || 'null'); } catch { saved = null; }
        widgetOrder = Array.isArray(saved) && saved.length > 0 ? expandLegacySummaryRings(saved) : [...DEFAULT_WIDGET_ORDER];
        DEFAULT_WIDGET_ORDER.forEach(id => { if (!widgetOrder.includes(id)) widgetOrder.push(id); });

        const orderedNodes = [];
        const pickerPanel = document.getElementById('dashboard-widgets-picker-panel');
        if (pickerPanel && pickerPanel.parentElement === container) {
            orderedNodes.push(pickerPanel);
        }
        widgetOrder.forEach(id => {
            const el = container.querySelector(`[data-widget-id="${id}"]`);
            if (el) orderedNodes.push(el);
        });
        reorderDomChildrenMinimally(container, orderedNodes);
    }

    // 2. Modal de Análisis Financiero
    const analyticsContainer = document.getElementById('analytics-widgets-container');
    if (analyticsContainer) {
        let savedAnalytics = null;
        try { savedAnalytics = JSON.parse(localStorage.getItem('myFinancesAnalyticsOrder') || 'null'); } catch { savedAnalytics = null; }
        analyticsOrder = Array.isArray(savedAnalytics) && savedAnalytics.length > 0 ? savedAnalytics : [...DEFAULT_ANALYTICS_ORDER];
        DEFAULT_ANALYTICS_ORDER.forEach(id => { if (!analyticsOrder.includes(id)) analyticsOrder.push(id); });

        const orderedAnalyticsNodes = [];
        analyticsOrder.forEach(id => {
            const el = analyticsContainer.querySelector(`[data-analytics-id="${id}"]`);
            if (el) orderedAnalyticsNodes.push(el);
        });
        reorderDomChildrenMinimally(analyticsContainer, orderedAnalyticsNodes);
    }

    syncDashboardBentoLayout();
    if (typeof window.syncProfileWidgetsEntryAndView === 'function') {
        window.syncProfileWidgetsEntryAndView();
    }
};

const refreshEditControlsLimits = (containerId = 'dashboard-widgets-container', selectorAttr = 'data-widget-id') => {
    const container = document.getElementById(containerId);
    if (!container) return;
    const visibleEls = Array.from(container.querySelectorAll(`[${selectorAttr}]`)).filter(isWidgetEffectivelyVisible);
    visibleEls.forEach((el, idx) => {
        const upBtn = el.querySelector('.widget-move-btn[data-dir="-1"]');
        const downBtn = el.querySelector('.widget-move-btn[data-dir="1"]');
        if (upBtn) upBtn.disabled = (idx === 0);
        if (downBtn) downBtn.disabled = (idx === visibleEls.length - 1);
    });
};

const moveWidgetByOffset = (widgetId, delta, isAnalytics = false) => {
    const containerId = isAnalytics ? 'analytics-widgets-container' : 'dashboard-widgets-container';
    const attrName = isAnalytics ? 'data-analytics-id' : 'data-widget-id';
    const container = document.getElementById(containerId);
    if (!container) return;

    const visibleIds = Array.from(container.querySelectorAll(`[${attrName}]`))
        .filter(isWidgetEffectivelyVisible)
        .map(el => el.getAttribute(attrName));

    const visIdx = visibleIds.indexOf(widgetId);
    const targetVisIdx = visIdx + delta;
    if (visIdx === -1 || targetVisIdx < 0 || targetVisIdx >= visibleIds.length) return;

    const targetId = visibleIds[targetVisIdx];
    const targetArr = isAnalytics ? analyticsOrder : widgetOrder;
    const storageKey = isAnalytics ? 'myFinancesAnalyticsOrder' : 'myFinancesWidgetOrder';

    const fromIdx = targetArr.indexOf(widgetId);
    const toIdx = targetArr.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const movedEl = container.querySelector(`[${attrName}="${widgetId}"]`);

    runPreservingWidgetViewport(container, movedEl, () => {
        const temp = targetArr[fromIdx];
        targetArr[fromIdx] = targetArr[toIdx];
        targetArr[toIdx] = temp;

        localStorage.setItem(storageKey, JSON.stringify(targetArr));
        applyWidgetOrder();
        refreshEditControlsLimits(containerId, attrName);
        const resetBtn = document.getElementById('btn-reset-default-widgets');
        if (resetBtn) resetBtn.disabled = isDashboardLayoutAtDefault();
    });
};

const reorderWidgetToTarget = (fromId, toId, insertBefore = true, isAnalytics = false) => {
    if (!fromId || !toId || fromId === toId) return;
    const containerId = isAnalytics ? 'analytics-widgets-container' : 'dashboard-widgets-container';
    const attrName = isAnalytics ? 'data-analytics-id' : 'data-widget-id';
    const container = document.getElementById(containerId);
    const targetArr = isAnalytics ? analyticsOrder : widgetOrder;
    const defaultArr = isAnalytics ? DEFAULT_ANALYTICS_ORDER : DEFAULT_WIDGET_ORDER;
    const storageKey = isAnalytics ? 'myFinancesAnalyticsOrder' : 'myFinancesWidgetOrder';

    if (!Array.isArray(targetArr) || targetArr.length === 0) {
        if (isAnalytics) analyticsOrder = [...defaultArr];
        else widgetOrder = [...defaultArr];
    }
    const arr = isAnalytics ? analyticsOrder : widgetOrder;
    defaultArr.forEach(id => { if (!arr.includes(id)) arr.push(id); });

    const fromIdx = arr.indexOf(fromId);
    if (fromIdx === -1) return;

    const movedEl = container?.querySelector(`[${attrName}="${fromId}"]`) || null;

    runPreservingWidgetViewport(container, movedEl, () => {
        arr.splice(fromIdx, 1);

        let toIdx = arr.indexOf(toId);
        if (toIdx === -1) {
            arr.push(fromId);
        } else {
            if (!insertBefore) toIdx += 1;
            arr.splice(toIdx, 0, fromId);
        }

        localStorage.setItem(storageKey, JSON.stringify(arr));
        applyWidgetOrder();
        if (isDashboardEditMode) {
            refreshEditControlsLimits('dashboard-widgets-container', 'data-widget-id');
            refreshEditControlsLimits('analytics-widgets-container', 'data-analytics-id');
            const resetBtn = document.getElementById('btn-reset-default-widgets');
            if (resetBtn) resetBtn.disabled = isDashboardLayoutAtDefault();
        }
    });
};

const bindPointerWidgetDrag = (container, { itemSelector, idAttr, handleSelector = '.lw-drag-handle', isAnalytics = false, canDrag = null }) => {
    if (!container || container.dataset.lwDragBound === '1') return;
    container.dataset.lwDragBound = '1';

    let dragState = null;

    const clearVisuals = () => {
        if (!dragState) return;
        dragState.itemEl.style.transform = '';
        dragState.itemEl.classList.remove('lw-draggable-dragging');
        container.querySelectorAll('.lw-drop-target').forEach(el => el.classList.remove('lw-drop-target'));
    };

    container.addEventListener('pointerdown', (ev) => {
        if (ev.button && ev.button !== 0) return;
        const handle = ev.target.closest?.(handleSelector);
        if (!handle || !container.contains(handle)) return;
        if (typeof canDrag === 'function' && !canDrag(handle)) return;

        const itemEl = handle.closest(itemSelector);
        const dragId = itemEl?.getAttribute(idAttr);
        if (!itemEl || !dragId) return;

        ev.preventDefault();
        ev.stopPropagation();

        try { handle.setPointerCapture?.(ev.pointerId); } catch (_) {}
        itemEl.classList.add('lw-draggable-dragging');

        dragState = {
            pointerId: ev.pointerId,
            handle,
            itemEl,
            dragId,
            startY: ev.clientY,
            targetEl: null,
            insertBefore: true
        };
    });

    container.addEventListener('pointermove', (ev) => {
        if (!dragState || ev.pointerId !== dragState.pointerId) return;
        ev.preventDefault();

        const dy = ev.clientY - dragState.startY;
        dragState.itemEl.style.transform = `translate3d(0, ${dy}px, 0) scale(1.012)`;

        const siblings = Array.from(container.querySelectorAll(itemSelector)).filter((el) =>
            el !== dragState.itemEl &&
            el.getAttribute(idAttr) &&
            !el.classList.contains('hidden') &&
            !el.classList.contains('widget-user-hidden') &&
            el.querySelector(handleSelector)
        );

        let hovered = null;
        let insertBefore = true;
        for (const sib of siblings) {
            const r = sib.getBoundingClientRect();
            if (ev.clientY >= r.top && ev.clientY <= r.bottom) {
                hovered = sib;
                insertBefore = ev.clientY < (r.top + r.height / 2);
                break;
            }
        }

        if (dragState.targetEl && dragState.targetEl !== hovered) {
            dragState.targetEl.classList.remove('lw-drop-target');
        }
        dragState.targetEl = hovered;
        dragState.insertBefore = insertBefore;
        if (hovered) hovered.classList.add('lw-drop-target');
    });

    const finishDrag = (ev, commit) => {
        if (!dragState || ev.pointerId !== dragState.pointerId) return;
        try { dragState.handle.releasePointerCapture?.(ev.pointerId); } catch (_) {}
        const { dragId, targetEl, insertBefore } = dragState;
        const targetId = targetEl?.getAttribute(idAttr) || '';
        clearVisuals();
        dragState = null;

        if (commit && targetId && targetId !== dragId) {
            reorderWidgetToTarget(dragId, targetId, insertBefore, isAnalytics);
        }
    };

    container.addEventListener('pointerup', (ev) => finishDrag(ev, true));
    container.addEventListener('pointercancel', (ev) => finishDrag(ev, false));
};

const moveEnabledWidgetInOrder = (widgetId, delta) => {
    const enabledSet = new Set(getEnabledDashboardWidgets());
    if (!Array.isArray(widgetOrder) || widgetOrder.length === 0) {
        widgetOrder = [...DEFAULT_WIDGET_ORDER];
    }
    DEFAULT_WIDGET_ORDER.forEach(id => {
        if (!widgetOrder.includes(id)) widgetOrder.push(id);
    });

    const enabledOrdered = widgetOrder.filter(id => enabledSet.has(id));
    const curPos = enabledOrdered.indexOf(widgetId);
    const targetPos = curPos + delta;
    if (curPos === -1 || targetPos < 0 || targetPos >= enabledOrdered.length) return;

    const swapId = enabledOrdered[targetPos];
    const fromIdx = widgetOrder.indexOf(widgetId);
    const toIdx = widgetOrder.indexOf(swapId);
    if (fromIdx === -1 || toIdx === -1) return;

    const tmp = widgetOrder[fromIdx];
    widgetOrder[fromIdx] = widgetOrder[toIdx];
    widgetOrder[toIdx] = tmp;

    localStorage.setItem('myFinancesWidgetOrder', JSON.stringify(widgetOrder));
    applyWidgetOrder();
    if (isDashboardEditMode) {
        refreshEditControlsLimits('dashboard-widgets-container', 'data-widget-id');
    }
};

const buildFallbackWidgetSampleHtml = (widgetId) => {
    const samples = {
        'recent-movements': `
            <div class="lw-head">
                <div class="lw-head-left">
                    <h3 class="lw-head-title">Movimientos recientes</h3>
                </div>
                <span class="section-link-btn">Ver todos ›</span>
            </div>
            <div class="extra-widget-row"><span style="font-weight:700; color:var(--text-main);">Supermercado <small style="color:var(--text-muted);">· Hoy</small></span><strong class="negative">−$ 142.500,00</strong></div>
            <div class="extra-widget-row"><span style="font-weight:700; color:var(--text-main);">Pago Nómina <small style="color:var(--text-muted);">· 14 dic.</small></span><strong class="positive">+$ 4.280.000,00</strong></div>
            <div class="extra-widget-row"><span style="font-weight:700; color:var(--text-main);">Internet Hogar <small style="color:var(--text-muted);">· 12 dic.</small></span><strong class="negative">−$ 119.900,00</strong></div>`,
        'upcoming-7d': `
            <div class="widget-header" style="margin-bottom:8px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Próximos 7 Días</h3>
                <span class="widget-badge warn">2 | $ 383.333</span>
            </div>
            <div class="extra-widget-row" style="margin-bottom:6px;">
                <span style="font-weight:700; color:var(--text-main);">Arriendo <small style="color:var(--text-muted);">· En 2d</small></span>
                <strong class="negative">$ 338.333,00</strong>
            </div>
            <div class="extra-widget-row">
                <span style="font-weight:700; color:var(--text-main);">Internet Hogar <small style="color:var(--text-muted);">· En 5d</small></span>
                <strong class="negative">$ 45.000,00</strong>
            </div>`,
        'credit-cards': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Tarjetas de Crédito</h3>
                <span class="widget-badge good">2 activas | 24%</span>
            </div>
            <div class="dash-liability-kpi-stack" style="margin-bottom:8px;">
                <div class="dash-liability-hero-box"><small>Deuda Total</small><strong class="negative">$ 1.450.000,00</strong></div>
                <div class="dash-liability-pair-grid">
                    <div class="dash-liability-cell"><small>Cupo Disp.</small><strong class="positive">$ 4.550.000,00</strong></div>
                    <div class="dash-liability-cell"><small>Cuota Mes</small><strong>$ 185.000,00</strong></div>
                </div>
            </div>
            <div class="pace-bar-track"><div class="pace-bar-fill" style="width:24%; background:var(--positive);"></div></div>`,
        'debts-summary': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Préstamos Vigentes</h3>
                <span class="widget-badge">1 activo | 32%</span>
            </div>
            <div class="dash-liability-kpi-stack" style="margin-bottom:8px;">
                <div class="dash-liability-hero-box"><small>Saldo Total</small><strong class="negative">$ 8.200.000,00</strong></div>
                <div class="dash-liability-pair-grid">
                    <div class="dash-liability-cell"><small>Pagado</small><strong class="positive">32%</strong></div>
                    <div class="dash-liability-cell"><small>Cuota Mes</small><strong>$ 410.000,00</strong></div>
                </div>
            </div>
            <div class="pace-bar-track"><div class="pace-bar-fill positive-bg" style="width:32%;"></div></div>`,
        'cdt-portfolio': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Renta Fija (CDT / CDAT)</h3>
                <span class="widget-badge good">2 activos</span>
            </div>
            <div class="dash-liability-hero-box" style="margin-bottom:8px;"><small>Capital Invertido</small><strong>$ 5.000.000,00</strong></div>
            <div class="dash-liability-pair-grid" style="margin-bottom:8px;">
                <div class="dash-liability-cell"><small>Causado Hoy</small><strong class="positive">+$ 142.500,00</strong></div>
                <div class="dash-liability-cell"><small>Proy. Neta</small><strong class="positive">+$ 265.000,00</strong></div>
            </div>
            <div class="widget-mini-footer-pill"><span>Próx.: <b>CDT 180d · 10,8% E.A.</b></span><strong style="color:var(--accent);">Vence en 48d</strong></div>`,
        'payroll-benefits': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Nómina y Prestaciones</h3>
                <span class="widget-badge good">Mensual</span>
            </div>
            <div class="dash-liability-pair-grid" style="margin-bottom:8px;">
                <div class="dash-liability-cell"><small>Neto Mes</small><strong class="positive">$ 4.280.000,00</strong></div>
                <div class="dash-liability-cell"><small>Liquidación Hoy</small><strong style="color:var(--accent);">$ 6.140.000,00</strong></div>
            </div>
            <div class="extra-widget-row" style="margin-bottom:5px;"><span style="color:var(--text-muted);">Prima acumulada</span><strong class="positive">$ 1.920.000,00</strong></div>
            <div class="extra-widget-row"><span style="color:var(--text-muted);">Cesantías + Int. (12%)</span><strong>$ 3.840.000,00</strong></div>`,
        'recurring-summary': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Pagos Recurrentes</h3>
                <span class="widget-badge">3/5 al día</span>
            </div>
            <div class="dash-liability-pair-grid" style="margin-bottom:8px;">
                <div class="dash-liability-cell"><small>Fijo Mensual</small><strong>$ 512.000,00</strong></div>
                <div class="dash-liability-cell"><small>Por Pagar Mes</small><strong class="negative">$ 125.000,00</strong></div>
            </div>
            <div class="extra-widget-row"><span style="font-weight:700;">Parqueadero <small style="color:var(--text-muted);">· Día 1</small></span><strong>$ 80.000,00</strong></div>`,
        'receivables-summary': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Deudas a Favor</h3>
                <span class="widget-badge good">2 deudores</span>
            </div>
            <div class="dash-liability-hero-box" style="margin-bottom:8px;"><small>Total por Cobrar</small><strong class="positive">$ 650.000,00</strong></div>
            <div class="extra-widget-row"><span style="font-weight:700;">Carlos (Viaje)</span><strong class="positive">$ 450.000,00</strong></div>`,
        'fixed-assets-ob': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Activos Fijos y Agenda</h3>
                <span class="widget-badge">2 bienes</span>
            </div>
            <div class="dash-liability-pair-grid" style="margin-bottom:8px;">
                <div class="dash-liability-cell"><small>Valor Comercial</small><strong>$ 58.000.000</strong></div>
                <div class="dash-liability-cell"><small>Valorización</small><strong class="positive">+$ 4.200.000</strong></div>
            </div>
            <div class="widget-mini-footer-pill"><span>Próx.: <b>SOAT</b> · Vehículo</span><strong style="color:var(--sem-alert);">En 21d</strong></div>`,
        'ant-expenses': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Detector Gasto Hormiga</h3>
                <span class="widget-badge warn">9 compras ≤ $ 35.000</span>
            </div>
            <div class="dash-liability-pair-grid" style="margin-bottom:8px;">
                <div class="dash-liability-cell"><small>Fuga del Mes (18%)</small><strong class="negative">$ 164.000,00</strong></div>
                <div class="dash-liability-cell"><small>Impacto al Año</small><strong style="color:var(--sem-alert);">$ 1.968.000</strong></div>
            </div>
            <div class="extra-widget-row"><span style="font-weight:700;">Café y snacks <small style="color:var(--text-muted);">· 5x</small></span><strong class="negative">$ 92.000,00</strong></div>`,
        'tags-and-trips': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Viajes y Proyectos (#Tags)</h3>
                <span class="widget-badge good">Viaje ON</span>
            </div>
            <div class="extra-widget-row" style="margin-bottom:5px;"><span style="color:var(--accent); font-weight:800;">#vacaciones <small style="color:var(--text-muted);">(6)</small></span><strong class="negative">−$ 840.000</strong></div>
            <div class="extra-widget-row"><span style="color:var(--accent); font-weight:800;">#navidad <small style="color:var(--text-muted);">(3)</small></span><strong class="negative">−$ 320.000</strong></div>`,
        'card-advisor-today': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">¿Con qué Tarjeta Pago Hoy?</h3>
                <span class="widget-badge good">41d a 0%</span>
            </div>
            <div class="dash-liability-hero-box"><small>Mejor opción hoy (1 cuota)</small><strong class="positive">TC Principal · Disp: $ 3,5M</strong></div>`,
        'top-expenses': `
            <div class="widget-header" style="margin-bottom:10px;">
                <h3 style="font-size:0.9375rem; font-weight:800; margin:0;">Top Gastos del Mes</h3>
                <span class="widget-badge">3 cats.</span>
            </div>
            <div class="extra-widget-row" style="margin-bottom:6px;"><span style="font-weight:700;">Vivienda y Servicios</span><strong>$ 1.250.000 · 48%</strong></div>
            <div class="extra-widget-row"><span style="font-weight:700;">Alimentación</span><strong>$ 680.000 · 26%</strong></div>`
    };
    const inner = samples[widgetId] || samples['debts-summary'];
    return `<div class="card bento-card" style="margin:0; padding:15px 16px; border-radius:22px;">${inner}</div>`;
};

window.openWidgetPreviewModal = (widgetId) => {
    const spec = DASHBOARD_WIDGET_CATALOG.find(w => w.id === widgetId);
    if (!spec) return;

    ensureCustomDashboardWidgetShells();
    const dashContainer = document.getElementById('dashboard-widgets-container');

    // Renderizar de forma aislada el widget solicitado con datos reales sin mostrarlo en el fondo
    _previewingWidgetId = widgetId;
    try {
        if (widgetId === 'upcoming-7d' && typeof window.renderUpcoming7DaysWidget === 'function') {
            window.renderUpcoming7DaysWidget(getMonthId(currentDate));
        } else if (widgetId === 'credit-cards' && typeof renderDashboardCardsSummary === 'function') {
            renderDashboardCardsSummary(currentBalances);
        } else if (widgetId === 'debts-summary' && typeof renderDashboardDebtsSummary === 'function') {
            renderDashboardDebtsSummary(currentBalances);
        } else if (typeof renderExpandedAndExtraWidgets === 'function') {
            renderExpandedAndExtraWidgets(currentBalances);
        }
    } catch (err) {
        console.warn('Preview render warning:', err);
    } finally {
        _previewingWidgetId = null;
    }

    const domEl = dashContainer?.querySelector(`[data-widget-id="${widgetId}"]`);
    const isEmptyPlaceholder = Boolean(
        domEl && (
            domEl.querySelector('.extra-widget-empty') ||
            (widgetId === 'upcoming-7d' && /No tienes vencimientos/i.test(domEl.textContent || ''))
        )
    );
    const hasLiveDom = Boolean(domEl && !domEl.classList.contains('hidden') && !isEmptyPlaceholder);
    let stageNode = null;

    if (hasLiveDom) {
        const clone = domEl.cloneNode(true);
        clone.querySelectorAll('.widget-edit-controls').forEach(n => n.remove());

        // Recortar listas extensas antes de limpiar IDs para mantener la vista previa enfocada
        const trimList = (sel, maxItems) => {
            const listEl = clone.querySelector(sel);
            if (!listEl || listEl.children.length <= maxItems) return;
            const extraCount = listEl.children.length - maxItems;
            while (listEl.children.length > maxItems) {
                listEl.lastElementChild.remove();
            }
            const note = document.createElement('small');
            note.style.cssText = 'display:block; text-align:center; font-size:0.6562rem; color:var(--text-muted); padding-top:6px; font-weight:700;';
            note.textContent = `+${extraCount} registro${extraCount === 1 ? '' : 's'} adicional${extraCount === 1 ? '' : 'es'} en tu Resumen`;
            listEl.appendChild(note);
        };
        trimList('.history-list', 3);
        trimList('.balance-sheet-list', 5);
        trimList('#dash-tc-list', 3);
        trimList('#dash-debts-list', 3);

        clone.removeAttribute('id');
        clone.removeAttribute('data-widget-id');
        clone.querySelectorAll('[id]').forEach(n => n.removeAttribute('id'));
        clone.classList.remove('hidden', 'widget-user-hidden', 'edit-mode');
        clone.style.margin = '0';
        clone.style.cursor = 'default';
        clone.querySelectorAll('input, select, textarea, button').forEach(ctrl => { ctrl.tabIndex = -1; });
        stageNode = clone;
    }

    if (widgetId === 'upcoming-7d' && getMonthId(viewDate) !== getMonthId(currentDate) && typeof window.renderUpcoming7DaysWidget === 'function') {
        window.renderUpcoming7DaysWidget(getMonthId(viewDate));
    }
    syncDashboardWidgetsVisibility();

    let modalEl = document.getElementById('widget-preview-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'widget-preview-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2680; align-items: center; justify-content: center; padding: 16px;';
        document.body.appendChild(modalEl);

        let pressedOutside = false;
        modalEl.addEventListener('pointerdown', (ev) => { pressedOutside = (ev.target === modalEl); });
        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl && pressedOutside) {
                ev.stopPropagation();
                modalEl.classList.add('hidden');
            }
            pressedOutside = false;
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const isLocked = LOCKED_CORE_WIDGETS.has(widgetId);
    const isActive = isDashboardWidgetEnabled(widgetId);
    const titleStr = LUMEN_WIDGET_NAMES[widgetId] || spec.title;
    const sourceBadgeText = hasLiveDom ? 'Vista en vivo · Tus datos actuales' : 'Vista ilustrativa · Sin datos activos hoy';

    const actionBtnHtml = isLocked
        ? `<button type="button" class="btn btn-secondary" disabled style="opacity:0.6; cursor:default;">Fijo en Resumen</button>`
        : (isActive
            ? `<button type="button" id="btn-wprev-toggle" class="btn btn-secondary" style="color:var(--negative); border-color:color-mix(in srgb, var(--negative) 32%, var(--border-color));">Ocultar de Resumen</button>`
            : `<button type="button" id="btn-wprev-toggle" class="btn btn-primary">+ Mostrar en Resumen</button>`);

    modalEl.innerHTML = `
        <div class="modal-content sim-modal-shell widget-preview-modal-card">
            <div class="sim-sheet-head">
                <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                <span class="widget-picker-icon" style="width:34px; height:34px; border-radius:10px; flex-shrink:0;">
                    ${typeof renderIcon === 'function' ? renderIcon(spec.icon, 16) : ''}
                </span>
                <div class="sim-sheet-head-copy">
                    <h3>${esc(titleStr)}</h3>
                    <small>${esc(spec.desc)}</small>
                </div>
                <button type="button" id="close-widget-preview-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
            </div>

            <div class="sim-sheet-body" style="gap:12px;">
                <div class="widget-preview-meta-pill ${hasLiveDom ? 'is-live' : ''}" style="margin-bottom:0;">
                    <span>${esc(sourceBadgeText)}</span>
                    <span>${isActive ? 'Activo' : 'Oculto'}</span>
                </div>

                <div id="widget-preview-stage" class="widget-preview-stage"></div>

                <div class="widget-preview-actions">
                    <button type="button" id="btn-wprev-close-bottom" class="btn btn-secondary">Listo</button>
                    ${actionBtnHtml}
                </div>
            </div>
        </div>
    `;

    const stageEl = modalEl.querySelector('#widget-preview-stage');
    if (stageEl) {
        if (stageNode) stageEl.appendChild(stageNode);
        else stageEl.innerHTML = buildFallbackWidgetSampleHtml(widgetId);
    }

    const closePreview = (ev) => {
        ev?.stopPropagation();
        modalEl.classList.add('hidden');
    };
    modalEl.querySelector('#close-widget-preview-btn')?.addEventListener('click', closePreview);
    modalEl.querySelector('#btn-wprev-close-bottom')?.addEventListener('click', closePreview);
    modalEl.querySelector('#btn-wprev-toggle')?.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setDashboardWidgetEnabled(widgetId, !isActive);
        modalEl.classList.add('hidden');
    });

    document.body.appendChild(modalEl);
    modalEl.classList.remove('hidden');
};

let profileWidgetsFilter = 'all';
let profileWidgetsQuery = '';

const openProfileWidgetsManager = () => {
    if (isDashboardEditMode) toggleDashboardEditMode(false);
    const profModal = document.getElementById('profile-modal');
    if (!profModal) return;

    const openModals = Array.from(document.querySelectorAll('.modal:not(.hidden)')).filter(m => m.id !== 'profile-modal');
    if (openModals.length > 0 && typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;

    ensureProfileWidgetsManager();
    document.getElementById('profile-main-view')?.classList.add('hidden');
    profModal.querySelectorAll('.profile-body').forEach(v => v.classList.add('hidden'));

    const widgetsView = document.getElementById('profile-widgets-view');
    if (widgetsView) {
        widgetsView.classList.remove('hidden');
        widgetsView.scrollTop = 0;
        renderProfileWidgetsListOnly();
    }
    profModal.classList.remove('hidden');
};

const renderProfileWidgetsListOnly = () => {
    const viewEl = document.getElementById('profile-widgets-view');
    if (!viewEl) return;

    const prevListEl = viewEl.querySelector('#profile-widgets-cards-list');
    const prevHeight = prevListEl ? prevListEl.offsetHeight : 0;
    if (prevListEl && prevHeight > 0) prevListEl.style.minHeight = `${prevHeight}px`;

    const scrollStates = [];
    for (let el = viewEl; el && el !== document.body; el = el.parentElement) {
        if (el.scrollTop > 0) scrollStates.push([el, el.scrollTop]);
    }
    const winY = window.scrollY || document.documentElement?.scrollTop || 0;
    const restoreScroll = () => {
        scrollStates.forEach(([el, top]) => { el.scrollTop = top; });
        if (winY > 0) window.scrollTo(window.scrollX || 0, winY);
    };
    Promise.resolve().then(() => {
        restoreScroll();
        if (prevListEl) prevListEl.style.minHeight = '';
        restoreScroll();
    });
    requestAnimationFrame(restoreScroll);

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const modeCatalog = getModeFilteredWidgetCatalog();
    const enabledList = getEnabledDashboardWidgets();
    const enabledSet = new Set(enabledList);
    const totalCount = modeCatalog.length;
    const activeCount = enabledSet.size;
    const availCount = Math.max(0, totalCount - activeCount);

    const subCounter = viewEl.querySelector('#profile-widgets-sub-counter');
    if (subCounter) {
        subCounter.textContent = `${activeCount} de ${totalCount} activos en tu pantalla de Resumen`;
    }
    const resetBtn = viewEl.querySelector('#btn-profile-widgets-reset');
    if (resetBtn) {
        resetBtn.disabled = isDashboardLayoutAtDefault();
    }

    const pills = [
        { key: 'all', label: `Todos (${totalCount})` },
        { key: 'active', label: `Activos (${activeCount})` },
        { key: 'available', label: `Disponibles (${availCount})` }
    ];
    const pillsBox = viewEl.querySelector('#profile-widgets-filter-pills');
    if (pillsBox) {
        pillsBox.innerHTML = pills.map(p => `
            <button type="button" class="pill-btn ${profileWidgetsFilter === p.key ? 'active' : ''}" data-pw-filter="${p.key}">${p.label}</button>
        `).join('');
    }

    const orderSource = (Array.isArray(widgetOrder) && widgetOrder.length > 0) ? widgetOrder : DEFAULT_WIDGET_ORDER;
    const enabledOrdered = orderSource.filter(id => enabledSet.has(id));
    const catalogMap = new Map(modeCatalog.map(it => [it.id, it]));

    // Mostrar primero los activos en su orden real de Resumen y luego los disponibles
    const sortedItems = [
        ...enabledOrdered.map(id => catalogMap.get(id)).filter(Boolean),
        ...modeCatalog.filter(it => !enabledSet.has(it.id))
    ];

    const q = profileWidgetsQuery.trim().toLowerCase();
    const filtered = sortedItems.filter(item => {
        const isAct = enabledSet.has(item.id);
        if (profileWidgetsFilter === 'active' && !isAct) return false;
        if (profileWidgetsFilter === 'available' && isAct) return false;
        if (!q) return true;
        const title = (LUMEN_WIDGET_NAMES[item.id] || item.title || '').toLowerCase();
        return title.includes(q) || (item.desc || '').toLowerCase().includes(q);
    });

    const listEl = viewEl.querySelector('#profile-widgets-cards-list');
    if (!listEl) return;

    if (filtered.length === 0) {
        listEl.innerHTML = `<div class="extra-widget-empty" style="padding:18px 12px;">No hay widgets que coincidan con tu filtro actual.</div>`;
        return;
    }

    const archLabels = {
        featured: 'Destacado',
        tracking: 'Seguimiento',
        temporal: 'Temporal',
        specialized: 'Especializado'
    };
    const eyeSvg = typeof renderIcon === 'function' ? renderIcon('eye', 14) : '';
    const allowDrag = !q;

    listEl.innerHTML = filtered.map(item => {
        const isAct = enabledSet.has(item.id);
        const isCore = LOCKED_CORE_WIDGETS.has(item.id);
        const posIdx = isAct ? (enabledOrdered.indexOf(item.id) + 1) : 0;
        const title = LUMEN_WIDGET_NAMES[item.id] || item.title;
        const layoutMeta = (typeof WIDGET_BENTO_LAYOUT !== 'undefined' && WIDGET_BENTO_LAYOUT[item.id]) || { size: 'wide', archetype: 'specialized' };
        const archTag = archLabels[layoutMeta.archetype] || 'Widget';
        const sizeTag = layoutMeta.size === 'half' ? `<span class="lw-arch-tag">Compacto</span>` : '';
        const posTag = isAct ? `<span class="lw-arch-tag is-pos">${isCore ? `Principal #${posIdx}` : `#${posIdx}`}</span>` : '';

        const dragHandleHtml = (isAct && allowDrag)
            ? `<span class="lw-drag-handle" title="Arrastra para reordenar" aria-label="Arrastrar ${esc(title)}">⠿</span>`
            : '';

        const orderBtnsHtml = isAct
            ? `
                <button type="button" class="widget-move-btn" data-pw-move="${esc(item.id)}" data-dir="-1" ${posIdx <= 1 ? 'disabled' : ''} aria-label="Subir">▲</button>
                <button type="button" class="widget-move-btn" data-pw-move="${esc(item.id)}" data-dir="1" ${posIdx >= enabledOrdered.length ? 'disabled' : ''} aria-label="Bajar">▼</button>
            `
            : '';

        const switchHtml = `
            <label class="switch" style="margin:0;${isCore ? ' opacity:0.55;' : ''}" title="${isCore ? 'Fijo en Resumen' : (isAct ? 'Desactivar' : 'Activar')}">
                <input type="checkbox" data-pw-switch="${esc(item.id)}" ${isAct ? 'checked' : ''} ${isCore ? 'disabled' : ''}>
                <span class="slider"></span>
            </label>
        `;

        return `
            <div class="pw-card ${isAct ? 'is-active' : ''}" data-pw-id="${esc(item.id)}">
                <div class="pw-card-top">
                    ${dragHandleHtml}
                    <span class="widget-picker-icon" style="width:34px; height:34px; border-radius:10px;">
                        ${typeof renderIcon === 'function' ? renderIcon(item.icon, 16) : ''}
                    </span>
                    <div class="pw-card-copy">
                        <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main); line-height:1.25;">${esc(title)}</strong>
                        <small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.32; margin-top:2px;">${esc(item.desc)}</small>
                    </div>
                    <div class="pw-card-right">
                        ${switchHtml}
                    </div>
                </div>
                <div class="pw-meta-row" style="padding-left:${isAct && allowDrag ? '36px' : '44px'};">
                    <div class="pw-arch-tags">
                        ${posTag}
                        <span class="lw-arch-tag">${archTag}</span>
                        ${sizeTag}
                    </div>
                    <div class="pw-card-actions">
                        <button type="button" class="widget-preview-icon-btn" data-pw-preview="${esc(item.id)}" title="Vista previa" aria-label="Vista previa de ${esc(title)}">
                            ${eyeSvg}
                        </button>
                        ${orderBtnsHtml}
                    </div>
                </div>
            </div>
        `;
    }).join('');
};

const ensureProfileWidgetsManager = () => {
    const profModal = document.getElementById('profile-modal');
    const mainView = document.getElementById('profile-main-view');
    if (!profModal || !mainView) return;

    // 1. Insertar tarjeta «Widgets de Resumen» justo debajo de Personalización Visual (#menu-theme-btn)
    if (!document.getElementById('menu-widgets-btn')) {
        const themeBtn = document.getElementById('menu-theme-btn');
        const hostList = themeBtn?.parentElement || mainView.querySelector('.profile-menu-list') || mainView;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'menu-widgets-btn';
        btn.className = 'profile-menu-btn';
        btn.innerHTML = `
            <div style="display:flex; align-items:center; gap:12px;">
                <span class="profile-menu-icon" style="background:color-mix(in srgb, var(--accent) 14%, transparent); color:var(--accent);">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="7" height="7" rx="2"></rect>
                        <rect x="14" y="3" width="7" height="7" rx="2"></rect>
                        <rect x="14" y="14" width="7" height="7" rx="2"></rect>
                        <rect x="3" y="14" width="7" height="7" rx="2"></rect>
                    </svg>
                </span>
                <div class="profile-menu-text">
                    <strong>Widgets de Resumen</strong>
                    <small id="menu-widgets-sub-count">Personaliza y previsualiza tu pantalla de inicio</small>
                </div>
            </div>
            <span class="profile-menu-arrow" aria-hidden="true">›</span>
        `;
        if (themeBtn) themeBtn.insertAdjacentElement('afterend', btn);
        else hostList.appendChild(btn);

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            openProfileWidgetsManager();
        });
    }

    // 2. Crear sub-vista #profile-widgets-view dentro de #profile-modal
    if (!document.getElementById('profile-widgets-view')) {
        const modalContent = profModal.querySelector('.modal-content') || mainView.parentElement;
        if (modalContent) {
            const view = document.createElement('div');
            view.id = 'profile-widgets-view';
            view.className = 'profile-body hidden';
            view.innerHTML = `
                <div class="pw-head-bar">
                    <div class="pw-head-left">
                        <button type="button" id="back-from-widgets-btn" class="sim-back-btn" aria-label="Volver a Mi Perfil" title="Volver">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                        </button>
                        <div style="min-width:0;">
                            <h3 style="margin:0; font-size:1.0312rem; font-weight:800; color:var(--text-main); letter-spacing:-0.3px;">Widgets de Resumen</h3>
                            <small id="profile-widgets-sub-counter" style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:1px;"></small>
                        </div>
                    </div>
                    <button type="button" id="btn-profile-widgets-reset" class="widget-default-pill-btn">Por defecto</button>
                </div>
                <div class="history-search-wrap" style="margin-bottom:10px;">
                    <span class="history-search-icon" aria-hidden="true">${typeof renderIcon === 'function' ? renderIcon('search', 15) : ''}</span>
                    <input type="search" id="profile-widgets-search" class="history-search-input" autocomplete="off" placeholder="Buscar widget por nombre o función..." aria-label="Buscar widget por nombre o función">
                </div>
                <div id="profile-widgets-filter-pills" class="filter-pills-row" style="margin-bottom:10px;"></div>
                <div id="profile-widgets-cards-list" class="pw-cards-list"></div>
                <button type="button" id="btn-pw-go-dashboard" class="btn btn-secondary" style="width:100%; margin-top:14px;">
                    Ir a Resumen a ver mi tablero
                </button>
            `;
            modalContent.appendChild(view);

            view.querySelector('#back-from-widgets-btn')?.addEventListener('click', (e) => {
                e.stopPropagation();
                view.classList.add('hidden');
                mainView.classList.remove('hidden');
            });

            view.querySelector('#btn-profile-widgets-reset')?.addEventListener('click', (e) => {
                e.stopPropagation();
                resetDashboardWidgetsToDefault();
            });

            view.querySelector('#profile-widgets-search')?.addEventListener('input', (e) => {
                profileWidgetsQuery = e.target.value || '';
                renderProfileWidgetsListOnly();
            });

            view.querySelector('#profile-widgets-filter-pills')?.addEventListener('click', (e) => {
                const pill = e.target.closest('[data-pw-filter]');
                if (!pill) return;
                e.stopPropagation();
                profileWidgetsFilter = pill.getAttribute('data-pw-filter') || 'all';
                renderProfileWidgetsListOnly();
            });

            const cardsListEl = view.querySelector('#profile-widgets-cards-list');
            cardsListEl?.addEventListener('click', (e) => {
                const prevBtn = e.target.closest('[data-pw-preview]');
                if (prevBtn) {
                    e.stopPropagation();
                    window.openWidgetPreviewModal(prevBtn.getAttribute('data-pw-preview'));
                    return;
                }
                const togBtn = e.target.closest('[data-pw-toggle]');
                if (togBtn) {
                    e.stopPropagation();
                    const wId = togBtn.getAttribute('data-pw-toggle');
                    const enable = togBtn.getAttribute('data-enable') === '1';
                    if (wId) setDashboardWidgetEnabled(wId, enable);
                    return;
                }
                const moveBtn = e.target.closest('[data-pw-move]');
                if (moveBtn) {
                    e.stopPropagation();
                    const wId = moveBtn.getAttribute('data-pw-move');
                    const dir = parseInt(moveBtn.getAttribute('data-dir'), 10) || 0;
                    if (wId && dir) moveEnabledWidgetInOrder(wId, dir);
                }
            });

            cardsListEl?.addEventListener('change', (e) => {
                const sw = e.target.closest?.('[data-pw-switch]');
                if (!sw) return;
                e.stopPropagation();
                const wId = sw.getAttribute('data-pw-switch');
                if (wId) setDashboardWidgetEnabled(wId, Boolean(sw.checked));
            });

            if (cardsListEl) {
                bindPointerWidgetDrag(cardsListEl, {
                    itemSelector: '.pw-card[data-pw-id]',
                    idAttr: 'data-pw-id',
                    isAnalytics: false,
                    canDrag: () => !profileWidgetsQuery.trim()
                });
            }

            view.querySelector('#btn-pw-go-dashboard')?.addEventListener('click', (e) => {
                e.stopPropagation();
                view.classList.add('hidden');
                mainView.classList.remove('hidden');
                profModal.classList.add('hidden');
                window.switchMainTab?.('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });
        }
    }

    // 3. Blindaje: siempre que #profile-main-view se muestre (por avatar A o por cualquier botón Volver), ocultar #profile-widgets-view
    if (!mainView.dataset.widgetsSyncObs) {
        mainView.dataset.widgetsSyncObs = '1';
        new MutationObserver(() => {
            if (!mainView.classList.contains('hidden')) {
                document.getElementById('profile-widgets-view')?.classList.add('hidden');
                window.syncProfileWidgetsEntryAndView?.();
            }
        }).observe(mainView, { attributes: true, attributeFilter: ['class'] });

        profModal.addEventListener('click', (ev) => {
            const menuHit = ev.target.closest('#menu-salary-btn, #menu-tax-params-btn, #menu-accounts-budget-btn, #menu-calc-options-btn, #menu-theme-btn, #menu-currency-btn, #menu-notifications-btn, #menu-backup-btn, #menu-security-btn, [id^="back-from-"]');
            if (menuHit && menuHit.id !== 'back-from-widgets-btn') {
                document.getElementById('profile-widgets-view')?.classList.add('hidden');
            }
        }, true);
    }
};

window.syncProfileWidgetsEntryAndView = () => {
    ensureProfileWidgetsManager();
    const enabledCount = getEnabledDashboardWidgets().length;
    const totalCount = getModeFilteredWidgetCatalog().length;
    const subEl = document.getElementById('menu-widgets-sub-count');
    if (subEl) {
        subEl.textContent = `${enabledCount} de ${totalCount} activos · Vista previa y orden en inicio`;
    }
    const pillEl = document.getElementById('menu-widgets-pill');
    if (pillEl) {
        pillEl.textContent = `${enabledCount}/${totalCount}`;
    }
    const viewEl = document.getElementById('profile-widgets-view');
    if (viewEl && !viewEl.classList.contains('hidden')) {
        renderProfileWidgetsListOnly();
    }
};

const renderDashboardWidgetsPickerPanel = (dashContainer) => {
    document.getElementById('dashboard-widgets-picker-panel')?.remove();
    if (!dashContainer || !isDashboardEditMode) return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const enabledSet = new Set(getEnabledDashboardWidgets());
    const optionalCatalog = getModeFilteredWidgetCatalog().filter(item => !LOCKED_CORE_WIDGETS.has(item.id));
    const activeOptionalCount = optionalCatalog.filter(item => enabledSet.has(item.id)).length;
    const availableItems = optionalCatalog.filter(item => !enabledSet.has(item.id));
    const standbyActiveItems = optionalCatalog.filter(item => {
        if (!enabledSet.has(item.id)) return false;
        const domEl = dashContainer.querySelector(`[data-widget-id="${item.id}"]`);
        return !domEl || domEl.classList.contains('hidden');
    });

    const panel = document.createElement('div');
    panel.id = 'dashboard-widgets-picker-panel';
    panel.className = 'card widget-picker-panel';
    const eyeIconHtml = typeof renderIcon === 'function' ? renderIcon('eye', 14) : '<svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';

    const availRowsHtml = availableItems.length > 0
        ? `<div class="widget-picker-list">
            ${availableItems.map(item => `
                <div class="widget-picker-row">
                    <span class="widget-picker-icon">${typeof renderIcon === 'function' ? renderIcon(item.icon, 15) : ''}</span>
                    <div class="widget-picker-copy">
                        <strong>${esc(LUMEN_WIDGET_NAMES[item.id] || item.title)}</strong>
                        <small>${esc(item.desc)}</small>
                    </div>
                    <div class="widget-picker-row-btns">
                        <button type="button" class="widget-preview-icon-btn" data-preview-widget="${esc(item.id)}" title="Vista previa" aria-label="Vista previa de ${esc(LUMEN_WIDGET_NAMES[item.id] || item.title)}">${eyeIconHtml}</button>
                        <button type="button" class="widget-toggle-visibility-btn add" data-enable-widget="${esc(item.id)}">+ Mostrar</button>
                    </div>
                </div>
            `).join('')}
           </div>`
        : `<div class="widget-picker-empty">Todos los widgets adicionales están visibles en tu Resumen.</div>`;

    const standbyHtml = standbyActiveItems.length > 0
        ? `<div class="widget-picker-standby">
            <small>Activos en espera de datos hoy (aparecerán automáticamente al registrar información):</small>
            <div class="widget-picker-standby-chips">
                ${standbyActiveItems.map(item => `
                    <span class="widget-standby-chip-group">
                        <button type="button" class="widget-standby-eye" data-preview-widget="${esc(item.id)}" title="Vista previa">${eyeIconHtml}</button>
                        <button type="button" class="widget-standby-chip" data-disable-widget="${esc(item.id)}" title="Ocultar de Resumen">
                            <span>${esc(LUMEN_WIDGET_NAMES[item.id] || item.title)}</span>
                            <span aria-hidden="true">✕</span>
                        </button>
                    </span>
                `).join('')}
            </div>
           </div>`
        : '';

    panel.innerHTML = `
        <div class="widget-picker-header">
            <div style="min-width:0;">
                <strong class="widget-picker-title">Widgets en Resumen</strong>
                <small class="widget-picker-sub">${activeOptionalCount} de ${optionalCatalog.length} widgets activos | Toca el ojo para vista previa</small>
            </div>
            <button type="button" id="btn-reset-default-widgets" class="widget-default-pill-btn" ${isDashboardLayoutAtDefault() ? 'disabled' : ''}>Por defecto</button>
        </div>
        ${availRowsHtml}
        ${standbyHtml}
        <button type="button" id="btn-open-full-widgets-manager" class="widget-picker-open-full-btn">
            <span>Abrir gestor completo con filtros en Mi Perfil</span>
            <span aria-hidden="true">›</span>
        </button>
    `;

    panel.querySelector('#btn-reset-default-widgets')?.addEventListener('click', (e) => {
        e.stopPropagation();
        resetDashboardWidgetsToDefault();
    });

    panel.querySelector('#btn-open-full-widgets-manager')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openProfileWidgetsManager();
    });

    panel.querySelectorAll('[data-preview-widget]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const wId = btn.getAttribute('data-preview-widget');
            if (wId) window.openWidgetPreviewModal(wId);
        });
    });

    panel.querySelectorAll('[data-enable-widget]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const wId = btn.getAttribute('data-enable-widget');
            if (wId) setDashboardWidgetEnabled(wId, true);
        });
    });

    panel.querySelectorAll('[data-disable-widget]').forEach(btn => {
        btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const wId = btn.getAttribute('data-disable-widget');
            if (wId) setDashboardWidgetEnabled(wId, false);
        });
    });

    dashContainer.prepend(panel);
};

const toggleDashboardEditMode = (forceState = null) => {
    isDashboardEditMode = forceState !== null ? forceState : !isDashboardEditMode;
    const dashContainer = document.getElementById('dashboard-widgets-container');
    const analyticsContainer = document.getElementById('analytics-widgets-container');
    const toggleBtn = document.getElementById('toggle-edit-widgets-btn');
    const analyticsToggleBtn = document.getElementById('toggle-edit-analytics-btn');

    if (toggleBtn) toggleBtn.innerText = isDashboardEditMode ? '✓ Listo' : 'Ordenar';
    if (analyticsToggleBtn) analyticsToggleBtn.innerText = isDashboardEditMode ? '✓ Listo' : 'Ordenar';

    document.getElementById('floating-done-edit-btn')?.remove();
    if (isDashboardEditMode) {
        const donePill = document.createElement('button');
        donePill.id = 'floating-done-edit-btn';
        donePill.type = 'button';
        donePill.className = 'floating-done-edit-btn';
        donePill.innerText = '✓ Listo';
        donePill.onclick = () => toggleDashboardEditMode(false);
        document.body.appendChild(donePill);
    }

    syncDashboardWidgetsVisibility();

    const attachControls = (container, isAnalytics) => {
        if (!container) return;
        const attrName = isAnalytics ? 'data-analytics-id' : 'data-widget-id';
        const esc = window.escapeHtml || ((s) => String(s ?? ''));

        container.querySelectorAll(`[${attrName}]`).forEach(el => {
            const wId = el.getAttribute(attrName);
            const oldControls = el.querySelector('.widget-edit-controls');
            if (oldControls) oldControls.remove();

            const isAnalyticsAllowed = !isAnalytics || (typeof window.LumenModes?.isAnalyticsAllowed !== 'function' || window.LumenModes.isAnalyticsAllowed(wId));
            if (isDashboardEditMode && (isAnalytics ? isAnalyticsAllowed : isDashboardWidgetEnabled(wId))) {
                el.classList.add('edit-mode');
                const bar = document.createElement('div');
                bar.className = 'widget-edit-controls';
                const catalogTitle = DASHBOARD_WIDGET_CATALOG.find(x => x.id === wId)?.title;
                const safeTitle = esc(LUMEN_WIDGET_NAMES[wId] || catalogTitle || 'Bloque');

                if (isAnalytics) {
                    bar.innerHTML = `
                        <span class="widget-edit-label">
                            <span class="lw-drag-handle" title="Arrastra para reordenar" aria-label="Arrastrar ${safeTitle}">⠿</span>
                            <span>${safeTitle}</span>
                        </span>
                        <div class="widget-edit-btns">
                            <button type="button" class="widget-move-btn" data-dir="-1" aria-label="Subir">▲</button>
                            <button type="button" class="widget-move-btn" data-dir="1" aria-label="Bajar">▼</button>
                        </div>
                    `;
                } else {
                    const isCore = LOCKED_CORE_WIDGETS.has(wId);
                    const visibilityControlHtml = isCore
                        ? `<span class="widget-core-pill">Principal</span>`
                        : `<button type="button" class="widget-hide-btn" data-hide-widget="1">Ocultar</button>`;
                    bar.innerHTML = `
                        <span class="widget-edit-label" title="${safeTitle}">
                            <span class="lw-drag-handle" title="Arrastra para reordenar" aria-label="Arrastrar ${safeTitle}">⠿</span>
                            <span>${safeTitle}</span>
                        </span>
                        <div class="widget-edit-btns">
                            ${visibilityControlHtml}
                            <button type="button" class="widget-move-btn" data-dir="-1" aria-label="Subir bloque">▲</button>
                            <button type="button" class="widget-move-btn" data-dir="1" aria-label="Bajar bloque">▼</button>
                        </div>
                    `;
                }

                bar.querySelectorAll('.widget-move-btn').forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        moveWidgetByOffset(wId, parseInt(btn.getAttribute('data-dir'), 10), isAnalytics);
                    });
                });

                bar.querySelector('[data-hide-widget]')?.addEventListener('click', (e) => {
                    e.stopPropagation();
                    setDashboardWidgetEnabled(wId, false);
                });

                el.prepend(bar);
            } else {
                el.classList.remove('edit-mode');
            }
        });
    };

    attachControls(dashContainer, false);
    attachControls(analyticsContainer, true);
    renderDashboardWidgetsPickerPanel(dashContainer);

    if (isDashboardEditMode) {
        bindPointerWidgetDrag(dashContainer, {
            itemSelector: ':scope > [data-widget-id]',
            idAttr: 'data-widget-id',
            isAnalytics: false,
            canDrag: () => isDashboardEditMode
        });
        bindPointerWidgetDrag(analyticsContainer, {
            itemSelector: ':scope > [data-analytics-id]',
            idAttr: 'data-analytics-id',
            isAnalytics: true,
            canDrag: () => isDashboardEditMode
        });
        refreshEditControlsLimits('dashboard-widgets-container', 'data-widget-id');
        refreshEditControlsLimits('analytics-widgets-container', 'data-analytics-id');
    }
};

const initDashboardDragAndControls = () => {
    document.getElementById('toggle-edit-widgets-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDashboardEditMode();
    });
    document.getElementById('toggle-edit-analytics-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleDashboardEditMode();
    });

    const savingsWidget = document.getElementById('widget-savings-goals');
    if (savingsWidget && !savingsWidget.dataset.bound) {
        savingsWidget.dataset.bound = '1';
        savingsWidget.addEventListener('click', () => {
            if (isDashboardEditMode) return;
            if (attemptCloseModals()) {
                if (typeof openSavingsSection === 'function') {
                    openSavingsSection('pockets');
                } else {
                    document.getElementById('pockets-modal')?.classList.remove('hidden');
                    renderPocketsView();
                }
            }
        });
    }
};



globalThis.LumenAppDashboard = Object.freeze({
    applyWidgetOrder,
    persistEnabledDashboardWidgets,
    setDashboardWidgetEnabled,
    resetDashboardWidgetsToDefault,
    toggleDashboardEditMode,
    initDashboardDragAndControls,
    openWidgetPreviewModal: window.openWidgetPreviewModal,
    syncProfileWidgetsEntryAndView: window.syncProfileWidgetsEntryAndView,
    reconcileSplitRecurringPayments: window.reconcileSplitRecurringPayments,
    safeRenderWidget,
    updateDashboard: window.updateDashboard,
    renderAllAnalyticsCharts: (...args) => window.renderAllAnalyticsCharts?.(...args),
    renderCalendar,
    goToday,
    toCycleViewDate,
    renderFullCalendarModal: window.renderFullCalendarModal,
    openFullCalendarModal: window.openFullCalendarModal,
    renderBalanceSheet,
    renderDashboardCardsSummary,
    renderDashboardDebtsSummary,
    renderExpandedAndExtraWidgets
});
/* === BLOQUE 1C: DESCUBRIMIENTO PATRIMONIAL EN HOJA DE BALANCE === */
(() => {
    'use strict';

    const evaluateBalanceDiscoveryItems = (dataObj = null, mode = 'essential', cdtCount = 0) => {
        if (!dataObj) return [];
        const items = [];
        const pockets = Array.isArray(dataObj.pockets) ? dataObj.pockets : [];
        const fixedAssets = Array.isArray(dataObj.fixedAssets)
            ? dataObj.fixedAssets.filter((fa) => fa && fa.status !== 'sold' && fa.status !== 'inactive')
            : [];
        const liabs = (Array.isArray(dataObj.customAccounts) ? dataObj.customAccounts : [])
            .filter((a) => a && !a.isArchived && (a.category === 'credit_card' || a.category === 'debt'));

        if (pockets.length === 0) {
            items.push({ id: 'pockets', label: '+ Bolsillo de ahorro', icon: 'piggy', targetId: 'drawer-pockets' });
        }
        if (liabs.length === 0) {
            items.push({ id: 'cards', label: '+ Tarjeta o crédito', icon: 'credit-card', targetId: 'drawer-cards' });
        }
        if (mode === 'expert') {
            if (fixedAssets.length === 0) {
                items.push({ id: 'assets', label: '+ Activo fijo (Casa / Vehículo)', icon: 'diamond', targetId: 'drawer-assets' });
            }
            if (Number(cdtCount || 0) === 0) {
                items.push({ id: 'cdt', label: '+ CDT / CDAT', icon: 'trending-up', targetId: 'drawer-cdt' });
            }
        }
        return items;
    };

    const renderBalanceDiscoveryStrip = () => {
        const listEl = document.getElementById('balance-sheet-list');
        if (!listEl || !listEl.parentElement) return;
        let box = document.getElementById('bs-wealth-discovery-strip');

        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked') || !financeData || financeData.isDemoMode) {
            box?.remove();
            return;
        }

        const mode = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'essential';
        let cdtCount = 0;
        if (mode === 'expert' && typeof getCDTPortfolioInsights === 'function') {
            try { cdtCount = Number(getCDTPortfolioInsights()?.cantidadActivos || 0); } catch {}
        }

        const items = evaluateBalanceDiscoveryItems(financeData, mode, cdtCount);
        if (items.length === 0) {
            box?.remove();
            return;
        }

        if (!box) {
            box = document.createElement('div');
            box.id = 'bs-wealth-discovery-strip';
            box.className = 'bs-discovery-strip';
            listEl.insertAdjacentElement('afterend', box);
        }

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const iconFn = (k) => (typeof window.renderIcon === 'function' ? window.renderIcon(k, 12) : '');

        box.innerHTML = `
            <span class="bs-discovery-label">Completa tu mapa patrimonial</span>
            <div class="bs-discovery-chips">
                ${items.map((it) => `
                    <button type="button" class="bs-discovery-chip" data-bs-disc-target="${escA(it.targetId)}">
                        <span aria-hidden="true">${iconFn(it.icon)}</span>
                        <span>${esc(it.label)}</span>
                    </button>
                `).join('')}
            </div>
        `;

        if (box.dataset.discBound !== '1') {
            box.dataset.discBound = '1';
            box.addEventListener('click', (ev) => {
                const btn = ev.target.closest('.bs-discovery-chip[data-bs-disc-target]');
                if (!btn) return;
                ev.stopPropagation();
                const targetId = btn.getAttribute('data-bs-disc-target');
                if (targetId) document.getElementById(targetId)?.click();
            });
        }
    };

    const bootBalanceDiscovery = () => {
        const origDash = window.updateDashboard;
        if (typeof origDash === 'function' && !origDash._b1cDiscWrapped) {
            const wrapped = function (...args) {
                const res = origDash.apply(this, args);
                renderBalanceDiscoveryStrip();
                return res;
            };
            wrapped._b1cDiscWrapped = true;
            window.updateDashboard = wrapped;
        }
        window.addEventListener('lumen:vault-locked', () => {
            document.getElementById('bs-wealth-discovery-strip')?.remove();
        });
        window.addEventListener('lumen:mode-changed', () => {
            renderBalanceDiscoveryStrip();
        });
    };

    globalThis.LumenBalanceDiscoveryHelper = Object.freeze({ evaluateBalanceDiscoveryItems });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootBalanceDiscovery, { once: true });
        else bootBalanceDiscovery();
    }
})();