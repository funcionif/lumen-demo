// ============================================================
// JS/CREDITOS.JS — MOTOR DE PRÉSTAMOS, AMORTIZACIÓN Y ENDEUDAMIENTO
// Propósito único: amortización, fianzas, cuotas fijas, historial de deuda,
// capacidad de endeudamiento, planificador Avalancha/Bola de Nieve,
// simulador/comparador de ofertas y compra de cartera.
// ============================================================
(() => {
    'use strict';

// O. Simulador de Crédito y Evaluación de Capacidad Real
const simulateCreditLoan = ({
    principal = 0,
    periods = 12,
    rate = 0,
    rateType = 'annual',
    monthlyInsurance = 0,
    extraMonthly = 0
}) => {
    const amt = Math.max(0, round2(principal));
    const months = Math.max(1, Math.min(360, parseInt(periods, 10) || 12));
    const safeRate = Math.max(0, Math.min(100, parseFloat(rate) || 0));
    const safeIns = Math.max(0, round2(monthlyInsurance));
    const safeExtra = Math.max(0, round2(extraMonthly));

    const baseAmort = calculateAmortization(amt, months, safeRate, rateType);
    const baseMonthlyQuota = baseAmort.payment;
    const totalMonthlyQuota = amt > 0 ? round2(baseMonthlyQuota + safeIns) : 0;
    const totalInterest = baseAmort.totalInterest;
    const totalInsurance = amt > 0 ? round2(safeIns * months) : 0;
    const totalCost = round2(amt + totalInterest + totalInsurance);

    const monthlyRateDecimal = baseAmort.monthlyRate;
    const effectiveMonthlyRatePct = Math.round(monthlyRateDecimal * 1000000) / 10000;
    const effectiveAnnualRatePct = rateType === 'annual'
        ? safeRate
        : round2((Math.pow(1 + monthlyRateDecimal, 12) - 1) * 100);

    // Simulación con abono extra mensual (reducción de plazo)
    let accelMonths = months;
    let accelInterest = totalInterest;
    let savedInterest = 0;
    let savedMonths = 0;

    if (amt > 0 && safeExtra > 0) {
        let simBal = amt;
        let simInt = 0;
        let mCount = 0;
        const targetCapPay = round2(baseMonthlyQuota + safeExtra);

        while (simBal > 0 && mCount < 360) {
            mCount++;
            const intAmt = round2(simBal * monthlyRateDecimal);
            simInt = round2(simInt + intAmt);
            const capPay = Math.min(simBal, Math.max(0, round2(targetCapPay - intAmt)));
            if (capPay <= 0) break;
            simBal = round2(simBal - capPay);
        }

        if (simBal <= 0 && mCount <= months) {
            accelMonths = mCount;
            accelInterest = round2(simInt);
            savedInterest = Math.max(0, round2(totalInterest - accelInterest));
            savedMonths = Math.max(0, months - accelMonths);
        }
    }

    // Cruce con capacidad de endeudamiento y flujo libre real del usuario
    const currMonthId = getMonthId(currentDate);
    const cap = computeDetailedBorrowingCapacity(currMonthId);
    const newCommittedDebt = round2(cap.committedMonthly + totalMonthlyQuota);
    const newDebtBurdenPct = cap.baseIncome > 0 ? round2((newCommittedDebt / cap.baseIncome) * 100) : 0;
    const remainingSafeQuota = round2(cap.realSafeQuota - totalMonthlyQuota);
    const remainingFreeCashFlow = round2(cap.freeCashFlow - totalMonthlyQuota);

    // Monto máximo recomendado según cupo seguro disponible
    const availableForDebtService = Math.max(0, round2(cap.realSafeQuota - safeIns));
    let maxAffordablePrincipal = 0;
    if (availableForDebtService > 0) {
        if (monthlyRateDecimal > 0) {
            maxAffordablePrincipal = round2(availableForDebtService * ((1 - Math.pow(1 + monthlyRateDecimal, -months)) / monthlyRateDecimal));
        } else {
            maxAffordablePrincipal = round2(availableForDebtService * months);
        }
    }

    let viability = 'neutral';
    let viabilityTitle = 'Ingresa el monto y plazo para simular tu crédito';
    if (amt > 0) {
        if (cap.baseIncome <= 0) {
            viability = 'warn';
            viabilityTitle = 'Configura tu nómina o ingresos para validar tu capacidad de pago';
        } else if (remainingFreeCashFlow < 0) {
            viability = 'danger';
            viabilityTitle = 'Riesgo alto: esta cuota supera tu flujo libre mensual tras gastos fijos';
        } else if (remainingSafeQuota < 0) {
            viability = 'warn';
            viabilityTitle = `Precaución: supera tu tope saludable del ${cap.maxPct}%, aunque tu flujo libre alcanza`;
        } else {
            viability = 'good';
            viabilityTitle = 'Crédito viable: cabe dentro de tu capacidad saludable y flujo libre';
        }
    }

    const principalPct = totalCost > 0 ? Math.round((amt / totalCost) * 100) : 100;
    const extraCostPct = Math.max(0, 100 - principalPct);

    return {
        principal: amt,
        periods: months,
        rate: safeRate,
        rateType,
        monthlyInsurance: safeIns,
        extraMonthly: safeExtra,
        baseMonthlyQuota,
        totalMonthlyQuota,
        totalInterest,
        totalInsurance,
        totalCost,
        effectiveMonthlyRatePct,
        effectiveAnnualRatePct,
        schedule: baseAmort.schedule,
        accelMonths,
        accelInterest,
        savedInterest,
        savedMonths,
        principalPct,
        extraCostPct,
        cap,
        newCommittedDebt,
        newDebtBurdenPct,
        remainingSafeQuota,
        remainingFreeCashFlow,
        maxAffordablePrincipal,
        viability,
        viabilityTitle
    };
};

// P. Comparador de Ofertas de Crédito (Banco A vs. Banco B — Francés/Alemán + mes de cruce)
const compareCreditOffers = ({ principal = 0, offerA = {}, offerB = {} }) => {
    const amt = Math.max(0, round2(principal));

    const evaluateOffer = (rawOffer, fallbackName) => {
        const name = String(rawOffer.name || '').trim() || fallbackName;
        const periods = Math.max(1, Math.min(360, parseInt(rawOffer.periods, 10) || 12));
        const rate = Math.max(0, Math.min(150, parseFloat(rawOffer.rate) || 0));
        const rateType = rawOffer.rateType === 'monthly' ? 'monthly' : 'annual';
        const amortMethod = rawOffer.amortMethod === 'german' ? 'german' : 'french';
        const monthlyInsurance = Math.max(0, round2(rawOffer.monthlyInsurance));
        const upfrontFee = Math.max(0, round2(rawOffer.upfrontFee));

        const amort = calculateAmortization(amt, periods, rate, rateType, amortMethod);
        const firstRow = amort.schedule[0] || { payment: amort.payment };
        const lastRow = amort.schedule[amort.schedule.length - 1] || firstRow;
        const baseQuota = amortMethod === 'german' ? round2(firstRow.payment) : round2(amort.payment);
        const monthlyQuota = amt > 0 ? round2(baseQuota + monthlyInsurance) : 0;
        const lastMonthlyQuota = amt > 0 ? round2(round2(lastRow.payment) + monthlyInsurance) : 0;
        const totalInterest = amort.totalInterest;
        const totalInsurance = amt > 0 ? round2(monthlyInsurance * periods) : 0;
        const totalExtraCost = amt > 0 ? round2(totalInterest + totalInsurance + upfrontFee) : 0;
        const totalCost = amt > 0 ? round2(amt + totalExtraCost) : 0;

        const monthlyRateDecimal = amort.monthlyRate;
        const effectiveAnnualRatePct = rateType === 'annual'
            ? rate
            : round2((Math.pow(1 + monthlyRateDecimal, 12) - 1) * 100);

        const cumulativeSchedule = [];
        let accOut = upfrontFee;
        for (let i = 0; i < periods; i++) {
            const r = amort.schedule[i] || { payment: baseQuota };
            accOut = round2(accOut + round2(r.payment) + monthlyInsurance);
            cumulativeSchedule.push(accOut);
        }

        return {
            name,
            periods,
            rate,
            rateType,
            amortMethod,
            monthlyInsurance,
            upfrontFee,
            baseQuota,
            monthlyQuota,
            lastMonthlyQuota,
            totalInterest,
            totalInsurance,
            totalExtraCost,
            totalCost,
            effectiveAnnualRatePct,
            cumulativeSchedule
        };
    };

    const resA = evaluateOffer(offerA, 'Banco A');
    const resB = evaluateOffer(offerB, 'Banco B');

    if (amt <= 0) {
        return {
            valid: false, principal: 0, resA, resB, winner: null,
            totalSavings: 0, monthlyDiff: 0, higherQuotaWarning: false, crossoverMonth: 0
        };
    }

    const diffTotal = round2(resA.totalCost - resB.totalCost);
    let winner = 'tie';
    if (diffTotal < -1) winner = 'A';
    else if (diffTotal > 1) winner = 'B';

    const totalSavings = Math.abs(diffTotal);
    const monthlyDiff = Math.abs(round2(resA.monthlyQuota - resB.monthlyQuota));

    const higherQuotaWarning =
        (winner === 'A' && resA.monthlyQuota > resB.monthlyQuota + 1) ||
        (winner === 'B' && resB.monthlyQuota > resA.monthlyQuota + 1);

    // Mes de cruce: cuándo la oferta ganadora pasa a ser más económica en desembolso acumulado
    let crossoverMonth = 0;
    if (winner === 'A' || winner === 'B') {
        const winArr = winner === 'A' ? resA.cumulativeSchedule : resB.cumulativeSchedule;
        const losArr = winner === 'A' ? resB.cumulativeSchedule : resA.cumulativeSchedule;
        const winUpfront = winner === 'A' ? resA.upfrontFee : resB.upfrontFee;
        const losUpfront = winner === 'A' ? resB.upfrontFee : resA.upfrontFee;
        const maxM = Math.max(winArr.length, losArr.length);
        const startsBehind = (winUpfront > losUpfront + 1) || ((winArr[0] || 0) > (losArr[0] || 0) + 1);

        if (startsBehind) {
            for (let m = 1; m <= maxM; m++) {
                const wCum = winArr[Math.min(m, winArr.length) - 1] || 0;
                const lCum = losArr[Math.min(m, losArr.length) - 1] || 0;
                if (wCum <= lCum + 1) {
                    crossoverMonth = m;
                    break;
                }
            }
        }
    }

    return {
        valid: true,
        principal: amt,
        resA,
        resB,
        winner,
        totalSavings,
        monthlyDiff,
        higherQuotaWarning,
        crossoverMonth
    };
};

// G. Simulador de Planificador de Deudas (Avalancha / Bola de Nieve)
const computeDebtPlannerSimulation = ({ monthId, strategy = 'avalanche', extraMonthly = 0, primaMode = 'both' }) => {
    const snap = computeBalancesUpTo(monthId);
    const allPositiveDebts = financeData.customAccounts
        .filter(a => (a.category === 'debt' || a.category === 'credit_card') && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_') && snap.bals[a.id] > 0)
        .map(a => {
            const bal = round2(snap.bals[a.id]);
            let rate = 0, minPay = 0;
            if (a.category === 'debt') {
                rate = a.debtRateType === 'annual' ? (Math.pow(1 + (a.debtRate || 0) / 100, 1 / 12) - 1) * 100 : (a.debtRate || 0);
                const qInfo = getDebtMonthlyQuotaBreakdown(a, bal);
                if (a.debtType === 'revolving') {
                    const revSubWithFianza = round2((qInfo.subQuotas || 0) + (qInfo.subFianza || 0));
                    minPay = revSubWithFianza > 0
                        ? revSubWithFianza
                        : (round2(a.debtMonthlyPayment || 0) > 0 ? round2(a.debtMonthlyPayment) : round2(bal * 0.05));
                    if (rate <= 0 && qInfo.subPurchases.length > 0) {
                        const maxPurchRate = Math.max(...qInfo.subPurchases.map(p => p.rateType === 'annual' ? (Math.pow(1 + (p.rate || 0) / 100, 1 / 12) - 1) * 100 : (p.rate || 0)));
                        if (maxPurchRate > 0) rate = maxPurchRate;
                    }
                } else {
                    minPay = qInfo.totalQuota > 0
                        ? qInfo.totalQuota
                        : calculateAmortization(a.debtOriginal || bal, a.debtTotalQuotes || 1, rate, 'monthly').payment;
                }
            } else {
                const nominalCardRate = a.rateType === 'annual' ? (Math.pow(1 + (a.rate || 0) / 100, 1 / 12) - 1) * 100 : (a.rate || 0);
                const est = calculateCardMinPaymentEstimate(a, bal);
                const cardPurchases = getPendingCardPurchases(a.id);
                let interestBearingCap = 0;
                let weightedRateSum = 0;
                cardPurchases.forEach(p => {
                    if (!p.zeroInterest && (p.rate || 0) > 0 && p.remCapital > 0) {
                        const pMonthlyPct = p.rateType === 'annual'
                            ? (Math.pow(1 + p.rate / 100, 1 / 12) - 1) * 100
                            : p.rate;
                        interestBearingCap = round2(interestBearingCap + p.remCapital);
                        weightedRateSum += p.remCapital * pMonthlyPct;
                    }
                });
                if ((est.unallocatedDebt || 0) > 0 && nominalCardRate > 0) {
                    interestBearingCap = round2(interestBearingCap + est.unallocatedDebt);
                    weightedRateSum += est.unallocatedDebt * nominalCardRate;
                }
                rate = interestBearingCap > 0
                    ? round2((weightedRateSum / bal) * 100) / 100
                    : (cardPurchases.length > 0 ? 0 : nominalCardRate);
                a._simMarginalRate = interestBearingCap > 0
                    ? round2((weightedRateSum / interestBearingCap) * 100) / 100
                    : rate;
                const realCardServiceQuota = round2((est.deferredQuota || 0) + (est.initialQuotaApplied || 0));
                minPay = realCardServiceQuota > 0 ? realCardServiceQuota : round2(bal * 0.05);
            }
            const marginalRate = a.category === 'credit_card' ? (a._simMarginalRate ?? rate) : rate;
            delete a._simMarginalRate;
            const fixedFee = a.category === 'debt'
                ? round2(getDebtMonthlyQuotaBreakdown(a, bal).totalFixedFees || 0)
                : 0;
            return { id: a.id, name: stripLeadingEmoji(a.name), bal, rate, marginalRate, minPay, fixedFee };
        });

    const activeDebts = allPositiveDebts.filter(d => d.rate > 0);
    const excludedZeroRateDebts = allPositiveDebts.filter(d => d.rate <= 0);

    if (activeDebts.length === 0) {
        return { activeDebts, excludedZeroRateDebts, baseRes: null, optRes: null, interestSaved: 0, comparison: null };
    }

    let halfPrimaJun = 0, halfPrimaDec = 0;
    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    if (salCfg) {
        const lm = calculateLaborMetrics(salCfg, currentDate);
        halfPrimaJun = lm.halfPrimaJunNeta || lm.halfPrimaNeta || 0;
        halfPrimaDec = lm.halfPrimaDecNeta || lm.halfPrimaNeta || 0;
    }

    const [startY, startM] = monthId.split('-').map(Number);

    const simAmort = (debts, stratMode) => {
        const addExtra = stratMode !== 'minimum';
        const initialCount = debts.length;
        const initialTotalBal = round2(debts.reduce((s, d) => s + d.bal, 0));
        let simDebts = debts.map(d => ({ ...d }));
        const baseMonthlyPool = round2(simDebts.reduce((s, d) => s + d.minPay, 0));
        let monthIter = new Date(startY, startM - 1, 1);
        let totalInterest = 0, totalPureInterest = 0, totalFixedFees = 0, monthsCount = 0;
        let firstWinMonth = null, firstWinMonthStr = '', firstWinName = '';
        const schedule = [];
        let isUnpayable = false;

        const getEffRate = (d) => (d.marginalRate ?? d.rate) + (d.bal > 0 ? ((d.fixedFee || 0) / d.bal) * 100 : 0);

        while (simDebts.length > 0 && monthsCount < 360) {
            monthsCount++;
            const curMonthLabel = `${getShortMonthLabel(monthIter)} ${String(monthIter.getFullYear()).slice(-2)}`;
            let currentMonthExtra = addExtra ? extraMonthly : 0;
            if (addExtra) {
                const mStr = `${monthIter.getFullYear()}-${String(monthIter.getMonth() + 1).padStart(2, '0')}`;
                const monthExtrasSum = (financeData.plannerExtras || [])
                    .filter(e => e.month === mStr)
                    .reduce((s, e) => round2(s + round2(e.amount || 0)), 0);
                if (monthExtrasSum > 0) currentMonthExtra = round2(currentMonthExtra + monthExtrasSum);
                if (monthIter.getMonth() === 5 && (primaMode === 'both' || primaMode === 'june')) currentMonthExtra = round2(currentMonthExtra + halfPrimaJun);
                if (monthIter.getMonth() === 11 && (primaMode === 'both' || primaMode === 'december')) currentMonthExtra = round2(currentMonthExtra + halfPrimaDec);
            }

            let monthInterest = 0, monthTotalPay = 0;
            simDebts.forEach(d => {
                const int = round2(d.bal * (d.rate / 100));
                const fee = d.bal > 0 ? round2(d.fixedFee || 0) : 0;
                const nonCap = round2(int + fee);
                monthInterest = round2(monthInterest + nonCap);
                totalPureInterest = round2(totalPureInterest + int);
                totalFixedFees = round2(totalFixedFees + fee);
                totalInterest = round2(totalInterest + nonCap);
                d.bal = round2(d.bal + int);
            });

            const preMinFallback = [...simDebts].sort((a, b) =>
                stratMode === 'snowball'
                    ? (a.bal - b.bal || getEffRate(b) - getEffRate(a))
                    : (getEffRate(b) - getEffRate(a) || b.rate - a.rate || a.bal - b.bal)
            )[0] || null;

            simDebts.forEach(d => {
                const fee = round2(d.fixedFee || 0);
                const serviceMin = Math.max(0, round2(d.minPay - fee));
                const payCapAndInt = Math.min(d.bal, serviceMin > 0 ? serviceMin : d.minPay);
                d.bal = round2(d.bal - payCapAndInt);
                monthTotalPay = round2(monthTotalPay + payCapAndInt + (payCapAndInt > 0 ? fee : 0));
            });

            const freedPool = addExtra ? Math.max(0, round2(baseMonthlyPool - monthTotalPay)) : 0;
            let leftover = round2(freedPool + currentMonthExtra);

            const aliveAfterMin = simDebts.filter(d => d.bal > 0);
            const closedSoFar = initialCount - aliveAfterMin.length;
            let focusDebtObj = preMinFallback;
            let focusDebtName = preMinFallback ? preMinFallback.name : 'Liberado';

            if (addExtra && aliveAfterMin.length > 0) {
                const byRate = [...aliveAfterMin].sort((a, b) => getEffRate(b) - getEffRate(a) || b.rate - a.rate || a.bal - b.bal);
                const byBal = [...aliveAfterMin].sort((a, b) => a.bal - b.bal || getEffRate(b) - getEffRate(a));

                if (stratMode === 'avalanche') {
                    focusDebtObj = byRate[0];
                    focusDebtName = focusDebtObj.name;
                    if (leftover > 0) {
                        for (const target of byRate) {
                            const extraPay = Math.min(target.bal, leftover);
                            target.bal = round2(target.bal - extraPay);
                            monthTotalPay = round2(monthTotalPay + extraPay);
                            leftover = round2(leftover - extraPay);
                            if (leftover <= 0) break;
                        }
                    }
                } else if (stratMode === 'snowball') {
                    focusDebtObj = byBal[0];
                    focusDebtName = focusDebtObj.name;
                    if (leftover > 0) {
                        for (const target of byBal) {
                            const extraPay = Math.min(target.bal, leftover);
                            target.bal = round2(target.bal - extraPay);
                            monthTotalPay = round2(monthTotalPay + extraPay);
                            leftover = round2(leftover - extraPay);
                            if (leftover <= 0) break;
                        }
                    }
                } else {
                    // Estrategia Híbrida: 1.ª victoria rápida con desvío mínimo (solo mientras closedSoFar === 0) y luego 100% Avalancha
                    const quickTarget = byBal[0];
                    const canSeekQuickWin = closedSoFar === 0
                        && aliveAfterMin.length >= 2
                        && quickTarget.id !== byRate[0].id
                        && quickTarget.bal <= round2(initialTotalBal * 0.45);

                    if (canSeekQuickWin) {
                        const useFullQuickAttack = initialCount >= 3 || quickTarget.bal <= leftover;
                        if (useFullQuickAttack) {
                            const order = [quickTarget, ...byRate.filter(d => d.id !== quickTarget.id)];
                            focusDebtObj = quickTarget;
                            focusDebtName = leftover > quickTarget.bal && byRate[0]
                                ? `${quickTarget.name} → ${byRate[0].name}`
                                : quickTarget.name;
                            if (leftover > 0) {
                                for (const target of order) {
                                    const extraPay = Math.min(target.bal, leftover);
                                    target.bal = round2(target.bal - extraPay);
                                    monthTotalPay = round2(monthTotalPay + extraPay);
                                    leftover = round2(leftover - extraPay);
                                    if (leftover <= 0) break;
                                }
                            }
                        } else if (leftover > 0) {
                            focusDebtObj = quickTarget;
                            focusDebtName = `${quickTarget.name} + ${byRate[0].name}`;
                            const halfToQuick = Math.min(quickTarget.bal, round2(leftover * 0.5));
                            quickTarget.bal = round2(quickTarget.bal - halfToQuick);
                            monthTotalPay = round2(monthTotalPay + halfToQuick);
                            leftover = round2(leftover - halfToQuick);
                            for (const target of byRate) {
                                if (target.bal > 0 && leftover > 0) {
                                    const extraPay = Math.min(target.bal, leftover);
                                    target.bal = round2(target.bal - extraPay);
                                    monthTotalPay = round2(monthTotalPay + extraPay);
                                    leftover = round2(leftover - extraPay);
                                    if (leftover <= 0) break;
                                }
                            }
                        } else {
                            focusDebtObj = byRate[0];
                            focusDebtName = focusDebtObj.name;
                        }
                    } else {
                        focusDebtObj = byRate[0];
                        focusDebtName = focusDebtObj.name;
                        if (leftover > 0) {
                            for (const target of byRate) {
                                const extraPay = Math.min(target.bal, leftover);
                                target.bal = round2(target.bal - extraPay);
                                monthTotalPay = round2(monthTotalPay + extraPay);
                                leftover = round2(leftover - extraPay);
                                if (leftover <= 0) break;
                            }
                        }
                    }
                }
            }

            if (firstWinMonth === null) {
                const justClosed = simDebts.filter(d => d.bal <= 0);
                if (justClosed.length > 0) {
                    firstWinMonth = monthsCount;
                    firstWinMonthStr = curMonthLabel;
                    firstWinName = justClosed[0].name;
                }
            }

            const focusRemainingBalance = focusDebtObj ? round2(focusDebtObj.bal) : 0;
            simDebts = simDebts.filter(d => d.bal > 0);
            const currentTotalBalance = round2(simDebts.reduce((s, d) => s + d.bal, 0));

            if (!addExtra && monthsCount === 12 && monthTotalPay <= monthInterest) {
                isUnpayable = true;
                break;
            }

            if (addExtra && monthsCount <= 36) {
                schedule.push({
                    monthStr: curMonthLabel,
                    targetName: focusDebtName,
                    pay: monthTotalPay,
                    int: monthInterest,
                    focusRem: focusRemainingBalance,
                    rem: currentTotalBalance
                });
            }
            monthIter.setMonth(monthIter.getMonth() + 1);
        }

        if (monthsCount >= 360 && simDebts.length > 0) isUnpayable = true;
        return {
            months: monthsCount,
            interest: totalInterest,
            pureInterest: totalPureInterest,
            fixedFees: totalFixedFees,
            firstWinMonth,
            firstWinMonthStr,
            firstWinName,
            schedule,
            freedomDate: monthIter,
            isUnpayable
        };
    };

    const safeStrategy = (strategy === 'snowball' || strategy === 'hybrid') ? strategy : 'avalanche';
    const baseRes = simAmort(activeDebts, 'minimum');
    const avalancheRes = simAmort(activeDebts, 'avalanche');
    const hybridRes = simAmort(activeDebts, 'hybrid');
    const snowballRes = simAmort(activeDebts, 'snowball');

    const strategyMap = {
        avalanche: avalancheRes,
        hybrid: hybridRes,
        snowball: snowballRes
    };
    const optRes = strategyMap[safeStrategy];
    const interestSaved = (baseRes.isUnpayable || optRes.isUnpayable)
        ? 0
        : Math.max(0, round2(baseRes.interest - optRes.interest));

    const payableCosts = [avalancheRes, hybridRes, snowballRes].filter(r => !r.isUnpayable).map(r => r.interest);
    const minStrategyCost = payableCosts.length > 0 ? Math.min(...payableCosts) : 0;

    const buildCompEntry = (key, label, res) => ({
        key,
        label,
        months: res.months,
        isUnpayable: !!res.isUnpayable,
        monthsSaved: (baseRes.isUnpayable || res.isUnpayable) ? 0 : Math.max(0, baseRes.months - res.months),
        interest: res.interest,
        pureInterest: res.pureInterest,
        fixedFees: res.fixedFees,
        totalSaved: (baseRes.isUnpayable || res.isUnpayable) ? 0 : Math.max(0, round2(baseRes.interest - res.interest)),
        motivationCost: res.isUnpayable ? 0 : Math.max(0, round2(res.interest - minStrategyCost)),
        firstWinMonth: res.firstWinMonth,
        firstWinMonthStr: res.firstWinMonthStr,
        firstWinName: res.firstWinName,
        freedomDate: res.freedomDate
    });

    const comparison = {
        avalanche: buildCompEntry('avalanche', 'Avalancha', avalancheRes),
        hybrid: buildCompEntry('hybrid', 'Híbrida', hybridRes),
        snowball: buildCompEntry('snowball', 'Bola Nieve', snowballRes),
        minStrategyCost,
        hasMultipleDebts: activeDebts.length > 1,
        areAllIdentical:
            Math.abs(avalancheRes.interest - snowballRes.interest) < 1 &&
            Math.abs(avalancheRes.interest - hybridRes.interest) < 1 &&
            avalancheRes.months === snowballRes.months &&
            avalancheRes.months === hybridRes.months &&
            avalancheRes.firstWinMonth === snowballRes.firstWinMonth
    };

    return { activeDebts, excludedZeroRateDebts, baseRes, optRes, interestSaved, comparison };
};

// I. Capacidad de Endeudamiento Detallada con Gastos Fijos y Flujo Libre
const computeDetailedBorrowingCapacity = (monthId) => {
    const cap = calculateBorrowingCapacity(monthId);
    const [yStr, mStr] = monthId.split('-');
    const year = parseInt(yStr, 10) || currentDate.getFullYear();
    const mIdx = Math.max(0, Math.min(11, parseInt(mStr, 10) - 1));

    let totalFixedExpenses = 0;
    (financeData.categories.expense || []).forEach(c => {
        if (c.isArchived) return;
        if (c.isFixed) {
            totalFixedExpenses = round2(totalFixedExpenses + (getCategoryLimitForMonth(c, mIdx, year) || 0));
        } else if (c.subcategories) {
            c.subcategories.forEach(sub => {
                if (!sub.isArchived && sub.isFixed) {
                    const subLim = getCategoryBudgetStatus(c, sub, mIdx, year).currentLimit;
                    totalFixedExpenses = round2(totalFixedExpenses + subLim);
                }
            });
        }
    });

    const healthyDebtLimit = round2((cap.baseIncome * cap.maxPct) / 100);
    const freeCashFlow = round2(cap.baseIncome - totalFixedExpenses - cap.committedMonthly);
    const mathAvailableDebt = round2(healthyDebtLimit - cap.committedMonthly);
    const realSafeQuota = Math.max(0, Math.min(mathAvailableDebt, freeCashFlow));
    const isDeficit = freeCashFlow < 0 || mathAvailableDebt < 0;
    const visualQuota = isDeficit ? Math.min(mathAvailableDebt, freeCashFlow) : realSafeQuota;

    return {
        ...cap,
        totalFixedExpenses,
        healthyDebtLimit,
        freeCashFlow,
        mathAvailableDebt,
        realSafeQuota,
        isDeficit,
        visualQuota,
        loan24: realSafeQuota > 0 ? round2(realSafeQuota * ((1 - Math.pow(1.015, -24)) / 0.015)) : 0,
        loan36: realSafeQuota > 0 ? round2(realSafeQuota * ((1 - Math.pow(1.015, -36)) / 0.015)) : 0
    };
};

const computeDebtContributionsLedger = (debtId) => {
    const emptyOut = (status = 'empty') => ({
        status,
        debtId: String(debtId || ''),
        recordedPrincipalPaid: 0,
        recordedInterestPaid: 0,
        recordedExtraFeesPaid: 0,
        recordedTotalPaid: 0,
        estimatedPreAppInterestPaid: 0,
        preAppQuotesCount: 0,
        totalInterestPaidToDate: 0,
        entriesCount: 0,
        entries: []
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !debtId) {
        return emptyOut('locked');
    }

    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(debtId));
    if (!acc || acc.category !== 'debt') {
        return emptyOut('not_found');
    }

    const cleanDebtName = stripLeadingEmoji(acc.name || '').trim();
    const escapedDebtRegex = cleanDebtName
        ? new RegExp(`\\(${cleanDebtName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)`, 'i')
        : null;

    const allClosed = (financeData.transactions || []).filter(t => t && !t.isDeleted && !t.isAdjustment && isTxClosed(t));

    // 1. Pagos de capital por transferencia directa al préstamo o por nómina (libranza)
    const transferMap = new Map();
    const consumedAuxTxIds = new Set();
    let regularInstallmentCountInApp = 0;
    const restructuredSinceTs = Number(acc.restructuredSinceTs || 0);

    allClosed.forEach(t => {
        if (t.type === 'transfer' && String(t.toAccount) === String(debtId)) {
            const pAmt = round2(t.amount || 0);
            if (pAmt <= 0) return;
            const srcObj = getAccountObj(t.account);
            const isExtra = t.paymentMode === 'extraordinary' || t.paymentMode === 'full_payoff';
            const isBridge = String(t.account || '').startsWith('CxC_');
            const isPayrollDirect = String(t.account || '') === '__PAYROLL_DEDUCTION__';
            if (!isExtra && !(restructuredSinceTs > 0 && (Number(t.id) || 0) <= restructuredSinceTs)) {
                regularInstallmentCountInApp++;
            }

            transferMap.set(String(t.id), {
                id: String(t.id),
                sortTs: Number(t.id) || 0,
                dateLabel: String(t.date || '').split(',')[0] || t.monthId || '',
                monthId: getTxMonthId(t),
                principal: pAmt,
                interest: 0,
                extraFees: 0,
                sourceName: isPayrollDirect ? 'Descuento N\u00F3mina' : stripLeadingEmoji(srcObj?.name || 'Cuenta'),
                isExtraordinary: isExtra,
                isBridgePay: isBridge,
                isLibranza: isPayrollDirect
            });
        } else if (t.type === 'income' && Array.isArray(t.linkedLibranzas)) {
            t.linkedLibranzas.forEach((lib, idx) => {
                if (String(lib?.debtId || lib?.id || lib?.accountId || '') !== String(debtId)) return;
                if (lib.txId) consumedAuxTxIds.add(String(lib.txId));
                if (lib.intTxId) consumedAuxTxIds.add(String(lib.intTxId));
                if (lib.feeTxId) consumedAuxTxIds.add(String(lib.feeTxId));
                const libCap = round2(lib.principal ?? lib.amount ?? 0);
                const libInt = round2(lib.interest || 0);
                const libFees = round2(lib.extraFees || 0);
                if (libCap <= 0 && libInt <= 0 && libFees <= 0) return;
                if ((lib.quoteStep ?? 1) > 0 && !(restructuredSinceTs > 0 && (Number(t.id) || 0) <= restructuredSinceTs)) {
                    regularInstallmentCountInApp = round2(regularInstallmentCountInApp + (Number(lib.quoteStep) || 1));
                }
                transferMap.set(`lib_${t.id}_${idx}`, {
                    id: `lib_${t.id}_${idx}`,
                    sortTs: (Number(t.id) || 0) + idx,
                    dateLabel: String(t.date || '').split(',')[0] || t.monthId || '',
                    monthId: getTxMonthId(t),
                    principal: libCap,
                    interest: libInt,
                    extraFees: libFees,
                    sourceName: 'Descuento Nómina',
                    isExtraordinary: false,
                    isBridgePay: false,
                    isLibranza: true
                });
            });
        }
    });

    // 2. Asociar intereses y seguros/cargos vinculados a cada abono (o registrados sueltos para este préstamo)
    allClosed.forEach(t => {
        if (t.type !== 'expense') return;
        const amt = round2(t.amount || 0);
        if (amt <= 0) return;

        const linkedKey = t.linkedToTransfer ? String(t.linkedToTransfer) : '';
        if (linkedKey && transferMap.has(linkedKey)) {
            const entry = transferMap.get(linkedKey);
            const cleanDesc = stripLeadingEmoji(t.description || '');
            if (t.isInterestCharge || /^Intereses\b/i.test(cleanDesc)) {
                entry.interest = round2(entry.interest + amt);
            } else {
                entry.extraFees = round2(entry.extraFees + amt);
            }
            consumedAuxTxIds.add(String(t.id));
            return;
        }

        if (consumedAuxTxIds.has(String(t.id)) || !escapedDebtRegex) return;
        const cleanDesc = stripLeadingEmoji(t.description || '');
        if (!escapedDebtRegex.test(cleanDesc)) return;
        const isInt = Boolean(t.isInterestCharge || /^Intereses\b/i.test(cleanDesc));
        const isFinCat = /cuotas\s*\/\s*intereses|financiero|bancari/i.test(stripLeadingEmoji(t.category || ''));
        if (!isInt && !isFinCat) return;

        transferMap.set(`aux_${t.id}`, {
            id: String(t.id),
            sortTs: Number(t.id) || 0,
            dateLabel: String(t.date || '').split(',')[0] || t.monthId || '',
            monthId: getTxMonthId(t),
            principal: 0,
            interest: isInt ? amt : 0,
            extraFees: isInt ? 0 : amt,
            sourceName: stripLeadingEmoji(getAccountObj(t.account)?.name || 'Cuenta'),
            isExtraordinary: false,
            isBridgePay: false,
            isLibranza: false
        });
    });

    const entries = Array.from(transferMap.values())
        .map(e => ({
            ...e,
            total: round2(e.principal + e.interest + e.extraFees)
        }))
        .sort((a, b) => b.sortTs - a.sortTs);

    let recordedPrincipalPaid = 0;
    let recordedInterestPaid = 0;
    let recordedExtraFeesPaid = 0;

    entries.forEach(e => {
        recordedPrincipalPaid = round2(recordedPrincipalPaid + e.principal);
        recordedInterestPaid = round2(recordedInterestPaid + e.interest);
        recordedExtraFeesPaid = round2(recordedExtraFeesPaid + e.extraFees);
    });

    // 3. Si el crédito fijo ya traía cuotas pagadas antes de entrar a Lumen, estimar esos aportes previos con amortización francesa
    let estimatedPreAppInterestPaid = 0;
    let estimatedPreAppFeesPaid = 0;
    let preAppQuotesCount = 0;
    const preAppEntries = [];
    if (Array.isArray(acc.archivedPreAppEntries) && acc.archivedPreAppEntries.length > 0) {
        acc.archivedPreAppEntries.forEach(ae => {
            if (!ae) return;
            estimatedPreAppInterestPaid = round2(estimatedPreAppInterestPaid + round2(ae.interest || 0));
            estimatedPreAppFeesPaid = round2(estimatedPreAppFeesPaid + round2(ae.extraFees || 0));
            preAppEntries.push({ ...ae });
        });
    }
    if (acc.debtType !== 'revolving') {
        const totalQuotes = Math.max(1, parseInt(acc.debtTotalQuotes, 10) || 1);
        const paidQuotes = Math.max(0, round2(Number(acc.debtPaidQuotes) || 0));
        const origDebt = round2(acc.debtOriginal || 0);
        const rate = parseRateInput(acc.debtRate || 0);
        const rateType = acc.debtRateType || 'monthly';

        preAppQuotesCount = Math.max(0, Math.round(paidQuotes - regularInstallmentCountInApp));
        if (preAppQuotesCount > 0 && origDebt > 0 && typeof calculateAmortization === 'function') {
            const fullAmort = calculateAmortization(origDebt, totalQuotes, rate, rateType);
            const feeInfo = resolveDebtMonthlyFixedFees(acc, fullAmort.payment);
            const fixedFeePerMonth = feeInfo.fixedFees;
            const sliceCount = Math.min(preAppQuotesCount, fullAmort.schedule.length);

            for (let i = 0; i < sliceCount; i++) {
                const row = fullAmort.schedule[i];
                if (!row) continue;
                const rowCap = round2(row.principal || 0);
                const rowInt = round2(row.interest || 0);
                estimatedPreAppInterestPaid = round2(estimatedPreAppInterestPaid + rowInt);
                estimatedPreAppFeesPaid = round2(estimatedPreAppFeesPaid + fixedFeePerMonth);
                preAppEntries.push({
                    id: `preapp_${acc.id}_${i + 1}`,
                    sortTs: i + 1,
                    dateLabel: `Cuota #${i + 1}`,
                    monthId: '',
                    principal: rowCap,
                    interest: rowInt,
                    extraFees: fixedFeePerMonth,
                    total: round2(rowCap + rowInt + fixedFeePerMonth),
                    sourceName: 'Previo a Lumen',
                    isExtraordinary: false,
                    isBridgePay: false,
                    isLibranza: false,
                    isPreAppEstimate: true
                });
            }
        }
    }

    preAppEntries.reverse();
    const combinedEntries = [...entries, ...preAppEntries];
    const recordedTotalPaid = round2(recordedPrincipalPaid + recordedInterestPaid + recordedExtraFeesPaid);
    const totalInterestPaidToDate = round2(recordedInterestPaid + estimatedPreAppInterestPaid);
    const totalFeesPaidToDate = round2(recordedExtraFeesPaid + estimatedPreAppFeesPaid);

    return {
        status: 'ready',
        debtId: String(acc.id),
        recordedPrincipalPaid,
        recordedInterestPaid,
        recordedExtraFeesPaid,
        recordedTotalPaid,
        estimatedPreAppInterestPaid,
        estimatedPreAppFeesPaid,
        preAppQuotesCount,
        totalInterestPaidToDate,
        totalFeesPaidToDate,
        entriesCount: combinedEntries.length,
        entries: combinedEntries
    };
};

// Calcula cuánto de la cuota actual de una tarjeta/deuda lo paga directamente un tercero (con ventana segura > 2 días)
const getDirectBridgeReliefForLiability = (liabilityId, snap = null, refDate = currentDate, { enforceSafeWindow = true } = {}) => {
    const liabIdStr = String(liabilityId || '');
    if (!liabIdStr) return 0;
    const effSnap = snap || computeBalancesUpTo(getMonthId(refDate));
    let relief = 0;

    (financeData.customAccounts || []).forEach(cxcAcc => {
        if (!String(cxcAcc?.id || '').startsWith('CxC_')) return;
        const cxcBal = round2(effSnap.bals?.[cxcAcc.id] || 0);
        if (cxcBal <= 0.01) return;
        const bSnap = getCxcBridgeQuotaSnapshot(cxcAcc.id, null, refDate);
        if (!bSnap.hasActiveBridge) return;

        bSnap.items.forEach(it => {
            if (it.liabilityId !== liabIdStr) return;
            if (enforceSafeWindow) {
                if (it.repaymentMode !== 'direct_to_lender') return;
                // Escudo DataCrédito: si faltan 2 días o menos (o venció) y sigue sin pagarse, se retira el alivio para proteger tu caja
                if (it.diffDaysToPay !== null && it.diffDaysToPay <= 2) return;
            }
            // Si tú asumiste los intereses (waiveInterest en TC), el tercero solo alivia el capital (tú sigues cubriendo el interés)
            relief = round2(relief + it.suggestedCollectTotal);
        });
    });

    return relief;
};
globalThis.getDirectBridgeReliefForLiability = getDirectBridgeReliefForLiability;

const getCommittedMonthlyDebtQuotas = (snap, { onlyUnpaidCurrentMonth = false, refDate = currentDate, applyDirectBridgeRelief = false } = {}) => {
    let committedMonthly = 0;
    const refMonthId = getMonthId(refDate);
    const maxDaysM = new Date(refDate.getFullYear(), refDate.getMonth() + 1, 0).getDate();

    // Solo sumar deudas que NO sean libranzas (las libranzas ya se restan del salario neto)
    financeData.customAccounts.filter(a => a.category === 'debt' && !a.payrollDeduction).forEach(d => {
        const bal = Math.max(0, round2(snap.bals[d.id] || 0));
        if (bal <= 0) return;
        /* === AUDIT R90: INFORMAL LOANS ISOLATION === */
        if (d.isInformalLoan || String(d.id || '').startsWith('InformalDebt_')) {
            if (!onlyUnpaidCurrentMonth) return;
            const dueIso = String(d.informalDueDate || '').trim();
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dueIso) || dueIso.slice(0, 7) > refMonthId) return;
            committedMonthly = round2(committedMonthly + bal);
            return;
        }

        const directRelief = applyDirectBridgeRelief
            ? getDirectBridgeReliefForLiability(d.id, snap, refDate, { enforceSafeWindow: true })
            : 0;

        if (onlyUnpaidCurrentMonth) {
            if (d.paymentDay) {
                const dueThisM = new Date(refDate.getFullYear(), refDate.getMonth(), Math.min(d.paymentDay, maxDaysM), 12, 0, 0);
                const st = getLiabilityDueCycleState(d, bal, dueThisM, refDate);
                committedMonthly = round2(committedMonthly + Math.max(0, round2(st.remainingQuota - directRelief)));
                return;
            }
            const paidThisMonth = isLiabilityCycleMarkedSettled(d, refDate) || (financeData.transactions || []).some(t =>
                !t.isDeleted && isTxClosed(t) && t.paymentMode !== 'extraordinary' && getTxMonthId(t) === refMonthId && t.type === 'transfer' && t.toAccount === d.id
            );
            if (paidThisMonth) return;
        }

        const qInfo = getDebtMonthlyQuotaBreakdown(d, bal);
        committedMonthly = round2(committedMonthly + Math.max(0, round2(qInfo.totalQuota - directRelief)));
    });

    financeData.customAccounts.filter(a => a.category === 'credit_card').forEach(c => {
        const bal = Math.max(0, round2(snap.bals[c.id] || 0));
        if (bal <= 0) return;

        const directRelief = applyDirectBridgeRelief
            ? getDirectBridgeReliefForLiability(c.id, snap, refDate, { enforceSafeWindow: true })
            : 0;

        if (onlyUnpaidCurrentMonth) {
            const pDay = Math.max(1, Math.min(31, parseInt(c.paymentDay, 10) || 30));
            const dueThisM = new Date(refDate.getFullYear(), refDate.getMonth(), Math.min(pDay, maxDaysM), 12, 0, 0);
            const stThisM = getLiabilityDueCycleState(c, bal, dueThisM, refDate);
            if (!stThisM.isPaid && stThisM.remainingQuota > 0) {
                committedMonthly = round2(committedMonthly + Math.max(0, round2(stThisM.remainingQuota - directRelief)));
            } else if (dueThisM.getDate() < refDate.getDate()) {
                const nextCycle = getCardActivePayCycle(c, refDate);
                if (nextCycle && nextCycle.isBilledStatementOpen) {
                    const stNext = getLiabilityDueCycleState(c, bal, nextCycle.activePayDate, refDate);
                    committedMonthly = round2(committedMonthly + Math.max(0, round2(stNext.remainingQuota - directRelief)));
                }
            }
            return;
        }

        const est = calculateCardMinPaymentEstimate(c, bal, refDate);
        if (est.totalMinPayment > 0) {
            committedMonthly = round2(committedMonthly + Math.max(0, round2(est.totalMinPayment - directRelief)));
        }
    });

    return committedMonthly;
};

const calculateBorrowingCapacity = (monthId, customMaxPct = null) => {
    const snap = computeBalancesUpTo(monthId);
    const maxPct = customMaxPct !== null ? customMaxPct : (financeData.healthGoals?.debt || 30);

    let baseIncome = 0;
    let incomeSource = 'Mes actual';
    let libranzaDebtMonthly = 0;
    const cfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    if (cfg) {
        const metrics = calculateLaborMetrics(cfg, currentDate);
        if (metrics.grossNet > 0) {
            baseIncome = metrics.grossNet;
            libranzaDebtMonthly = round2(metrics.payrollDebtDeductions || 0);
            incomeSource = 'Nómina neta';
        }
    }
    if (baseIncome <= 0) {
        baseIncome = getMonthlyFlow(monthId, false).inc;
    }

    const committedMonthly = round2(getCommittedMonthlyDebtQuotas(snap) + libranzaDebtMonthly);
    let thirdPartyBackedMonthly = 0;
    (financeData.customAccounts || []).forEach(a => {
        if (isLiabilityCategory(a.category) && round2(snap.bals[a.id] || 0) > 0) {
            thirdPartyBackedMonthly = round2(thirdPartyBackedMonthly + getDirectBridgeReliefForLiability(a.id, snap, currentDate, { enforceSafeWindow: false }));
        }
    });
    thirdPartyBackedMonthly = Math.min(committedMonthly, thirdPartyBackedMonthly);

    const maxMonthlyCapacity = round2(baseIncome * (maxPct / 100));
    const availableMonthlyCapacity = round2(maxMonthlyCapacity - committedMonthly);
    const usedPct = baseIncome > 0 ? round2((committedMonthly / baseIncome) * 100) : 0;

    const refRate = 0.015;
    const calcMaxPrincipal = (months) => {
        if (availableMonthlyCapacity <= 0) return 0;
        return round2(availableMonthlyCapacity * ((1 - Math.pow(1 + refRate, -months)) / refRate));
    };

    return {
        baseIncome, incomeSource, maxPct, usedPct, maxMonthlyCapacity,
        committedMonthly, thirdPartyBackedMonthly, availableMonthlyCapacity,
        estLoan24m: calcMaxPrincipal(24), estLoan36m: calcMaxPrincipal(36)
    };
};

const resolveDebtMonthlyFixedFees = (debtAcc, precomputedPurePayment = null) => {
    if (!debtAcc || debtAcc.category !== 'debt' || debtAcc.debtType === 'revolving' || debtAcc.debtType === 'education') {
        return { fixedFees: 0, isAutoInferred: false, purePayment: round2(precomputedPurePayment || 0) };
    }

    const orig = round2(debtAcc.debtOriginal || 0);
    const totalQuotes = Math.max(1, parseInt(debtAcc.debtTotalQuotes, 10) || 1);
    const rateVal = parseRateInput(debtAcc.debtRate || 0);
    const rateType = debtAcc.debtRateType || 'monthly';
    const purePay = (precomputedPurePayment !== null && precomputedPurePayment > 0)
        ? round2(precomputedPurePayment)
        : (orig > 0 ? calculateAmortization(orig, totalQuotes, rateVal, rateType).payment : 0);

    if (debtAcc.debtMonthlyFixedFees !== undefined && debtAcc.debtMonthlyFixedFees !== null && debtAcc.debtMonthlyFixedFees !== '') {
        return {
            fixedFees: Math.max(0, round2(debtAcc.debtMonthlyFixedFees)),
            isAutoInferred: false,
            purePayment: purePay
        };
    }

    const cfgQuota = round2(debtAcc.debtMonthlyPayment || 0);
    if (cfgQuota > 0 && purePay > 0 && rateVal > 0 && !debtAcc.hasReducedQuotaExtra && (cfgQuota - purePay) >= 500) {
        return {
            fixedFees: round2(cfgQuota - purePay),
            isAutoInferred: true,
            purePayment: purePay
        };
    }

    return { fixedFees: 0, isAutoInferred: false, purePayment: purePay };
};

/* === FIX R92: STABLE BIWEEKLY LIBRANZA DEBT QUOTA === */
const getDebtMonthlyQuotaBreakdown = (debtAcc, currentBal, opts = null) => {
    const bal = Math.max(0, round2(currentBal || 0));
    if (!debtAcc) {
        return {
            bal: 0, baseBal: 0, baseQuota: 0, basePrincipal: 0, baseInterest: 0, baseFixedFees: 0,
            subPurchases: [], subQuotas: 0, subCapital: 0, subPrincipal: 0, subInterest: 0, subFianza: 0,
            totalFixedFees: 0, totalQuota: 0, totalPrincipal: 0, totalInterest: 0
        };
    }

    const refDt = (opts?.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime())) ? opts.refDate : currentDate;
    const refMonthId = (opts?.monthId && /^\d{4}-\d{2}$/.test(String(opts.monthId)))
        ? String(opts.monthId)
        : (typeof getMonthId === 'function' ? getMonthId(refDt) : '');

    const subPurchases = getPendingRevolvingPurchases(debtAcc.id, null, refDt);
    let subQuotas = round2(subPurchases.reduce((s, p) => s + p.nextQuota, 0));
    const subCapital = round2(subPurchases.reduce((s, p) => s + p.remCapital, 0));
    let subPrincipal = round2(subPurchases.reduce((s, p) => s + p.nextPrincipal, 0));
    let subInterest = round2(subPurchases.reduce((s, p) => s + p.nextInterest, 0));
    const subFianza = round2(subPurchases.reduce((s, p) => s + round2(p.nextFianza || 0), 0));

    if (debtAcc.payrollDeduction && opts?.useRawCurrentBalance !== true && refMonthId && subPurchases.length > 0 && Array.isArray(financeData?.transactions)) {
        const subPaidCapByTx = new Map();
        const subPaidIntByTx = new Map();
        financeData.transactions.forEach((tx) => {
            if (!tx || tx.isDeleted || !isTxClosed(tx) || getTxMonthId(tx) !== refMonthId || !Array.isArray(tx.linkedLibranzas)) return;
            tx.linkedLibranzas.forEach((lib) => {
                if (String(lib?.debtId || '') !== String(debtAcc.id)) return;
                if (lib.targetTxId) {
                    const k = String(lib.targetTxId);
                    subPaidCapByTx.set(k, round2((subPaidCapByTx.get(k) || 0) + round2(lib.principal || 0)));
                    subPaidIntByTx.set(k, round2((subPaidIntByTx.get(k) || 0) + round2(lib.interest || 0)));
                }
            });
        });
        if (subPaidCapByTx.size > 0) {
            subPrincipal = 0;
            subInterest = 0;
            subQuotas = 0;
            subPurchases.forEach((p) => {
                const k = String(p.tx?.id || '');
                const paidCapM = subPaidCapByTx.get(k) || 0;
                const paidIntM = subPaidIntByTx.get(k) || 0;
                if (paidCapM > 0) {
                    const startCapM = round2(p.remCapital + paidCapM);
                    const mRateP = p.zeroInterest || !(p.rate > 0)
                        ? 0
                        : (p.rateType === 'annual' ? (Math.pow(1 + p.rate / 100, 1 / 12) - 1) : (p.rate / 100));
                    const nomInt = mRateP > 0 ? round2(startCapM * mRateP) : round2(p.nextInterest + paidIntM);
                    const schedQ = p.tx?.monthlyQuota > 0
                        ? round2(p.tx.monthlyQuota)
                        : calculateAmortization(round2(p.tx?.amount || startCapM), Math.max(1, p.installments || 1), p.zeroInterest ? 0 : p.rate, p.rateType || 'monthly').payment;
                    const isLastSub = Math.ceil(p.remainingInstallments || 1) <= 1;
                    const nomPrin = isLastSub ? startCapM : Math.min(startCapM, Math.max(0, round2(schedQ - nomInt)));
                    p.nextInterest = nomInt;
                    p.nextPrincipal = nomPrin;
                    p.nextQuota = round2(nomPrin + nomInt);
                }
                subPrincipal = round2(subPrincipal + p.nextPrincipal);
                subInterest = round2(subInterest + p.nextInterest);
                subQuotas = round2(subQuotas + p.nextQuota);
            });
        }
    }

    let baseBal = 0;
    let baseQuota = 0;
    let basePrincipal = 0;
    let baseInterest = 0;
    let baseFixedFees = 0;

    if (debtAcc.debtType !== 'revolving') {
        baseBal = Math.max(0, round2(bal - subCapital));
        const totalQuotes = Math.max(1, parseInt(debtAcc.debtTotalQuotes, 10) || 1);
        const rawPaidQuotes = Math.max(0, Number(debtAcc.debtPaidQuotes) || 0);

        if (baseBal > 0.005) {
            let libranzaCapInMonth = 0;
            let libranzaStepsInMonth = 0;
            if (debtAcc.payrollDeduction && opts?.useRawCurrentBalance !== true && refMonthId && Array.isArray(financeData?.transactions)) {
                const closedFn = typeof isTxClosed === 'function' ? isTxClosed : ((txObj) => txObj.status !== 'pending');
                financeData.transactions.forEach((tx) => {
                    if (!tx || tx.isDeleted || !closedFn(tx)) return;
                    const txM = typeof getTxMonthId === 'function' ? getTxMonthId(tx) : String(tx.monthId || '');
                    if (txM !== refMonthId) return;
                    if (tx.type === 'income' && Array.isArray(tx.linkedLibranzas)) {
                        tx.linkedLibranzas.forEach((lib) => {
                            if (String(lib?.debtId || '') === String(debtAcc.id) && !lib.targetTxId) {
                                libranzaCapInMonth = round2(libranzaCapInMonth + round2(lib.principal || 0));
                                libranzaStepsInMonth = round2(libranzaStepsInMonth + (Number(lib.quoteStep) || 0));
                            }
                        });
                    } else if (tx.type === 'transfer' && tx.account === '__PAYROLL_DEDUCTION__' && String(tx.toAccount) === String(debtAcc.id) && tx.paymentMode !== 'extraordinary') {
                        libranzaCapInMonth = round2(libranzaCapInMonth + round2(tx.amount || 0));
                        const stepTr = Array.isArray(tx.allocatedItems)
                            ? tx.allocatedItems.reduce((s, it) => s + (Number(it?.quoteStep) || 0), 0)
                            : 0;
                        libranzaStepsInMonth = round2(libranzaStepsInMonth + (stepTr > 0 ? stepTr : 0.5));
                    }
                });
            }

            const evalBal = libranzaCapInMonth > 0 ? round2(baseBal + libranzaCapInMonth) : baseBal;
            const evalPaidQuotes = libranzaStepsInMonth > 0
                ? Math.max(0, round2(rawPaidQuotes - libranzaStepsInMonth))
                : rawPaidQuotes;

            const rateVal = parseRateInput(debtAcc.debtRate || 0);
            const amort = calculateAmortization(
                debtAcc.debtOriginal || evalBal,
                totalQuotes,
                rateVal,
                debtAcc.debtRateType || 'monthly'
            );
            const feeInfo = resolveDebtMonthlyFixedFees(debtAcc, amort.payment);
            baseFixedFees = feeInfo.fixedFees;

            let configuredTotalQ = round2(debtAcc.debtMonthlyPayment || 0);
            if (configuredTotalQ === 0) configuredTotalQ = round2(amort.payment + baseFixedFees);

            baseInterest = round2(evalBal * amort.monthlyRate);
            const rawServiceQ = Math.max(0, round2(configuredTotalQ - baseFixedFees));
            const stdServiceQ = rawServiceQ > 0 ? rawServiceQ : amort.payment;
            const isLastInstallment = evalPaidQuotes >= (totalQuotes - 1) || evalBal <= round2(stdServiceQ - baseInterest + 1);

            if (isLastInstallment) {
                basePrincipal = evalBal;
                baseQuota = round2(basePrincipal + baseInterest + baseFixedFees);
            } else {
                const effServiceQ = Math.min(stdServiceQ, round2(evalBal + baseInterest));
                basePrincipal = Math.min(evalBal, Math.max(0, round2(effServiceQ - baseInterest)));
                const appliedFees = (basePrincipal > 0 || baseInterest > 0) ? baseFixedFees : 0;
                baseQuota = round2(basePrincipal + baseInterest + appliedFees);
            }
        }
    }

    return {
        bal,
        baseBal,
        baseQuota,
        basePrincipal,
        baseInterest,
        baseFixedFees,
        subPurchases,
        subQuotas,
        subCapital,
        subPrincipal,
        subInterest,
        subFianza,
        totalFixedFees: round2(baseFixedFees + subFianza),
        totalQuota: round2(baseQuota + subQuotas + subFianza),
        totalPrincipal: round2(basePrincipal + subPrincipal),
        totalInterest: round2(baseInterest + subInterest)
    };
};

