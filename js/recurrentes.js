// ============================================================
// JS/RECURRENTES.JS — MOTOR DE RECURRENTES, PRESUPUESTO DOBLE VÍA Y AUTO-ASIENTO
// Propósito único: conversión COP/equivalencias de ciclo, vínculo con subcategorías,
// vencimientos del mes, auto-asiento programado y revisión por lotes.
// ============================================================
(() => {
    'use strict';

// ============================================================
// BLOQUE C: CRÉDITOS PRO (HISTÓRICO E INTERESES PAGADOS) E INGRESOS RECURRENTES / AUTO-ASIENTO
// ============================================================
const advanceRecurringDatePure = (sub, fallbackDateStr = null) => {
    if (!sub) return '';
    const baseStr = sub.nextBillingDate || fallbackDateStr || currentDate.toLocaleDateString('en-CA');
    const [y, m, d] = String(baseStr).split('-').map(Number);
    if (!y || !m || !d) return baseStr;

    const maxBaseMonthDay = new Date(y, m, 0).getDate();
    const prevAnchor = parseInt(sub.anchorDay, 10) || 0;
    const desiredDay = (d === maxBaseMonthDay && prevAnchor > d) ? Math.min(31, prevAnchor) : d;
    if (d < maxBaseMonthDay || desiredDay >= 29) {
        sub.anchorDay = desiredDay;
    }

    const addClampedMonths = (monthsDelta) => {
        const probe = new Date(y, (m - 1) + monthsDelta, 1);
        const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
        return new Date(probe.getFullYear(), probe.getMonth(), Math.min(desiredDay, maxD));
    };

    let nextD = new Date(y, m - 1, d);
    if (sub.isPayrollAuto && /^salary_/.test(String(sub.payrollKind || '')) && typeof getResolvedSalaryPayDays === 'function') {
        const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null) || {};
        const probe = new Date(y, m, 1);
        const rDays = getResolvedSalaryPayDays(salCfg, probe.getFullYear(), probe.getMonth());
        const targetDay = sub.payrollKind === 'salary_2q' ? (rDays[1] || rDays[0] || 30) : (rDays[0] || 15);
        nextD = new Date(probe.getFullYear(), probe.getMonth(), targetDay);
    } else if (sub.cycle === 'monthly') nextD = addClampedMonths(1);
    else if (sub.cycle === 'bimonthly') nextD = addClampedMonths(2);
    else if (sub.cycle === 'quarterly') nextD = addClampedMonths(3);
    else if (sub.cycle === 'semiannual') nextD = addClampedMonths(6);
    else if (sub.cycle === 'annual') {
        nextD = addClampedMonths(12);
        if (sub.isPayrollAuto && Number.isFinite(Number(sub.causationYear))) {
            sub.causationYear = Number(sub.causationYear) + 1;
        }
    } else if (sub.cycle === 'weekly') nextD.setDate(nextD.getDate() + 7);

    const nextIso = nextD.toLocaleDateString('en-CA');
    sub.nextBillingDate = nextIso;
    if (sub.autoPayDeferredIso && String(sub.autoPayDeferredIso) !== nextIso) {
        delete sub.autoPayDeferredIso;
    }
    if (sub.autoPayHoldDismissedIso && String(sub.autoPayHoldDismissedIso) !== nextIso) {
        delete sub.autoPayHoldDismissedIso;
    }

    if (isRecurringExpiredAtDate(sub, nextIso)) {
        sub.status = 'paused';
        sub.completedByEndDate = true;
    }
    return nextIso;
};

const processAutoRecurringEntries = (refDate = currentDate) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.subscriptions)) {
        return { count: 0, items: [] };
    }

    const todayClean = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const todayIso = todayClean.toLocaleDateString('en-CA');
    const usedIds = new Set((financeData.transactions || []).map(t => Number(t.id)));
    const allocId = (baseMs) => {
        let idCandidate = baseMs + Math.floor(Math.random() * 400);
        while (usedIds.has(idCandidate)) idCandidate += 1;
        usedIds.add(idCandidate);
        return idCandidate;
    };

    const hasActivePayrollDeductions = () => {
        const hasLib = (financeData.customAccounts || []).some(a => a.category === 'debt' && a.payrollDeduction);
        const hasPck = (financeData.pockets || []).some(p => p.payrollDeduction);
        return hasLib || hasPck;
    };

    const resolveGmfTaxCategoryName = () => {
        const taxCat = (financeData.categories?.expense || []).find(c => /impuesto|bancari|financiero/i.test(c.name || ''));
        return taxCat ? taxCat.name : 'Impuestos / 4x1000';
    };

    let processedCount = 0;
    const processedItems = [];
    let stateMutated = false;

    financeData.subscriptions.forEach(sub => {
        if (!sub || sub.status !== 'active' || !sub.autoPay || !sub.nextBillingDate || sub.isPatrimonialOnly) return;
        const pk = String(sub.payrollKind || '');
        const isAutoSalary = Boolean(sub.isPayrollAuto && /^salary_/.test(pk));
        if (isAutoSalary && hasActivePayrollDeductions() && typeof applyPayrollLibranzas !== 'function') return;

        let safetySteps = 0;
        while (sub.status === 'active' && sub.nextBillingDate && sub.nextBillingDate <= todayIso && safetySteps < 6) {
            safetySteps++;
            const dueIso = String(sub.nextBillingDate);

            if (isRecurringExpiredAtDate(sub, dueIso)) {
                sub.status = 'paused';
                sub.completedByEndDate = true;
                stateMutated = true;
                break;
            }

            // Si el usuario pospuso este ciclo manualmente ("Dejar pendiente"), no re-asentar en bucle
            if (sub.autoPayDeferredIso && String(sub.autoPayDeferredIso) === dueIso) {
                break;
            }

            // No asentar cobros anteriores a la fecha en que el usuario encendió el modo automático
            if (sub.autoPayConfiguredAt && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.autoPayConfiguredAt)) && dueIso < String(sub.autoPayConfiguredAt)) {
                break;
            }

            const [dy, dm, dd] = dueIso.split('-').map(Number);
            if (!dy || !dm || !dd) break;
            const dueDateObj = new Date(dy, dm - 1, dd, 12, 0, 0);
            const dueMonthId = getMonthId(dueDateObj);
            const [bYear, bMNum] = dueMonthId.split('-').map(Number);
            const subType = sub.type === 'income' ? 'income' : 'expense';
            const amtCop = getRecurringAmountInCOP(sub);
            if (amtCop <= 0) break;

            // Evitar duplicados en el mismo ciclo
            const exactDuplicate = (financeData.transactions || []).some(t =>
                !t.isDeleted && String(t.linkedSubscriptionId) === String(sub.id) && String(t.prevSubscriptionBillingDate) === dueIso
            );
            const monthlyAlreadyPaid = sub.cycle !== 'weekly' && isRecurringPaidInMonth(sub, dueMonthId);
            if (exactDuplicate || monthlyAlreadyPaid) {
                sub.lastPaidMonthId = dueMonthId;
                advanceRecurringDatePure(sub, dueIso);
                stateMutated = true;
                continue;
            }

            const targetAccId = sub.accountId || getDefaultAccountId(subType === 'income');
            const targetAccObj = getAccountObj(targetAccId);
            const isCreditAcc = targetAccObj.category === 'credit_card' || targetAccObj.debtType === 'revolving';

            let gmfAutoAmt = 0;
            if (subType === 'expense' && targetAccObj.category === 'asset' && typeof calculateTransactionGmf === 'function') {
                const gmfEval = calculateTransactionGmf({
                    accountId: targetAccId,
                    amount: amtCop,
                    type: 'expense',
                    dateObj: dueDateObj
                });
                gmfAutoAmt = round2(gmfEval?.gmfAmount || 0);
            }

            // Si es un gasto sobre cuenta de ahorros / billetera / efectivo / bolsillo, verificar saldo suficiente (incluyendo 4x1000)
            if (subType === 'expense' && !isCreditAcc && targetAccObj.accountSubType !== 'checking') {
                const snapNow = computeBalancesUpTo(dueMonthId);
                const availBal = targetAccObj.category === 'pocket'
                    ? round2((targetAccObj.principal || 0) + (targetAccObj.yields || 0))
                    : round2(snapNow.bals?.[targetAccId] || 0);
                if (availBal < round2(amtCop + gmfAutoAmt)) {
                    break;
                }
            }

            const fallbackCat = subType === 'income' ? 'Otros Ingresos' : 'Otros Gastos';
            const catName = String(sub.category || fallbackCat).split('::')[0] || fallbackCat;
            const subName = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General') || 'General';
            const budgetedAmt = typeof getBudgetedAmountForSelection === 'function'
                ? getBudgetedAmountForSelection(subType, catName, subName, (bMNum || 1) - 1, bYear || dueDateObj.getFullYear())
                : 0;

            const cleanSubTitle = stripLeadingEmoji(sub.name);
            const txDesc = sub.isPayrollAuto
                ? cleanSubTitle
                : `${subType === 'income' ? 'Ingreso recurrente' : 'Recurrente'}: ${cleanSubTitle}`;
            const formattedDateStr = `${dueDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, 12:00`;

            const autoTx = {
                id: allocId(dueDateObj.getTime()),
                monthId: dueMonthId,
                type: subType,
                status: 'closed',
                account: targetAccId,
                category: catName,
                subcategory: subName,
                description: txDesc,
                amount: amtCop,
                budgetedAmount: budgetedAmt > 0 ? budgetedAmt : amtCop,
                date: formattedDateStr,
                isAdjustment: false,
                isTripIsolated: false,
                isAutoRecurring: true,
                needsAutoReview: !financeData.isDemoMode,
                scheduledAutoAmount: amtCop,
                linkedSubscriptionId: sub.id,
                prevSubscriptionBillingDate: dueIso,
                ...((String(sub.currency || 'COP').toUpperCase() === 'USD' || String(sub.currency || 'COP').toUpperCase() === 'EUR') && Number(sub.amount) > 0 ? {
                    originalCurrency: String(sub.currency).toUpperCase(),
                    originalAmount: round2(Number(sub.amount)),
                    exchangeRateApplied: round2(amtCop / Number(sub.amount))
                } : {})
            };

            const inheritedSubTags = Array.isArray(sub.tags)
                ? Array.from(new Set(sub.tags.map(tg => String(tg || '').replace(/^#+/, '').trim().toLowerCase()).filter(Boolean)))
                : [];
            if (inheritedSubTags.length > 0) {
                autoTx.tags = inheritedSubTags;
            }
            if (sub.merchant && String(sub.merchant).trim()) {
                autoTx.merchant = typeof sanitizeMerchantName === 'function'
                    ? sanitizeMerchantName(sub.merchant)
                    : String(sub.merchant).trim().slice(0, 60);
            }

            if (pk === 'prima_jun' || pk === 'prima_dec') {
                autoTx.benefitType = 'prima';
            } else if (pk === 'intereses_ces') {
                autoTx.benefitType = 'intereses_cesantias';
                autoTx.benefitCausationYear = Number(sub.causationYear) || (dueDateObj.getFullYear() - 1);
            }

            if (subType === 'expense' && isCreditAcc) {
                autoTx.installments = 1;
                autoTx.paidInstallments = 0;
                autoTx.rate = 0;
                autoTx.rateType = 'monthly';
                autoTx.zeroInterest = true;
                autoTx.monthlyQuota = amtCop;
                autoTx.totalWithInterest = amtCop;
            }

            if (targetAccObj.category === 'pocket') {
                const realPocket = (financeData.pockets || []).find(p => String(p.id) === String(targetAccId));
                if (subType === 'expense' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(targetAccId, -amtCop);
                } else if (subType === 'income' && realPocket) {
                    realPocket.yields = round2((realPocket.yields || 0) + amtCop);
                }
            }

            if (isAutoSalary && hasActivePayrollDeductions() && typeof applyPayrollLibranzas === 'function') {
                const pCode = pk === 'salary_1q' ? '1Q' : (pk === 'salary_2q' ? '2Q' : 'M');
                const appliedLib = applyPayrollLibranzas(dueMonthId, pCode, dueDateObj, pCode !== 'M');
                if (Array.isArray(appliedLib) && appliedLib.length > 0) {
                /* === FIX R91: AUTOPAY LIBRANZA PARENT LINK === */
                autoTx.payrollPeriod = pCode;
                autoTx.linkedLibranzas = appliedLib.map(l => ({
                    txId: l.txId,
                    intTxId: l.intTxId || null,
                    feeTxId: l.feeTxId || null,
                    debtId: l.debtId,
                    targetTxId: l.targetTxId,
                    pocketId: l.pocketId,
                    pocketAmt: l.pocketAmt,
                    quoteStep: l.quoteStep,
                    principal: l.principal,
                    interest: l.interest,
                    extraFees: l.extraFees
                }));
                const _autoChildIds = new Set(appliedLib.flatMap(l => [l.txId, l.intTxId, l.feeTxId].filter(Boolean).map(String)));
                (financeData.transactions || []).forEach(ch => {
                    if (ch && _autoChildIds.has(String(ch.id))) {
                        ch.parentId = autoTx.id;
                        ch.isPayrollLibranzaChild = true;
                    }
                });
                    appliedLib.forEach(l => {
                        if (l.txId) usedIds.add(Number(l.txId));
                        if (l.intTxId) usedIds.add(Number(l.intTxId));
                    });
                }
            }

            financeData.transactions.push(autoTx);

            if (gmfAutoAmt > 0) {
                financeData.transactions.push({
                    id: allocId(dueDateObj.getTime() + 777),
                    monthId: dueMonthId,
                    type: 'expense',
                    status: 'closed',
                    account: targetAccId,
                    category: resolveGmfTaxCategoryName(),
                    subcategory: '4x1000 (GMF)',
                    description: `4x1000 (GMF): ${txDesc}`,
                    amount: gmfAutoAmt,
                    date: formattedDateStr,
                    isAdjustment: false,
                    isGmfTax: true,
                    parentId: autoTx.id
                });
            }

            if (subType === 'expense' && sub.linkedAssetId && sub.linkedObligationId && Array.isArray(financeData.fixedAssets)) {
                const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(sub.linkedAssetId));
                const refOb = refAsset?.annualObligations?.find(o => String(o.id) === String(sub.linkedObligationId));
                if (refAsset && refOb) {
                    const dueYr = /^\d{4}/.test(refOb.dueDate || '') ? parseInt(refOb.dueDate.slice(0, 4), 10) : dueDateObj.getFullYear();
                    refOb.lastPaidYear = dueYr;
                    refAsset.linkedExpenses = round2((refAsset.linkedExpenses || 0) + amtCop);
                    autoTx.linkedAssetId = refAsset.id;
                    autoTx.linkedObligationId = refOb.id;
                    autoTx.assetExpenseApplied = amtCop;
                    autoTx.assetObligationPaidYear = dueYr;
                }
            }

            sub.lastPaidMonthId = dueMonthId;
            advanceRecurringDatePure(sub, dueIso);
            processedCount++;
            stateMutated = true;
            processedItems.push({
                id: String(sub.id),
                txId: autoTx.id,
                name: cleanSubTitle,
                type: subType,
                amount: amtCop
            });
        }
    });

    if (stateMutated) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
    return { count: processedCount, items: processedItems };
};

