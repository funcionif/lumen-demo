// ============================================================
// JS/ROTATIVOS.JS — MOTOR DE TARJETAS DE CRÉDITO Y CUPOS ROTATIVOS
// Propósito único: ciclos de corte/pago, compras y disposiciones pendientes,
// pago mínimo, proyección de extracto, abono extraordinario y asesor de tarjeta.
// ============================================================
(() => {
    'use strict';

    // K. Asesor: ¿Con qué tarjeta pago hoy?
const evaluateBestCreditCardForPurchase = (purchaseAmount = 0, installments = 1, refDate = currentDate) => {
    const amt = Math.max(0, round2(purchaseAmount));
    const inst = Math.max(1, parseInt(installments, 10) || 1);
    const cards = financeData.customAccounts.filter(a => a.category === 'credit_card');
    if (cards.length === 0) return { cards: [], bestCard: null };

    const currSnap = computeBalancesUpTo(getMonthId(refDate));
    const cleanRef = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const y = cleanRef.getFullYear();
    const m = cleanRef.getMonth();

    const evaluated = cards.map(card => {
        const debt = Math.max(0, round2(currSnap.bals[card.id] || 0));
        const limit = round2(card.creditLimit || 0);
        const available = round2(limit - debt);
        const hasEnoughCredit = limit <= 0 || amt <= 0 || available >= amt;

        const cDay = Math.max(1, Math.min(31, parseInt(card.cutoffDay, 10) || 15));
        const pDay = Math.max(1, Math.min(31, parseInt(card.paymentDay, 10) || 30));

        const daysInCurr = new Date(y, m + 1, 0).getDate();
        let nextCut;
        if (cleanRef.getDate() <= cDay) {
            nextCut = new Date(y, m, Math.min(cDay, daysInCurr));
        } else {
            const daysInNext = new Date(y, m + 2, 0).getDate();
            nextCut = new Date(y, m + 1, Math.min(cDay, daysInNext));
        }

        const cutY = nextCut.getFullYear();
        const cutM = nextCut.getMonth();
        const payMonthOffset = pDay > cDay ? 0 : 1;
        const daysInPayM = new Date(cutY, cutM + payMonthOffset + 1, 0).getDate();
        const payDate = new Date(cutY, cutM + payMonthOffset, Math.min(pDay, daysInPayM));

        const daysToCutoff = Math.max(0, Math.round((nextCut - cleanRef) / 86400000));
        const daysToPayment = Math.max(1, Math.round((payDate - cleanRef) / 86400000));

        const est = calculateCardMinPaymentEstimate(card, debt, refDate);
        const liveCycle = getCardCycleActivity(card, refDate);
        const waiverType = card.mgmtFeeWaiverType || 'spend';
        const waiverSpend = round2(card.mgmtFeeWaiverSpend || 0);

        let missingForWaiver = 0;
        let wouldUnlockWaiver = false;
        let waiverSavedAmt = 0;

        if (est.hasMgmtFee && !liveCycle.hasChargedMgmtFee && liveCycle.cycleSpend < waiverSpend && (waiverType === 'spend' || waiverType === 'either') && waiverSpend > 0) {
            missingForWaiver = Math.max(0, round2(waiverSpend - liveCycle.cycleSpend));
            if (amt > 0 && amt >= missingForWaiver) {
                wouldUnlockWaiver = true;
                waiverSavedAmt = round2(card.mgmtFee || 0);
            }
        }

        const zeroIntMax = parseInt(card.zeroInterestMax, 10) || 0;
        const oneQuotaZero = window.LumenCalc?.isOneInstallmentZeroInterest ? window.LumenCalc.isOneInstallmentZeroInterest(card) : true;
        const cardAmortMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(card) : 'german';
        const isZeroInterest = (inst === 1 && oneQuotaZero) || (zeroIntMax > 0 && inst <= zeroIntMax) || (card.rate || 0) <= 0;
        let interestCost = 0;
        let monthlyQuota = amt > 0 ? round2(amt / inst) : 0;

        if (!isZeroInterest && amt > 0) {
            const amort = calculateAmortization(amt, inst, card.rate || 0, card.rateType || 'monthly', cardAmortMethod);
            interestCost = amort.totalInterest;
            monthlyQuota = amort.payment;
        }

        const newUtilPct = limit > 0 ? round2(((debt + amt) / limit) * 100) : 0;

        let score = daysToPayment;
        if (!hasEnoughCredit) score -= 1000;
        if (wouldUnlockWaiver) score += 45;
        if (!est.hasMgmtFee || est.mgmtFeeStatus === 'waived') score += 12;
        if (inst > 1 && isZeroInterest) score += 25;
        if (interestCost > 0) score -= Math.min(35, interestCost / 2000);
        if (newUtilPct > 75) score -= 12;

        const reasons = [];
        reasons.push(`${daysToPayment} días hasta el pago (corte en ${daysToCutoff}d)`);
        if (wouldUnlockWaiver) reasons.push(`Ahorras ${formatMoney(waiverSavedAmt)} de cuota de manejo`);
        else if (missingForWaiver > 0) reasons.push(`Faltan ${formatMoney(missingForWaiver)} en compras para exonerar manejo`);
        else if (est.mgmtFeeStatus === 'waived') reasons.push('Cuota de manejo ya exonerada');
        if (inst > 1) {
            reasons.push(isZeroInterest ? `0% interés hasta ${zeroIntMax || inst} cuotas` : `Interés estimado: ${formatMoney(interestCost)}`);
        }

        return {
            id: card.id,
            name: stripLeadingEmoji(card.name),
            isDefault: !!card.isDefault,
            debt,
            limit,
            available,
            hasEnoughCredit,
            newUtilPct,
            daysToCutoff,
            daysToPayment,
            payDateStr: `${payDate.getDate()} ${getShortMonthLabel(payDate).toLowerCase()}.`,
            wouldUnlockWaiver,
            waiverSavedAmt,
            missingForWaiver,
            mgmtFeeStatus: est.mgmtFeeStatus,
            isZeroInterest,
            interestCost,
            monthlyQuota,
            score: round2(score),
            reasons
        };
    });

    evaluated.sort((a, b) => b.score - a.score);
    return { cards: evaluated, bestCard: evaluated[0] || null };
};

const calculateCardStatementProjection = (card, currentDebt, monthOffset = 0, refDate = currentDate) => {
    const cDay = Math.max(1, Math.min(31, parseInt(card.cutoffDay, 10) || 15));
    const pDay = Math.max(1, Math.min(31, parseInt(card.paymentDay, 10) || 30));

    // Anclar cada columna al mes calendario de pago (-1 = mes anterior, 0 = mes actual, +1..+4 = próximos 4 meses)
    const payTotalMonths = monthOffset;
    const payDaysInMonth = new Date(refDate.getFullYear(), refDate.getMonth() + payTotalMonths + 1, 0).getDate();
    const payDateObj = new Date(refDate.getFullYear(), refDate.getMonth() + payTotalMonths, Math.min(pDay, payDaysInMonth));

    const cutTotalMonths = pDay <= cDay ? payTotalMonths - 1 : payTotalMonths;
    const cutDaysInMonth = new Date(refDate.getFullYear(), refDate.getMonth() + cutTotalMonths + 1, 0).getDate();
    const cutDateObj = new Date(refDate.getFullYear(), refDate.getMonth() + cutTotalMonths, Math.min(cDay, cutDaysInMonth));

    // Offset de pago que corresponde al ciclo activo actual de la tarjeta
    const baseCutMonthOffset = refDate.getDate() <= cDay ? 0 : 1;
    const activePayOffset = pDay <= cDay ? baseCutMonthOffset + 1 : baseCutMonthOffset;
    const cycleDelta = monthOffset - activePayOffset;

    const shortLabel = `${getShortMonthLabel(payDateObj).toUpperCase()} ${String(payDateObj.getFullYear()).slice(-2)}`;
    const rawFullLabel = payDateObj.toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
    const fullMonthLabel = rawFullLabel.charAt(0).toUpperCase() + rawFullLabel.slice(1);
    const cutoffDateLabel = cutDateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
    const paymentDateLabel = payDateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });

    const prevCutDays = new Date(cutDateObj.getFullYear(), cutDateObj.getMonth(), 0).getDate();
    const prevCutDateObj = new Date(cutDateObj.getFullYear(), cutDateObj.getMonth() - 1, Math.min(cDay, prevCutDays), 23, 59, 59);
    const cycleStartMs = prevCutDateObj.getTime() + 1000;
    const cycleEndMs = new Date(cutDateObj.getFullYear(), cutDateObj.getMonth(), cutDateObj.getDate(), 23, 59, 59).getTime();

    const nextCutProbe = new Date(cutDateObj.getFullYear(), cutDateObj.getMonth() + 1, 1);
    const nextCutDays = new Date(nextCutProbe.getFullYear(), nextCutProbe.getMonth() + 1, 0).getDate();
    const payWinStartMs = cycleEndMs + 1;
    const payWinEndMs = new Date(nextCutProbe.getFullYear(), nextCutProbe.getMonth(), Math.min(cDay, nextCutDays), 23, 59, 59, 999).getTime();
    const cyclePayData = getPaymentsInWindowForLiability(card, payWinStartMs, payWinEndMs);
    const cyclePayments = cyclePayData.payments;

    const calcInstallmentIdxForPayDate = (p, targetPayDate) => {
        if (!p.nextPayDate) return p.paidInstallments;
        const mDiff = (targetPayDate.getFullYear() - p.nextPayDate.getFullYear()) * 12 + (targetPayDate.getMonth() - p.nextPayDate.getMonth());
        if (mDiff < 0) return -1;
        return p.paidInstallments + mDiff;
    };

    const cardAmortMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(card) : 'french';
    const projectInstallmentStep = (p, targetIdx) => {
        if (targetIdx < p.paidInstallments || targetIdx >= p.installments) return null;
        const effAmortMethod = (p.tx?.amortMethodOverride === 'german' || p.tx?.amortMethodOverride === 'french')
            ? p.tx.amortMethodOverride
            : cardAmortMethod;
        const rt = p.retermAnchor || null;
        const amort = rt
            ? calculateAmortization(round2(rt.amount), rt.newRemainingInstallments, p.rate, p.rateType, effAmortMethod)
            : calculateAmortization(round2(p.tx.amount), p.installments, p.rate, p.rateType, effAmortMethod);
        const remCountStart = Math.max(1, p.installments - p.paidInstallments);
        const fixedGermanPrin = round2(round2(p.remCapital) / remCountStart);
        const stepQuota = rt
            ? (p._baseSchedQ > 0 ? round2(p._baseSchedQ) : amort.payment)
            : ((p.tx.monthlyQuota && p.tx.monthlyQuota > 0) ? round2(p.tx.monthlyQuota) : amort.payment);
        let simCap = round2(p.remCapital);
        for (let idx = p.paidInstallments; idx <= targetIdx; idx++) {
            if (simCap <= 0.01) return null;
            const stepInt = round2(simCap * amort.monthlyRate);
            const isLast = idx === p.installments - 1;
            let stepPrin, stepPay;
            if (effAmortMethod === 'german') {
                stepPrin = isLast ? simCap : Math.min(simCap, fixedGermanPrin);
                stepPay = round2(stepPrin + stepInt);
            } else {
                stepPay = isLast ? round2(simCap + stepInt) : Math.min(stepQuota, round2(simCap + stepInt));
                stepPrin = Math.min(simCap, Math.max(0, round2(stepPay - stepInt)));
            }
            if (idx === targetIdx) {
                return { amount: round2(stepPay), principal: stepPrin, interest: stepInt, remCapital: simCap };
            }
            simCap = Math.max(0, round2(simCap - stepPrin));
        }
        return null;
    };

    if (cycleDelta === 0) {
        const est = calculateCardMinPaymentEstimate(card, currentDebt, cutDateObj);
        const pending = getPendingCardPurchases(card.id, refDate);
        const items = [];

        pending.forEach(p => {
            const targetIdx = calcInstallmentIdxForPayDate(p, payDateObj);
            const step = projectInstallmentStep(p, targetIdx);
            if (!step) return;
            items.push({
                kind: 'deferred',
                txId: p.tx.id,
                title: stripLeadingEmoji(p.tx.description),
                subtitle: `Cuota ${targetIdx + 1} de ${p.installments}`,
                amount: step.amount,
                principal: step.principal,
                interest: step.interest,
                remCapital: step.remCapital
            });
        });

        if (est.initialQuotaApplied > 0) {
            items.push({
                kind: 'initial',
                title: 'Cuota deuda inicial',
                subtitle: window.LumenCalc?.getCardAmortLabel
                    ? window.LumenCalc.getCardAmortLabel(card, est.initialTerm, est.isInitialFallbackTerm)
                    : (est.isInitialFallbackTerm ? `Proyección estándar ${est.initialTerm} cuotas` : 'Cuota fija configurada'),
                amount: est.initialQuotaApplied,
                principal: est.initialPrincipalApplied,
                interest: est.initialInterestApplied,
                remCapital: est.unallocatedDebt
            });
        }
        if (est.mgmtFeeAmt > 0) {
            items.push({
                kind: 'fee',
                title: 'Cuota de manejo',
                subtitle: est.mgmtWaiverDetail || 'Cargo mensual de administración',
                amount: est.mgmtFeeAmt,
                principal: 0,
                interest: est.mgmtFeeAmt
            });
        } else if (est.hasMgmtFee && est.mgmtFeeStatus === 'waived') {
            items.push({
                kind: 'fee',
                title: 'Cuota de manejo',
                subtitle: `Exonerada • ${est.mgmtWaiverDetail}`,
                amount: 0,
                principal: 0,
                interest: 0,
                isWaived: true
            });
        }
        if (est.insuranceAmt > 0) {
            items.push({
                kind: 'fee',
                title: 'Seguro de vida deudores',
                subtitle: `Cálculo ${est.insuranceDetailLabel}`,
                amount: est.insuranceAmt,
                principal: 0,
                interest: est.insuranceAmt
            });
        }

        const isMarkedPreAppSettled = isLiabilityCycleMarkedSettled(card, payDateObj);
        const payDateIso = toLocalIsoDateStr(payDateObj);
        const diffPayDays = Math.ceil((payDateObj - refDate) / (1000 * 3600 * 24));
        const badgeText = isMarkedPreAppSettled
            ? 'Pagado'
            : (diffPayDays === 0 ? 'Vence hoy' : (diffPayDays < 0 ? `Venció hace ${Math.abs(diffPayDays)}d` : `En ${diffPayDays}d`));

        return {
            monthOffset,
            isCurrentCycle: true,
            isPreAppSettled: isMarkedPreAppSettled,
            payDateIso,
            shortLabel,
            fullMonthLabel,
            cutoffDateLabel,
            paymentDateLabel,
            badgeText,
            minPayment: isMarkedPreAppSettled ? 0 : round2(items.reduce((s, it) => s + it.amount, 0)),
            debtAtCutoff: est.debt,
            cycleSpend: est.cycleSpend,
            cycleTxCount: est.cycleTxCount,
            items: isMarkedPreAppSettled ? [] : items,
            payments: cyclePayments,
            isHistorical: false
        };
    }

    if (cycleDelta > 0) {
        const baseEst = calculateCardMinPaymentEstimate(card, currentDebt, refDate);
        const pending = getPendingCardPurchases(card.id);
        const items = [];
        let projectedDebtAtCutoff = 0;

        pending.forEach(p => {
            const targetIdx = calcInstallmentIdxForPayDate(p, payDateObj);
            const step = projectInstallmentStep(p, targetIdx);
            if (step && step.remCapital > 0) {
                projectedDebtAtCutoff = round2(projectedDebtAtCutoff + step.remCapital);
                items.push({
                    kind: 'deferred',
                    txId: p.tx.id,
                    title: stripLeadingEmoji(p.tx.description),
                    subtitle: `Cuota ${targetIdx + 1} de ${p.installments}`,
                    amount: step.amount,
                    principal: step.principal,
                    interest: step.interest,
                    remCapital: step.remCapital
                });
            }
        });

        const initTerm = Math.max(1, parseInt(card.initialDebtTerm, 10) || 12);
        const initAmortMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(card) : 'french';
        const initAmortProj = baseEst.unallocatedDebt > 0
            ? calculateAmortization(baseEst.unallocatedDebt, initTerm, parseFloat(card.rate) || 0, card.rateType || 'monthly', initAmortMethod)
            : { payment: 0, monthlyRate: 0 };
        const safeProjInitQ = resolveSafeCardInitialQuota(card.initialDebtQuota, baseEst.unallocatedDebt);
        const isGermanProj = initAmortMethod === 'german' && safeProjInitQ <= 0;
        const fixedGermanInitPrin = initTerm > 0 ? round2(baseEst.unallocatedDebt / initTerm) : baseEst.unallocatedDebt;
        const initStepQuota = safeProjInitQ > 0 ? safeProjInitQ : initAmortProj.payment;
        let simUnalloc = round2(baseEst.unallocatedDebt || 0);
        for (let stepIdx = 0; stepIdx < cycleDelta && simUnalloc > 0.01; stepIdx++) {
            const stepInt = round2(simUnalloc * initAmortProj.monthlyRate);
            const stepPrin = isGermanProj
                ? Math.min(simUnalloc, fixedGermanInitPrin)
                : Math.min(simUnalloc, Math.max(0, round2(initStepQuota - stepInt)));
            simUnalloc = Math.max(0, round2(simUnalloc - (stepPrin > 0 ? stepPrin : Math.min(simUnalloc, initStepQuota))));
        }
        const remUnallocAtCutoff = simUnalloc;
        if (remUnallocAtCutoff > 0 && initStepQuota > 0) {
            const projInt = round2(remUnallocAtCutoff * initAmortProj.monthlyRate);
            let qInit, qInitPrin;
            if (isGermanProj) {
                qInitPrin = cycleDelta >= initTerm - 1 ? remUnallocAtCutoff : Math.min(remUnallocAtCutoff, fixedGermanInitPrin);
                qInit = round2(qInitPrin + projInt);
            } else {
                qInit = round2(Math.min(round2(remUnallocAtCutoff + projInt), initStepQuota));
                qInitPrin = Math.max(0, round2(qInit - projInt));
            }
            projectedDebtAtCutoff = round2(projectedDebtAtCutoff + remUnallocAtCutoff);
            items.push({
                kind: 'initial',
                title: 'Cuota deuda inicial',
                subtitle: `Proyección +${cycleDelta} mes${cycleDelta > 1 ? 'es' : ''}`,
                amount: qInit,
                principal: qInitPrin,
                interest: projInt,
                remCapital: remUnallocAtCutoff
            });
        }

        const hasMgmtFee = !!card.hasMgmtFee && round2(card.mgmtFee || 0) > 0;
        const mgmtFeeRule = card.mgmtFeeRule || (card.mgmtFeeOnlyWithDebt === false ? 'always' : 'balance_or_use');
        if (hasMgmtFee && card.mgmtFeeWaiverType !== 'agreement' && (mgmtFeeRule === 'always' || projectedDebtAtCutoff > 0)) {
            const waiverIncome = round2(card.mgmtFeeWaiverIncome || 0);
            const waiverAccountId = card.mgmtFeeWaiverAccountId || '';
            const waiverType = card.mgmtFeeWaiverType || 'spend';
            const projMonthId = getMonthId(cutDateObj);
            const scheduledInflow = waiverAccountId ? getProjectedAccountInflowsForMonth(waiverAccountId, projMonthId) : 0;

            let isFutureWaived = false;
            if ((waiverType === 'account_income' || waiverType === 'either') && waiverIncome > 0 && waiverAccountId) {
                if (scheduledInflow >= waiverIncome) {
                    isFutureWaived = true;
                } else if (waiverAccountId === getDefaultAccountId(true)) {
                    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
                    if (salCfg) {
                        const salMetrics = calculateLaborMetrics(salCfg, cutDateObj);
                        if (salMetrics.net >= waiverIncome) isFutureWaived = true;
                    }
                }
            }

            if (isFutureWaived) {
                const accName = stripLeadingEmoji(getAccountObj(waiverAccountId).name);
                items.push({
                    kind: 'fee',
                    title: 'Cuota de manejo',
                    subtitle: `Exonerada por ingresos proyectados (${accName})`,
                    amount: 0,
                    principal: 0,
                    interest: 0,
                    isWaived: true
                });
            } else {
                items.push({
                    kind: 'fee',
                    title: 'Cuota de manejo',
                    subtitle: 'Cargo mensual proyectado',
                    amount: round2(card.mgmtFee),
                    principal: 0,
                    interest: round2(card.mgmtFee)
                });
            }
        }

        const hasInsurance = !!card.hasInsurance && round2(card.insurancePerMillion || 0) > 0;
        if (hasInsurance && projectedDebtAtCutoff > 0) {
            const insRate = round2(card.insurancePerMillion || 0);
            const insRule = card.insuranceRule || 'per_million_min1';
            let insAmt = 0;
            if (insRule === 'fixed_if_debt') insAmt = insRate;
            else if (insRule === 'per_million_ceil') insAmt = round2(Math.max(1, Math.ceil(projectedDebtAtCutoff / 1000000)) * insRate);
            else if (insRule === 'per_million_exact') insAmt = round2((projectedDebtAtCutoff / 1000000) * insRate);
            else insAmt = round2(Math.max(1, projectedDebtAtCutoff / 1000000) * insRate);

            items.push({
                kind: 'fee',
                title: 'Seguro de vida deudores',
                subtitle: 'Proyección sobre saldo al corte',
                amount: insAmt,
                principal: 0,
                interest: insAmt
            });
        }

        const minPayment = round2(items.reduce((s, it) => s + it.amount, 0));
        return {
            monthOffset,
            isCurrentCycle: false,
            shortLabel,
            fullMonthLabel,
            cutoffDateLabel,
            paymentDateLabel,
            badgeText: `En ${cycleDelta} mes${cycleDelta > 1 ? 'es' : ''}`,
            minPayment,
            debtAtCutoff: projectedDebtAtCutoff,
            cycleSpend: 0,
            cycleTxCount: 0,
            items,
            payments: [],
            isHistorical: false
        };
    }

    // Extracto de ciclo anterior (cycleDelta < 0): saldo exacto hasta el segundo de cierre del corte
    const refDayStart = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
    const diffHistPayDays = Math.round((payDateObj.getTime() - refDayStart.getTime()) / 86400000);
    const isMarkedPreAppSettled = isLiabilityCycleMarkedSettled(card, payDateObj);
    const payDateIso = toLocalIsoDateStr(payDateObj);

    let rawCutBal = 0;
    financeData.transactions.forEach(t => {
        if (t.isDeleted || !isTxClosed(t) || (t.isSharedTrip && t.paidBy === 'companion')) return;
        const txMs = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, cutDateObj).getTime();
        const isInitialCardSetup = !!(t.isAdjustment && t.account === card.id && /^Saldo Inicial/i.test(stripLeadingEmoji(t.description || '')));
        // Si el extracto sigue abierto por vencer y NO fue marcado como pagado previamente, incluir el Saldo Inicial
        if (txMs > cycleEndMs && !(diffHistPayDays >= 0 && isInitialCardSetup && !isMarkedPreAppSettled)) return;
        const amt = round2(t.amount);
        if (t.account === card.id) {
            if (t.type === 'expense' || t.type === 'transfer') rawCutBal = round2(rawCutBal + amt);
            else if (t.type === 'income') rawCutBal = round2(rawCutBal - amt);
        }
        if (t.type === 'transfer' && t.toAccount === card.id) {
            rawCutBal = round2(rawCutBal - amt);
        }
    });
    const debtAtCutoff = Math.max(0, rawCutBal);

    // Si el extracto ya cortó pero su fecha límite de pago aún no vence, mostrar lo pendiente real de ese extracto
    if (diffHistPayDays >= 0) {
        if (isMarkedPreAppSettled) {
            return {
                monthOffset,
                isCurrentCycle: false,
                isBilledOpenCycle: true,
                isPreAppSettled: true,
                payDateIso,
                shortLabel,
                fullMonthLabel,
                cutoffDateLabel,
                paymentDateLabel,
                badgeText: 'Pagado',
                minPayment: 0,
                debtAtCutoff,
                cycleSpend: 0,
                cycleTxCount: 0,
                items: [],
                payments: cyclePayments,
                isHistorical: false
            };
        }

        const billedEst = debtAtCutoff > 0 ? calculateCardMinPaymentEstimate(card, Math.min(Math.max(0, round2(currentDebt || 0)), debtAtCutoff), cutDateObj) : null;
        const billedItems = [];

        if (billedEst) {
            const pending = getPendingCardPurchases(card.id, cutDateObj)
                .filter(p => calcInstallmentIdxForPayDate(p, payDateObj) === p.paidInstallments);
            const billedAmortMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(card) : 'french';
            pending.forEach(p => {
                const effBilledMethod = (p.tx?.amortMethodOverride === 'german' || p.tx?.amortMethodOverride === 'french')
                    ? p.tx.amortMethodOverride
                    : billedAmortMethod;
                const amort = calculateAmortization(round2(p.tx.amount), p.installments, p.rate, p.rateType, effBilledMethod);
                const row = amort.schedule[p.paidInstallments] || { principal: p.nextQuota, interest: 0 };
                billedItems.push({
                    kind: 'deferred',
                    txId: p.tx.id,
                    title: stripLeadingEmoji(p.tx.description),
                    subtitle: `Cuota ${p.nextPeriod} de ${p.installments}`,
                    amount: p.nextQuota,
                    principal: Math.min(p.remCapital, row.principal),
                    interest: row.interest,
                    remCapital: p.remCapital
                });
            });

            if (!cyclePayData.hasOrdinaryInstallmentTx) {
                if (billedEst.initialQuotaApplied > 0) {
                    billedItems.push({
                        kind: 'initial',
                        title: 'Cuota deuda al corte',
                        subtitle: window.LumenCalc?.getCardAmortLabel
                            ? window.LumenCalc.getCardAmortLabel(card, billedEst.initialTerm, billedEst.isInitialFallbackTerm)
                            : (billedEst.isInitialFallbackTerm ? `Proyección estándar ${billedEst.initialTerm} cuotas` : 'Cuota fija configurada'),
                        amount: billedEst.initialQuotaApplied,
                        principal: billedEst.initialPrincipalApplied,
                        interest: billedEst.initialInterestApplied
                    });
                }
                if (billedEst.mgmtFeeAmt > 0) {
                    billedItems.push({
                        kind: 'fee',
                        title: 'Cuota de manejo',
                        subtitle: billedEst.mgmtWaiverDetail || 'Cargo mensual de administración',
                        amount: billedEst.mgmtFeeAmt,
                        principal: 0,
                        interest: billedEst.mgmtFeeAmt
                    });
                }
                if (billedEst.insuranceAmt > 0) {
                    billedItems.push({
                        kind: 'fee',
                        title: 'Seguro de vida deudores',
                        subtitle: `Cálculo ${billedEst.insuranceDetailLabel}`,
                        amount: billedEst.insuranceAmt,
                        principal: 0,
                        interest: billedEst.insuranceAmt
                    });
                }
            }
        }

        const rawMin = round2(billedItems.reduce((s, it) => s + it.amount, 0));
        const remMin = cyclePayData.hasOrdinaryInstallmentTx && billedItems.length === 0
            ? 0
            : Math.max(0, round2(rawMin - (billedItems.some(i => i.kind === 'initial') ? cyclePayData.ordinaryPaidTotal : 0)));
        const isSettled = remMin <= 0.01 && (cyclePayments.length > 0 || debtAtCutoff <= 0.01);

        return {
            monthOffset,
            isCurrentCycle: false,
            isBilledOpenCycle: true,
            isPreAppSettled: false,
            payDateIso,
            shortLabel,
            fullMonthLabel,
            cutoffDateLabel,
            paymentDateLabel,
            badgeText: isSettled ? 'Pagado' : (diffHistPayDays === 0 ? 'Vence hoy' : `En ${diffHistPayDays}d`),
            minPayment: remMin,
            debtAtCutoff,
            cycleSpend: billedEst ? billedEst.cycleSpend : 0,
            cycleTxCount: billedEst ? billedEst.cycleTxCount : 0,
            items: billedItems,
            payments: cyclePayments,
            isHistorical: false
        };
    }

    const histExpenses = financeData.transactions
        .filter(t => !t.isDeleted && t.account === card.id && t.type === 'expense' && !t.isAdjustment && isTxClosed(t))
        .filter(t => { const tMs = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, cutDateObj).getTime(); return tMs >= cycleStartMs && tMs <= cycleEndMs; })
        .map(t => ({
            kind: 'historical_exp',
            txId: t.id,
            title: stripLeadingEmoji(t.description),
            subtitle: t.installments > 1 ? `Compra a ${t.installments} cuotas` : t.date,
            amount: round2(t.amount),
            principal: round2(t.amount),
            interest: 0
        }));

    const histTotal = round2(histExpenses.reduce((s, it) => s + it.amount, 0));

    return {
        monthOffset,
        isCurrentCycle: false,
        shortLabel,
        fullMonthLabel,
        cutoffDateLabel,
        paymentDateLabel,
        badgeText: 'Cerrado',
        minPayment: histTotal,
        debtAtCutoff,
        cycleSpend: histTotal,
        cycleTxCount: histExpenses.length,
        items: histExpenses,
        payments: cyclePayments,
        isHistorical: true
    };
};

