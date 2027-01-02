// ============================================================
// JS/PROYECCIONES.JS — MOTOR DE PROYECCIONES, FLUJO DIARIO Y CALENDARIO
// Propósito único: Libre Seguro Hoy, margen diario hasta nómina,
// liquidez futura, flujo día a día, Super-Calendario, escalera de
// emergencia, interés compuesto y simulador de compra inteligente.
// ============================================================
(() => {
    'use strict';

// L. Simulador de Compra Inteligente (Horas de vida + Impacto en caja)
const simulateSmartPurchase = ({ amount = 0, installments = 1, paymentMethod = 'cash', cardId = '' }) => {
    const amt = Math.max(0, round2(amount));
    const inst = Math.max(1, parseInt(installments, 10) || 1);

    // 1. Equivalencia en horas de trabajo neto
    const salStr = localStorage.getItem('myFinancesSalary');
    let salCfg = null;
    if (salStr) {
        try { salCfg = JSON.parse(salStr); } catch { salCfg = null; }
    }
    let hasSalary = false;
    let hourlyNetRate = 0;
    let workHoursCost = 0;
    let workDaysCost = 0;

    if (salCfg && salCfg.basicSalary > 0) {
        const labor = calculateLaborMetrics(salCfg, currentDate);
        const weeklyHours = parseFloat(salCfg.weeklyHours) || 42;
        const dailyHours = weeklyHours / 6;
        const monthlyHours = round2(dailyHours * 30);
        if (labor.net > 0 && monthlyHours > 0) {
            hasSalary = true;
            hourlyNetRate = round2(labor.net / monthlyHours);
            workHoursCost = round2(amt / hourlyNetRate);
            workDaysCost = dailyHours > 0 ? round2(workHoursCost / dailyHours) : 0;
        }
    }

    // 2. Costo financiero y cuota
    let totalCost = amt;
    let totalInterest = 0;
    let monthlyQuota = amt;
    let isZeroInterest = true;
    let methodLabel = 'Efectivo / Débito';

    if (paymentMethod === 'credit_card' && cardId) {
        const card = getAccountObj(cardId);
        methodLabel = stripLeadingEmoji(card.name || 'Tarjeta');
        const zeroIntMax = parseInt(card.zeroInterestMax, 10) || 0;
        const oneQuotaZero = window.LumenCalc?.isOneInstallmentZeroInterest
            ? window.LumenCalc.isOneInstallmentZeroInterest(card)
            : true;
        const amortMethod = window.LumenCalc?.resolveCardAmortMethod
            ? window.LumenCalc.resolveCardAmortMethod(card)
            : 'german';
        const effRate = ((inst === 1 && oneQuotaZero) || (zeroIntMax > 0 && inst <= zeroIntMax)) ? 0 : (card.rate || 0);
        const amort = calculateAmortization(amt, inst, effRate, card.rateType || 'monthly', amortMethod);
        totalCost = amort.totalWithInterest;
        totalInterest = amort.totalInterest;
        monthlyQuota = amort.payment;
        isZeroInterest = totalInterest <= 0;
    }

    // 3. Impacto real en liquidez y proyección a 30 días
    const currMonthId = getMonthId(currentDate);
    const currSnap = computeBalancesUpTo(currMonthId);
    const safeData = computeSafeToSpendToday(currMonthId, currSnap);
    const proj30 = computeCashProjectionData('30d');

    const immediateCashOut = paymentMethod === 'cash' ? amt : 0;
    const budgetImpactToday = paymentMethod === 'cash' ? amt : monthlyQuota;
    const safeAfter = round2(safeData.safeToSpend - budgetImpactToday);
    const lowestAfter = round2(proj30.lowestBalance - immediateCashOut);

    const causesDeficit = amt > 0 && lowestAfter < 0;
    const exceedsSafe = amt > 0 && safeAfter < 0;

    let verdict = 'good';
    let verdictTitle = 'Compra viable sin comprometer tu caja';
    if (amt <= 0) {
        verdict = 'neutral';
        verdictTitle = 'Ingresa el valor de la compra para evaluarla';
    } else if (causesDeficit) {
        verdict = 'danger';
        verdictTitle = 'Alerta: esta compra te deja en déficit de caja en los próximos 30 días';
    } else if (exceedsSafe) {
        verdict = 'warn';
        verdictTitle = 'Cuidado: supera tu Libre Seguro Hoy y apretará tu presupuesto';
    } else if (totalInterest > amt * 0.15) {
        verdict = 'warn';
        verdictTitle = 'Viable en caja, pero pagarás bastante en intereses';
    }

    return {
        amount: amt,
        installments: inst,
        paymentMethod,
        cardId,
        methodLabel,
        hasSalary,
        hourlyNetRate,
        workHoursCost,
        workDaysCost,
        totalCost,
        totalInterest,
        monthlyQuota,
        isZeroInterest,
        safeBefore: safeData.safeToSpend,
        safeAfter,
        lowestBefore: proj30.lowestBalance,
        lowestAfter,
        causesDeficit,
        exceedsSafe,
        verdict,
        verdictTitle
    };
};

// F. Calculadora de Ahorro e Interés Compuesto
const calculateCompoundSavingsProjection = ({ currentAge, targetAge, initial, periodsPerYear, contribution, annualRate, taxRate = 0 }) => {
    const startAge = parseInt(currentAge, 10);
    const endAge = parseInt(targetAge, 10);
    const years = endAge - startAge;
    if (!Number.isFinite(years) || years <= 0 || years > 70) {
        return { valid: false, years: Number.isFinite(years) ? years : 0 };
    }

    const safeInitial = Math.max(0, round2(initial || 0));
    const safeContrib = Math.max(0, round2(contribution || 0));
    const safePeriods = Math.max(1, Math.min(365, parseInt(periodsPerYear, 10) || 12));
    const safeRate = Math.max(0, Math.min(30, parseFloat(annualRate) || 0));
    const rawTax = parseFloat(taxRate) || 0;
    const safeTaxRate = rawTax > 1 ? Math.min(1, rawTax / 100) : Math.max(0, rawTax);
    const periodicRate = safeRate > 0 ? Math.pow(1 + safeRate / 100, 1 / safePeriods) - 1 : 0;

    let balance = safeInitial;
    let totalContributed = safeInitial;
    let totalTax = 0;
    const timeline = [{ year: 0, age: startAge, contributed: totalContributed, interest: 0, tax: 0, balance }];

    for (let y = 1; y <= years; y++) {
        let yearInterest = 0;
        let yearTax = 0;
        for (let p = 0; p < safePeriods; p++) {
            const grossInterest = balance * periodicRate;
            const taxWithheld = grossInterest * safeTaxRate;
            const netInterest = grossInterest - taxWithheld;

            yearInterest += netInterest;
            yearTax += taxWithheld;

            balance = balance + netInterest + safeContrib;
            totalContributed += safeContrib;
        }

        totalTax += yearTax;
        const cleanBal = round2(balance);
        const cleanContrib = round2(totalContributed);
        timeline.push({
            year: y,
            age: startAge + y,
            contributed: cleanContrib,
            interest: Math.max(0, round2(cleanBal - cleanContrib)),
            tax: round2(totalTax),
            balance: cleanBal
        });
    }

    const finalSnap = timeline[timeline.length - 1];
    const totalAdded = round2(finalSnap.contributed - safeInitial);
    const principalPct = finalSnap.balance > 0 ? Math.min(100, Math.round((finalSnap.contributed / finalSnap.balance) * 100)) : 100;
    const interestPct = Math.max(0, 100 - principalPct);

    return {
        valid: true,
        years,
        currentAge: startAge,
        targetAge: endAge,
        initial: safeInitial,
        totalAdded,
        totalTax: round2(totalTax),
        finalSnap,
        principalPct,
        interestPct,
        timeline
    };
};

// E. Proyección de Efectivo Día por Día
const computeCashProjectionData = (horizon = 'eom') => {
    const today = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
    const todayStr = today.toLocaleDateString('en-CA');
    let endDate;

    if (horizon === '15d') endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 15);
    else if (horizon === '30d') endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
    else if (horizon === '60d') endDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 60);
    else endDate = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    const currMonthId = getMonthId(today);
    const currSnap = computeBalancesUpTo(currMonthId);

    let startBalance = 0;
    financeData.customAccounts.forEach(a => {
        if (a.category === 'asset' && !a.id.startsWith('CxC_') && a.excludeFromLiquidity !== true) {
            startBalance = round2(startBalance + round2(currSnap.bals[a.id] || 0));
        }
    });

    const events = [];
    const pushEvent = (dateObj, type, amount, label) => {
        if (!amount || amount <= 0) return;
        const cleanDate = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
        if (cleanDate < today || cleanDate > endDate) return;
        events.push({
            dateStr: cleanDate.toLocaleDateString('en-CA'),
            dateObj: cleanDate,
            type,
            amount: round2(amount),
            label: stripLeadingEmoji(label)
        });
    };

    // 1. Movimientos pendientes programados
            financeData.transactions.forEach(t => {
                if (t.isDeleted || t.status !== 'pending') return;
                const txDate = typeof getTxEffectiveDateObj === 'function'
                    ? getTxEffectiveDateObj(t, today)
                    : new Date(Number(t.id) || Date.now());
                const basePendAmt = round2(t.budgetedAmount || t.amount);
                if (t.type === 'income') {
                    if ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_')) return;
                    pushEvent(txDate, 'income', basePendAmt, t.description || 'Ingreso pendiente');
                } else if (t.type === 'expense') {
                    const acc = getAccountObj(t.account);
                    const surPend = round2(t.surchargeAmount || 0);
                    const expGrossAmt = (surPend > 0 && round2(t.amount) > 0) ? round2(round2(t.amount) + surPend) : basePendAmt;
                    if (acc.category !== 'credit_card' && acc.category !== 'debt' && !acc.isVirtualPayroll && !String(t.account || '').startsWith('CxC_')) {
                        pushEvent(txDate, 'expense', expGrossAmt, t.description || 'Gasto pendiente');
                    }
                } else if (t.type === 'transfer') {
                    const fromAcc = getAccountObj(t.account);
                    const toAcc = getAccountObj(t.toAccount);
                    const fromLiquid = fromAcc.category === 'asset' && !fromAcc.isVirtualPayroll && !fromAcc.id.startsWith('CxC_') && fromAcc.excludeFromLiquidity !== true;
                    const toLiquid = toAcc.category === 'asset' && !toAcc.isVirtualPayroll && !toAcc.id.startsWith('CxC_') && toAcc.excludeFromLiquidity !== true;
                    const exPend = round2(t.extraCharges || 0);
                    const trGrossOut = (exPend > 0 && round2(t.amount) > 0) ? round2(round2(t.amount) + exPend) : basePendAmt;
                    if (fromLiquid && !toLiquid) pushEvent(txDate, 'expense', trGrossOut, t.description || 'Transferencia');
                    else if (fromLiquid && toLiquid && exPend > 0) pushEvent(txDate, 'expense', exPend, t.description || 'Cargos transferencia');
                    else if (!fromLiquid && toLiquid) pushEvent(txDate, 'income', basePendAmt, t.description || 'Ingreso por transferencia');
                }
            });

    // 2. Nómina, tarjetas y préstamos mes a mes (con saldo decreciente para evitar cobros duplicados a 30d/60d)
    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    const simCardDebt = {};
    const simLoanDebt = {};
    (financeData.customAccounts || []).forEach(a => {
        if (a.category === 'credit_card') simCardDebt[a.id] = Math.max(0, round2(currSnap.bals[a.id] || 0));
        else if (a.category === 'debt' && !a.payrollDeduction && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_')) simLoanDebt[a.id] = Math.max(0, round2(currSnap.bals[a.id] || 0));
    });

    let iter = new Date(today.getFullYear(), today.getMonth(), 1);
    const endMonthStart = new Date(endDate.getFullYear(), endDate.getMonth(), 1);
    let monthStep = 0;

    while (iter <= endMonthStart) {
        const y = iter.getFullYear();
        const m = iter.getMonth();
        const mId = getMonthId(iter);
        const daysInM = new Date(y, m + 1, 0).getDate();

        if (salCfg && salCfg.basicSalary > 0) {
            const calPayDays = typeof getResolvedSalaryPayDays === 'function'
                ? getResolvedSalaryPayDays(salCfg, y, m)
                : (salCfg.frequency === 'biweekly' ? [Math.min(15, daysInM), Math.min(30, daysInM)] : [Math.min(parseInt(salCfg.payDay, 10) || 30, daysInM)]);
            const isBi = salCfg.frequency === 'biweekly';
            const calMonthMetrics = calculateLaborMetrics(salCfg, new Date(y, m, 15));

            calPayDays.forEach((dayNum, slotIdx) => {
                const slotDate = new Date(y, m, Math.min(dayNum, daysInM), 12, 0, 0);
                const slotCycleId = getMonthId(slotDate);
                const pStatus = getPayrollMonthStatus(slotCycleId, salCfg, calMonthMetrics);
                const slotCode = isBi ? (slotIdx === 0 ? '1Q' : '2Q') : 'M';
                const slotAmount = isBi
                    ? (slotIdx === 0 ? pStatus.remNet1Q : pStatus.remNet2Q)
                    : pStatus.remNetMonthly;
                const slotLabel = isBi
                    ? (slotIdx === 0 ? 'Nómina (1Q)' : 'Nómina (2Q)')
                    : (pStatus.advancesTotal > 0 ? 'Pago Nómina (Restante)' : 'Pago Nómina');

                const hasPendingSameSlot = financeData.transactions.some(t => {
                    if (t.isDeleted || t.status !== 'pending' || t.type !== 'income') return false;
                    if (getTxMonthId(t) !== slotCycleId) return false;
                    if (!/salario|n[oó]mina|quincena/i.test(`${t.category || ''} ${t.description || ''}`)) return false;
                    if (isBi && (t.payrollPeriod === '1Q' || t.payrollPeriod === '2Q')) {
                        return t.payrollPeriod === slotCode;
                    }
                    const pDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, slotDate) : new Date(Number(t.id) || Date.now());
                    return Math.abs(pDt.getDate() - dayNum) <= 5;
                });
                if (!hasPendingSameSlot && slotAmount > 0) {
                    pushEvent(slotDate, 'income', slotAmount, slotLabel);
                }
            });
        }

        financeData.customAccounts.filter(a => a.category === 'credit_card').forEach(c => {
            const bal = round2(simCardDebt[c.id] || 0);
            if (bal <= 0 || !c.paymentDay) return;
            const dueDt = new Date(y, m, Math.min(c.paymentDay, daysInM), 12, 0, 0);
            let isPaid = false;
            let netOut = 0;
            if (monthStep === 0) {
                const st = getLiabilityDueCycleState(c, bal, dueDt, today);
                const bridgeRelief = mId === currMonthId ? getDirectBridgeReliefForLiability(c.id, currSnap, today, { enforceSafeWindow: true }) : 0;
                isPaid = st.isPaid;
                netOut = Math.max(0, round2(st.remainingQuota - bridgeRelief));
            } else {
                const est = calculateCardMinPaymentEstimate(c, bal, dueDt);
                netOut = Math.min(bal, round2(est.totalMinPayment || bal));
            }
            if (!isPaid && netOut > 0) {
                const cleanName = stripLeadingEmoji(c.name);
                pushEvent(dueDt, 'expense', netOut, /^(tc\b|tarjeta\b)/i.test(cleanName) ? cleanName : `TC ${cleanName}`);
                if (dueDt >= today) {
                    simCardDebt[c.id] = Math.max(0, round2(bal - netOut));
                }
            }
        });

        /* === AUDIT R90: INFORMAL DUE PROJECTION === */
        financeData.customAccounts.filter(a => a.category === 'debt' && !a.payrollDeduction && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_')).forEach(d => {
            const bal = round2(simLoanDebt[d.id] || 0);
            if (bal <= 0.01) return;
            const dueDt = new Date(y, m, Math.min(d.paymentDay || 30, daysInM), 12, 0, 0);
            const qBreak = getDebtMonthlyQuotaBreakdown(d, bal);
            let isPaid = false;
            let netOut = 0;
            if (monthStep === 0) {
                const st = d.paymentDay
                    ? getLiabilityDueCycleState(d, bal, dueDt, today)
                    : {
                        isPaid: financeData.transactions.some(t => !t.isDeleted && isTxClosed(t) && t.paymentMode !== 'extraordinary' && getTxMonthId(t) === mId && t.toAccount === d.id && t.type === 'transfer'),
                        remainingQuota: qBreak.totalQuota
                    };
                const bridgeRelief = mId === currMonthId ? getDirectBridgeReliefForLiability(d.id, currSnap, today, { enforceSafeWindow: true }) : 0;
                isPaid = st.isPaid;
                netOut = Math.max(0, round2(st.remainingQuota - bridgeRelief));
            } else {
                netOut = Math.max(0, round2(Math.min(bal + round2(qBreak.totalInterest || 0) + round2(qBreak.totalFixedFees || 0), qBreak.totalQuota || 0)));
            }
            if (!isPaid && netOut > 0) {
                pushEvent(dueDt, 'expense', netOut, `Cuota ${stripLeadingEmoji(d.name)}`);
                if (dueDt >= today) {
                    const principalStep = round2(qBreak.totalPrincipal > 0 ? qBreak.totalPrincipal : netOut);
                    simLoanDebt[d.id] = Math.max(0, round2(bal - principalStep));
                }
            }
        });

        if (typeof evaluateAccountMgmtFeeCycle === 'function') {
            financeData.customAccounts.filter(a => isAccountMgmtFeeEligible(a) && a.hasMgmtFee && a.excludeFromLiquidity !== true).forEach(acc => {
                const st = evaluateAccountMgmtFeeCycle(acc, mId, currSnap, today);
                if (st.enabled && st.status === 'pending' && st.dueDate && st.amount > 0) {
                    pushEvent(st.dueDate, 'expense', st.amount, `Cuota manejo ${stripLeadingEmoji(acc.name)}`);
                }
            });
        }

        iter.setMonth(iter.getMonth() + 1);
        monthStep++;
    }

    // 3. Pagos e ingresos recurrentes activos con impacto en liquidez (sin duplicar nómina ni sumar cesantías en fondo)
    (financeData.subscriptions || []).filter(s => s.status === 'active' && !s.isPatrimonialOnly && s.nextBillingDate).forEach(sub => {
        if (sub.isPayrollAuto && /^salary_/.test(String(sub.payrollKind || '')) && salCfg && Number(salCfg.basicSalary) > 0) return;
        const acc = getAccountObj(sub.accountId);
        if (acc.category === 'credit_card') return;
        const isSubInc = sub.type === 'income';
        const amtCop = getRecurringAmountInCOP(sub);
        const [sy, sm, sd] = sub.nextBillingDate.split('-').map(Number);
        if (!sy || !sm || !sd) return;
        let nextD = new Date(sy, sm - 1, sd);
        let monthJumpCount = 0;
        const stepClampedMonths = (deltaM) => {
            monthJumpCount += deltaM;
            const probe = new Date(sy, (sm - 1) + monthJumpCount, 1);
            const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
            return new Date(probe.getFullYear(), probe.getMonth(), Math.min(sd, maxD));
        };
        let guard = 0;
        while (nextD <= endDate && guard < 24) {
            guard++;
            const nextIso = nextD.toLocaleDateString('en-CA');
            if (isRecurringExpiredAtDate(sub, nextIso)) break;
            const nextPeriodId = getMonthId(nextD);
            const alreadyDoneCurr = sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && (
                isRecurringPaidInMonth(sub, nextPeriodId) ||
                (nextIso.startsWith(currMonthId) && isRecurringPaidInMonth(sub, currMonthId))
            );
            if (nextD >= today && !alreadyDoneCurr) {
                pushEvent(nextD, isSubInc ? 'income' : 'expense', amtCop, `${isSubInc ? 'Ingreso rec.' : 'Recurrente'}: ${sub.name}`);
            }
            if (sub.cycle === 'monthly') nextD = stepClampedMonths(1);
            else if (sub.cycle === 'bimonthly') nextD = stepClampedMonths(2);
            else if (sub.cycle === 'quarterly') nextD = stepClampedMonths(3);
            else if (sub.cycle === 'semiannual') nextD = stepClampedMonths(6);
            else if (sub.cycle === 'annual') nextD = stepClampedMonths(12);
            else if (sub.cycle === 'weekly') nextD.setDate(nextD.getDate() + 7);
            else break;
        }
    });

    // 4. Cobros estimados de Cuentas por Cobrar (CxC_) dentro del horizonte proyectado (excluye los que pagan directo a la entidad)
    if (typeof getAllActiveReceivablesSummary === 'function') {
        const recvSummary = getAllActiveReceivablesSummary(currSnap, today);
        recvSummary.items.forEach(item => {
            if (item.bridgeInfo?.hasActiveBridge && item.bridgeInfo.defaultRepaymentMode === 'direct_to_lender' && round2(item.pendingSaleAmt || 0) <= 0.01) {
                return;
            }
            const scheduledPending = (financeData.transactions || [])
                .filter(t => !t.isDeleted && t.status === 'pending' && t.type === 'transfer' && String(t.account) === String(item.id) && isCxcLiquidDestination(t.toAccount))
                .reduce((s, t) => round2(s + round2(t.budgetedAmount || t.amount || 0)), 0);
            let remUnscheduled = Math.max(0, round2(item.balance - scheduledPending));
            if (remUnscheduled <= 0) return;

            const accObj = getAccountObj(item.id);
            const explicitAccDue = String(accObj?.cxcDueDate || accObj?.dueDate || '').trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(explicitAccDue) && item.dueInfo.dueDateObj) {
                pushEvent(item.dueInfo.dueDateObj, 'income', remUnscheduled, `Cobro est.: ${item.name}`);
                return;
            }

            (item.openTranches || []).forEach(tr => {
                if (remUnscheduled <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(tr.dueDate || ''))) return;
                const chunk = round2(Math.min(remUnscheduled, tr.rem));
                if (chunk > 0) {
                    const [dy, dm, dd] = String(tr.dueDate).split('-').map(Number);
                    pushEvent(new Date(dy, dm - 1, dd, 12, 0, 0), 'income', chunk, `Cobro est.: ${item.name}`);
                    remUnscheduled = round2(remUnscheduled - chunk);
                }
            });
        });
    }

    (financeData.customAccounts || []).forEach(d => {
        if (!d || d.isArchived || d.category !== 'debt' || (!d.isInformalLoan && !String(d.id || '').startsWith('InformalDebt_'))) return;
        const bal = Math.max(0, round2(currSnap.bals[d.id] || 0));
        const dueIso = String(d.informalDueDate || '').trim();
        if (bal <= 0.01 || !/^\d{4}-\d{2}-\d{2}$/.test(dueIso)) return;
        const [dy, dm, dd] = dueIso.split('-').map(Number);
        if (dy && dm && dd) pushEvent(new Date(dy, dm - 1, dd, 12, 0, 0), 'expense', bal, stripLeadingEmoji(d.name));
    });

    const grouped = {};
    events.forEach(ev => {
        if (!grouped[ev.dateStr]) grouped[ev.dateStr] = { dateStr: ev.dateStr, dateObj: ev.dateObj, items: [] };
        grouped[ev.dateStr].items.push(ev);
    });

    const sortedDays = Object.values(grouped).sort((a, b) => a.dateObj - b.dateObj);
    let running = startBalance;
    let lowestBalance = startBalance;
    let lowestDateStr = todayStr;
    let totalIn = 0;
    let totalOut = 0;

    sortedDays.forEach(dayGroup => {
        let dayIn = 0, dayOut = 0;
        dayGroup.items.forEach(it => {
            if (it.type === 'income') dayIn = round2(dayIn + it.amount);
            else dayOut = round2(dayOut + it.amount);
        });
        totalIn = round2(totalIn + dayIn);
        totalOut = round2(totalOut + dayOut);
        running = round2(running + dayIn - dayOut);
        dayGroup.endBalance = running;

        if (running < lowestBalance) {
            lowestBalance = running;
            lowestDateStr = dayGroup.dateStr;
        }
    });

    return { today, todayStr, endDate, startBalance, endBalance: running, totalIn, totalOut, lowestBalance, lowestDateStr, sortedDays };
};