// --- 6. AMORTIZACIÓN, TARJETAS DIFERIDAS, BNPL, SALUD FINANCIERA Y ENDEUDAMIENTO ---
const calculateFianzaAmount = (baseAmount, fianzaVal, fianzaType = 'pct', includeIva = false) => {
    const base = Math.max(0, round2(baseAmount || 0));
    const val = Math.max(0, parseFloat(fianzaVal) || 0);
    if (base <= 0 || val <= 0) return 0;
    const rawFee = fianzaType === 'pct' ? round2(base * (val / 100)) : round2(val);
    return includeIva ? round2(rawFee * 1.19) : rawFee;
};
const calculateAmortization = (principal, periods, rate, rateType, method = 'french') => {
    const resolvedMethod = method === 'german' ? 'german' : 'french';
    if (window.LumenCalc && typeof window.LumenCalc.calculateAmortization === 'function') {
        const res = window.LumenCalc.calculateAmortization(principal, periods, rate, rateType, resolvedMethod);
        const cleanP = Math.max(0, round2(principal));
        const rawSched = res.schedule || [];
        let sumPrevPrin = 0;
        const schedule = rawSched.map((r, idx) => {
            const isLast = idx === rawSched.length - 1;
            const rowInt = round2(r.interest);
            const rowPrin = (isLast && cleanP > 0)
                ? Math.max(0, round2(cleanP - sumPrevPrin))
                : round2(r.principal);
            if (!isLast) sumPrevPrin = round2(sumPrevPrin + rowPrin);
            return {
                period: r.period,
                payment: isLast ? round2(rowPrin + rowInt) : round2(r.payment),
                principal: rowPrin,
                interest: rowInt,
                balance: isLast ? 0 : round2(r.balance)
            };
        });
        return {
            payment: round2(res.payment),
            schedule,
            monthlyRate: res.monthlyRate,
            totalInterest: round2(res.totalInterest),
            totalWithInterest: round2(principal + res.totalInterest)
        };
    }

    let monthlyRate = rate / 100;
    if (rateType === 'annual') {
        monthlyRate = Math.pow(1 + monthlyRate, 1 / 12) - 1;
    }

    let schedule = [];
    let balance = principal;
    let totalInterest = 0;

    if (resolvedMethod === 'german' && periods > 0) {
        const fixedPrincipal = principal / periods;
        for (let i = 1; i <= periods; i++) {
            const interest = balance * monthlyRate;
            const principalPayment = i === periods ? balance : fixedPrincipal;
            const periodPayment = principalPayment + interest;
            balance = Math.max(0, balance - principalPayment);
            totalInterest += interest;
            schedule.push({
                period: i,
                payment: round2(periodPayment),
                principal: round2(principalPayment),
                interest: round2(interest),
                balance: round2(balance)
            });
        }
        return {
            payment: round2(schedule[0] ? schedule[0].payment : 0),
            schedule,
            monthlyRate,
            totalInterest: round2(totalInterest),
            totalWithInterest: round2(principal + totalInterest)
        };
    }

    let basePayment = 0;
    if (monthlyRate > 0 && periods > 0) {
        basePayment = principal * (monthlyRate * Math.pow(1 + monthlyRate, periods)) / (Math.pow(1 + monthlyRate, periods) - 1);
    } else if (periods > 0) {
        basePayment = principal / periods;
    }

    for (let i = 1; i <= periods; i++) {
        let interest = balance * monthlyRate;
        let periodPayment = basePayment;
        let principalPayment = periodPayment - interest;

        if (i === periods) {
            principalPayment = balance;
            periodPayment = principalPayment + interest;
        }

        balance = balance - principalPayment;
        if (balance < 0) balance = 0;

        totalInterest += interest;
        schedule.push({
            period: i,
            payment: round2(periodPayment),
            principal: round2(principalPayment),
            interest: round2(interest),
            balance: round2(balance)
        });
    }

    return {
        payment: round2(basePayment),
        schedule,
        monthlyRate,
        totalInterest: round2(totalInterest),
        totalWithInterest: round2(principal + totalInterest)
    };
};