const getCardCycleActivity = (card, refDate = currentDate) => {
    const cDay = Math.max(1, Math.min(31, parseInt(card.cutoffDay, 10) || 15));
    const y = refDate.getFullYear();
    const m = refDate.getMonth();
    const daysInCurrMonth = new Date(y, m + 1, 0).getDate();

    let cycleStart, cycleEnd;
    if (refDate.getDate() <= cDay) {
        const prevMonthDays = new Date(y, m, 0).getDate();
        const prevCutoff = new Date(y, m - 1, Math.min(cDay, prevMonthDays), 23, 59, 59, 999);
        cycleStart = new Date(prevCutoff.getTime() + 1);
        cycleEnd = new Date(y, m, Math.min(cDay, daysInCurrMonth), 23, 59, 59, 999);
    } else {
        const currCutoff = new Date(y, m, Math.min(cDay, daysInCurrMonth), 23, 59, 59, 999);
        const nextMonthDays = new Date(y, m + 2, 0).getDate();
        cycleStart = new Date(currCutoff.getTime() + 1);
        cycleEnd = new Date(y, m + 1, Math.min(cDay, nextMonthDays), 23, 59, 59, 999);
    }

    let cycleSpend = 0;
    let cycleTxCount = 0;
    let hasChargedMgmtFee = false;
    let hasChargedInsurance = false;
    const startMs = cycleStart.getTime();
    const endMs = cycleEnd.getTime();

    financeData.transactions.forEach(t => {
        const isCardUse = t.type === 'expense' || (t.type === 'transfer' && String(t.toAccount || '').startsWith('CxC_'));
        if (!t.isDeleted && !(t.isSharedTrip && t.paidBy === 'companion') && t.account === card.id && isCardUse && !t.isAdjustment && isTxClosed(t)) {
            const txMs = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, refDate).getTime();
            if (txMs >= startMs && txMs <= endMs) {
                const cleanDesc = stripLeadingEmoji(t.description || '');
                if (/^Cuota de manejo\b/i.test(cleanDesc)) {
                    hasChargedMgmtFee = true;
                    return;
                }
                if (/^Seguro vida deudores\b/i.test(cleanDesc)) {
                    hasChargedInsurance = true;
                    return;
                }
                if (t.isInterestCharge || /^Intereses\b/i.test(cleanDesc)) {
                    return;
                }
                cycleSpend = round2(cycleSpend + round2(t.amount));
                cycleTxCount++;
            }
        }
    });

    return { cycleStart, cycleEnd, cycleSpend, cycleTxCount, hasChargedMgmtFee, hasChargedInsurance };
};

