// ============================================================
// js/lumi-memory.js - INDICE TRANSACCIONAL MEMOIZADO, SCENARIO STACK Y PROCEDENCIA
// Arquitectura Local-First | 100% RAM volatil, 0 persistencia en disco
// ============================================================
(function () {
    'use strict';

    const r2 = (v) => (typeof round2 === 'function' ? round2(v) : Math.round((Number(v) || 0) * 100) / 100);
    const norm = (s) => (globalThis.LumiNlpCore?.normalizeText
        ? globalThis.LumiNlpCore.normalizeText(s)
        : String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim());
    const cleanLbl = (s) => (globalThis.LumiNlpCore?.cleanRawLabel
        ? globalThis.LumiNlpCore.cleanRawLabel(s)
        : (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(s) : String(s || '').trim()));

    const txMonth = (t) => (typeof getTxMonthId === 'function' ? getTxMonthId(t) : String(t?.monthId || t?.dateIso || '').slice(0, 7));
    const isRefund = (t) => Boolean(t && ((typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) || t.isRefund));
    const isComp = (t) => Boolean(t && t.isSharedTrip && t.paidBy === 'companion');

    let ledgerCache = { fingerprint: '', byMonth: new Map(), archivedYears: new Set(), merchantsMap: new Map(), totalActiveTxs: 0 };
    let snapshotCache = { fingerprint: '', dayKey: '', byMonth: new Map() };
    let insightProbeCache = { fingerprint: '', checkedTopics: new Set() };
    let scenarioStack = [];
    let scenarioSeq = 0;
    let lastProvenance = null;

    const computeDataFingerprint = (data) => {
        if (!data || typeof data !== 'object') return 'empty';
        const accs = Array.isArray(data.customAccounts) ? data.customAccounts : [];
        const txs = Array.isArray(data.transactions) ? data.transactions : [];
        const pks = Array.isArray(data.pockets) ? data.pockets : [];
        const expCats = Array.isArray(data.categories?.expense) ? data.categories.expense : [];

        let cfgHash = 17;
        for (let a = 0; a < accs.length; a++) {
            const acc = accs[a];
            if (!acc) continue;
            const rVal = Math.round((parseFloat(acc.rate || acc.debtRate || acc.remuneratedRateEA || 0) || 0) * 1000);
            const limVal = Math.round(Number(acc.creditLimit || acc.debtMonthlyPayment || 0) || 0);
            cfgHash = (cfgHash * 31 + String(acc.id || '').length + String(acc.name || '').length + rVal + (limVal % 999983)) % 1000000007;
        }
        for (let c = 0; c < expCats.length; c++) {
            const cat = expCats[c];
            if (!cat || cat.isArchived) continue;
            const cLim = Math.round(Number(cat.monthlyLimit || cat.limit || cat.pctOfIncome || 0) || 0);
            cfgHash = (cfgHash * 31 + cLim) % 1000000007;
        }

        let activeTxCount = 0;
        let rollingSum = 0;
        const consolYears = new Set();
        if (Array.isArray(data.archivedYears)) {
            for (let j = 0; j < data.archivedYears.length; j++) {
                const yn = parseInt(data.archivedYears[j], 10);
                if (yn >= 2000 && yn <= 2100) consolYears.add(yn);
            }
        }
        for (let i = 0; i < txs.length; i++) {
            const t = txs[i];
            if (!t || t.isDeleted) continue;
            activeTxCount++;
            rollingSum = (rollingSum + Math.round(Number(t.amount) || 0)) % 1000000007;
            if (t.isAdjustment && t.description) {
                const mArch = String(t.description).match(/^Saldo Consolidado Cierre\s+(20\d{2})\b/i);
                if (mArch) consolYears.add(parseInt(mArch[1], 10));
            }
        }
        const archTag = Array.from(consolYears).sort((a, b) => a - b).join(',');
        return `${accs.length}:${activeTxCount}:${rollingSum}:${cfgHash}:${pks.length}:${archTag}`;
    };

    const getMonthlyLedgerIndex = (data, fpOverride = null) => {
        const fp = fpOverride || computeDataFingerprint(data);
        if (ledgerCache.fingerprint === fp) return ledgerCache;

        const byMonth = new Map();
        const archivedYears = new Set();
        const merchantsMap = new Map();
        const txs = Array.isArray(data?.transactions) ? data.transactions : [];
        let totalActiveTxs = 0;

        if (Array.isArray(data?.archivedYears)) {
            data.archivedYears.forEach((y) => {
                const yn = parseInt(y, 10);
                if (yn >= 2000 && yn <= 2100) archivedYears.add(yn);
            });
        }

        const ensureBucket = (mId) => {
            let b = byMonth.get(mId);
            if (!b) {
                b = {
                    monthId: mId,
                    expenseRows: [],
                    refundRows: [],
                    byCatMap: new Map(),
                    rawExpenseTot: 0,
                    refundTot: 0,
                    totalNetExpense: 0,
                    sortedCategories: null
                };
                byMonth.set(mId, b);
            }
            return b;
        };

        for (let i = 0; i < txs.length; i++) {
            const t = txs[i];
            if (!t || t.isDeleted) continue;
            totalActiveTxs++;
            if (t.merchant) {
                const rawM = String(t.merchant).trim();
                const normM = norm(rawM);
                if (normM.length >= 3 && !merchantsMap.has(normM)) merchantsMap.set(normM, rawM);
            }

            if (t.isAdjustment) {
                if (t.description) {
                    const mArch = String(t.description).match(/^Saldo Consolidado Cierre\s+(20\d{2})\b/i);
                    if (mArch) archivedYears.add(parseInt(mArch[1], 10));
                }
                continue;
            }
            if (t.isTripIsolated || isComp(t) || t.status === 'pending') continue;
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) continue;

            const mId = txMonth(t);
            if (!mId || !/^\d{4}-\d{2}$/.test(mId)) continue;

            const amt = r2(t.amount);
            if (t.type === 'expense') {
                const b = ensureBucket(mId);
                const rawCat = String(t.category || 'Otros');
                const cleanCat = cleanLbl(rawCat);
                const normCat = norm(cleanCat);
                const tagList = Array.isArray(t.tags) ? t.tags.map((tg) => String(tg).toLowerCase().replace(/^#/, '')) : [];
                b.expenseRows.push({
                    id: t.id, amount: amt, rawCat, cleanCat, normCat,
                    accountId: String(t.account || ''), tags: tagList,
                    merchant: t.merchant || '', description: t.description || '',
                    dateIso: t.dateIso || ''
                });
                const cur = b.byCatMap.get(cleanCat) || { rawName: rawCat, cleanName: cleanCat, spent: 0, count: 0 };
                cur.spent = r2(cur.spent + amt);
                cur.count += 1;
                b.byCatMap.set(cleanCat, cur);
                b.rawExpenseTot = r2(b.rawExpenseTot + amt);
            } else if (isRefund(t)) {
                const b = ensureBucket(mId);
                const refCatClean = t.refundCategory ? cleanLbl(t.refundCategory) : '';
                b.refundRows.push({
                    amount: amt,
                    refCatClean,
                    refCatNorm: refCatClean ? norm(refCatClean) : '',
                    accountId: String(t.account || '')
                });
                b.refundTot = r2(b.refundTot + amt);
                if (refCatClean && b.byCatMap.has(refCatClean)) {
                    const cur = b.byCatMap.get(refCatClean);
                    cur.spent = Math.max(0, r2(cur.spent - amt));
                }
            }
        }

        byMonth.forEach((b) => {
            b.totalNetExpense = Math.max(0, r2(b.rawExpenseTot - b.refundTot));
            b.sortedCategories = Array.from(b.byCatMap.values())
                .filter((x) => x.spent > 0)
                .sort((a, bItem) => bItem.spent - a.spent);
        });

        ledgerCache = { fingerprint: fp, byMonth, archivedYears, merchantsMap, totalActiveTxs };
        return ledgerCache;
    };

    const getMonthlyExpenseBreakdown = (data, targetMonthId, fpOverride = null, exclusions = null) => {
        const idx = getMonthlyLedgerIndex(data, fpOverride);
        const bucket = idx.byMonth.get(targetMonthId);
        if (!bucket) {
            return { totalNet: 0, items: [], excludedAmount: 0, excludedCount: 0 };
        }

        const hasExcl = Boolean(
            exclusions && (
                (exclusions.categories && exclusions.categories.length > 0) ||
                (exclusions.accounts && exclusions.accounts.length > 0) ||
                (exclusions.tags && exclusions.tags.length > 0)
            )
        );

        if (!hasExcl) {
            return {
                totalNet: bucket.totalNetExpense,
                items: bucket.sortedCategories,
                excludedAmount: 0,
                excludedCount: 0
            };
        }

        const exclCatSet = new Set((exclusions.categories || []).map((c) => norm(c.cleanName || c.name)));
        const exclAccSet = new Set((exclusions.accounts || []).map((a) => String(a.id)));
        const exclTagSet = new Set((exclusions.tags || []).map((t) => String(t).toLowerCase()));

        const byCat = new Map();
        let rawTot = 0;
        let excludedAmount = 0;
        let excludedCount = 0;

        for (let i = 0; i < bucket.expenseRows.length; i++) {
            const row = bucket.expenseRows[i];
            const isExcluded =
                (exclCatSet.size > 0 && exclCatSet.has(row.normCat)) ||
                (exclAccSet.size > 0 && exclAccSet.has(row.accountId)) ||
                (exclTagSet.size > 0 && row.tags.some((tg) => exclTagSet.has(tg)));

            if (isExcluded) {
                excludedAmount = r2(excludedAmount + row.amount);
                excludedCount++;
                continue;
            }
            const cur = byCat.get(row.cleanCat) || { rawName: row.rawCat, cleanName: row.cleanCat, spent: 0, count: 0 };
            cur.spent = r2(cur.spent + row.amount);
            cur.count += 1;
            byCat.set(row.cleanCat, cur);
            rawTot = r2(rawTot + row.amount);
        }

        let refundTot = 0;
        for (let j = 0; j < bucket.refundRows.length; j++) {
            const rf = bucket.refundRows[j];
            if (exclCatSet.size > 0 && rf.refCatNorm && exclCatSet.has(rf.refCatNorm)) continue;
            if (exclAccSet.size > 0 && exclAccSet.has(rf.accountId)) continue;
            refundTot = r2(refundTot + rf.amount);
            if (rf.refCatClean && byCat.has(rf.refCatClean)) {
                const cur = byCat.get(rf.refCatClean);
                cur.spent = Math.max(0, r2(cur.spent - rf.amount));
            }
        }

        return {
            totalNet: Math.max(0, r2(rawTot - refundTot)),
            items: Array.from(byCat.values()).filter((x) => x.spent > 0).sort((a, b) => b.spent - a.spent),
            excludedAmount,
            excludedCount
        };
    };

    // --- GESTOR DE ESCENARIOS ACUMULABLES EN RAM (BASE PARA FASE 3) ---
    const pushScenarioLayer = (layerSpec, appendToActive = false) => {
        if (!layerSpec || typeof layerSpec !== 'object') return null;
        const cleanLayer = {
            kind: String(layerSpec.kind || 'custom'),
            label: String(layerSpec.label || 'Ajuste hipotetico'),
            monthlyDelta: r2(layerSpec.monthlyDelta || 0),
            category: layerSpec.category ? String(layerSpec.category) : null,
            targetAccountId: layerSpec.targetAccountId ? String(layerSpec.targetAccountId) : null,
            horizonMonths: layerSpec.horizonMonths ? Math.max(1, Math.min(120, parseInt(layerSpec.horizonMonths, 10))) : null
        };

        if (appendToActive && scenarioStack.length > 0) {
            const active = scenarioStack[scenarioStack.length - 1];
            const nextLayers = [...active.layers, cleanLayer];
            const totalMonthlyDelta = r2(nextLayers.reduce((s, l) => s + r2(l.monthlyDelta), 0));
            const nextSc = {
                ...active,
                id: `sc_${++scenarioSeq}`,
                updatedAt: Date.now(),
                layers: nextLayers,
                totalMonthlyDelta,
                horizonMonths: cleanLayer.horizonMonths || active.horizonMonths || 12
            };
            scenarioStack.push(nextSc);
        } else {
            const newSc = {
                id: `sc_${++scenarioSeq}`,
                createdAt: Date.now(),
                updatedAt: Date.now(),
                monthId: String(layerSpec.monthId || ''),
                layers: [cleanLayer],
                totalMonthlyDelta: cleanLayer.monthlyDelta,
                horizonMonths: cleanLayer.horizonMonths || 12
            };
            scenarioStack.push(newSc);
        }
        if (scenarioStack.length > 8) scenarioStack.shift();
        return getActiveScenario();
    };

    const getActiveScenario = () => {
        if (scenarioStack.length === 0) return null;
        const top = scenarioStack[scenarioStack.length - 1];
        return { ...top, layers: top.layers.map((l) => ({ ...l })) };
    };

    const listScenarios = () => scenarioStack.map((s) => ({
        id: s.id,
        monthId: s.monthId,
        totalMonthlyDelta: s.totalMonthlyDelta,
        horizonMonths: s.horizonMonths,
        layerCount: s.layers.length,
        labels: s.layers.map((l) => l.label)
    }));

    const discardActiveScenario = () => {
        if (scenarioStack.length > 0) scenarioStack.pop();
        return getActiveScenario();
    };

    const clearScenarios = () => {
        scenarioStack.length = 0;
    };

    // --- REGISTRO DE PROCEDENCIA EPISTEMICA (SECCION 15) ---
    const recordProvenance = (meta) => {
        if (!meta || typeof meta !== 'object') return;
        lastProvenance = {
            intentId: String(meta.intentId || ''),
            title: String(meta.title || ''),
            epistemicClass: String(meta.epistemicClass || 'Datos reales registrados'),
            sourceFunctions: Array.isArray(meta.sourceFunctions) ? meta.sourceFunctions.slice(0, 6) : [],
            period: String(meta.period || ''),
            filters: Array.isArray(meta.filters) ? meta.filters.slice(0, 6) : [],
            exclusions: Array.isArray(meta.exclusions) ? meta.exclusions.slice(0, 6) : [],
            assumptions: Array.isArray(meta.assumptions) ? meta.assumptions.slice(0, 5) : [],
            limitations: Array.isArray(meta.limitations) ? meta.limitations.slice(0, 4) : [],
            computedAt: Date.now()
        };
    };

    const getLastProvenance = () => (lastProvenance ? {
        ...lastProvenance,
        sourceFunctions: [...lastProvenance.sourceFunctions],
        filters: [...lastProvenance.filters],
        exclusions: [...lastProvenance.exclusions],
        assumptions: [...lastProvenance.assumptions],
        limitations: [...lastProvenance.limitations]
    } : null);


    const getMerchantIndex = (data, fpOverride = null) => {
        return getMonthlyLedgerIndex(data, fpOverride).merchantsMap;
    };

    const getCachedSnapshot = (targetMonthId, data, fpOverride, refNow, computeFn) => {
        const mId = String(targetMonthId || '');
        if (typeof computeFn !== 'function') return null;
        const fp = fpOverride || computeDataFingerprint(data);
        const dt = refNow instanceof Date && !Number.isNaN(refNow.getTime()) ? refNow : new Date();
        const dayKey = `${dt.getFullYear()}-${dt.getMonth() + 1}-${dt.getDate()}`;
        if (snapshotCache.fingerprint !== fp || snapshotCache.dayKey !== dayKey) {
            snapshotCache = { fingerprint: fp, dayKey, byMonth: new Map() };
        }
        let cached = snapshotCache.byMonth.get(mId);
        if (!cached) {
            cached = computeFn(mId);
            if (cached && typeof cached === 'object') {
                snapshotCache.byMonth.set(mId, cached);
                if (snapshotCache.byMonth.size > 6) {
                    const firstKey = snapshotCache.byMonth.keys().next().value;
                    snapshotCache.byMonth.delete(firstKey);
                }
            }
        }
        if (!cached || typeof cached !== 'object') return cached;
        return { ...cached, bals: { ...(cached.bals || {}) } };
    };

    const hasCheckedInsightForFp = (topic, fp) => {
        if (insightProbeCache.fingerprint !== fp) {
            insightProbeCache = { fingerprint: fp, checkedTopics: new Set() };
            return false;
        }
        return insightProbeCache.checkedTopics.has(topic);
    };

    const markInsightCheckedForFp = (topic, fp) => {
        if (insightProbeCache.fingerprint !== fp) {
            insightProbeCache = { fingerprint: fp, checkedTopics: new Set() };
        }
        insightProbeCache.checkedTopics.add(topic);
    };

    const clearAll = () => {
        ledgerCache = { fingerprint: '', byMonth: new Map(), archivedYears: new Set(), merchantsMap: new Map(), totalActiveTxs: 0 };
        snapshotCache = { fingerprint: '', dayKey: '', byMonth: new Map() };
        insightProbeCache = { fingerprint: '', checkedTopics: new Set() };
        scenarioStack.length = 0;
        lastProvenance = null;
    };

    const api = Object.freeze({
        computeDataFingerprint,
        getMonthlyLedgerIndex,
        getMonthlyExpenseBreakdown,
        getMerchantIndex,
        getCachedSnapshot,
        hasCheckedInsightForFp,
        markInsightCheckedForFp,
        pushScenarioLayer,
        getActiveScenario,
        listScenarios,
        discardActiveScenario,
        clearScenarios,
        recordProvenance,
        getLastProvenance,
        clearAll
    });

    try {
        Object.defineProperty(globalThis, 'LumiMemoryCore', {
            value: api, writable: false, configurable: false, enumerable: true
        });
    } catch {
        globalThis.LumiMemoryCore = api;
    }
})();