// --- FASE 6A: SIMULADOR DE COMPRA DE CARTERA CON DEUDAS REALES ---
const getRefinanceEligibleDebts = (monthId = getMonthId(currentDate)) => {
    const snap = computeBalancesUpTo(monthId);
    return (financeData.customAccounts || [])
        .filter(a => (a.category === 'credit_card' || a.category === 'debt') && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_') && round2(snap.bals[a.id] || 0) > 0)
        .map(a => {
            const bal = round2(snap.bals[a.id] || 0);
            let mRateDec = 0;
            let currentQuota = 0;
            let estMonths = 12;
            let estFutureInterest = 0;

            if (a.category === 'credit_card') {
                const rawR = parseFloat(a.rate) || 0;
                const cardRateDec = rawR > 0
                    ? (a.rateType === 'annual' ? (Math.pow(1 + rawR / 100, 1 / 12) - 1) : (rawR / 100))
                    : 0;
                const est = calculateCardMinPaymentEstimate(a, bal);
                const pending = getPendingCardPurchases(a.id);

                let pendingCapTotal = 0;
                let pendingQuotaSum = 0;
                let pendingInterestSum = 0;
                let pendingMaxMonths = 0;
                let weightedRateNum = 0;

                pending.forEach(p => {
                    const pCap = Math.max(0, round2(p.remCapital || 0));
                    if (pCap <= 0) return;
                    const pRem = Math.max(1, parseInt(p.remainingInstallments, 10) || 1);
                    const pRateVal = p.zeroInterest ? 0 : (parseFloat(p.rate) || 0);
                    const pRateDec = pRateVal > 0
                        ? (p.rateType === 'annual' ? (Math.pow(1 + pRateVal / 100, 1 / 12) - 1) : (pRateVal / 100))
                        : 0;

                    pendingCapTotal = round2(pendingCapTotal + pCap);
                    weightedRateNum += pCap * pRateDec;
                    pendingMaxMonths = Math.max(pendingMaxMonths, pRem);

                    if (pRateDec <= 0) {
                        const qZero = p.nextQuota > 0 ? round2(p.nextQuota) : round2(pCap / pRem);
                        pendingQuotaSum = round2(pendingQuotaSum + qZero);
                    } else {
                        const cardAmortM = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(a) : 'french';
                        const amortP = calculateAmortization(pCap, pRem, pRateVal, p.rateType || 'monthly', cardAmortM);
                        const qBase = p.nextQuota > 0 ? round2(p.nextQuota) : round2(amortP.payment);
                        const safeQ = Math.max(qBase, round2(pCap * pRateDec + pCap / pRem));
                        pendingQuotaSum = round2(pendingQuotaSum + qBase);

                        let sBal = pCap, sM = 0, sInt = 0;
                        while (sBal > 1 && sM < 120) {
                            sM++;
                            const iM = round2(sBal * pRateDec);
                            sInt = round2(sInt + iM);
                            const cPay = Math.max(1, round2(safeQ - iM));
                            sBal = Math.max(0, round2(sBal - Math.min(sBal, cPay)));
                        }
                        pendingInterestSum = round2(pendingInterestSum + sInt);
                        pendingMaxMonths = Math.max(pendingMaxMonths, sM);
                    }
                });

                const unallocatedBal = Math.max(0, round2(bal - pendingCapTotal));
                let unallocQuota = 0;
                let unallocInterest = 0;
                let unallocMonths = 0;

                if (unallocatedBal > 0) {
                    const initTerm = Math.max(1, parseInt(a.initialDebtTerm, 10) || 12);
                    const amortInit = calculateAmortization(unallocatedBal, initTerm, rawR, a.rateType || 'monthly');
                    unallocQuota = round2(est.initialQuotaApplied > 0 ? est.initialQuotaApplied : amortInit.payment);
                    weightedRateNum += unallocatedBal * cardRateDec;

                    if (cardRateDec <= 0) {
                        unallocMonths = unallocQuota > 0 ? Math.max(1, Math.ceil(unallocatedBal / unallocQuota)) : initTerm;
                    } else {
                        const safeInitQ = Math.max(unallocQuota, round2(unallocatedBal * cardRateDec + unallocatedBal / 60));
                        let sBal = unallocatedBal, sM = 0, sInt = 0;
                        while (sBal > 1 && sM < 120) {
                            sM++;
                            const iM = round2(sBal * cardRateDec);
                            sInt = round2(sInt + iM);
                            const cPay = Math.max(1, round2(safeInitQ - iM));
                            sBal = Math.max(0, round2(sBal - Math.min(sBal, cPay)));
                        }
                        unallocMonths = Math.max(1, sM);
                        unallocInterest = sInt;
                    }
                }

                const cardInsMonth = round2(est.insuranceAmt || 0);
                estMonths = Math.max(1, pendingMaxMonths, unallocMonths);
                const combinedQuota = round2(pendingQuotaSum + unallocQuota + cardInsMonth);
                currentQuota = combinedQuota > 0 ? combinedQuota : round2(bal);
                mRateDec = bal > 0 ? (weightedRateNum / bal) : cardRateDec;
                estFutureInterest = round2(pendingInterestSum + unallocInterest + round2(cardInsMonth * estMonths));
            } else {
                const rawR = parseFloat(a.debtRate) || 0;
                const baseDebtRateDec = rawR > 0
                    ? (a.debtRateType === 'annual' ? (Math.pow(1 + rawR / 100, 1 / 12) - 1) : (rawR / 100))
                    : 0;
                const qInfo = getDebtMonthlyQuotaBreakdown(a, bal);

                if (a.debtType === 'revolving' && Array.isArray(qInfo.subPurchases) && qInfo.subPurchases.length > 0) {
                    let revCapTotal = 0;
                    let revQuotaSum = 0;
                    let revInterestSum = 0;
                    let revMaxMonths = 0;
                    let revWeightedNum = 0;

                    qInfo.subPurchases.forEach(p => {
                        const pCap = Math.max(0, round2(p.remCapital || 0));
                        if (pCap <= 0) return;
                        const pRem = Math.max(1, parseInt(p.remainingInstallments, 10) || 1);
                        const isZero = Boolean(p.tx?.zeroInterest) || (parseFloat(p.rate) || 0) <= 0;
                        const pRateVal = isZero ? 0 : (parseFloat(p.rate) || 0);
                        const pRateDec = pRateVal > 0
                            ? (p.rateType === 'annual' ? (Math.pow(1 + pRateVal / 100, 1 / 12) - 1) : (pRateVal / 100))
                            : 0;

                        revCapTotal = round2(revCapTotal + pCap);
                        revWeightedNum += pCap * pRateDec;
                        revMaxMonths = Math.max(revMaxMonths, pRem);

                        if (pRateDec <= 0) {
                            const qZero = p.nextQuota > 0 ? round2(p.nextQuota) : round2(pCap / pRem);
                            revQuotaSum = round2(revQuotaSum + qZero);
                        } else {
                            const amortP = calculateAmortization(pCap, pRem, pRateVal, p.rateType || 'monthly');
                            const qBase = p.nextQuota > 0 ? round2(p.nextQuota) : round2(amortP.payment);
                            const safeQ = Math.max(qBase, round2(pCap * pRateDec + pCap / pRem));
                            revQuotaSum = round2(revQuotaSum + qBase);

                            let sBal = pCap, sM = 0, sInt = 0;
                            while (sBal > 1 && sM < 120) {
                                sM++;
                                const iM = round2(sBal * pRateDec);
                                sInt = round2(sInt + iM);
                                const cPay = Math.max(1, round2(safeQ - iM));
                                sBal = Math.max(0, round2(sBal - Math.min(sBal, cPay)));
                            }
                            revInterestSum = round2(revInterestSum + sInt);
                            revMaxMonths = Math.max(revMaxMonths, sM);
                        }
                    });

                    const unallocRev = Math.max(0, round2(bal - revCapTotal));
                    let unallocRevQuota = 0;
                    let unallocRevInt = 0;
                    let unallocRevMonths = 0;

                    if (unallocRev > 0) {
                        const revTerm = Math.max(1, (parseInt(a.debtTotalQuotes, 10) || 12) - (parseInt(a.debtPaidQuotes, 10) || 0));
                        const customInitQ = round2(a.initialDebtQuota || a.debtMonthlyPayment || 0);
                        const amortUnalloc = calculateAmortization(unallocRev, revTerm, rawR, a.debtRateType || 'monthly');
                        unallocRevQuota = customInitQ > 0 ? Math.min(round2(unallocRev * (1 + baseDebtRateDec)), customInitQ) : amortUnalloc.payment;
                        revWeightedNum += unallocRev * baseDebtRateDec;

                        if (baseDebtRateDec <= 0) {
                            unallocRevMonths = unallocRevQuota > 0 ? Math.max(1, Math.ceil(unallocRev / unallocRevQuota)) : revTerm;
                        } else {
                            const safeRevQ = Math.max(unallocRevQuota, round2(unallocRev * baseDebtRateDec + unallocRev / Math.max(1, revTerm)));
                            let sBal = unallocRev, sM = 0, sInt = 0;
                            while (sBal > 1 && sM < 240) {
                                sM++;
                                const iM = round2(sBal * baseDebtRateDec);
                                sInt = round2(sInt + iM);
                                const cPay = Math.max(1, round2(safeRevQ - iM));
                                sBal = Math.max(0, round2(sBal - Math.min(sBal, cPay)));
                            }
                            unallocRevMonths = Math.max(1, sM);
                            unallocRevInt = sInt;
                        }
                    }

                    estMonths = Math.max(1, revMaxMonths, unallocRevMonths);
                    const combinedRevQ = round2(revQuotaSum + unallocRevQuota);
                    currentQuota = combinedRevQ > 0 ? combinedRevQ : round2(bal);
                    mRateDec = bal > 0 ? (revWeightedNum / bal) : baseDebtRateDec;
                    estFutureInterest = round2(revInterestSum + unallocRevInt);
                } else {
                    mRateDec = baseDebtRateDec;
                    const fixedFeeM = round2(qInfo.baseFixedFees || 0);
                    currentQuota = round2(qInfo.totalQuota > 0 ? qInfo.totalQuota : (a.debtMonthlyPayment || round2(bal / Math.max(1, (a.debtTotalQuotes || 12) - (a.debtPaidQuotes || 0)))));
                    const remQuotes = a.debtType !== 'revolving'
                        ? Math.max(1, (parseInt(a.debtTotalQuotes, 10) || 12) - (parseInt(a.debtPaidQuotes, 10) || 0))
                        : 18;
                    const pureServiceQ = Math.max(0, round2(currentQuota - fixedFeeM));
                    let simBal = bal, m = 0, totInt = 0;
                    const safeQ = Math.max(pureServiceQ, round2(bal * mRateDec + bal / Math.max(1, remQuotes)));
                    while (simBal > 1 && m < 240) {
                     m++;
                    const intM = round2(simBal * mRateDec);
                    totInt = round2(totInt + intM);
                    const capPay = Math.max(1, round2(safeQ - intM));
                    simBal = Math.max(0, round2(simBal - Math.min(simBal, capPay)));
                }
                estMonths = Math.max(1, m);
                estFutureInterest = round2(totInt + round2(fixedFeeM * estMonths));
                }
            }

            const eaRate = mRateDec > 0 ? round2((Math.pow(1 + mRateDec, 12) - 1) * 100) : 0;
            return {
                id: a.id,
                name: stripLeadingEmoji(a.name),
                category: a.category,
                debtType: a.debtType || (a.category === 'credit_card' ? 'credit_card' : 'fixed'),
                balance: bal,
                monthlyRatePct: round2(mRateDec * 100),
                eaRate,
                currentQuota,
                estMonths,
                estFutureInterest
            };
        })
        .sort((a, b) => b.eaRate - a.eaRate || b.balance - a.balance);
};

const _rateToMonthlyDec = (rateVal, rateType = 'monthly') => {
    const r = Math.max(0, parseFloat(rateVal) || 0);
    if (r <= 0) return 0;
    return rateType === 'annual' ? (Math.pow(1 + r / 100, 1 / 12) - 1) : (r / 100);
};

const _monthlyDecToEA = (mDec) => {
    if (!(mDec > 0)) return 0;
    return round2((Math.pow(1 + mDec, 12) - 1) * 100);
};

const _estimateItemFutureInterest = (cap, remMonths, rateVal, rateType, nextQuotaHint = 0, amortMethod = 'french') => {
    const pCap = Math.max(0, round2(cap || 0));
    const pRem = Math.max(1, parseInt(remMonths, 10) || 1);
    const pRateDec = _rateToMonthlyDec(rateVal, rateType);
    if (pCap <= 0 || pRateDec <= 0) {
        const qZero = nextQuotaHint > 0 ? round2(nextQuotaHint) : round2(pCap / pRem);
        return { quota: qZero, estInterest: 0, estMonths: pRem };
    }
    const amortP = calculateAmortization(pCap, pRem, rateVal, rateType || 'monthly', amortMethod);
    if (amortMethod === 'german') {
        const firstRow = amortP.schedule[0] || { payment: amortP.payment };
        return {
            quota: round2(nextQuotaHint > 0 ? nextQuotaHint : firstRow.payment),
            estInterest: round2(amortP.totalInterest),
            estMonths: Math.max(1, amortP.schedule.length || pRem)
        };
    }
    const qBase = nextQuotaHint > 0 ? round2(nextQuotaHint) : round2(amortP.payment);
    const safeQ = Math.max(qBase, round2(pCap * pRateDec + pCap / pRem));
    let sBal = pCap, sM = 0, sInt = 0;
    while (sBal > 1 && sM < 240) {
        sM++;
        const iM = round2(sBal * pRateDec);
        sInt = round2(sInt + iM);
        const cPay = Math.max(1, round2(safeQ - iM));
        sBal = Math.max(0, round2(sBal - Math.min(sBal, cPay)));
    }
    return { quota: qBase, estInterest: round2(sInt), estMonths: Math.max(1, sM) };
};

const getRestructureSourceBreakdown = (accountId, refDate = currentDate) => {
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
    if (!acc || (acc.category !== 'credit_card' && acc.category !== 'debt')) return null;

    const monthId = getMonthId(refDate || currentDate);
    const snap = computeBalancesUpTo(monthId);
    const bal = Math.max(0, round2(snap.bals[acc.id] || 0));
    const cleanName = stripLeadingEmoji(acc.name);

    if (acc.category === 'credit_card') {
        const cardMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(acc) : 'french';
        const rawR = parseFloat(acc.rate) || 0;
        const cardRateType = acc.rateType || 'monthly';
        const cardRateDec = _rateToMonthlyDec(rawR, cardRateType);
        const cardEA = _monthlyDecToEA(cardRateDec);
        const est = calculateCardMinPaymentEstimate(acc, bal, refDate);
        const pending = bal > 0 ? getPendingCardPurchases(acc.id, refDate) : [];

        const items = [];
        let pendingCapSum = 0;
        pending.forEach(p => {
            const remCap = Math.max(0, round2(p.remCapital || 0));
            if (remCap <= 0.01) return;
            pendingCapSum = round2(pendingCapSum + remCap);
            const effMethod = (p.tx?.amortMethodOverride === 'german' || p.tx?.amortMethodOverride === 'french')
                ? p.tx.amortMethodOverride
                : cardMethod;
            const pRateVal = p.zeroInterest ? 0 : (parseFloat(p.rate) || 0);
            const pRateDec = _rateToMonthlyDec(pRateVal, p.rateType || 'monthly');
            const proj = _estimateItemFutureInterest(remCap, p.remainingInstallments, pRateVal, p.rateType || 'monthly', p.nextQuota, effMethod);

            items.push({
                kind: 'cc_tx',
                txId: String(p.tx.id),
                accountId: acc.id,
                title: stripLeadingEmoji(p.tx.description || 'Compra con tarjeta'),
                date: String(p.tx.date || '').split(',')[0] || p.tx.monthId || '',
                originalAmount: round2(p.tx.amount || remCap),
                remCapital: remCap,
                installments: p.installments,
                paidInstallments: p.paidInstallments,
                remainingInstallments: p.remainingInstallments,
                nextQuota: proj.quota,
                estFutureInterest: proj.estInterest,
                estMonths: proj.estMonths,
                rate: pRateVal,
                rateType: p.rateType || 'monthly',
                eaRate: _monthlyDecToEA(pRateDec),
                zeroInterest: Boolean(p.zeroInterest || pRateVal <= 0),
                isPreferentialBuyout: Boolean(p.tx?.isPreferentialBuyout),
                isDueInActiveCycle: p.isDueInActiveCycle !== false,
                amortMethod: effMethod
            });
        });

        let unallocatedDebt = Math.max(0, round2(bal - pendingCapSum));
        if (unallocatedDebt > 0 && unallocatedDebt <= 1 && items.length > 0) {
            const lastItem = items[items.length - 1];
            lastItem.remCapital = round2(lastItem.remCapital + unallocatedDebt);
            unallocatedDebt = 0;
        }
        let unallocatedItem = null;
        if (unallocatedDebt > 0) {
            const initTerm = Math.max(1, parseInt(acc.initialDebtTerm, 10) || 12);
            const initQHint = round2(est.initialQuotaApplied || 0);
            const projInit = _estimateItemFutureInterest(unallocatedDebt, initTerm, rawR, cardRateType, initQHint, cardMethod);
            unallocatedItem = {
                kind: 'unallocated',
                txId: '__UNALLOCATED__',
                accountId: acc.id,
                title: 'Saldo base / Deuda inicial sin desglosar',
                date: 'Saldo previo',
                originalAmount: unallocatedDebt,
                remCapital: unallocatedDebt,
                installments: initTerm,
                paidInstallments: 0,
                remainingInstallments: projInit.estMonths,
                nextQuota: projInit.quota,
                estFutureInterest: projInit.estInterest,
                estMonths: projInit.estMonths,
                rate: rawR,
                rateType: cardRateType,
                eaRate: cardEA,
                zeroInterest: cardRateDec <= 0,
                isPreferentialBuyout: false,
                isDueInActiveCycle: true,
                amortMethod: cardMethod
            };
        }

        const allSlices = unallocatedItem ? [...items, unallocatedItem] : [...items];
        const totalCap = round2(allSlices.reduce((s, it) => s + it.remCapital, 0)) || bal;
        const totalQuota = round2(allSlices.reduce((s, it) => s + it.nextQuota, 0) + round2(est.insuranceAmt || 0));
        const weightedEA = totalCap > 0
            ? round2(allSlices.reduce((s, it) => s + (it.eaRate * it.remCapital), 0) / totalCap)
            : cardEA;

        return {
            id: acc.id,
            name: cleanName,
            category: 'credit_card',
            debtType: 'credit_card',
            institutionGroup: acc.institutionGroup || '',
            balance: bal,
            creditLimit: round2(acc.creditLimit || 0),
            availableCredit: round2((acc.creditLimit || 0) - bal),
            cutoffDay: acc.cutoffDay || 15,
            paymentDay: acc.paymentDay || 30,
            defaultRate: rawR,
            defaultRateType: cardRateType,
            defaultEA: cardEA,
            amortMethod: cardMethod,
            insuranceMonthly: round2(est.insuranceAmt || 0),
            mgmtFeeMonthly: round2(est.mgmtFeeAmt || 0),
            currentQuota: totalQuota,
            weightedEA,
            items,
            unallocatedDebt,
            unallocatedItem
        };
    }

    // Préstamo fijo, educativo o cupo rotativo
    const rawR = parseRateInput(acc.debtRate || 0);
    const dRateType = acc.debtRateType || 'monthly';
    const baseDec = _rateToMonthlyDec(rawR, dRateType);
    const baseEA = _monthlyDecToEA(baseDec);
    const qInfo = getDebtMonthlyQuotaBreakdown(acc, bal);

    if (acc.debtType === 'revolving') {
        const items = [];
        let revCapSum = 0;
        (qInfo.subPurchases || []).forEach(p => {
            const remCap = Math.max(0, round2(p.remCapital || 0));
            if (remCap <= 0.01) return;
            revCapSum = round2(revCapSum + remCap);
            const effMethod = (p.tx?.amortMethodOverride === 'german' || p.tx?.amortMethodOverride === 'french')
                ? p.tx.amortMethodOverride
                : 'french';
            const isZero = Boolean(p.zeroInterest) || (parseFloat(p.rate) || 0) <= 0;
            const pRateVal = isZero ? 0 : (parseFloat(p.rate) || 0);
            const pRateDec = _rateToMonthlyDec(pRateVal, p.rateType || 'monthly');
            const proj = _estimateItemFutureInterest(remCap, p.remainingInstallments, pRateVal, p.rateType || 'monthly', p.nextQuota, effMethod);

            items.push({
                kind: 'cc_tx',
                txId: String(p.tx.id),
                accountId: acc.id,
                title: stripLeadingEmoji(p.tx.description || 'Disposición rotativa'),
                date: String(p.tx.date || '').split(',')[0] || p.tx.monthId || '',
                originalAmount: round2(p.tx.amount || remCap),
                remCapital: remCap,
                installments: p.installments,
                paidInstallments: p.paidInstallments,
                remainingInstallments: p.remainingInstallments,
                nextQuota: round2(proj.quota + round2(p.nextFianza || 0)),
                estFutureInterest: round2(proj.estInterest + round2((p.nextFianza || 0) * proj.estMonths)),
                estMonths: proj.estMonths,
                rate: pRateVal,
                rateType: p.rateType || 'monthly',
                eaRate: _monthlyDecToEA(pRateDec),
                zeroInterest: isZero,
                isPreferentialBuyout: Boolean(p.tx?.isPreferentialBuyout),
                isDueInActiveCycle: p.isDueInActiveCycle !== false,
                amortMethod: effMethod
            });
        });

        let unallocatedDebt = Math.max(0, round2(bal - revCapSum));
        if (unallocatedDebt > 0 && unallocatedDebt <= 1 && items.length > 0) {
            const lastItem = items[items.length - 1];
            lastItem.remCapital = round2(lastItem.remCapital + unallocatedDebt);
            unallocatedDebt = 0;
        }
        let unallocatedItem = null;
        if (unallocatedDebt > 0) {
            const revTerm = Math.max(1, (parseInt(acc.debtTotalQuotes, 10) || 12) - (parseInt(acc.debtPaidQuotes, 10) || 0));
            const customQ = round2(acc.initialDebtQuota || acc.debtMonthlyPayment || 0);
            const projUnalloc = _estimateItemFutureInterest(unallocatedDebt, revTerm, rawR, dRateType, customQ, 'french');
            unallocatedItem = {
                kind: 'unallocated',
                txId: '__UNALLOCATED__',
                accountId: acc.id,
                title: 'Saldo rotativo base sin desglosar',
                date: 'Saldo previo',
                originalAmount: unallocatedDebt,
                remCapital: unallocatedDebt,
                installments: revTerm,
                paidInstallments: 0,
                remainingInstallments: projUnalloc.estMonths,
                nextQuota: projUnalloc.quota,
                estFutureInterest: projUnalloc.estInterest,
                estMonths: projUnalloc.estMonths,
                rate: rawR,
                rateType: dRateType,
                eaRate: baseEA,
                zeroInterest: baseDec <= 0,
                isPreferentialBuyout: false,
                isDueInActiveCycle: true,
                amortMethod: 'french'
            };
        }

        const allSlices = unallocatedItem ? [...items, unallocatedItem] : [...items];
        const totalCap = round2(allSlices.reduce((s, it) => s + it.remCapital, 0)) || bal;
        const totalQuota = round2(allSlices.reduce((s, it) => s + it.nextQuota, 0));
        const weightedEA = totalCap > 0
            ? round2(allSlices.reduce((s, it) => s + (it.eaRate * it.remCapital), 0) / totalCap)
            : baseEA;

        return {
            id: acc.id,
            name: cleanName,
            category: 'debt',
            debtType: 'revolving',
            institutionGroup: acc.institutionGroup || '',
            balance: bal,
            creditLimit: acc.hasCreditLimit ? round2(acc.creditLimit || 0) : 0,
            availableCredit: acc.hasCreditLimit ? round2((acc.creditLimit || 0) - bal) : 0,
            cutoffDay: acc.cutoffDay || null,
            paymentDay: acc.paymentDay || null,
            defaultRate: rawR,
            defaultRateType: dRateType,
            defaultEA: baseEA,
            amortMethod: 'french',
            insuranceMonthly: 0,
            mgmtFeeMonthly: 0,
            currentQuota: totalQuota,
            weightedEA,
            items,
            unallocatedDebt,
            unallocatedItem
        };
    }

    // Préstamo de cuota fija o educativo
    const totalQuotes = Math.max(1, parseInt(acc.debtTotalQuotes, 10) || 1);
    const paidQuotes = Math.max(0, parseInt(acc.debtPaidQuotes, 10) || 0);
    const remQuotes = Math.max(1, totalQuotes - paidQuotes);
    const fixedFees = round2(qInfo.baseFixedFees || 0);
    const currentQuota = round2(qInfo.totalQuota > 0 ? qInfo.totalQuota : (acc.debtMonthlyPayment || round2(bal / remQuotes)));
    const pureServiceQ = Math.max(0, round2(currentQuota - fixedFees));
    const projFixed = _estimateItemFutureInterest(bal, remQuotes, rawR, dRateType, pureServiceQ, 'french');
    const estFutureInterest = round2(projFixed.estInterest + round2(fixedFees * projFixed.estMonths));

    return {
        id: acc.id,
        name: cleanName,
        category: 'debt',
        debtType: acc.debtType || 'fixed',
        institutionGroup: acc.institutionGroup || '',
        balance: bal,
        creditLimit: 0,
        availableCredit: 0,
        cutoffDay: acc.cutoffDay || null,
        paymentDay: acc.paymentDay || null,
        defaultRate: rawR,
        defaultRateType: dRateType,
        defaultEA: baseEA,
        amortMethod: 'french',
        insuranceMonthly: fixedFees,
        mgmtFeeMonthly: 0,
        totalQuotes,
        paidQuotes,
        remainingQuotes: remQuotes,
        payrollDeduction: !!acc.payrollDeduction,
        currentQuota,
        weightedEA: baseEA,
        estFutureInterest,
        estMonths: projFixed.estMonths,
        items: [{
            kind: 'fixed_loan',
            txId: '__FIXED_LOAN__',
            accountId: acc.id,
            title: cleanName,
            date: `Cuota ${Math.min(totalQuotes, paidQuotes + 1)} de ${totalQuotes}`,
            originalAmount: round2(acc.debtOriginal || bal),
            remCapital: bal,
            installments: totalQuotes,
            paidInstallments: paidQuotes,
            remainingInstallments: remQuotes,
            nextQuota: currentQuota,
            estFutureInterest,
            estMonths: projFixed.estMonths,
            rate: rawR,
            rateType: dRateType,
            eaRate: baseEA,
            zeroInterest: baseDec <= 0,
            isPreferentialBuyout: false,
            isDueInActiveCycle: true,
            amortMethod: 'french'
        }],
        unallocatedDebt: 0,
        unallocatedItem: null
    };
};

const simulateDebtRestructure = ({
    mode = 'refinance', // 'refinance' | 'buyout'
    sources = [], // [{ accountId, selectedTxIds: null | [...], includeUnallocated: true }]
    selectedIds = [], // soporte directo para lista simple de IDs de cuentas
    agreedPrincipal = null, // capital exacto del acuerdo bancario si difiere del saldo absorbido
    customBuyoutAmount = null, // tope parcial en compra de cartera (ej. hasta el cupo disponible de una TC)
    activationPayment = 0, // abono inicial exigido para activar el acuerdo
    destinationType = 'same', // 'same' | 'loan' | 'credit_card'
    destinationAccountId = '', // ID de TC/préstamo existente o '__NEW_CARD__' / '__NEW_LOAN__'
    newCardLimit = 0,
    amortMethod = 'auto', // 'auto' | 'french' | 'german'
    newRate = 0,
    newRateType = 'annual',
    newMonths = 24,
    monthlyInsurance = 0,
    originationFee = 0,
    capitalizeFee = false,
    graceCycles = 0,
    refDate = currentDate
} = {}) => {
    const normalizedSources = Array.isArray(sources) && sources.length > 0
        ? sources
        : (selectedIds || []).map(id => ({ accountId: String(id), selectedTxIds: null, includeUnallocated: true }));

    if (normalizedSources.length === 0) {
        return { valid: false, reason: 'Selecciona al menos una tarjeta o préstamo con saldo.' };
    }

    const monthId = getMonthId(refDate || currentDate);
    const snap = computeBalancesUpTo(monthId);

    const chosenAccounts = [];
    const selectedSlices = [];
    const unabsorbedSlices = [];
    let fullPortfolioBalance = 0;
    let fullPortfolioQuota = 0;

    normalizedSources.forEach(srcCfg => {
        const brk = getRestructureSourceBreakdown(srcCfg.accountId, refDate);
        if (!brk || brk.balance <= 0.01) return;

        fullPortfolioBalance = round2(fullPortfolioBalance + brk.balance);
        fullPortfolioQuota = round2(fullPortfolioQuota + brk.currentQuota);

        const hasExplicitFilter = Array.isArray(srcCfg.selectedTxIds);
        const txSet = hasExplicitFilter ? new Set(srcCfg.selectedTxIds.map(String)) : null;
        const incUnalloc = srcCfg.includeUnallocated !== false;

        let accSelectedCap = 0;
        let accSelectedQuota = 0;
        let accSelectedInt = 0;
        let accMaxMonths = 0;

        brk.items.forEach(it => {
            const isChosen = !txSet || txSet.has(String(it.txId)) || (it.kind === 'fixed_loan');
            if (isChosen) {
                selectedSlices.push(it);
                accSelectedCap = round2(accSelectedCap + it.remCapital);
                accSelectedQuota = round2(accSelectedQuota + it.nextQuota);
                accSelectedInt = round2(accSelectedInt + it.estFutureInterest);
                accMaxMonths = Math.max(accMaxMonths, it.estMonths || 1);
            } else {
                unabsorbedSlices.push(it);
            }
        });

        if (brk.unallocatedItem) {
            const pickUnalloc = (!txSet && incUnalloc) || (txSet && (txSet.has('__UNALLOCATED__') || incUnalloc && srcCfg.includeUnallocated === true));
            if (pickUnalloc) {
                selectedSlices.push(brk.unallocatedItem);
                accSelectedCap = round2(accSelectedCap + brk.unallocatedItem.remCapital);
                accSelectedQuota = round2(accSelectedQuota + brk.unallocatedItem.nextQuota);
                accSelectedInt = round2(accSelectedInt + brk.unallocatedItem.estFutureInterest);
                accMaxMonths = Math.max(accMaxMonths, brk.unallocatedItem.estMonths || 1);
            } else {
                unabsorbedSlices.push(brk.unallocatedItem);
            }
        }

        if (accSelectedCap > 0.01) {
            const shareRatio = brk.balance > 0 ? Math.min(1, accSelectedCap / brk.balance) : 1;
            const proportionalIns = brk.category === 'credit_card' ? round2((brk.insuranceMonthly || 0) * shareRatio) : 0;
            accSelectedQuota = round2(accSelectedQuota + proportionalIns);
            accSelectedInt = round2(accSelectedInt + round2(proportionalIns * Math.max(1, accMaxMonths)));

            const accWeightedEA = accSelectedCap > 0
                ? round2(selectedSlices.filter(s => String(s.accountId) === String(brk.id)).reduce((sum, s) => sum + (s.eaRate * s.remCapital), 0) / accSelectedCap)
                : brk.weightedEA;

            chosenAccounts.push({
                id: brk.id,
                name: brk.name,
                category: brk.category,
                debtType: brk.debtType,
                balance: accSelectedCap,
                fullAccountBalance: brk.balance,
                eaRate: accWeightedEA,
                currentQuota: accSelectedQuota,
                estMonths: Math.max(1, accMaxMonths),
                estFutureInterest: accSelectedInt,
                amortMethod: brk.amortMethod
            });
        }
    });

    if (chosenAccounts.length === 0 || selectedSlices.length === 0) {
        return { valid: false, reason: 'Marca al menos una compra o deuda con saldo pendiente.' };
    }

    const rawSelectedBalance = round2(chosenAccounts.reduce((s, d) => s + d.balance, 0));
    const hasPartialCap = customBuyoutAmount !== null && customBuyoutAmount !== undefined && round2(customBuyoutAmount) > 0 && round2(customBuyoutAmount) < rawSelectedBalance;
    const absorbedBalance = hasPartialCap ? round2(customBuyoutAmount) : rawSelectedBalance;
    const absorptionRatio = rawSelectedBalance > 0 ? Math.min(1, absorbedBalance / rawSelectedBalance) : 1;

    const currentSelectedQuota = round2(chosenAccounts.reduce((s, d) => s + d.currentQuota, 0) * absorptionRatio);
    const remainingUnabsorbedBalance = Math.max(0, round2(fullPortfolioBalance - absorbedBalance));
    const remainingUnabsorbedQuota = Math.max(0, round2(fullPortfolioQuota - currentSelectedQuota));
    const currentTotalInterest = round2(chosenAccounts.reduce((s, d) => s + d.estFutureInterest, 0) * absorptionRatio);
    const currentMaxMonths = Math.max(...chosenAccounts.map(d => d.estMonths), 1);
    const weightedCurrentEA = rawSelectedBalance > 0
        ? round2(chosenAccounts.reduce((s, d) => s + (d.eaRate * d.balance), 0) / rawSelectedBalance)
        : 0;

    // Validar que una tarjeta destino en compra de cartera no esté marcada como origen al mismo tiempo
    const effDestType = destinationType === 'same'
        ? (chosenAccounts.length === 1 && chosenAccounts[0].category === 'credit_card'
            ? 'credit_card'
            : (chosenAccounts.length === 1 && chosenAccounts[0].debtType === 'revolving' ? 'revolving' : 'loan'))
        : destinationType;

    const effDestId = destinationType === 'same'
        ? String(chosenAccounts[0].id)
        : String(destinationAccountId || '');

    if (mode === 'buyout' && effDestType === 'credit_card' && effDestId && effDestId !== '__NEW_CARD__') {
        if (chosenAccounts.some(d => String(d.id) === effDestId)) {
            return {
                valid: false,
                reason: 'La tarjeta destino está marcada dentro de las deudas a recoger. Desmárcala arriba o usa el asesor de Refinanciación / Rediferido.'
            };
        }
    }

    const safeActivation = Math.min(absorbedBalance, Math.max(0, round2(activationPayment || 0)));
    const netAbsorbedAfterActivation = Math.max(0, round2(absorbedBalance - safeActivation));
    const hasCustomAgreed = agreedPrincipal !== null && agreedPrincipal !== undefined && round2(agreedPrincipal) > 0;
    const baseAgreedPrincipal = hasCustomAgreed ? round2(agreedPrincipal) : netAbsorbedAfterActivation;
    const principalDelta = round2(baseAgreedPrincipal - netAbsorbedAfterActivation);

    const months = Math.max(1, Math.min(240, parseInt(newMonths, 10) || 24));
    const rateVal = Math.max(0, parseFloat(newRate) || 0);
    const insMonth = Math.max(0, round2(monthlyInsurance || 0));
    const feeRaw = Math.max(0, round2(originationFee || 0));
    const financedPrincipal = capitalizeFee ? round2(baseAgreedPrincipal + feeRaw) : baseAgreedPrincipal;
    const upfrontFee = capitalizeFee ? 0 : feeRaw;

    if (financedPrincipal <= 0.01) {
        return { valid: false, reason: 'El capital a diferir después del pago de activación debe ser mayor a $0.' };
    }

    const destAccObj = (effDestId && effDestId !== '__NEW_CARD__' && effDestId !== '__NEW_LOAN__')
        ? (financeData.customAccounts || []).find(a => String(a.id) === effDestId)
        : null;

    let resolvedAmortMethod = 'french';
    if (amortMethod === 'german' || amortMethod === 'french') {
        resolvedAmortMethod = amortMethod;
    } else if (effDestType === 'credit_card') {
        resolvedAmortMethod = destAccObj && window.LumenCalc?.resolveCardAmortMethod
            ? window.LumenCalc.resolveCardAmortMethod(destAccObj)
            : (window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(null) : 'french');
    }

    // Validación de cupo y costos activados cuando el destino es una Tarjeta de Crédito
    let cardLimitCheck = null;
    let activatedMgmtFeeMonthly = 0;
    let activatedCardInsMonthly = 0;

    if (effDestType === 'credit_card') {
        const isSameCard = destinationType === 'same' && destAccObj && chosenAccounts.length === 1 && String(chosenAccounts[0].id) === String(destAccObj.id);
        const currentCardDebt = destAccObj ? Math.max(0, round2(snap.bals[destAccObj.id] || 0)) : 0;
        const debtAfterDischarge = isSameCard ? Math.max(0, round2(currentCardDebt - absorbedBalance)) : currentCardDebt;
        const limit = destAccObj ? round2(destAccObj.creditLimit || 0) : Math.max(0, round2(newCardLimit || 0));
        const availableBeforeCharge = limit > 0 ? round2(limit - debtAfterDischarge) : Infinity;
        const projectedCardDebt = round2(debtAfterDischarge + financedPrincipal);
        const availableAfterCharge = limit > 0 ? round2(limit - projectedCardDebt) : Infinity;
        const exceedsLimit = limit > 0 && projectedCardDebt > limit + 0.5;
        const overLimitAmount = exceedsLimit ? round2(projectedCardDebt - limit) : 0;

        cardLimitCheck = {
            cardId: destAccObj ? destAccObj.id : '__NEW_CARD__',
            cardName: destAccObj ? stripLeadingEmoji(destAccObj.name) : 'Nueva Tarjeta',
            isSameCard,
            limit,
            currentCardDebt,
            debtAfterDischarge,
            projectedCardDebt,
            availableBefore: Number.isFinite(availableBeforeCharge) ? availableBeforeCharge : 0,
            availableAfter: Number.isFinite(availableAfterCharge) ? availableAfterCharge : 0,
            hasLimitConfigured: limit > 0,
            exceedsLimit,
            overLimitAmount,
            maxPartialBuyoutAmount: limit > 0 ? Math.max(0, availableBeforeCharge) : financedPrincipal
        };

        if (destAccObj && !isSameCard) {
            const estBefore = calculateCardMinPaymentEstimate(destAccObj, currentCardDebt, refDate);
            const estAfter = calculateCardMinPaymentEstimate(destAccObj, projectedCardDebt, refDate);
            activatedMgmtFeeMonthly = Math.max(0, round2((estAfter.mgmtFeeAmt || 0) - (estBefore.mgmtFeeAmt || 0)));
            activatedCardInsMonthly = Math.max(0, round2((estAfter.insuranceAmt || 0) - (estBefore.insuranceAmt || 0)));
        }
    }

    const newAmort = calculateAmortization(financedPrincipal, months, rateVal, newRateType, resolvedAmortMethod);
    const newMonthlyDec = _rateToMonthlyDec(rateVal, newRateType);
    const newEA = _monthlyDecToEA(newMonthlyDec);

    const purePrincipalQuota = round2(financedPrincipal / months);
    const firstRow = newAmort.schedule[0] || { payment: newAmort.payment, interest: round2(financedPrincipal * newMonthlyDec), principal: purePrincipalQuota };
    const lastRow = newAmort.schedule[newAmort.schedule.length - 1] || firstRow;

    const recurringExtraMonth = round2(insMonth + activatedMgmtFeeMonthly + activatedCardInsMonthly);
    const firstMonthBaseQuota = round2(firstRow.payment);
    const lastMonthBaseQuota = round2(lastRow.payment);
    const firstMonthQuota = round2(firstMonthBaseQuota + recurringExtraMonth);
    const lastMonthQuota = round2(lastMonthBaseQuota + recurringExtraMonth);

    // En amortización alemana la cuota baja mes a mes; para flujo inmediato del mes 1 usamos la cuota inicial real
    const newBaseQuota = resolvedAmortMethod === 'german' ? firstMonthBaseQuota : round2(newAmort.payment);
    const newMonthlyQuota = round2(newBaseQuota + recurringExtraMonth);
    const averageMonthlyQuota = round2(round2((financedPrincipal + newAmort.totalInterest) / months) + recurringExtraMonth);

    const newTotalInterest = round2(newAmort.totalInterest);
    const newTotalRecurringExtras = round2(recurringExtraMonth * months);
    const capitalizedDeltaCost = Math.max(0, principalDelta);
    const principalDiscountBenefit = Math.max(0, -principalDelta);
    const newExtraCosts = round2(newTotalRecurringExtras + upfrontFee + (capitalizeFee ? feeRaw : 0));

    // Costo total comparable incluyendo cualquier pago de activación hoy y ajustes de capital del acuerdo
    const newTotalCost = round2(safeActivation + baseAgreedPrincipal + (capitalizeFee ? feeRaw : 0) + newTotalInterest + newTotalRecurringExtras + upfrontFee);
    const currentTotalCost = round2(absorbedBalance + currentTotalInterest);

    const monthlyCashflowSavings = round2(currentSelectedQuota - newMonthlyQuota);
    const combinedQuotaBefore = fullPortfolioQuota;
    const combinedQuotaAfter = round2(remainingUnabsorbedQuota + newMonthlyQuota);
    const totalCostSavings = round2(currentTotalCost - newTotalCost);

    // Detectar compras a 0% o con tasa menor que perderían su beneficio al unificarse a una tasa mayor
    const preferentialWarnings = selectedSlices
        .filter(it => it.remCapital > 0 && (it.zeroInterest || it.eaRate + 0.25 < newEA))
        .map(it => ({
            txId: it.txId,
            accountId: it.accountId,
            title: it.title,
            remCapital: it.remCapital,
            currentEA: it.eaRate,
            zeroInterest: it.zeroInterest
        }));

    let verdict = 'not_recommended';
    if (totalCostSavings > 0 && monthlyCashflowSavings >= 0) verdict = 'ideal';
    else if (totalCostSavings > 0) verdict = 'cheaper_higher_quota';
    else if (monthlyCashflowSavings > 0) verdict = 'cashflow_only';

    const cap = computeDetailedBorrowingCapacity(monthId);
    const projectedCommittedMonthly = Math.max(0, round2(cap.committedMonthly - monthlyCashflowSavings));
    const currentBurdenPct = cap.baseIncome > 0 ? round2((cap.committedMonthly / cap.baseIncome) * 100) : 0;
    const projectedBurdenPct = cap.baseIncome > 0 ? round2((projectedCommittedMonthly / cap.baseIncome) * 100) : 0;

    return {
        valid: true,
        mode,
        destinationType: effDestType,
        destinationAccountId: effDestId,
        amortMethod: resolvedAmortMethod,
        graceCycles: Math.max(0, parseInt(graceCycles, 10) || 0),
        selectedCount: chosenAccounts.length,
        selectedItemCount: selectedSlices.length,
        unabsorbedItemCount: unabsorbedSlices.length,
        chosen: chosenAccounts,
        selectedSlices,
        rawSelectedBalance,
        totalBalance: absorbedBalance,
        absorbedBalance,
        remainingUnabsorbedBalance,
        remainingUnabsorbedQuota,
        activationPayment: safeActivation,
        netAbsorbedAfterActivation,
        agreedPrincipal: baseAgreedPrincipal,
        financedPrincipal,
        principalDelta,
        capitalizedDeltaCost,
        principalDiscountBenefit,
        weightedCurrentEA,
        newEA,
        newMonths: months,
        currentMaxMonths,
        currentMonthlyQuota: currentSelectedQuota,
        combinedQuotaBefore,
        combinedQuotaAfter,
        purePrincipalQuota,
        firstMonthBaseQuota,
        firstMonthQuota,
        lastMonthQuota,
        averageMonthlyQuota,
        newBaseQuota,
        newMonthlyQuota,
        activatedMgmtFeeMonthly,
        activatedCardInsMonthly,
        cardLimitCheck,
        preferentialWarnings,
        currentTotalInterest,
        newTotalInterest,
        newExtraCosts,
        upfrontFee,
        currentTotalCost,
        newTotalCost,
        monthlyCashflowSavings,
        totalCostSavings,
        currentBurdenPct,
        projectedBurdenPct,
        verdict
    };
};

const simulatePortfolioBuyout = ({
    selectedIds = [],
    sources = [],
    newRate = 0,
    newRateType = 'annual',
    newMonths = 24,
    monthlyInsurance = 0,
    originationFee = 0,
    capitalizeFee = false,
    destinationType = 'loan',
    destinationAccountId = '',
    newCardLimit = 0,
    customBuyoutAmount = null,
    amortMethod = 'auto',
    graceCycles = 0,
    monthId = getMonthId(currentDate)
} = {}) => {
    const [mY, mM] = String(monthId || '').split('-').map(Number);
    const refDt = (mY && mM && monthId !== getMonthId(currentDate))
        ? new Date(mY, mM - 1, 15, 12, 0, 0)
        : currentDate;

    return simulateDebtRestructure({
        mode: 'buyout',
        sources,
        selectedIds,
        customBuyoutAmount,
        destinationType: destinationType === 'credit_card' ? 'credit_card' : 'loan',
        destinationAccountId,
        newCardLimit,
        amortMethod,
        newRate,
        newRateType,
        newMonths,
        monthlyInsurance,
        originationFee,
        capitalizeFee,
        graceCycles,
        refDate: refDt
    });
};

const _allocRestructureTxId = (seedMs) => {
    let cand = Math.max(Date.now(), Number(seedMs) || Date.now());
    if (typeof window.allocUniqueTxId === 'function') {
        return window.allocUniqueTxId(cand);
    }
    const used = new Set((financeData.transactions || []).map(t => String(t?.id)));
    while (used.has(String(cand))) cand++;
    return cand;
};

const _formatLumenTxDate = (dtObj) => {
    const d = dtObj instanceof Date && !Number.isNaN(dtObj.getTime()) ? dtObj : new Date();
    return `${d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
};

const _resolveFinancialCategoryName = () => {
    const cats = financeData.categories?.expense || [];
    const fin = cats.find(c => /cuotas|intereses|financiero|deuda/i.test(stripLeadingEmoji(c.name || '')));
    if (fin) return fin.name;
    const otros = cats.find(c => /otros/i.test(stripLeadingEmoji(c.name || '')));
    return otros ? otros.name : (cats[0]?.name || 'Otros Gastos');
};

const executeDebtRestructure = ({
    mode = 'refinance', // 'refinance' | 'buyout'
    sources = [],
    selectedIds = [],
    agreedPrincipal = null,
    customBuyoutAmount = null,
    activationPayment = 0,
    activationSourceAccountId = '',
    destinationType = 'same', // 'same' | 'loan' | 'credit_card'
    destinationAccountId = '',
    newDestinationConfig = null, // { name, creditLimit, cutoffDay, paymentDay, payrollDeduction, institutionGroup }
    allowOverlimit = false,
    amortMethod = 'auto',
    newRate = 0,
    newRateType = 'annual',
    newMonths = 24,
    monthlyInsurance = 0,
    originationFee = 0,
    capitalizeFee = false,
    feeSourceAccountId = '',
    graceCycles = 0,
    freezeSourceCardLimit = false,
    archiveCancelledSources = false,
    description = '',
    effectiveDate = null,
    autoRefresh = true
} = {}) => {
    if (window.LumenSecurity?.isVaultLocked?.()) {
        return { ok: false, reason: 'Desbloquea Lumen antes de aplicar la operación.' };
    }

    const effDateObj = (effectiveDate instanceof Date && !Number.isNaN(effectiveDate.getTime()))
        ? effectiveDate
        : (typeof effectiveDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(effectiveDate)
            ? (() => { const [y, m, d] = effectiveDate.split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0); })()
            : new Date());

    const sim = simulateDebtRestructure({
        mode,
        sources,
        selectedIds,
        agreedPrincipal,
        customBuyoutAmount,
        activationPayment,
        destinationType,
        destinationAccountId,
        newCardLimit: newDestinationConfig?.creditLimit || 0,
        amortMethod,
        newRate,
        newRateType,
        newMonths,
        monthlyInsurance,
        originationFee,
        capitalizeFee,
        graceCycles,
        refDate: effDateObj
    });

    if (!sim.valid) {
        return { ok: false, reason: sim.reason || 'Revisa los datos de la operación.' };
    }

    if (sim.cardLimitCheck?.exceedsLimit && !allowOverlimit) {
        return {
            ok: false,
            code: 'OVER_CREDIT_LIMIT',
            reason: `El monto supera el cupo disponible de ${sim.cardLimitCheck.cardName} por ${formatMoney(sim.cardLimitCheck.overLimitAmount)}. Ajusta a compra parcial o autoriza sobrecupo.`
        };
    }

    if (sim.activationPayment > 0) {
        const actAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(activationSourceAccountId) && a.category === 'asset');
        if (!actAcc) {
            return { ok: false, reason: 'Selecciona la cuenta desde la que pagarás el abono de activación.' };
        }
    }

    const groupId = `rst_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const rootTxId = _allocRestructureTxId(effDateObj.getTime());
    const txMonthId = getMonthId(effDateObj);
    const txDateStr = _formatLumenTxDate(effDateObj);
    const finCat = _resolveFinancialCategoryName();

    const novationAllocations = [];
    const accountStateSnapshots = [];
    let createdAccountId = null;

    const captureAccountSnapshot = (accObj) => {
        if (!accObj || accountStateSnapshots.some(s => String(s.accountId) === String(accObj.id))) return;
        accountStateSnapshots.push({
            accountId: accObj.id,
            prev: JSON.parse(JSON.stringify({
                creditLimit: accObj.creditLimit,
                isArchived: !!accObj.isArchived,
                showWhenZero: !!accObj.showWhenZero,
                initialDebtTerm: accObj.initialDebtTerm,
                initialDebtQuota: accObj.initialDebtQuota,
                debtOriginal: accObj.debtOriginal,
                debtTotalQuotes: accObj.debtTotalQuotes,
                debtPaidQuotes: accObj.debtPaidQuotes,
                debtRate: accObj.debtRate,
                debtRateType: accObj.debtRateType,
                debtMonthlyPayment: accObj.debtMonthlyPayment,
                debtMonthlyFixedFees: accObj.debtMonthlyFixedFees,
                payrollDeduction: accObj.payrollDeduction,
                paymentDay: accObj.paymentDay,
                cutoffDay: accObj.cutoffDay,
                settledCycles: Array.isArray(accObj.settledCycles) ? [...accObj.settledCycles] : undefined,
                restructuredSinceTs: accObj.restructuredSinceTs,
                archivedPreAppEntries: Array.isArray(accObj.archivedPreAppEntries) ? [...accObj.archivedPreAppEntries] : undefined,
                isFrozenByAgreement: accObj.isFrozenByAgreement
            })),
            next: null
        });
    };

    // 1. Resolver o crear la obligación destino
    let targetAcc = null;
    if (destinationType === 'same') {
        targetAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(sim.chosen[0].id));
    } else if (sim.destinationAccountId && sim.destinationAccountId !== '__NEW_CARD__' && sim.destinationAccountId !== '__NEW_LOAN__') {
        targetAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(sim.destinationAccountId));
    }

    if (!targetAcc) {
        const cfg = newDestinationConfig || {};
        const rawName = String(cfg.name || (sim.destinationType === 'credit_card' ? 'TC Compra Cartera' : (mode === 'buyout' ? 'Compra de Cartera' : 'Crédito Refinanciado'))).trim();
        if (!rawName) {
            return { ok: false, reason: 'Ingresa un nombre válido para la nueva obligación destino.' };
        }

        if (sim.destinationType === 'credit_card') {
            if ((financeData.customAccounts || []).some(a => String(a.id).toLowerCase() === rawName.toLowerCase())) {
                return { ok: false, reason: 'Ya existe una cuenta o tarjeta con ese nombre. Selecciónala como tarjeta existente o usa otro nombre.' };
            }
            targetAcc = {
                id: rawName,
                name: rawName,
                category: 'credit_card',
                isDefault: false,
                showWhenZero: false,
                creditLimit: Math.max(0, round2(cfg.creditLimit || sim.financedPrincipal)),
                initialDebtTerm: sim.newMonths,
                initialDebtQuota: 0,
                cutoffDay: Math.max(1, Math.min(31, parseInt(cfg.cutoffDay, 10) || 15)),
                paymentDay: Math.max(1, Math.min(31, parseInt(cfg.paymentDay, 10) || 30)),
                rate: Math.max(0, parseFloat(newRate) || 0),
                rateType: newRateType,
                zeroInterestMax: 0,
                hasMgmtFee: false,
                mgmtFee: 0,
                mgmtFeeRule: 'balance_or_use',
                mgmtFeeWaiverType: 'spend',
                mgmtFeeWaiverSpend: 0,
                hasInsurance: round2(monthlyInsurance) > 0,
                insurancePerMillion: round2(monthlyInsurance),
                insuranceRule: 'fixed_if_debt',
                hasAdvanceFee: false,
                advanceFee: 0,
                notifRule: 'default',
                ...(cfg.institutionGroup ? { institutionGroup: String(cfg.institutionGroup).trim().slice(0, 42) } : {}),
                createdByRestructureTxId: rootTxId
            };
            financeData.customAccounts.push(targetAcc);
            createdAccountId = targetAcc.id;
        } else {
            const newLoanId = 'Deuda_' + _allocRestructureTxId(Date.now());
            const pDay = parseInt(cfg.paymentDay, 10);
            targetAcc = {
                id: newLoanId,
                name: rawName,
                category: 'debt',
                debtType: 'fixed',
                isDefault: false,
                showWhenZero: false,
                hasCreditLimit: false,
                creditLimit: 0,
                debtOriginal: sim.financedPrincipal,
                debtTotalQuotes: sim.newMonths,
                debtPaidQuotes: 0,
                debtRate: Math.max(0, parseFloat(newRate) || 0),
                debtRateType: newRateType,
                debtMonthlyPayment: sim.newMonthlyQuota,
                ...(round2(monthlyInsurance) > 0 ? { debtMonthlyFixedFees: round2(monthlyInsurance) } : {}),
                payrollDeduction: !!cfg.payrollDeduction,
                academicPeriod: '',
                cutoffDay: null,
                paymentDay: (pDay >= 1 && pDay <= 31) ? pDay : null,
                notifRule: 'default',
                ...(cfg.institutionGroup ? { institutionGroup: String(cfg.institutionGroup).trim().slice(0, 42) } : {}),
                createdByRestructureTxId: rootTxId
            };
            financeData.customAccounts.push(targetAcc);
            createdAccountId = targetAcc.id;
        }
    }

    if (!createdAccountId) {
        captureAccountSnapshot(targetAcc);
    }

    const cleanTargetName = stripLeadingEmoji(targetAcc.name);

    // 2. Absorber y saldar los ítems seleccionados en cada obligación origen
    let remainingPoolToAbsorb = sim.absorbedBalance;
    let remainingActivationCash = sim.activationPayment;
    const dischargeByAccount = new Map();

    // Preservar aportes pre-app si se va a renegociar o saldar un préstamo fijo
    sim.chosen.forEach(ch => {
        const srcAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(ch.id));
        if (!srcAcc) return;
        captureAccountSnapshot(srcAcc);
        if (srcAcc.category === 'debt' && srcAcc.debtType !== 'revolving' && String(srcAcc.id) === String(targetAcc.id)) {
            const preLedger = computeDebtContributionsLedger(srcAcc.id);
            const preAppOnly = (preLedger.entries || []).filter(e => e && e.isPreAppEstimate);
            if (preAppOnly.length > 0) {
                srcAcc.archivedPreAppEntries = preAppOnly.map(e => ({ ...e }));
            }
        }
    });

    sim.selectedSlices.forEach(slice => {
        if (remainingPoolToAbsorb <= 0.005) return;
        const applyAmt = Math.min(slice.remCapital, remainingPoolToAbsorb);
        if (applyAmt <= 0.005) return;

        remainingPoolToAbsorb = Math.max(0, round2(remainingPoolToAbsorb - applyAmt));
        dischargeByAccount.set(String(slice.accountId), round2((dischargeByAccount.get(String(slice.accountId)) || 0) + applyAmt));

        if (slice.kind === 'cc_tx') {
            const txObj = (financeData.transactions || []).find(t => !t.isDeleted && String(t.id) === String(slice.txId));
            if (txObj) {
                const inst = Math.max(1, parseInt(txObj.installments, 10) || 1);
                const prevPaid = Math.max(0, parseInt(txObj.paidInstallments, 10) || 0);
                const prevExtra = round2(txObj.extraPrincipalPaid || 0);

                novationAllocations.push({
                    kind: 'cc_tx',
                    accountId: slice.accountId,
                    txId: String(txObj.id),
                    amountApplied: applyAmt,
                    prevPaidInstallments: prevPaid,
                    prevExtraPrincipalPaid: prevExtra,
                    prevMonthlyQuota: txObj.monthlyQuota,
                    prevWasClosedByExtra: !!txObj.wasClosedByExtra,
                    prevRestructuredIntoId: txObj.restructuredIntoId || null
                });

                txObj.extraPrincipalPaid = round2(prevExtra + applyAmt);
                const remAfter = Math.max(0, round2(slice.remCapital - applyAmt));
                if (remAfter <= 0.02) {
                    txObj.paidInstallments = inst;
                    txObj.wasClosedByExtra = true;
                    txObj.restructuredIntoId = rootTxId;
                } else if (slice.amortMethod !== 'german') {
                    const remInst = Math.max(1, inst - prevPaid);
                    txObj.monthlyQuota = calculateAmortization(remAfter, remInst, slice.rate, slice.rateType, 'french').payment;
                }

                novationAllocations[novationAllocations.length - 1].nextState = {
                    paidInstallments: txObj.paidInstallments,
                    extraPrincipalPaid: txObj.extraPrincipalPaid,
                    monthlyQuota: txObj.monthlyQuota,
                    wasClosedByExtra: !!txObj.wasClosedByExtra,
                    restructuredIntoId: txObj.restructuredIntoId || null
                };
            }
        }
    });

    // 3. Emitir pago de activación real (si aplica) + asientos internos de descarga de novación por cada origen
    const createdChildTxIds = [];
    dischargeByAccount.forEach((totalAccDischarge, accIdStr) => {
        if (totalAccDischarge <= 0.005) return;
        const srcAcc = (financeData.customAccounts || []).find(a => String(a.id) === accIdStr);

        let cashLegAmt = 0;
        if (remainingActivationCash > 0.005 && activationSourceAccountId) {
            cashLegAmt = Math.min(totalAccDischarge, remainingActivationCash);
            remainingActivationCash = Math.max(0, round2(remainingActivationCash - cashLegAmt));

            const actTxId = _allocRestructureTxId(rootTxId + 1 + createdChildTxIds.length);
            financeData.transactions.push({
                id: actTxId,
                monthId: txMonthId,
                type: 'transfer',
                status: 'closed',
                account: activationSourceAccountId,
                toAccount: accIdStr,
                paymentMode: 'extraordinary',
                extraStrategy: 'reduce_term',
                description: `Pago activación acuerdo (${srcAcc ? stripLeadingEmoji(srcAcc.name) : cleanTargetName})`,
                amount: round2(cashLegAmt),
                date: txDateStr,
                isAdjustment: false,
                restructureGroupId: groupId,
                parentId: rootTxId
            });
            createdChildTxIds.push(actTxId);
        }

        const internalDischargeAmt = Math.max(0, round2(totalAccDischarge - cashLegAmt));
        if (internalDischargeAmt > 0.005) {
            const disTxId = _allocRestructureTxId(Math.max(1, rootTxId - 10 - createdChildTxIds.length));
            const isSameDest = String(accIdStr) === String(targetAcc.id);
            financeData.transactions.push({
                id: disTxId,
                monthId: txMonthId,
                type: 'income',
                status: 'closed',
                account: accIdStr,
                category: finCat,
                subcategory: 'General',
                description: isSameDest
                    ? `Cierre capital rediferido (${cleanTargetName})`
                    : `Cartera recogida → ${cleanTargetName}`,
                amount: internalDischargeAmt,
                date: txDateStr,
                isAdjustment: true,
                isInternalNovation: true,
                isNovationDischarge: true,
                restructureGroupId: groupId,
                parentId: rootTxId
            });
            createdChildTxIds.push(disTxId);
        }

        // Si un préstamo fijo origen distinto al destino quedó en $0, marcar sus cuotas como completadas
        if (srcAcc && String(srcAcc.id) !== String(targetAcc.id)) {
            const srcFull = sim.chosen.find(c => String(c.id) === accIdStr)?.fullAccountBalance || totalAccDischarge;
            const remOnSource = Math.max(0, round2(srcFull - totalAccDischarge));
            if (remOnSource <= 0.05) {
                if (srcAcc.category === 'debt' && srcAcc.debtType !== 'revolving') {
                    srcAcc.debtPaidQuotes = Math.max(1, parseInt(srcAcc.debtTotalQuotes, 10) || 1);
                }
                if (archiveCancelledSources) {
                    srcAcc.isArchived = true;
                    srcAcc.showWhenZero = false;
                }
            }
        }
    });

    // 4. Comisión inicial pagada de contado desde cuenta líquida (si no se capitalizó)
    if (!capitalizeFee && sim.upfrontFee > 0 && feeSourceAccountId) {
        const feeAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(feeSourceAccountId) && a.category === 'asset');
        if (feeAcc) {
            const feeTxId = _allocRestructureTxId(rootTxId + 40 + createdChildTxIds.length);
            financeData.transactions.push({
                id: feeTxId,
                monthId: txMonthId,
                type: 'expense',
                status: 'closed',
                account: feeAcc.id,
                category: finCat,
                subcategory: 'General',
                description: `Estudio / Comisión acuerdo (${cleanTargetName})`,
                amount: round2(sim.upfrontFee),
                date: txDateStr,
                isAdjustment: false,
                restructureGroupId: groupId,
                parentId: rootTxId
            });
            createdChildTxIds.push(feeTxId);
        }
    }

    // 5. Configurar parámetros en la cuenta destino si es Préstamo fijo o si se congeló cupo en Tarjeta
    if (targetAcc.category === 'debt' && targetAcc.debtType !== 'revolving') {
        targetAcc.debtOriginal = sim.financedPrincipal;
        targetAcc.debtTotalQuotes = sim.newMonths;
        targetAcc.debtPaidQuotes = 0;
        targetAcc.debtRate = Math.max(0, parseFloat(newRate) || 0);
        targetAcc.debtRateType = newRateType;
        targetAcc.debtMonthlyPayment = sim.newMonthlyQuota;
        if (round2(monthlyInsurance) > 0) {
            targetAcc.debtMonthlyFixedFees = round2(monthlyInsurance);
        } else {
            delete targetAcc.debtMonthlyFixedFees;
        }
        targetAcc.restructuredSinceTs = rootTxId;

        if (sim.graceCycles > 0 && typeof getCycleDueKey === 'function') {
            const payD = parseInt(targetAcc.paymentDay, 10) || effDateObj.getDate();
            const maxD = new Date(effDateObj.getFullYear(), effDateObj.getMonth() + 1, 0).getDate();
            const dueThisM = new Date(effDateObj.getFullYear(), effDateObj.getMonth(), Math.min(payD, maxD), 12, 0, 0);
            const key = getCycleDueKey(dueThisM);
            if (key) {
                if (!Array.isArray(targetAcc.settledCycles)) targetAcc.settledCycles = [];
                if (!targetAcc.settledCycles.includes(key)) targetAcc.settledCycles.push(key);
            }
        }
    } else if (targetAcc.category === 'credit_card') {
        if (freezeSourceCardLimit) {
            targetAcc.creditLimit = sim.cardLimitCheck
                ? Math.max(sim.financedPrincipal, sim.cardLimitCheck.projectedCardDebt)
                : sim.financedPrincipal;
            targetAcc.isFrozenByAgreement = true;
        }
        if (targetAcc.initialDebtQuota > 0 && sim.remainingUnabsorbedBalance <= 0.05) {
            targetAcc.initialDebtQuota = 0;
        }
    }

    // Guardar estado final (next) en cada snapshot de cuenta modificada para restauraciones desde Papelera
    accountStateSnapshots.forEach(snapEntry => {
        const refAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(snapEntry.accountId));
        if (!refAcc) return;
        snapEntry.next = JSON.parse(JSON.stringify({
            creditLimit: refAcc.creditLimit,
            isArchived: !!refAcc.isArchived,
            showWhenZero: !!refAcc.showWhenZero,
            initialDebtTerm: refAcc.initialDebtTerm,
            initialDebtQuota: refAcc.initialDebtQuota,
            debtOriginal: refAcc.debtOriginal,
            debtTotalQuotes: refAcc.debtTotalQuotes,
            debtPaidQuotes: refAcc.debtPaidQuotes,
            debtRate: refAcc.debtRate,
            debtRateType: refAcc.debtRateType,
            debtMonthlyPayment: refAcc.debtMonthlyPayment,
            debtMonthlyFixedFees: refAcc.debtMonthlyFixedFees,
            payrollDeduction: refAcc.payrollDeduction,
            paymentDay: refAcc.paymentDay,
            cutoffDay: refAcc.cutoffDay,
            settledCycles: Array.isArray(refAcc.settledCycles) ? [...refAcc.settledCycles] : undefined,
            restructuredSinceTs: refAcc.restructuredSinceTs,
            archivedPreAppEntries: Array.isArray(refAcc.archivedPreAppEntries) ? [...refAcc.archivedPreAppEntries] : undefined,
            isFrozenByAgreement: refAcc.isFrozenByAgreement
        }));
    });

    // 6. Registrar el asiento raíz de la nueva obligación reestructurada
    const defaultLabel = mode === 'buyout'
        ? `Compra de Cartera (${sim.chosen.map(c => c.name).join(' + ').slice(0, 44)})`
        : (targetAcc.category === 'credit_card' ? `Refinanciado ${cleanTargetName}` : `Reestructuración ${cleanTargetName}`);
    const cleanDesc = String(description || '').trim() || defaultLabel;

    const isInstallmentBearing = targetAcc.category === 'credit_card' || targetAcc.debtType === 'revolving';
    const rootTx = {
        id: rootTxId,
        monthId: txMonthId,
        type: 'expense',
        status: 'closed',
        account: targetAcc.id,
        category: finCat,
        subcategory: 'General',
        description: cleanDesc,
        amount: sim.financedPrincipal,
        date: txDateStr,
        isAdjustment: true,
        isDebtRestructure: true,
        restructureKind: mode,
        restructureGroupId: groupId,
        ...(createdAccountId ? { createdAccountId } : {}),
        ...(isInstallmentBearing ? {
            installments: sim.newMonths,
            paidInstallments: 0,
            rate: Math.max(0, parseFloat(newRate) || 0),
            rateType: newRateType,
            zeroInterest: (parseFloat(newRate) || 0) <= 0,
            amortMethodOverride: sim.amortMethod,
            graceCycles: sim.graceCycles,
            isPreferentialBuyout: mode === 'buyout' && (parseFloat(newRate) || 0) > 0,
            monthlyQuota: sim.newBaseQuota,
            totalWithInterest: round2(sim.financedPrincipal + sim.newTotalInterest)
        } : {}),
        novationAllocations,
        accountStateSnapshots,
        restructureMeta: {
            absorbedBalance: sim.absorbedBalance,
            agreedPrincipal: sim.agreedPrincipal,
            financedPrincipal: sim.financedPrincipal,
            principalDelta: sim.principalDelta,
            activationPayment: sim.activationPayment,
            newEA: sim.newEA,
            newMonths: sim.newMonths,
            amortMethod: sim.amortMethod,
            sourceNames: sim.chosen.map(c => c.name)
        }
    };

    financeData.transactions.push(rootTx);

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = false;
    if (autoRefresh && typeof updateDashboard === 'function') {
        updateDashboard();
    }

    return {
        ok: true,
        rootTxId,
        restructureGroupId: groupId,
        targetAccountId: targetAcc.id,
        targetAccountName: cleanTargetName,
        createdAccountId,
        simulation: sim
    };
};