const resolveSafeCardInitialQuota = (rawQuota, debtAmount = 0) => {
    const q = round2(rawQuota || 0);
    if (q <= 0) return 0;
    // Si hay saldo relevante (>= $5.000) y se guardó un número entre 1 y 120 (cuotas escritas por error), ignorarlo
    if (q <= 120 && round2(debtAmount || 0) >= 5000) return 0;
    return q;
};

const getCardLinkedAccountCycleInflows = (accountId, cycleInfo, includePending = false) => {
    if (!accountId || !cycleInfo?.cycleStart || !cycleInfo?.cycleEnd) return 0;
    const accIdStr = String(accountId);
    const startMs = cycleInfo.cycleStart.getTime();
    const endMs = cycleInfo.cycleEnd.getTime();
    const cutMonthId = getMonthId(cycleInfo.cycleEnd);

    let windowInflow = 0;
    let cutMonthInflow = 0;

    (financeData.transactions || []).forEach((t) => {
        if (!t || t.isDeleted || t.isAdjustment || (!includePending && !isTxClosed(t))) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        const isIn = (t.type === 'income' && String(t.account) === accIdStr)
            || (t.type === 'transfer' && String(t.toAccount) === accIdStr);
        if (!isIn) return;

        const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount) : round2(t.amount);
        if (val <= 0) return;

        const txMs = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, cycleInfo.cycleEnd).getTime();
        if (txMs >= startMs && txMs <= endMs) {
            windowInflow = round2(windowInflow + val);
        }
        if (getTxMonthId(t) === cutMonthId && txMs <= endMs) {
            cutMonthInflow = round2(cutMonthInflow + val);
        }
    });

    return Math.max(windowInflow, cutMonthInflow);
};

const getProjectedAccountInflowsForMonth = (accountId, targetMonthId) => {
    if (!accountId || !targetMonthId) return 0;
    const accIdStr = String(accountId);
    const recorded = typeof getAccountMonthlyInflows === 'function'
        ? getAccountMonthlyInflows(accIdStr, targetMonthId, true)
        : 0;

    let recurringIn = 0;
    (financeData.subscriptions || []).forEach((sub) => {
        if (!sub || sub.status !== 'active' || sub.type !== 'income' || sub.isPatrimonialOnly) return;
        if (String(sub.accountId || '') !== accIdStr) return;
        if (typeof isRecurringExpiredAtDate === 'function' && sub.nextBillingDate && isRecurringExpiredAtDate(sub, `${targetMonthId}-28`)) return;
        const baseAmt = typeof getRecurringAmountInCOP === 'function'
            ? getRecurringAmountInCOP(sub)
            : round2(sub.amount || 0);
        if (baseAmt <= 0) return;
        const mult = sub.cycle === 'weekly' ? 4 : (sub.cycle === 'biweekly' ? 2 : (sub.cycle === 'annual' ? 0 : 1));
        if (mult > 0) {
            recurringIn = round2(recurringIn + round2(baseAmt * mult));
        } else if (sub.cycle === 'annual' && String(sub.nextBillingDate || '').slice(5, 7) === String(targetMonthId).slice(5, 7)) {
            recurringIn = round2(recurringIn + baseAmt);
        }
    });

    return Math.max(recorded, recurringIn);
};

globalThis.getCardLinkedAccountCycleInflows = getCardLinkedAccountCycleInflows;

const calculateCardMinPaymentEstimate = (card, currentDebt, refDate = currentDate) => {
    const rawDebt = round2(currentDebt || 0);
    const debt = Math.max(0, rawDebt);
    const creditBalance = rawDebt < 0 ? Math.abs(rawDebt) : 0;
    const activeCycle = getCardActivePayCycle(card, refDate);
    // Si el extracto activo ya cerró corte (estamos entre corte y día de pago), evaluar manejo sobre ese corte cerrado
    const activityRefDate = (activeCycle && activeCycle.isBilledStatementOpen) ? activeCycle.activeCutDate : refDate;
    const pending = debt > 0 ? getPendingCardPurchases(card.id, refDate) : [];
    const duePending = pending.filter(p => p.isDueInActiveCycle !== false);
    const deferredQuota = debt > 0 ? round2(duePending.reduce((s, p) => s + p.nextQuota, 0)) : 0;
    const deferredCapital = debt > 0 ? round2(pending.reduce((s, p) => s + p.remCapital, 0)) : 0;
    const cycleInfo = getCardCycleActivity(card, activityRefDate);

    // Saldo de deuda inicial (no asociado a compras diferidas registradas en la app)
    const rawUnallocatedDebt = Math.max(0, round2(debt - deferredCapital));
    const unallocatedDebt = (rawUnallocatedDebt <= 1 && pending.length > 0) ? 0 : rawUnallocatedDebt;
    const initialTerm = Math.max(1, parseInt(card.initialDebtTerm, 10) || 12);
    let initialQuotaApplied = 0;
    let initialPrincipalApplied = 0;
    let initialInterestApplied = 0;
    let isInitialFallbackTerm = false;

    if (unallocatedDebt > 0) {
        const customInitQuota = resolveSafeCardInitialQuota(card.initialDebtQuota, unallocatedDebt);
        const cardRate = parseFloat(card.rate) || 0;
        const cardRateType = card.rateType || 'monthly';
        const cardAmortMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(card) : 'french';
        const amortInit = calculateAmortization(unallocatedDebt, initialTerm, cardRate, cardRateType, cardAmortMethod);
        const firstMonthInt = round2(unallocatedDebt * amortInit.monthlyRate);

        if (customInitQuota > 0) {
            initialQuotaApplied = Math.min(round2(unallocatedDebt + firstMonthInt), customInitQuota);
            initialInterestApplied = Math.min(initialQuotaApplied, firstMonthInt);
            initialPrincipalApplied = Math.max(0, round2(initialQuotaApplied - initialInterestApplied));
        } else {
            initialQuotaApplied = amortInit.payment;
            initialInterestApplied = firstMonthInt;
            initialPrincipalApplied = Math.max(0, round2(initialQuotaApplied - initialInterestApplied));
            isInitialFallbackTerm = true;
        }
    }

    // Cuota de manejo genérica (saldo o uso, solo saldo, fija, o exonerada por compras / ingresos en cuenta)
    let mgmtFeeAmt = 0;
    let mgmtFeeStatus = 'disabled';
    let mgmtWaiverDetail = '';
    const hasMgmtFee = !!card.hasMgmtFee && round2(card.mgmtFee || 0) > 0;
    const mgmtFeeRule = card.mgmtFeeRule || (card.mgmtFeeOnlyWithDebt === false ? 'always' : 'balance_or_use');
    const waiverSpend = round2(card.mgmtFeeWaiverSpend || 0);
    const waiverIncome = round2(card.mgmtFeeWaiverIncome || 0);
    const waiverAccountId = card.mgmtFeeWaiverAccountId || '';
    const waiverType = card.mgmtFeeWaiverType || 'spend';

    if (hasMgmtFee) {
        const hasBalance = debt > 0;
        const hasUsage = cycleInfo.cycleTxCount > 0;
        let appliesByRule = false;

        if (mgmtFeeRule === 'always') appliesByRule = true;
        else if (mgmtFeeRule === 'balance_only') appliesByRule = hasBalance;
        else appliesByRule = hasBalance || hasUsage;

        const accInflow = waiverAccountId ? getCardLinkedAccountCycleInflows(waiverAccountId, cycleInfo, false) : 0;
        const accName = waiverAccountId ? stripLeadingEmoji(getAccountObj(waiverAccountId).name) : '';

        const metAgreement = waiverType === 'agreement';
        const metSpend = (waiverType === 'spend' || waiverType === 'either') && waiverSpend > 0 && cycleInfo.cycleSpend >= waiverSpend;
        const metIncome = (waiverType === 'account_income' || waiverType === 'either') && waiverIncome > 0 && waiverAccountId && accInflow >= waiverIncome;

        if (cycleInfo.hasChargedMgmtFee) {
            mgmtFeeStatus = 'already_charged';
        } else if (metAgreement) {
            mgmtFeeStatus = 'waived';
            mgmtWaiverDetail = 'Exonerada por convenio activo';
        } else if (!appliesByRule) {
            mgmtFeeStatus = 'no_activity';
        } else if (metSpend || metIncome) {
            mgmtFeeStatus = 'waived';
            mgmtWaiverDetail = metIncome
                ? `Convenio ${accName}: ${formatCompact(accInflow)}`
                : `Compras ciclo: ${formatCompact(cycleInfo.cycleSpend)}`;
        } else {
            mgmtFeeAmt = round2(card.mgmtFee);
            mgmtFeeStatus = 'charged';
            if ((waiverType === 'account_income' || waiverType === 'either') && waiverIncome > 0 && waiverAccountId) {
                const missingInc = Math.max(0, round2(waiverIncome - accInflow));
                mgmtWaiverDetail = `Convenio (${accName}): faltan ${formatCompact(missingInc)} en el corte`;
            } else if ((waiverType === 'spend' || waiverType === 'either') && waiverSpend > 0) {
                const missingSp = Math.max(0, round2(waiverSpend - cycleInfo.cycleSpend));
                mgmtWaiverDetail = `Faltan ${formatCompact(missingSp)} en compras`;
            }
        }
    }

    // Seguro de vida deudores genérico
    let insuranceAmt = 0;
    let insuranceDetailLabel = '';
    const hasInsurance = !!card.hasInsurance && round2(card.insurancePerMillion || 0) > 0;
    const insuranceRule = card.insuranceRule || 'per_million_min1';
    const insRate = round2(card.insurancePerMillion || 0);

    if (hasInsurance && debt > 0 && !cycleInfo.hasChargedInsurance) {
        if (insuranceRule === 'fixed_if_debt') {
            insuranceAmt = insRate;
            insuranceDetailLabel = 'tarifa fija';
        } else if (insuranceRule === 'per_million_ceil') {
            const units = Math.max(1, Math.ceil(debt / 1000000));
            insuranceAmt = round2(units * insRate);
            insuranceDetailLabel = `${units}M fracción`;
        } else if (insuranceRule === 'per_million_exact') {
            const millions = debt / 1000000;
            insuranceAmt = round2(millions * insRate);
            insuranceDetailLabel = `${millions.toFixed(2).replace('.', ',')}M prop.`;
        } else {
            // Por millón adeudado con mínimo de 1 millón cuando 0 < deuda <= 1M
            const isMin1M = debt <= 1000000;
            const millions = isMin1M ? 1 : (debt / 1000000);
            insuranceAmt = round2(millions * insRate);
            insuranceDetailLabel = isMin1M ? 'mín. 1M' : `${millions.toFixed(2).replace('.', ',')}M prop.`;
        }
    }

    const totalMinPayment = round2(deferredQuota + initialQuotaApplied + mgmtFeeAmt + insuranceAmt);

    return {
        debt,
        cycleSpend: cycleInfo.cycleSpend,
        cycleTxCount: cycleInfo.cycleTxCount,
        deferredQuota,
        deferredCount: pending.length,
        unallocatedDebt,
        initialQuotaApplied,
        initialTerm,
        initialPrincipalApplied,
        initialInterestApplied,
        isInitialFallbackTerm,
        hasMgmtFee,
        mgmtFeeRule,
        mgmtFeeStatus,
        mgmtWaiverDetail,
        mgmtFeeAmt,
        hasInsurance,
        insuranceRule,
        insuranceDetailLabel,
        insuranceAmt,
        totalMinPayment
    };
};