const getPendingAutoRecurringReviews = (refDate = currentDate) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || financeData.isDemoMode) {
        return { hasPending: false, settledItems: [], heldItems: [] };
    }

    const todayClean = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
    const todayIso = todayClean.toLocaleDateString('en-CA');
    const subs = Array.isArray(financeData.subscriptions) ? financeData.subscriptions : [];
    const txs = Array.isArray(financeData.transactions) ? financeData.transactions : [];

    const formatIsoHuman = (isoStr, fallbackLabel = '') => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(isoStr || ''))) return fallbackLabel || 'Hoy';
        const [y, m, d] = String(isoStr).split('-').map(Number);
        const dt = new Date(y, m - 1, d, 12, 0, 0);
        return dt.toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
    };

    const settledItems = txs
        .filter(t => t && !t.isDeleted && t.isAutoRecurring && t.needsAutoReview === true)
        .sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0))
        .map(t => {
            const sub = subs.find(s => String(s.id) === String(t.linkedSubscriptionId || '')) || null;
            const accObj = getAccountObj(t.account);
            const gmfChild = txs.find(ch => !ch.isDeleted && ch.isGmfTax && String(ch.parentId) === String(t.id));
            const rawTitle = sub ? stripLeadingEmoji(sub.name) : stripLeadingEmoji(String(t.description || '').replace(/^(Ingreso recurrente|Recurrente):\s*/i, ''));
            const dueIso = String(t.prevSubscriptionBillingDate || '');
            return {
                txId: t.id,
                subId: sub ? String(sub.id) : '',
                name: rawTitle || 'Movimiento automático',
                type: t.type === 'income' ? 'income' : 'expense',
                accountId: String(t.account || ''),
                accountName: stripLeadingEmoji(accObj?.name || t.account || 'Cuenta'),
                category: String(t.category || ''),
                subcategory: String(t.subcategory || 'General'),
                scheduledAmount: round2(t.scheduledAutoAmount || t.amount || 0),
                currentAmount: round2(t.amount || 0),
                gmfAmount: round2(gmfChild?.amount || 0),
                dueIso,
                dateLabel: formatIsoHuman(dueIso, t.date || ''),
                isPayroll: Boolean(sub?.isPayrollAuto || /salario|n[oó]mina/i.test(`${t.category || ''} ${rawTitle}`)),
                canUpdateSubscription: Boolean(sub && !sub.isPayrollAuto)
            };
        });

    const heldItems = [];
    subs.forEach(sub => {
        if (!sub || sub.status !== 'active' || !sub.autoPay || sub.isPatrimonialOnly || !sub.nextBillingDate) return;
        const dueIso = String(sub.nextBillingDate);
        if (dueIso > todayIso) return;
        if (isRecurringExpiredAtDate(sub, dueIso)) return;
        if (sub.autoPayDeferredIso === dueIso || sub.autoPayHoldDismissedIso === dueIso) return;
        if (sub.autoPayConfiguredAt && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.autoPayConfiguredAt)) && dueIso < String(sub.autoPayConfiguredAt)) return;
        if (sub.type === 'income') return;

        const [dy, dm, dd] = dueIso.split('-').map(Number);
        if (!dy || !dm || !dd) return;
        const dueDateObj = new Date(dy, dm - 1, dd, 12, 0, 0);
        const dueMonthId = getMonthId(dueDateObj);
        if (sub.cycle !== 'weekly' && isRecurringPaidInMonth(sub, dueMonthId)) return;

        const targetAccId = sub.accountId || getDefaultAccountId(false);
        const targetAccObj = getAccountObj(targetAccId);
        const isCreditAcc = targetAccObj.category === 'credit_card' || targetAccObj.debtType === 'revolving';
        if (isCreditAcc || targetAccObj.accountSubType === 'checking') return;

        const amtCop = getRecurringAmountInCOP(sub);
        const snapNow = computeBalancesUpTo(dueMonthId);
        const availBal = targetAccObj.category === 'pocket'
            ? round2((targetAccObj.principal || 0) + (targetAccObj.yields || 0))
            : round2(snapNow.bals?.[targetAccId] || 0);

        let gmfEst = 0;
        if (targetAccObj.category === 'asset' && typeof calculateTransactionGmf === 'function') {
            gmfEst = round2(calculateTransactionGmf({ accountId: targetAccId, amount: amtCop, type: 'expense', dateObj: dueDateObj })?.gmfAmount || 0);
        }

        if (availBal < round2(amtCop + gmfEst)) {
            heldItems.push({
                subId: String(sub.id),
                name: stripLeadingEmoji(sub.name),
                amount: amtCop,
                availableBalance: availBal,
                accountName: stripLeadingEmoji(targetAccObj.name || targetAccId),
                dueIso,
                dateLabel: formatIsoHuman(dueIso)
            });
        }
    });

    return {
        hasPending: settledItems.length > 0 || heldItems.length > 0,
        settledItems,
        heldItems
    };
};

