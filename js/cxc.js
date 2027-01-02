// ============================================================
// JS/CxC.JS — MOTOR PURO DE CUENTAS POR COBRAR (CxC_)
// Propósito único: causación en patrimonio, flujo real al cobrar,
// libro mayor FIFO/por tramo, puentes de tarjeta/crédito, castigos y recordatorios.
// ============================================================
(() => {
    'use strict';

// --- MOTOR PURO DE CUENTAS POR COBRAR (CxC_): CAUSACIÓN EN PATRIMONIO + FLUJO REAL AL COBRAR ---
const isCreditSaleTx = (t) => {
    if (!t || t.type !== 'income') return false;
    const accId = String(t.account || '');
    if (!accId.startsWith('CxC_') || accId === 'CxC_Gastos_Acompanante') return false;
    if (t.isRefund || t.refundCategory) return false;
    if (t.isCreditSale || t.isDeferredSale) return true;
    if (t.isAdjustment) return false;
    return true;
};

const getCreditSaleCategoryInfo = (t) => ({
    category: t?.category || t?.saleCategory || 'Otros Ingresos',
    subcategory: t?.subcategory || t?.saleSubcategory || 'General'
});

const isCxcLiquidDestination = (accountId) => {
    if (!accountId || String(accountId).startsWith('CxC_')) return false;
    const accObj = getAccountObj(accountId);
    return Boolean(accObj && (accObj.category === 'asset' || accObj.category === 'pocket'));
};

const getTransferRealizedAllocations = (t) => {
    if (!t || t.type !== 'transfer' || t.isDeleted || t.isAdjustment) return [];
    const totalRealized = round2(t.realizedIncomeAmt || 0);
    if (totalRealized <= 0) return [];
    if (Array.isArray(t.realizedAllocations) && t.realizedAllocations.length > 0) {
        const cleaned = t.realizedAllocations
            .map(a => ({
                saleTxId: a.saleTxId ?? null,
                amount: round2(a.amount || 0),
                category: a.category || t.realizedCategory || 'Otros Ingresos',
                subcategory: a.subcategory || t.realizedSubcategory || 'General'
            }))
            .filter(a => a.amount > 0);
        if (cleaned.length > 0) return cleaned;
    }
    return [{
        saleTxId: null,
        amount: totalRealized,
        category: t.realizedCategory || 'Otros Ingresos',
        subcategory: t.realizedSubcategory || 'General'
    }];
};

const isBridgeCreditTx = (t) => {
    if (!t) return false;
    if (t.type === 'transfer' && String(t.toAccount || '').startsWith('CxC_') && String(t.account || '') !== String(t.toAccount || '')) {
        const srcAcc = getAccountObj(t.account);
        if (srcAcc && isLiabilityCategory(srcAcc.category)) return true;
    }
    if (t.type === 'income' && String(t.account || '').startsWith('CxC_') && t.isBridgeCredit && t.linkedLiabilityId) {
        const srcAcc = getAccountObj(t.linkedLiabilityId);
        if (srcAcc && isLiabilityCategory(srcAcc.category)) return true;
    }
    return false;
};

const computeCxcLedgerState = (accountId, { excludeTxId = null } = {}) => {
    const accIdStr = String(accountId || '');
    const emptyRes = {
        tranches: [],
        openTranches: [],
        pendingSaleAmt: 0,
        pendingLoanAmt: 0,
        pendingBridgeAmt: 0,
        hasSaleHistory: false,
        hasSharedOrigin: accIdStr === 'CxC_Gastos_Acompanante',
        hasDirectLoanOrigin: false,
        hasBridgeOrigin: false,
        lastSaleCategory: '',
        lastSaleSubcategory: 'General',
        transferEffects: new Map()
    };
    if (!accIdStr.startsWith('CxC_')) return emptyRes;

    const relevantTxs = (financeData.transactions || [])
        .filter(t => {
            if (!t || t.isDeleted || !isTxClosed(t)) return false;
            if (t.isSharedTrip && t.paidBy === 'companion') return false;
            if (excludeTxId && String(t.id) === String(excludeTxId)) return false;
            return String(t.account) === accIdStr || String(t.toAccount) === accIdStr;
        })
        .sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));

    const tranches = [];
    const outflows = [];
    let hasSaleHistory = false;
    let hasSharedOrigin = accIdStr === 'CxC_Gastos_Acompanante';
    let hasDirectLoanOrigin = false;
    let hasBridgeOrigin = false;
    let lastSaleCategory = '';
    let lastSaleSubcategory = 'General';

    relevantTxs.forEach(t => {
        const amt = round2(t.amount || 0);
        if (amt <= 0) return;

        if (t.type === 'income' && String(t.account) === accIdStr) {
            if (isBridgeCreditTx(t)) {
                const srcAcc = getAccountObj(t.linkedLiabilityId);
                hasBridgeOrigin = true;
                tranches.push({
                    kind: 'loan',
                    subKind: 'bridge',
                    txId: t.id,
                    tx: t,
                    total: amt,
                    rem: amt,
                    category: '',
                    subcategory: '',
                    dueDate: String(t.cxcDueDate || t.dueDate || ''),
                    liabilityId: String(srcAcc.id || t.linkedLiabilityId),
                    liabilityName: stripLeadingEmoji(srcAcc.name || 'Crédito'),
                    liabilityCategory: srcAcc.category,
                    liabilityDebtType: srcAcc.debtType || 'fixed',
                    repaymentMode: t.cxcRepaymentMode || 'direct_to_lender',
                    waiveInterest: Boolean(srcAcc.category === 'credit_card' && t.cxcWaiveInterest)
                });
            } else if (isCreditSaleTx(t)) {
                const { category, subcategory } = getCreditSaleCategoryInfo(t);
                hasSaleHistory = true;
                lastSaleCategory = category;
                lastSaleSubcategory = subcategory;
                tranches.push({
                    kind: 'sale',
                    subKind: 'sale',
                    txId: t.id,
                    tx: t,
                    total: amt,
                    rem: amt,
                    category,
                    subcategory,
                    dueDate: String(t.cxcDueDate || t.dueDate || '')
                });
            } else {
                tranches.push({
                    kind: 'loan',
                    subKind: 'adjustment',
                    txId: t.id,
                    tx: t,
                    total: amt,
                    rem: amt,
                    category: '',
                    subcategory: '',
                    dueDate: String(t.cxcDueDate || t.dueDate || '')
                });
            }
        } else if (t.type === 'transfer' && String(t.toAccount) === accIdStr && String(t.account) !== accIdStr) {
            const srcAcc = getAccountObj(t.account);
            const isLiabilityOrigin = Boolean(srcAcc && isLiabilityCategory(srcAcc.category));
            const desc = String(t.description || '');
            const isShared = Boolean(t.parentId || /gasto compartido|parte de/i.test(desc));

            if (isLiabilityOrigin && (t.isBridgeCredit || !isShared)) {
                hasBridgeOrigin = true;
                tranches.push({
                    kind: 'loan',
                    subKind: 'bridge',
                    txId: t.id,
                    tx: t,
                    total: amt,
                    rem: amt,
                    category: '',
                    subcategory: '',
                    dueDate: String(t.cxcDueDate || t.dueDate || ''),
                    liabilityId: String(srcAcc.id),
                    liabilityName: stripLeadingEmoji(srcAcc.name || 'Crédito'),
                    liabilityCategory: srcAcc.category,
                    liabilityDebtType: srcAcc.debtType || (srcAcc.category === 'credit_card' ? 'card' : 'fixed'),
                    repaymentMode: t.cxcRepaymentMode || (t.isBridgeCredit ? 'direct_to_lender' : 'via_me'),
                    waiveInterest: Boolean(srcAcc.category === 'credit_card' && t.cxcWaiveInterest)
                });
            } else {
                if (isShared) hasSharedOrigin = true;
                else hasDirectLoanOrigin = true;
                tranches.push({
                    kind: 'loan',
                    subKind: isShared ? 'shared' : 'loan',
                    txId: t.id,
                    tx: t,
                    total: amt,
                    rem: amt,
                    category: '',
                    subcategory: '',
                    dueDate: String(t.cxcDueDate || t.dueDate || ''),
                    ...(isLiabilityOrigin ? {
                        liabilityId: String(srcAcc.id),
                        liabilityName: stripLeadingEmoji(srcAcc.name || 'Tarjeta'),
                        liabilityCategory: srcAcc.category,
                        liabilityDebtType: srcAcc.debtType || (srcAcc.category === 'credit_card' ? 'card' : 'fixed'),
                        repaymentMode: t.cxcRepaymentMode || 'via_me',
                        waiveInterest: Boolean(srcAcc.category === 'credit_card' && t.cxcWaiveInterest)
                    } : {})
                });
            }
        } else if (t.type === 'expense' && String(t.account) === accIdStr) {
            outflows.push({ kind: 'writeoff', tx: t, amount: amt });
        } else if (t.type === 'transfer' && String(t.account) === accIdStr && t.toAccount && String(t.toAccount) !== accIdStr) {
            outflows.push({ kind: 'collection', tx: t, amount: amt });
        }
    });

    const transferEffects = new Map();

    const consumeTranches = (amountToConsume, targetTxId = null, targetLiabilityId = null) => {
        let remToTake = round2(amountToConsume);
        const rawSaleHits = [];

        const takeFrom = (tr) => {
            if (remToTake <= 0 || tr.rem <= 0) return;
            const taken = round2(Math.min(tr.rem, remToTake));
            if (taken <= 0) return;
            tr.rem = round2(tr.rem - taken);
            remToTake = round2(remToTake - taken);
            if (tr.kind === 'sale') {
                rawSaleHits.push({
                    saleTxId: tr.txId,
                    amount: taken,
                    category: tr.category || 'Otros Ingresos',
                    subcategory: tr.subcategory || 'General'
                });
            }
        };

        if (targetTxId !== null && targetTxId !== undefined && targetTxId !== '') {
            const preferred = tranches.find(tr => String(tr.txId) === String(targetTxId) && tr.rem > 0);
            if (preferred) takeFrom(preferred);
        }
        if (remToTake > 0 && targetLiabilityId) {
            tranches.forEach(tr => {
                if (remToTake > 0 && tr.rem > 0 && String(tr.liabilityId || '') === String(targetLiabilityId)) {
                    takeFrom(tr);
                }
            });
        }
        for (const tr of tranches) {
            if (remToTake <= 0) break;
            takeFrom(tr);
        }

        const mergedMap = new Map();
        rawSaleHits.forEach(hit => {
            const key = `${hit.category}::${hit.subcategory}`;
            const prev = mergedMap.get(key);
            if (prev) {
                prev.amount = round2(prev.amount + hit.amount);
                if (String(prev.saleTxId) !== String(hit.saleTxId)) prev.saleTxId = null;
            } else {
                mergedMap.set(key, { ...hit });
            }
        });

        const allocations = Array.from(mergedMap.values()).filter(a => a.amount > 0);
        const realizedIncomeAmt = round2(allocations.reduce((s, a) => s + a.amount, 0));
        const dominant = [...allocations].sort((a, b) => b.amount - a.amount)[0] || null;

        return {
            realizedIncomeAmt,
            realizedCategory: dominant ? dominant.category : '',
            realizedSubcategory: dominant ? dominant.subcategory : '',
            realizedAllocations: allocations
        };
    };

    outflows.forEach(out => {
        const toAccObj = out.tx?.toAccount ? getAccountObj(out.tx.toAccount) : null;
        const targetLiab = (toAccObj && isLiabilityCategory(toAccObj.category)) ? String(toAccObj.id) : null;
        const allocTxHit = Array.isArray(out.tx?.allocatedItems)
            ? out.tx.allocatedItems.find(a => a.kind === 'cc_tx' && a.txId)?.txId
            : null;
        const res = consumeTranches(out.amount, out.tx?.targetCxcTxId || allocTxHit || null, targetLiab);
        if (out.kind === 'collection' && !out.tx.isAdjustment && isCxcLiquidDestination(out.tx.toAccount) && res.realizedIncomeAmt > 0) {
            transferEffects.set(String(out.tx.id), res);
        } else {
            transferEffects.set(String(out.tx.id), {
                realizedIncomeAmt: 0,
                realizedCategory: '',
                realizedSubcategory: '',
                realizedAllocations: []
            });
        }
    });

    const openTranches = tranches.filter(tr => tr.rem > 0.005);
    const pendingSaleAmt = round2(openTranches.filter(tr => tr.kind === 'sale').reduce((s, tr) => s + tr.rem, 0));
    const pendingLoanAmt = round2(openTranches.filter(tr => tr.kind === 'loan').reduce((s, tr) => s + tr.rem, 0));
    const pendingBridgeAmt = round2(openTranches.filter(tr => tr.subKind === 'bridge' || tr.liabilityId).reduce((s, tr) => s + tr.rem, 0));

    return {
        tranches,
        openTranches,
        pendingSaleAmt,
        pendingLoanAmt,
        pendingBridgeAmt,
        hasSaleHistory,
        hasSharedOrigin,
        hasDirectLoanOrigin,
        hasBridgeOrigin,
        lastSaleCategory,
        lastSaleSubcategory,
        transferEffects
    };
};