const getRollbackForTxFromTransfer = (targetTx, ignoreTransferTx) => {
    let rollbackPaid = 0, rollbackExtra = 0, restoredQuota = null;
    if (ignoreTransferTx && isTxClosed(ignoreTransferTx) && Array.isArray(ignoreTransferTx.allocatedItems)) {
        ignoreTransferTx.allocatedItems.forEach(al => {
            if (al.kind === 'cc_tx' && String(al.txId) === String(targetTx.id)) {
                if (al.mode === 'extraordinary') {
                    rollbackExtra = round2(rollbackExtra + (al.amountApplied || 0));
                    if (al.prevMonthlyQuota !== undefined) restoredQuota = al.prevMonthlyQuota;
                    if (targetTx.wasClosedByExtra) {
                        const currP = Math.max(0, parseFloat(targetTx.paidInstallments) || 0);
                        rollbackPaid += al.prevPaidInstallments !== undefined ? Math.max(0, currP - al.prevPaidInstallments) : 1;
                    }
                } else {
                    const qStep = (Number.isFinite(Number(al.quoteStep)) && Number(al.quoteStep) >= 0) ? Number(al.quoteStep) : 1;
                    if (targetTx.wasClosedByDelta && al.prevPaidInstallments !== undefined) {
                        const currP = Math.max(0, parseFloat(targetTx.paidInstallments) || 0);
                        rollbackPaid += Math.max(0, currP - al.prevPaidInstallments);
                    } else {
                        rollbackPaid += qStep;
                    }
                    if (Number.isFinite(Number(al.principalDelta)) && Number(al.principalDelta) !== 0) {
                        rollbackExtra = round2(rollbackExtra + round2(al.principalDelta));
                    }
                    if (al.prevMonthlyQuota !== undefined) restoredQuota = al.prevMonthlyQuota;
                }
            }
        });
    }
    return { rollbackPaid, rollbackExtra, restoredQuota };
};

const getPendingCardPurchases = (cardId, refDate = currentDate, ignoreTransferTx = null) => {
    const cardObj = getAccountObj(cardId);
    const cycleWin = getCardActivePayCycle(cardObj, refDate);
    const cDay = cycleWin ? cycleWin.cDay : 15;
    const pDay = cycleWin ? cycleWin.pDay : 30;
    const payMonthOffset = cycleWin ? cycleWin.payMonthOffset : 0;

    const isCardChargeTx = (t) =>
        t.type === 'expense' ||
        (t.type === 'transfer' && (
            String(t.toAccount || '').startsWith('CxC_') ||
            (t.toAccount && String(t.toAccount) !== String(cardId) && t.installments !== undefined)
        ));

    const cardAmortMethod = window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(cardObj) : 'french';
    const oneQuotaZero = window.LumenCalc?.isOneInstallmentZeroInterest ? window.LumenCalc.isOneInstallmentZeroInterest(cardObj) : true;

    const rawItems = financeData.transactions
        .filter(t => !t.isDeleted && t.account === cardId && isCardChargeTx(t) && (!t.isAdjustment || t.isDebtRestructure) && !t.isInternalNovation && isTxClosed(t))
        .map(t => {
            const { rollbackPaid, rollbackExtra, restoredQuota } = getRollbackForTxFromTransfer(t, ignoreTransferTx);
            const paid = Math.max(0, (parseInt(t.paidInstallments, 10) || 0) - rollbackPaid);
            const txAmortMethod = (t.amortMethodOverride === 'german' || t.amortMethodOverride === 'french')
                ? t.amortMethodOverride
                : cardAmortMethod;
            const effTerms = resolveCardTxEffectiveTerms(t, paid, rollbackExtra, txAmortMethod, oneQuotaZero);
            if (!effTerms || effTerms.isSettled || paid >= effTerms.installments) return null;
            const inst = effTerms.installments;
            const graceOff = Math.max(0, parseInt(t.graceCycles, 10) || 0);
            const isZero = effTerms.zeroInterest;
            const rate = effTerms.rate;
            const rateType = effTerms.rateType;
            const amort = effTerms.amort;
            const remSchedule = effTerms.remSchedule;
            const remCapital = effTerms.remCapital;
            const cardDayMode = window.LumenCalc?.resolveCreditInterestDayCount
                ? window.LumenCalc.resolveCreditInterestDayCount(cardObj)
                : '30_360';
            let effCardPeriodicRate = amort.monthlyRate;
            if (cardDayMode === 'act_365' && rate > 0 && remSchedule.length > 0 && window.LumenSettlement?.computeAct365PeriodicRate) {
                const txDt0 = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, refDate);
                const dInM0 = new Date(txDt0.getFullYear(), txDt0.getMonth() + 1, 0).getDate();
                const fOff0 = (txDt0.getDate() <= Math.min(cDay, dInM0) ? 0 : 1) + graceOff;
                const cutP0 = new Date(txDt0.getFullYear(), txDt0.getMonth() + fOff0 + Math.floor(paid), 1);
                const cutD0 = new Date(cutP0.getFullYear(), cutP0.getMonth() + 1, 0).getDate();
                const endDt0 = new Date(cutP0.getFullYear(), cutP0.getMonth(), Math.min(cDay, cutD0), 12, 0, 0);
                let startDt0;
                if (paid < 1) {
                    startDt0 = new Date(txDt0.getFullYear(), txDt0.getMonth(), txDt0.getDate(), 12, 0, 0);
                } else {
                    const prevP0 = new Date(cutP0.getFullYear(), cutP0.getMonth() - 1, 1);
                    const prevD0 = new Date(prevP0.getFullYear(), prevP0.getMonth() + 1, 0).getDate();
                    startDt0 = new Date(prevP0.getFullYear(), prevP0.getMonth(), Math.min(cDay, prevD0), 12, 0, 0);
                }
                const daysCard = Math.max(1, Math.min(62, Math.round((endDt0.getTime() - startDt0.getTime()) / 86400000)));
                effCardPeriodicRate = window.LumenSettlement.computeAct365PeriodicRate(rate, rateType, daysCard);
            }
            const nextInterest = remSchedule.length > 0 ? round2(remCapital * effCardPeriodicRate) : 0;
            const nextFianza = remSchedule.length > 0 ? round2(t.fianzaPerQuota || 0) : 0;
            const germanNextPrin = remSchedule.length > 0 ? round2(remCapital / remSchedule.length) : 0;
            const customQ = effTerms.retermAnchor
                ? (restoredQuota !== null ? restoredQuota : remSchedule[0]?.payment || 0)
                : (restoredQuota !== null ? restoredQuota : (t.monthlyQuota > 0 ? round2(t.monthlyQuota) : 0));
            const baseSchedQ = remSchedule.length > 0
                ? (txAmortMethod === 'german'
                    ? round2(germanNextPrin + nextInterest)
                    : (customQ > 0 ? customQ : remSchedule[0].payment))
                : 0;
            const nextQuota = remSchedule.length > 0 ? Math.min(baseSchedQ, round2(remCapital + nextInterest)) : 0;

            const txDate = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, refDate);
            const txY = txDate.getFullYear(), txM = txDate.getMonth();
            const daysInTxM = new Date(txY, txM + 1, 0).getDate();
            const firstCutOffset = (txDate.getDate() <= Math.min(cDay, daysInTxM) ? 0 : 1) + graceOff;

            const firstCutProbe = new Date(txY, txM + firstCutOffset, 1);
            const fCutDays = new Date(firstCutProbe.getFullYear(), firstCutProbe.getMonth() + 1, 0).getDate();
            const firstCutEndMs = new Date(firstCutProbe.getFullYear(), firstCutProbe.getMonth(), Math.min(cDay, fCutDays), 23, 59, 59).getTime();

            const nextCutProbe = new Date(txY, txM + firstCutOffset + paid, 1);
            const nCutY = nextCutProbe.getFullYear(), nCutM = nextCutProbe.getMonth();
            const nCutDays = new Date(nCutY, nCutM + 1, 0).getDate();
            const nextCutDate = new Date(nCutY, nCutM, Math.min(cDay, nCutDays), 23, 59, 59);

            const nextPayProbe = new Date(nCutY, nCutM + payMonthOffset, 1);
            const nPayY = nextPayProbe.getFullYear(), nPayM = nextPayProbe.getMonth();
            const nPayDays = new Date(nPayY, nPayM + 1, 0).getDate();
            let nextCutFinal = nextCutDate;
            let nextPayFinal = new Date(nPayY, nPayM, Math.min(pDay, nPayDays), 23, 59, 59);
            let settleShift = 0;
            while (settleShift < 12 && isLiabilityCycleMarkedSettled(cardObj, nextPayFinal)) {
                settleShift++;
                const sCutP = new Date(nextCutFinal.getFullYear(), nextCutFinal.getMonth() + 1, 1);
                const sCutDays = new Date(sCutP.getFullYear(), sCutP.getMonth() + 1, 0).getDate();
                nextCutFinal = new Date(sCutP.getFullYear(), sCutP.getMonth(), Math.min(cDay, sCutDays), 23, 59, 59);

                const sPayP = new Date(sCutP.getFullYear(), sCutP.getMonth() + payMonthOffset, 1);
                const sPayDays = new Date(sPayP.getFullYear(), sPayP.getMonth() + 1, 0).getDate();
                nextPayFinal = new Date(sPayP.getFullYear(), sPayP.getMonth(), Math.min(pDay, sPayDays), 23, 59, 59);
            }

            const isDueInActiveCycle = cycleWin ? (nextPayFinal.getTime() <= cycleWin.activePayDate.getTime()) : true;
            const isCxcTarget = t.type === 'transfer' && String(t.toAccount || '').startsWith('CxC_');
            const remInstCard = Math.max(1, inst - paid);
            const rawNextPrincipal = Math.min(remCapital, Math.max(0, round2(nextQuota - nextInterest)));
            const equalCapQuota = round2(round2(t.amount) / inst);
            const equalCapFinal = Math.max(0, round2(round2(t.amount) - round2(equalCapQuota * (inst - 1))));
            const nextPrincipal = (isCxcTarget && t.cxcWaiveInterest)
                ? Math.min(remCapital, remInstCard === 1 ? equalCapFinal : equalCapQuota)
                : rawNextPrincipal;

            return {
                tx: t, installments: inst, paidInstallments: paid,
                remainingInstallments: Math.max(0, inst - paid),
                rate, rateType, zeroInterest: isZero || rate === 0,
                hasReterm: Boolean(effTerms.retermAnchor),
                retermCount: effTerms.retermCount || 0,
                retermAnchor: effTerms.retermAnchor || null,
                amortMethod: txAmortMethod,
                nextPeriod: paid + 1,
                nextQuota: round2(nextQuota),
                nextPrincipal: round2(nextPrincipal),
                nextInterest: round2(nextInterest),
                nextFianza: round2(nextFianza),
                remCapital,
                firstCutEndMs, nextCutDate: nextCutFinal, nextPayDate: nextPayFinal, isDueInActiveCycle,
                isBridgeCredit: Boolean(t.isBridgeCredit || isCxcTarget),
                cxcAccountId: isCxcTarget ? String(t.toAccount) : '',
                cxcRepaymentMode: isCxcTarget ? (t.cxcRepaymentMode || (t.isBridgeCredit ? 'direct_to_lender' : 'via_me')) : '',
                cxcWaiveInterest: Boolean(isCxcTarget && t.cxcWaiveInterest),
                _monthlyRate: amort.monthlyRate,
                _baseSchedQ: baseSchedQ
            };
        })
        .filter(item => item && item.remainingInstallments > 0 && item.remCapital > 0.01)
        .sort((a, b) => a.tx.id - b.tx.id);

    if (rawItems.length === 0) return rawItems;

    const curMId = typeof getMonthId === 'function' ? getMonthId(currentDate) : '';
    const viewMId = (typeof viewDate !== 'undefined' && viewDate && typeof getMonthId === 'function') ? getMonthId(viewDate) : curMId;
    const refMId = (refDate && typeof getMonthId === 'function') ? getMonthId(refDate) : curMId;
    let targetMId = viewMId >= curMId ? (refMId > curMId ? refMId : curMId) : (refMId > viewMId ? refMId : viewMId);
    if (viewMId >= curMId) {
        (financeData.transactions || []).forEach(t => {
            if (!t.isDeleted && isTxClosed(t) && (String(t.account) === String(cardId) || String(t.toAccount) === String(cardId))) {
                const tm = typeof getTxMonthId === 'function' ? getTxMonthId(t) : (t.monthId || '');
                if (tm > targetMId) targetMId = tm;
            }
        });
    }

    const liveSnap = (targetMId && typeof computeBalancesUpTo === 'function')
        ? computeBalancesUpTo(targetMId)
        : { bals: (typeof currentBalances !== 'undefined' && currentBalances) ? currentBalances : {} };
    let effectiveCardDebt = Math.max(0, round2(liveSnap.bals?.[cardId] || 0));

    if (ignoreTransferTx && ignoreTransferTx.id !== undefined) {
        const storedIgnore = (financeData.transactions || []).find(
            t => !t.isDeleted && isTxClosed(t) && String(t.id) === String(ignoreTransferTx.id)
        );
        if (storedIgnore && storedIgnore.type === 'transfer' && String(storedIgnore.toAccount) === String(cardId)) {
            const linkedCardCharges = (financeData.transactions || [])
                .filter(c => !c.isDeleted && isTxClosed(c) && String(c.linkedToTransfer) === String(storedIgnore.id) && c.type === 'expense' && String(c.account) === String(cardId))
                .reduce((s, c) => round2(s + round2(c.amount || 0)), 0);
            effectiveCardDebt = Math.max(0, round2(effectiveCardDebt + round2(storedIgnore.amount || 0) - linkedCardCharges));
        }
    }

    const totalRawRemCap = round2(rawItems.reduce((s, it) => s + round2(it.remCapital || 0), 0));
    let unlinkedExcess = round2(totalRawRemCap - effectiveCardDebt);

    if (unlinkedExcess > 0.05) {
        const unassignedRule = window.LumenCalc?.resolveCardUnassignedPaymentRule
            ? window.LumenCalc.resolveCardUnassignedPaymentRule(cardObj)
            : (cardObj?.unassignedPaymentRule === 'single_first' ? 'single_first' : 'fifo');
        const priorityOrder = [...rawItems].sort((a, b) => {
            if (a.isBridgeCredit !== b.isBridgeCredit) return a.isBridgeCredit ? 1 : -1;
            if (unassignedRule === 'single_first') {
                const aSingle = (a.installments || 1) <= 1 ? 0 : 1;
                const bSingle = (b.installments || 1) <= 1 ? 0 : 1;
                if (aSingle !== bSingle) return aSingle - bSingle;
            }
            const aDue = a.isDueInActiveCycle !== false ? 0 : 1;
            const bDue = b.isDueInActiveCycle !== false ? 0 : 1;
            if (aDue !== bDue) return aDue - bDue;
            return a.tx.id - b.tx.id;
        });

        for (const item of priorityOrder) {
            if (unlinkedExcess <= 0.01) break;
            const absorb = Math.min(item.remCapital, unlinkedExcess);
            if (absorb <= 0) continue;

            item.remCapital = Math.max(0, round2(item.remCapital - absorb));
            unlinkedExcess = Math.max(0, round2(unlinkedExcess - absorb));

            if (item.remCapital <= 0.01) {
                item.remCapital = 0;
                item.remainingInstallments = 0;
                item.nextQuota = 0;
                item.nextPrincipal = 0;
                item.nextInterest = 0;
            } else {
                const monthlyRateDec = item._monthlyRate || 0;
                const baseSchedQ = item._baseSchedQ || item.nextQuota;
                const remCnt = Math.max(1, item.remainingInstallments);
                const nextInt = round2(item.remCapital * monthlyRateDec);
                const germanPrin = round2(item.remCapital / remCnt);
                const effBaseQ = cardAmortMethod === 'german'
                    ? round2(germanPrin + nextInt)
                    : baseSchedQ;
                const nextQ = Math.min(effBaseQ, round2(item.remCapital + nextInt));
                const rawNextPrin = Math.min(item.remCapital, Math.max(0, round2(nextQ - nextInt)));
                item.nextInterest = nextInt;
                item.nextQuota = round2(nextQ);
                item.nextPrincipal = (item.cxcWaiveInterest && item.cxcAccountId)
                    ? Math.min(item.remCapital, item.nextPrincipal)
                    : round2(rawNextPrin);
            }
        }
    }

    rawItems.forEach(it => {
        delete it._monthlyRate;
        delete it._baseSchedQ;
    });

    return rawItems.filter(item => item && item.remainingInstallments > 0 && item.remCapital > 0.01);
};