const resolveAutoRecurringReviewBatch = (decisions = [], dismissedHoldSubIds = []) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return { ok: false };
    }

    const subs = Array.isArray(financeData.subscriptions) ? financeData.subscriptions : [];
    const usedIds = new Set((financeData.transactions || []).map(t => Number(t.id)));
    const allocExtraId = (seedMs = Date.now()) => {
        let candidate = Math.floor(seedMs) + Math.floor(Math.random() * 400);
        while (usedIds.has(candidate)) candidate += 1;
        usedIds.add(candidate);
        return candidate;
    };

    let confirmedCount = 0;
    let adjustedCount = 0;
    let deferredCount = 0;
    let mutated = false;

    (Array.isArray(decisions) ? decisions : []).forEach(dec => {
        if (!dec || !dec.txId) return;
        const tx = (financeData.transactions || []).find(t => t && !t.isDeleted && String(t.id) === String(dec.txId));
        if (!tx) return;
        const sub = subs.find(s => String(s.id) === String(tx.linkedSubscriptionId || '')) || null;

        if (dec.action === 'defer') {
            const linkedLibIds = new Set(
                Array.isArray(tx.linkedLibranzas)
                    ? /* === FIX R92: DEFER LIBRANZA FEE_TX_ID === */ tx.linkedLibranzas.flatMap(l => [l.txId, l.intTxId, l.feeTxId].filter(Boolean).map(String))
                    : []
            );

            if (Array.isArray(tx.linkedLibranzas)) {
                tx.linkedLibranzas.forEach(l => {
                    if (l.pocketId && l.pocketAmt > 0 && (typeof revertPocketPrincipalDeposit === 'function' || typeof adjustPocketBalance === 'function')) {
                        if (typeof revertPocketPrincipalDeposit === 'function') revertPocketPrincipalDeposit(l.pocketId, l.pocketAmt);
                        else adjustPocketBalance(l.pocketId, -l.pocketAmt);
                    } else if (l.targetTxId && l.quoteStep > 0) {
                        const targetTx = financeData.transactions.find(t => String(t.id) === String(l.targetTxId));
                        if (targetTx) targetTx.paidInstallments = Math.max(0, round2((targetTx.paidInstallments || 0) - l.quoteStep));
                    } else if (l.debtId && l.quoteStep > 0) {
                        const debtAcc = (financeData.customAccounts || []).find(a => a.id === l.debtId);
                        if (debtAcc) debtAcc.debtPaidQuotes = Math.max(0, round2((debtAcc.debtPaidQuotes || 0) - l.quoteStep));
                    }
                });
            }

            if (getAccountObj(tx.account).category === 'pocket' && !linkedLibIds.has(String(tx.id))) {
                if (tx.type === 'income') {
                    const p = (financeData.pockets || []).find(x => String(x.id) === String(tx.account));
                    if (p) p.yields = Math.max(0, round2((p.yields || 0) - round2(tx.amount || 0)));
                } else if (tx.type === 'expense' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(tx.account, round2(tx.amount || 0));
                }
            }

            if (tx.linkedAssetId && tx.linkedObligationId && Array.isArray(financeData.fixedAssets)) {
                const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(tx.linkedAssetId));
                const refOb = refAsset?.annualObligations?.find(o => String(o.id) === String(tx.linkedObligationId));
                if (refAsset && refOb) {
                    const appliedAmt = round2(tx.assetExpenseApplied || tx.amount || 0);
                    refAsset.linkedExpenses = Math.max(0, round2((refAsset.linkedExpenses || 0) - appliedAmt));
                    if (Number(refOb.lastPaidYear) === Number(tx.assetObligationPaidYear)) {
                        refOb.lastPaidYear = null;
                    }
                }
            }

            const parentIdStr = String(tx.id);
            financeData.transactions = (financeData.transactions || []).filter(item =>
                String(item.id) !== parentIdStr &&
                String(item.parentId || '') !== parentIdStr &&
                !linkedLibIds.has(String(item.id))
            );

            if (sub) {
                const dueIso = String(tx.prevSubscriptionBillingDate || '');
                if (dueIso) {
                    sub.nextBillingDate = dueIso;
                    sub.autoPayDeferredIso = dueIso;
                } else if (typeof revertRecurringNextDate === 'function') {
                    revertRecurringNextDate(sub);
                    sub.autoPayDeferredIso = sub.nextBillingDate;
                }
                if (sub.lastPaidMonthId === tx.monthId) sub.lastPaidMonthId = '';
                if (sub.completedByEndDate) {
                    sub.status = 'active';
                    delete sub.completedByEndDate;
                }
            }

            deferredCount++;
            mutated = true;
            return;
        }

        // Acción: Confirmar (manteniendo el monto o aplicando el monto real editado)
        const oldAmt = round2(tx.amount || 0);
        const parsedNew = round2(Number(dec.newAmount) || 0);
        const finalAmt = parsedNew > 0 ? parsedNew : oldAmt;
        const diffAmt = round2(finalAmt - oldAmt);

        if (Math.abs(diffAmt) > 0) {
            if (!tx.budgetedAmount && oldAmt > 0) {
                tx.budgetedAmount = oldAmt;
            }
            tx.amount = finalAmt;

            if (tx.installments !== undefined) {
                tx.monthlyQuota = finalAmt;
                tx.totalWithInterest = finalAmt;
            }

            if (getAccountObj(tx.account).category === 'pocket') {
                if (tx.type === 'expense' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(tx.account, -diffAmt);
                } else if (tx.type === 'income') {
                    const p = (financeData.pockets || []).find(x => String(x.id) === String(tx.account));
                    if (p) p.yields = Math.max(0, round2((p.yields || 0) + diffAmt));
                }
            }

            if (tx.type === 'expense' && tx.linkedAssetId && tx.linkedObligationId && Array.isArray(financeData.fixedAssets)) {
                const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(tx.linkedAssetId));
                if (refAsset) {
                    refAsset.linkedExpenses = Math.max(0, round2((refAsset.linkedExpenses || 0) + diffAmt));
                    tx.assetExpenseApplied = finalAmt;
                }
            }

            if (tx.type === 'expense' && getAccountObj(tx.account).category === 'asset' && typeof calculateTransactionGmf === 'function') {
                const txEffDate = getTxEffectiveDateObj(tx, currentDate);
                const gmfEval = calculateTransactionGmf({
                    accountId: tx.account,
                    amount: finalAmt,
                    type: 'expense',
                    dateObj: txEffDate,
                    excludeTxId: tx.id
                });
                const nextGmf = round2(gmfEval?.gmfAmount || 0);
                const gmfIdx = (financeData.transactions || []).findIndex(ch =>
                    !ch.isDeleted && ch.isGmfTax && String(ch.parentId) === String(tx.id)
                );

                if (nextGmf > 0) {
                    if (gmfIdx !== -1) {
                        financeData.transactions[gmfIdx].amount = nextGmf;
                    } else {
                        const taxCat = (financeData.categories?.expense || []).find(c => /impuesto|bancari|financiero/i.test(c.name || ''));
                        financeData.transactions.push({
                            id: allocExtraId(txEffDate.getTime() + 777),
                            monthId: tx.monthId,
                            type: 'expense',
                            status: 'closed',
                            account: tx.account,
                            category: taxCat ? taxCat.name : 'Impuestos / 4x1000',
                            subcategory: '4x1000 (GMF)',
                            description: `4x1000 (GMF): ${stripLeadingEmoji(tx.description || 'Recurrente')}`,
                            amount: nextGmf,
                            date: tx.date,
                            isAdjustment: false,
                            isGmfTax: true,
                            parentId: tx.id
                        });
                    }
                } else if (gmfIdx !== -1) {
                    financeData.transactions.splice(gmfIdx, 1);
                }
            }

            adjustedCount++;
        }

        if (dec.updateSubscriptionAmount && sub && !sub.isPayrollAuto && finalAmt > 0) {
            const currCode = String(sub.currency || 'COP').toUpperCase();
            if (currCode === 'COP') {
                sub.amount = finalAmt;
            } else {
                const fx = currCode === 'USD'
                    ? (Number(financeData.exchangeRates?.USD) || 4150)
                    : (Number(financeData.exchangeRates?.EUR) || 4420);
                if (fx > 0) sub.amount = round2(finalAmt / fx);
            }
            if (sub.reserveInBudget && typeof syncRecurringToBudgetSubcat === 'function') {
                syncRecurringToBudgetSubcat(sub, { createSubcatIfMissing: false });
                tx.budgetedAmount = finalAmt;
            }
        }

        delete tx.needsAutoReview;
        tx.autoReviewedAt = Date.now();
        confirmedCount++;
        mutated = true;
    });

    (Array.isArray(dismissedHoldSubIds) ? dismissedHoldSubIds : []).forEach(subId => {
        const sub = subs.find(s => String(s.id) === String(subId));
        if (sub && sub.nextBillingDate) {
            sub.autoPayHoldDismissedIso = String(sub.nextBillingDate);
            mutated = true;
        }
    });

    if (mutated) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }

    return { ok: true, confirmedCount, adjustedCount, deferredCount };
};