// C2. Escalera de Fondo de Emergencia (1m / 3m / 6m) + 3 Ritmos ligado a Margen Diario Real
const computeSavingsLadderAndPaces = (options = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return { status: 'locked' };
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refRaw = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime())) ? opts.refDate : currentDate;
    const today = new Date(refRaw.getFullYear(), refRaw.getMonth(), refRaw.getDate());
    const monthId = opts.monthId ? String(opts.monthId) : getMonthId(today);
    const snap = computeBalancesUpTo(monthId);

    const cap = computeDetailedBorrowingCapacity(monthId);
    const health = calculateFinancialHealth(monthId, snap);
    const marginInfo = computeDailyMarginUntilNextPayday(monthId, snap, today);

    // 1. Base mensual esencial real (prioriza fijos + cuotas de deudas; si no hay fijos marcados usa base de Salud Financiera)
    let essentialMonthly = 0;
    let essentialSourceLabel = '';
    if (cap.totalFixedExpenses > 0) {
        essentialMonthly = round2(cap.totalFixedExpenses + cap.committedMonthly);
        essentialSourceLabel = cap.committedMonthly > 0
            ? 'Gastos fijos + cuotas de deudas'
            : 'Tus gastos fijos del mes';
    } else if (health && !health.isNeutral && (health.metrics?.effectiveExp || 0) > 0) {
        essentialMonthly = round2(health.metrics.effectiveExp);
        essentialSourceLabel = 'Gasto mensual base + deudas';
    }

    if (essentialMonthly <= 0) {
        return {
            status: 'needs_data',
            essentialMonthly: 0,
            essentialSourceLabel: ''
        };
    }

    // 2. Respaldo actual: si existe bolsillo de emergencia dedicado mide ese bolsillo; si no, usa el total en bolsillos
    const emergencyRegex = /emergencia|colch[oó]n|imprevisto|respaldo|escudo/i;
    const dedicatedPocket = (financeData.pockets || []).find(p => emergencyRegex.test(stripLeadingEmoji(p.name || '')));
    const currentSaved = dedicatedPocket
        ? computePocketMetrics(dedicatedPocket).balance
        : getPocketsTotalSaved();
    const savedSourceLabel = dedicatedPocket
        ? stripLeadingEmoji(dedicatedPocket.name)
        : 'Total en bolsillos';
    const monthsCovered = round2(currentSaved / essentialMonthly);

    // 3. Tres escalones (1 mes, 3 meses, 6 meses)
    const steps = [
        { months: 1, label: '1 mes', title: 'Primer respiro' },
        { months: 3, label: '3 meses', title: 'Base segura' },
        { months: 6, label: '6 meses', title: 'Escudo total' }
    ].map(st => {
        const targetAmount = round2(essentialMonthly * st.months);
        const remaining = Math.max(0, round2(targetAmount - currentSaved));
        const pct = targetAmount > 0 ? Math.min(100, Math.round((currentSaved / targetAmount) * 100)) : 0;
        return {
            ...st,
            targetAmount,
            remaining,
            pct,
            reached: remaining <= 1
        };
    });

    const firstUnreached = steps.find(s => !s.reached);
    const defaultStepMonths = firstUnreached ? firstUnreached.months : 6;
    const requestedStep = parseInt(opts.targetMonths, 10);
    const activeStep = steps.find(s => s.months === requestedStep) || steps.find(s => s.months === defaultStepMonths) || steps[0];

    // 4. Tres ritmos aterrizados a tu flujo libre mensual real
    const baseIncome = round2(cap.baseIncome || 0);
    const freeCashFlow = round2(cap.freeCashFlow || 0);
    const hasIncomeData = baseIncome > 0;
    const hasCapacity = !hasIncomeData || freeCashFlow >= 30000;

    let softAmt = 0, balAmt = 0, aggAmt = 0;
    if (hasIncomeData && freeCashFlow >= 30000) {
        const safeStep = (v) => Math.max(10000, roundCopStep(v));
        const maxCap = round2(Math.min(freeCashFlow * 0.65, baseIncome * 0.30));
        softAmt = safeStep(Math.min(freeCashFlow * 0.15, baseIncome * 0.07, maxCap * 0.45));
        balAmt = safeStep(Math.min(freeCashFlow * 0.28, baseIncome * 0.14, maxCap * 0.72));
        aggAmt = safeStep(Math.min(freeCashFlow * 0.45, baseIncome * 0.22, maxCap));

        if (balAmt <= softAmt) balAmt = round2(softAmt + Math.max(10000, roundCopStep(freeCashFlow * 0.08)));
        if (aggAmt <= balAmt) aggAmt = round2(balAmt + Math.max(10000, roundCopStep(freeCashFlow * 0.10)));
        if (aggAmt > freeCashFlow) aggAmt = Math.max(balAmt, roundCopStep(freeCashFlow * 0.85));
    } else if (!hasIncomeData) {
        softAmt = Math.max(20000, roundCopStep(essentialMonthly * 0.05));
        balAmt = Math.max(softAmt + 20000, roundCopStep(essentialMonthly * 0.10));
        aggAmt = Math.max(balAmt + 20000, roundCopStep(essentialMonthly * 0.18));
    }

    const buildPace = (key, label, monthlyAmount) => {
        const cleanMonthly = Math.max(0, round2(monthlyAmount));
        const dailyCost = round2(cleanMonthly / 30);
        const dailyMarginAfter = marginInfo.dailyAllowance > 0
            ? Math.max(0, round2(marginInfo.dailyAllowance - dailyCost))
            : null;
        const exceedsDailyMargin = marginInfo.dailyAllowance > 0 && dailyCost > marginInfo.dailyAllowance;
        const monthsToGoal = (!activeStep.reached && cleanMonthly > 0)
            ? Math.max(1, Math.ceil(activeStep.remaining / cleanMonthly))
            : 0;
        const goalDateObj = new Date(today.getFullYear(), today.getMonth() + Math.max(1, monthsToGoal), today.getDate());
        const targetDateIso = toLocalIsoDateStr(goalDateObj);
        const targetDateLabel = monthsToGoal > 0
            ? `${getShortMonthLabel(goalDateObj)} ${goalDateObj.getFullYear()}`
            : 'Completado';

        return {
            key,
            label,
            monthlyAmount: cleanMonthly,
            dailyCost,
            dailyMarginAfter,
            exceedsDailyMargin,
            monthsToGoal,
            targetDateIso,
            targetDateLabel
        };
    };

    const paces = hasCapacity
        ? [
            buildPace('soft', 'Suave', softAmt),
            buildPace('balanced', 'Equilibrado', balAmt),
            buildPace('aggressive', 'Exigente', aggAmt)
        ]
        : [];

    return {
        status: 'ready',
        essentialMonthly,
        essentialSourceLabel,
        currentSaved,
        savedSourceLabel,
        hasDedicatedPocket: !!dedicatedPocket,
        dedicatedPocketId: dedicatedPocket ? String(dedicatedPocket.id) : null,
        dedicatedPocketName: dedicatedPocket ? stripLeadingEmoji(dedicatedPocket.name) : '',
        monthsCovered,
        steps,
        defaultStepMonths,
        activeStep,
        hasIncomeData,
        hasCapacity,
        baseIncome,
        freeCashFlow,
        committedDebtMonthly: round2(cap.committedMonthly || 0),
        currentDailyMargin: marginInfo.dailyAllowance,
        currentSafeToSpend: marginInfo.safeToSpend,
        daysUntilPayday: marginInfo.daysUntil,
        paydayTargetLabel: marginInfo.targetLabel,
        todayIso: toLocalIsoDateStr(today),
        paces
    };
};
globalThis.computeSavingsLadderAndPaces = computeSavingsLadderAndPaces;