const previewCxcCollectionAllocation = (accountId, collectionAmount, toAccountId = '', { excludeTxId = null, targetCxcTxId = null } = {}) => {
    const cleanAmt = Math.max(0, round2(collectionAmount || 0));
    const isLiquid = !toAccountId || isCxcLiquidDestination(toAccountId);
    if (!String(accountId || '').startsWith('CxC_') || String(accountId) === 'CxC_Gastos_Acompanante' || cleanAmt <= 0 || !isLiquid) {
        return {
            realizedIncomeAmt: 0,
            realizedCategory: '',
            realizedSubcategory: '',
            realizedAllocations: [],
            loanRecoveredAmt: cleanAmt,
            isLiquidDestination: isLiquid
        };
    }

    const ledger = computeCxcLedgerState(accountId, { excludeTxId });
    const simOpen = ledger.openTranches.map(tr => ({ ...tr }));
    let rem = cleanAmt;
    const rawHits = [];

    const consumeSim = (tr) => {
        if (rem <= 0 || tr.rem <= 0) return;
        const taken = round2(Math.min(tr.rem, rem));
        tr.rem = round2(tr.rem - taken);
        rem = round2(rem - taken);
        if (tr.kind === 'sale') {
            rawHits.push({
                saleTxId: tr.txId,
                amount: taken,
                category: tr.category || 'Otros Ingresos',
                subcategory: tr.subcategory || 'General'
            });
        }
    };

    if (targetCxcTxId) {
        const pref = simOpen.find(tr => String(tr.txId) === String(targetCxcTxId) && tr.rem > 0);
        if (pref) consumeSim(pref);
    }
    simOpen.forEach(consumeSim);

    const mergedMap = new Map();
    rawHits.forEach(hit => {
        const key = `${hit.category}::${hit.subcategory}`;
        const prev = mergedMap.get(key);
        if (prev) {
            prev.amount = round2(prev.amount + hit.amount);
            if (String(prev.saleTxId) !== String(hit.saleTxId)) prev.saleTxId = null;
        } else {
            mergedMap.set(key, { ...hit });
        }
    });

    const realizedAllocations = Array.from(mergedMap.values()).filter(a => a.amount > 0);
    const realizedIncomeAmt = round2(realizedAllocations.reduce((s, a) => s + a.amount, 0));
    const dominant = [...realizedAllocations].sort((a, b) => b.amount - a.amount)[0] || null;

    return {
        realizedIncomeAmt,
        realizedCategory: dominant ? dominant.category : '',
        realizedSubcategory: dominant ? dominant.subcategory : '',
        realizedAllocations,
        loanRecoveredAmt: Math.max(0, round2(cleanAmt - realizedIncomeAmt)),
        isLiquidDestination: true
    };
};