globalThis.getPendingAutoRecurringReviews = getPendingAutoRecurringReviews;
globalThis.resolveAutoRecurringReviewBatch = resolveAutoRecurringReviewBatch;

// --- MOTOR PURO DE RECURRENTES <-> PRESUPUESTO (DOBLE VIA, CERO DOM) ---
const getRecurringAmountInCOP = (sub) => {
    if (!sub) return 0;
    const rawAmt = Math.max(0, round2(Number(sub.amount) || 0));
    const curr = String(sub.currency || 'COP').toUpperCase();
    if (curr === 'USD') {
        const rate = Number(financeData.exchangeRates?.USD) || 4150;
        return round2(rawAmt * rate);
    }
    if (curr === 'EUR') {
        const rate = Number(financeData.exchangeRates?.EUR) || 4420;
        return round2(rawAmt * rate);
    }
    return rawAmt;
};

const getRecurringMonthlyEquiv = (sub) => {
    if (!sub) return 0;
    const amtCop = getRecurringAmountInCOP(sub);
    const c = sub.cycle || 'monthly';
    if (c === 'annual') return round2(amtCop / 12);
    if (c === 'semiannual') return round2(amtCop / 6);
    if (c === 'quarterly') return round2(amtCop / 3);
    if (c === 'bimonthly') return round2(amtCop / 2);
    if (c === 'weekly') return round2((amtCop * 52) / 12);
    return amtCop;
};