// B. Mapa de Calor del Calendario
const isTxFixedExpense = (t) => {
    const expCats = financeData.categories?.expense || [];
    const catObj = expCats.find(c => c.name === t.category);
    if (catObj?.isFixed) return true;
    if (catObj && t.subcategory && Array.isArray(catObj.subcategories)) {
        const subObj = catObj.subcategories.find(s => s.name === t.subcategory);
        if (subObj?.isFixed) return true;
    }
    return false;
};

const computeCalendarHeatmapData = (baseDate, mode = 'variable') => {
    const year = baseDate.getFullYear();
    const month = baseDate.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const offset = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const todayStr = currentDate.toLocaleDateString('en-CA');
    const viewMonthId = `${year}-${String(month + 1).padStart(2, '0')}`;
    const currMonthId = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
    const monthPrefix = `${viewMonthId}-`;

    const monthStartMs = new Date(year, month, 1, 0, 0, 0, 0).getTime();
    const monthEndMs = new Date(year, month + 1, 0, 23, 59, 59, 999).getTime();
    const dayActivity = {};
    financeData.transactions.forEach(t => {
        if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion')) return;
        const txMs = Number(t.id);
        if (!Number.isFinite(txMs) || txMs < monthStartMs || txMs > monthEndMs) return;
        const dt = new Date(txMs);
        const dStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
        if (!dStr.startsWith(monthPrefix)) return;

        if (!dayActivity[dStr]) {
            dayActivity[dStr] = { inc: false, exp: false, trf: false, pend: false, heatSpend: 0 };
        }
        if (t.status === 'pending') {
            dayActivity[dStr].pend = true;
        } else if (t.type === 'income') {
            dayActivity[dStr].inc = true;
        } else if (t.type === 'expense') {
            dayActivity[dStr].exp = true;
            if (!t.isAdjustment) {
                const excludeFixed = mode === 'variable' && (isTxFixedExpense(t) || t.isTripIsolated);
                if (!excludeFixed) {
                    dayActivity[dStr].heatSpend = round2(dayActivity[dStr].heatSpend + round2(t.amount));
                }
            }
        } else if (t.type === 'transfer') {
            dayActivity[dStr].trf = true;
        }
    });

    const spendValues = Object.values(dayActivity).map(a => a.heatSpend).filter(v => v > 0);
    const avgDailySpend = spendValues.length > 0
        ? round2(spendValues.reduce((s, v) => s + v, 0) / spendValues.length)
        : 0;

    const maxElapsedDay = viewMonthId < currMonthId
        ? daysInMonth
        : (viewMonthId === currMonthId ? currentDate.getDate() : 0);

    let zeroSpendDays = 0;
    const days = [];

    for (let day = 1; day <= daysInMonth; day++) {
        const dStr = new Date(year, month, day).toLocaleDateString('en-CA');
        const act = dayActivity[dStr] || null;
        const daySpend = act ? act.heatSpend : 0;

        let heatClass = '';
        if (daySpend > 0 && avgDailySpend > 0) {
            const ratio = daySpend / avgDailySpend;
            if (ratio > 1.4) heatClass = 'heat-high';
            else if (ratio >= 0.75) heatClass = 'heat-med';
            else heatClass = 'heat-low';
        } else if (day <= maxElapsedDay && daySpend === 0) {
            zeroSpendDays++;
            heatClass = 'heat-zero';
        }

        days.push({
            day,
            dStr,
            act,
            daySpend,
            heatClass,
            isToday: dStr === todayStr
        });
    }

    const effectiveOffset = getCalendarColumnOffset(firstDayOfWeek);
    return {
        offset: effectiveOffset,
        weekdayLabels: getWeekdayShortLabels(),
        days,
        avgDailySpend,
        zeroSpendDays,
        maxElapsedDay
    };
};