const getPendingRevolvingPurchases = (debtId, ignoreTransferTx = null, refDate = currentDate) => {
    const debtObj = getAccountObj(debtId);
    const hasCutoff = parseInt(debtObj?.cutoffDay, 10) > 0;
    const cycleWin = hasCutoff ? getCardActivePayCycle(debtObj, refDate) : null;
    const cDay = cycleWin ? cycleWin.cDay : 0;
    const rawPayDay = parseInt(debtObj?.paymentDay, 10);
    const pDay = (rawPayDay >= 1 && rawPayDay <= 31) ? rawPayDay : 0;
    const payMonthOffset = cycleWin ? cycleWin.payMonthOffset : 0;

    const isRevChargeTx = (t) =>
        t.type === 'expense' ||
        (t.type === 'transfer' && t.toAccount && String(t.toAccount) !== String(debtId));

    return financeData.transactions
        .filter(t => {
            if (t.isDeleted || t.account !== debtId || !isRevChargeTx(t) || t.isInterestCharge || !isTxClosed(t)) return false;
            if (t.isInternalNovation || (t.isAdjustment && !t.isDebtRestructure)) return false;
            if (t.linkedToTransfer && /^Intereses\s*\(/i.test(stripLeadingEmoji(t.description || ''))) return false;
            const isCxcBridge = t.type === 'transfer' && String(t.toAccount || '').startsWith('CxC_');
            return t.installments !== undefined || isCxcBridge;
        })
        .map(t => {
            const { rollbackPaid, rollbackExtra, restoredQuota } = getRollbackForTxFromTransfer(t, ignoreTransferTx);
            const inst = Math.max(1, parseInt(t.installments, 10) || 1);
            const rawPaidFloat = Math.max(0, round2((parseFloat(t.paidInstallments) || 0) - rollbackPaid));
            const paid = Math.floor(rawPaidFloat);
            const paidFraction = Math.max(0, round2(rawPaidFloat - paid));
            const revAmortMethod = (t.amortMethodOverride === 'german' || t.amortMethodOverride === 'french')
                ? t.amortMethodOverride
                : 'french';
            const graceOff = Math.max(0, parseInt(t.graceCycles, 10) || 0);
            const isZero = t.zeroInterest !== undefined ? !!t.zeroInterest : (inst === 1 && !(parseFloat(t.rate) > 0));
            const rate = isZero ? 0 : (parseFloat(t.rate) || 0);
            const rateType = t.rateType || 'monthly';
            const amort = calculateAmortization(round2(t.amount), inst, rate, rateType, revAmortMethod);
            const remSchedule = amort.schedule.slice(paid);
            const fullSchedRem = round2(remSchedule.reduce((s, r) => s + r.principal, 0));
            const fracFirstCap = (paidFraction > 0.001 && remSchedule.length > 0) ? round2((remSchedule[0]?.principal || 0) * paidFraction) : 0;
            const rawRemCapital = Math.max(0, round2(fullSchedRem - fracFirstCap));
            const effExtra = round2((t.extraPrincipalPaid || 0) - rollbackExtra);
            const remCapital = Math.max(0, round2(rawRemCapital - effExtra));
            const revDayMode = window.LumenCalc?.resolveCreditInterestDayCount
                ? window.LumenCalc.resolveCreditInterestDayCount(debtObj)
                : '30_360';
            let effRevPeriodicRate = amort.monthlyRate;
            if (revDayMode === 'act_365' && rate > 0 && remSchedule.length > 0 && window.LumenSettlement?.computeAct365PeriodicRate) {
                const txDtR = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, refDate);
                const anchorDay = cDay > 0 ? cDay : (pDay > 0 ? pDay : txDtR.getDate());
                const dInMR = new Date(txDtR.getFullYear(), txDtR.getMonth() + 1, 0).getDate();
                const firstOffR = ((cDay > 0 && txDtR.getDate() <= Math.min(cDay, dInMR)) ? 0 : 1) + graceOff;
                const endProbeR = new Date(txDtR.getFullYear(), txDtR.getMonth() + firstOffR + Math.floor(paid), 1);
                const endMaxDR = new Date(endProbeR.getFullYear(), endProbeR.getMonth() + 1, 0).getDate();
                let endDtR = new Date(endProbeR.getFullYear(), endProbeR.getMonth(), Math.min(anchorDay, endMaxDR), 12, 0, 0);
                let startDtR;
                if (paid < 1) {
                    startDtR = new Date(txDtR.getFullYear(), txDtR.getMonth(), txDtR.getDate(), 12, 0, 0);
                } else {
                    const prevProbeR = new Date(endProbeR.getFullYear(), endProbeR.getMonth() - 1, 1);
                    const prevMaxDR = new Date(prevProbeR.getFullYear(), prevProbeR.getMonth() + 1, 0).getDate();
                    startDtR = new Date(prevProbeR.getFullYear(), prevProbeR.getMonth(), Math.min(anchorDay, prevMaxDR), 12, 0, 0);
                }
                const refNoon = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 12, 0, 0);
                if (refNoon.getTime() > endDtR.getTime() && (refNoon.getTime() - endDtR.getTime()) <= 25 * 86400000) {
                    endDtR = refNoon;
                }
                const daysRev = Math.max(1, Math.min(62, Math.round((endDtR.getTime() - startDtR.getTime()) / 86400000)));
                effRevPeriodicRate = window.LumenSettlement.computeAct365PeriodicRate(rate, rateType, daysRev);
            }
            const nextInterest = remSchedule.length > 0 ? round2(remCapital * effRevPeriodicRate) : 0;
            const nextFianza = remSchedule.length > 0 ? round2(t.fianzaPerQuota || 0) : 0;
            const customQ = restoredQuota !== null ? restoredQuota : ((t.monthlyQuota && t.monthlyQuota > 0) ? round2(t.monthlyQuota) : 0);
            const rawQuota = customQ > 0 ? customQ : (remSchedule.length > 0 ? remSchedule[0].payment : 0);
            const nextQuota = remSchedule.length > 0 ? Math.min(rawQuota, round2(remCapital + nextInterest)) : 0;
            const nextPrincipal = Math.min(remCapital, Math.max(0, round2(nextQuota - nextInterest)));

            let nextCutDate = null, nextPayDate = null, isDueInActiveCycle = true;
            const txDate = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(t, refDate);
            if (hasCutoff && cycleWin) {
                const txY = txDate.getFullYear(), txM = txDate.getMonth();
                const daysInTxM = new Date(txY, txM + 1, 0).getDate();
                const firstCutOffset = (txDate.getDate() <= Math.min(cDay, daysInTxM) ? 0 : 1) + graceOff;

                const nextCutProbe = new Date(txY, txM + firstCutOffset + paid, 1);
                const nCutY = nextCutProbe.getFullYear(), nCutM = nextCutProbe.getMonth();
                const nCutDays = new Date(nCutY, nCutM + 1, 0).getDate();
                nextCutDate = new Date(nCutY, nCutM, Math.min(cDay, nCutDays), 23, 59, 59, 999);

                const safePayDay = pDay || 30;
                const nextPayProbe = new Date(nCutY, nCutM + payMonthOffset, 1);
                const nPayY = nextPayProbe.getFullYear(), nPayM = nextPayProbe.getMonth();
                const nPayDays = new Date(nPayY, nPayM + 1, 0).getDate();
                nextPayDate = new Date(nPayY, nPayM, Math.min(safePayDay, nPayDays), 23, 59, 59, 999);
                isDueInActiveCycle = nextPayDate.getTime() <= cycleWin.activePayDate.getTime();
            } else if (pDay > 0) {
                const dueProbe = new Date(txDate.getFullYear(), txDate.getMonth() + paid + 1 + graceOff, 1);
                const dDays = new Date(dueProbe.getFullYear(), dueProbe.getMonth() + 1, 0).getDate();
                nextPayDate = new Date(dueProbe.getFullYear(), dueProbe.getMonth(), Math.min(pDay, dDays), 23, 59, 59, 999);
            }
            if (nextPayDate) {
                let sGuard = 0;
                while (sGuard < 12 && isLiabilityCycleMarkedSettled(debtObj, nextPayDate)) {
                    sGuard++;
                    if (nextCutDate && cDay > 0) {
                        const sCutP = new Date(nextCutDate.getFullYear(), nextCutDate.getMonth() + 1, 1);
                        const sCutD = new Date(sCutP.getFullYear(), sCutP.getMonth() + 1, 0).getDate();
                        nextCutDate = new Date(sCutP.getFullYear(), sCutP.getMonth(), Math.min(cDay, sCutD), 23, 59, 59, 999);
                    }
                    const sPayP = new Date(nextPayDate.getFullYear(), nextPayDate.getMonth() + 1, 1);
                    const sPayD = new Date(sPayP.getFullYear(), sPayP.getMonth() + 1, 0).getDate();
                    nextPayDate = new Date(sPayP.getFullYear(), sPayP.getMonth(), Math.min(pDay || 30, sPayD), 23, 59, 59, 999);
                }
                if (hasCutoff && cycleWin) {
                    isDueInActiveCycle = nextPayDate.getTime() <= cycleWin.activePayDate.getTime();
                }
            }

            const isCxcTarget = t.type === 'transfer' && String(t.toAccount || '').startsWith('CxC_');

            return {
                tx: t, installments: inst, paidInstallments: rawPaidFloat,
                remainingInstallments: Math.max(0, round2(inst - rawPaidFloat)),
                rate, rateType, zeroInterest: !!t.zeroInterest || rate === 0,
                nextPeriod: paid + 1,
                nextQuota: round2(nextQuota),
                nextPrincipal: round2(nextPrincipal),
                nextInterest: round2(nextInterest),
                nextFianza: round2(nextFianza),
                remCapital,
                nextCutDate, nextPayDate, isDueInActiveCycle,
                isBridgeCredit: Boolean(t.isBridgeCredit || isCxcTarget),
                cxcAccountId: isCxcTarget ? String(t.toAccount) : '',
                cxcRepaymentMode: isCxcTarget ? (t.cxcRepaymentMode || (t.isBridgeCredit ? 'direct_to_lender' : 'via_me')) : '',
                cxcWaiveInterest: Boolean(isCxcTarget && t.cxcWaiveInterest)
            };
        })
        .filter(item => item && item.remainingInstallments > 0 && item.remCapital > 0)
        .sort((a, b) => a.tx.id - b.tx.id);
};