const _applyAccountSnapshotFields = (accObj, stateObj) => {
    if (!accObj || !stateObj) return;
    const keys = [
        'creditLimit', 'isArchived', 'showWhenZero', 'initialDebtTerm', 'initialDebtQuota',
        'debtOriginal', 'debtTotalQuotes', 'debtPaidQuotes', 'debtRate', 'debtRateType',
        'debtMonthlyPayment', 'debtMonthlyFixedFees', 'payrollDeduction', 'paymentDay',
        'cutoffDay', 'settledCycles', 'restructuredSinceTs', 'archivedPreAppEntries', 'isFrozenByAgreement'
    ];
    keys.forEach(k => {
        if (stateObj[k] === undefined) {
            delete accObj[k];
        } else {
            accObj[k] = Array.isArray(stateObj[k]) ? JSON.parse(JSON.stringify(stateObj[k])) : stateObj[k];
        }
    });
};

const revertDebtRestructureMutations = (rootTx) => {
    if (!rootTx || !rootTx.isDebtRestructure || rootTx._restructureReverted) return false;

    if (Array.isArray(rootTx.novationAllocations)) {
        rootTx.novationAllocations.forEach(al => {
            if (al.kind !== 'cc_tx') return;
            const refTx = (financeData.transactions || []).find(t => String(t.id) === String(al.txId));
            if (!refTx) return;
            refTx.paidInstallments = Math.max(0, parseInt(al.prevPaidInstallments, 10) || 0);
            const prevExtra = round2(al.prevExtraPrincipalPaid || 0);
            if (prevExtra > 0) refTx.extraPrincipalPaid = prevExtra;
            else delete refTx.extraPrincipalPaid;

            if (al.prevMonthlyQuota !== undefined && al.prevMonthlyQuota !== null) {
                refTx.monthlyQuota = al.prevMonthlyQuota;
            }
            if (al.prevWasClosedByExtra) refTx.wasClosedByExtra = true;
            else delete refTx.wasClosedByExtra;

            if (al.prevRestructuredIntoId) refTx.restructuredIntoId = al.prevRestructuredIntoId;
            else delete refTx.restructuredIntoId;
        });
    }

    if (Array.isArray(rootTx.accountStateSnapshots)) {
        rootTx.accountStateSnapshots.forEach(snapEntry => {
            const refAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(snapEntry.accountId));
            if (refAcc && snapEntry.prev) {
                _applyAccountSnapshotFields(refAcc, snapEntry.prev);
            }
        });
    }

    if (rootTx.createdAccountId) {
        const createdAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(rootTx.createdAccountId));
        if (createdAcc) {
            const hasOtherActiveTxs = (financeData.transactions || []).some(t =>
                !t.isDeleted &&
                String(t.id) !== String(rootTx.id) &&
                String(t.restructureGroupId || '') !== String(rootTx.restructureGroupId || '__NONE__') &&
                (String(t.account) === String(createdAcc.id) || String(t.toAccount) === String(createdAcc.id))
            );
            if (!hasOtherActiveTxs) {
                createdAcc.isArchived = true;
                createdAcc.showWhenZero = false;
            }
        }
    }

    rootTx._restructureReverted = true;
    return true;
};