// B.2. Preferencia de Inicio de Semana y Matriz del Super-Calendario (Calor · Flujo · Saldo)
const getWeekStartDay = () => {
    const raw = String(financeData?.preferences?.weekStartDay || 'monday').toLowerCase();
    return raw === 'sunday' ? 'sunday' : 'monday';
};

const getCalendarColumnOffset = (jsDayOfWeek) => {
    const d = ((Number(jsDayOfWeek) || 0) % 7 + 7) % 7;
    return getWeekStartDay() === 'sunday' ? d : (d === 0 ? 6 : d - 1);
};

const getWeekdayShortLabels = () => (
    getWeekStartDay() === 'sunday'
        ? ['D', 'L', 'M', 'X', 'J', 'V', 'S']
        : ['L', 'M', 'X', 'J', 'V', 'S', 'D']
);

const computeCalendarMonthMatrix = (baseDate, options = {}) => {
    const safeBase = (baseDate instanceof Date && !Number.isNaN(baseDate.getTime())) ? baseDate : currentDate;
    const year = safeBase.getFullYear();
    const month = safeBase.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstDayJs = new Date(year, month, 1).getDay();
    const offset = getCalendarColumnOffset(firstDayJs);
    const weekdayLabels = getWeekdayShortLabels();
    const viewMonthKey = `${year}-${String(month + 1).padStart(2, '0')}`;

    const opts = (options && typeof options === 'object') ? options : {};
    const scope = opts.scope === 'cards' ? 'cards' : 'liquidity';
    const heatSubMode = opts.heatSubMode === 'total' ? 'total' : 'variable';

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return {
            status: 'locked',
            year,
            month,
            daysInMonth,
            offset,
            weekdayLabels,
            scope,
            days: [],
            endOfMonthLiquid: 0,
            endOfMonthCards: 0,
            monthFlowIn: 0,
            monthFlowOut: 0,
            monthFlowNet: 0,
            lowestBalance: 0,
            lowestDateStr: '',
            hasProjectionDrivers: false
        };
    }

    const fmtIso = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const today = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
    const todayStr = fmtIso(today);
    const monthStartDate = new Date(year, month, 1);
    const monthEndDate = new Date(year, month, daysInMonth);
    const monthStartStr = fmtIso(monthStartDate);
    const monthEndStr = fmtIso(monthEndDate);

    const heatData = computeCalendarHeatmapData(safeBase, heatSubMode);
    const heatByDate = {};
    (heatData.days || []).forEach(hd => { heatByDate[hd.dStr] = hd; });

    const isLiquidAcc = (accId) => {
        const a = getAccountObj(accId);
        return Boolean(a && a.category === 'asset' && !String(a.id).startsWith('CxC_') && a.excludeFromLiquidity !== true);
    };
    const isCardAcc = (accId) => {
        const a = getAccountObj(accId);
        return Boolean(a && a.category === 'credit_card');
    };

    // 1. Ancla real a hoy desde Hoja de Balance
    const currMonthId = getMonthId(today);
    const currSnap = computeBalancesUpTo(currMonthId);
    let anchorLiquidToday = 0;
    let anchorCardsToday = 0;
    (financeData.customAccounts || []).forEach(a => {
        const bal = round2(currSnap.bals?.[a.id] || 0);
        if (a.category === 'asset' && !String(a.id).startsWith('CxC_') && a.excludeFromLiquidity !== true) {
            anchorLiquidToday = round2(anchorLiquidToday + bal);
        } else if (a.category === 'credit_card') {
            anchorCardsToday = round2(anchorCardsToday + Math.max(0, bal));
        }
    });

    // 2. Deltas diarios cerrados (para reconstruir días pasados exactos al centavo y flujo real)
    const closedLiqDelta = {};
    const closedCardDelta = {};
    const dayFlowLiq = {};
    const dayFlowCard = {};
    const dayAgendaMap = {};

    const addNum = (obj, k, v) => { obj[k] = round2((obj[k] || 0) + v); };
    const ensureFlowBucket = (map, k) => {
        if (!map[k]) map[k] = { inc: 0, exp: 0 };
        return map[k];
    };
    const pushAgendaItem = (dStr, item) => {
        if (dStr < monthStartStr || dStr > monthEndStr) return;
        if (!dayAgendaMap[dStr]) dayAgendaMap[dStr] = [];
        dayAgendaMap[dStr].push(item);
    };

    let futureClosedLiqInSnap = 0;
    let futureClosedCardInSnap = 0;

    (financeData.transactions || []).forEach(t => {
        if (!t || t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion')) return;
        const rawMs = Number(t.id);
        const txDt = (Number.isFinite(rawMs) && rawMs > 0)
            ? new Date(rawMs)
            : (typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, today) : today);
        const cleanDt = new Date(txDt.getFullYear(), txDt.getMonth(), txDt.getDate());
        const dStr = fmtIso(cleanDt);
        const closed = isTxClosed(t);
        if (!closed) return;

        const amt = round2(t.amount || 0);
        if (amt <= 0) return;

        let lDelta = 0;
        let cDelta = 0;
        let lIn = 0, lOut = 0;
        let cIn = 0, cOut = 0;

        if (t.type === 'income') {
            if (!(typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) && isLiquidAcc(t.account)) {
                lDelta = amt;
                if (!t.isAdjustment) lIn = amt;
            } else if (isCardAcc(t.account)) {
                cDelta = -amt;
                if (!t.isAdjustment) cIn = amt;
            }
        } else if (t.type === 'expense') {
            if (!t.isCxcWriteOff && isLiquidAcc(t.account)) {
                lDelta = -amt;
                if (!t.isAdjustment) lOut = amt;
            } else if (isCardAcc(t.account)) {
                cDelta = amt;
                if (!t.isAdjustment) cOut = amt;
            }
        } else if (t.type === 'transfer') {
            const fromL = isLiquidAcc(t.account);
            const toL = isLiquidAcc(t.toAccount);
            if (fromL && !toL) {
                lDelta = -amt;
                if (!t.isAdjustment) lOut = amt;
            } else if (!fromL && toL) {
                lDelta = amt;
                if (!t.isAdjustment) lIn = amt;
            }
            if (isCardAcc(t.toAccount)) {
                cDelta = round2(cDelta - amt);
                if (!t.isAdjustment) cIn = round2(cIn + amt);
            }
            if (isCardAcc(t.account)) {
                cDelta = round2(cDelta + amt);
                if (!t.isAdjustment) cOut = round2(cOut + amt);
            }
        }

        if (lDelta !== 0) {
            addNum(closedLiqDelta, dStr, lDelta);
            if (dStr > todayStr && getTxMonthId(t) <= currMonthId) {
                futureClosedLiqInSnap = round2(futureClosedLiqInSnap + lDelta);
            }
        }
        if (cDelta !== 0) {
            addNum(closedCardDelta, dStr, cDelta);
            if (dStr > todayStr && getTxMonthId(t) <= currMonthId) {
                futureClosedCardInSnap = round2(futureClosedCardInSnap + cDelta);
            }
        }
        if (lIn > 0 || lOut > 0) {
            const fb = ensureFlowBucket(dayFlowLiq, dStr);
            fb.inc = round2(fb.inc + lIn);
            fb.exp = round2(fb.exp + lOut);
        }
        if (cIn > 0 || cOut > 0) {
            const cb = ensureFlowBucket(dayFlowCard, dStr);
            cb.inc = round2(cb.inc + cIn);
            cb.exp = round2(cb.exp + cOut);
        }

        if (dStr >= monthStartStr && dStr <= monthEndStr && !t.isAdjustment) {
            const accObj = getAccountObj(t.account);
            const toObj = t.toAccount ? getAccountObj(t.toAccount) : null;
            const relevantLiq = lIn > 0 || lOut > 0;
            const relevantCard = cIn > 0 || cOut > 0;
            if (relevantLiq || relevantCard) {
                pushAgendaItem(dStr, {
                    id: String(t.id),
                    status: 'paid',
                    label: stripLeadingEmoji(t.description || t.category || 'Movimiento'),
                    accountName: stripLeadingEmoji(toObj && t.type === 'transfer' && isCardAcc(t.toAccount) ? toObj.name : (accObj?.name || 'Cuenta')),
                    amount: amt,
                    liqDelta: round2(lIn - lOut),
                    cardDelta: round2(cOut - cIn),
                    relevantLiq,
                    relevantCard,
                    sortTs: Number.isFinite(rawMs) ? rawMs : cleanDt.getTime()
                });
            }
        }
    });

    const baseLiqAtTodayClose = round2(anchorLiquidToday - futureClosedLiqInSnap);
    const baseCardAtTodayClose = Math.max(0, round2(anchorCardsToday - futureClosedCardInSnap));

    // 3. Eventos proyectados desde hoy hasta fin del mes consultado (si el mes incluye hoy o futuro)
    const projLiqDelta = {};
    const projCardDelta = {};
    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    const activeSubs = (financeData.subscriptions || []).filter(s => s.status === 'active' && s.nextBillingDate);
    const hasPendingTxs = (financeData.transactions || []).some(t => !t.isDeleted && t.status === 'pending');
    const hasActiveLiabilities = (financeData.customAccounts || []).some(a =>
        (a.category === 'credit_card' || (a.category === 'debt' && !a.payrollDeduction)) &&
        round2(currSnap.bals?.[a.id] || 0) > 0 && a.paymentDay
    );
    const hasProjectionDrivers = Boolean((salCfg && salCfg.basicSalary > 0) || activeSubs.length > 0 || hasPendingTxs || hasActiveLiabilities);

    if (monthEndDate >= today) {
        const pushProj = (dtObj, optsEv) => {
            const clean = new Date(dtObj.getFullYear(), dtObj.getMonth(), dtObj.getDate());
            if (clean < today || clean > monthEndDate) return;
            const amt = round2(optsEv.amount || 0);
            if (amt <= 0) return;
            const dStr = fmtIso(clean);

            const lIn = round2(optsEv.liqIn || 0);
            const lOut = round2(optsEv.liqOut || 0);
            const cIn = round2(optsEv.cardPay || 0);
            const cOut = round2(optsEv.cardCharge || 0);

            if (lIn > 0 || lOut > 0) {
                addNum(projLiqDelta, dStr, round2(lIn - lOut));
                const fb = ensureFlowBucket(dayFlowLiq, dStr);
                fb.inc = round2(fb.inc + lIn);
                fb.exp = round2(fb.exp + lOut);
            }
            if (cIn > 0 || cOut > 0) {
                addNum(projCardDelta, dStr, round2(cOut - cIn));
                const cb = ensureFlowBucket(dayFlowCard, dStr);
                cb.inc = round2(cb.inc + cIn);
                cb.exp = round2(cb.exp + cOut);
            }

            pushAgendaItem(dStr, {
                id: String(optsEv.refId || `proj_${dStr}_${optsEv.label}`),
                kind: optsEv.kind || 'projected',
                status: 'upcoming',
                label: stripLeadingEmoji(optsEv.label || 'Programado'),
                accountName: stripLeadingEmoji(optsEv.accountName || ''),
                amount: amt,
                liqDelta: round2(lIn - lOut),
                cardDelta: round2(cOut - cIn),
                relevantLiq: (lIn > 0 || lOut > 0),
                relevantCard: (cIn > 0 || cOut > 0),
                sortTs: clean.getTime() + 43200000
            });
        };

        // 3.1. Movimientos pendientes programados
        (financeData.transactions || []).forEach(t => {
            if (t.isDeleted || t.status !== 'pending') return;
            const rawMs = Number(t.id);
            const txDt = (Number.isFinite(rawMs) && rawMs > 0)
                ? new Date(rawMs)
                : (typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, today) : today);
            const amt = round2(t.budgetedAmount || t.amount || 0);
            if (amt <= 0) return;
            const accObj = getAccountObj(t.account);

            if (t.type === 'income') {
                if (isLiquidAcc(t.account)) {
                    pushProj(txDt, { kind: 'pending_tx', refId: t.id, amount: amt, liqIn: amt, label: t.description || 'Ingreso pendiente', accountName: accObj?.name || '' });
                }
            } else if (t.type === 'expense') {
                if (isCardAcc(t.account)) {
                    pushProj(txDt, { kind: 'pending_tx', refId: t.id, amount: amt, cardCharge: amt, label: t.description || 'Cargo pendiente', accountName: accObj?.name || '' });
                } else if (isLiquidAcc(t.account)) {
                    pushProj(txDt, { kind: 'pending_tx', refId: t.id, amount: amt, liqOut: amt, label: t.description || 'Gasto pendiente', accountName: accObj?.name || '' });
                }
            } else if (t.type === 'transfer') {
                const fromL = isLiquidAcc(t.account);
                const toL = isLiquidAcc(t.toAccount);
                const toObj = getAccountObj(t.toAccount);
                pushProj(txDt, {
                    kind: 'pending_tx',
                    refId: t.id,
                    amount: amt,
                    liqIn: (!fromL && toL) ? amt : 0,
                    liqOut: (fromL && !toL) ? amt : 0,
                    cardPay: isCardAcc(t.toAccount) ? amt : 0,
                    cardCharge: isCardAcc(t.account) ? amt : 0,
                    label: t.description || 'Transferencia programada',
                    accountName: toObj?.name || accObj?.name || ''
                });
            }
        });

        // 3.2. Recurrentes activos (soporta gastos e ingresos recurrentes + fecha fin opcional, sin duplicar nómina ni inyectar cesantías a liquidez)
        const cardProjectedChargesByMonth = {};
        activeSubs.forEach(sub => {
            if (sub.isPatrimonialOnly) return;
            if (sub.isPayrollAuto && /^salary_/.test(String(sub.payrollKind || '')) && salCfg && Number(salCfg.basicSalary) > 0) return;

            const acc = getAccountObj(sub.accountId);
            const onCard = Boolean(acc && acc.category === 'credit_card');
            const isSubIncome = sub.type === 'income';
            const amtCop = getRecurringAmountInCOP(sub);
            if (amtCop <= 0) return;

            const [sy, sm, sd] = String(sub.nextBillingDate).split('-').map(Number);
            if (!sy || !sm || !sd) return;
            let nextD = new Date(sy, sm - 1, sd);
            let monthJumpCount = 0;
            const stepClampedMonths = (deltaM) => {
                monthJumpCount += deltaM;
                const probe = new Date(sy, (sm - 1) + monthJumpCount, 1);
                const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
                return new Date(probe.getFullYear(), probe.getMonth(), Math.min(sd, maxD));
            };
            let guard = 0;

            while (nextD <= monthEndDate && guard < 120) {
                guard++;
                const nextIso = fmtIso(nextD);
                if (sub.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.endDate)) && nextIso > String(sub.endDate)) {
                    break;
                }
                const nextPeriodId = getMonthId(nextD);
                const alreadyPaidCurr = sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && (
                    isRecurringPaidInMonth(sub, nextPeriodId) ||
                    (nextIso.startsWith(currMonthId) && isRecurringPaidInMonth(sub, currMonthId))
                );
                if (nextD >= today && !alreadyPaidCurr) {
                    if (isSubIncome) {
                        pushProj(nextD, {
                            kind: 'subscription',
                            refId: sub.id,
                            amount: amtCop,
                            liqIn: onCard ? 0 : amtCop,
                            cardPay: onCard ? amtCop : 0,
                            label: sub.name || 'Ingreso recurrente',
                            accountName: acc?.name || ''
                        });
                    } else if (onCard) {
                        const ym = `${nextD.getFullYear()}-${String(nextD.getMonth() + 1).padStart(2, '0')}`;
                        const key = `${acc.id}::${ym}`;
                        cardProjectedChargesByMonth[key] = round2((cardProjectedChargesByMonth[key] || 0) + amtCop);
                        pushProj(nextD, {
                            kind: 'subscription',
                            refId: sub.id,
                            amount: amtCop,
                            cardCharge: amtCop,
                            label: sub.name || 'Recurrente TC',
                            accountName: acc?.name || ''
                        });
                    } else {
                        pushProj(nextD, {
                            kind: 'subscription',
                            refId: sub.id,
                            amount: amtCop,
                            liqOut: amtCop,
                            label: sub.name || 'Pago recurrente',
                            accountName: acc?.name || ''
                        });
                    }
                }
                if (sub.cycle === 'monthly') nextD = stepClampedMonths(1);
                else if (sub.cycle === 'bimonthly') nextD = stepClampedMonths(2);
                else if (sub.cycle === 'quarterly') nextD = stepClampedMonths(3);
                else if (sub.cycle === 'semiannual') nextD = stepClampedMonths(6);
                else if (sub.cycle === 'annual') nextD = stepClampedMonths(12);
                else if (sub.cycle === 'weekly') nextD.setDate(nextD.getDate() + 7);
                else break;
            }
        });

        // 3.3. Nómina, tarjetas, préstamos y cuotas de manejo mes a mes
        const simCardDebt = {};
        const simLoanDebt = {};
        (financeData.customAccounts || []).forEach(a => {
            if (a.category === 'credit_card') simCardDebt[a.id] = Math.max(0, round2(currSnap.bals?.[a.id] || 0));
            else if (a.category === 'debt' && !a.payrollDeduction) simLoanDebt[a.id] = Math.max(0, round2(currSnap.bals?.[a.id] || 0));
        });

        let iter = new Date(today.getFullYear(), today.getMonth(), 1);
        const endMonthStart = new Date(year, month, 1);
        let monthStep = 0;

        while (iter <= endMonthStart && monthStep < 36) {
            const y = iter.getFullYear();
            const m = iter.getMonth();
            const mId = getMonthId(iter);
            const ymCalendar = `${y}-${String(m + 1).padStart(2, '0')}`;
            const daysInM = new Date(y, m + 1, 0).getDate();

            if (salCfg && salCfg.basicSalary > 0 && typeof getPayrollMonthStatus === 'function') {
                const isBi = salCfg.frequency === 'biweekly';
                const resolvePayDaysFn = typeof getResolvedSalaryPayDays === 'function'
                    ? getResolvedSalaryPayDays
                    : window.getResolvedSalaryPayDays;
                const calPayDays = typeof resolvePayDaysFn === 'function'
                    ? resolvePayDaysFn(salCfg, y, m)
                    : (isBi ? [Math.min(15, daysInM), Math.min(30, daysInM)] : [Math.min(parseInt(salCfg.payDay, 10) || 30, daysInM)]);
                const calMonthMetrics = typeof calculateLaborMetrics === 'function'
                    ? calculateLaborMetrics(salCfg, new Date(y, m, 15, 12, 0, 0))
                    : null;

                calPayDays.forEach((dayNum, slotIdx) => {
                    const clampedPayDay = Math.min(dayNum, daysInM);
                    const slotDate = new Date(y, m, clampedPayDay, 12, 0, 0);
                    const slotCycleId = getMonthId(slotDate);
                    const pStatus = getPayrollMonthStatus(slotCycleId, salCfg, calMonthMetrics);
                    const slotCode = isBi ? (slotIdx === 0 ? '1Q' : '2Q') : 'M';
                    const slotAmount = isBi
                        ? (slotIdx === 0 ? pStatus.remNet1Q : pStatus.remNet2Q)
                        : pStatus.remNetMonthly;
                    const slotLabel = isBi
                        ? (slotIdx === 0 ? 'Nómina (1Q)' : 'Nómina (2Q)')
                        : (pStatus.advancesTotal > 0 ? 'Pago Nómina (Restante)' : 'Pago Nómina');

                    const hasPendingSameSlot = (financeData.transactions || []).some(t => {
                        if (t.isDeleted || t.status !== 'pending' || t.type !== 'income') return false;
                        if (t.benefitType || (typeof isTxPayrollAdvance === 'function' && isTxPayrollAdvance(t))) return false;
                        if (getTxMonthId(t) !== slotCycleId) return false;
                        const text = `${t.category || ''} ${t.subcategory || ''} ${t.description || ''}`;
                        if (!/salario|n[oó]mina|quincena|sueldo/i.test(text)) return false;
                        if (/prima|cesant[ií]a|vacaci[oó]n|bono|bonificaci[oó]n|retroactivo|liquidaci[oó]n|anticipo|adelanto/i.test(text)) return false;
                        if (isBi && (t.payrollPeriod === '1Q' || t.payrollPeriod === '2Q')) {
                            return t.payrollPeriod === slotCode;
                        }
                        const pDt = typeof getTxEffectiveDateObj === 'function'
                            ? getTxEffectiveDateObj(t, slotDate)
                            : new Date(Number(t.id) || Date.now());
                        return Math.abs(pDt.getDate() - clampedPayDay) <= 5;
                    });

                    if (!hasPendingSameSlot && slotAmount > 0) {
                        pushProj(slotDate, {
                            kind: 'payroll',
                            refId: `payroll_${slotCode}_${ymCalendar}`,
                            amount: slotAmount,
                            liqIn: slotAmount,
                            label: slotLabel,
                            accountName: 'Nómina'
                        });
                    }
                });
            }

            (financeData.customAccounts || []).filter(a => a.category === 'credit_card' && a.paymentDay).forEach(c => {
                const newCardCharges = round2(cardProjectedChargesByMonth[`${c.id}::${ymCalendar}`] || 0);
                if (monthStep > 0 && newCardCharges > 0) {
                    simCardDebt[c.id] = round2((simCardDebt[c.id] || 0) + newCardCharges);
                }
                const bal = round2(simCardDebt[c.id] || 0);
                if (bal <= 0) return;

                const dueDt = new Date(y, m, Math.min(c.paymentDay, daysInM), 12, 0, 0);
                let netOut = 0;
                let isPaid = false;

                if (monthStep === 0) {
                    const st = getLiabilityDueCycleState(c, bal, dueDt, today);
                    const bridgeRelief = mId === currMonthId ? getDirectBridgeReliefForLiability(c.id, currSnap, today, { enforceSafeWindow: true }) : 0;
                    isPaid = st.isPaid;
                    netOut = Math.max(0, round2(st.remainingQuota - bridgeRelief));
                } else {
                    const est = calculateCardMinPaymentEstimate(c, bal);
                    netOut = Math.min(bal, round2(est.totalMinPayment || bal));
                }

                if (!isPaid && netOut > 0 && dueDt >= today) {
                    const cleanName = stripLeadingEmoji(c.name);
                    const titleCard = /^(tc\b|tarjeta\b)/i.test(cleanName) ? cleanName : `TC ${cleanName}`;
                    pushProj(dueDt, {
                        kind: 'card_due',
                        refId: c.id,
                        amount: netOut,
                        liqOut: netOut,
                        cardPay: Math.min(bal, netOut),
                        label: `Pago ${titleCard}`,
                        accountName: cleanName
                    });
                    simCardDebt[c.id] = Math.max(0, round2(bal - netOut));
                }
            });

            (financeData.customAccounts || []).filter(a => a.category === 'debt' && !a.payrollDeduction).forEach(d => {
                const bal = round2(simLoanDebt[d.id] || 0);
                if (bal <= 0.01) return;

                const dueDt = new Date(y, m, Math.min(d.paymentDay || 30, daysInM), 12, 0, 0);
                const qBreak = getDebtMonthlyQuotaBreakdown(d, bal);
                let netOut = 0;
                let isPaid = false;

                if (monthStep === 0) {
                    const st = d.paymentDay
                        ? getLiabilityDueCycleState(d, bal, dueDt, today)
                        : {
                            isPaid: (financeData.transactions || []).some(t => !t.isDeleted && isTxClosed(t) && t.paymentMode !== 'extraordinary' && getTxMonthId(t) === mId && t.toAccount === d.id && t.type === 'transfer'),
                            remainingQuota: qBreak.totalQuota
                        };
                    const bridgeRelief = mId === currMonthId ? getDirectBridgeReliefForLiability(d.id, currSnap, today, { enforceSafeWindow: true }) : 0;
                    isPaid = st.isPaid;
                    netOut = Math.max(0, round2(st.remainingQuota - bridgeRelief));
                } else {
                    netOut = Math.max(0, round2(Math.min(bal + round2(qBreak.totalInterest || 0), qBreak.totalQuota || 0)));
                }

                if (!isPaid && netOut > 0 && dueDt >= today) {
                    pushProj(dueDt, {
                        kind: 'debt_due',
                        refId: d.id,
                        amount: netOut,
                        liqOut: netOut,
                        label: `Cuota ${stripLeadingEmoji(d.name)}`,
                        accountName: stripLeadingEmoji(d.name)
                    });
                    const principalStep = round2(qBreak.totalPrincipal > 0 ? qBreak.totalPrincipal : netOut);
                    simLoanDebt[d.id] = Math.max(0, round2(bal - principalStep));
                }
            });

            if (typeof evaluateAccountMgmtFeeCycle === 'function') {
                (financeData.customAccounts || []).filter(a => isAccountMgmtFeeEligible(a) && a.hasMgmtFee && a.excludeFromLiquidity !== true).forEach(acc => {
                    const st = evaluateAccountMgmtFeeCycle(acc, mId, currSnap, today);
                    if (st.enabled && st.status === 'pending' && st.dueDate && st.amount > 0 && st.dueDate >= today) {
                        pushProj(st.dueDate, {
                            kind: 'acc_mgmt_fee',
                            refId: acc.id,
                            amount: st.amount,
                            liqOut: st.amount,
                            label: `Cuota manejo ${stripLeadingEmoji(acc.name)}`,
                            accountName: stripLeadingEmoji(acc.name)
                        });
                    }
                });
            }

            iter.setMonth(iter.getMonth() + 1);
            monthStep++;
        }

        // 3.4. Cobros estimados de Cuentas por Cobrar con vencimiento explícito
        if (typeof getAllActiveReceivablesSummary === 'function') {
            const recvSummary = getAllActiveReceivablesSummary(currSnap, today);
            (recvSummary.items || []).forEach(item => {
                if (item.bridgeInfo?.hasActiveBridge && item.bridgeInfo.defaultRepaymentMode === 'direct_to_lender' && round2(item.pendingSaleAmt || 0) <= 0.01) {
                    return;
                }
                const scheduledPending = (financeData.transactions || [])
                    .filter(t => !t.isDeleted && t.status === 'pending' && t.type === 'transfer' && String(t.account) === String(item.id) && isCxcLiquidDestination(t.toAccount))
                    .reduce((s, t) => round2(s + round2(t.budgetedAmount || t.amount || 0)), 0);
                let remUnscheduled = Math.max(0, round2(item.balance - scheduledPending));
                if (remUnscheduled <= 0) return;

                const accObj = getAccountObj(item.id);
                const explicitAccDue = String(accObj?.cxcDueDate || accObj?.dueDate || '').trim();
                if (/^\d{4}-\d{2}-\d{2}$/.test(explicitAccDue) && item.dueInfo?.dueDateObj) {
                    pushProj(item.dueInfo.dueDateObj, {
                        kind: 'cxc_due',
                        refId: item.id,
                        amount: remUnscheduled,
                        liqIn: remUnscheduled,
                        label: `Cobro est.: ${item.name}`,
                        accountName: item.name
                    });
                    return;
                }

                (item.openTranches || []).forEach(tr => {
                    if (remUnscheduled <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(String(tr.dueDate || ''))) return;
                    const chunk = round2(Math.min(remUnscheduled, tr.rem));
                    if (chunk > 0) {
                        const [dy, dm, dd] = String(tr.dueDate).split('-').map(Number);
                        pushProj(new Date(dy, dm - 1, dd, 12, 0, 0), {
                            kind: 'cxc_due',
                            refId: item.id,
                            amount: chunk,
                            liqIn: chunk,
                            label: `Cobro est.: ${item.name}`,
                            accountName: item.name
                        });
                        remUnscheduled = round2(remUnscheduled - chunk);
                    }
                });
            });
        }
    }

    // 4. Reconstruir línea diaria continua de saldo líquido y deuda TC para todo el mes consultado
    const liqEndByDate = {};
    const cardEndByDate = {};

    // 4.1. Hoy (cierre cerrado + pendientes restantes de hoy)
    const todayTotalLiq = round2(baseLiqAtTodayClose + round2(projLiqDelta[todayStr] || 0));
    const todayTotalCard = Math.max(0, round2(baseCardAtTodayClose + round2(projCardDelta[todayStr] || 0)));
    liqEndByDate[todayStr] = todayTotalLiq;
    cardEndByDate[todayStr] = todayTotalCard;

    // 4.2. Si el mes consultado contiene días anteriores a hoy, caminar hacia atrás con exactitud
    if (monthStartDate < today) {
        let revLiq = baseLiqAtTodayClose;
        let revCard = baseCardAtTodayClose;
        let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        while (cursor > monthStartDate) {
            const curIso = fmtIso(cursor);
            const prevDt = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1);
            const prevIso = fmtIso(prevDt);
            revLiq = round2(revLiq - round2(closedLiqDelta[curIso] || 0));
            revCard = Math.max(0, round2(revCard - round2(closedCardDelta[curIso] || 0)));
            liqEndByDate[prevIso] = revLiq;
            cardEndByDate[prevIso] = revCard;
            cursor = prevDt;
        }
    }

    // 4.3. Si el mes consultado contiene días posteriores a hoy, caminar hacia adelante
    if (monthEndDate > today) {
        let fwdLiq = todayTotalLiq;
        let fwdCard = todayTotalCard;
        let cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

        while (cursor <= monthEndDate) {
            const curIso = fmtIso(cursor);
            const dayL = round2(round2(closedLiqDelta[curIso] || 0) + round2(projLiqDelta[curIso] || 0));
            const dayC = round2(round2(closedCardDelta[curIso] || 0) + round2(projCardDelta[curIso] || 0));
            fwdLiq = round2(fwdLiq + dayL);
            fwdCard = Math.max(0, round2(fwdCard + dayC));
            liqEndByDate[curIso] = fwdLiq;
            cardEndByDate[curIso] = fwdCard;
            cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 1);
        }
    }

    // 5. Días de corte y pago de tarjetas para indicadores sutiles en modo Tarjetas
    const cardCutDays = {};
    const cardPayDays = {};
    (financeData.customAccounts || []).filter(a => a.category === 'credit_card').forEach(c => {
        const clean = stripLeadingEmoji(c.name);
        if (c.cutoffDay) {
            const cd = Math.min(daysInMonth, Math.max(1, parseInt(c.cutoffDay, 10) || 15));
            if (!cardCutDays[cd]) cardCutDays[cd] = [];
            cardCutDays[cd].push(clean);
        }
        if (c.paymentDay) {
            const pd = Math.min(daysInMonth, Math.max(1, parseInt(c.paymentDay, 10) || 30));
            if (!cardPayDays[pd]) cardPayDays[pd] = [];
            cardPayDays[pd].push(clean);
        }
    });

    // 6. Ensamblar celdas del mes, saldo resultante por ítem de agenda y punto más apretado
    let lowestBalance = Infinity;
    let lowestDateStr = '';
    let hasProjectedOutflow = false;
    let monthFlowIn = 0;
    let monthFlowOut = 0;

    const days = [];
    for (let day = 1; day <= daysInMonth; day++) {
        const dStr = `${viewMonthKey}-${String(day).padStart(2, '0')}`;
        const hd = heatByDate[dStr] || { act: null, daySpend: 0, heatClass: '', isToday: dStr === todayStr };
        const liqBal = round2(liqEndByDate[dStr] ?? 0);
        const cardBal = round2(cardEndByDate[dStr] ?? 0);
        const fBucket = scope === 'cards' ? (dayFlowCard[dStr] || { inc: 0, exp: 0 }) : (dayFlowLiq[dStr] || { inc: 0, exp: 0 });
        const flowIn = round2(fBucket.inc || 0);
        const flowOut = round2(fBucket.exp || 0);
        const flowNet = round2(flowIn - flowOut);

        monthFlowIn = round2(monthFlowIn + flowIn);
        monthFlowOut = round2(monthFlowOut + flowOut);

        if (scope === 'liquidity' && dStr >= todayStr) {
            if (flowOut > 0) hasProjectedOutflow = true;
            if (liqBal < lowestBalance) {
                lowestBalance = liqBal;
                lowestDateStr = dStr;
            }
        }

        const rawAgenda = (dayAgendaMap[dStr] || [])
            .filter(it => scope === 'cards' ? it.relevantCard : it.relevantLiq)
            .sort((a, b) => a.sortTs - b.sortTs);

        // Calcular saldo resultante tras cada movimiento del día hacia atrás desde el cierre del día
        const endScopeBal = scope === 'cards' ? cardBal : liqBal;
        const totalDayScopeDelta = rawAgenda.reduce((s, it) => round2(s + (scope === 'cards' ? it.cardDelta : it.liqDelta)), 0);
        let runBal = round2(endScopeBal - totalDayScopeDelta);
        const agenda = rawAgenda.map(it => {
            const stepDelta = scope === 'cards' ? it.cardDelta : it.liqDelta;
            runBal = scope === 'cards' ? Math.max(0, round2(runBal + stepDelta)) : round2(runBal + stepDelta);
            return {
                ...it,
                balanceAfter: runBal
            };
        });

        days.push({
            day,
            dStr,
            isToday: dStr === todayStr,
            isFuture: dStr > todayStr,
            act: hd.act,
            daySpend: hd.daySpend,
            heatClass: hd.heatClass,
            liqBalance: liqBal,
            cardBalance: cardBal,
            displayBalance: endScopeBal,
            flowIn,
            flowOut,
            flowNet,
            hasFlow: flowIn > 0 || flowOut > 0,
            cutCards: cardCutDays[day] || [],
            payCards: cardPayDays[day] || [],
            agenda,
            isLowestDay: false
        });
    }

    if (scope === 'liquidity' && lowestDateStr && (hasProjectedOutflow || lowestBalance < 0)) {
        const lowCell = days.find(c => c.dStr === lowestDateStr);
        if (lowCell && (lowestBalance < baseLiqAtTodayClose || lowestBalance < 0)) {
            lowCell.isLowestDay = true;
        }
    } else {
        lowestBalance = days.length > 0 ? days[days.length - 1].liqBalance : 0;
        lowestDateStr = '';
    }

    const lastDayCell = days[days.length - 1];
    return {
        status: 'ready',
        year,
        month,
        daysInMonth,
        offset,
        weekdayLabels,
        scope,
        heatSubMode,
        avgDailySpend: heatData.avgDailySpend,
        zeroSpendDays: heatData.zeroSpendDays,
        maxElapsedDay: heatData.maxElapsedDay,
        days,
        endOfMonthLiquid: lastDayCell ? lastDayCell.liqBalance : anchorLiquidToday,
        endOfMonthCards: lastDayCell ? lastDayCell.cardBalance : anchorCardsToday,
        monthFlowIn,
        monthFlowOut,
        monthFlowNet: round2(monthFlowIn - monthFlowOut),
        lowestBalance: Number.isFinite(lowestBalance) ? lowestBalance : 0,
        lowestDateStr,
        hasProjectionDrivers
    };
};