const buildCycleWindowFromCutoff = (baseYear, baseMonth, cDay, pDay) => {
    const safeCut = Math.max(1, Math.min(31, parseInt(cDay, 10) || 15));
    const safePay = Math.max(1, Math.min(31, parseInt(pDay, 10) || 30));
    const payMonthOffset = safePay > safeCut ? 0 : 1;

    const cutProbe = new Date(baseYear, baseMonth, 1);
    const cutY = cutProbe.getFullYear(), cutM = cutProbe.getMonth();
    const daysInCutM = new Date(cutY, cutM + 1, 0).getDate();
    const cutDate = new Date(cutY, cutM, Math.min(safeCut, daysInCutM), 23, 59, 59, 999);

    const prevCutProbe = new Date(cutY, cutM - 1, 1);
    const prevCutDays = new Date(prevCutProbe.getFullYear(), prevCutProbe.getMonth() + 1, 0).getDate();
    const prevCutDate = new Date(prevCutProbe.getFullYear(), prevCutProbe.getMonth(), Math.min(safeCut, prevCutDays), 23, 59, 59, 999);

    const nextCutProbe = new Date(cutY, cutM + 1, 1);
    const nextCutDays = new Date(nextCutProbe.getFullYear(), nextCutProbe.getMonth() + 1, 0).getDate();
    const nextCutDate = new Date(nextCutProbe.getFullYear(), nextCutProbe.getMonth(), Math.min(safeCut, nextCutDays), 23, 59, 59, 999);

    const payProbe = new Date(cutY, cutM + payMonthOffset, 1);
    const payY = payProbe.getFullYear(), payM = payProbe.getMonth();
    const daysInPayM = new Date(payY, payM + 1, 0).getDate();
    const payDate = new Date(payY, payM, Math.min(safePay, daysInPayM), 23, 59, 59, 999);

    return {
        cDay: safeCut,
        pDay: safePay,
        payMonthOffset,
        purchaseStartMs: prevCutDate.getTime() + 1,
        purchaseEndMs: cutDate.getTime(),
        payWindowStartMs: cutDate.getTime() + 1,
        payWindowEndMs: nextCutDate.getTime(),
        cutDate,
        payDate,
        nextCutDate
    };
};

const getCardActivePayCycle = (card, refDate = currentDate) => {
    const hasCutoff = card?.category === 'credit_card' || (parseInt(card?.cutoffDay, 10) > 0);
    if (!hasCutoff) return null;
    const cDay = Math.max(1, Math.min(31, parseInt(card?.cutoffDay, 10) || 15));
    const pDay = Math.max(1, Math.min(31, parseInt(card?.paymentDay, 10) || 30));
    const refStart = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
    const refEnd = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 23, 59, 59, 999);

    for (let mOff = -2; mOff <= 2; mOff++) {
        const win = buildCycleWindowFromCutoff(refDate.getFullYear(), refDate.getMonth() + mOff, cDay, pDay);
        if (win.payDate >= refStart) {
            return {
                ...win,
                activeCutDate: win.cutDate,
                activePayDate: win.payDate,
                isBilledStatementOpen: win.cutDate <= refEnd
            };
        }
    }
    return null;
};

const getPaymentsInWindowForLiability = (acc, startMs, endMs) => {
    if (!acc) return { payments: [], ordinaryPaidTotal: 0, hasOrdinaryInstallmentTx: false, extraPaidTotal: 0 };
    const payments = [];
    let ordinaryPaidTotal = 0;
    let extraPaidTotal = 0;
    let hasOrdinaryInstallmentTx = false;

    (financeData.transactions || []).forEach(t => {
        if (t.isDeleted || !isTxClosed(t) || t.isAdjustment) return;
        const isTransferToAcc = t.type === 'transfer' && String(t.toAccount) === String(acc.id);
        const isDirectCredit = acc.category === 'credit_card' && t.type === 'income' && String(t.account) === String(acc.id);
        if (!isTransferToAcc && !isDirectCredit) return;

        const txMs = getTxEffectiveDateObj(t, currentDate).getTime();
        if (txMs < startMs || txMs > endMs) return;

        // Sumar cargos/intereses hijos vinculados (ej. Pagar Cuota en préstamos o cargos extra en transferencia)
        const linkedChildrenAmt = (financeData.transactions || [])
            .filter(ch => !ch.isDeleted && isTxClosed(ch) && String(ch.linkedToTransfer) === String(t.id) && String(ch.account) !== String(acc.id))
            .reduce((s, ch) => round2(s + round2(ch.amount || 0)), 0);

        const totalCashOut = round2(round2(t.amount || 0) + Math.max(round2(t.extraCharges || 0), linkedChildrenAmt));
        const isExtraMode = t.paymentMode === 'extraordinary';

        payments.push({
            kind: 'payment',
            tx: t,
            txId: t.id,
            title: stripLeadingEmoji(t.description || 'Abono registrado'),
            subtitle: t.date,
            amount: round2(t.amount || 0),
            totalPaid: totalCashOut,
            isExtraordinary: isExtraMode
        });

        if (isExtraMode) {
            extraPaidTotal = round2(extraPaidTotal + totalCashOut);
        } else {
            ordinaryPaidTotal = round2(ordinaryPaidTotal + totalCashOut);
            hasOrdinaryInstallmentTx = true;
        }
    });

    return { payments, ordinaryPaidTotal, hasOrdinaryInstallmentTx, extraPaidTotal };
};

const getCycleDueKey = (dueDateObj) => {
    if (!dueDateObj || Number.isNaN(dueDateObj.getTime())) return '';
    return `${dueDateObj.getFullYear()}-${String(dueDateObj.getMonth() + 1).padStart(2, '0')}`;
};

const isLiabilityCycleMarkedSettled = (acc, dueDateObj) => {
    if (!acc || !Array.isArray(acc.settledCycles) || acc.settledCycles.length === 0) return false;
    const key = getCycleDueKey(dueDateObj);
    return key ? acc.settledCycles.includes(key) : false;
};

const toggleLiabilityCycleSettled = (accountId, dueDateObj, forceState = null) => {
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
    const key = getCycleDueKey(dueDateObj);
    if (!acc || !key) return false;
    if (!Array.isArray(acc.settledCycles)) acc.settledCycles = [];

    const exists = acc.settledCycles.includes(key);
    const shouldSettle = forceState !== null ? !!forceState : !exists;

    if (shouldSettle && !exists) {
        acc.settledCycles.push(key);
        if (acc.settledCycles.length > 36) acc.settledCycles = acc.settledCycles.slice(-36);
    } else if (!shouldSettle && exists) {
        acc.settledCycles = acc.settledCycles.filter(k => k !== key);
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return shouldSettle;
};
globalThis.getCycleDueKey = getCycleDueKey;
globalThis.isLiabilityCycleMarkedSettled = isLiabilityCycleMarkedSettled;
globalThis.toggleLiabilityCycleSettled = toggleLiabilityCycleSettled;

// Evaluador universal de estado de pago para una fecha de vencimiento específica (Tarjeta o Deuda)
const getLiabilityDueCycleState = (acc, currentBal, targetPayDate, refDate = currentDate) => {
    const bal = Math.max(0, round2(currentBal || 0));
    const pDay = parseInt(acc?.paymentDay, 10) || targetPayDate.getDate();
    const hasCutoff = acc?.category === 'credit_card' || (parseInt(acc?.cutoffDay, 10) > 0);

    let payWinStartMs, payWinEndMs, cutDateObj = null, isStatementCutClosed = true;
    if (hasCutoff) {
        const cDay = Math.max(1, Math.min(31, parseInt(acc.cutoffDay, 10) || 15));
        const cutMonthOffset = pDay <= cDay ? -1 : 0;
        const win = buildCycleWindowFromCutoff(targetPayDate.getFullYear(), targetPayDate.getMonth() + cutMonthOffset, cDay, pDay);
        payWinStartMs = win.payWindowStartMs;
        payWinEndMs = win.payWindowEndMs;
        cutDateObj = win.cutDate;
        const refEndMs = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 23, 59, 59, 999).getTime();
        isStatementCutClosed = cutDateObj.getTime() <= refEndMs;
    } else {
        // Sin día de corte explícito: ventana limpia [-20 días, +10 días] alrededor de la fecha de pago (nunca se solapa entre meses)
        payWinStartMs = new Date(targetPayDate.getFullYear(), targetPayDate.getMonth(), targetPayDate.getDate() - 20, 0, 0, 0, 0).getTime();
        payWinEndMs = new Date(targetPayDate.getFullYear(), targetPayDate.getMonth(), targetPayDate.getDate() + 10, 23, 59, 59, 999).getTime();
    }

    if (bal <= 0.01) {
        return { isPaid: true, remainingQuota: 0, baseQuota: 0, paidAmount: 0, cutDateObj, payWinStartMs, payWinEndMs };
    }

    // Si la fecha límite evaluada venció ANTES de que la cuenta fuera registrada en Lumen, no exigirla como atrasada
    const targetPayEndMs = new Date(targetPayDate.getFullYear(), targetPayDate.getMonth(), targetPayDate.getDate(), 23, 59, 59, 999).getTime();
    let earliestMs = Infinity;
    const idTsMatch = String(acc?.id || '').match(/_(\d{12,14})$/);
    if (idTsMatch && Number(idTsMatch[1]) > 946684800000) earliestMs = Number(idTsMatch[1]);
    if (earliestMs > targetPayEndMs) {
        const accIdStr = String(acc.id);
        const allTxs = financeData.transactions || [];
        for (let i = 0; i < allTxs.length; i++) {
            const t = allTxs[i];
            if (!t.isDeleted && (String(t.account) === accIdStr || String(t.toAccount) === accIdStr)) {
                const ms = getTxEffectiveDateObj(t, currentDate).getTime();
                if (ms > 946684800000 && ms < earliestMs) {
                    earliestMs = ms;
                    if (earliestMs <= targetPayEndMs) break;
                }
            }
        }
    }
    if (Number.isFinite(earliestMs)) {
        const firstDay = new Date(earliestMs);
        const firstDayStartMs = new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate(), 0, 0, 0, 0).getTime();
        if (targetPayEndMs < firstDayStartMs || (hasCutoff && cutDateObj && cutDateObj.getTime() < firstDayStartMs)) {
            return { isPaid: true, isBeforeCreation: true, remainingQuota: 0, baseQuota: 0, paidAmount: 0, cutDateObj, payWinStartMs, payWinEndMs };
        }
    }

    if (isLiabilityCycleMarkedSettled(acc, targetPayDate)) {
        return { isPaid: true, isPreAppSettled: true, remainingQuota: 0, baseQuota: 0, paidAmount: 0, cutDateObj, payWinStartMs, payWinEndMs };
    }

    const payInfo = getPaymentsInWindowForLiability(acc, payWinStartMs, payWinEndMs);

    const refStartMs = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0).getTime();
    const refEndMsForCure = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 23, 59, 59, 999).getTime();
    const isPastDueCycle = targetPayEndMs < refStartMs;

    if (acc.category === 'credit_card') {
        const est = calculateCardMinPaymentEstimate(acc, bal, cutDateObj || refDate);
        const baseQuota = round2(est.totalMinPayment || 0);
        if (!isStatementCutClosed) {
            return { isPaid: false, remainingQuota: baseQuota, baseQuota, paidAmount: payInfo.ordinaryPaidTotal, cutDateObj, payWinStartMs, payWinEndMs };
        }
        if (payInfo.hasOrdinaryInstallmentTx) {
            // Verificar si aún quedan compras diferidas de este corte específico sin marcar cuota
            const unpaidBilledDeferred = getPendingCardPurchases(acc.id, cutDateObj || refDate)
                .filter(p => p.nextPayDate && p.nextPayDate.getFullYear() === targetPayDate.getFullYear() && p.nextPayDate.getMonth() === targetPayDate.getMonth());
            if (unpaidBilledDeferred.length === 0 || payInfo.ordinaryPaidTotal >= baseQuota * 0.85) {
                return { isPaid: true, remainingQuota: 0, baseQuota, paidAmount: payInfo.ordinaryPaidTotal, cutDateObj, payWinStartMs, payWinEndMs };
            }
        }
        // Si es un ciclo pasado y hubo un pago ordinario posterior que ya puso la tarjeta al día sin diferidos vencidos, no reportar mora falsa
        if (isPastDueCycle && payWinEndMs < refEndMsForCure) {
            const laterPay = getPaymentsInWindowForLiability(acc, payWinEndMs + 1, refEndMsForCure);
            if (laterPay.ordinaryPaidTotal > 0) {
                const overdueDeferred = getPendingCardPurchases(acc.id, refDate)
                    .filter(p => p.nextPayDate && p.nextPayDate.getTime() <= targetPayEndMs);
                const totalCovered = round2(payInfo.ordinaryPaidTotal + laterPay.ordinaryPaidTotal);
                if (overdueDeferred.length === 0 && (totalCovered >= baseQuota * 0.85 || laterPay.hasOrdinaryInstallmentTx)) {
                    return { isPaid: true, curedByLaterPayment: true, remainingQuota: 0, baseQuota, paidAmount: totalCovered, cutDateObj, payWinStartMs, payWinEndMs };
                }
            }
        }
        const rem = Math.max(0, round2(baseQuota - payInfo.ordinaryPaidTotal));
        return { isPaid: rem <= 0.01 && payInfo.ordinaryPaidTotal > 0, remainingQuota: rem, baseQuota, paidAmount: payInfo.ordinaryPaidTotal, cutDateObj, payWinStartMs, payWinEndMs };
    }

    // Préstamos Fijos, Cupos Rotativos y Créditos Educativos
    const qInfo = getDebtMonthlyQuotaBreakdown(acc, bal);
    const baseQuota = round2(qInfo.totalQuota || 0);
    if (payInfo.hasOrdinaryInstallmentTx) {
        if (acc.debtType === 'revolving' && hasCutoff && isStatementCutClosed) {
            const unpaidRev = getPendingRevolvingPurchases(acc.id, null, cutDateObj || refDate)
                .filter(p => p.nextPayDate && p.nextPayDate.getFullYear() === targetPayDate.getFullYear() && p.nextPayDate.getMonth() === targetPayDate.getMonth());
            if (unpaidRev.length === 0 || payInfo.ordinaryPaidTotal >= baseQuota * 0.85) {
                return { isPaid: true, remainingQuota: 0, baseQuota, paidAmount: payInfo.ordinaryPaidTotal, cutDateObj, payWinStartMs, payWinEndMs };
            }
        } else {
            return { isPaid: true, remainingQuota: 0, baseQuota, paidAmount: payInfo.ordinaryPaidTotal, cutDateObj, payWinStartMs, payWinEndMs };
        }
    }

    if (isPastDueCycle && acc.debtType === 'revolving' && hasCutoff && payWinEndMs < refEndMsForCure) {
        const laterPay = getPaymentsInWindowForLiability(acc, payWinEndMs + 1, refEndMsForCure);
        if (laterPay.ordinaryPaidTotal > 0) {
            const overdueRev = getPendingRevolvingPurchases(acc.id, null, refDate)
                .filter(p => p.nextPayDate && p.nextPayDate.getTime() <= targetPayEndMs);
            const totalCovered = round2(payInfo.ordinaryPaidTotal + laterPay.ordinaryPaidTotal);
            if (overdueRev.length === 0 && (totalCovered >= baseQuota * 0.85 || laterPay.hasOrdinaryInstallmentTx)) {
                return { isPaid: true, curedByLaterPayment: true, remainingQuota: 0, baseQuota, paidAmount: totalCovered, cutDateObj, payWinStartMs, payWinEndMs };
            }
        }
    }

    const rem = Math.max(0, round2(baseQuota - payInfo.ordinaryPaidTotal));
    return { isPaid: rem <= 0.01 && payInfo.ordinaryPaidTotal > 0, remainingQuota: rem, baseQuota, paidAmount: payInfo.ordinaryPaidTotal, cutDateObj, payWinStartMs, payWinEndMs };
};