const reapplyDebtRestructureMutations = (rootTx) => {
    if (!rootTx || !rootTx.isDebtRestructure || !rootTx._restructureReverted) return false;

    if (Array.isArray(rootTx.novationAllocations)) {
        rootTx.novationAllocations.forEach(al => {
            if (al.kind !== 'cc_tx' || !al.nextState) return;
            const refTx = (financeData.transactions || []).find(t => String(t.id) === String(al.txId));
            if (!refTx) return;
            refTx.paidInstallments = al.nextState.paidInstallments;
            if (round2(al.nextState.extraPrincipalPaid || 0) > 0) {
                refTx.extraPrincipalPaid = round2(al.nextState.extraPrincipalPaid);
            }
            if (al.nextState.monthlyQuota !== undefined) refTx.monthlyQuota = al.nextState.monthlyQuota;
            if (al.nextState.wasClosedByExtra) refTx.wasClosedByExtra = true;
            if (al.nextState.restructuredIntoId) refTx.restructuredIntoId = al.nextState.restructuredIntoId;
        });
    }

    if (Array.isArray(rootTx.accountStateSnapshots)) {
        rootTx.accountStateSnapshots.forEach(snapEntry => {
            const refAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(snapEntry.accountId));
            if (refAcc && snapEntry.next) {
                _applyAccountSnapshotFields(refAcc, snapEntry.next);
            }
        });
    }

    if (rootTx.createdAccountId) {
        const createdAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(rootTx.createdAccountId));
        if (createdAcc) {
            createdAcc.isArchived = false;
        }
    }

    delete rootTx._restructureReverted;
    return true;
};