// A. Libre Seguro Hoy
const computeSafeToSpendToday = (monthId, currSnap) => {
    const [mYearStr, mNumStr] = monthId.split('-');
    const mYear = parseInt(mYearStr, 10);
    const mIdx = parseInt(mNumStr, 10) - 1;
    let totalLimit = 0, totalSpentExp = 0, pendingExp = 0, pendingInBudgetedCats = 0;

    const budgetedCatNames = new Set();
    (financeData.categories.expense || []).forEach(c => {
        const lim = getCategoryLimitForMonth(c, mIdx, mYear);
        totalLimit = round2(totalLimit + lim);
        if (lim > 0) budgetedCatNames.add(c.name);
    });

    const agilePrefs = getBudgetAgilePrefs();
    const isGlobalCapActive = agilePrefs.useGlobalMonthlyBudget && agilePrefs.globalMonthlyAmount > 0;
    const effectiveCap = isGlobalCapActive ? agilePrefs.globalMonthlyAmount : totalLimit;

    let totalRefundExp = 0;
    let pendingAllScopeExp = 0;
    financeData.transactions.forEach(t => {
        if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion') || t.isTripIsolated || getTxMonthId(t) !== monthId || t.isAdjustment) return;
        if (t.type === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_') || (typeof isTxPayrollDeductedNonCashExpense === 'function' && isTxPayrollDeductedNonCashExpense(t)))) return;
        if (t.type === 'expense' && t.status === 'pending') {
                const surPend = round2(t.surchargeAmount || 0);
                const pBase = (surPend > 0 && round2(t.amount) > 0) ? round2(t.amount) : round2(t.budgetedAmount || t.amount);
                const pGross = round2(pBase + surPend);
                const acc = getAccountObj(t.account);
                if (acc.category !== 'credit_card' && acc.category !== 'debt' && !acc.isVirtualPayroll) {
                    pendingExp = round2(pendingExp + pGross);
                }
                pendingAllScopeExp = round2(pendingAllScopeExp + pGross);
                if (t.category && budgetedCatNames.has(t.category)) {
                    pendingInBudgetedCats = round2(pendingInBudgetedCats + pBase);
                }
                if (surPend > 0) {
                    const finCatObj = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
                    const finCatKey = finCatObj ? finCatObj.name : 'Cuotas / Intereses';
                    if (budgetedCatNames.has(finCatKey)) {
                        pendingInBudgetedCats = round2(pendingInBudgetedCats + surPend);
                    }
                }
                return;
            }
        if (!isTxClosed(t)) return;
        if (t.type === 'expense') {
            totalSpentExp = round2(totalSpentExp + round2(t.amount));
        } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
            totalRefundExp = round2(totalRefundExp + round2(t.amount));
        }
    });
    totalSpentExp = Math.max(0, round2(totalSpentExp - totalRefundExp));
    const pendingCoveredByBudget = isGlobalCapActive ? pendingAllScopeExp : pendingInBudgetedCats;
    const budgetRemaining = Math.max(0, round2(effectiveCap - totalSpentExp - pendingCoveredByBudget));

    const monthlyDebtPayments = getCommittedMonthlyDebtQuotas(currSnap, { onlyUnpaidCurrentMonth: true, refDate: currentDate, applyDirectBridgeRelief: true });

    // Recurrentes activos del mes sin doble conteo:
    // En modo por categorías, si ya tienen límite > 0 vienen en budgetRemaining.
    // En modo Tope Global, quedan absorbidos dentro del techo global salvo que la suma comprometida lo supere.
    let rawUnbudgetedRecurringDue = 0;
    (financeData.subscriptions || []).filter(s => s.status === 'active' && s.type !== 'income' && !s.isPatrimonialOnly).forEach(sub => {
        if (!isRecurringDueInMonth(sub, monthId)) return;
        if (sub.cycle !== 'weekly' && isRecurringPaidInMonth(sub, monthId)) return;
        const acc = getAccountObj(sub.accountId);
        if (acc.category === 'credit_card') return;
        const sCat = String(sub.category || '').split('::')[0];
        const sSub = sub.subcategory || 'General';
        const linkedLimit = sCat ? getBudgetedAmountForSelection('expense', sCat, sSub, mIdx, mYear) : 0;
        if (!isGlobalCapActive && linkedLimit > 0) return;
        const unitCop = getRecurringAmountInCOP(sub);
        if (sub.cycle === 'weekly' && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.nextBillingDate || ''))) {
            const [wy, wm, wd] = String(sub.nextBillingDate).split('-').map(Number);
            let wkProbe = new Date(wy, wm - 1, wd, 12, 0, 0);
            let remWeeks = 0;
            while (remWeeks < 6 && getMonthId(wkProbe) <= monthId) {
                const wIso = wkProbe.toLocaleDateString('en-CA');
                if (isRecurringExpiredAtDate(sub, wIso)) break;
                if (getMonthId(wkProbe) === monthId) remWeeks++;
                wkProbe.setDate(wkProbe.getDate() + 7);
            }
            rawUnbudgetedRecurringDue = round2(rawUnbudgetedRecurringDue + round2(unitCop * Math.max(1, remWeeks)));
        } else {
            rawUnbudgetedRecurringDue = round2(rawUnbudgetedRecurringDue + unitCop);
        }
    });

    const unbudgetedRecurringDue = isGlobalCapActive
        ? Math.max(0, round2((totalSpentExp + pendingAllScopeExp + rawUnbudgetedRecurringDue) - effectiveCap))
        : rawUnbudgetedRecurringDue;

    let liquidAssets = 0;
    financeData.customAccounts.forEach(a => {
        if (a.category === 'asset' && !a.id.startsWith('CxC_') && a.excludeFromLiquidity !== true) {
            liquidAssets = round2(liquidAssets + round2(currSnap.bals[a.id] || 0));
        }
    });

    let unpaidAccountMgmtFees = 0;
    if (typeof evaluateAccountMgmtFeeCycle === 'function') {
        (financeData.customAccounts || []).filter(a => isAccountMgmtFeeEligible(a) && a.hasMgmtFee).forEach(acc => {
            const hasManualSub = (financeData.subscriptions || []).some(s =>
                s.status === 'active' && String(s.accountId) === String(acc.id) && /manejo/i.test(s.name || '')
            );
            if (hasManualSub) return;
            const st = evaluateAccountMgmtFeeCycle(acc, monthId, currSnap, currentDate);
            if (st.enabled && st.status === 'pending' && st.amount > 0) {
                unpaidAccountMgmtFees = round2(unpaidAccountMgmtFees + st.amount);
            }
        });
    }

    const obligations = round2(pendingExp + budgetRemaining + monthlyDebtPayments + unbudgetedRecurringDue + unpaidAccountMgmtFees);
    const safeToSpend = Math.max(0, round2(liquidAssets - obligations));
    return {
        liquidAssets,
        pendingExp,
        budgetRemaining,
        monthlyDebtPayments,
        unbudgetedRecurringDue,
        unpaidAccountMgmtFees,
        obligations,
        safeToSpend,
        isGlobalCapActive,
        effectiveBudgetCap: effectiveCap
    };
};