const getRecurringCycleBudgetContribution = (sub, monthIndex = null) => {
    if (!sub || sub.status !== 'active') return 0;
    const amtCop = getRecurringAmountInCOP(sub);
    const c = sub.cycle || 'monthly';
    if (c === 'monthly') return amtCop;
    if (c === 'weekly') return round2(amtCop * 4);
    if (sub.prorateMode === 'billing_month') {
        if (monthIndex === null || !sub.nextBillingDate) return amtCop;
        const billingMonthIdx = Math.max(0, (parseInt(sub.nextBillingDate.split('-')[1], 10) || 1) - 1);
        const step = c === 'bimonthly' ? 2 : (c === 'quarterly' ? 3 : (c === 'semiannual' ? 6 : 12));
        return ((monthIndex - billingMonthIdx + 12) % step === 0) ? amtCop : 0;
    }
    return getRecurringMonthlyEquiv(sub);
};

const isRecurringExpiredAtDate = (sub, isoDateStr) => {
    if (!sub || !sub.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(String(sub.endDate))) return false;
    return Boolean(isoDateStr && String(isoDateStr) > String(sub.endDate));
};

const getRecurringLinkedToSubcat = (catName, subName = 'General', onlyActive = true, targetType = 'expense') => {
    if (!catName) return [];
    const targetSub = subName || 'General';
    const cleanTargetType = targetType === 'income' ? 'income' : 'expense';
    return (financeData.subscriptions || []).filter(s => {
        if (onlyActive && s.status !== 'active') return false;
        const sType = s.type === 'income' ? 'income' : 'expense';
        if (sType !== cleanTargetType) return false;
        if (onlyActive && s.nextBillingDate && isRecurringExpiredAtDate(s, s.nextBillingDate)) return false;
        const sCat = String(s.category || '').split('::')[0];
        const sSub = s.subcategory || (String(s.category || '').includes('::') ? String(s.category).split('::')[1] : 'General');
        return sCat === catName && sSub === targetSub;
    });
};

