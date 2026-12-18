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

// P. Comparador de Ofertas de Crédito (Banco A vs. Banco B)
const compareCreditOffers = ({ principal = 0, offerA = {}, offerB = {} }) => {
    const amt = Math.max(0, round2(principal));

    const evaluateOffer = (rawOffer, fallbackName) => {
        const name = String(rawOffer.name || '').trim() || fallbackName;
        const periods = Math.max(1, Math.min(360, parseInt(rawOffer.periods, 10) || 12));
        const rate = Math.max(0, Math.min(100, parseFloat(rawOffer.rate) || 0));
        const rateType = rawOffer.rateType === 'monthly' ? 'monthly' : 'annual';
        const monthlyInsurance = Math.max(0, round2(rawOffer.monthlyInsurance));
        const upfrontFee = Math.max(0, round2(rawOffer.upfrontFee));

        const amort = calculateAmortization(amt, periods, rate, rateType);
        const baseQuota = amort.payment;
        const monthlyQuota = amt > 0 ? round2(baseQuota + monthlyInsurance) : 0;
        const totalInterest = amort.totalInterest;
        const totalInsurance = amt > 0 ? round2(monthlyInsurance * periods) : 0;
        const totalExtraCost = amt > 0 ? round2(totalInterest + totalInsurance + upfrontFee) : 0;
        const totalCost = amt > 0 ? round2(amt + totalExtraCost) : 0;

        const monthlyRateDecimal = amort.monthlyRate;
        const effectiveAnnualRatePct = rateType === 'annual'
            ? rate
            : round2((Math.pow(1 + monthlyRateDecimal, 12) - 1) * 100);

        return {
            name,
            periods,
            rate,
            rateType,
            monthlyInsurance,
            upfrontFee,
            baseQuota,
            monthlyQuota,
            totalInterest,
            totalInsurance,
            totalExtraCost,
            totalCost,
            effectiveAnnualRatePct
        };
    };

    const resA = evaluateOffer(offerA, 'Banco A');
    const resB = evaluateOffer(offerB, 'Banco B');

    if (amt <= 0) {
        return { valid: false, principal: 0, resA, resB, winner: null, totalSavings: 0, monthlyDiff: 0, higherQuotaWarning: false };
    }

    const diffTotal = round2(resA.totalCost - resB.totalCost);
    let winner = 'tie';
    if (diffTotal < -1) winner = 'A';
    else if (diffTotal > 1) winner = 'B';

    const totalSavings = Math.abs(diffTotal);
    const monthlyDiff = Math.abs(round2(resA.monthlyQuota - resB.monthlyQuota));

    // Detectar si el banco ganador en costo total exige una cuota mensual más alta (ej. menor plazo)
    const higherQuotaWarning =
        (winner === 'A' && resA.monthlyQuota > resB.monthlyQuota + 1) ||
        (winner === 'B' && resB.monthlyQuota > resA.monthlyQuota + 1);

    return {
        valid: true,
        principal: amt,
        resA,
        resB,
        winner,
        totalSavings,
        monthlyDiff,
        higherQuotaWarning
    };
};