const syncCxcRealizedIncomes = (targetAccountId = null) => {
    if (!Array.isArray(financeData?.transactions)) return false;
    let changed = false;

    const cxcIds = new Set();
    if (targetAccountId && String(targetAccountId).startsWith('CxC_')) {
        cxcIds.add(String(targetAccountId));
    } else {
        (financeData.customAccounts || []).forEach(a => {
            if (String(a?.id || '').startsWith('CxC_')) cxcIds.add(String(a.id));
        });
        financeData.transactions.forEach(t => {
            if (String(t?.account || '').startsWith('CxC_')) cxcIds.add(String(t.account));
            if (String(t?.toAccount || '').startsWith('CxC_')) cxcIds.add(String(t.toAccount));
        });
    }

    // Limpiar metadatos obsoletos en transferencias que ya no salgan de una cuenta CxC_ o estén pendientes
    if (!targetAccountId) {
        financeData.transactions.forEach(t => {
            if (!t) return;
            const isActiveCxcTransfer = t.type === 'transfer' && !t.isDeleted && isTxClosed(t) && String(t.account || '').startsWith('CxC_') && isCxcLiquidDestination(t.toAccount);
            if (!isActiveCxcTransfer && (t.realizedIncomeAmt || t.realizedCategory || t.realizedSubcategory || t.realizedAllocations)) {
                if (!t.isDeleted) {
                    delete t.realizedIncomeAmt;
                    delete t.realizedCategory;
                    delete t.realizedSubcategory;
                    delete t.realizedAllocations;
                    changed = true;
                }
            }
        });
    }

    cxcIds.forEach(cxcId => {
        const state = computeCxcLedgerState(cxcId);
        financeData.transactions.forEach(t => {
            if (!t || t.isDeleted || t.type !== 'transfer' || String(t.account) !== cxcId) return;
            if (!isTxClosed(t) || t.isAdjustment || !isCxcLiquidDestination(t.toAccount)) {
                if (t.realizedIncomeAmt || t.realizedCategory || t.realizedSubcategory || t.realizedAllocations) {
                    delete t.realizedIncomeAmt;
                    delete t.realizedCategory;
                    delete t.realizedSubcategory;
                    delete t.realizedAllocations;
                    changed = true;
                }
                return;
            }

            const eff = state.transferEffects.get(String(t.id)) || {
                realizedIncomeAmt: 0,
                realizedCategory: '',
                realizedSubcategory: '',
                realizedAllocations: []
            };

            if (eff.realizedIncomeAmt > 0) {
                const prevAllocJson = JSON.stringify(t.realizedAllocations || []);
                const nextAllocJson = JSON.stringify(eff.realizedAllocations || []);
                if (
                    round2(t.realizedIncomeAmt || 0) !== eff.realizedIncomeAmt ||
                    (t.realizedCategory || '') !== eff.realizedCategory ||
                    (t.realizedSubcategory || '') !== eff.realizedSubcategory ||
                    prevAllocJson !== nextAllocJson
                ) {
                    t.realizedIncomeAmt = eff.realizedIncomeAmt;
                    t.realizedCategory = eff.realizedCategory;
                    t.realizedSubcategory = eff.realizedSubcategory;
                    t.realizedAllocations = eff.realizedAllocations;
                    changed = true;
                }
            } else if (t.realizedIncomeAmt || t.realizedCategory || t.realizedSubcategory || t.realizedAllocations) {
                t.realizedIncomeAmt = 0;
                delete t.realizedCategory;
                delete t.realizedSubcategory;
                delete t.realizedAllocations;
                changed = true;
            }
        });
    });

    return changed;
};

const evaluateCxcDueDateStatus = (dueDateStr, refDate = currentDate) => {
    const cleanStr = String(dueDateStr || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanStr)) {
        return { hasDueDate: false, dueDateStr: '', dueDateObj: null, diffDays: null, status: 'none', label: '', tone: 'muted' };
    }
    const [y, m, d] = cleanStr.split('-').map(Number);
    if (!y || !m || !d) {
        return { hasDueDate: false, dueDateStr: '', dueDateObj: null, diffDays: null, status: 'none', label: '', tone: 'muted' };
    }

    const dueClean = new Date(y, m - 1, d, 0, 0, 0, 0);
    const dueNoon = new Date(y, m - 1, d, 12, 0, 0, 0);
    const todayClean = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
    const diffDays = Math.round((dueClean.getTime() - todayClean.getTime()) / 86400000);

    if (diffDays < 0) {
        const absD = Math.abs(diffDays);
        return {
            hasDueDate: true,
            dueDateStr: cleanStr,
            dueDateObj: dueNoon,
            diffDays,
            status: 'overdue',
            tone: absD > 7 ? 'danger' : 'warn',
            label: absD === 1 ? 'Vencido hace 1 día' : `Vencido hace ${absD} días`
        };
    }
    if (diffDays === 0) {
        return {
            hasDueDate: true,
            dueDateStr: cleanStr,
            dueDateObj: dueNoon,
            diffDays: 0,
            status: 'today',
            tone: 'warn',
            label: 'Vence hoy'
        };
    }

    const shortM = getShortMonthLabel(dueNoon).toLowerCase();
    const yrSuffix = dueNoon.getFullYear() !== refDate.getFullYear() ? ` ${dueNoon.getFullYear()}` : '';
    return {
        hasDueDate: true,
        dueDateStr: cleanStr,
        dueDateObj: dueNoon,
        diffDays,
        status: diffDays <= 5 ? 'soon' : 'upcoming',
        tone: diffDays <= 3 ? 'accent' : 'muted',
        label: `Cobro est.: ${dueNoon.getDate()} ${shortM}${yrSuffix}`
    };
};