const isRecurringPaidInMonth = (sub, monthId) => {
    if (!sub || !monthId) return false;
    const txs = financeData.transactions || [];

    // 1. Vínculo directo por ID (respeta el ciclo cubierto incluso con monthStartDay > 1)
    const resolveCoveredMonth = (t) => {
        const prevIso = String(t.prevSubscriptionBillingDate || '');
        if (/^\d{4}-\d{2}-\d{2}$/.test(prevIso)) {
            const [py, pm, pd] = prevIso.split('-').map(Number);
            if (py && pm && pd && typeof getMonthId === 'function') {
                return getMonthId(new Date(py, pm - 1, pd, 12, 0, 0));
            }
            return prevIso.slice(0, 7);
        }
        return getTxMonthId(t);
    };

    const hasDirectLink = txs.some(t =>
        !t.isDeleted && isTxClosed(t) &&
        t.linkedSubscriptionId && String(t.linkedSubscriptionId) === String(sub.id) &&
        resolveCoveredMonth(t) === monthId
    );
    if (hasDirectLink) return true;

    // 2. Conciliación cruzada para ítems automáticos de Nómina y Prestaciones
    if (sub.isPayrollAuto) {
        const pk = String(sub.payrollKind || '');
        if ((pk === 'salary_m' || pk === 'salary_1q' || pk === 'salary_2q') && typeof getPayrollMonthStatus === 'function') {
            const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
            if (salCfg && Number(salCfg.basicSalary) > 0) {
                const pSt = getPayrollMonthStatus(monthId, salCfg);
                if (pSt && pSt.hasSalary) {
                    if (pk === 'salary_1q') return !!pSt.paid1Q;
                    if (pk === 'salary_2q') return !!pSt.paid2Q;
                    return !!pSt.paidMonthly;
                }
            }
        }
        if (sub.isPatrimonialOnly || pk === 'cesantias') {
            return txs.some(t => {
                if (t.isDeleted || !isTxClosed(t)) return false;
                const isCesTx = Boolean(t.isCesantiasFundDeposit || t.benefitType === 'cesantias' || t.benefitType === 'cesantias_prior_year');
                if (!isCesTx) return false;
                if (sub.causationYear && Number(t.benefitCausationYear) === Number(sub.causationYear)) return true;
                return getTxMonthId(t) === monthId;
            });
        }
        if (pk === 'intereses_ces') {
            return txs.some(t => {
                if (t.isDeleted || t.isAdjustment || t.type !== 'income' || !isTxClosed(t)) return false;
                const isIntTx = t.benefitType === 'intereses_cesantias' || t.benefitType === 'intereses_cesantias_prior_year' ||
                    (/cesant/i.test(t.category || '') && /interes|12%/i.test(`${t.subcategory || ''} ${t.description || ''}`));
                if (!isIntTx) return false;
                if (sub.causationYear && Number(t.benefitCausationYear) === Number(sub.causationYear)) return true;
                return getTxMonthId(t) === monthId;
            });
        }
        if (pk === 'prima_jun' || pk === 'prima_dec') {
            const targetYearStr = String(monthId).slice(0, 4);
            return txs.some(t => {
                if (t.isDeleted || t.isAdjustment || t.type !== 'income' || !isTxClosed(t)) return false;
                const mId = getTxMonthId(t);
                if (!String(mId).startsWith(targetYearStr)) return false;
                const mNum = parseInt(String(mId).split('-')[1], 10) || 1;
                const matchesSem = pk === 'prima_jun' ? mNum <= 6 : mNum >= 7;
                if (!matchesSem && mId !== monthId) return false;
                return t.benefitType === 'prima' || (/prima/i.test(stripLeadingEmoji(t.category || '')) && !/extralegal/i.test(t.description || ''));
            });
        }
    }

    if (sub.lastPaidMonthId === monthId) return true;

    // 3. Conciliación estándar para Gastos e Ingresos (incluye tramos divididos en Split y subcategoría General por nombre)
    const subType = sub.type === 'income' ? 'income' : 'expense';
    const sCat = String(sub.category || '').split('::')[0];
    const sSub = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General');
    const normSubName = typeof normalizeCategoryName === 'function'
        ? normalizeCategoryName(stripLeadingEmoji(sub.name || ''))
        : stripLeadingEmoji(sub.name || '').toLowerCase().trim();

    return txs.some(t => {
        if (t.isDeleted || t.isAdjustment || t.type !== subType || !isTxClosed(t) || getTxMonthId(t) !== monthId) return false;
        if (t.linkedSubscriptionId && String(t.linkedSubscriptionId) === String(sub.id) && resolveCoveredMonth(t) !== monthId) return false;
        if (subType === 'income' && ((typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) || (typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)))) return false;
        if (sCat && sSub !== 'General' && t.category === sCat && t.subcategory === sSub) return true;
        if (sCat && sSub === 'General' && t.category === sCat && (!t.subcategory || t.subcategory === 'General') && normSubName.length >= 3) {
            const normDesc = typeof normalizeCategoryName === 'function'
                ? normalizeCategoryName(stripLeadingEmoji(t.description || ''))
                : stripLeadingEmoji(t.description || '').toLowerCase();
            if (normDesc.includes(normSubName)) return true;
        }
        return false;
    });
};