// G. Simulador de Planificador de Deudas (Avalancha / Bola de Nieve)
const computeDebtPlannerSimulation = ({ monthId, strategy = 'avalanche', extraMonthly = 0, primaMode = 'both' }) => {
    const snap = computeBalancesUpTo(monthId);
    const allPositiveDebts = financeData.customAccounts
        .filter(a => (a.category === 'debt' || a.category === 'credit_card') && snap.bals[a.id] > 0)
        .map(a => {
            const bal = round2(snap.bals[a.id]);
            let rate = 0, minPay = 0;
            if (a.category === 'debt') {
                rate = a.debtRateType === 'annual' ? (Math.pow(1 + (a.debtRate || 0) / 100, 1 / 12) - 1) * 100 : (a.debtRate || 0);
                const qInfo = getDebtMonthlyQuotaBreakdown(a, bal);
                if (a.debtType === 'revolving') {
                    minPay = qInfo.subQuotas > 0
                        ? qInfo.subQuotas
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
            const fixedFee = (a.category === 'debt' && a.debtType !== 'revolving')
                ? round2(getDebtMonthlyQuotaBreakdown(a, bal).baseFixedFees || 0)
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

    allClosed.forEach(t => {
        if (t.type === 'transfer' && String(t.toAccount) === String(debtId)) {
            const pAmt = round2(t.amount || 0);
            if (pAmt <= 0) return;
            const srcObj = getAccountObj(t.account);
            const isExtra = t.paymentMode === 'extraordinary';
            const isBridge = String(t.account || '').startsWith('CxC_');
            if (!isExtra) regularInstallmentCountInApp++;

            transferMap.set(String(t.id), {
                id: String(t.id),
                sortTs: Number(t.id) || 0,
                dateLabel: String(t.date || '').split(',')[0] || t.monthId || '',
                monthId: getTxMonthId(t),
                principal: pAmt,
                interest: 0,
                extraFees: 0,
                sourceName: stripLeadingEmoji(srcObj?.name || 'Cuenta'),
                isExtraordinary: isExtra,
                isBridgePay: isBridge,
                isLibranza: false
            });
        } else if (t.type === 'income' && Array.isArray(t.linkedLibranzas)) {
            t.linkedLibranzas.forEach((lib, idx) => {
                if (String(lib?.debtId || lib?.id || lib?.accountId || '') !== String(debtId)) return;
                const libCap = round2(lib.principal ?? lib.amount ?? 0);
                const libInt = round2(lib.interest || 0);
                const libFees = round2(lib.extraFees || 0);
                if (libCap <= 0 && libInt <= 0 && libFees <= 0) return;
                if ((lib.quoteStep ?? 1) > 0) regularInstallmentCountInApp++;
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
    if (acc.debtType !== 'revolving') {
        const totalQuotes = Math.max(1, parseInt(acc.debtTotalQuotes, 10) || 1);
        const paidQuotes = Math.max(0, parseInt(acc.debtPaidQuotes, 10) || 0);
        const origDebt = round2(acc.debtOriginal || 0);
        const rate = parseRateInput(acc.debtRate || 0);
        const rateType = acc.debtRateType || 'monthly';

        preAppQuotesCount = Math.max(0, paidQuotes - regularInstallmentCountInApp);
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

const getDebtMonthlyQuotaBreakdown = (debtAcc, currentBal) => {
    const bal = Math.max(0, round2(currentBal || 0));
    const subPurchases = getPendingRevolvingPurchases(debtAcc.id);
    const subQuotas = round2(subPurchases.reduce((s, p) => s + p.nextQuota, 0));
    const subCapital = round2(subPurchases.reduce((s, p) => s + p.remCapital, 0));
    const subPrincipal = round2(subPurchases.reduce((s, p) => s + p.nextPrincipal, 0));
    const subInterest = round2(subPurchases.reduce((s, p) => s + p.nextInterest, 0));

    let baseBal = 0;
    let baseQuota = 0;
    let basePrincipal = 0;
    let baseInterest = 0;
    let baseFixedFees = 0;

    if (debtAcc.debtType !== 'revolving') {
        baseBal = Math.max(0, round2(bal - subCapital));
        const totalQuotes = Math.max(1, parseInt(debtAcc.debtTotalQuotes, 10) || 1);
        const paidQuotes = Math.max(0, parseInt(debtAcc.debtPaidQuotes, 10) || 0);
        if (baseBal > 0 && paidQuotes < totalQuotes) {
            const rateVal = parseRateInput(debtAcc.debtRate || 0);
            const amort = calculateAmortization(
                debtAcc.debtOriginal || baseBal,
                totalQuotes,
                rateVal,
                debtAcc.debtRateType || 'monthly'
            );
            const feeInfo = resolveDebtMonthlyFixedFees(debtAcc, amort.payment);
            baseFixedFees = feeInfo.fixedFees;

            let configuredTotalQ = round2(debtAcc.debtMonthlyPayment || 0);
            if (configuredTotalQ === 0) configuredTotalQ = round2(amort.payment + baseFixedFees);

            baseInterest = round2(baseBal * amort.monthlyRate);
            const isLastInstallment = paidQuotes === (totalQuotes - 1);

            if (isLastInstallment) {
                basePrincipal = baseBal;
                baseQuota = round2(basePrincipal + baseInterest + baseFixedFees);
            } else {
                const rawServiceQ = Math.max(0, round2(configuredTotalQ - baseFixedFees));
                const effServiceQ = Math.min(rawServiceQ > 0 ? rawServiceQ : amort.payment, round2(baseBal + baseInterest));
                basePrincipal = Math.min(baseBal, Math.max(0, round2(effServiceQ - baseInterest)));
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
        totalFixedFees: baseFixedFees,
        totalQuota: round2(baseQuota + subQuotas),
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
        const schedule = (res.schedule || []).map(r => ({
            period: r.period,
            payment: round2(r.payment),
            principal: round2(r.principal),
            interest: round2(r.interest),
            balance: round2(r.balance)
        }));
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
        .filter(a => (a.category === 'credit_card' || a.category === 'debt') && round2(snap.bals[a.id] || 0) > 0)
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
                        const amortP = calculateAmortization(pCap, pRem, pRateVal, p.rateType || 'monthly');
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

const simulatePortfolioBuyout = ({
    selectedIds = [],
    newRate = 0,
    newRateType = 'annual',
    newMonths = 24,
    monthlyInsurance = 0,
    originationFee = 0,
    monthId = getMonthId(currentDate)
} = {}) => {
    const allDebts = getRefinanceEligibleDebts(monthId);
    const idSet = new Set((selectedIds || []).map(String));
    const chosen = allDebts.filter(d => idSet.has(String(d.id)));

    if (chosen.length === 0) {
        return { valid: false, reason: 'Selecciona al menos una tarjeta o préstamo con saldo.' };
    }

    const totalBalance = round2(chosen.reduce((s, d) => s + d.balance, 0));
    const currentMonthlyQuota = round2(chosen.reduce((s, d) => s + d.currentQuota, 0));
    const currentTotalInterest = round2(chosen.reduce((s, d) => s + d.estFutureInterest, 0));
    const currentMaxMonths = Math.max(...chosen.map(d => d.estMonths), 1);
    const weightedCurrentEA = totalBalance > 0
        ? round2(chosen.reduce((s, d) => s + (d.eaRate * d.balance), 0) / totalBalance)
        : 0;

    const months = Math.max(1, Math.min(180, parseInt(newMonths, 10) || 24));
    const rateVal = Math.max(0, parseFloat(newRate) || 0);
    const insMonth = Math.max(0, round2(monthlyInsurance || 0));
    const feeUpfront = Math.max(0, round2(originationFee || 0));

    const newAmort = calculateAmortization(totalBalance, months, rateVal, newRateType);
    const newEA = rateVal > 0
        ? (newRateType === 'annual' ? round2(rateVal) : round2((Math.pow(1 + rateVal / 100, 12) - 1) * 100))
        : 0;

    const newBaseQuota = round2(newAmort.payment);
    const newMonthlyQuota = round2(newBaseQuota + insMonth);
    const newTotalInterest = round2(newAmort.totalInterest);
    const newTotalInsurance = round2(insMonth * months);
    const newExtraCosts = round2(newTotalInsurance + feeUpfront);
    const newTotalCost = round2(totalBalance + newTotalInterest + newExtraCosts);
    const currentTotalCost = round2(totalBalance + currentTotalInterest);

    const monthlyCashflowSavings = round2(currentMonthlyQuota - newMonthlyQuota);
    const totalCostSavings = round2(currentTotalCost - newTotalCost);

    let verdict = 'not_recommended';
    if (totalCostSavings > 0 && monthlyCashflowSavings >= 0) verdict = 'ideal';
    else if (totalCostSavings > 0) verdict = 'cheaper_higher_quota';
    else if (monthlyCashflowSavings > 0) verdict = 'cashflow_only';

    return {
        valid: true,
        selectedCount: chosen.length,
        chosen,
        totalBalance,
        weightedCurrentEA,
        newEA,
        newMonths: months,
        currentMaxMonths,
        currentMonthlyQuota,
        newBaseQuota,
        newMonthlyQuota,
        currentTotalInterest,
        newTotalInterest,
        newExtraCosts,
        currentTotalCost,
        newTotalCost,
        monthlyCashflowSavings,
        totalCostSavings,
        verdict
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
        simulatePortfolioBuyout
    });

    Object.assign(globalThis, api);
    globalThis.LumenCreditos = api;
})();