const getCxcBridgeQuotaSnapshot = (accountId, ledgerInput = null, refDate = currentDate) => {
    const ledger = ledgerInput || computeCxcLedgerState(accountId);
    const bridgeTranches = (ledger.openTranches || []).filter(tr => tr.rem > 0.005 && (tr.subKind === 'bridge' || tr.liabilityId));
    const emptyBridge = {
        hasActiveBridge: false,
        items: [],
        primaryLiabilityId: '',
        primaryLiabilityName: '',
        primaryLiabilityCategory: '',
        primaryDebtType: '',
        defaultRepaymentMode: 'via_me',
        anyWaiveInterest: false,
        nextPrincipalTotal: 0,
        nextDebtorInterestTotal: 0,
        nextBankInterestTotal: 0,
        suggestedCollectAmount: 0,
        nextDueDateStr: '',
        diffDaysToDue: null,
        isUrgentCreditRisk: false,
        installmentsProgressLabel: ''
    };
    if (bridgeTranches.length === 0) return emptyBridge;

    const todayClean = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
    const items = [];

    bridgeTranches.forEach(tr => {
        const liabAcc = getAccountObj(tr.liabilityId);
        if (!liabAcc || !isLiabilityCategory(liabAcc.category)) return;

        let nextPrincipal = tr.rem;
        let bankNextInterest = 0;
        let installments = Math.max(1, parseInt(tr.tx?.installments, 10) || 1);
        let paidInstallments = Math.max(0, parseInt(tr.tx?.paidInstallments, 10) || 0);
        let nextPayDateObj = null;
        let allocKind = 'cc_tx';

        if (liabAcc.category === 'credit_card') {
            const cardPend = getPendingCardPurchases(liabAcc.id, refDate).find(p => String(p.tx.id) === String(tr.txId));
            if (cardPend) {
                installments = cardPend.installments;
                paidInstallments = cardPend.paidInstallments;
                nextPrincipal = Math.min(tr.rem, cardPend.nextPrincipal);
                bankNextInterest = cardPend.nextInterest;
                nextPayDateObj = cardPend.nextPayDate;
            } else {
                const cyc = getCardActivePayCycle(liabAcc, refDate);
                nextPayDateObj = cyc?.activePayDate || null;
            }
        } else if (liabAcc.debtType === 'revolving' || tr.tx?.installments !== undefined) {
            const revPend = getPendingRevolvingPurchases(liabAcc.id, null, refDate).find(p => String(p.tx.id) === String(tr.txId));
            if (revPend) {
                installments = revPend.installments;
                paidInstallments = revPend.paidInstallments;
                nextPrincipal = Math.min(tr.rem, revPend.nextPrincipal);
                bankNextInterest = revPend.nextInterest;
                nextPayDateObj = revPend.nextPayDate;
            } else if (liabAcc.paymentDay) {
                const nextDue = getNextUnpaidLiabilityCycle(liabAcc, tr.rem, refDate, 5);
                nextPayDateObj = nextDue?.dueDate || null;
            }
        } else {
            allocKind = 'debt_quota';
            installments = Math.max(1, parseInt(liabAcc.debtTotalQuotes, 10) || 1);
            paidInstallments = Math.max(0, parseInt(liabAcc.debtPaidQuotes, 10) || 0);
            const snapM = computeBalancesUpTo(getMonthId(refDate));
            const liabBal = Math.max(tr.rem, round2(snapM.bals?.[liabAcc.id] || 0));
            const qInfo = getDebtMonthlyQuotaBreakdown(liabAcc, liabBal);
            const shareRatio = liabBal > 0 ? Math.min(1, tr.rem / liabBal) : 1;
            nextPrincipal = Math.min(tr.rem, round2((qInfo.basePrincipal || tr.rem) * shareRatio));
            bankNextInterest = round2(((qInfo.baseInterest || 0) + (qInfo.baseFixedFees || 0)) * shareRatio);
            const nextDue = getNextUnpaidLiabilityCycle(liabAcc, liabBal, refDate, 5);
            nextPayDateObj = nextDue?.dueDate || null;
        }

        const waiveInt = Boolean(liabAcc.category === 'credit_card' && tr.waiveInterest);
        const remInst = Math.max(1, installments - paidInstallments);
        if (waiveInt && remInst > 0) {
            nextPrincipal = remInst === 1 ? round2(tr.rem) : Math.min(tr.rem, round2(tr.rem / remInst));
        }
        const debtorNextInterest = waiveInt ? 0 : round2(bankNextInterest);
        const suggestedCollectTotal = round2(nextPrincipal + debtorNextInterest);

        let nextPayDateStr = '';
        let diffDaysToPay = null;
        if (nextPayDateObj && !Number.isNaN(nextPayDateObj.getTime())) {
            nextPayDateStr = toLocalIsoDateStr(nextPayDateObj);
            const payClean = new Date(nextPayDateObj.getFullYear(), nextPayDateObj.getMonth(), nextPayDateObj.getDate(), 0, 0, 0, 0);
            diffDaysToPay = Math.round((payClean.getTime() - todayClean.getTime()) / 86400000);
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(tr.dueDate || '')) {
            nextPayDateStr = tr.dueDate;
            const [dy, dm, dd] = tr.dueDate.split('-').map(Number);
            const payClean = new Date(dy, dm - 1, dd, 0, 0, 0, 0);
            diffDaysToPay = Math.round((payClean.getTime() - todayClean.getTime()) / 86400000);
        }

        items.push({
            txId: tr.txId,
            tx: tr.tx,
            allocKind,
            liabilityId: String(liabAcc.id),
            liabilityName: stripLeadingEmoji(liabAcc.name || 'Crédito'),
            liabilityCategory: liabAcc.category,
            debtType: liabAcc.debtType || (liabAcc.category === 'credit_card' ? 'card' : 'fixed'),
            repaymentMode: tr.repaymentMode || 'direct_to_lender',
            waiveInterest: waiveInt,
            installments,
            paidInstallments,
            remainingInstallments: Math.max(1, installments - paidInstallments),
            nextPeriod: Math.min(installments, paidInstallments + 1),
            remCapital: round2(tr.rem),
            nextPrincipal: round2(nextPrincipal),
            bankNextInterest: round2(bankNextInterest),
            debtorNextInterest,
            suggestedCollectTotal,
            nextPayDateObj,
            nextPayDateStr,
            diffDaysToPay
        });
    });

    if (items.length === 0) return emptyBridge;

    items.sort((a, b) => {
        const da = a.diffDaysToPay ?? 9999;
        const db = b.diffDaysToPay ?? 9999;
        return da - db || b.remCapital - a.remCapital;
    });

    const primary = items[0];
    const nextPrincipalTotal = round2(items.reduce((s, it) => s + it.nextPrincipal, 0));
    const nextDebtorInterestTotal = round2(items.reduce((s, it) => s + it.debtorNextInterest, 0));
    const nextBankInterestTotal = round2(items.reduce((s, it) => s + it.bankNextInterest, 0));
    const suggestedCollectAmount = round2(nextPrincipalTotal + nextDebtorInterestTotal);
    const earliestWithDue = items.find(it => it.nextPayDateStr) || primary;
    const isUrgentCreditRisk = items.some(it => it.repaymentMode === 'direct_to_lender' && it.diffDaysToPay !== null && it.diffDaysToPay <= 2);
    const installmentsProgressLabel = items.length === 1
        ? (primary.installments > 1 ? `Cuota ${primary.nextPeriod}/${primary.installments}` : '1 cuota')
        : `${items.length} cargos activos`;

    return {
        hasActiveBridge: true,
        items,
        primaryLiabilityId: primary.liabilityId,
        primaryLiabilityName: primary.liabilityName,
        primaryLiabilityCategory: primary.liabilityCategory,
        primaryDebtType: primary.debtType,
        defaultRepaymentMode: primary.repaymentMode,
        anyWaiveInterest: items.some(it => it.waiveInterest),
        nextPrincipalTotal,
        nextDebtorInterestTotal,
        nextBankInterestTotal,
        suggestedCollectAmount,
        nextDueDateStr: earliestWithDue.nextPayDateStr || '',
        diffDaysToDue: earliestWithDue.diffDaysToPay,
        isUrgentCreditRisk,
        installmentsProgressLabel
    };
};