// ============================================================================
// CONVERSIÓN VIVA % E.A. <-> % M.V. Y REFERENCIA VOLUNTARIA TIBC / USURA (SFC)
// ============================================================================
const SFC_USURY_MODALITIES = Object.freeze([
    { key: 'consumo_ordinario', label: 'Consumo y ordinario (TC, libre inversión, vehículo, libranza)', shortLabel: 'Consumo y ordinario' },
    { key: 'consumo_bajo_monto', label: 'Consumo de bajo monto', shortLabel: 'Consumo bajo monto' },
    { key: 'productivo_mayor_monto', label: 'Crédito productivo de mayor monto', shortLabel: 'Productivo mayor monto' },
    { key: 'productivo_urbano', label: 'Crédito productivo urbano', shortLabel: 'Productivo urbano' },
    { key: 'productivo_rural', label: 'Crédito productivo rural', shortLabel: 'Productivo rural' },
    { key: 'popular_urbano', label: 'Crédito popular productivo urbano', shortLabel: 'Popular urbano' },
    { key: 'popular_rural', label: 'Crédito popular productivo rural', shortLabel: 'Popular rural' },
    { key: 'no_aplica', label: 'Vivienda / Hipotecario u otro régimen (sin validar TIBC)', shortLabel: 'Vivienda / Sin TIBC' }
]);