const simulateFutureLiquidity = (startMonthId, targetMonthId, initialLiquidity) => {
    let projectedLiquidity = initialLiquidity;
    let [sy, sm] = startMonthId.split('-').map(Number);
    let [ty, tm] = targetMonthId.split('-').map(Number);
    
    let currentIterDate = new Date(sy, sm - 1, 1);
    const targetDate = new Date(ty, tm - 1, 1);
    
    // Avanzar un mes para empezar a proyectar
    currentIterDate.setMonth(currentIterDate.getMonth() + 1);
    
    let monthsDiff = 0;
    let totalProjectedInc = 0;
    let totalProjectedExp = 0;

    // Calcular el promedio histórico neto (restando reembolsos) y la foto de deudas una sola vez
    const regularTrans = financeData.transactions.filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && t.type === 'expense' && !t.isAdjustment && isTxClosed(t) && !(typeof isTxPayrollDeductedNonCashExpense === 'function' && isTxPayrollDeductedNonCashExpense(t)));
    const regularRefunds = financeData.transactions.filter(t => !t.isDeleted && !t.isTripIsolated && t.type === 'income' && !t.isAdjustment && isTxClosed(t) && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t));
    const monthsCount = new Set(regularTrans.map(t => getTxMonthId(t))).size || 1;
    const netHistExp = Math.max(0, round2(
        regularTrans.reduce((s, t) => round2(s + round2(t.amount)), 0) -
        regularRefunds.reduce((s, t) => round2(s + round2(t.amount)), 0)
    ));
    const avgExpense = round2(netHistExp / monthsCount);
    const baseSnap = computeBalancesUpTo(startMonthId);
    const committedDebt = getCommittedMonthlyDebtQuotas(baseSnap);
    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);

    while (currentIterDate <= targetDate) {
        monthsDiff++;
        const iterYear = currentIterDate.getFullYear();
        const iterMonthIdx = currentIterDate.getMonth();
        
        // 1. Ingresos Proyectados (Presupuesto + Nómina Base)
        let monthInc = 0;
        let hasIncomeBudget = false;
        if (financeData.categories && financeData.categories.income) {
            financeData.categories.income.forEach(c => {
                const limit = getCategoryLimitForMonth(c, iterMonthIdx, iterYear);
                if (limit > 0) hasIncomeBudget = true;
                monthInc = round2(monthInc + limit);
            });
        }
        // Si no hay presupuesto de ingresos, usar el salario neto actual
        if (!hasIncomeBudget && salCfg) {
            const metrics = calculateLaborMetrics(salCfg, currentIterDate);
            monthInc = metrics.net;
            // Sumar prima en Junio (5) y Diciembre (11)
            if (iterMonthIdx === 5) monthInc = round2(monthInc + (metrics.halfPrimaJunNeta || 0));
            if (iterMonthIdx === 11) monthInc = round2(monthInc + (metrics.halfPrimaDecNeta || 0));
        }
        
        // 2. Egresos Proyectados (Presupuesto Híbrido + Deudas)
        let monthExp = 0;
        let hasExpenseBudget = false;
        if (financeData.categories && financeData.categories.expense) {
            financeData.categories.expense.forEach(c => {
                const limit = getCategoryLimitForMonth(c, iterMonthIdx, iterYear);
                if (limit > 0) hasExpenseBudget = true;
                monthExp = round2(monthExp + limit);
            });
        }
        
        let effectiveExp = monthExp;
        if (!hasExpenseBudget && avgExpense > 0) {
            effectiveExp = avgExpense;
        }
        
        // Sumar las deudas al gasto proyectado
        effectiveExp = round2(effectiveExp + committedDebt);

        projectedLiquidity = round2(projectedLiquidity + monthInc - effectiveExp);
        totalProjectedInc += monthInc;
        totalProjectedExp += effectiveExp;
        
        currentIterDate.setMonth(currentIterDate.getMonth() + 1);
    }
    
    const avgInc = monthsDiff > 0 ? round2(totalProjectedInc / monthsDiff) : 0;
    const avgExp = monthsDiff > 0 ? round2(totalProjectedExp / monthsDiff) : 0;

    return {
        projectedLiquidity,
        monthsDiff,
        avgInc,
        avgExp,
        avgNet: round2(avgInc - avgExp)
    };
};