// Resuelve el próximo vencimiento real pendiente de una Tarjeta o Deuda a partir de hoy
const getNextUnpaidLiabilityCycle = (acc, currentBal, refDate = currentDate, graceOverdueDays = 5) => {
    const bal = Math.max(0, round2(currentBal || 0));
    const rawPayDay = parseInt(acc?.paymentDay, 10);
    if (bal <= 0.01 || !rawPayDay || rawPayDay < 1 || rawPayDay > 31) return null;

    const startDay = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
    for (let mOff = -1; mOff <= 3; mOff++) {
        const probe = new Date(startDay.getFullYear(), startDay.getMonth() + mOff, 1);
        const py = probe.getFullYear(), pm = probe.getMonth();
        const daysInM = new Date(py, pm + 1, 0).getDate();
        const dueDate = new Date(py, pm, Math.min(rawPayDay, daysInM), 12, 0, 0, 0);
        const cleanDue = new Date(py, pm, Math.min(rawPayDay, daysInM), 0, 0, 0, 0);
        const diffDays = Math.round((cleanDue.getTime() - startDay.getTime()) / 86400000);

        if (diffDays < -graceOverdueDays) continue;
        const st = getLiabilityDueCycleState(acc, bal, dueDate, refDate);
        if (!st.isPaid && st.remainingQuota > 0) {
            return { dueDate, diffDays, amount: st.remainingQuota, baseQuota: st.baseQuota, cutDateObj: st.cutDateObj };
        }
    }
    return null;
};

// O. Simulador Reducir Plazo vs. Reducir Cuota en Tarjetas y Cupos Rotativos
const simulateExtraPaymentCardOrRevolving = (accountId, extraAmount, refDate = currentDate) => {
    const acc = getAccountObj(accountId);
    if (!acc || (acc.category !== 'credit_card' && acc.debtType !== 'revolving')) {
        return { valid: false };
    }

    const snap = computeBalancesUpTo(getMonthId(refDate));
    const currentBal = Math.max(0, round2(snap.bals[acc.id] || 0));
    const extra = Math.max(0, round2(extraAmount || 0));
    if (currentBal <= 0) {
        return { valid: false, emptyBalance: true };
    }

    const rawItems = acc.category === 'credit_card'
        ? getPendingCardPurchases(acc.id, refDate)
        : getPendingRevolvingPurchases(acc.id);

    const tranches = rawItems.map(p => {
        const isZero = acc.category === 'credit_card'
            ? (!!p.zeroInterest || p.rate <= 0)
            : (p.tx?.zeroInterest ? true : (p.rate <= 0));
        const effRate = isZero ? 0 : (parseFloat(p.rate) || 0);
        const rType = p.rateType || 'monthly';
        const mRate = effRate <= 0 ? 0 : (rType === 'annual' ? (Math.pow(1 + effRate / 100, 1 / 12) - 1) : (effRate / 100));
        return {
            id: String(p.tx.id),
            principal: round2(p.remCapital),
            remInstallments: Math.max(1, parseInt(p.remainingInstallments, 10) || 1),
            rate: effRate,
            rateType: rType,
            mRate,
            currentQuota: round2(p.nextQuota)
        };
    });

    const sumTranchesCap = round2(tranches.reduce((s, t) => s + t.principal, 0));
    const unallocatedCap = Math.max(0, round2(currentBal - sumTranchesCap));

    if (unallocatedCap > 1) {
        const fallbackRate = acc.category === 'debt' ? (parseFloat(acc.debtRate) || 0) : (parseFloat(acc.rate) || 0);
        const fallbackType = acc.category === 'debt' ? (acc.debtRateType || 'annual') : (acc.rateType || 'monthly');
        const mRate = fallbackRate <= 0 ? 0 : (fallbackType === 'annual' ? (Math.pow(1 + fallbackRate / 100, 1 / 12) - 1) : (fallbackRate / 100));
        const fallbackTerm = Math.max(1, parseInt(acc.initialDebtTerm, 10) || (acc.debtTotalQuotes ? Math.max(1, acc.debtTotalQuotes - (acc.debtPaidQuotes || 0)) : 12));
        const customInitQ = round2(acc.initialDebtQuota || acc.debtMonthlyPayment || 0);
        const calcInitQ = calculateAmortization(unallocatedCap, fallbackTerm, fallbackRate, fallbackType).payment;
        tranches.push({
            id: '__base_revolving__',
            principal: unallocatedCap,
            remInstallments: fallbackTerm,
            rate: fallbackRate,
            rateType: fallbackType,
            mRate,
            currentQuota: customInitQ > 0 ? Math.min(round2(unallocatedCap * (1 + mRate)), customInitQ) : calcInitQ
        });
    }

    const simAmortMethod = (acc.category === 'credit_card' && window.LumenCalc?.resolveCardAmortMethod)
        ? window.LumenCalc.resolveCardAmortMethod(acc)
        : 'french';
    const simulatePortfolio = (itemsList, mode = 'current') => {
        let maxMonths = 0;
        let totalInterest = 0;
        let firstMonthQuota = 0;

        itemsList.forEach(tr => {
            if (tr.principal <= 0.01) return;

            if (mode === 'reduce_quota') {
                const amort = calculateAmortization(tr.principal, tr.remInstallments, tr.rate, tr.rateType, simAmortMethod);
                maxMonths = Math.max(maxMonths, tr.remInstallments);
                totalInterest = round2(totalInterest + amort.totalInterest);
                firstMonthQuota = round2(firstMonthQuota + amort.payment);
                return;
            }

            // Modo actual o reducir plazo (manteniendo la cuota mensual vigente de cada compra)
            let bal = tr.principal;
            let months = 0;
            let itemInt = 0;
            const targetQuota = Math.max(
                tr.currentQuota,
                calculateAmortization(tr.principal, tr.remInstallments, tr.rate, tr.rateType).payment
            );
            firstMonthQuota = round2(firstMonthQuota + Math.min(round2(bal * (1 + tr.mRate)), targetQuota));

            while (bal > 0.5 && months < 240) {
                months++;
                const intAmt = round2(bal * tr.mRate);
                itemInt = round2(itemInt + intAmt);
                let capPay = round2(targetQuota - intAmt);
                if (capPay <= 0) {
                    capPay = round2(bal / Math.max(1, tr.remInstallments));
                }
                bal = Math.max(0, round2(bal - Math.min(bal, capPay)));
            }
            maxMonths = Math.max(maxMonths, months);
            totalInterest = round2(totalInterest + itemInt);
        });

        return { months: maxMonths, totalInterest, monthlyQuota: firstMonthQuota };
    };

    const basePlan = simulatePortfolio(tranches, 'current');
    if (extra <= 0) {
        return {
            valid: true,
            currentBal,
            extra: 0,
            hasPromptInput: false,
            basePlan,
            hasInterestBearing: basePlan.totalInterest > 0
        };
    }

    const cappedExtra = Math.min(currentBal, extra);
    const isFullPayoff = cappedExtra >= round2(currentBal - 0.5);

    // Asignar el abono extraordinario priorizando las compras con mayor tasa mensual (Avalancha interna)
    const prioritized = tranches.map(t => ({ ...t })).sort((a, b) => b.mRate - a.mRate || b.principal - a.principal);
    let pool = cappedExtra;
    const preselectedTxIds = [];

    prioritized.forEach(tr => {
        if (pool <= 0) return;
        const applied = Math.min(tr.principal, pool);
        if (applied > 0 && tr.id !== '__base_revolving__') {
            preselectedTxIds.push(tr.id);
        }
        tr.principal = Math.max(0, round2(tr.principal - applied));
        pool = round2(pool - applied);
    });

    const termPlan = isFullPayoff
        ? { months: 0, totalInterest: 0, monthlyQuota: 0 }
        : simulatePortfolio(prioritized, 'reduce_term');
    const quotaPlan = isFullPayoff
        ? { months: 0, totalInterest: 0, monthlyQuota: 0 }
        : simulatePortfolio(prioritized, 'reduce_quota');

    return {
        valid: true,
        hasPromptInput: true,
        currentBal,
        extra: cappedExtra,
        newBalance: Math.max(0, round2(currentBal - cappedExtra)),
        isFullPayoff,
        hasInterestBearing: basePlan.totalInterest > 0,
        preselectedTxIds,
        basePlan,
        termPlan: {
            ...termPlan,
            monthsSaved: Math.max(0, basePlan.months - termPlan.months),
            interestSaved: Math.max(0, round2(basePlan.totalInterest - termPlan.totalInterest))
        },
        quotaPlan: {
            ...quotaPlan,
            quotaSavedMonthly: Math.max(0, round2(basePlan.monthlyQuota - quotaPlan.monthlyQuota)),
            interestSaved: Math.max(0, round2(basePlan.totalInterest - quotaPlan.totalInterest))
        }
    };
};

// ============================================================
// ENTREGA 3 (V2.3.2): MOTOR PURO DE MUTACION POR COMPRA INDIVIDUAL DE TC
// Y BARRA BICOLOR «ESTE CORTE VS. CUOTAS FUTURAS»
// ============================================================
const resolveCardTxEffectiveTerms = (t, paidOverride = null, rollbackExtra = 0, txAmortMethod = 'french', oneQuotaZero = true) => {
    if (!t || typeof t !== 'object') return null;
    const origInst = Math.max(1, parseInt(t.installments, 10) || 1);
    const paid = paidOverride !== null ? Math.max(0, round2(Number(paidOverride) || 0)) : Math.max(0, round2(parseFloat(t.paidInstallments) || 0));
    const reterms = Array.isArray(t.installmentMutations)
        ? t.installmentMutations.filter((m) => m && m.kind === 'reterm' && Number(m.amount) > 0 && parseInt(m.newRemainingInstallments, 10) >= 1)
        : [];
    const lastReterm = reterms.length > 0 ? reterms[reterms.length - 1] : null;

    if (lastReterm) {
        const basePaid = Math.max(0, parseInt(lastReterm.basePaid, 10) || 0);
        const baseExtra = Math.max(0, round2(Number(lastReterm.baseExtra) || 0));
        const newRemInst = Math.max(1, parseInt(lastReterm.newRemainingInstallments, 10) || 1);
        const effInst = basePaid + newRemInst;
        const paidSinceReterm = Math.max(0, paid - basePaid);
        if (paid >= effInst) {
            return { isSettled: true, installments: effInst, remCapital: 0, remSchedule: [], retermAnchor: lastReterm, retermCount: reterms.length };
        }
        const effRate = Math.max(0, parseFloat(lastReterm.newRate) || 0);
        const effRateType = lastReterm.newRateType === 'annual' ? 'annual' : 'monthly';
        const isZero = effRate <= 0;
        const amort = calculateAmortization(round2(lastReterm.amount), newRemInst, effRate, effRateType, txAmortMethod);
        const wholeSince = Math.floor(paidSinceReterm);
        const fracSince = Math.max(0, round2(paidSinceReterm - wholeSince));
        const remSchedule = amort.schedule.slice(wholeSince);
        const rawRemCapital = Math.max(0, round2(round2(remSchedule.reduce((s, r) => s + r.principal, 0)) - (fracSince > 0.001 && remSchedule.length > 0 ? round2((remSchedule[0]?.principal || 0) * fracSince) : 0)));
        const effExtra = round2((t.extraPrincipalPaid || 0) - baseExtra - rollbackExtra);
        const remCapital = Math.max(0, round2(rawRemCapital - effExtra));
        return {
            isSettled: remCapital <= 0.01 || remSchedule.length === 0,
            installments: effInst,
            rate: effRate,
            rateType: effRateType,
            zeroInterest: isZero,
            amort,
            remSchedule,
            rawRemCapital,
            remCapital,
            retermAnchor: lastReterm,
            retermCount: reterms.length
        };
    }

    if (paid >= origInst) {
        return { isSettled: true, installments: origInst, remCapital: 0, remSchedule: [], retermAnchor: null, retermCount: 0 };
    }
    const isZero = t.zeroInterest !== undefined ? !!t.zeroInterest : (origInst === 1 && oneQuotaZero && !t.isDebtRestructure);
    const rate = isZero ? 0 : (parseFloat(t.rate) || 0);
    const rateType = t.rateType || 'monthly';
    const amort = calculateAmortization(round2(t.amount), origInst, rate, rateType, txAmortMethod);
    const wholePaid = Math.floor(paid);
    const fracPaid = Math.max(0, round2(paid - wholePaid));
    const remSchedule = amort.schedule.slice(wholePaid);
    const rawRemCapital = Math.max(0, round2(round2(remSchedule.reduce((s, r) => s + r.principal, 0)) - (fracPaid > 0.001 && remSchedule.length > 0 ? round2((remSchedule[0]?.principal || 0) * fracPaid) : 0)));
    const effExtra = round2((t.extraPrincipalPaid || 0) - rollbackExtra);
    const remCapital = Math.max(0, round2(rawRemCapital - effExtra));
    return {
        isSettled: remCapital <= 0.01 || remSchedule.length === 0,
        installments: origInst,
        rate,
        rateType,
        zeroInterest: isZero,
        amort,
        remSchedule,
        rawRemCapital,
        remCapital,
        retermAnchor: null,
        retermCount: 0
    };
};