const _SFC_MODALITY_KEYS = new Set(SFC_USURY_MODALITIES.filter(m => m.key !== 'no_aplica').map(m => m.key));

const convertInterestRatePair = (rateVal, rateType = 'annual') => {
    const raw = typeof rateVal === 'string'
        ? parseFloat(rateVal.trim().replace(',', '.'))
        : Number(rateVal);
    if (!Number.isFinite(raw) || raw < 0) {
        return { valid: false, eaPct: 0, mvPct: 0, eaStr: '', mvStr: '' };
    }
    let eaPct = 0;
    let mvPct = 0;
    if (raw === 0) {
        eaPct = 0;
        mvPct = 0;
    } else if (rateType === 'monthly') {
        mvPct = Math.round(raw * 10000) / 10000;
        const mDec = raw / 100;
        eaPct = round2((Math.pow(1 + mDec, 12) - 1) * 100);
    } else {
        eaPct = Math.round(raw * 1000) / 1000;
        const mDec = Math.pow(1 + raw / 100, 1 / 12) - 1;
        mvPct = Math.round(mDec * 1000000) / 10000;
    }
    const fmtDec = (num, maxDec) => num.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: maxDec });
    return {
        valid: true,
        eaPct,
        mvPct,
        eaStr: fmtDec(eaPct, 3),
        mvStr: fmtDec(mvPct, 4)
    };
};