const isRecurringDueInMonth = (sub, monthId) => {
    if (!sub || sub.status !== 'active' || !monthId) return false;
    const nextDate = String(sub.nextBillingDate || '');
    if (sub.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.endDate))) {
        if (nextDate && nextDate > String(sub.endDate)) return false;
        const [ey, em, ed] = String(sub.endDate).split('-').map(Number);
        if (ey && em && ed && typeof getMonthId === 'function') {
            if (getMonthId(new Date(ey, em - 1, ed, 12, 0, 0)) < monthId) return false;
        } else if (String(sub.endDate) < `${monthId}-01`) {
            return false;
        }
    }
    if (!nextDate) return true;
    if (/^\d{4}-\d{2}-\d{2}$/.test(nextDate) && typeof getMonthId === 'function') {
        const [ny, nm, nd] = nextDate.split('-').map(Number);
        if (ny && nm && nd) {
            return getMonthId(new Date(ny, nm - 1, nd, 12, 0, 0)) <= monthId;
        }
    }
    if (nextDate.startsWith(monthId)) return true;
    if (nextDate < `${monthId}-01`) return true;
    return false;
};

const revertRecurringNextDate = (sub) => {
    if (!sub || !sub.nextBillingDate) return;
    const [y, m, d] = String(sub.nextBillingDate).split('-').map(Number);
    if (!y || !m || !d) return;

    const maxBaseMonthDay = new Date(y, m, 0).getDate();
    const prevAnchor = parseInt(sub.anchorDay, 10) || 0;
    const desiredDay = (d === maxBaseMonthDay && prevAnchor > d) ? Math.min(31, prevAnchor) : d;

    const subClampedMonths = (monthsDelta) => {
        const probe = new Date(y, (m - 1) - monthsDelta, 1);
        const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
        return new Date(probe.getFullYear(), probe.getMonth(), Math.min(desiredDay, maxD));
    };

    let prevD = new Date(y, m - 1, d);
    if (sub.isPayrollAuto && /^salary_/.test(String(sub.payrollKind || '')) && typeof getResolvedSalaryPayDays === 'function') {
        const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null) || {};
        const probe = new Date(y, m - 2, 1);
        const rDays = getResolvedSalaryPayDays(salCfg, probe.getFullYear(), probe.getMonth());
        const targetDay = sub.payrollKind === 'salary_2q' ? (rDays[1] || rDays[0] || 30) : (rDays[0] || 15);
        prevD = new Date(probe.getFullYear(), probe.getMonth(), targetDay);
    } else if (sub.cycle === 'monthly') prevD = subClampedMonths(1);
    else if (sub.cycle === 'bimonthly') prevD = subClampedMonths(2);
    else if (sub.cycle === 'quarterly') prevD = subClampedMonths(3);
    else if (sub.cycle === 'semiannual') prevD = subClampedMonths(6);
    else if (sub.cycle === 'annual') {
        prevD = subClampedMonths(12);
        if (sub.isPayrollAuto && Number.isFinite(Number(sub.causationYear))) {
            sub.causationYear = Number(sub.causationYear) - 1;
        }
    } else if (sub.cycle === 'weekly') {
        prevD.setDate(prevD.getDate() - 7);
    }

    sub.nextBillingDate = prevD.toLocaleDateString('en-CA');
    sub.lastPaidMonthId = '';
    if (sub.completedByEndDate) {
        sub.status = 'active';
        delete sub.completedByEndDate;
    }
};

