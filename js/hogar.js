// ============================================================
// JS/HOGAR.JS — MOTOR PURO DE ESPACIO HOGAR / PAREJA
// Propósito único: configurar esquemas de reparto, calcular
// balances compartidos y ejecutar cierres mensuales DIAN-safe
// (100% local-first, cero DOM, Fail-Closed).
// ============================================================
(() => {
    'use strict';
    /* === AUDIT R90: HOGAR GMF === */
    const _pushHouseholdTxWithGmf = (targetData, txObj) => {
        targetData.transactions.push(txObj);
        if (
            txObj &&
            !txObj.isAdjustment &&
            (txObj.type === 'expense' || txObj.type === 'transfer') &&
            typeof financeData !== 'undefined' &&
            targetData === financeData &&
            typeof globalThis.ensureGmfTaxForClosedTx === 'function'
        ) {
            const txTs = Number(txObj.id);
            const refDt = (Number.isFinite(txTs) && txTs > 946684800000)
                ? new Date(txTs)
                : ((typeof currentDate !== 'undefined' && currentDate instanceof Date && !Number.isNaN(currentDate.getTime())) ? currentDate : new Date());
            globalThis.ensureGmfTaxForClosedTx(txObj, { dateObj: refDt });
        }
        return txObj;
    };


    const r2 = (n) => (typeof round2 === 'function' ? round2(n) : Math.round((Number(n) || 0) * 100) / 100);
    const isLocked = () => Boolean(globalThis.LumenSecurity?.isVaultLocked?.());

    const LUMEN_HOUSEHOLD_SCHEMES = Object.freeze([
        Object.freeze({
            id: 'split_50_50',
            label: 'Mitades iguales (50 / 50)',
            shortLabel: '50 / 50',
            desc: 'Cada persona asume exactamente la mitad de los gastos compartidos del mes.'
        }),
        Object.freeze({
            id: 'proportional_income',
            label: 'Proporcional al ingreso',
            shortLabel: 'Proporcional',
            desc: 'Cada uno aporta según su peso en el ingreso neto mensual del hogar.'
        }),
        Object.freeze({
            id: 'custom_pct',
            label: 'Porcentaje a medida',
            shortLabel: '% Fijo',
            desc: 'Defines el porcentaje exacto que asumes tú (ej. 60 % / 40 %).'
        }),
        Object.freeze({
            id: 'fixed_fund',
            label: 'Fondo común mensual',
            shortLabel: 'Fondo común',
            desc: 'Fijan una meta mensual del hogar y siguen el avance de aportes frente al presupuesto común.'
        }),
        Object.freeze({
            id: 'visibility_only',
            label: 'Solo visibilidad compartida',
            shortLabel: 'Visibilidad',
            desc: 'Consolida los gastos del hogar sin generar saldos de deuda entre ambos.'
        })
    ]);

    const VALID_SCHEMES = new Set(LUMEN_HOUSEHOLD_SCHEMES.map((s) => s.id));

    const cleanText = (raw, maxLen = 60) => String(raw ?? '')
        .replace(/[<>]/g, '')
        .replace(/::/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, maxLen);

    const resolveData = (dataOverride) => dataOverride || (typeof financeData !== 'undefined' ? financeData : null);

    const resolveMonthId = (d = null) => {
        const ref = d instanceof Date && !Number.isNaN(d.getTime()) ? d : new Date();
        if (typeof getMonthId === 'function') return getMonthId(ref);
        return `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, '0')}`;
    };

    const resolveTxMonthId = (t) => {
        if (typeof getTxMonthId === 'function') return getTxMonthId(t);
        return String(t?.monthId || '');
    };

    const formatTxDateStamp = (d = null) => {
        const dt = d instanceof Date && !Number.isNaN(d.getTime()) ? d : new Date();
        try {
            return `${dt.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${dt.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
        } catch (_) {
            return dt.toISOString().slice(0, 10);
        }
    };

    const allocId = (seedMs) => (typeof globalThis.allocUniqueTxId === 'function' ? globalThis.allocUniqueTxId(seedMs) : seedMs);

    const buildDefaultHouseholdConfig = () => ({
        active: false,
        name: 'Nuestro Hogar',
        myName: '',
        partnerName: '',
        scheme: 'split_50_50',
        mySharePct: 50,
        myMonthlyIncomeRef: 0,
        partnerMonthlyIncomeRef: 0,
        fundMonthlyTarget: 0,
        deviceMode: 'single_device',
        partnerEntries: [],
        settlements: []
    });

    const sanitizePartnerEntry = (raw, idx = 0) => {
        if (!raw || typeof raw !== 'object') return null;
        const amount = Math.max(0, r2(Number(raw.amount) || 0));
        if (amount <= 0) return null;
        const monthId = /^\d{4}-\d{2}$/.test(String(raw.monthId || '')) ? String(raw.monthId) : resolveMonthId();
        const hasCustomPct = raw.splitMyPct !== null && raw.splitMyPct !== undefined && raw.splitMyPct !== '';
        const rawPct = hasCustomPct ? Number(raw.splitMyPct) : NaN;
        return {
            id: cleanText(raw.id || '', 48).replace(/[^a-zA-Z0-9_-]/g, '') || `hp_${Date.now()}_${idx}`,
            monthId,
            amount,
            description: cleanText(raw.description || 'Gasto del hogar', 80) || 'Gasto del hogar',
            category: cleanText(raw.category || 'Vivienda y Servicios', 64) || 'Vivienda y Servicios',
            subcategory: cleanText(raw.subcategory || 'General', 64) || 'General',
            date: cleanText(raw.date || formatTxDateStamp(), 40),
            paidBy: 'partner',
            splitMyPct: (Number.isFinite(rawPct) && rawPct >= 0 && rawPct <= 100) ? r2(rawPct) : null,
            sourceSyncId: cleanText(raw.sourceSyncId || '', 64),
            createdAt: Number(raw.createdAt) || Date.now()
        };
    };

    const sanitizeSettlement = (raw, idx = 0) => {
        if (!raw || typeof raw !== 'object') return null;
        const amount = Math.max(0, r2(Number(raw.amount) || 0));
        if (amount <= 0) return null;
        const monthId = /^\d{4}-\d{2}$/.test(String(raw.monthId || '')) ? String(raw.monthId) : resolveMonthId();
        const from = raw.from === 'partner' ? 'partner' : 'me';
        const to = from === 'partner' ? 'me' : 'partner';
        return {
            id: cleanText(raw.id || '', 48).replace(/[^a-zA-Z0-9_-]/g, '') || `hs_${Date.now()}_${idx}`,
            monthId,
            amount,
            from,
            to,
            date: cleanText(raw.date || formatTxDateStamp(), 40),
            affectedBank: Boolean(raw.affectedBank),
            txId: raw.txId ? String(raw.txId).slice(0, 32) : '',
            createdAt: Number(raw.createdAt) || Date.now()
        };
    };

    const sanitizeHouseholdConfig = (raw) => {
        const base = buildDefaultHouseholdConfig();
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;
        const pctNum = Number(raw.mySharePct);
        return {
            active: Boolean(raw.active),
            name: cleanText(raw.name || base.name, 48) || base.name,
            myName: cleanText(raw.myName || '', 40),
            partnerName: cleanText(raw.partnerName || '', 40),
            scheme: VALID_SCHEMES.has(raw.scheme) ? raw.scheme : 'split_50_50',
            mySharePct: Number.isFinite(pctNum) ? Math.max(1, Math.min(99, r2(pctNum))) : 50,
            myMonthlyIncomeRef: Math.max(0, r2(Number(raw.myMonthlyIncomeRef) || 0)),
            partnerMonthlyIncomeRef: Math.max(0, r2(Number(raw.partnerMonthlyIncomeRef) || 0)),
            fundMonthlyTarget: Math.max(0, r2(Number(raw.fundMonthlyTarget) || 0)),
            deviceMode: raw.deviceMode === 'two_devices' ? 'two_devices' : 'single_device',
            partnerEntries: Array.isArray(raw.partnerEntries)
                ? raw.partnerEntries.map((e, i) => sanitizePartnerEntry(e, i)).filter(Boolean)
                : [],
            settlements: Array.isArray(raw.settlements)
                ? raw.settlements.map((s, i) => sanitizeSettlement(s, i)).filter(Boolean)
                : []
        };
    };

    const resolveEffectiveSplitPct = (cfg) => {
        const c = sanitizeHouseholdConfig(cfg);
        if (c.scheme === 'visibility_only') {
            return { myPct: 50, partnerPct: 50, generatesBalance: false };
        }
        if (c.scheme === 'proportional_income') {
            const sumInc = r2(c.myMonthlyIncomeRef + c.partnerMonthlyIncomeRef);
            if (sumInc > 0) {
                const myPct = Math.max(1, Math.min(99, r2((c.myMonthlyIncomeRef / sumInc) * 100)));
                return { myPct, partnerPct: r2(100 - myPct), generatesBalance: true };
            }
            return { myPct: 50, partnerPct: 50, generatesBalance: true };
        }
        if (c.scheme === 'custom_pct') {
            const myPct = Math.max(1, Math.min(99, r2(c.mySharePct || 50)));
            return { myPct, partnerPct: r2(100 - myPct), generatesBalance: true };
        }
        // split_50_50 y fixed_fund usan mySharePct si fue ajustado o 50/50
        const myPct = c.scheme === 'fixed_fund'
            ? Math.max(1, Math.min(99, r2(c.mySharePct || 50)))
            : 50;
        return { myPct, partnerPct: r2(100 - myPct), generatesBalance: true };
    };

    const detectMyNetMonthlyIncomeFromVault = () => {
        if (isLocked()) return 0;
        try {
            if (typeof localStorage !== 'undefined') {
                const rawSal = localStorage.getItem('myFinancesSalary');
                const salCfg = rawSal ? JSON.parse(rawSal) : null;
                if (salCfg && Number(salCfg.basicSalary) > 0) {
                    const calcFn = typeof calculateLaborMetrics === 'function'
                        ? calculateLaborMetrics
                        : (typeof globalThis.calculateLaborMetrics === 'function' ? globalThis.calculateLaborMetrics : null);
                    if (calcFn) {
                        const refDate = (typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date();
                        const metrics = calcFn(salCfg, refDate);
                        const netExact = r2(Number(metrics?.net ?? metrics?.grossNet ?? 0));
                        if (netExact > 0) return netExact;
                    }
                    return r2(Number(salCfg.basicSalary) * 0.92);
                }
            }
        } catch (_) {}
        return 0;
    };

    const getHouseholdConfig = (dataOverride = null) => {
        if (isLocked()) return buildDefaultHouseholdConfig();
        const data = resolveData(dataOverride);
        if (!data || typeof data !== 'object') return buildDefaultHouseholdConfig();
        return sanitizeHouseholdConfig(data.householdSpace);
    };

    const persistData = (data) => {
        if (!data || isLocked() || data.isDemoMode) return false;
        try {
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem('myFinances', JSON.stringify(data));
                return true;
            }
        } catch (_) {}
        return false;
    };

    const saveHouseholdConfig = (partialCfg = {}, dataOverride = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const data = resolveData(dataOverride);
        if (!data || typeof data !== 'object') return { ok: false, reason: 'Datos no disponibles.' };

        const current = sanitizeHouseholdConfig(data.householdSpace);
        const merged = sanitizeHouseholdConfig({
            ...current,
            ...partialCfg,
            partnerEntries: Array.isArray(partialCfg.partnerEntries) ? partialCfg.partnerEntries : current.partnerEntries,
            settlements: Array.isArray(partialCfg.settlements) ? partialCfg.settlements : current.settlements
        });

        if (merged.active && merged.partnerName.length < 2) {
            return { ok: false, reason: 'Escribe el nombre de tu pareja o compañero (mínimo 2 letras).' };
        }
        if (merged.active && merged.scheme === 'proportional_income' && (merged.myMonthlyIncomeRef <= 0 || merged.partnerMonthlyIncomeRef <= 0)) {
            return { ok: false, reason: 'Ingresa ambos ingresos de referencia para calcular el reparto proporcional.' };
        }
        if (merged.active && merged.scheme === 'fixed_fund' && merged.fundMonthlyTarget <= 0) {
            return { ok: false, reason: 'Define una meta mensual mayor a $ 0 para el fondo común.' };
        }

        data.householdSpace = merged;
        if (!dataOverride) persistData(data);
        return { ok: true, config: merged };
    };

    const recordHouseholdExpense = (payload = {}, dataOverride = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const data = resolveData(dataOverride);
        if (!data || !Array.isArray(data.transactions)) return { ok: false, reason: 'Datos no disponibles.' };

        const cfg = sanitizeHouseholdConfig(data.householdSpace);
        if (!cfg.active) return { ok: false, reason: 'Activa primero tu Espacio Hogar.' };

        const amount = r2(Number(payload.amount) || 0);
        const description = cleanText(payload.description || '', 80);
        const category = cleanText(payload.category || 'Vivienda y Servicios', 64) || 'Vivienda y Servicios';
        const subcategory = cleanText(payload.subcategory || 'General', 64) || 'General';
        const paidBy = payload.paidBy === 'partner' ? 'partner' : 'me';
        const isSurprise = Boolean(payload.isSurprise);
        const rawPct = payload.splitMyPct !== undefined && payload.splitMyPct !== null && payload.splitMyPct !== ''
            ? Number(payload.splitMyPct)
            : null;
        const splitMyPct = (rawPct !== null && Number.isFinite(rawPct) && rawPct >= 0 && rawPct <= 100) ? r2(rawPct) : null;

        if (amount <= 0) return { ok: false, reason: 'Ingresa un monto mayor a $ 0.' };
        if (description.length < 2) return { ok: false, reason: 'Escribe una descripción breve del gasto.' };

        const now = payload.nowDate instanceof Date && !Number.isNaN(payload.nowDate.getTime()) ? payload.nowDate : new Date();
        const mId = /^\d{4}-\d{2}$/.test(String(payload.monthId || '')) ? String(payload.monthId) : resolveMonthId(now);
        const dateStr = formatTxDateStamp(now);

        if (paidBy === 'me') {
            const accountId = String(payload.accountId || '').trim();
            const acc = (data.customAccounts || []).find((a) => a && !a.isArchived && String(a.id) === accountId && !String(a.id).startsWith('CxC_'));
            if (!acc || (acc.category !== 'asset' && acc.category !== 'credit_card')) {
                return { ok: false, reason: 'Elige la cuenta o tarjeta con la que pagaste.' };
            }
            const txId = allocId(now.getTime());
            _pushHouseholdTxWithGmf(data, {
                id: txId,
                monthId: mId,
                type: 'expense',
                status: 'closed',
                account: acc.id,
                category,
                subcategory,
                description,
                amount,
                date: dateStr,
                isAdjustment: false,
                householdShared: !isSurprise,
                householdPaidBy: 'me',
                householdSurprise: isSurprise,
                ...(splitMyPct !== null ? { householdSplitMyPct: splitMyPct } : {})
            });
            data.householdSpace = cfg;
            if (!dataOverride) persistData(data);
            return { ok: true, id: txId, paidBy: 'me', monthId: mId, amount, isSurprise };
        }

        // Pagado por la pareja: se guarda aislado en householdSpace.partnerEntries (cero alteracion de bancos personales)
        const entry = sanitizePartnerEntry({
            id: `hp_${now.getTime()}_${Math.floor(Math.random() * 900 + 100)}`,
            monthId: mId,
            amount,
            description,
            category,
            subcategory,
            date: dateStr,
            paidBy: 'partner',
            splitMyPct,
            createdAt: now.getTime()
        });
        cfg.partnerEntries.unshift(entry);
        data.householdSpace = cfg;
        if (!dataOverride) persistData(data);
        return { ok: true, id: entry.id, paidBy: 'partner', monthId: mId, amount, isSurprise: false };
    };

    const deletePartnerHouseholdEntry = (entryId, dataOverride = null) => {
        if (isLocked()) return { ok: false };
        const data = resolveData(dataOverride);
        if (!data || !data.householdSpace) return { ok: false };
        const cfg = sanitizeHouseholdConfig(data.householdSpace);
        const before = cfg.partnerEntries.length;
        cfg.partnerEntries = cfg.partnerEntries.filter((e) => String(e.id) !== String(entryId));
        if (cfg.partnerEntries.length === before) return { ok: false };
        data.householdSpace = cfg;
        if (!dataOverride) persistData(data);
        return { ok: true };
    };

    const computeHouseholdMonthSummary = (targetMonthId = null, dataOverride = null) => {
        if (isLocked()) {
            return {
                active: false, monthId: '', totalHousehold: 0, myPaid: 0, partnerPaid: 0,
                myFairShare: 0, partnerFairShare: 0, myPct: 50, partnerPct: 50,
                rawNetBalance: 0, settledDelta: 0, netBalance: 0, status: 'inactive',
                fundMonthlyTarget: 0, fundProgressPct: 0, items: [], settlements: [], config: buildDefaultHouseholdConfig()
            };
        }
        const data = resolveData(dataOverride);
        const cfg = sanitizeHouseholdConfig(data?.householdSpace);
        const mId = /^\d{4}-\d{2}$/.test(String(targetMonthId || '')) ? String(targetMonthId) : resolveMonthId();
        const split = resolveEffectiveSplitPct(cfg);

        if (!cfg.active) {
            return {
                active: false, monthId: mId, totalHousehold: 0, myPaid: 0, partnerPaid: 0,
                myFairShare: 0, partnerFairShare: 0, myPct: split.myPct, partnerPct: split.partnerPct,
                rawNetBalance: 0, settledDelta: 0, netBalance: 0, status: 'inactive',
                fundMonthlyTarget: cfg.fundMonthlyTarget, fundProgressPct: 0, items: [], settlements: [], config: cfg
            };
        }

        const items = [];
        const catTotals = Object.create(null);

        (Array.isArray(data?.transactions) ? data.transactions : []).forEach((t) => {
            if (!t || t.isDeleted || t.isAdjustment || t.type !== 'expense') return;
            if (t.status === 'pending') return;
            if (!t.householdShared || t.householdSurprise) return;
            if (resolveTxMonthId(t) !== mId) return;
            const amt = Math.max(0, r2(Number(t.amount) || 0));
            if (amt <= 0) return;

            const itemMyPct = (t.householdSplitMyPct !== undefined && t.householdSplitMyPct !== null && t.householdSplitMyPct !== '' && Number.isFinite(Number(t.householdSplitMyPct)))
                ? Math.max(0, Math.min(100, r2(Number(t.householdSplitMyPct))))
                : split.myPct;
            const cName = cleanText(t.category || 'Otros Gastos', 64) || 'Otros Gastos';
            catTotals[cName] = r2((catTotals[cName] || 0) + amt);
            items.push({
                id: String(t.id),
                source: 'tx',
                paidBy: 'me',
                amount: amt,
                description: cleanText(t.description || cName, 80),
                category: cName,
                date: String(t.date || ''),
                myPct: itemMyPct,
                myShare: r2(amt * (itemMyPct / 100)),
                partnerShare: r2(amt - r2(amt * (itemMyPct / 100))),
                sortTs: Number(t.id) || 0
            });
        });

        cfg.partnerEntries.forEach((e) => {
            if (!e || e.monthId !== mId) return;
            const amt = Math.max(0, r2(Number(e.amount) || 0));
            if (amt <= 0) return;
            const itemMyPct = (e.splitMyPct !== null && Number.isFinite(Number(e.splitMyPct)))
                ? Math.max(0, Math.min(100, r2(Number(e.splitMyPct))))
                : split.myPct;
            const cName = cleanText(e.category || 'Otros Gastos', 64) || 'Otros Gastos';
            catTotals[cName] = r2((catTotals[cName] || 0) + amt);
            items.push({
                id: String(e.id),
                source: 'partner_entry',
                paidBy: 'partner',
                amount: amt,
                description: e.description,
                category: cName,
                date: e.date,
                myPct: itemMyPct,
                myShare: r2(amt * (itemMyPct / 100)),
                partnerShare: r2(amt - r2(amt * (itemMyPct / 100))),
                sortTs: Number(e.createdAt) || 0
            });
        });

        items.sort((a, b) => b.sortTs - a.sortTs);

        let myPaid = 0, partnerPaid = 0, myFairShare = 0, partnerFairShare = 0;
        items.forEach((it) => {
            if (it.paidBy === 'me') myPaid = r2(myPaid + it.amount);
            else partnerPaid = r2(partnerPaid + it.amount);
            myFairShare = r2(myFairShare + it.myShare);
            partnerFairShare = r2(partnerFairShare + it.partnerShare);
        });

        const totalHousehold = r2(myPaid + partnerPaid);
        const monthSettlements = cfg.settlements.filter((s) => s && s.monthId === mId);

        let rawNetBalance = 0;
        let settledDelta = 0;
        let netBalance = 0;
        let status = 'visibility';

        if (split.generatesBalance) {
            // Positivo = pareja me debe; Negativo = yo le debo a pareja
            rawNetBalance = r2(myPaid - myFairShare);
            monthSettlements.forEach((s) => {
                if (s.from === 'partner') settledDelta = r2(settledDelta - s.amount);
                else settledDelta = r2(settledDelta + s.amount);
            });
            netBalance = r2(rawNetBalance + settledDelta);
            if (Math.abs(netBalance) < 1) {
                netBalance = 0;
                status = 'settled';
            } else {
                status = netBalance > 0 ? 'partner_owes' : 'i_owe';
            }
        }

        const topCategory = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
        const fundProgressPct = (cfg.scheme === 'fixed_fund' && cfg.fundMonthlyTarget > 0)
            ? r2(Math.min(999, (totalHousehold / cfg.fundMonthlyTarget) * 100))
            : 0;

        return {
            active: true,
            monthId: mId,
            config: cfg,
            totalHousehold,
            myPaid,
            partnerPaid,
            myFairShare,
            partnerFairShare,
            myPct: split.myPct,
            partnerPct: split.partnerPct,
            generatesBalance: split.generatesBalance,
            rawNetBalance,
            settledDelta,
            netBalance,
            status,
            topCategory,
            fundMonthlyTarget: cfg.fundMonthlyTarget,
            fundProgressPct,
            items,
            settlements: monthSettlements
        };
    };

    const settleHouseholdMonth = (payload = {}, dataOverride = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const data = resolveData(dataOverride);
        if (!data || !Array.isArray(data.transactions)) return { ok: false, reason: 'Datos no disponibles.' };

        const mId = /^\d{4}-\d{2}$/.test(String(payload.monthId || '')) ? String(payload.monthId) : resolveMonthId();
        const summary = computeHouseholdMonthSummary(mId, data);
        if (!summary.active || !summary.generatesBalance) {
            return { ok: false, reason: 'Este esquema no genera saldos por liquidar.' };
        }
        if (Math.abs(summary.netBalance) < 1) {
            return { ok: false, reason: 'Este mes ya está al día.' };
        }

        const maxAmt = Math.abs(summary.netBalance);
        const amount = r2(Number(payload.amount || maxAmt));
        if (amount <= 0) return { ok: false, reason: 'Ingresa un monto mayor a $ 0.' };

        const from = summary.netBalance > 0 ? 'partner' : 'me';
        const to = from === 'partner' ? 'me' : 'partner';
        const affectBankToday = payload.affectBankToday !== false;
        const bankAccountId = String(payload.bankAccountId || '').trim();
        let bankAcc = null;

        if (affectBankToday) {
            bankAcc = (data.customAccounts || []).find((a) => a && !a.isArchived && String(a.id) === bankAccountId && !String(a.id).startsWith('CxC_') && a.category === 'asset');
            if (!bankAcc) {
                return { ok: false, reason: 'Selecciona una cuenta bancaria o efectivo para registrar la liquidación.' };
            }
        }

        const now = payload.nowDate instanceof Date && !Number.isNaN(payload.nowDate.getTime()) ? payload.nowDate : new Date();
        const dateStr = formatTxDateStamp(now);
        const partnerLabel = summary.config.partnerName || 'Pareja';
        let txId = '';

        if (affectBankToday && bankAcc) {
            const numId = allocId(now.getTime());
            txId = String(numId);
            if (from === 'partner') {
                // DIAN-safe: reembolso de gastos compartidos (NO infla ingresos gravables)
                _pushHouseholdTxWithGmf(data, {
                    id: numId,
                    monthId: resolveMonthId(now),
                    type: 'income',
                    status: 'closed',
                    account: bankAcc.id,
                    description: `Liquidación Espacio Hogar · Reembolso de ${partnerLabel} (${mId})`,
                    amount,
                    date: dateStr,
                    isAdjustment: false,
                    isRefund: true,
                    refundCategory: summary.topCategory || '',
                    isHouseholdSettlement: true,
                    householdMonthId: mId
                });
            } else {
                // Yo pago mi diferencia pendiente a mi pareja
                _pushHouseholdTxWithGmf(data, {
                    id: numId,
                    monthId: resolveMonthId(now),
                    type: 'expense',
                    status: 'closed',
                    account: bankAcc.id,
                    category: summary.topCategory || 'Vivienda y Servicios',
                    subcategory: 'General',
                    description: `Liquidación Espacio Hogar · Pago a ${partnerLabel} (${mId})`,
                    amount,
                    date: dateStr,
                    isAdjustment: false,
                    isHouseholdSettlement: true,
                    householdMonthId: mId
                });
            }
        }

        const cfg = sanitizeHouseholdConfig(data.householdSpace);
        const settlement = sanitizeSettlement({
            id: `hs_${now.getTime()}_${Math.floor(Math.random() * 900 + 100)}`,
            monthId: mId,
            amount,
            from,
            to,
            date: dateStr,
            affectedBank: Boolean(affectBankToday && bankAcc),
            txId,
            createdAt: now.getTime()
        });
        cfg.settlements.unshift(settlement);
        data.householdSpace = cfg;
        if (!dataOverride) persistData(data);

        return { ok: true, settlement, txId, from, to, amount };
    };

    // --- INTERCAMBIO CIFRADO PARA 2 CELULARES (.lumen-pack AES-256-GCM) ---
    const PACK_MAX_BYTES = 10 * 1024 * 1024;
    const PACK_PBKDF2_ITERS = 210000;

    const toB64 = (buf) => {
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    };

    const fromB64 = (b64) => {
        const bin = atob(String(b64 || ''));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return bytes;
    };

    const buildHouseholdPackPayload = (targetMonthId = null, dataOverride = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const data = resolveData(dataOverride);
        const cfg = sanitizeHouseholdConfig(data?.householdSpace);
        if (!cfg.active) return { ok: false, reason: 'Activa primero tu Espacio Hogar.' };

        const mId = /^\d{4}-\d{2}$/.test(String(targetMonthId || '')) ? String(targetMonthId) : resolveMonthId();
        const split = resolveEffectiveSplitPct(cfg);

        const entries = [];
        (Array.isArray(data?.transactions) ? data.transactions : []).forEach((t) => {
            if (!t || t.isDeleted || t.isAdjustment || t.type !== 'expense' || t.status === 'pending') return;
            if (!t.householdShared || t.householdSurprise) return;
            if (resolveTxMonthId(t) !== mId) return;
            const amt = Math.max(0, r2(Number(t.amount) || 0));
            if (amt <= 0) return;

            const hasCustom = t.householdSplitMyPct !== undefined && t.householdSplitMyPct !== null && t.householdSplitMyPct !== '' && Number.isFinite(Number(t.householdSplitMyPct));
            // Desde el punto de vista del receptor, el porcentaje del emisor se invierte (100 - myPct)
            const receiverMyPct = hasCustom ? r2(100 - Math.max(0, Math.min(100, r2(Number(t.householdSplitMyPct))))) : null;
            entries.push({
                syncId: `hh_${mId}_${String(t.id)}`,
                monthId: mId,
                amount: amt,
                description: cleanText(t.description || t.category || 'Gasto del hogar', 80),
                category: cleanText(t.category || 'Vivienda y Servicios', 64),
                subcategory: cleanText(t.subcategory || 'General', 64),
                date: cleanText(t.date || '', 40),
                receiverMyPct
            });
        });

        return {
            ok: true,
            pack: {
                lumenHouseholdPackPayload: true,
                version: 1,
                monthId: mId,
                spaceName: cfg.name,
                senderName: cfg.myName || 'Pareja',
                scheme: cfg.scheme,
                senderSharePct: split.myPct,
                exportedAt: new Date().toISOString(),
                entries
            }
        };
    };

    const encryptHouseholdPack = async (targetMonthId, password, dataOverride = null) => {
        if (isLocked()) throw new Error('La bóveda está bloqueada.');
        if (!globalThis.crypto?.subtle) throw new Error('Web Crypto no está disponible en este contexto.');
        const pass = String(password || '');
        if (pass.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.');

        const built = buildHouseholdPackPayload(targetMonthId, dataOverride);
        if (!built.ok) throw new Error(built.reason || 'No se pudo preparar el paquete.');

        const enc = new TextEncoder();
        const salt = new Uint8Array(16);
        const iv = new Uint8Array(12);
        globalThis.crypto.getRandomValues(salt);
        globalThis.crypto.getRandomValues(iv);

        const baseKey = await globalThis.crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
        const aesKey = await globalThis.crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt, iterations: PACK_PBKDF2_ITERS, hash: 'SHA-256' },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt']
        );

        const plainStr = JSON.stringify(built.pack);
        const cipherBuf = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, enc.encode(plainStr));

        const envelope = JSON.stringify({
            lumenHouseholdPack: true,
            version: 1,
            alg: 'AES-256-GCM',
            kdf: 'PBKDF2-SHA256',
            iterations: PACK_PBKDF2_ITERS,
            salt: toB64(salt),
            iv: toB64(iv),
            ciphertext: toB64(cipherBuf),
            meta: {
                monthId: built.pack.monthId,
                count: built.pack.entries.length,
                createdAt: built.pack.exportedAt
            }
        });

        return {
            ok: true,
            envelope,
            monthId: built.pack.monthId,
            count: built.pack.entries.length,
            fileName: `Lumen_Hogar_${built.pack.monthId}.lumen-pack`
        };
    };

    const decryptHouseholdPack = async (rawEnvelopeText, password) => {
        if (isLocked()) throw new Error('La bóveda está bloqueada.');
        if (!globalThis.crypto?.subtle) throw new Error('Web Crypto no está disponible en este contexto.');
        const rawStr = String(rawEnvelopeText || '');
        if (!rawStr || rawStr.length > PACK_MAX_BYTES) throw new Error('El archivo excede el tamaño máximo seguro (10 MB).');

        let env;
        try { env = JSON.parse(rawStr); } catch { throw new Error('El archivo no es un paquete Espacio Hogar válido.'); }
        if (!env || !env.lumenHouseholdPack || !env.salt || !env.iv || !env.ciphertext) {
            throw new Error('Formato de archivo .lumen-pack de Espacio Hogar inválido.');
        }

        const enc = new TextEncoder();
        const dec = new TextDecoder();
        const salt = fromB64(env.salt);
        const iv = fromB64(env.iv);
        const cipherBytes = fromB64(env.ciphertext);
        const iters = Math.min(600000, Math.max(100000, parseInt(env.iterations, 10) || PACK_PBKDF2_ITERS));

        const baseKey = await globalThis.crypto.subtle.importKey('raw', enc.encode(String(password || '')), 'PBKDF2', false, ['deriveKey']);
        const aesKey = await globalThis.crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt, iterations: iters, hash: 'SHA-256' },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['decrypt']
        );

        let parsed;
        try {
            const plainBuf = await globalThis.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, aesKey, cipherBytes);
            parsed = JSON.parse(dec.decode(plainBuf));
        } catch {
            throw new Error('Contraseña incorrecta o paquete .lumen-pack dañado.');
        }

        if (!parsed || !parsed.lumenHouseholdPackPayload || !Array.isArray(parsed.entries)) {
            throw new Error('Contenido del paquete Espacio Hogar inválido.');
        }
        return parsed;
    };

    const importHouseholdPackObject = (packObj, dataOverride = null) => {
        if (isLocked()) return { ok: false, reason: 'La bóveda está bloqueada.' };
        const data = resolveData(dataOverride);
        if (!data || typeof data !== 'object') return { ok: false, reason: 'Datos no disponibles.' };
        if (!packObj || !packObj.lumenHouseholdPackPayload || !Array.isArray(packObj.entries)) {
            return { ok: false, reason: 'Paquete inválido.' };
        }

        const cfg = sanitizeHouseholdConfig(data.householdSpace);
        if (!cfg.active) {
            return { ok: false, reason: 'Activa primero tu Espacio Hogar antes de importar.' };
        }

        const existingSyncIds = new Set(cfg.partnerEntries.map((e) => e.sourceSyncId).filter(Boolean));
        let added = 0;
        let skipped = 0;
        const baseTs = Date.now();

        packObj.entries.forEach((raw, idx) => {
            if (!raw || typeof raw !== 'object') { skipped += 1; return; }
            const syncId = cleanText(raw.syncId || '', 64);
            if (syncId && existingSyncIds.has(syncId)) {
                skipped += 1;
                return;
            }
            const hasRecPct = raw.receiverMyPct !== null && raw.receiverMyPct !== undefined && raw.receiverMyPct !== '' && Number.isFinite(Number(raw.receiverMyPct));
            const cleanEntry = sanitizePartnerEntry({
                id: `hps_${baseTs}_${idx}`,
                monthId: raw.monthId || packObj.monthId,
                amount: raw.amount,
                description: raw.description,
                category: raw.category,
                subcategory: raw.subcategory,
                date: raw.date,
                paidBy: 'partner',
                splitMyPct: hasRecPct ? Number(raw.receiverMyPct) : null,
                sourceSyncId: syncId || `hh_imp_${baseTs}_${idx}`,
                createdAt: baseTs + idx
            }, idx);

            if (!cleanEntry) { skipped += 1; return; }
            cfg.partnerEntries.unshift(cleanEntry);
            if (cleanEntry.sourceSyncId) existingSyncIds.add(cleanEntry.sourceSyncId);
            added += 1;
        });

        data.householdSpace = cfg;
        if (!dataOverride) persistData(data);

        return {
            ok: true,
            added,
            skipped,
            monthId: cleanText(packObj.monthId || '', 12),
            senderName: cleanText(packObj.senderName || cfg.partnerName || 'Pareja', 40)
        };
    };

    // --- FILTRO DE ALCANCE EN MOVIMIENTOS (TODOS | MIO | HOGAR) ---
    let _scopeFilter = 'all'; // 'all' | 'mine' | 'household'

    const getScopeFilter = () => (isLocked() ? 'all' : _scopeFilter);

    const setScopeFilter = (nextScope = 'all') => {
        _scopeFilter = (nextScope === 'mine' || nextScope === 'household') ? nextScope : 'all';
        return _scopeFilter;
    };

    const isScopeFilterActive = () => (!isLocked() && _scopeFilter !== 'all');

    const applyScopeFilterToTransactions = (txList, scopeOverride = null) => {
        if (!Array.isArray(txList)) return [];
        const scope = scopeOverride || getScopeFilter();
        if (scope === 'all') return txList;
        if (scope === 'household') {
            return txList.filter((t) => Boolean(t && t.householdShared && !t.householdSurprise));
        }
        return txList.filter((t) => Boolean(t && (!t.householdShared || t.householdSurprise)));
    };

    if (typeof globalThis.addEventListener === 'function') {
        globalThis.addEventListener('lumen:vault-locked', () => { _scopeFilter = 'all'; });
    }

    const api = Object.freeze({
        LUMEN_HOUSEHOLD_SCHEMES,
        buildDefaultHouseholdConfig,
        sanitizeHouseholdConfig,
        resolveEffectiveSplitPct,
        detectMyNetMonthlyIncomeFromVault,
        getHouseholdConfig,
        saveHouseholdConfig,
        recordHouseholdExpense,
        deletePartnerHouseholdEntry,
        computeHouseholdMonthSummary,
        settleHouseholdMonth,
        buildHouseholdPackPayload,
        encryptHouseholdPack,
        decryptHouseholdPack,
        importHouseholdPackObject,
        getScopeFilter,
        setScopeFilter,
        isScopeFilterActive,
        applyScopeFilterToTransactions
    });

    globalThis.LumenHousehold = api;
})();