const computeCardBalanceSplitSummary = (card, currentDebt, estOverride = null, refDate = currentDate) => {
    const totalDebt = Math.max(0, round2(currentDebt || 0));
    if (!card || totalDebt <= 0.01) {
        return { hasDebt: false, totalDebt: 0, dueNow: 0, futureDeferred: 0, duePct: 0, futurePct: 0, maxFutureQuotes: 0, pendingCount: 0 };
    }
    const est = estOverride || calculateCardMinPaymentEstimate(card, totalDebt, refDate);
    const pending = getPendingCardPurchases(card.id, refDate) || [];
    const dueNow = Math.min(totalDebt, Math.max(0, round2(est?.totalMinPayment || 0)));
    const futureDeferred = Math.max(0, round2(totalDebt - dueNow));
    const duePct = totalDebt > 0 ? Math.min(100, Math.max(0, Math.round((dueNow / totalDebt) * 100))) : 0;
    const futurePct = Math.max(0, 100 - duePct);
    const maxFutureQuotes = pending.reduce((mx, p) => Math.max(mx, Math.max(0, (p.remainingInstallments || 1) - (p.isDueInActiveCycle !== false ? 1 : 0))), 0);

    return {
        hasDebt: true,
        totalDebt,
        dueNow,
        futureDeferred,
        duePct,
        futurePct,
        maxFutureQuotes,
        pendingCount: pending.length
    };
};

const _projectRemainingPurchaseTotals = (remCap, remInst, rate, rateType, amortMethod, fixedQuotaOverride = 0) => {
    const cap = Math.max(0, round2(remCap || 0));
    const inst = Math.max(1, parseInt(remInst, 10) || 1);
    if (cap <= 0.01) return { months: 0, firstQuota: 0, totalInterest: 0, totalPayable: 0 };
    const r = Math.max(0, parseFloat(rate) || 0);
    const amort = calculateAmortization(cap, inst, r, rateType === 'annual' ? 'annual' : 'monthly', amortMethod === 'german' ? 'german' : 'french');
    if (amortMethod !== 'german' && fixedQuotaOverride > 0 && r > 0) {
        const mDec = amort.monthlyRate || 0;
        let bal = cap;
        let months = 0;
        let totInt = 0;
        let firstQ = 0;
        while (bal > 0.01 && months < 240) {
            months += 1;
            const intM = round2(bal * mDec);
            const pay = Math.min(round2(bal + intM), Math.max(round2(intM + 1), round2(fixedQuotaOverride)));
            const prin = Math.min(bal, Math.max(0, round2(pay - intM)));
            if (months === 1) firstQ = pay;
            totInt = round2(totInt + intM);
            bal = Math.max(0, round2(bal - prin));
            if (prin <= 0) break;
        }
        return { months, firstQuota: round2(firstQ), totalInterest: round2(totInt), totalPayable: round2(cap + totInt) };
    }
    return {
        months: amort.schedule?.length || inst,
        firstQuota: round2(amort.schedule?.[0]?.payment || amort.payment || 0),
        totalInterest: round2(amort.totalInterest || 0),
        totalPayable: round2(cap + (amort.totalInterest || 0))
    };
};

const simulateSingleCardPurchaseMutation = ({
    cardId,
    txId,
    kind = 'extra_capital',
    extraAmount = 0,
    extraMode = 'reduce_term',
    newRemainingInstallments = 1,
    newRate = 0,
    newRateType = 'annual',
    refDate = currentDate
} = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return { valid: false, status: 'locked', reason: 'B\u00f3veda bloqueada.' };
    }
    const card = getAccountObj(cardId);
    const pending = getPendingCardPurchases(cardId, refDate) || [];
    const item = pending.find((p) => String(p.tx.id) === String(txId));
    if (!item || !item.tx) {
        return { valid: false, status: 'not_found', reason: 'Esta compra ya no tiene saldo pendiente.' };
    }

    const method = item.amortMethod || (window.LumenCalc?.resolveCardAmortMethod ? window.LumenCalc.resolveCardAmortMethod(card) : 'french');
    const curRate = item.zeroInterest ? 0 : (parseFloat(item.rate) || 0);
    const curRateType = item.rateType || 'monthly';
    const curProj = _projectRemainingPurchaseTotals(item.remCapital, item.remainingInstallments, curRate, curRateType, method, 0);

    const warnings = [];
    if (kind === 'reterm') {
        const targetInst = Math.max(1, Math.min(60, parseInt(newRemainingInstallments, 10) || 1));
        const targetRate = Math.max(0, parseFloat(newRate) || 0);
        const targetType = newRateType === 'monthly' ? 'monthly' : 'annual';
        const nextProj = _projectRemainingPurchaseTotals(item.remCapital, targetInst, targetRate, targetType, method, 0);

        if ((item.zeroInterest || curRate <= 0) && targetRate > 0) {
            warnings.push({
                tone: 'warn',
                text: `Esta compra hoy est\u00e1 al 0%. Rediferirla con tasa activar\u00e1 intereses estimados de ${typeof formatMoney === 'function' ? formatMoney(nextProj.totalInterest) : ('$ ' + Math.round(nextProj.totalInterest).toLocaleString('es-CO'))}.`
            });
        }
        if (item.tx.isDebtRestructure) {
            warnings.push({
                tone: 'danger',
                text: 'Esta l\u00ednea proviene de una compra de cartera o refinanciaci\u00f3n: rediferirla en el banco suele anular la tasa preferencial.'
            });
        }

        return {
            valid: true,
            status: 'ready',
            kind: 'reterm',
            item,
            method,
            before: {
                remCapital: item.remCapital,
                months: curProj.months,
                firstQuota: item.nextQuota > 0 ? item.nextQuota : curProj.firstQuota,
                totalInterest: curProj.totalInterest,
                rate: curRate,
                rateType: curRateType
            },
            after: {
                remCapital: item.remCapital,
                months: nextProj.months,
                firstQuota: nextProj.firstQuota,
                totalInterest: nextProj.totalInterest,
                rate: targetRate,
                rateType: targetType
            },
            delta: {
                quotaDiff: round2(nextProj.firstQuota - (item.nextQuota > 0 ? item.nextQuota : curProj.firstQuota)),
                interestDiff: round2(nextProj.totalInterest - curProj.totalInterest),
                monthsDiff: nextProj.months - curProj.months
            },
            warnings
        };
    }

    const payAmt = Math.min(item.remCapital, Math.max(0, round2(extraAmount || 0)));
    const newRemCap = Math.max(0, round2(item.remCapital - payAmt));
    const isFullPayoff = newRemCap <= 0.01;
    const mode = extraMode === 'reduce_quota' ? 'reduce_quota' : 'reduce_term';

    let nextProj = { months: 0, firstQuota: 0, totalInterest: 0, totalPayable: 0 };
    if (!isFullPayoff) {
        if (mode === 'reduce_term') {
            const keepQuota = Math.max(item.nextQuota || curProj.firstQuota, round2(newRemCap / Math.max(1, item.remainingInstallments)));
            if (curRate > 0) {
                nextProj = _projectRemainingPurchaseTotals(newRemCap, item.remainingInstallments, curRate, curRateType, 'french', keepQuota);
            } else {
                const baseCapQ = Math.max(1, round2(item.remCapital / Math.max(1, item.remainingInstallments)));
                const estM = Math.max(1, Math.min(item.remainingInstallments, Math.ceil(newRemCap / baseCapQ)));
                nextProj = { months: estM, firstQuota: Math.min(newRemCap, baseCapQ), totalInterest: 0, totalPayable: newRemCap };
            }
        } else {
            nextProj = _projectRemainingPurchaseTotals(newRemCap, item.remainingInstallments, curRate, curRateType, method, 0);
        }
    }

    return {
        valid: true,
        status: 'ready',
        kind: isFullPayoff ? 'settle_item' : 'extra_capital',
        extraMode: mode,
        isFullPayoff,
        payAmount: payAmt,
        item,
        method,
        before: {
            remCapital: item.remCapital,
            months: curProj.months,
            firstQuota: item.nextQuota > 0 ? item.nextQuota : curProj.firstQuota,
            totalInterest: curProj.totalInterest
        },
        after: {
            remCapital: newRemCap,
            months: nextProj.months,
            firstQuota: nextProj.firstQuota,
            totalInterest: nextProj.totalInterest
        },
        delta: {
            monthsSaved: Math.max(0, curProj.months - nextProj.months),
            interestSaved: Math.max(0, round2(curProj.totalInterest - nextProj.totalInterest)),
            quotaSaved: Math.max(0, round2((item.nextQuota > 0 ? item.nextQuota : curProj.firstQuota) - nextProj.firstQuota))
        },
        warnings
    };
};

const applyCardPurchaseReterm = ({
    cardId,
    txId,
    newRemainingInstallments,
    newRate = 0,
    newRateType = 'annual',
    refDate = currentDate
} = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return { success: false, reason: 'Desbloquea tu b\u00f3veda antes de rediferir.' };
    }
    const sim = simulateSingleCardPurchaseMutation({
        cardId,
        txId,
        kind: 'reterm',
        newRemainingInstallments,
        newRate,
        newRateType,
        refDate
    });
    if (!sim || !sim.valid || !sim.item?.tx) {
        return { success: false, reason: sim?.reason || 'No se encontr\u00f3 la compra pendiente.' };
    }

    const tx = sim.item.tx;
    if (!Array.isArray(tx.installmentMutations)) tx.installmentMutations = [];
    const safeInst = Math.max(1, Math.min(60, parseInt(newRemainingInstallments, 10) || 1));
    const safeRate = Math.max(0, Math.min(300, round2((parseFloat(newRate) || 0) * 100) / 100));
    const safeType = newRateType === 'monthly' ? 'monthly' : 'annual';
    const refDt = (refDate instanceof Date && !Number.isNaN(refDate.getTime())) ? refDate : new Date();
    const isoDate = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(refDt) : refDt.toISOString().slice(0, 10);
    const effMId = typeof getMonthId === 'function' ? getMonthId(refDt) : isoDate.slice(0, 7);

    const mutation = {
        id: `rt_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        date: isoDate,
        effectiveMonthId: effMId,
        kind: 'reterm',
        amount: round2(sim.item.remCapital),
        basePaid: Math.max(0, parseInt(tx.paidInstallments, 10) || 0),
        baseExtra: Math.max(0, round2(tx.extraPrincipalPaid || 0)),
        mode: 'reduce_term',
        linkedTransferId: '',
        newRemainingInstallments: safeInst,
        newRate: safeRate,
        newRateType: safeType
    };
    tx.installmentMutations.push(mutation);

    try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
    return { success: true, mutation, sim };
};

const undoLastCardPurchaseReterm = (txId) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return { success: false, reason: 'Desbloquea tu b\u00f3veda antes de modificar.' };
    }
    const tx = (financeData.transactions || []).find((t) => t && String(t.id) === String(txId));
    if (!tx || !Array.isArray(tx.installmentMutations)) {
        return { success: false, reason: 'Esta compra no tiene rediferidos registrados.' };
    }
    let idx = -1;
    for (let i = tx.installmentMutations.length - 1; i >= 0; i--) {
        if (tx.installmentMutations[i]?.kind === 'reterm') {
            idx = i;
            break;
        }
    }
    if (idx < 0) return { success: false, reason: 'No hay rediferido para deshacer.' };
    tx.installmentMutations.splice(idx, 1);
    if (tx.installmentMutations.length === 0) delete tx.installmentMutations;
    try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
    return { success: true };
};

    const computeNextCyclePostingDateIso = (cardObj, txObj) => {
    const cDay = Math.max(1, Math.min(31, parseInt(cardObj?.cutoffDay, 10) || 15));
    const baseDt = (typeof getTxAccountingDateObj === 'function' ? getTxAccountingDateObj : getTxEffectiveDateObj)(txObj, currentDate);
    const y = baseDt.getFullYear();
    const m = baseDt.getMonth();
    const daysInM = new Date(y, m + 1, 0).getDate();
    const cutMonthOffset = baseDt.getDate() <= Math.min(cDay, daysInM) ? 0 : 1;
    const cutProbe = new Date(y, m + cutMonthOffset, 1);
    const cutY = cutProbe.getFullYear();
    const cutM = cutProbe.getMonth();
    const daysInCutM = new Date(cutY, cutM + 1, 0).getDate();
    const cutDate = new Date(cutY, cutM, Math.min(cDay, daysInCutM), 12, 0, 0);
    const nextCycleStart = new Date(cutDate.getFullYear(), cutDate.getMonth(), cutDate.getDate() + 1, 12, 0, 0);
    const ny = nextCycleStart.getFullYear();
    const nm = String(nextCycleStart.getMonth() + 1).padStart(2, '0');
    const nd = String(nextCycleStart.getDate()).padStart(2, '0');
    return `${ny}-${nm}-${nd}`;
};

const api = Object.freeze({
    computeNextCyclePostingDateIso,
        buildCycleWindowFromCutoff,
        getCardActivePayCycle,
        getPaymentsInWindowForLiability,
        getCycleDueKey,
        isLiabilityCycleMarkedSettled,
        toggleLiabilityCycleSettled,
        getLiabilityDueCycleState,
        getNextUnpaidLiabilityCycle,
        getRollbackForTxFromTransfer,
        getPendingCardPurchases,
        getPendingRevolvingPurchases,
        getCardCycleActivity,
        resolveSafeCardInitialQuota,
        calculateCardMinPaymentEstimate,
        calculateCardStatementProjection,
        simulateExtraPaymentCardOrRevolving,
        evaluateBestCreditCardForPurchase,
        resolveCardTxEffectiveTerms,
        computeCardBalanceSplitSummary,
        simulateSingleCardPurchaseMutation,
        applyCardPurchaseReterm,
        undoLastCardPurchaseReterm
    });

    Object.assign(globalThis, api);
    globalThis.LumenRotativos = api;
})();