const _normalizeIsoDateOnly = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return '';
    const isoM = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (isoM) return `${isoM[1]}-${isoM[2]}-${isoM[3]}`;
    const dmyM = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
    if (dmyM) return `${dmyM[3]}-${String(dmyM[2]).padStart(2, '0')}-${String(dmyM[1]).padStart(2, '0')}`;
    const dt = new Date(s);
    if (!Number.isNaN(dt.getTime())) {
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }
    return '';
};

const _classifySfcModalityKey = (rawName) => {
    const norm = String(rawName || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
    if (!norm) return '';
    if (norm.includes('bajo monto')) return 'consumo_bajo_monto';
    if (norm.includes('consumo') && norm.includes('ordinario')) return 'consumo_ordinario';
    if (norm.includes('popular') && norm.includes('urbano')) return 'popular_urbano';
    if (norm.includes('popular') && norm.includes('rural')) return 'popular_rural';
    if (norm.includes('productivo') && norm.includes('mayor monto')) return 'productivo_mayor_monto';
    if (norm.includes('productivo') && norm.includes('urbano')) return 'productivo_urbano';
    if (norm.includes('productivo') && norm.includes('rural')) return 'productivo_rural';
    if (norm === 'consumo') return 'consumo_ordinario';
    return '';
};

const _parseSfcTibcRows = (rows) => {
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const bestByMod = {};
    let globalLatestValidTo = '';
    let globalLatestValidFrom = '';
    let globalResolution = '';

    rows.forEach((row) => {
        if (!row || typeof row !== 'object') return;
        const keys = Object.keys(row);
        const pickByRegex = (rx) => {
            const k = keys.find(name => rx.test(name));
            return k ? row[k] : '';
        };

        const rawMod = pickByRegex(/modalidad|tipo.*credito|nombre.*credito|clase/i);
        const modKey = _classifySfcModalityKey(rawMod);
        if (!modKey || !_SFC_MODALITY_KEYS.has(modKey)) return;

        const rawRate = pickByRegex(/tasa|ibc|interes|valor|porcentaje/i);
        const cleanRateStr = String(rawRate || '').replace(/%/g, '').replace(/\s+/g, '').replace(',', '.');
        let ibcPct = parseFloat(cleanRateStr);
        if (!Number.isFinite(ibcPct) || ibcPct <= 0) return;
        if (ibcPct > 0 && ibcPct < 1.5) ibcPct = round2(ibcPct * 100);
        else ibcPct = round2(ibcPct);
        if (ibcPct <= 1 || ibcPct > 150) return;

        const validFrom = _normalizeIsoDateOnly(pickByRegex(/vigencia.*desde|desde|fecha.*ini|inicio/i));
        const validTo = _normalizeIsoDateOnly(pickByRegex(/vigencia.*hasta|hasta|fecha.*fin|fin/i));
        const resolution = String(pickByRegex(/resoluc/i) || '').trim().slice(0, 64);

        const prev = bestByMod[modKey];
        const curSort = validTo || validFrom || '';
        const prevSort = prev ? (prev.validTo || prev.validFrom || '') : '';
        if (!prev || curSort > prevSort) {
            bestByMod[modKey] = {
                ibcPct,
                usuryPct: round2(ibcPct * 1.5),
                validFrom,
                validTo,
                resolution,
                rawLabel: String(rawMod || '').trim().slice(0, 90)
            };
        }
        if (validTo && validTo > globalLatestValidTo) {
            globalLatestValidTo = validTo;
            globalLatestValidFrom = validFrom || globalLatestValidFrom;
            if (resolution) globalResolution = resolution;
        }
    });

    if (Object.keys(bestByMod).length === 0) return null;
    return {
        source: 'datos.gov.co/pare-7x5i',
        mode: 'sfc_official',
        fetchedAt: new Date().toISOString(),
        validFrom: globalLatestValidFrom,
        validTo: globalLatestValidTo,
        resolution: globalResolution,
        modalities: bestByMod
    };
};

const getStoredSfcTibcReference = () => {
    const ref = financeData?.sfcTibcRef;
    if (!ref || typeof ref !== 'object' || !ref.modalities || typeof ref.modalities !== 'object') return null;
    const validKeys = Object.keys(ref.modalities).filter(k => _SFC_MODALITY_KEYS.has(k) && Number(ref.modalities[k]?.ibcPct) > 0);
    if (validKeys.length === 0) return null;
    return ref;
};

const saveSfcTibcReference = (refPayload) => {
    if (!refPayload || typeof refPayload !== 'object' || !refPayload.modalities) return false;
    const cleanMods = {};
    Object.entries(refPayload.modalities).forEach(([k, entry]) => {
        if (!_SFC_MODALITY_KEYS.has(k) || !entry) return;
        const ibc = round2(Number(entry.ibcPct) || 0);
        if (ibc <= 0 || ibc > 150) return;
        cleanMods[k] = {
            ibcPct: ibc,
            usuryPct: round2(ibc * 1.5),
            validFrom: _normalizeIsoDateOnly(entry.validFrom || refPayload.validFrom || ''),
            validTo: _normalizeIsoDateOnly(entry.validTo || refPayload.validTo || ''),
            resolution: String(entry.resolution || refPayload.resolution || '').trim().slice(0, 64),
            rawLabel: String(entry.rawLabel || '').trim().slice(0, 90)
        };
    });
    if (Object.keys(cleanMods).length === 0) return false;
    financeData.sfcTibcRef = {
        source: String(refPayload.source || 'manual').slice(0, 64),
        mode: refPayload.mode === 'sfc_official' ? 'sfc_official' : 'manual',
        fetchedAt: refPayload.fetchedAt || new Date().toISOString(),
        validFrom: _normalizeIsoDateOnly(refPayload.validFrom || ''),
        validTo: _normalizeIsoDateOnly(refPayload.validTo || ''),
        resolution: String(refPayload.resolution || '').trim().slice(0, 64),
        modalities: cleanMods
    };
    if (!globalThis.LumenSecurity?.isVaultLocked?.()) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
    return true;
};

const clearSfcTibcReference = () => {
    if (financeData && Object.prototype.hasOwnProperty.call(financeData, 'sfcTibcRef')) {
        delete financeData.sfcTibcRef;
    }
    if (!globalThis.LumenSecurity?.isVaultLocked?.()) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
    return true;
};

const evaluateRateAgainstSfcUsury = (rateVal, rateType = 'annual', modalityKey = 'consumo_ordinario', refDate = currentDate) => {
    const pair = convertInterestRatePair(rateVal, rateType);
    const modMeta = SFC_USURY_MODALITIES.find(m => m.key === modalityKey) || SFC_USURY_MODALITIES[0];

    if (!pair.valid) {
        return { ...pair, status: 'empty', modalityKey: modMeta.key, modalityLabel: modMeta.shortLabel };
    }
    if (modMeta.key === 'no_aplica') {
        return {
            ...pair,
            status: 'not_applicable',
            modalityKey: 'no_aplica',
            modalityLabel: modMeta.shortLabel,
            ibcPct: null,
            usuryPct: null
        };
    }

    const stored = getStoredSfcTibcReference();
    const entry = stored?.modalities?.[modMeta.key] || null;
    if (!entry || !(entry.ibcPct > 0)) {
        return {
            ...pair,
            status: 'unconfigured',
            modalityKey: modMeta.key,
            modalityLabel: modMeta.shortLabel,
            ibcPct: null,
            usuryPct: null
        };
    }

    const refDt = (refDate instanceof Date && !Number.isNaN(refDate.getTime())) ? refDate : new Date();
    const todayIso = `${refDt.getFullYear()}-${String(refDt.getMonth() + 1).padStart(2, '0')}-${String(refDt.getDate()).padStart(2, '0')}`;
    const validTo = _normalizeIsoDateOnly(entry.validTo || stored.validTo || '');
    const validFrom = _normalizeIsoDateOnly(entry.validFrom || stored.validFrom || '');
    const ibcPct = round2(entry.ibcPct);
    const usuryPct = round2(entry.usuryPct || (ibcPct * 1.5));
    const resolution = entry.resolution || stored.resolution || '';

    if (validTo && todayIso > validTo) {
        return {
            ...pair,
            status: 'expired',
            modalityKey: modMeta.key,
            modalityLabel: modMeta.shortLabel,
            ibcPct,
            usuryPct,
            validFrom,
            validTo,
            resolution,
            source: stored.source
        };
    }

    let status = 'within';
    if (pair.eaPct > usuryPct + 0.01) status = 'exceeds';
    else if (pair.eaPct >= usuryPct - 0.5) status = 'near';

    return {
        ...pair,
        status,
        modalityKey: modMeta.key,
        modalityLabel: modMeta.shortLabel,
        ibcPct,
        usuryPct,
        diffFromUsury: round2(pair.eaPct - usuryPct),
        validFrom,
        validTo,
        resolution,
        source: stored.source
    };
};

let _lastSfcTibcSyncAt = 0;
const fetchSfcTibcFromDatosGov = async ({ timeoutMs = 7000, bypassCooldown = false } = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.()) {
        return { ok: false, reason: 'Desbloquea Lumen antes de consultar las tasas de referencia.' };
    }
    const nowTs = Date.now();
    if (!bypassCooldown && _lastSfcTibcSyncAt > 0 && (nowTs - _lastSfcTibcSyncAt) < 30000) {
        const waitSec = Math.ceil((30000 - (nowTs - _lastSfcTibcSyncAt)) / 1000);
        return { ok: false, cooldown: true, waitSec, reason: `Espera ${waitSec} s para volver a consultar.` };
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, reason: 'No hay conexión a internet. Puedes ingresar la TIBC manualmente o trabajar sin alerta de usura.' };
    }

    let timedOut = false;
    const tryFetchJson = async (url) => {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const tid = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        try {
            const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
            if (!resp.ok) return null;
            return await resp.json();
        } catch (err) {
            if (err?.name === 'AbortError') timedOut = true;
            return null;
        } finally {
            if (tid) clearTimeout(tid);
        }
    };

    const candidateUrls = [
        'https://www.datos.gov.co/resource/pare-7x5i.json?$limit=80&$order=vigencia_hasta%20DESC',
        'https://www.datos.gov.co/resource/pare-7x5i.json?$limit=80&$order=hasta%20DESC',
        'https://www.datos.gov.co/resource/pare-7x5i.json?$limit=120'
    ];

    let parsedRef = null;
    for (let i = 0; i < candidateUrls.length; i++) {
        const rawRows = await tryFetchJson(candidateUrls[i]);
        if (Array.isArray(rawRows) && rawRows.length > 0) {
            parsedRef = _parseSfcTibcRows(rawRows);
            if (parsedRef) break;
        }
        if (timedOut) break;
    }

    if (!parsedRef) {
        return {
            ok: false,
            timedOut,
            reason: timedOut
                ? 'La consulta a Datos Abiertos tardó más de 7 segundos. Puedes reintentar luego o editar manualmente.'
                : 'No se pudo obtener la tabla TIBC desde Datos Abiertos (datos.gov.co). Puedes ingresarla manualmente.'
        };
    }

    saveSfcTibcReference(parsedRef);
    _lastSfcTibcSyncAt = Date.now();
    return {
        ok: true,
        reference: financeData.sfcTibcRef,
        modalityCount: Object.keys(parsedRef.modalities).length
    };
};

// Estrategia de negociación, tasa de equilibrio, Libre Seguro Diario y ruta Ley 1555 de 2012
const computeRestructureRescueInsights = (sim) => {
    if (!sim || !sim.valid) return null;

    const dailySafeRelief = round2((sim.monthlyCashflowSavings || 0) / 30);
    const extraCostTotal = sim.totalCostSavings < 0 ? Math.abs(round2(sim.totalCostSavings)) : 0;

    const params = typeof getTaxParams === 'function' ? getTaxParams() : null;
    const smmlv = round2(params?.smmlv || 0);
    const maxCap880Smmlv = smmlv > 0 ? round2(880 * smmlv) : 0;
    const eligibleUnder880 = maxCap880Smmlv > 0 ? (sim.financedPrincipal <= maxCap880Smmlv) : null;

    let breakEvenEA = null;
    let extraMonthlyToBreakEven = 0;
    let monthsSavedWithExtra = 0;
    let lumpSumToBreakEven = 0;

    if (extraCostTotal > 100 && sim.financedPrincipal > 0 && sim.newMonths > 0) {
        const recurringTotal = round2(
            Math.max(0, round2(sim.newTotalCost - sim.activationPayment - sim.financedPrincipal - sim.newTotalInterest))
        );
        const nonInterestTotal = round2(sim.activationPayment + sim.financedPrincipal + recurringTotal);
        const allowedInterestBudget = round2(sim.currentTotalCost - nonInterestTotal);

        if (allowedInterestBudget > 0 && sim.newEA > 0) {
            let lo = 0;
            let hi = Math.max(sim.newEA, 1);
            for (let i = 0; i < 30; i++) {
                const mid = (lo + hi) / 2;
                const probe = calculateAmortization(sim.financedPrincipal, sim.newMonths, mid, 'annual', sim.amortMethod || 'french');
                if (probe.totalInterest > allowedInterestBudget) hi = mid;
                else lo = mid;
            }
            breakEvenEA = round2(lo);
        }

        // Simular abono extra mensual a capital (reducción de plazo) para anular el sobrecosto
        const mRateDec = _rateToMonthlyDec(sim.newEA, 'annual');
        if (mRateDec > 0 && allowedInterestBudget >= 0) {
            const simExtraMonthly = (extraM) => {
                let bal = sim.financedPrincipal;
                let totInt = 0;
                let m = 0;
                const fixedGermanPrin = round2(sim.financedPrincipal / sim.newMonths);
                const baseFixedPay = sim.newBaseQuota;
                while (bal > 0.5 && m < sim.newMonths) {
                    m++;
                    const iM = round2(bal * mRateDec);
                    totInt = round2(totInt + iM);
                    let baseCap = sim.amortMethod === 'german'
                        ? Math.min(bal, fixedGermanPrin)
                        : Math.min(bal, Math.max(0, round2(baseFixedPay - iM)));
                    if (baseCap <= 0) baseCap = Math.min(bal, fixedGermanPrin);
                    const totalCapPay = Math.min(bal, round2(baseCap + extraM));
                    bal = Math.max(0, round2(bal - totalCapPay));
                }
                return { totInt, monthsUsed: m };
            };

            const maxProbe = simExtraMonthly(sim.financedPrincipal);
            if (maxProbe.totInt <= allowedInterestBudget) {
                let loE = 0;
                let hiE = sim.financedPrincipal;
                let bestRes = maxProbe;
                for (let i = 0; i < 28; i++) {
                    const midE = (loE + hiE) / 2;
                    const r = simExtraMonthly(midE);
                    if (r.totInt <= allowedInterestBudget) {
                        hiE = midE;
                        bestRes = r;
                    } else {
                        loE = midE;
                    }
                }
                extraMonthlyToBreakEven = Math.ceil(hiE / 1000) * 1000;
                monthsSavedWithExtra = Math.max(0, sim.newMonths - bestRes.monthsUsed);
            }

            // Simular abono único extraordinario en el mes 1 (ej. prima) para neutralizar el sobrecosto
            const simLumpSum = (lumpAmt) => {
                const startBal = Math.max(0, round2(sim.financedPrincipal - lumpAmt));
                if (startBal <= 0.5) return 0;
                const a = calculateAmortization(startBal, sim.newMonths, sim.newEA, 'annual', sim.amortMethod || 'french');
                return a.totalInterest;
            };
            if (simLumpSum(sim.financedPrincipal) <= allowedInterestBudget) {
                let loL = 0;
                let hiL = sim.financedPrincipal;
                for (let i = 0; i < 26; i++) {
                    const midL = (loL + hiL) / 2;
                    if (simLumpSum(midL) <= allowedInterestBudget) hiL = midL;
                    else loL = midL;
                }
                lumpSumToBreakEven = Math.ceil(hiL / 10000) * 10000;
            }
        }
    }

    return {
        dailySafeRelief,
        extraCostTotal,
        breakEvenEA,
        extraMonthlyToBreakEven,
        monthsSavedWithExtra,
        lumpSumToBreakEven,
        smmlv,
        maxCap880Smmlv,
        eligibleUnder880
    };
};

    const api = Object.freeze({
        calculateFianzaAmount,
        calculateAmortization,
        resolveDebtMonthlyFixedFees,
        getDebtMonthlyQuotaBreakdown,
        getDirectBridgeReliefForLiability,
        getCommittedMonthlyDebtQuotas,
        calculateBorrowingCapacity,
        computeDebtContributionsLedger,
        computeDebtPlannerSimulation,
        computeDetailedBorrowingCapacity,
        simulateCreditLoan,
        compareCreditOffers,
        getRefinanceEligibleDebts,
        getRestructureSourceBreakdown,
        simulateDebtRestructure,
        simulatePortfolioBuyout,
        executeDebtRestructure,
        revertDebtRestructureMutations,
        reapplyDebtRestructureMutations,
        SFC_USURY_MODALITIES,
        convertInterestRatePair,
        getStoredSfcTibcReference,
        saveSfcTibcReference,
        clearSfcTibcReference,
        evaluateRateAgainstSfcUsury,
        fetchSfcTibcFromDatosGov,
        computeRestructureRescueInsights
    });

    Object.assign(globalThis, api);
    globalThis.LumenCreditos = api;
})();