const getCxcAccountSummary = (accountId, currBalance = null, refDate = currentDate) => {
    const acc = getAccountObj(accountId);
    const accIdStr = String(acc?.id || accountId || '');
    const cleanName = stripLeadingEmoji(acc?.name || accIdStr.replace(/^CxC_/, '').replace(/_/g, ' ')).replace(/^Me debe:\s*/i, '').trim();
    const isCompanion = accIdStr === 'CxC_Gastos_Acompanante';
    const ledger = computeCxcLedgerState(accIdStr);
    const bridgeInfo = getCxcBridgeQuotaSnapshot(accIdStr, ledger, refDate);

    const rawBal = currBalance !== null && currBalance !== undefined
        ? round2(currBalance)
        : round2(ledger.pendingSaleAmt + ledger.pendingLoanAmt);
    const balance = round2(rawBal);
    const pendingSaleAmt = balance > 0 ? Math.min(balance, ledger.pendingSaleAmt) : 0;
    const pendingLoanAmt = balance > 0 ? Math.max(0, round2(balance - pendingSaleAmt)) : 0;

    let originKind = 'loan';
    let primaryCategory = '';
    let primarySubcategory = 'General';
    let originSubtitle = 'Préstamo / Gasto compartido';

    const openSales = ledger.openTranches.filter(tr => tr.kind === 'sale');
    if (openSales.length > 0) {
        const catTotals = new Map();
        openSales.forEach(tr => {
            const key = tr.category || 'Otros Ingresos';
            catTotals.set(key, round2((catTotals.get(key) || 0) + tr.rem));
        });
        const topCat = [...catTotals.entries()].sort((a, b) => b[1] - a[1])[0];
        primaryCategory = topCat ? topCat[0] : (openSales[0].category || 'Otros Ingresos');
        const matchSub = openSales.find(tr => tr.category === primaryCategory);
        primarySubcategory = matchSub ? (matchSub.subcategory || 'General') : 'General';
    } else if (ledger.lastSaleCategory) {
        primaryCategory = ledger.lastSaleCategory;
        primarySubcategory = ledger.lastSaleSubcategory || 'General';
    }

    if (balance <= 0.01) {
        if (ledger.hasSaleHistory && !ledger.hasDirectLoanOrigin && !ledger.hasSharedOrigin && !ledger.hasBridgeOrigin) {
            originKind = 'sale';
            originSubtitle = `Al día | Venta (${stripLeadingEmoji(primaryCategory || 'Otros Ingresos')})`;
        } else {
            originSubtitle = 'Al día | Sin saldo pendiente';
        }
    } else if (pendingSaleAmt > 0.01 && pendingLoanAmt > 0.01) {
        originKind = 'mixed';
        originSubtitle = `Mixto | Venta ${formatCompact(pendingSaleAmt)} + Préstamo ${formatCompact(pendingLoanAmt)}`;
    } else if (pendingSaleAmt > 0.01) {
        originKind = 'sale';
        originSubtitle = `Venta al cobro | ${stripLeadingEmoji(primaryCategory || 'Otros Ingresos')}`;
    } else if (bridgeInfo.hasActiveBridge) {
        originKind = 'bridge';
        const prefix = bridgeInfo.primaryLiabilityCategory === 'credit_card'
            ? 'Tarjeta prestada'
            : (bridgeInfo.primaryDebtType === 'revolving' ? 'Cupo prestado' : 'Crédito a mi nombre');
        const modeTag = bridgeInfo.defaultRepaymentMode === 'direct_to_lender' ? 'Paga directo' : 'Me transfiere';
        const waiveTag = bridgeInfo.anyWaiveInterest ? ' - Solo capital' : '';
        originSubtitle = `${prefix} - ${bridgeInfo.primaryLiabilityName} (${bridgeInfo.installmentsProgressLabel} - ${modeTag}${waiveTag})`;
    } else {
        originKind = 'loan';
        const openLoans = (ledger.openTranches || []).filter(tr => tr.kind === 'loan' && tr.rem > 0.005);
        const openHasShared = openLoans.some(tr => tr.subKind === 'shared');
        const openHasDirectLoan = openLoans.some(tr => tr.subKind === 'loan');
        if (isCompanion || (openHasShared && !openHasDirectLoan)) {
            originSubtitle = 'Gasto compartido';
        } else if (openHasDirectLoan && !openHasShared) {
            originSubtitle = 'Préstamo de dinero propio';
        } else if (openHasShared && openHasDirectLoan) {
            originSubtitle = 'Préstamo / Gasto compartido';
        } else if (ledger.hasSharedOrigin && !ledger.hasDirectLoanOrigin) {
            originSubtitle = 'Gasto compartido';
        } else if (ledger.hasDirectLoanOrigin && !ledger.hasSharedOrigin) {
            originSubtitle = 'Préstamo de dinero propio';
        } else {
            originSubtitle = 'Préstamo / Gasto compartido';
        }
    }

    let resolvedDueStr = '';
    if (balance > 0.01) {
        const accDue = String(acc?.cxcDueDate || acc?.dueDate || '').trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(accDue)) {
            resolvedDueStr = accDue;
        } else if (bridgeInfo.hasActiveBridge && /^\d{4}-\d{2}-\d{2}$/.test(bridgeInfo.nextDueDateStr)) {
            resolvedDueStr = bridgeInfo.nextDueDateStr;
        } else {
            const trancheDues = ledger.openTranches
                .map(tr => tr.dueDate)
                .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d))
                .sort();
            if (trancheDues.length > 0) resolvedDueStr = trancheDues[0];
        }
    }

    const dueInfo = evaluateCxcDueDateStatus(resolvedDueStr, refDate);
    if (bridgeInfo.isUrgentCreditRisk && dueInfo.hasDueDate && dueInfo.diffDays !== null && dueInfo.diffDays >= 0 && dueInfo.diffDays <= 2) {
        dueInfo.tone = dueInfo.diffDays === 0 ? 'danger' : 'warn';
    }

    return {
        id: accIdStr,
        acc,
        name: cleanName,
        rawName: acc?.name || cleanName,
        isCompanion,
        balance,
        pendingSaleAmt,
        pendingLoanAmt,
        pendingBridgeAmt: Math.min(balance, ledger.pendingBridgeAmt || 0),
        originKind,
        originSubtitle,
        primaryCategory,
        primarySubcategory,
        dueDateStr: dueInfo.dueDateStr,
        dueInfo,
        bridgeInfo,
        openTranches: ledger.openTranches
    };
};

const getAllActiveReceivablesSummary = (currSnap = null, refDate = currentDate) => {
    const snap = currSnap || computeBalancesUpTo(getMonthId(refDate));
    const cxcAccounts = (financeData.customAccounts || []).filter(a => String(a?.id || '').startsWith('CxC_'));

    const allAccounts = cxcAccounts.map(acc => {
        const bal = round2(snap.bals?.[acc.id] || 0);
        return getCxcAccountSummary(acc.id, bal, refDate);
    });

    const items = allAccounts
        .filter(item => item.balance > 0.01)
        .sort((a, b) => {
            const rank = (it) => {
                if (it.dueInfo.status === 'overdue') return 0;
                if (it.dueInfo.status === 'today') return 1;
                if (it.bridgeInfo?.isUrgentCreditRisk) return 1.5;
                if (it.dueInfo.status === 'soon') return 2;
                if (it.dueInfo.hasDueDate) return 3;
                return 4;
            };
            const rDiff = rank(a) - rank(b);
            if (rDiff !== 0) return rDiff;
            if (a.dueInfo.hasDueDate && b.dueInfo.hasDueDate && a.dueInfo.diffDays !== b.dueInfo.diffDays) {
                return a.dueInfo.diffDays - b.dueInfo.diffDays;
            }
            return b.balance - a.balance;
        });

    const totalReceivable = round2(items.reduce((s, it) => s + it.balance, 0));
    const totalPendingSales = round2(items.reduce((s, it) => s + it.pendingSaleAmt, 0));
    const totalPendingLoans = round2(items.reduce((s, it) => s + it.pendingLoanAmt, 0));
    const totalPendingBridge = round2(items.reduce((s, it) => s + (it.pendingBridgeAmt || 0), 0));
    const activeCount = items.length;
    const overdueCount = items.filter(it => it.dueInfo.status === 'overdue').length;
    const dueTodayCount = items.filter(it => it.dueInfo.status === 'today').length;
    const dueSoonCount = items.filter(it => it.dueInfo.status === 'soon').length;
    const urgentCreditRiskCount = items.filter(it => it.bridgeInfo?.isUrgentCreditRisk).length;

    let statusHint = '';
    if (overdueCount > 0) {
        statusHint = overdueCount === 1 ? '1 vencido' : `${overdueCount} vencidos`;
    } else if (dueTodayCount > 0) {
        statusHint = dueTodayCount === 1 ? '1 vence hoy' : `${dueTodayCount} vencen hoy`;
    } else if (activeCount > 0) {
        statusHint = activeCount === 1 ? '1 pendiente' : `${activeCount} pendientes`;
    }

    return {
        totalReceivable,
        totalPendingSales,
        totalPendingLoans,
        totalPendingBridge,
        activeCount,
        overdueCount,
        dueTodayCount,
        dueSoonCount,
        urgentCreditRiskCount,
        statusHint,
        items,
        allAccounts
    };
};