// --- FASE 5B: MARGEN DIARIO DINÁMICO HASTA PRÓXIMA NÓMINA ---
const computeDailyMarginUntilNextPayday = (monthId, currSnap, refDate = currentDate) => {
    const base = computeSafeToSpendToday(monthId, currSnap);
    const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const y = today.getFullYear();
    const m = today.getMonth();
    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    const hasSalaryConfig = !!(salCfg && Number(salCfg.basicSalary) > 0);

    let targetDate = new Date(y, m + 1, 0);
    let targetLabel = 'fin de mes';

    if (hasSalaryConfig) {
        const candidates = [];
        for (let off = 0; off <= 2; off++) {
            const probe = new Date(y, m + off, 1);
            const py = probe.getFullYear();
            const pm = probe.getMonth();
            const daysInPm = new Date(py, pm + 1, 0).getDate();
            const resolvedDays = getResolvedSalaryPayDays(salCfg, py, pm);

            resolvedDays.forEach((dayNum, idx) => {
                const dObj = new Date(py, pm, Math.min(dayNum, daysInPm));
                const slotCycleId = getMonthId(new Date(py, pm, Math.min(dayNum, daysInPm), 12, 0, 0));
                const pStatus = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(slotCycleId, salCfg) : null;
                const isSlotPaid = pStatus && pStatus.hasSalary
                    ? (pStatus.isBiweekly ? (idx === 0 ? pStatus.paid1Q : pStatus.paid2Q) : pStatus.paidMonthly)
                    : false;
                if (isSlotPaid) return;
                if (dObj >= new Date(y, m, 1)) candidates.push(dObj);
            });
            if (candidates.length > 0) break;
        }
        candidates.sort((a, b) => a - b);
        if (candidates.length > 0) {
            targetDate = candidates[0];
            targetLabel = `tu nómina (${targetDate.getDate()} ${getShortMonthLabel(targetDate).toLowerCase()}.)`;
        }
    }

    const rawDiffDays = Math.round((targetDate.getTime() - today.getTime()) / 86400000);
    const isPaydayToday = hasSalaryConfig && rawDiffDays === 0;
    const isPaydayOverdue = hasSalaryConfig && rawDiffDays < 0;
    const targetShortDate = `${targetDate.getDate()} ${getShortMonthLabel(targetDate).toLowerCase()}.`;
    const daysUntil = Math.max(1, rawDiffDays);
    const dailyAllowance = base.safeToSpend > 0 ? round2(base.safeToSpend / daysUntil) : 0;

    return {
        ...base,
        hasSalaryConfig,
        isPaydayToday,
        isPaydayOverdue,
        targetShortDate,
        daysUntil,
        dailyAllowance,
        targetDateStr: targetDate.toLocaleDateString('en-CA'),
        targetLabel
    };
};