const syncRecurringToBudgetSubcat = (sub, { createSubcatIfMissing = false } = {}) => {
    if (!sub || !sub.category) return { synced: false, sharedCount: 0, totalRequired: 0 };
    const recType = sub.type === 'income' ? 'income' : 'expense';
    const catName = String(sub.category).split('::')[0];
    const subName = sub.subcategory || 'General';
    const catObj = (financeData.categories?.[recType] || []).find(c => c.name === catName);
    if (!catObj) return { synced: false, sharedCount: 0, totalRequired: 0 };
    if (subName === 'General') return { synced: false, sharedCount: 0, totalRequired: 0 };

    if (!Array.isArray(catObj.subcategories)) catObj.subcategories = [];
    let subObj = catObj.subcategories.find(s => s.name === subName);
    if (!subObj) {
        if (!createSubcatIfMissing) return { synced: false, sharedCount: 0, totalRequired: 0 };
        subObj = {
            name: subName,
            icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(subName, recType) : 'layers',
            limit: 0,
            isArchived: false,
            isFixed: true,
            frequency: 'monthly',
            startMonth: 0,
            rollover: 'none',
            isMonthly: false,
            months: []
        };
        catObj.subcategories.push(subObj);
    }

    const linkedActive = getRecurringLinkedToSubcat(catName, subName, true, recType);
    const reservedActive = linkedActive.filter(item => item.reserveInBudget);
    const sharedCount = linkedActive.length;
    let totalMonthlyRequired = 0;
    const perMonthReq = new Array(12).fill(0);
    let usesBillingMonthMode = false;

    reservedActive.forEach(item => {
        const amtCop = getRecurringAmountInCOP(item);
        const c = item.cycle || 'monthly';
        if (c !== 'monthly' && c !== 'weekly' && item.prorateMode === 'billing_month' && item.nextBillingDate) {
            usesBillingMonthMode = true;
            const startM = Math.max(0, (parseInt(item.nextBillingDate.split('-')[1], 10) || 1) - 1);
            const step = c === 'bimonthly' ? 2 : (c === 'quarterly' ? 3 : (c === 'semiannual' ? 6 : 12));
            for (let m = 0; m < 12; m++) {
                if ((m - startM + 12) % step === 0) perMonthReq[m] = round2(perMonthReq[m] + amtCop);
            }
            totalMonthlyRequired = round2(totalMonthlyRequired + getRecurringMonthlyEquiv(item));
        } else {
            const eq = getRecurringCycleBudgetContribution(item, null);
            totalMonthlyRequired = round2(totalMonthlyRequired + eq);
            for (let m = 0; m < 12; m++) perMonthReq[m] = round2(perMonthReq[m] + eq);
        }
    });

    if (reservedActive.length > 0) {
        subObj.isFixed = true;
        subObj._syncedFromRecurring = true;
        if (usesBillingMonthMode) {
            subObj.isMonthly = true;
            subObj.months = perMonthReq;
            subObj.limit = totalMonthlyRequired;
        } else {
            subObj.isMonthly = false;
            subObj.months = [];
            subObj.frequency = 'monthly';
            subObj.limit = totalMonthlyRequired;
        }
    } else if (!sub.reserveInBudget) {
        const ownContribution = getRecurringCycleBudgetContribution(sub, null);
        const wasSyncedLimit = Boolean(subObj._syncedFromRecurring)
            || (ownContribution > 0 && Math.abs(round2(subObj.limit || 0) - ownContribution) < 1);
        if (wasSyncedLimit) {
            subObj.limit = round2(sub._savedSubcatLimit || 0);
            subObj.isMonthly = false;
            subObj.months = [];
            delete subObj._syncedFromRecurring;
        }
    }

    return {
        synced: reservedActive.length > 0,
        sharedCount,
        totalRequired: totalMonthlyRequired,
        subcatLimit: subObj.limit || 0
    };
};

const unlinkOrDeleteRecurring = (sub, source = 'budget') => {
    if (!sub || !Array.isArray(financeData.subscriptions)) return 'noop';
    const subId = String(sub.id);

    const hasActiveAssetLink = Boolean(
        Array.isArray(financeData.fixedAssets) &&
        financeData.fixedAssets.some(a =>
            a.status === 'active' &&
            (String(a.id) === String(sub.linkedAssetId || '') ||
             (Array.isArray(a.annualObligations) && a.annualObligations.some(o => String(o.linkedSubscriptionId || '') === subId))) &&
            Array.isArray(a.annualObligations) &&
            a.annualObligations.some(o =>
                String(o.id) === String(sub.linkedObligationId || '') ||
                String(o.linkedSubscriptionId || '') === subId
            )
        )
    );

    const recType = sub.type === 'income' ? 'income' : 'expense';
    const cleanCat = String(sub.category || '').split('::')[0];
    const cleanSub = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General') || 'General';
    const catObj = (financeData.categories?.[recType] || []).find(c => c.name === cleanCat);
    const subcatExists = cleanSub !== 'General' && Boolean(catObj?.subcategories?.some(sc => sc.name === cleanSub && !sc.isArchived));
    const hasBudgetLink = Boolean(sub.reserveInBudget || subcatExists);

    if (source === 'budget') {
        if (hasActiveAssetLink) {
            sub.subcategory = 'General';
            sub.reserveInBudget = false;
            delete sub._savedSubcatLimit;
            return 'kept_for_asset';
        }
        financeData.subscriptions = financeData.subscriptions.filter(s => String(s.id) !== subId);
        if (Array.isArray(financeData.fixedAssets)) {
            financeData.fixedAssets.forEach(a => {
                (a.annualObligations || []).forEach(o => {
                    if (String(o.linkedSubscriptionId || '') === subId) o.linkedSubscriptionId = null;
                });
            });
        }
        return 'deleted';
    }

    if (source === 'asset') {
        if (hasBudgetLink) {
            delete sub.linkedAssetId;
            delete sub.linkedObligationId;
            delete sub.linkedPocketId;
            return 'kept_for_budget';
        }
        financeData.subscriptions = financeData.subscriptions.filter(s => String(s.id) !== subId);
        return 'deleted';
    }

    return 'noop';
};
globalThis.unlinkOrDeleteRecurring = unlinkOrDeleteRecurring;

const computeBudgetCommittedRecurring = (monthIndex, year) => {
    let fixedCommitted = 0;
    const mStartIso = (year && monthIndex !== null && monthIndex !== undefined)
        ? `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`
        : '';
    (financeData.subscriptions || []).filter(s => s.status === 'active' && s.type !== 'income').forEach(sub => {
        if (mStartIso && sub.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.endDate)) && String(sub.endDate) < mStartIso) return;
        fixedCommitted = round2(fixedCommitted + getRecurringCycleBudgetContribution(sub, monthIndex));
    });
    return fixedCommitted;
};



    const api = Object.freeze({
        getRecurringAmountInCOP,
        getRecurringMonthlyEquiv,
        getRecurringCycleBudgetContribution,
        isRecurringExpiredAtDate,
        getRecurringLinkedToSubcat,
        isRecurringPaidInMonth,
        isRecurringDueInMonth,
        revertRecurringNextDate,
        syncRecurringToBudgetSubcat,
        unlinkOrDeleteRecurring,
        computeBudgetCommittedRecurring,
        advanceRecurringDatePure,
        processAutoRecurringEntries,
        getPendingAutoRecurringReviews,
        resolveAutoRecurringReviewBatch
    });

    Object.assign(globalThis, api);
    globalThis.LumenRecurrentes = api;
})();