const writeOffCxcAccount = (accountId, { amount = null, reason = '', dateObj = currentDate, skipSave = false } = {}) => {
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
    if (!acc || !String(acc.id).startsWith('CxC_')) {
        return { ok: false, reason: 'Cuenta por cobrar no encontrada.' };
    }

    const txDate = (dateObj instanceof Date && !Number.isNaN(dateObj.getTime())) ? dateObj : new Date();
    const snap = computeBalancesUpTo(getMonthId(txDate));
    const currBal = Math.max(0, round2(snap.bals?.[acc.id] || 0));
    const writeOffAmt = amount !== null && amount !== undefined
        ? Math.min(currBal, Math.max(0, round2(amount)))
        : currBal;

    if (writeOffAmt <= 0) {
        return { ok: false, reason: 'Esta cuenta no tiene saldo pendiente por condonar.' };
    }

    const usedIds = new Set((financeData.transactions || []).map(t => Number(t.id)));
    let nextId = txDate.getTime();
    while (usedIds.has(nextId)) nextId += 1;

    const cleanName = stripLeadingEmoji(acc.name);
    const cleanReason = String(reason || '').trim().slice(0, 120);
    const prevDue = String(acc.cxcDueDate || acc.dueDate || '');

    const writeOffTx = {
        id: nextId,
        monthId: getMonthId(txDate),
        type: 'expense',
        status: 'closed',
        account: acc.id,
        category: 'Otros Gastos',
        subcategory: 'General',
        description: cleanReason
            ? `Condonación / Incobrable (${cleanName}): ${cleanReason}`
            : `Saldo condonado / incobrable (${cleanName})`,
        amount: writeOffAmt,
        date: `${txDate.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
        isAdjustment: true,
        isCxcWriteOff: true,
        prevCxcDueDate: prevDue
    };

    if (writeOffAmt >= round2(currBal - 0.01)) {
        acc.cxcDueDate = '';
        delete acc.dueDate;
    }

    financeData.transactions.push(writeOffTx);
    syncCxcRealizedIncomes(acc.id);
    if (!skipSave) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }

    return { ok: true, tx: writeOffTx, remainingBalance: Math.max(0, round2(currBal - writeOffAmt)) };
};

const formatSmartCxcCop = (rawAmount) => {
    const absVal = Math.abs(round2(rawAmount || 0));
    const hasCents = Math.round((absVal % 1) * 100) !== 0;
    return `$${new Intl.NumberFormat('es-CO', {
        style: 'decimal',
        minimumFractionDigits: hasCents ? 2 : 0,
        maximumFractionDigits: hasCents ? 2 : 0
    }).format(absVal)}`;
};

const buildCxcReminderText = (accountId, currBalance = null, refDate = currentDate) => {
    const info = getCxcAccountSummary(accountId, currBalance, refDate);
    if (info.balance <= 0) return '';

    const contactName = String(info.name || '')
        .replace(/^me\s+debe\s*:\s*/i, '')
        .trim();
    const greetPrefix = contactName ? `Hola ${contactName}` : 'Hola';

    // Caso 1: Crédito puente (BNPL / Tarjeta / Préstamo prestado a un tercero)
    if (info.bridgeInfo?.hasActiveBridge && round2(info.pendingSaleAmt || 0) <= 0.01) {
        const b = info.bridgeInfo;
        const primaryItem = b.items[0];
        const targetAmt = b.suggestedCollectAmount > 0 ? b.suggestedCollectAmount : info.balance;
        const fmtQuota = formatSmartCxcCop(targetAmt);
        const entityLabel = b.primaryLiabilityName || 'el crédito';
        const isMultiQuota = primaryItem && primaryItem.installments > 1;
        const quotaDesc = isMultiQuota
            ? `la cuota ${primaryItem.nextPeriod}/${primaryItem.installments} de ${entityLabel} por ${fmtQuota}`
            : `el pago de ${entityLabel} por ${fmtQuota}`;

        let dueWhen = '';
        if (info.dueInfo.hasDueDate && info.dueInfo.dueDateObj) {
            const dFmt = info.dueInfo.dueDateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
            dueWhen = info.dueInfo.diffDays < 0
                ? ` que vencía el ${dFmt}`
                : (info.dueInfo.diffDays === 0
                    ? ' que vence hoy'
                    : (info.dueInfo.diffDays === 1 ? ' que vence mañana' : ` que vence el ${dFmt}`));
        }

        if (b.defaultRepaymentMode === 'direct_to_lender') {
            return `${greetPrefix}, ¿cómo vas? Te recuerdo ${quotaDesc}${dueWhen}. Avísame porfa cuando hagas el pago para registrarlo acá, gracias.`;
        }
        return `${greetPrefix}, ¿cómo vas? Te recuerdo ${quotaDesc}${dueWhen}. Avísame cuando puedas pasarla para hacer el pago a tiempo, gracias.`;
    }

    const formattedAmt = formatSmartCxcCop(info.balance);
    const latestOpen = info.openTranches[info.openTranches.length - 1]?.tx || null;
    const rawConcept = latestOpen ? stripLeadingEmoji(latestOpen.description || '').trim() : '';
    const isSystemGeneric = !rawConcept || /^(venta\s*\/\s*servicio\s*(por\s*cobrar|a\b)|pr[eé]stamo\s+a\b|compra\s+con\b|cupo\s+prestado|saldo\s+inicial)/i.test(rawConcept);
    let customNote = '';
    if (!isSystemGeneric) {
        customNote = rawConcept
            .replace(/^sobrante\s+50\/50\s+/i, '')
            .replace(/\s*\(compra\s+total:[^)]+\)\s*$/i, '')
            .replace(/\s*\(\+fianza[^)]+\)\s*$/i, '')
            .trim();
        if (customNote.toLowerCase() === contactName.toLowerCase()) customNote = '';
    }

    const isSale = round2(info.pendingSaleAmt || 0) > 0.01;
    let duePhrase = '';
    if (info.dueInfo.hasDueDate && info.dueInfo.dueDateObj) {
        const dFmt = info.dueInfo.dueDateObj.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
        if (isSale) {
            duePhrase = info.dueInfo.diffDays < 0
                ? ` que teníamos para el ${dFmt}`
                : (info.dueInfo.diffDays === 0
                    ? ' que teníamos para hoy'
                    : (info.dueInfo.diffDays === 1 ? ' que tenemos para mañana' : ` que tenemos para el ${dFmt}`));
        } else {
            duePhrase = info.dueInfo.diffDays < 0
                ? ` para el ${dFmt}`
                : (info.dueInfo.diffDays === 0
                    ? ' para hoy'
                    : (info.dueInfo.diffDays === 1 ? ' para mañana' : ` para el ${dFmt}`));
        }
    }

    if (isSale) {
        const subject = customNote
            ? `el pago pendiente de ${customNote} por ${formattedAmt}`
            : `el pago pendiente de ${formattedAmt}`;
        return `${greetPrefix}, ¿cómo estás? Te escribo por ${subject}${duePhrase}. Quedo pendiente, muchas gracias.`;
    }

    const loanSubject = customNote ? `${formattedAmt} de ${customNote}` : formattedAmt;
    return `${greetPrefix}, ¿cómo vas? Te recuerdo los ${loanSubject} que tenemos pendientes${duePhrase}. Avísame cuando puedas pasarlos, gracias.`;
};

globalThis.isCreditSaleTx = isCreditSaleTx;
globalThis.isBridgeCreditTx = isBridgeCreditTx;
globalThis.getCreditSaleCategoryInfo = getCreditSaleCategoryInfo;
globalThis.isCxcLiquidDestination = isCxcLiquidDestination;
globalThis.getTransferRealizedAllocations = getTransferRealizedAllocations;
globalThis.computeCxcLedgerState = computeCxcLedgerState;
globalThis.getCxcBridgeQuotaSnapshot = getCxcBridgeQuotaSnapshot;
globalThis.previewCxcCollectionAllocation = previewCxcCollectionAllocation;
globalThis.syncCxcRealizedIncomes = syncCxcRealizedIncomes;
globalThis.evaluateCxcDueDateStatus = evaluateCxcDueDateStatus;
globalThis.getCxcAccountSummary = getCxcAccountSummary;
globalThis.getAllActiveReceivablesSummary = getAllActiveReceivablesSummary;
globalThis.writeOffCxcAccount = writeOffCxcAccount;
globalThis.buildCxcReminderText = buildCxcReminderText;

if (!globalThis.LumenSecurity?.isVaultLocked?.()) {
    if (syncCxcRealizedIncomes()) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
}

    const api = Object.freeze({
        isCreditSaleTx,
        getCreditSaleCategoryInfo,
        isCxcLiquidDestination,
        getTransferRealizedAllocations,
        isBridgeCreditTx,
        computeCxcLedgerState,
        previewCxcCollectionAllocation,
        syncCxcRealizedIncomes,
        evaluateCxcDueDateStatus,
        getCxcBridgeQuotaSnapshot,
        getCxcAccountSummary,
        getAllActiveReceivablesSummary,
        writeOffCxcAccount,
        formatSmartCxcCop,
        buildCxcReminderText
    });

    Object.assign(globalThis, api);
    globalThis.LumenCxC = api;
})();
/* === BLOQUE 4: MOTOR PURO PRESTAMOS RAPIDOS (ME DEBEN | LE DEBO) === */
(() => {
    'use strict';

    const r2 = (n) => (typeof round2 === 'function' ? round2(n) : Math.round((Number(n) || 0) * 100) / 100);
    const isLocked = () => Boolean(globalThis.LumenSecurity?.isVaultLocked?.());

    const sanitizePersonName = (raw) => String(raw ?? '')
        .replace(/[<>]/g, '')
        .replace(/::/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 48);

    const sanitizeNote = (raw) => String(raw ?? '')
        .replace(/[<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 80);

    const buildSlug = (name) => sanitizePersonName(name)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9\s_-]/g, '')
        .trim()
        .replace(/\s+/g, '_')
        .slice(0, 36) || 'Persona';

    const buildQuickLoanAccountId = (direction, personName) => {
        const slug = buildSlug(personName);
        return direction === 'borrowed' ? `InformalDebt_${slug}` : `CxC_${slug}`;
    };

    const stripPrefixName = (rawName) => String(rawName || '')
        .replace(/^(?:Me\s+debe:|Le\s+debo:)\s*/i, '')
        .trim();

    const formatTxDateStamp = (dateObj) => {
        const d = dateObj instanceof Date && !Number.isNaN(dateObj.getTime()) ? dateObj : new Date();
        try {
            return `${d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
        } catch (_) {
            return d.toISOString().slice(0, 10);
        }
    };

    const resolveData = (dataOverride) => dataOverride || (typeof financeData !== 'undefined' ? financeData : null);

    const resolveMonthId = (d) => {
        if (typeof getMonthId === 'function') return getMonthId(d);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    };

    const allocId = (seedMs) => (typeof globalThis.allocUniqueTxId === 'function' ? globalThis.allocUniqueTxId(seedMs) : seedMs);

    const persist = (data) => {
        if (!data || isLocked() || data.isDemoMode) return false;
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('myFinances', JSON.stringify(data));
                return true;
            }
        } catch (_) {}
        return false;
    };

    const createQuickLoanEntry = (payload = {}, dataOverride = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const data = resolveData(dataOverride);
        if (!data || !Array.isArray(data.customAccounts) || !Array.isArray(data.transactions)) {
            return { ok: false, reason: 'Datos financieros no disponibles.' };
        }

        const direction = payload.direction === 'borrowed' ? 'borrowed' : 'lent';
        const personName = sanitizePersonName(payload.personName || '');
        const amount = r2(Number(payload.amount) || 0);
        const note = sanitizeNote(payload.note || '');
        const dueDate = /^\d{4}-\d{2}-\d{2}$/.test(String(payload.dueDate || '').trim())
            ? String(payload.dueDate).trim()
            : '';
        const affectBankToday = payload.affectBankToday !== false;
        const bankAccountId = String(payload.bankAccountId || '').trim();

        if (personName.length < 2) {
            return { ok: false, reason: 'Escribe el nombre de la persona (mínimo 2 letras).' };
        }
        if (amount <= 0) {
            return { ok: false, reason: 'Ingresa un monto mayor a $ 0.' };
        }

        if (affectBankToday) {
            const bankAcc = data.customAccounts.find((a) => a && !a.isArchived && String(a.id) === bankAccountId && !String(a.id).startsWith('CxC_'));
            if (!bankAcc) {
                return { ok: false, reason: 'Elige la cuenta donde entra o sale el dinero hoy.' };
            }
            if (direction === 'borrowed' && bankAcc.category !== 'asset') {
                return { ok: false, reason: 'Para "Le debo", elige una cuenta de efectivo, ahorro o billetera donde recibiste el dinero.' };
            }
            if (direction === 'lent' && bankAcc.category !== 'asset' && bankAcc.category !== 'credit_card') {
                return { ok: false, reason: 'Elige una cuenta bancaria, efectivo o tarjeta válida.' };
            }
        }

        const now = payload.nowDate instanceof Date && !Number.isNaN(payload.nowDate.getTime()) ? payload.nowDate : new Date();
        const mId = resolveMonthId(now);
        const txId = allocId(now.getTime());
        const dateStr = formatTxDateStamp(now);
        const accId = buildQuickLoanAccountId(direction, personName);

        let targetAcc = data.customAccounts.find((a) => a && String(a.id).toLowerCase() === accId.toLowerCase());

        if (direction === 'lent') {
            if (!targetAcc) {
                targetAcc = {
                    id: accId,
                    name: `Me debe: ${personName}`,
                    category: 'asset',
                    isDefault: false,
                    showWhenZero: false,
                    isLiquid: false,
                    excludeFromLiquidity: true,
                    cxcDueDate: dueDate,
                    isInformalLoan: true
                };
                data.customAccounts.push(targetAcc);
            } else {
                targetAcc.isArchived = false;
                targetAcc.isInformalLoan = true;
                if (dueDate) targetAcc.cxcDueDate = dueDate;
            }

            if (affectBankToday) {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'transfer',
                    status: 'closed',
                    account: bankAccountId,
                    toAccount: targetAcc.id,
                    description: note ? `Préstamo a ${personName} · ${note}` : `Préstamo a ${personName}`,
                    amount,
                    date: dateStr,
                    isAdjustment: false,
                    cxcDueDate: dueDate,
                    isInformalLoan: true
                });
            } else {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'income',
                    status: 'closed',
                    account: targetAcc.id,
                    description: note ? `Saldo inicial · ${note}` : `Saldo inicial (Me debe ${personName})`,
                    amount,
                    date: dateStr,
                    isAdjustment: true,
                    cxcDueDate: dueDate,
                    isInformalLoan: true
                });
            }
            if (!dataOverride && typeof syncCxcRealizedIncomes === 'function') {
                syncCxcRealizedIncomes(targetAcc.id);
            }
        } else {
            /* === AUDIT R90: INFORMAL LOAN & GMF === */
            const dueDay = dueDate ? Math.max(1, Math.min(31, parseInt(dueDate.slice(8, 10), 10) || 15)) : null;
            if (!targetAcc) {
                targetAcc = {
                    id: accId,
                    name: `Le debo: ${personName}`,
                    category: 'debt',
                    debtType: 'fixed',
                    isInformalLoan: true,
                    isDefault: false,
                    showWhenZero: false,
                    hasCreditLimit: false,
                    creditLimit: 0,
                    debtOriginal: amount,
                    debtTotalQuotes: 1,
                    debtPaidQuotes: 0,
                    debtRate: 0,
                    debtRateType: 'monthly',
                    debtMonthlyPayment: amount,
                    payrollDeduction: false,
                    cutoffDay: dueDay,
                    paymentDay: dueDay,
                    informalDueDate: dueDate,
                    notifRule: 'default'
                };
                data.customAccounts.push(targetAcc);
            } else {
                targetAcc.isArchived = false;
                targetAcc.isInformalLoan = true;
                targetAcc.debtOriginal = r2((Number(targetAcc.debtOriginal) || 0) + amount);
                targetAcc.debtMonthlyPayment = r2((Number(targetAcc.debtMonthlyPayment) || 0) + amount);
                if (dueDate) {
                    targetAcc.informalDueDate = dueDate;
                    targetAcc.cutoffDay = dueDay;
                    targetAcc.paymentDay = dueDay;
                }
            }

            if (affectBankToday) {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'transfer',
                    status: 'closed',
                    account: targetAcc.id,
                    toAccount: bankAccountId,
                    description: note ? `Préstamo de ${personName} · ${note}` : `Préstamo de ${personName}`,
                    amount,
                    date: dateStr,
                    isAdjustment: false,
                    isInformalLoan: true
                });
            } else {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'expense',
                    status: 'closed',
                    account: targetAcc.id,
                    description: note ? `Saldo inicial · ${note}` : `Saldo inicial (Le debo a ${personName})`,
                    amount,
                    date: dateStr,
                    isAdjustment: true,
                    isInformalLoan: true
                });
            }
        }

        if (!dataOverride) {
            if (typeof globalThis.ensureGmfTaxForClosedTx === 'function') {
                const createdMainTx = data.transactions.find((x) => x && String(x.id) === String(txId));
                if (createdMainTx) globalThis.ensureGmfTaxForClosedTx(createdMainTx, { dateObj: now });
            }
            persist(data);
        }
        return {
            ok: true,
            direction,
            accountId: targetAcc.id,
            personName,
            amount,
            affectBankToday,
            txId
        };
    };

    const settleQuickLoanEntry = (payload = {}, dataOverride = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const data = resolveData(dataOverride);
        if (!data || !Array.isArray(data.customAccounts) || !Array.isArray(data.transactions)) {
            return { ok: false, reason: 'Datos financieros no disponibles.' };
        }

        const accountId = String(payload.accountId || '').trim();
        const acc = data.customAccounts.find((a) => a && String(a.id) === accountId);
        if (!acc) return { ok: false, reason: 'Acuerdo no encontrado.' };

        const isLent = String(acc.id).startsWith('CxC_');
        const isBorrowed = acc.category === 'debt';
        if (!isLent && !isBorrowed) return { ok: false, reason: 'Cuenta no elegible para liquidación rápida.' };

        const amount = r2(Number(payload.amount) || 0);
        if (amount <= 0) return { ok: false, reason: 'Ingresa un abono mayor a $ 0.' };

        const affectBankToday = payload.affectBankToday !== false;
        const bankAccountId = String(payload.bankAccountId || '').trim();
        if (affectBankToday) {
            const bankAcc = data.customAccounts.find((a) => a && !a.isArchived && String(a.id) === bankAccountId && !String(a.id).startsWith('CxC_'));
            if (!bankAcc || (bankAcc.category !== 'asset' && bankAcc.category !== 'credit_card')) {
                return { ok: false, reason: 'Selecciona una cuenta válida para registrar el pago.' };
            }
        }

        const now = payload.nowDate instanceof Date && !Number.isNaN(payload.nowDate.getTime()) ? payload.nowDate : new Date();
        const mId = resolveMonthId(now);
        const txId = allocId(now.getTime());
        const dateStr = formatTxDateStamp(now);
        const personLabel = stripPrefixName(acc.name || acc.id);

        if (isLent) {
            if (affectBankToday) {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'transfer',
                    status: 'closed',
                    account: acc.id,
                    toAccount: bankAccountId,
                    description: `Cobro a ${personLabel}`,
                    amount,
                    date: dateStr,
                    isAdjustment: false,
                    isInformalLoan: true
                });
            } else {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'expense',
                    status: 'closed',
                    account: acc.id,
                    description: `Cierre sin movimiento bancario (${personLabel})`,
                    amount,
                    date: dateStr,
                    isAdjustment: true,
                    isInformalLoan: true
                });
            }
            if (!dataOverride && typeof syncCxcRealizedIncomes === 'function') {
                syncCxcRealizedIncomes(acc.id);
            }
        } else {
            if (affectBankToday) {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'transfer',
                    status: 'closed',
                    account: bankAccountId,
                    toAccount: acc.id,
                    description: `Abono a ${personLabel}`,
                    amount,
                    date: dateStr,
                    isAdjustment: false,
                    isInformalLoan: true
                });
            } else {
                data.transactions.push({
                    id: txId,
                    monthId: mId,
                    type: 'income',
                    status: 'closed',
                    account: acc.id,
                    description: `Cierre sin movimiento bancario (${personLabel})`,
                    amount,
                    date: dateStr,
                    isAdjustment: true,
                    isInformalLoan: true
                });
            }
        }

        if (!dataOverride) {
            if (typeof globalThis.ensureGmfTaxForClosedTx === 'function') {
                const createdMainTx = data.transactions.find((x) => x && String(x.id) === String(txId));
                if (createdMainTx) globalThis.ensureGmfTaxForClosedTx(createdMainTx, { dateObj: now });
            }
            persist(data);
        }
        return { ok: true, accountId: acc.id, amount, txId, direction: isLent ? 'lent' : 'borrowed' };
    };

    const getQuickLoansSnapshot = (balancesOverride = null, dataOverride = null) => {
        if (isLocked()) return { lent: [], borrowed: [], totalLent: 0, totalBorrowed: 0, netQuickLoans: 0 };
        const data = resolveData(dataOverride);
        if (!data || !Array.isArray(data.customAccounts)) {
            return { lent: [], borrowed: [], totalLent: 0, totalBorrowed: 0, netQuickLoans: 0 };
        }
        const bals = balancesOverride
            || (typeof currentBalances !== 'undefined' && currentBalances ? currentBalances : null)
            || (typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(resolveMonthId(new Date())).bals : {});

        const lent = [];
        const borrowed = [];

        data.customAccounts.forEach((acc) => {
            if (!acc || acc.isArchived) return;
            const idStr = String(acc.id || '');
            const bal = r2(Number(bals[idStr] || 0));
            if (bal <= 0.01) return;

            if (idStr.startsWith('CxC_') && idStr !== 'CxC_Gastos_Acompanante') {
                lent.push({
                    accountId: idStr,
                    personName: stripPrefixName(acc.name || idStr.replace(/^CxC_/, '').replace(/_/g, ' ')),
                    balance: bal,
                    dueDate: acc.cxcDueDate || '',
                    direction: 'lent'
                });
            } else if (acc.category === 'debt' && (acc.isInformalLoan || idStr.startsWith('InformalDebt_'))) {
                borrowed.push({
                    accountId: idStr,
                    personName: stripPrefixName(acc.name || idStr.replace(/^InformalDebt_/, '').replace(/_/g, ' ')),
                    balance: bal,
                    dueDate: acc.informalDueDate || '',
                    direction: 'borrowed'
                });
            }
        });

        lent.sort((a, b) => b.balance - a.balance);
        borrowed.sort((a, b) => b.balance - a.balance);
        const totalLent = r2(lent.reduce((s, it) => s + it.balance, 0));
        const totalBorrowed = r2(borrowed.reduce((s, it) => s + it.balance, 0));

        return {
            lent,
            borrowed,
            totalLent,
            totalBorrowed,
            netQuickLoans: r2(totalLent - totalBorrowed)
        };
    };

    globalThis.LumenQuickLoans = Object.freeze({
        sanitizePersonName,
        buildQuickLoanAccountId,
        createQuickLoanEntry,
        settleQuickLoanEntry,
        getQuickLoansSnapshot
    });
})();