const computeUpcoming7DaysCommitments = (refDate = currentDate) => {
    const startDay = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0);
    const currMonthId = getMonthId(startDay);
    const snap = computeBalancesUpTo(currMonthId);
    const items = [];

    const calcDiffDays = (targetDate) => {
        const cleanTarget = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0);
        return Math.round((cleanTarget.getTime() - startDay.getTime()) / 86400000);
    };

    const fmtShortDate = (d) => `${d.getDate()} ${getShortMonthLabel(d).toLowerCase()}.`;

    // 1. Pagos recurrentes activos (-5 a +7 días)
    (financeData.subscriptions || []).filter(s => s.status === 'active' && s.type !== 'income' && !s.isPatrimonialOnly && s.nextBillingDate).forEach(sub => {
        if (isRecurringExpiredAtDate(sub, sub.nextBillingDate)) return;
        const [y, m, d] = sub.nextBillingDate.split('-').map(Number);
        if (!y || !m || !d) return;
        const dueDate = new Date(y, m - 1, d, 12, 0, 0);
        const dueMonthId = getMonthId(dueDate);
        if (sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && (isRecurringPaidInMonth(sub, dueMonthId) || (sub.nextBillingDate.startsWith(currMonthId) && isRecurringPaidInMonth(sub, currMonthId)))) {
            return;
        }
        const diff = calcDiffDays(dueDate);
        if (diff >= -5 && diff <= 7) {
            const amt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount || 0);
            if (amt > 0) {
                items.push({
                    uid: `sub_${sub.id}`,
                    kind: 'subscription',
                    refId: String(sub.id),
                    title: stripLeadingEmoji(sub.name || 'Recurrente'),
                    subtitle: `${fmtShortDate(dueDate)} - Recurrente`,
                    amount: amt,
                    diffDays: diff,
                    icon: 'repeat',
                    actionLabel: 'Pagar'
                });
            }
        }
    });

    // 2. Tarjetas de crédito con ciclo pendiente real en los próximos 7 días
    (financeData.customAccounts || []).filter(a => a.category === 'credit_card' && a.paymentDay).forEach(card => {
        const bal = round2(snap.bals[card.id] || 0);
        const nextDue = getNextUnpaidLiabilityCycle(card, bal, startDay, 3);
        if (!nextDue || nextDue.diffDays > 7) return;

        const cleanName = stripLeadingEmoji(card.name);
        const cardTitle = /^(tc\b|tarjeta\b)/i.test(cleanName) ? cleanName : `TC ${cleanName}`;
        const cutNote = nextDue.cutDateObj ? ` (corte ${nextDue.cutDateObj.getDate()} ${getShortMonthLabel(nextDue.cutDateObj).toLowerCase()}.)` : '';
        items.push({
            uid: `card_${card.id}`,
            kind: 'card',
            refId: String(card.id),
            title: cardTitle,
            subtitle: `${fmtShortDate(nextDue.dueDate)} - Pago mín.${cutNote}`,
            amount: nextDue.amount,
            diffDays: nextDue.diffDays,
            icon: 'card',
            actionLabel: 'Abonar'
        });
    });

    // 3. Prestamos formales y acuerdos Le debo con fecha exacta
    (financeData.customAccounts || []).filter(a => a.category === 'debt' && (a.isInformalLoan || String(a.id || '').startsWith('InformalDebt_')) && a.informalDueDate).forEach(debt => {
        const bal = round2(snap.bals[debt.id] || 0);
        if (bal <= 0.01 || !/^\d{4}-\d{2}-\d{2}$/.test(String(debt.informalDueDate))) return;
        const [iy, im, id] = String(debt.informalDueDate).split('-').map(Number);
        if (!iy || !im || !id) return;
        const dueDate = new Date(iy, im - 1, id, 12, 0, 0);
        const diff = calcDiffDays(dueDate);
        if (diff >= -5 && diff <= 7) {
            items.push({
                uid: `infdebt_${debt.id}`,
                kind: 'debt',
                refId: String(debt.id),
                title: stripLeadingEmoji(debt.name),
                subtitle: `${fmtShortDate(dueDate)} - Acuerdo 0%`,
                amount: bal,
                diffDays: diff,
                icon: 'users',
                actionLabel: 'Abonar'
            });
        }
    });
    (financeData.customAccounts || []).filter(a => a.category === 'debt' && !a.payrollDeduction && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_') && a.paymentDay).forEach(debt => {
        const bal = round2(snap.bals[debt.id] || 0);
        const nextDue = getNextUnpaidLiabilityCycle(debt, bal, startDay, 3);
        if (!nextDue || nextDue.diffDays > 7) return;

        items.push({
            uid: `debt_${debt.id}`,
            kind: 'debt',
            refId: String(debt.id),
            title: stripLeadingEmoji(debt.name),
            subtitle: `${fmtShortDate(nextDue.dueDate)} - ${debt.debtType === 'revolving' ? 'Cupo rotativo' : 'Cuota'}`,
            amount: nextDue.amount,
            diffDays: nextDue.diffDays,
            icon: 'scale',
            actionLabel: 'Abonar'
        });
    });

    // 3B. Cuotas de manejo de cuentas de ahorros / corriente (-5 a +7 días)
    if (typeof evaluateAccountMgmtFeeCycle === 'function') {
        const nextMonthDate = new Date(startDay.getFullYear(), startDay.getMonth() + 1, 1);
        const monthsToCheck = [currMonthId, getMonthId(nextMonthDate)];
        (financeData.customAccounts || []).filter(a => isAccountMgmtFeeEligible(a) && a.hasMgmtFee).forEach(acc => {
            for (const mId of monthsToCheck) {
                const st = evaluateAccountMgmtFeeCycle(acc, mId, snap, startDay);
                if (!st.enabled || st.status !== 'pending' || !st.dueDate) continue;
                const diff = calcDiffDays(st.dueDate);
                if (diff >= -5 && diff <= 7) {
                    items.push({
                        uid: `accmgmt_${acc.id}_${mId}`,
                        kind: 'acc_mgmt_fee',
                        refId: String(acc.id),
                        monthId: mId,
                        title: `Manejo ${stripLeadingEmoji(acc.name)}`,
                        subtitle: `${fmtShortDate(st.dueDate)} - ${st.insufficientFunds ? 'Saldo insuficiente' : 'Cuota de manejo'}`,
                        amount: st.amount,
                        diffDays: diff,
                        icon: 'bank',
                        actionLabel: 'Cobrar'
                    });
                    break;
                }
            }
        });
    }

    // 4. Gastos programados (status === 'pending')
    (financeData.transactions || []).filter(t => !t.isDeleted && t.status === 'pending' && t.type === 'expense').forEach(tx => {
        const txDate = getTxEffectiveDateObj(tx, startDay);
        const diff = calcDiffDays(txDate);
        if (diff >= -5 && diff <= 7) {
            const amt = round2(tx.budgetedAmount || tx.amount || 0);
            if (amt > 0) {
                items.push({
                    uid: `pending_${tx.id}`,
                    kind: 'pending_tx',
                    refId: String(tx.id),
                    title: stripLeadingEmoji(tx.description || tx.category || 'Pago pendiente'),
                    subtitle: `${fmtShortDate(txDate)} - Programado`,
                    amount: amt,
                    diffDays: diff,
                    icon: 'clock',
                    actionLabel: 'Confirmar'
                });
            }
        }
    });

    items.sort((a, b) => a.diffDays - b.diffDays || b.amount - a.amount);
    const totalAmount = round2(items.reduce((s, it) => s + it.amount, 0));

    // Enriquecer cada compromiso con el saldo líquido proyectado tras cubrirlo (incluyendo nómina/ingresos intermedios)
    let runningLiq = 0;
    (financeData.customAccounts || []).forEach(a => {
        if (a.category === 'asset' && !String(a.id).startsWith('CxC_') && a.excludeFromLiquidity !== true) {
            runningLiq = round2(runningLiq + round2(snap.bals?.[a.id] || 0));
        }
    });

    const scheduledIncomesByDiff = {};
    if (typeof computeCashProjectionData === 'function') {
        const proj15 = computeCashProjectionData('15d');
        (proj15?.sortedDays || []).forEach(dg => {
            const dDiff = calcDiffDays(dg.dateObj);
            if (dDiff >= 0 && dDiff <= 7) {
                const dayInc = (dg.items || [])
                    .filter(ev => ev.type === 'income')
                    .reduce((s, ev) => round2(s + round2(ev.amount || 0)), 0);
                if (dayInc > 0) scheduledIncomesByDiff[dDiff] = dayInc;
            }
        });
    }

    let appliedIncUpToDiff = -1;
    items.forEach(it => {
        let affectsLiq = true;
        if (it.kind === 'subscription') {
            const sObj = (financeData.subscriptions || []).find(s => String(s.id) === String(it.refId));
            const sAcc = sObj ? getAccountObj(sObj.accountId) : null;
            affectsLiq = !sAcc || sAcc.category !== 'credit_card';
        } else if (it.kind === 'pending_tx') {
            const tObj = (financeData.transactions || []).find(t => String(t.id) === String(it.refId));
            const tAcc = tObj ? getAccountObj(tObj.account) : null;
            affectsLiq = !tAcc || tAcc.category !== 'credit_card';
        }

        const targetDiff = Math.max(0, it.diffDays);
        while (appliedIncUpToDiff < targetDiff) {
            appliedIncUpToDiff++;
            if (scheduledIncomesByDiff[appliedIncUpToDiff]) {
                runningLiq = round2(runningLiq + scheduledIncomesByDiff[appliedIncUpToDiff]);
            }
        }

        if (affectsLiq) {
            runningLiq = round2(runningLiq - round2(it.amount || 0));
        }
        it.affectsLiquidity = affectsLiq;
        it.projectedBalanceAfter = runningLiq;
    });

    return { items, totalAmount, count: items.length };
};

    const api = Object.freeze({
        computeDailyMarginUntilNextPayday,
        simulateFutureLiquidity,
        computeSafeToSpendToday,
        isTxFixedExpense,
        computeCalendarHeatmapData,
        getWeekStartDay,
        getCalendarColumnOffset,
        getWeekdayShortLabels,
        computeCalendarMonthMatrix,
        computeSavingsLadderAndPaces,
        computeCashProjectionData,
        calculateCompoundSavingsProjection,
        simulateSmartPurchase,
        computeUpcoming7DaysCommitments
    });

    Object.assign(globalThis, api);
    globalThis.LumenProyecciones = api;
})();