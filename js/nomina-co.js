// ============================================================
// JS/NOMINA-CO.JS — MOTOR DE NÓMINA, PRESTACIONES Y TRIBUTACIÓN (COLOMBIA)
// ============================================================
(() => {
    'use strict';

// --- 7. PARÁMETROS TRIBUTARIOS, NÓMINA COLOMBIA Y LIQUIDACIÓN ---
const DEFAULT_TAX_PARAMS_2026 = {
    year: 2026,
    uvt: 52374,
    smmlv: 1750905,
    transportAid: 249095,
    exempt25AnnualUvt: 790,
    global40AnnualUvt: 1340,
    prepaidMonthlyUvt: 16,
    dependentsMonthlyUvt: 32,
    dependentsExtraAnnualUvt: 72,
    housingMonthlyUvt: 100,
    voluntaryAnnualUvt: 3800,
    nonSalaryCapPct: 40,
    fspSmmlvThreshold: 4,
    declPatrimonioUvt: 4500,
    declIngresosUvt: 1400,
    declFlowUvt: 1400,
    declRentaGravableUvt: 1090,
    dividendsExemptUvt: 1090,
    dividendsRatePct: 19,
    electronicInvoiceAnnualUvt: 240,
    taxRegime: 'ley2277'
};

// Semilla editable 2027 — Ley de Rescate Económico (PL 477/2026C - 328/2026S)
const DEFAULT_TAX_PARAMS_2027 = {
    year: 2027,
    uvt: 55673,
    smmlv: 1927746,
    transportAid: 294254,
    exempt25AnnualUvt: 630,
    global40AnnualUvt: 1180,
    prepaidMonthlyUvt: 16,
    dependentsMonthlyUvt: 32,
    dependentsExtraAnnualUvt: 40,
    housingMonthlyUvt: 100,
    voluntaryAnnualUvt: 3800,
    nonSalaryCapPct: 40,
    fspSmmlvThreshold: 4,
    declPatrimonioUvt: 4500,
    declIngresosUvt: 1040,
    declFlowUvt: 1400,
    declRentaGravableUvt: 720,
    dividendsExemptUvt: 300,
    dividendsRatePct: 10,
    electronicInvoiceAnnualUvt: 240,
    taxRegime: 'rescate2027'
};

const ARL_RATES_PCT_BY_CLASS = Object.freeze({
    0: 0,
    1: 0.522,
    2: 1.044,
    3: 2.436,
    4: 4.35,
    5: 6.96
});

const HISTORICAL_OFFICIAL_TAX_PARAMS = Object.freeze({
    2024: Object.freeze({ year: 2024, uvt: 47065, smmlv: 1300000, transportAid: 162000, taxRegime: 'ley2277' }),
    2025: Object.freeze({ year: 2025, uvt: 49799, smmlv: 1423500, transportAid: 200000, taxRegime: 'ley2277' })
});

const getBaseTaxDefaultsForYear = (targetYear) => {
    const yr = parseInt(targetYear, 10) || 2026;
    if (yr >= 2027) {
        return { ...DEFAULT_TAX_PARAMS_2027, year: yr };
    }
    if (HISTORICAL_OFFICIAL_TAX_PARAMS[yr]) {
        return { ...DEFAULT_TAX_PARAMS_2026, ...HISTORICAL_OFFICIAL_TAX_PARAMS[yr], year: yr };
    }
    return { ...DEFAULT_TAX_PARAMS_2026, year: yr };
};

const isRescateFiscalRegime = (paramsOrYear) => {
    if (typeof paramsOrYear === 'number' || typeof paramsOrYear === 'string') {
        return (parseInt(paramsOrYear, 10) || 0) >= 2027;
    }
    if (paramsOrYear && typeof paramsOrYear === 'object') {
        if (paramsOrYear.taxRegime === 'ley2277') return false;
        if (paramsOrYear.taxRegime === 'rescate2027') return true;
        return (parseInt(paramsOrYear.year, 10) || 0) >= 2027;
    }
    return false;
};

const calcWorkerHealthRatePct = (ibc, smmlv, { isReform2027 = false, workerType = 'employee' } = {}) => {
    const cleanIbc = Math.max(0, round2(ibc || 0));
    const cleanSm = Math.max(0, round2(smmlv || 0));
    const isIndep = workerType === 'independent';
    if (isIndep) {
        if (cleanIbc <= 0) return 0;
        if (!isReform2027 || cleanSm <= 0) return 12.5;
        if (cleanIbc <= round2(cleanSm * 3)) return 12.5;
        if (cleanIbc <= round2(cleanSm * 4)) return 13.0;
        if (cleanIbc <= round2(cleanSm * 10)) return 13.5;
        return 14.0;
    }
    if (!isReform2027 || cleanSm <= 0) return 4.0;
    if (cleanIbc <= round2(cleanSm * 3)) return 4.0;
    if (cleanIbc <= round2(cleanSm * 4)) return 4.5;
    if (cleanIbc <= round2(cleanSm * 10)) return 5.5;
    if (cleanIbc <= round2(cleanSm * 20)) return 6.0;
    return 6.5;
};

const calcArt241AnnualTableUVT = (uvtBase, opts = {}) => {
    const b = Math.max(0, Number(uvtBase) || 0);
    const useReform = opts && typeof opts === 'object'
        ? (opts.isReform2027 !== undefined ? Boolean(opts.isReform2027) : isRescateFiscalRegime(opts.params || opts))
        : false;
    const isPublicForce = Boolean(opts?.isPublicForce);
    if (!useReform || isPublicForce) {
        if (b > 31000) return (b - 31000) * 0.39 + 10352;
        if (b > 18970) return (b - 18970) * 0.37 + 5901;
        if (b > 8670) return (b - 8670) * 0.35 + 2296;
        if (b > 4100) return (b - 4100) * 0.33 + 788;
        if (b > 1700) return (b - 1700) * 0.28 + 116;
        if (b > 1090) return (b - 1090) * 0.19;
        return 0;
    }
    if (b > 31000) return (b - 31000) * 0.39 + 10385;
    if (b > 18970) return (b - 18970) * 0.37 + 5934;
    if (b > 8670) return (b - 8670) * 0.35 + 2329;
    if (b > 4100) return (b - 4100) * 0.33 + 821;
    if (b > 1700) return (b - 1700) * 0.28 + 149;
    if (b > 1090) return (b - 1090) * 0.19 + 33;
    if (b > 720) return (b - 720) * 0.09;
    return 0;
};

const calcDividendsTaxCOP = (dividendosCOP, uvt, { isReform2027 = true } = {}) => {
    const cleanDiv = Math.max(0, round2(dividendosCOP || 0));
    const cleanUvt = Math.max(1, round2(uvt || 52374));
    const divUvt = cleanDiv / cleanUvt;
    if (isReform2027) {
        const taxUvt = divUvt > 300 ? (divUvt - 300) * 0.10 : 0;
        return {
            dividendosCOP: cleanDiv,
            dividendosUVT: round2(divUvt),
            exemptUVT: 300,
            ratePct: 10,
            impuestoCOP: round2(taxUvt * cleanUvt)
        };
    }
    const raw241 = calcArt241AnnualTableUVT(divUvt, { isReform2027: false });
    const disc19 = divUvt > 1090 ? (divUvt - 1090) * 0.19 : 0;
    const netUvt = Math.max(0, raw241 - disc19);
    return {
        dividendosCOP: cleanDiv,
        dividendosUVT: round2(divUvt),
        exemptUVT: 1090,
        ratePct: 19,
        impuestoCOP: round2(netUvt * cleanUvt)
    };
};

const _healLegacy2027TransportSeed = (obj) => {
    if (obj && typeof obj === 'object' && Number(obj.year) === 2027 && (Number(obj.transportAid) === 274254 || Number(obj.transportAid) === 264041)) {
        return { ...obj, transportAid: 294254 };
    }
    return obj;
};

const getTaxParams = () => {
    const stored = safeJsonParse(localStorage.getItem('myFinancesTaxParams'), null);
    if (stored && typeof stored === 'object') {
        const baseForStored = getBaseTaxDefaultsForYear(stored.year || 2026);
        return _healLegacy2027TransportSeed({ ...baseForStored, ...stored });
    }
    const sCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    if (sCfg && typeof sCfg === 'object') {
        return {
            ...DEFAULT_TAX_PARAMS_2026,
            smmlv: parseMoneyInput(sCfg.smmlv) || DEFAULT_TAX_PARAMS_2026.smmlv,
            transportAid: parseMoneyInput(sCfg.transportAid) || DEFAULT_TAX_PARAMS_2026.transportAid
        };
    }
    return { ...DEFAULT_TAX_PARAMS_2026 };
};

const getTaxParamsByYearMap = () => {
    const storedMain = safeJsonParse(localStorage.getItem('myFinancesTaxParams'), null);
    const fromMain = (storedMain && typeof storedMain.byYear === 'object' && storedMain.byYear) ? storedMain.byYear : {};
    const legacy = safeJsonParse(localStorage.getItem('myFinancesTaxParamsByYear'), null);
    return { ...((legacy && typeof legacy === 'object') ? legacy : {}), ...fromMain };
};

const getTaxParamsForYear = (targetYear) => {
    const current = getTaxParams();
    const yr = parseInt(targetYear, 10);
    if (!yr) return current;
    const baseYr = getBaseTaxDefaultsForYear(yr);
    const sharedRules = {
        ...(current.retOrder ? { retOrder: current.retOrder } : {}),
        ...(current.retCapEval ? { retCapEval: current.retCapEval } : {})
    };
    const byYear = getTaxParamsByYearMap();
    if (byYear[yr] && typeof byYear[yr] === 'object') {
        return _healLegacy2027TransportSeed({ ...baseYr, ...sharedRules, ...byYear[yr], year: yr });
    }
    if (Number(current.year) === yr) return _healLegacy2027TransportSeed({ ...baseYr, ...current, year: yr });
    return { ...baseYr, ...sharedRules, year: yr };
};

const saveTaxParams = (params) => {
    const prev = getTaxParams();
    const { byYear: _prevBy, ...cleanPrev } = prev || {};
    const { byYear: _newBy, ...cleanInput } = params || {};
    const targetYr = parseInt(cleanInput.year, 10) || parseInt(cleanPrev.year, 10) || 2026;
    const baseForTarget = getBaseTaxDefaultsForYear(targetYr);
    const merged = {
        ...baseForTarget,
        ...cleanInput,
        year: targetYr,
        taxRegime: cleanInput.taxRegime || (targetYr >= 2027 ? 'rescate2027' : 'ley2277')
    };
    const byYear = { ...getTaxParamsByYearMap() };
    if (cleanPrev.year) byYear[cleanPrev.year] = { ...getBaseTaxDefaultsForYear(cleanPrev.year), ...cleanPrev };
    if (merged.year) byYear[merged.year] = { ...merged };
    const toStore = { ...merged, byYear };
    localStorage.setItem('myFinancesTaxParams', JSON.stringify(toStore));
    try { localStorage.removeItem('myFinancesTaxParamsByYear'); } catch (_) {}
    return merged;
};

const confirmTaxYearTransitionTo2027 = ({ uvt = null, smmlv = null, transportAid = null, targetYear = 2027 } = {}) => {
    const yr = Math.max(2027, parseInt(targetYear, 10) || 2027);
    const cur = getTaxParams();
    if (Number(cur.year) <= 2026) {
        saveTaxParams({ ...cur, year: Number(cur.year) || 2026, taxRegime: 'ley2277' });
    }
    const base27 = getTaxParamsForYear(yr);
    const applied = saveTaxParams({
        ...base27,
        year: yr,
        taxRegime: 'rescate2027',
        uvt: round2(Number(uvt) > 0 ? Number(uvt) : base27.uvt),
        smmlv: round2(Number(smmlv) > 0 ? Number(smmlv) : base27.smmlv),
        transportAid: Number(transportAid) >= 0 && transportAid !== null && transportAid !== ''
            ? round2(Number(transportAid))
            : base27.transportAid,
        retOrder: cur.retOrder || 'salary_first',
        retCapEval: cur.retCapEval || 'monthly'
    });
    try {
        localStorage.setItem('lumen_tax_transition_2027_v1', JSON.stringify({
            status: 'confirmed',
            confirmedYear: yr,
            updatedAt: new Date().toISOString()
        }));
    } catch (_) {}
    return applied;
};

const checkRentaDeclaration = (year, customParams = null, customSalaryCfg = null, explicitTxs = null) => {
    const params = customParams || getTaxParamsForYear(year);
    const isReform2027 = isRescateFiscalRegime(params);
    const uvt = params.uvt || (isReform2027 ? 55673 : 52374);
    const ingresosLimitUvt = Number(params.declIngresosUvt) || (isReform2027 ? 1040 : 1400);
    const flowLimitUvt = Number(params.declFlowUvt) || 1400;
    const patrimonioLimitUvt = Number(params.declPatrimonioUvt) || 4500;
    const rlgLimitUvt = Number(params.declRentaGravableUvt) || (isReform2027 ? 720 : 1090);

    const limits = {
        patrimonio: round2(patrimonioLimitUvt * uvt),
        ingresos: round2(ingresosLimitUvt * uvt),
        tarjetas: round2(flowLimitUvt * uvt),
        compras: round2(flowLimitUvt * uvt),
        consignaciones: round2(flowLimitUvt * uvt),
        rentaGravable: round2(rlgLimitUvt * uvt)
    };
    let patrimonio = 0, ingresos = 0, tarjetas = 0, compras = 0, consignaciones = 0;
    let dividendosBrutos = 0, comprasElectronicas = 0;

const resolveFiscalCalendarYear = (tx) => {
        const rawTs = Number(tx?.id);
        if (Number.isFinite(rawTs) && rawTs > 946684800000) {
            return new Date(rawTs).getFullYear();
        }
        if (typeof getTxEffectiveDateObj === 'function') {
            return getTxEffectiveDateObj(tx, new Date(year, 5, 15)).getFullYear();
        }
        const mId = String(tx?.monthId || '');
        return /^\d{4}-\d{2}$/.test(mId) ? parseInt(mId.slice(0, 4), 10) : new Date(tx?.id).getFullYear();
    };

    // 1. Patrimonio Bruto (Activos + Bolsillos + Activos Fijos + CxC + CDTs activos) a corte calendario de 31 Dic
    const snap = typeof computeBalancesUpToDate === 'function'
        ? computeBalancesUpToDate(`${year}-12-31`)
        : computeBalancesUpTo(`${year}-12`);
    const cdtsForYear = safeJsonParse(localStorage.getItem('lumen_cdts_v1'), []);
    const cdtCapitalDec31 = (Array.isArray(cdtsForYear) ? cdtsForYear : [])
        .filter(c => c && c.estado !== 'liquidado' && (!c.fechaApertura || String(c.fechaApertura) <= `${year}-12-31`))
        .reduce((s, c) => round2(s + Math.max(0, round2(c.capital || 0))), 0);
    patrimonio = round2(snap.assetsTotal + snap.fixedAssetsTotal + snap.allPocketsTotal + snap.cxcTotal + cdtCapitalDec31);
    (Array.isArray(cdtsForYear) ? cdtsForYear : []).forEach((c) => {
        if (c && String(c.fechaApertura || '').startsWith(`${year}-`)) {
            const capOpened = Math.max(0, round2(c.capital || 0));
            if (capOpened > 0) consignaciones = round2(consignaciones + capOpened);
        }
    });

    // 2. Sumatoria de flujos durante el año calendario (1 Ene - 31 Dic, independiente de monthStartDay)
    const isPhysicalCashAccount = (acc) => Boolean(
        acc && (
            String(acc.id) === 'Efectivo' ||
            acc.accountSubType === 'cash' ||
            /^(efectivo|caja\s*menor|billetera\s*f[ií]sica)$/i.test(stripLeadingEmoji(acc?.name || '').trim())
        )
    );
    const sourceTxs = Array.isArray(explicitTxs) ? explicitTxs : financeData.transactions;

    sourceTxs.forEach(t => {
        if (!t || t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion')) return;
        const txYear = resolveFiscalCalendarYear(t);
        if (txYear === year && isTxClosed(t) && !t.isAdjustment) {
            const val = round2(t.amount);
            if (val <= 0) return;
            const accObj = getAccountObj(t.account);

            if (t.type === 'income') {
                // Causar una venta en CxC_ suma $0 a Ingresos Brutos y $0 a Consignaciones (solo cuenta en Patrimonio al cierre)
                if (String(t.account || '').startsWith('CxC_')) return;
                            if (!(typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t))) {
                                ingresos = round2(ingresos + val);
                                if (typeof isDividendIncomeTx === 'function' && isDividendIncomeTx(t)) {
                                    dividendosBrutos = round2(dividendosBrutos + val);
                                }
                            }
                            if (!isPhysicalCashAccount(accObj)) {
                                consignaciones = round2(consignaciones + val);
                            }
                        } else if (t.type === 'expense') {
                            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
                            compras = round2(compras + val);
                            if (!isPhysicalCashAccount(accObj) && !t.isGmfTax && !t.isAccountMgmtFee) {
                                comprasElectronicas = round2(comprasElectronicas + val);
                            }
                            if (accObj?.category === 'credit_card') {
                                tarjetas = round2(tarjetas + val);
                            }
            } else if (t.type === 'transfer' && t.toAccount) {
                const toAccObj = getAccountObj(t.toAccount);
                // Compras realizadas con tu Tarjeta de Crédito para un tercero (CxC_) sí reportan en Exógena de Consumos TC
                if (accObj?.category === 'credit_card' && String(t.toAccount || '').startsWith('CxC_')) {
                    tarjetas = round2(tarjetas + val);
                    compras = round2(compras + val);
                } else if (String(t.account || '').startsWith('CxC_')) {
                    if (typeof isCxcLiquidDestination === 'function' && isCxcLiquidDestination(t.toAccount)) {
                        const realized = Math.min(val, Math.max(0, round2(t.realizedIncomeAmt || 0)));
                        if (realized > 0) {
                            ingresos = round2(ingresos + realized);
                        }
                        if (!isPhysicalCashAccount(toAccObj)) {
                            consignaciones = round2(consignaciones + val);
                        }
                    }
                } else if (toAccObj?.category === 'asset' && !String(toAccObj.id || '').startsWith('CxC_') && !isPhysicalCashAccount(toAccObj)) {
                    const sameBankExempt = !isPhysicalCashAccount(accObj) && (
                        Boolean(t.isSameBankTransfer) ||
                        (typeof areAccountsSameBankGroup === 'function' && areAccountsSameBankGroup(t.account, t.toAccount))
                    );
                    if (isPhysicalCashAccount(accObj) || !sameBankExempt) {
                        consignaciones = round2(consignaciones + val);
                    }
                }
            }
        }
    });

    // 2.1 Cesantías consignadas al fondo (Art. 27 num. 3 E.T.): realizan Ingreso Bruto fiscal en el año de consignación sin inflar Consignaciones Bancarias ni Flujo de Caja
    const seenCesFundIds = new Set();
    const cesPool = Array.isArray(explicitTxs) ? [...explicitTxs, ...(financeData.transactions || [])] : (financeData.transactions || []);
    cesPool.forEach(t => {
        if (!t || t.isDeleted || !t.isCesantiasFundDeposit || !isTxClosed(t)) return;
        const k = String(t.id);
        if (seenCesFundIds.has(k)) return;
        seenCesFundIds.add(k);
        const txYear = resolveFiscalCalendarYear(t);
        if (txYear === year) {
            const val = round2(t.amount || 0);
            if (val > 0) ingresos = round2(ingresos + val);
        }
    });

    const exceeds = {
        patrimonio: patrimonio >= limits.patrimonio,
        ingresos: ingresos >= limits.ingresos,
        tarjetas: tarjetas >= limits.tarjetas,
        compras: compras >= limits.compras,
        consignaciones: consignaciones >= limits.consignaciones
    };

    const mustDeclare = Object.values(exceeds).some(v => v);

    // 3. SIMULACIÓN DE IMPUESTO A CARGO (Cédula General - Art. 241 E.T.)
    let impuestoEstimado = 0, retencionesEstimadas = 0, saldoAPagar = 0;
    let baseGravableAnual = 0, baseGravableUVT = 0;
    const salaryStr = localStorage.getItem('myFinancesSalary');
    let sCfg = customSalaryCfg || null;
    if (!sCfg && salaryStr) {
        try { sCfg = JSON.parse(salaryStr); } catch { sCfg = null; }
    }

    if (sCfg) {
        let contractStart = new Date(year, 0, 1);
        if (sCfg.startDate && /^\d{4}-\d{2}-\d{2}$/.test(sCfg.startDate)) {
            const [csY, csM, csD] = sCfg.startDate.split('-').map(Number);
            contractStart = new Date(csY, csM - 1, csD);
        }

        let raiseEffMonthStr = '';
        let oldBasicForSim = 0;
        if (sCfg.lastRaise && sCfg.lastRaise.effectiveMonth && sCfg.lastRaise.oldBasic > 0) {
            const sched = sCfg.raiseSchedule || {};
            const useRetro = !!(sCfg.lastRaise.isRetro || sched.isRetro);
            raiseEffMonthStr = useRetro
                ? (sCfg.lastRaise.retroFromMonth || sched.retroFromMonth || sCfg.lastRaise.effectiveMonth)
                : sCfg.lastRaise.effectiveMonth;
            oldBasicForSim = round2(sCfg.lastRaise.oldBasic);
        }

        let ingresosBrutosAnuales = 0;
        let incrngoAnual = 0;
        let deduccionesArt387Anual = 0;
        let retMensualSumada = 0;
        let workedMonthsInYear = 0;
        let lastMetrics = null;

        for (let m = 0; m < 12; m++) {
            const monthEnd = new Date(year, m + 1, 0);
            if (contractStart > monthEnd) continue;

            const monthKey = `${year}-${String(m + 1).padStart(2, '0')}`;
            const monthCfg = (raiseEffMonthStr && oldBasicForSim > 0 && monthKey < raiseEffMonthStr)
                ? { ...sCfg, basicSalary: oldBasicForSim }
                : sCfg;

            let monthFactor = 1;
            if (contractStart.getFullYear() === year && contractStart.getMonth() === m && contractStart.getDate() > 1) {
                monthFactor = Math.max(0, Math.min(1, (30 - Math.min(30, contractStart.getDate()) + 1) / 30));
            }

            const mMetrics = calculateLaborMetrics(monthCfg, new Date(year, m, 15), params);
            ingresosBrutosAnuales = round2(ingresosBrutosAnuales + round2(mMetrics.ingresosBrutos * monthFactor));
            incrngoAnual = round2(incrngoAnual + round2(mMetrics.incrngo * monthFactor));
            deduccionesArt387Anual = round2(deduccionesArt387Anual + round2(mMetrics.totalDeduccionesArt387 * monthFactor));
            retMensualSumada = round2(retMensualSumada + round2(mMetrics.ret * monthFactor));
            workedMonthsInYear = round2(workedMonthsInYear + monthFactor);
            lastMetrics = mMetrics;
        }

        let retPrimasAnual = 0;
        if (lastMetrics && workedMonthsInYear > 0) {
            const junBruta = lastMetrics.halfPrimaJunBruta !== undefined
                ? lastMetrics.halfPrimaJunBruta
                : round2((lastMetrics.halfPrimaJunNeta || 0) + (lastMetrics.retPrima || 0));
            const decBruta = lastMetrics.halfPrimaDecBruta !== undefined
                ? lastMetrics.halfPrimaDecBruta
                : round2((lastMetrics.halfPrimaDecNeta || 0) + (lastMetrics.retPrima || 0));
            retPrimasAnual = (lastMetrics.retPrimaJun !== undefined && lastMetrics.retPrimaDec !== undefined)
                ? round2(lastMetrics.retPrimaJun + lastMetrics.retPrimaDec)
                : round2((lastMetrics.retPrima || 0) * 2);
            ingresosBrutosAnuales = round2(ingresosBrutosAnuales + junBruta + decBruta);
        }

        const rentaLiquidaAnual = Math.max(0, round2(ingresosBrutosAnuales - incrngoAnual));
        const dedVoluntaryAnual = Math.min(round2((sCfg.dedVoluntary || 0) * workedMonthsInYear), round2(ingresosBrutosAnuales * 0.30), round2((params.voluntaryAnnualUvt || 3800) * uvt));
        const baseNeta25Anual = Math.max(0, round2(rentaLiquidaAnual - deduccionesArt387Anual - dedVoluntaryAnual));
        const exempt25Anual = Math.min(round2(baseNeta25Anual * 0.25), round2((params.exempt25AnnualUvt || 790) * uvt));

        const cesantiasAnualesExentas = (!lastMetrics?.isIntegral && lastMetrics && workedMonthsInYear > 0)
            ? round2(((lastMetrics.projCesantiasBase || lastMetrics.basic || 0) * (workedMonthsInYear / 12)) * 1.12)
            : 0;
        let gmfPaidInYear = 0;
        sourceTxs.forEach((gt) => {
            if (!gt || gt.isDeleted || gt.isAdjustment || !isTxClosed(gt) || gt.type !== 'expense') return;
            if (resolveFiscalCalendarYear(gt) !== year) return;
            if (gt.isGmfTax || /\b(4x1000|gmf)\b/i.test(`${gt.category || ''} ${gt.subcategory || ''} ${gt.description || ''}`)) {
                gmfPaidInYear = round2(gmfPaidInYear + Math.max(0, round2(gt.amount || 0)));
            }
        });
                const gmfDeductible50Anual = !isReform2027 ? round2(gmfPaidInYear * 0.5) : 0;
        const gmfTaxCredit50Anual = (isReform2027 && Boolean(sCfg.gmfEconomicCausality)) ? round2(gmfPaidInYear * 0.5) : 0;
        if (cesantiasAnualesExentas > 0) {
            ingresosBrutosAnuales = round2(ingresosBrutosAnuales + cesantiasAnualesExentas);
        }
        const rentaLiquidaCedula = Math.max(0, round2(ingresosBrutosAnuales - incrngoAnual));
        const beneficiosBrutosAnuales = round2(deduccionesArt387Anual + dedVoluntaryAnual + exempt25Anual + cesantiasAnualesExentas + gmfDeductible50Anual);
        const effGlobal40Uvt = Number(params.global40AnnualUvt) || (isReform2027 ? 1180 : 1340);
        const tope40Anual = Math.min(round2(rentaLiquidaCedula * 0.40), round2(effGlobal40Uvt * uvt));
        const beneficiosLimitadosAnuales = Math.min(beneficiosBrutosAnuales, tope40Anual);
        const depCountAnual = (sCfg.dedDependents && ingresosBrutosAnuales > 0)
            ? Math.max(1, Math.min(4, parseInt(sCfg.dependentsCount, 10) || 1))
            : 0;
        const depExtraUvtPerCap = Number(params.dependentsExtraAnnualUvt) || (isReform2027 ? 40 : 72);
        const extraDepArt336Anual = depCountAnual > 0 ? round2(depCountAnual * depExtraUvtPerCap * uvt) : 0;
        const dedFacturaElectronicaAnual = sCfg.dedElectronicInvoice
            ? Math.min(round2(comprasElectronicas * 0.01), round2((Number(params.electronicInvoiceAnnualUvt) || 240) * uvt))
            : 0;

        baseGravableAnual = Math.max(0, round2(rentaLiquidaCedula - beneficiosLimitadosAnuales - extraDepArt336Anual - dedFacturaElectronicaAnual));
        baseGravableUVT = uvt > 0 ? baseGravableAnual / uvt : 0;

        const impuestoUVT = calcArt241AnnualTableUVT(baseGravableUVT, {
            isReform2027,
            isPublicForce: Boolean(sCfg.isPublicForce && sCfg.workerType !== 'independent')
        });
        const impuestoCedulaGeneral = Math.max(0, round2(round2(impuestoUVT * uvt) - gmfTaxCredit50Anual));
        const divCalc = calcDividendsTaxCOP(dividendosBrutos, uvt, { isReform2027 });
        impuestoEstimado = round2(impuestoCedulaGeneral + divCalc.impuestoCOP);
        retencionesEstimadas = round2(retMensualSumada + retPrimasAnual);
        saldoAPagar = round2(impuestoEstimado - retencionesEstimadas);
    }

    const divStandalone = calcDividendsTaxCOP(dividendosBrutos, uvt, { isReform2027 });
    if (!sCfg && divStandalone.impuestoCOP > 0) {
        impuestoEstimado = divStandalone.impuestoCOP;
        saldoAPagar = divStandalone.impuestoCOP;
    }
    const impuestoCedulaGeneralOut = Math.max(0, round2(impuestoEstimado - divStandalone.impuestoCOP));
    const rlgTotalUVT = round2(baseGravableUVT + (isReform2027 && divStandalone.dividendosUVT > 300 ? (divStandalone.dividendosUVT - 300) : 0));
    exceeds.rentaGravable = isReform2027 ? (rlgTotalUVT > rlgLimitUvt) : false;
    const finalMustDeclare = Object.values(exceeds).some(Boolean);

    return {
        year,
        isReform2027,
        taxRegime: isReform2027 ? 'rescate2027' : 'ley2277',
        uvtMeta: { ingresosLimitUvt, flowLimitUvt, patrimonioLimitUvt, rlgLimitUvt },
        limits,
        uvt,
        current: { patrimonio, ingresos, tarjetas, compras, consignaciones, dividendos: dividendosBrutos, comprasElectronicas },
        exceeds,
        mustDeclare: finalMustDeclare,
        taxSimulation: {
            hasSalaryConfig: !!sCfg,
            isReform2027,
            baseGravableAnual,
            baseGravableUVT,
            impuestoCedulaGeneral: impuestoCedulaGeneralOut,
            dividendosBrutos,
            dividendosUVT: divStandalone.dividendosUVT,
            impuestoDividendos: divStandalone.impuestoCOP,
            comprasElectronicas,
            dedFacturaElectronicaAnual: sCfg?.dedElectronicInvoice ? Math.min(round2(comprasElectronicas * 0.01), round2((Number(params.electronicInvoiceAnnualUvt) || 240) * uvt)) : 0,
            impuestoEstimado,
            retencionesEstimadas,
            saldoAPagar
        }
    };
};
globalThis.checkRentaDeclaration = checkRentaDeclaration;

/* === FIX R91: STABLE BIWEEKLY POCKET QUOTA === */
const getPocketPayrollMonthlyQuota = (pocket, refDate = currentDate) => {
    if (!pocket || !pocket.payrollDeduction) return 0;
    const effDate = (refDate instanceof Date && !Number.isNaN(refDate.getTime())) ? refDate : currentDate;
    const refMonthId = getMonthId(effDate);
    if (pocket.startDate && String(pocket.startDate).slice(0, 7) > refMonthId) return 0;

    const balance = round2((pocket.principal || 0) + (pocket.yields || 0));
    const goal = round2(pocket.goal || 0);
    const customQuota = round2(pocket.customQuota || 0);

    let netDeltaFromRefMonth = 0;
    let payrollSavedInRefMonth = 0;
    if (typeof financeData !== 'undefined' && Array.isArray(financeData?.transactions)) {
        const pIdStr = String(pocket.id || '');
        const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
        const closedFn = typeof isTxClosed === 'function' ? isTxClosed : ((txObj) => txObj.status !== 'pending');
        financeData.transactions.forEach((tx) => {
            if (!tx || tx.isDeleted || !closedFn(tx)) return;
            if (tx.isSharedTrip && tx.paidBy === 'companion') return;
            const fromPck = String(tx.account || '') === pIdStr;
            const toPck = Boolean(tx.toAccount && String(tx.toAccount) === pIdStr);
            if (!fromPck && !toPck) return;
            const txMId = typeof getTxMonthId === 'function' ? getTxMonthId(tx) : String(tx.monthId || '');
            if (!txMId || txMId < refMonthId) return;
            const amt = round2(tx.amount || 0);
            if (amt <= 0) return;

            if (tx.type === 'transfer') {
                if (toPck && !fromPck) {
                    netDeltaFromRefMonth = round2(netDeltaFromRefMonth + amt);
                    if (txMId === refMonthId && String(tx.account || '') === '__PAYROLL_DEDUCTION__') {
                        payrollSavedInRefMonth = round2(payrollSavedInRefMonth + amt);
                    }
                }
                else if (fromPck && !toPck) netDeltaFromRefMonth = round2(netDeltaFromRefMonth - amt);
            } else if (fromPck) {
                if (tx.type === 'income') {
                    netDeltaFromRefMonth = round2(netDeltaFromRefMonth + amt);
                    if (txMId === refMonthId && (tx.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripFn(tx.description || '')))) {
                        payrollSavedInRefMonth = round2(payrollSavedInRefMonth + amt);
                    }
                } else if (tx.type === 'expense') {
                    netDeltaFromRefMonth = round2(netDeltaFromRefMonth - amt);
                }
            }
        });
    }

    if (goal > 0) {
        const remainingNow = Math.max(0, round2(goal - balance));
        if (remainingNow <= 0 && payrollSavedInRefMonth <= 0) return 0;

        const balanceAtMonthStart = Math.max(0, round2(balance - netDeltaFromRefMonth));
        const remainingAtMonthStart = Math.max(remainingNow, round2(goal - balanceAtMonthStart));
        if (remainingAtMonthStart <= 0) return 0;

        let activeQuota = customQuota;
        if (activeQuota <= 0 && pocket.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(String(pocket.targetDate))) {
            const startMId = (pocket.startDate && /^\d{4}-\d{2}/.test(String(pocket.startDate)))
                ? String(pocket.startDate).slice(0, 7)
                : refMonthId;
            const effMId = startMId > refMonthId ? startMId : refMonthId;
            const [sy, sm] = effMId.split('-').map(Number);
            const anchorDay = (pocket.startDate && /^\d{4}-\d{2}-\d{2}$/.test(String(pocket.startDate)))
                ? (parseInt(String(pocket.startDate).slice(8, 10), 10) || 1)
                : 1;
            const [ey, em, ed] = String(pocket.targetDate).split('-').map(Number);
            const monthsLeft = Math.max(1, (ey - sy) * 12 + (em - sm) + (ed > anchorDay ? 1 : 0));
            activeQuota = round2(remainingAtMonthStart / monthsLeft);
        }
        return activeQuota > 0 ? Math.min(remainingAtMonthStart, activeQuota) : 0;
    }

    return customQuota > 0 ? customQuota : 0;
};

const calcArt383TableUVT = (uvtBase, opts = {}) => {
    const b = Math.max(0, Number(uvtBase) || 0);
    const useReform = opts && typeof opts === 'object'
        ? (opts.isReform2027 !== undefined ? Boolean(opts.isReform2027) : isRescateFiscalRegime(opts.params || opts))
        : false;
    const isPublicForce = Boolean(opts?.isPublicForce);
    if (!useReform || isPublicForce) {
        if (b <= 95) return 0;
        if (b <= 150) return (b - 95) * 0.19;
        if (b <= 360) return (b - 150) * 0.28 + 10;
        if (b <= 640) return (b - 360) * 0.33 + 69;
        if (b <= 945) return (b - 640) * 0.35 + 162;
        if (b <= 2300) return (b - 945) * 0.37 + 268;
        return (b - 2300) * 0.39 + 770;
    }
    if (b <= 65) return 0;
    if (b <= 95) return (b - 65) * 0.09;
    if (b <= 150) return (b - 95) * 0.19 + 3;
    if (b <= 360) return (b - 150) * 0.28 + 13;
    if (b <= 640) return (b - 360) * 0.33 + 72;
    if (b <= 945) return (b - 640) * 0.35 + 164;
    if (b <= 2300) return (b - 945) * 0.37 + 271;
    return (b - 2300) * 0.39 + 772;
};
globalThis.calcArt383TableUVT = calcArt383TableUVT;

const resolveNonSalaryMonthBreakdown = (config = {}, monthIdx = new Date().getMonth()) => {
    const targetMonthStr = String(monthIdx);
    const isBiweekly = config?.frequency === 'biweekly';
    let total = 0, taxable = 0;
    let total1Q = 0, total2Q = 0;
    let taxable1Q = 0, taxable2Q = 0;
    let activeCount = 0;

    if (Array.isArray(config?.nonSalaryItems)) {
        if (config.hasNonSalary !== false) {
            config.nonSalaryItems.forEach(item => {
                const rawAmt = round2(item?.amount || 0);
                if (rawAmt <= 0) return;
                const rawMonth = item?.month !== undefined ? String(item.month) : 'all';
                const normMonth = (rawMonth === 'biweekly_each' || rawMonth === 'all_1q' || rawMonth === 'all_2q' || rawMonth === 'all_split')
                    ? 'all'
                    : rawMonth;
                if (normMonth !== 'all' && normMonth !== targetMonthStr) return;

                const pMode = item?.periodMode || (
                    rawMonth === 'biweekly_each' ? 'each_quincena' :
                    rawMonth === 'all_1q' ? 'monthly_1q' :
                    rawMonth === 'all_2q' ? 'monthly_2q' :
                    normMonth === 'all' ? 'monthly_split' : 'single_month'
                );
                const qTarget = item?.quincenaTarget || (
                    pMode === 'each_quincena' ? 'both' :
                    pMode === 'monthly_1q' ? '1Q' :
                    pMode === 'monthly_2q' ? '2Q' : 'split'
                );

                let itemMonthTotal = rawAmt;
                let item1Q = 0;
                let item2Q = 0;

                if (normMonth === 'all' && pMode === 'each_quincena') {
                    item1Q = rawAmt;
                    item2Q = rawAmt;
                    itemMonthTotal = round2(rawAmt * 2);
                } else if (!isBiweekly) {
                    itemMonthTotal = rawAmt;
                    item1Q = round2(rawAmt / 2);
                    item2Q = round2(rawAmt - item1Q);
                } else if (qTarget === '1Q' || pMode === 'monthly_1q') {
                    itemMonthTotal = rawAmt;
                    item1Q = rawAmt;
                    item2Q = 0;
                } else if (qTarget === '2Q' || pMode === 'monthly_2q') {
                    itemMonthTotal = rawAmt;
                    item1Q = 0;
                    item2Q = rawAmt;
                } else {
                    itemMonthTotal = rawAmt;
                    item1Q = round2(rawAmt / 2);
                    item2Q = round2(rawAmt - item1Q);
                }

                total = round2(total + itemMonthTotal);
                total1Q = round2(total1Q + item1Q);
                total2Q = round2(total2Q + item2Q);
                if (item?.taxable !== false) {
                    taxable = round2(taxable + itemMonthTotal);
                    taxable1Q = round2(taxable1Q + item1Q);
                    taxable2Q = round2(taxable2Q + item2Q);
                }
                activeCount++;
            });
        }
    } else {
        const legacy = round2(config?.nonSalary || 0);
        if (legacy > 0 && config?.hasNonSalary !== false) {
            total = legacy;
            taxable = legacy;
            total1Q = round2(legacy / 2);
            total2Q = round2(legacy - total1Q);
            taxable1Q = total1Q;
            taxable2Q = total2Q;
            activeCount = 1;
        }
    }

    return { total, taxable, total1Q, total2Q, taxable1Q, taxable2Q, activeCount };
};
globalThis.resolveNonSalaryMonthBreakdown = resolveNonSalaryMonthBreakdown;

const calculateLaborMetrics = (config, today = new Date(), customParams = null, overrideTransport = null, capOverrides = null) => {
    const params = customParams || getTaxParams();
    const uvt = round2(params.uvt || 52374);
    const smmlv = round2(params.smmlv || 1750905);
    const rawTransport = round2(params.transportAid || 249095);

    const basic = round2(config.basicSalary || 0);

    // Cálculo dinámico de pagos no salariales para el mes evaluado (today) y su corte 1Q/2Q
    const nsBreakdown = resolveNonSalaryMonthBreakdown(config, today.getMonth());
    let nonSalary = nsBreakdown.total;
    let taxableNonSalary = nsBreakdown.taxable;
    const nonSalary1Q = nsBreakdown.total1Q;
    const nonSalary2Q = nsBreakdown.total2Q;
    const taxableNonSalary1Q = nsBreakdown.taxable1Q;
    const taxableNonSalary2Q = nsBreakdown.taxable2Q;

    // Detección Salario Integral (Art. 132 CST: piso legal estricto de 13 SMMLV e IBC sobre el 70%)
        const isReform2027 = isRescateFiscalRegime(params);
    const workerType = (isReform2027 && config?.workerType === 'independent') ? 'independent' : 'employee';
    const isIndependent = workerType === 'independent';
    const isPublicForce = !isIndependent && Boolean(config?.isPublicForce);
    const arlClass = isIndependent ? Math.max(0, Math.min(5, parseInt(config?.arlClass, 10) || 0)) : 0;
    const arlRatePct = isIndependent ? (ARL_RATES_PCT_BY_CLASS[arlClass] || 0) : 0;

    const minIntegral13Smmlv = smmlv > 0 ? round2(smmlv * 13) : 0;
    const canBeIntegral = !isIndependent && minIntegral13Smmlv > 0 && basic >= minIntegral13Smmlv;
    const isIntegral = Boolean(!isIndependent && config.isIntegral && canBeIntegral);
    const integralFactor70 = isIntegral ? round2(basic * 0.70) : 0;
    const integralFactor30 = isIntegral ? round2(basic - integralFactor70) : 0;

    const totalRemuneration = round2(basic + nonSalary);
    const nonSalaryCapRatio = (params.nonSalaryCapPct || 40) / 100;
    const maxNonSalary = isIndependent ? 0 : round2(totalRemuneration * nonSalaryCapRatio);
    const excessNonSalary = (!isIndependent && nonSalary > maxNonSalary) ? round2(nonSalary - maxNonSalary) : 0;
    let rawIbc = 0;
    let ibc = 0;
    if (isIndependent) {
        rawIbc = round2(totalRemuneration * 0.40);
        if (totalRemuneration > 0) {
            const indepFloor = (smmlv > 0 && totalRemuneration >= smmlv) ? smmlv : 0;
            ibc = indepFloor > 0
                ? Math.min(Math.max(indepFloor, rawIbc), round2(smmlv * 25))
                : (smmlv > 0 ? 0 : rawIbc);
        }
    } else {
        const ibcSalaryBase = isIntegral ? integralFactor70 : basic;
        rawIbc = round2(ibcSalaryBase + excessNonSalary);
        ibc = smmlv > 0 ? Math.min(rawIbc, round2(smmlv * 25)) : rawIbc;
    }

    const isEligibleTransport = (isIntegral || isIndependent) ? false : ((config.transportAuto !== false) ? (basic > 0 && basic <= round2(smmlv * 2)) : (basic > 0));
    const payTransportInNet = config.transportPayNet !== undefined ? !!config.transportPayNet : true;
    const includeTransportInBenefits = config.transportInBenefits !== undefined ? !!config.transportInBenefits : true;

    const effectiveTransport = isIndependent ? 0 : (overrideTransport !== null ? round2(overrideTransport) : ((isEligibleTransport && payTransportInNet) ? rawTransport : 0));
    const benefitsTransport = (!isIndependent && isEligibleTransport && includeTransportInBenefits) ? rawTransport : 0;

    const healthRatePct = ibc > 0 ? calcWorkerHealthRatePct(ibc, smmlv, { isReform2027, workerType }) : (isIndependent ? 12.5 : 4.0);
    const pensionRatePct = isIndependent ? 16.0 : 4.0;
    const health = round2(ibc * (healthRatePct / 100));
    const pension = round2(ibc * (pensionRatePct / 100));
    const arl = isIndependent && ibc > 0 ? round2(ibc * (arlRatePct / 100)) : 0;
    const effRuleYear = parseInt(params.year, 10) || today.getFullYear();
    const isPilaWithheldByClient = Boolean(isIndependent && (effRuleYear > 2027 || (effRuleYear === 2027 && today.getMonth() >= 3)));
    const employerExtraParafiscal23 = (!isIndependent && isReform2027 && smmlv > 0 && ibc > round2(smmlv * 3))
        ? round2((ibc - round2(smmlv * 3)) * 0.23)
        : 0;

let fsp = 0;
    const fspThreshold = round2(smmlv * (params.fspSmmlvThreshold || 4));
    if (ibc >= fspThreshold && smmlv > 0) {
        if (ibc < round2(smmlv * 16)) fsp = ibc * 0.01;
        else if (ibc <= round2(smmlv * 17)) fsp = ibc * 0.012;
        else if (ibc <= round2(smmlv * 18)) fsp = ibc * 0.014;
        else if (ibc <= round2(smmlv * 19)) fsp = ibc * 0.016;
        else if (ibc <= round2(smmlv * 20)) fsp = ibc * 0.018;
        else fsp = ibc * 0.02;
    }
    fsp = round2(fsp);

    // Base tributaria (Art. 103 E.T.): Solo suman los conceptos no salariales marcados con "Base Retefuente"
    const ingresosBrutos = round2(basic + taxableNonSalary);
                 const incrngo = round2(health + pension + fsp + arl);
                 const rentaLiquida = Math.max(0, round2(ingresosBrutos - incrngo));

    const skipDeductions = !!(capOverrides && capOverrides.skipDeductions);
    const dedPrepaid = skipDeductions ? 0 : Math.min(round2(config.dedPrepaid || 0), round2((params.prepaidMonthlyUvt || 16) * uvt));
    const dedHousing = skipDeductions ? 0 : Math.min(round2(config.dedHousing || 0), round2((params.housingMonthlyUvt || 100) * uvt));
    const dedDependents = (!skipDeductions && config.dedDependents) ? Math.min(round2(ingresosBrutos * 0.10), round2((params.dependentsMonthlyUvt || 32) * uvt)) : 0;
    const dedVoluntary = skipDeductions ? 0 : Math.min(round2(config.dedVoluntary || 0), Math.min(round2(ingresosBrutos * 0.30), round2(((params.voluntaryAnnualUvt || 3800) / 12) * uvt)));
    const totalDeduccionesArt387 = round2(dedPrepaid + dedHousing + dedDependents);
    const baseNeta25 = Math.max(0, round2(rentaLiquida - totalDeduccionesArt387 - dedVoluntary));

    const retCapEval = params.retCapEval || 'monthly';
    const retOrder = params.retOrder || 'salary_first';

    const baseExempt25MonthlyCap = round2(((params.exempt25AnnualUvt || 790) / 12) * uvt);
    const baseGlobalUvtMonthlyCap = round2(((params.global40AnnualUvt || 1340) / 12) * uvt);

    let exempt25MonthlyCapCOP = baseExempt25MonthlyCap;
    let globalUvtMonthlyCapCOP = baseGlobalUvtMonthlyCap;

    if (retCapEval === 'annual') {
        let firstWorkedMonthIdx = 0;
        if (config.startDate && /^\d{4}-\d{2}-\d{2}$/.test(config.startDate)) {
            const [csY, csM] = config.startDate.split('-').map(Number);
            if (csY > today.getFullYear()) firstWorkedMonthIdx = 12;
            else if (csY === today.getFullYear()) firstWorkedMonthIdx = Math.max(0, csM - 1);
        }
        let raiseEffMonthStr = '';
        let oldBasicPrior = 0;
        if (config.lastRaise && config.lastRaise.effectiveMonth && config.lastRaise.oldBasic > 0) {
            const sched = config.raiseSchedule || {};
            const useRetro = !!(config.lastRaise.isRetro || sched.isRetro);
            raiseEffMonthStr = useRetro
                ? (config.lastRaise.retroFromMonth || sched.retroFromMonth || config.lastRaise.effectiveMonth)
                : config.lastRaise.effectiveMonth;
            oldBasicPrior = round2(config.lastRaise.oldBasic);
        }

        const annualEx25TotalCOP = round2((params.exempt25AnnualUvt || 790) * uvt);
        const annualGlobalTotalCOP = round2((params.global40AnnualUvt || 1340) * uvt);
        let remEx25COP = annualEx25TotalCOP;
        let remGlobalCOP = annualGlobalTotalCOP;

        for (let mIdx = firstWorkedMonthIdx; mIdx < today.getMonth(); mIdx++) {
            const mKey = `${today.getFullYear()}-${String(mIdx + 1).padStart(2, '0')}`;
            const mBasic = (raiseEffMonthStr && oldBasicPrior > 0 && mKey < raiseEffMonthStr) ? oldBasicPrior : basic;
            const mNs = resolveNonSalaryMonthBreakdown(config, mIdx);
            const mNonSal = mNs.total;
            const mTaxNonSal = mNs.taxable;
            const mTotRem = round2(mBasic + mNonSal);
            const mExcess = mNonSal > round2(mTotRem * nonSalaryCapRatio) ? round2(mNonSal - round2(mTotRem * nonSalaryCapRatio)) : 0;
            const mIsIntegral = Boolean(config.isIntegral && minIntegral13Smmlv > 0 && mBasic >= minIntegral13Smmlv);
            const mBaseIbc = mIsIntegral ? round2(mBasic * 0.70) : mBasic;
            const mRawIbc = round2(mBaseIbc + mExcess);
            const mIbc = smmlv > 0 ? Math.min(mRawIbc, round2(smmlv * 25)) : mRawIbc;
            let mFsp = 0;
            if (mIbc >= fspThreshold && smmlv > 0) {
                if (mIbc < round2(smmlv * 16)) mFsp = mIbc * 0.01;
                else if (mIbc <= round2(smmlv * 17)) mFsp = mIbc * 0.012;
                else if (mIbc <= round2(smmlv * 18)) mFsp = mIbc * 0.014;
                else if (mIbc <= round2(smmlv * 19)) mFsp = mIbc * 0.016;
                else if (mIbc <= round2(smmlv * 20)) mFsp = mIbc * 0.018;
                else mFsp = mIbc * 0.02;
            }
            const mEffIbc = isIndependent
                            ? ((smmlv > 0 && mTotRem >= smmlv) ? Math.min(Math.max(smmlv, round2(mTotRem * 0.40)), round2(smmlv * 25)) : 0)
                            : mIbc;
                         const mHRate = mEffIbc > 0 ? calcWorkerHealthRatePct(mEffIbc, smmlv, { isReform2027, workerType }) : 0;
                         const mPRate = mEffIbc > 0 ? (isIndependent ? 16 : 4) : 0;
                         const mIngBrutos = round2(mBasic + mTaxNonSal);
                         const mIncrngo = round2(round2(mEffIbc * (mHRate / 100)) + round2(mEffIbc * (mPRate / 100)) + round2(isIndependent ? (mEffIbc * (arlRatePct / 100)) : 0) + round2(mFsp));
            const mRentaLiq = Math.max(0, round2(mIngBrutos - mIncrngo));
            const mDedDep = (!skipDeductions && config.dedDependents) ? Math.min(round2(mIngBrutos * 0.10), round2((params.dependentsMonthlyUvt || 32) * uvt)) : 0;
            const mDedVol = skipDeductions ? 0 : Math.min(round2(config.dedVoluntary || 0), Math.min(round2(mIngBrutos * 0.30), round2(((params.voluntaryAnnualUvt || 3800) / 12) * uvt)));
            const mArt387 = round2(dedPrepaid + dedHousing + mDedDep);
            const mBase25 = Math.max(0, round2(mRentaLiq - mArt387 - mDedVol));

            const mEx25 = Math.min(round2(mBase25 * 0.25), remEx25COP);
            const mBenBruto = round2(mArt387 + mDedVol + mEx25);
            const mBenLim = Math.min(mBenBruto, round2(mRentaLiq * 0.40), remGlobalCOP);
            remEx25COP = Math.max(0, round2(remEx25COP - mEx25));
            remGlobalCOP = Math.max(0, round2(remGlobalCOP - mBenLim));
        }
        exempt25MonthlyCapCOP = remEx25COP;
        globalUvtMonthlyCapCOP = remGlobalCOP;
    }

    if (capOverrides) {
        if (capOverrides.exempt25CapCOP !== undefined) exempt25MonthlyCapCOP = Math.max(0, round2(capOverrides.exempt25CapCOP));
        if (capOverrides.globalUvtCapCOP !== undefined) globalUvtMonthlyCapCOP = Math.max(0, round2(capOverrides.globalUvtCapCOP));
    }

    const exempt25 = Math.min(round2(baseNeta25 * 0.25), exempt25MonthlyCapCOP);
    const totalBeneficiosBrutos = round2(totalDeduccionesArt387 + dedVoluntary + exempt25);
    const beneficiosLimitados = Math.min(totalBeneficiosBrutos, round2(rentaLiquida * 0.40), globalUvtMonthlyCapCOP);

    const baseGravable = Math.max(0, round2(rentaLiquida - beneficiosLimitados));
    const numeroUVT = uvt > 0 ? round2(baseGravable / uvt) : 0;
    const retProc = config.retProc !== undefined ? String(config.retProc) : '1';

    let ret = 0, effectiveRetPct = 0;
                 if (retProc === '1') {
                     ret = round2(calcArt383TableUVT(numeroUVT, { isReform2027, isPublicForce }) * uvt);
        effectiveRetPct = baseGravable > 0 ? round2((ret / baseGravable) * 100) : 0;
    } else if (retProc === '2') {
        effectiveRetPct = round2(config.retPct || 0);
        ret = round2(baseGravable * (effectiveRetPct / 100));
    }

    let payrollDebtDeductions = 0;
    const targetMonthId = getMonthId(today);
    
    financeData.customAccounts.filter(a => a.category === 'debt' && a.payrollDeduction).forEach(d => {
        const bal = round2(financeData.transactions.filter(t => !t.isDeleted && (t.account === d.id || t.toAccount === d.id) && getTxMonthId(t) <= targetMonthId && isTxClosed(t)).reduce((s, t) => {
            if (t.account === d.id) return s + (t.type === 'income' ? -t.amount : t.amount);
            if (t.type === 'transfer' && t.toAccount === d.id) return s - t.amount;
            return s;
        }, 0));
        
        if (bal > 0) {
            const qInfo = getDebtMonthlyQuotaBreakdown(d, bal, { refDate: today });
            payrollDebtDeductions = round2(payrollDebtDeductions + qInfo.totalQuota);
        }
    });

    let payrollSavingsDeductions = 0;
    (financeData.pockets || []).filter(p => p.payrollDeduction).forEach(p => {
        const pQuota = getPocketPayrollMonthlyQuota(p, today);
        if (pQuota > 0) {
            payrollSavingsDeductions = round2(payrollSavingsDeductions + pQuota);
        }
    });

    const totalPayrollDeductions = round2(payrollDebtDeductions + payrollSavingsDeductions);
    const grossNet = round2(basic + effectiveTransport + nonSalary - health - pension - fsp - arl - ret);
    const net = Math.max(0, round2(grossNet - totalPayrollDeductions));
    const biweeklyRetMode = config.biweeklyRetMode || 'prorated';
    const biweeklyLey1393Mode = config.biweeklyLey1393Mode === 'per_cut_reconcile' ? 'per_cut_reconcile' : 'consolidated';

    const basic1Q = round2(basic / 2);
    const basic2Q = round2(basic - basic1Q);
    const transp1Q = round2(effectiveTransport / 2);
    const transp2Q = round2(effectiveTransport - transp1Q);
    const gross1Q = round2(basic1Q + transp1Q + nonSalary1Q);
    const gross2Q = round2(basic2Q + transp2Q + nonSalary2Q);

    const getFspRateForIbc = (targetIbc) => {
        if (!(targetIbc >= fspThreshold && smmlv > 0)) return 0;
        if (targetIbc < round2(smmlv * 16)) return 0.01;
        if (targetIbc <= round2(smmlv * 17)) return 0.012;
        if (targetIbc <= round2(smmlv * 18)) return 0.014;
        if (targetIbc <= round2(smmlv * 19)) return 0.016;
        if (targetIbc <= round2(smmlv * 20)) return 0.018;
        return 0.02;
    };

    const ssTotal = round2(health + pension + fsp + arl);
    let health1Q = round2(health / 2);
    let health2Q = round2(health - health1Q);
    let pension1Q = round2(pension / 2);
    let pension2Q = round2(pension - pension1Q);
    let fsp1Q = round2(fsp / 2);
    let fsp2Q = round2(fsp - fsp1Q);
    let arl1Q = round2(arl / 2);
    let arl2Q = round2(arl - arl1Q);
    let ss1Q = round2(health1Q + pension1Q + fsp1Q + arl1Q);
    let ss2Q = round2(ssTotal - ss1Q);

    if (Math.abs(nonSalary1Q - nonSalary2Q) >= 0.01 && ssTotal > 0) {
        const symNonSal = round2(Math.min(nonSalary1Q, nonSalary2Q) * 2);
        const symTotRem = round2(basic + symNonSal);
        let symIbc = 0;
        if (isIndependent) {
            const symRaw = round2(symTotRem * 0.40);
            if (symTotRem > 0) {
                const symFloor = (smmlv > 0 && symTotRem >= smmlv) ? smmlv : 0;
                symIbc = symFloor > 0 ? Math.min(Math.max(symFloor, symRaw), round2(smmlv * 25)) : (smmlv > 0 ? 0 : symRaw);
            }
        } else {
            const symMaxNs = round2(symTotRem * nonSalaryCapRatio);
            const symExc = symNonSal > symMaxNs ? round2(symNonSal - symMaxNs) : 0;
            const symBase = isIntegral ? integralFactor70 : basic;
            const symRaw = round2(symBase + symExc);
            symIbc = smmlv > 0 ? Math.min(symRaw, round2(smmlv * 25)) : symRaw;
        }
        const symFsp = Math.min(fsp, round2(symIbc * getFspRateForIbc(symIbc)));
        const symHRate = symIbc > 0 ? calcWorkerHealthRatePct(symIbc, smmlv, { isReform2027, workerType }) : (isIndependent ? 12.5 : 4.0);
        const symHealth = Math.min(health, round2(symIbc * (symHRate / 100)));
        const symPension = Math.min(pension, round2(symIbc * (pensionRatePct / 100)));
        const symArl = Math.min(arl, round2(isIndependent && symIbc > 0 ? (symIbc * (arlRatePct / 100)) : 0));

        const splitComp = (tot, symTot) => {
            const b1 = round2(symTot / 2);
            const b2 = round2(symTot - b1);
            const ext = Math.max(0, round2(tot - symTot));
            return nonSalary1Q > nonSalary2Q
                ? [round2(b1 + ext), b2]
                : [b1, round2(b2 + ext)];
        };

        [health1Q, health2Q] = splitComp(health, symHealth);
        [pension1Q, pension2Q] = splitComp(pension, symPension);
        [fsp1Q, fsp2Q] = splitComp(fsp, symFsp);
        [arl1Q, arl2Q] = splitComp(arl, symArl);
        ss1Q = round2(health1Q + pension1Q + fsp1Q + arl1Q);
        ss2Q = round2(ssTotal - ss1Q);
    }

    const ss1QConsolidated = ss1Q;
    const ss2QConsolidated = ss2Q;
    let excess1Q = 0;
    let ley1393SsReconcile2Q = 0;

    // Modo B (Por corte 1Q + reliquidación en 2Q): liquida Ley 1393 sobre lo devengado en 1Q y cuadra PILA en 2Q
    if (!isIndependent && biweeklyLey1393Mode === 'per_cut_reconcile' && ssTotal > 0 && nonSalary1Q > 0) {
        const salIbcBaseMonth = isIntegral ? integralFactor70 : basic;
        const maxIbcMonth = smmlv > 0 ? round2(smmlv * 25) : 0;
        const alreadyAtMaxCap = maxIbcMonth > 0 && salIbcBaseMonth >= maxIbcMonth;

        if (!alreadyAtMaxCap) {
            const rem1Q = round2(basic1Q + nonSalary1Q);
            const maxNs1Q = round2(rem1Q * nonSalaryCapRatio);
            excess1Q = nonSalary1Q > maxNs1Q ? round2(nonSalary1Q - maxNs1Q) : 0;

            if (excess1Q > 0) {
                const ibcBase1Q = isIntegral ? round2(integralFactor70 / 2) : basic1Q;
                const rawIbc1Q = round2(ibcBase1Q + excess1Q);
                const ibc1Q = maxIbcMonth > 0 ? Math.min(rawIbc1Q, maxIbcMonth) : rawIbc1Q;
                const hRate1Q = ibc1Q > 0
                    ? calcWorkerHealthRatePct(Math.max(ibc, ibc1Q), smmlv, { isReform2027, workerType })
                    : 4.0;
                const fspRefIbc1Q = salIbcBaseMonth >= fspThreshold ? Math.max(salIbcBaseMonth, ibc1Q) : ibc1Q;
                health1Q = round2(ibc1Q * (hRate1Q / 100));
                health2Q = round2(health - health1Q);
                pension1Q = round2(ibc1Q * (pensionRatePct / 100));
                pension2Q = round2(pension - pension1Q);
                fsp1Q = round2(ibc1Q * getFspRateForIbc(fspRefIbc1Q));
                fsp2Q = round2(fsp - fsp1Q);
                ss1Q = round2(health1Q + pension1Q + fsp1Q + arl1Q);
                ss2Q = round2(ssTotal - ss1Q);
                ley1393SsReconcile2Q = round2(ss1Q - ss1QConsolidated);
            }
        }
    }

    let ret1Q = biweeklyRetMode === 'second_half' ? 0 : round2(ret / 2);
    let ret2Q = biweeklyRetMode === 'second_half' ? ret : round2(ret - ret1Q);

    if (biweeklyRetMode !== 'second_half' && ret > 0 && (Math.abs(taxableNonSalary1Q - taxableNonSalary2Q) >= 0.01 || Math.abs(ss1QConsolidated - ss2QConsolidated) >= 0.01)) {
        const symTaxNs = round2(Math.min(taxableNonSalary1Q, taxableNonSalary2Q) * 2);
        const symIngBrutos = round2(basic + symTaxNs);
        const symIncrngo = round2(Math.min(ss1QConsolidated, ss2QConsolidated) * 2);
        const symRentaLiq = Math.max(0, round2(symIngBrutos - symIncrngo));
        const symDedDep = (!skipDeductions && config.dedDependents) ? Math.min(round2(symIngBrutos * 0.10), round2((params.dependentsMonthlyUvt || 32) * uvt)) : 0;
        const symDedVol = skipDeductions ? 0 : Math.min(round2(config.dedVoluntary || 0), Math.min(round2(symIngBrutos * 0.30), round2(((params.voluntaryAnnualUvt || 3800) / 12) * uvt)));
        const symArt387 = round2(dedPrepaid + dedHousing + symDedDep);
        const symBase25 = Math.max(0, round2(symRentaLiq - symArt387 - symDedVol));
        const symEx25 = Math.min(round2(symBase25 * 0.25), exempt25MonthlyCapCOP);
        const symBenLim = Math.min(round2(symArt387 + symDedVol + symEx25), round2(symRentaLiq * 0.40), globalUvtMonthlyCapCOP);
        const symBaseGrav = Math.max(0, round2(symRentaLiq - symBenLim));
        const symUvt = uvt > 0 ? round2(symBaseGrav / uvt) : 0;
        let symRetTotal = 0;
        if (retProc === '1') symRetTotal = round2(calcArt383TableUVT(symUvt, { isReform2027, isPublicForce }) * uvt);
        else if (retProc === '2') symRetTotal = round2(symBaseGrav * (effectiveRetPct / 100));
        symRetTotal = Math.min(ret, symRetTotal);

        const baseRet1 = round2(symRetTotal / 2);
        const baseRet2 = round2(symRetTotal - baseRet1);
        const extraRet = round2(ret - symRetTotal);
        const bonusIn1Q = taxableNonSalary1Q > taxableNonSalary2Q || (Math.abs(taxableNonSalary1Q - taxableNonSalary2Q) < 0.01 && nonSalary1Q > nonSalary2Q);
        if (bonusIn1Q) {
            ret1Q = Math.max(0, Math.min(ret, round2(baseRet1 + extraRet)));
            ret2Q = Math.max(0, round2(ret - ret1Q));
        } else {
            ret2Q = Math.max(0, Math.min(ret, round2(baseRet2 + extraRet)));
            ret1Q = Math.max(0, round2(ret - ret2Q));
        }
    }

    const ded1Q = round2(totalPayrollDeductions / 2);
    const ded2Q = round2(totalPayrollDeductions - ded1Q);

    const rawNet1Q = round2(gross1Q - ss1Q - ret1Q - ded1Q);
    const rawNet2Q = round2(gross2Q - ss2Q - ret2Q - ded2Q);
    const net1Q = Math.max(0, rawNet1Q < 0 ? 0 : (rawNet2Q < 0 ? round2(rawNet1Q + rawNet2Q) : rawNet1Q));
    const net2Q = Math.max(0, rawNet1Q < 0 ? round2(rawNet2Q + rawNet1Q) : rawNet2Q);

    let startObj = new Date(today.getFullYear(), 0, 1);
    if (config.startDate) {
        const [sy, sm, sd] = config.startDate.split('-').map(Number);
        startObj = new Date(sy, sm - 1, sd);
    }

    const currentYear = today.getFullYear();
    const currentMonthIdx = today.getMonth();
    const startOfYear = new Date(currentYear, 0, 1);
    const daysYear = startObj > today ? 0 : calcCommercialDays(startObj > startOfYear ? startObj : startOfYear, today);
    const semStartMonth = currentMonthIdx < 6 ? 0 : 6;
    const semStart = new Date(currentYear, semStartMonth, 1);
    const daysSemester = startObj > today ? 0 : calcCommercialDays(startObj > semStart ? startObj : semStart, today);
    const daysTotalContract = startObj > today ? 0 : calcCommercialDays(startObj, today);

    // Motor de Promedios Salariales (Art. 253, 306 y 192 CST Colombia)
    const baseMensualEstandar = round2(basic + benefitsTransport);
    let variableIncomeSemester = 0;
    let variableIncomeSem1 = 0;
    let variableIncomeSem2 = 0;
    let variableIncomeYear = 0;
    const excludedNonVariableRegex = /anticipo|adelanto|cesant[ií]a|interes(es)?\s*(de\s*)?cesant|vacacion|disfrutad|compensad|prima\b|parcial|liquidaci[oó]n|retroactivo/i;

    financeData.transactions.forEach(t => {
        if (!t.isDeleted && !t.isAdjustment && t.type === 'income' && t.category && normalizeCategoryName(stripLeadingEmoji(t.category)).includes('nomina') && isTxClosed(t)) {
            const effDt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, today) : new Date(Number(t.id) || today.getTime());
            const ty = effDt.getFullYear();
            const tm = effDt.getMonth() + 1;
            if (ty === currentYear) {
                const mIdx = tm - 1;
                const descLower = String(t.description || '').toLowerCase();
                const subLower = String(t.subcategory || '').toLowerCase();
                const isBaseSalary = descLower.includes('nómina') && (t.subcategory === 'General' || !t.subcategory);
                const isExcludedConcept = !!(
                    t.isPayrollAdvance ||
                    t.benefitType ||
                    excludedNonVariableRegex.test(descLower) ||
                    excludedNonVariableRegex.test(subLower)
                );

                if (!isBaseSalary && !isExcludedConcept) {
                    const txVal = round2(t.amount);
                    variableIncomeYear = round2(variableIncomeYear + txVal);
                    if (mIdx < 6) variableIncomeSem1 = round2(variableIncomeSem1 + txVal);
                    else variableIncomeSem2 = round2(variableIncomeSem2 + txVal);
                    if (mIdx >= semStartMonth && mIdx <= currentMonthIdx) {
                        variableIncomeSemester = round2(variableIncomeSemester + txVal);
                    }
                }
            }
        }
    });

    let raiseStartObj = null;
    let oldMonthlyBase = 0;
    let isRetroApplied = false;
    if (config.lastRaise && config.lastRaise.effectiveMonth && config.lastRaise.oldBasic > 0) {
        const sched = config.raiseSchedule || {};
        const useRetroDate = !!(config.lastRaise.isRetro || sched.isRetro);
        const startMonthStr = useRetroDate
            ? (config.lastRaise.retroFromMonth || sched.retroFromMonth || config.lastRaise.effectiveMonth)
            : config.lastRaise.effectiveMonth;
        const startPeriodStr = useRetroDate
            ? (config.lastRaise.retroFromPeriod || sched.retroFromPeriod || config.lastRaise.effectivePeriod)
            : config.lastRaise.effectivePeriod;

        const [ry, rm] = startMonthStr.split('-').map(Number);
        const effDay = startPeriodStr === '2Q' ? 16 : 1;
        raiseStartObj = new Date(ry, rm - 1, effDay);
        isRetroApplied = useRetroDate && startMonthStr !== config.lastRaise.effectiveMonth;

        const oldEligibleTransp = (config.transportAuto !== false)
            ? (config.lastRaise.oldBasic > 0 && config.lastRaise.oldBasic <= round2(smmlv * 2))
            : (config.lastRaise.oldBasic > 0);
        const oldBenefitsTransp = (oldEligibleTransp && includeTransportInBenefits) ? rawTransport : 0;
        oldMonthlyBase = round2(config.lastRaise.oldBasic + oldBenefitsTransp);
    }

    const calcWeightedBaseBetween = (periodStart, periodEnd, totalDays) => {
        if (!raiseStartObj || oldMonthlyBase <= 0 || totalDays <= 0 || raiseStartObj <= periodStart) {
            return { avgBase: baseMensualEstandar, usedAverage: false, oldDays: 0, newDays: totalDays };
        }
        if (raiseStartObj > periodEnd) {
            return { avgBase: oldMonthlyBase, usedAverage: false, oldDays: totalDays, newDays: 0 };
        }
        const dayBeforeRaise = new Date(raiseStartObj.getFullYear(), raiseStartObj.getMonth(), raiseStartObj.getDate() - 1);
        const rawOldDays = calcCommercialDays(periodStart, dayBeforeRaise);
        const oldDays = Math.min(totalDays, rawOldDays);
        const newDays = Math.max(0, totalDays - oldDays);
        if (oldDays <= 0) {
            return { avgBase: baseMensualEstandar, usedAverage: false, oldDays: 0, newDays: totalDays };
        }
        const avgBase = round2(((oldMonthlyBase * oldDays) + (baseMensualEstandar * newDays)) / totalDays);
        return { avgBase, usedAverage: true, oldDays, newDays };
    };

    const workedMonthsSem = daysSemester > 0 ? Math.max(1, round2(daysSemester / 30)) : 1;
    const workedMonthsYear = daysYear > 0 ? Math.max(1, round2(daysYear / 30)) : 1;

    const effSemStart = startObj > semStart ? startObj : semStart;
    const semWeighted = calcWeightedBaseBetween(effSemStart, today, daysSemester);
    const primaBase = round2(semWeighted.avgBase + (daysSemester > 0 ? (variableIncomeSemester / workedMonthsSem) : 0));
    const usedPrimaAverage = semWeighted.usedAverage || (daysSemester > 0 && variableIncomeSemester > 0);

    const threeMonthsAgo = new Date(today.getFullYear(), today.getMonth() - 3, today.getDate());
    const variedLast3Months = !!(raiseStartObj && raiseStartObj > threeMonthsAgo && raiseStartObj <= today);
    const effYearStart = startObj > startOfYear ? startObj : startOfYear;
    const yearWeighted = variedLast3Months
        ? calcWeightedBaseBetween(effYearStart, today, daysYear)
        : { avgBase: baseMensualEstandar, usedAverage: false, oldDays: 0, newDays: daysYear };
    const cesantiasBase = round2(yearWeighted.avgBase + (daysYear > 0 ? (variableIncomeYear / workedMonthsYear) : 0));
    const usedCesantiasAverage = yearWeighted.usedAverage || (daysYear > 0 && variableIncomeYear > 0);

    const jun30 = new Date(currentYear, 5, 30);
    const jul1 = new Date(currentYear, 6, 1);
    const dec30 = new Date(currentYear, 11, 30);
    const calcNetHalfPrimaFromBase = (pBase, semDays = 180) => {
        const safeDays = Math.max(0, Math.min(180, semDays));
        const halfBruta = round2((pBase * safeDays) / 360);
        const ex25 = Math.min(round2(halfBruta * 0.25), baseExempt25MonthlyCap, baseGlobalUvtMonthlyCap);
        const grav = Math.max(0, round2(halfBruta - ex25));
        const pUvt = uvt > 0 ? round2(grav / uvt) : 0;
        let rP = 0;
        if (retProc === '1') rP = round2(calcArt383TableUVT(pUvt, { isReform2027, isPublicForce }) * uvt);
                     else if (retProc === '2') rP = round2(grav * (effectiveRetPct / 100));
                     return { halfBruta, retPrima: rP, halfNeta: Math.max(0, round2(halfBruta - rP)) };
};

    const effSem1Start = startObj > startOfYear ? startObj : startOfYear;
    const sem1DaysFull = startObj > jun30 ? 0 : calcCommercialDays(effSem1Start, jun30);
    const sem1MonthsDiv = Math.max(1, round2(sem1DaysFull / 30));
    const projPrimaJunBase = round2(calcWeightedBaseBetween(effSem1Start, jun30, sem1DaysFull).avgBase + (sem1DaysFull > 0 ? (variableIncomeSem1 / sem1MonthsDiv) : 0));
    const primaJunCalc = calcNetHalfPrimaFromBase(projPrimaJunBase, sem1DaysFull);

    const effSem2Start = startObj > jul1 ? startObj : jul1;
    const sem2DaysFull = startObj > dec30 ? 0 : calcCommercialDays(effSem2Start, dec30);
    const sem2MonthsDiv = Math.max(1, round2(sem2DaysFull / 30));
    const projPrimaDecBase = round2(calcWeightedBaseBetween(effSem2Start, dec30, sem2DaysFull).avgBase + (sem2DaysFull > 0 ? (variableIncomeSem2 / sem2MonthsDiv) : 0));
    const primaDecCalc = calcNetHalfPrimaFromBase(projPrimaDecBase, sem2DaysFull);

    const fullYearDays = startObj > dec30 ? 0 : calcCommercialDays(effYearStart, dec30);
    const sep30 = new Date(currentYear, 8, 30);
    const variedBeforeYearEnd = !!(raiseStartObj && raiseStartObj > sep30 && raiseStartObj <= dec30);
    const fullYearMonthsDiv = Math.max(1, round2(fullYearDays / 30));
    const projCesantiasBase = round2((variedBeforeYearEnd
        ? calcWeightedBaseBetween(effYearStart, dec30, fullYearDays).avgBase
        : baseMensualEstandar) + (fullYearDays > 0 ? (variableIncomeYear / fullYearMonthsDiv) : 0));

    const noBenefits = isIntegral || isIndependent;
                 const zeroPrimaObj = { halfBruta: 0, retPrima: 0, halfNeta: 0 };
                 const effPrimaJunCalc = noBenefits ? zeroPrimaObj : primaJunCalc;
                 const effPrimaDecCalc = noBenefits ? zeroPrimaObj : primaDecCalc;
                 const effPrimaBase = noBenefits ? 0 : primaBase;
                 const effCesantiasBase = noBenefits ? 0 : cesantiasBase;
                 const effProjPrimaJunBase = noBenefits ? 0 : projPrimaJunBase;
                 const effProjPrimaDecBase = noBenefits ? 0 : projPrimaDecBase;
                 const effProjCesantiasBase = noBenefits ? 0 : projCesantiasBase;
                 const activePrimaCalc = currentMonthIdx < 6 ? effPrimaJunCalc : effPrimaDecCalc;
                 const halfPrimaBruta = activePrimaCalc.halfBruta;
                 const retPrima = activePrimaCalc.retPrima;
                 const halfPrimaNeta = activePrimaCalc.halfNeta;
                 const liqPrima = noBenefits ? 0 : round2((effPrimaBase * daysSemester) / 360);
                 const liqCesantias = noBenefits ? 0 : round2((effCesantiasBase * daysYear) / 360);
                 const liqIntereses = noBenefits ? 0 : round2((liqCesantias * daysYear * 0.12) / 360);
                 const vacDaysEarned = isIndependent ? 0 : round2((daysTotalContract * 15) / 360);
                 const vacDaysTaken = isIndependent ? 0 : Math.max(0, round2(config.vacDaysTaken || 0));
                 const vacDaysComp = isIndependent ? 0 : Math.max(0, round2(config.vacDaysComp || 0));
                 const pureTakenDays = config._combinedVacDays ? Math.max(0, round2(vacDaysTaken - vacDaysComp)) : vacDaysTaken;
                 const totalConfigVacDays = config._combinedVacDays ? vacDaysTaken : round2(vacDaysTaken + vacDaysComp);
                 const vacDaysPending = isIndependent ? 0 : Math.max(0, round2(vacDaysEarned - totalConfigVacDays));
                 const liqVacaciones = isIndependent ? 0 : round2((basic * vacDaysPending) / 30);

    const SHORT_MONTHS_ES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const benefitPayments = {
        primaJun: [],
        primaDec: [],
        cesantias: [],
        intereses: [],
        vacaciones: []
    };

    financeData.transactions.forEach(t => {
        if (t.isDeleted || !isTxClosed(t)) return;
        const isCurrYearCesFund = Boolean(
            t.isCesantiasFundDeposit &&
            t.benefitType === 'cesantias' &&
            Number(t.benefitCausationYear || 0) === currentYear
        );
        if (!isCurrYearCesFund && (t.isAdjustment || t.type !== 'income')) return;

        const txDate = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, today) : new Date(Number(t.id) || today.getTime());
        const txYear = isCurrYearCesFund ? currentYear : txDate.getFullYear();
        const txMonthIdx = txDate.getMonth();

        if (txYear !== currentYear) return;

        const amt = round2(t.amount || 0);
        if (amt <= 0) return;

        const catNorm = normalizeCategoryName(stripLeadingEmoji(t.category || ''));
        const subNorm = normalizeCategoryName(stripLeadingEmoji(t.subcategory || ''));
        const descNorm = normalizeCategoryName(t.description || '');
        let bType = t.benefitType || '';

        if (!bType) {
            if ((catNorm.includes('prima') || descNorm.includes('prima')) && !descNorm.includes('extralegal') && !catNorm.includes('nomina')) {
                bType = 'prima';
            } else if (catNorm.includes('cesant') || descNorm.includes('cesant')) {
                bType = (descNorm.includes('interes') || descNorm.includes('12%') || subNorm.includes('interes')) ? 'intereses_cesantias' : 'cesantias';
            } else if (catNorm.includes('vacacion') || descNorm.includes('vacacion')) {
                bType = 'vacaciones';
            }
        }

        const entry = { amount: amt, monthIdx: txMonthIdx, monthLabel: SHORT_MONTHS_ES[txMonthIdx] || '', dateObj: txDate, isFundDeposit: isCurrYearCesFund };
        if (bType === 'prima') {
            if (txMonthIdx <= 5) benefitPayments.primaJun.push(entry);
            else benefitPayments.primaDec.push(entry);
        } else if (bType === 'cesantias') {
            benefitPayments.cesantias.push(entry);
        } else if (bType === 'intereses_cesantias') {
            benefitPayments.intereses.push(entry);
        } else if (bType === 'vacaciones') {
            benefitPayments.vacaciones.push(entry);
        }
    });

    const summarizeBenefitPayments = (list) => {
        const sorted = [...list].sort((a, b) => a.monthIdx - b.monthIdx);
        const total = round2(sorted.reduce((s, p) => s + p.amount, 0));
        const months = [...new Set(sorted.map(p => p.monthLabel).filter(Boolean))];
        return { total, months, count: sorted.length, label: months.join(', ') };
    };

    const paidPrimaJun = summarizeBenefitPayments(benefitPayments.primaJun);
    const paidPrimaDec = summarizeBenefitPayments(benefitPayments.primaDec);
    const paidPrimaActiveSem = semStartMonth === 0 ? paidPrimaJun : paidPrimaDec;
    const paidCesantias = summarizeBenefitPayments(benefitPayments.cesantias);
    const paidIntereses = summarizeBenefitPayments(benefitPayments.intereses);
    const paidVacaciones = summarizeBenefitPayments(benefitPayments.vacaciones);

    const advPrima = paidPrimaActiveSem.total;
    const advCes = paidCesantias.total;
    const advInt = paidIntereses.total;
    const advVac = paidVacaciones.total;

    // Ajuste legal de Intereses de Cesantias (Ley 52/1975) por retiros parciales durante el ano:
    const projCesantiasAnnual = noBenefits ? 0 : round2((effProjCesantiasBase * fullYearDays) / 360);
                 const baseAnnualIntereses = noBenefits ? 0 : round2((projCesantiasAnnual * fullYearDays * 0.12) / 360);
    let partialCesUnaccruedAnnualInt = 0;
    let partialCesUnaccruedLiqInt = 0;
    if (!isIntegral && benefitPayments.cesantias.length > 0 && fullYearDays > 0) {
        benefitPayments.cesantias.forEach((p) => {
            if (!p || p.amount <= 0 || p.isFundDeposit || !(p.dateObj instanceof Date)) return;
            const isYearEndSettlement = p.monthIdx === 11 && p.dateObj.getDate() >= 25;
            const daysAtPay = isYearEndSettlement
                ? fullYearDays
                : Math.max(0, Math.min(fullYearDays, calcCommercialDays(effYearStart, p.dateObj)));
            const remYearDays = Math.max(0, fullYearDays - daysAtPay);
            if (remYearDays > 0) {
                partialCesUnaccruedAnnualInt = round2(partialCesUnaccruedAnnualInt + round2((p.amount * remYearDays * 0.12) / 360));
            }
            if (p.dateObj <= today && daysYear > 0) {
                const daysAtLiq = Math.min(daysYear, daysAtPay);
                const remLiqDays = Math.max(0, daysYear - daysAtLiq);
                if (remLiqDays > 0) {
                    partialCesUnaccruedLiqInt = round2(partialCesUnaccruedLiqInt + round2((p.amount * remLiqDays * 0.12) / 360));
                }
            }
        });
    }
    const projAnnualIntereses = noBenefits ? 0 : Math.max(0, round2(baseAnnualIntereses - partialCesUnaccruedAnnualInt));

    // Equivalencia en pesos de días disfrutados y días compensados ingresados manualmente
    const vacTakenAmount = round2((basic * pureTakenDays) / 30);
    const vacCompAmount = round2((basic * vacDaysComp) / 30);
    // Para compensadas/pagadas toma el mayor entre comprobante y días compensados (sin duplicar) + días disfrutados
    const vacPaidOrCompAmount = Math.max(advVac, vacCompAmount);
    const totalVacUsedAmount = round2(vacTakenAmount + vacPaidOrCompAmount);
    // Si hay comprobante de vacaciones que excede los días compensados ingresados, descuenta solo la diferencia en liquidación
    const extraReceiptVacDeduction = Math.max(0, round2(advVac - vacCompAmount));

    return {
        params, uvt, smmlv, basic,
                     isReform2027, taxRegime: isReform2027 ? 'rescate2027' : 'ley2277',
                     workerType, isIndependent, isPublicForce,
                     healthRatePct, pensionRatePct, arlClass, arlRatePct, arl, isPilaWithheldByClient, employerExtraParafiscal23,
                     isIntegral, canBeIntegral, minIntegral13Smmlv, integralFactor70, integralFactor30,
                     nonSalary, taxableNonSalary, nonSalary1Q, nonSalary2Q, taxableNonSalary1Q, taxableNonSalary2Q, excessNonSalary, ibc, effectiveTransport, benefitsTransport, health, pension, fsp,
        ingresosBrutos, incrngo, rentaLiquida, dedPrepaid, dedHousing, dedDependents, dedVoluntary, totalDeduccionesArt387,
        exempt25, exempt25MonthlyCapCOP, globalUvtMonthlyCapCOP, retCapEval, retOrder,
        totalBeneficiosBrutos, beneficiosLimitados, baseGravable, numeroUVT, retProc, effectiveRetPct, ret,
        net, grossNet, payrollDebtDeductions, payrollSavingsDeductions, biweeklyRetMode, biweeklyLey1393Mode, excess1Q, ley1393SsReconcile2Q, gross1Q, gross2Q, health1Q, health2Q, pension1Q, pension2Q, fsp1Q, fsp2Q, arl1Q, arl2Q, ss1Q, ss2Q, ret1Q, ret2Q, net1Q, net2Q,
        prestacionesBase: effProjCesantiasBase, primaBase: effPrimaBase, cesantiasBase: effCesantiasBase,
        projPrimaJunBase: effProjPrimaJunBase, projPrimaDecBase: effProjPrimaDecBase, projCesantiasBase: effProjCesantiasBase,
        projCesantiasAnnual, projAnnualIntereses, partialCesUnaccruedAnnualInt,
        halfPrimaJunNeta: effPrimaJunCalc.halfNeta, halfPrimaDecNeta: effPrimaDecCalc.halfNeta,
        halfPrimaJunBruta: effPrimaJunCalc.halfBruta, halfPrimaDecBruta: effPrimaDecCalc.halfBruta,
        retPrimaJun: effPrimaJunCalc.retPrima, retPrimaDec: effPrimaDecCalc.retPrima,
        usedPrimaAverage: isIntegral ? false : usedPrimaAverage,
        usedCesantiasAverage: isIntegral ? false : usedCesantiasAverage,
        semWeighted, yearWeighted, oldMonthlyBase, isRetroApplied,
        halfPrimaBruta, retPrima, halfPrimaNeta, daysYear, daysSemester, daysTotalContract, startObj, currentYear,
        vacDaysEarned, vacDaysTaken, pureTakenDays, vacDaysComp, vacDaysPending,
        vacTakenAmount, vacCompAmount, totalVacUsedAmount,
        paidPrimaJun, paidPrimaDec, paidPrimaActiveSem, paidCesantias, paidIntereses, paidVacaciones,
        liqPrima: isIntegral ? 0 : Math.max(0, round2(liqPrima - advPrima)),
        liqCesantias: isIntegral ? 0 : Math.max(0, round2(liqCesantias - advCes)),
        liqIntereses: isIntegral ? 0 : Math.max(0, round2(liqIntereses - partialCesUnaccruedLiqInt - advInt)),
        liqVacaciones: Math.max(0, round2(liqVacaciones - extraReceiptVacDeduction))
    };
};

const simulateExtraBonus = (config, bonusAmount, bonusType = 'non_salary', customParams = null) => {
    const bonus = Math.max(0, round2(bonusAmount));
    const params = customParams || getTaxParams();
    const retOrder = params.retOrder || 'salary_first';
    const retCapEval = params.retCapEval || 'monthly';
    const baseMetrics = calculateLaborMetrics(config, currentDate, params);

    if (bonus <= 0) {
        return {
            bonus: 0, bonusType, retOrder, retCapEval, baseMetrics, simMetrics: baseMetrics,
            deltaHealth: 0, deltaPension: 0, deltaFsp: 0, deltaSS: 0, deltaRet: 0, salaryRetImpact: 0,
            totalDeductions: 0, netBonus: 0, effectiveTaxRate: 0,
            crossedFsp: false, triggeredLey1393: false, deltaExcessLey1393: 0
        };
    }

    const existingItems = Array.isArray(config.nonSalaryItems) && config.hasNonSalary !== false ? config.nonSalaryItems : [];
    const simConfig = bonusType === 'salary'
        ? { ...config, basicSalary: round2((config.basicSalary || 0) + bonus) }
        : {
            ...config,
            hasNonSalary: true,
            nonSalaryItems: [...existingItems, { id: 'sim_extra_bonus', name: 'Bono Ocasional', amount: bonus, month: 'all', taxable: true }],
            nonSalary: round2((config.nonSalary || 0) + bonus)
        };

    const simMetrics = calculateLaborMetrics(simConfig, currentDate, params, baseMetrics.effectiveTransport);

    const deltaHealth = round2(simMetrics.health - baseMetrics.health);
    const deltaPension = round2(simMetrics.pension - baseMetrics.pension);
    const deltaFsp = round2(simMetrics.fsp - baseMetrics.fsp);
    const deltaSS = round2(deltaHealth + deltaPension + deltaFsp);

    let deltaRet = round2(simMetrics.ret - baseMetrics.ret);
    let salaryRetImpact = 0;

    if (retOrder === 'first_payment') {
        const isolatedIbc = deltaSS > 0 ? Math.max(0, round2(simMetrics.ibc - baseMetrics.ibc)) : 0;
        const bonusFirstConfig = {
            ...config,
            isIntegral: false,
            basicSalary: isolatedIbc,
            hasNonSalary: bonus > isolatedIbc,
            nonSalaryItems: bonus > isolatedIbc
                ? [{ id: 'sim_first_bonus', name: 'Bono Ocasional', amount: round2(bonus - isolatedIbc), month: 'all', taxable: true }]
                : [],
            nonSalary: bonus > isolatedIbc ? round2(bonus - isolatedIbc) : 0,
            transportAuto: false
        };
        const bonusFirstMetrics = calculateLaborMetrics(bonusFirstConfig, currentDate, { ...params, nonSalaryCapPct: 100 }, 0);
        deltaRet = bonusFirstMetrics.ret;

        const remExempt25 = Math.max(0, round2((baseMetrics.exempt25MonthlyCapCOP || 0) - bonusFirstMetrics.exempt25));
        const remGlobalUvt = Math.max(0, round2((baseMetrics.globalUvtMonthlyCapCOP || 0) - bonusFirstMetrics.beneficiosLimitados));
        const salaryAfterMetrics = calculateLaborMetrics(config, currentDate, params, baseMetrics.effectiveTransport, {
            exempt25CapCOP: remExempt25,
            globalUvtCapCOP: remGlobalUvt,
            skipDeductions: (bonusFirstMetrics.totalDeduccionesArt387 + bonusFirstMetrics.dedVoluntary) > 0
        });
        salaryRetImpact = Math.max(0, round2(salaryAfterMetrics.ret - baseMetrics.ret));
    }

    const totalDeductions = round2(deltaSS + deltaRet);
    const netBonus = Math.max(0, round2(bonus - totalDeductions));
    const effectiveTaxRate = round2((totalDeductions / bonus) * 100);
    const deltaExcessLey1393 = Math.max(0, round2(simMetrics.excessNonSalary - baseMetrics.excessNonSalary));

    return {
        bonus, bonusType, retOrder, retCapEval, baseMetrics, simMetrics,
        deltaHealth, deltaPension, deltaFsp, deltaSS, deltaRet, salaryRetImpact,
        totalDeductions, netBonus, effectiveTaxRate,
        crossedFsp: baseMetrics.fsp === 0 && simMetrics.fsp > 0,
        triggeredLey1393: deltaExcessLey1393 > 0,
        deltaExcessLey1393
    };
};

// H. Simulador de Aumento Salarial, Retroactivo y Negociación / Contraoferta (Colombia)
const getHalfMonthIndex = (monthStr, period) => {
    if (!monthStr || !monthStr.includes('-')) return 0;
    const [y, m] = monthStr.split('-').map(Number);
    return y * 24 + (m - 1) * 2 + (period === '2Q' ? 1 : 0);
};

const getArt383MarginalRatePct = (uvtBase, opts = {}) => {
    const b = Math.max(0, Number(uvtBase) || 0);
    const useReform = opts && typeof opts === 'object'
        ? (opts.isReform2027 !== undefined ? Boolean(opts.isReform2027) : isRescateFiscalRegime(opts.params || opts))
        : false;
    if (useReform && !opts?.isPublicForce && b > 65 && b <= 95) return 9;
    if (b <= 95) return 0;
    if (b <= 150) return 19;
    if (b <= 360) return 28;
    if (b <= 640) return 33;
    if (b <= 945) return 35;
    if (b <= 2300) return 37;
    return 39;
};
globalThis.getArt383MarginalRatePct = getArt383MarginalRatePct;

const computeSteadyAnnualLaborPackage = (m) => {
    if (!m) return { annualNetCash: 0, annualPrimaNeta: 0, annualCesantias: 0, annualIntCesantias: 0, annualVacaciones: 0, annualBenefits: 0, annualTotalComp: 0 };
    const annualNetCash = round2((m.grossNet || 0) * 12);
                 if (m.isIndependent) {
                     return { annualNetCash, annualPrimaNeta: 0, annualCesantias: 0, annualIntCesantias: 0, annualVacaciones: 0, annualBenefits: 0, annualTotalComp: annualNetCash };
                 }
                 const annualVacaciones = round2((m.basic || 0) * 0.5);
                 if (m.isIntegral) {
                     return { annualNetCash, annualPrimaNeta: 0, annualCesantias: 0, annualIntCesantias: 0, annualVacaciones, annualBenefits: annualVacaciones, annualTotalComp: round2(annualNetCash + annualVacaciones) };
                 }
    const uvt = round2(m.uvt || 52374);
    const p = m.params || DEFAULT_TAX_PARAMS_2026;
    const benBase = round2((m.basic || 0) + (m.benefitsTransport || 0));
    const halfBruta = round2(benBase / 2);
    const ex25Cap = round2(((p.exempt25AnnualUvt || 790) / 12) * uvt);
    const globCap = round2(((p.global40AnnualUvt || 1340) / 12) * uvt);
    const ex25P = Math.min(round2(halfBruta * 0.25), ex25Cap, globCap);
    const gravP = Math.max(0, round2(halfBruta - ex25P));
    let retHalfP = 0;
    if (String(m.retProc) === '1') {
                     retHalfP = round2(calcArt383TableUVT(uvt > 0 ? round2(gravP / uvt) : 0, { isReform2027: m.isReform2027, isPublicForce: m.isPublicForce }) * uvt);
    } else if (String(m.retProc) === '2') {
        retHalfP = round2(gravP * ((m.effectiveRetPct || 0) / 100));
    }
    const annualPrimaNeta = round2(Math.max(0, round2(halfBruta - retHalfP)) * 2);
    const annualCesantias = benBase;
    const annualIntCesantias = round2(benBase * 0.12);
    const annualBenefits = round2(annualPrimaNeta + annualCesantias + annualIntCesantias + annualVacaciones);
    return { annualNetCash, annualPrimaNeta, annualCesantias, annualIntCesantias, annualVacaciones, annualBenefits, annualTotalComp: round2(annualNetCash + annualBenefits) };
};

const detectColombianPayrollStepAlerts = (curM, newM) => {
    const alerts = [];
    if (!curM || !newM) return alerts;

    if (curM.effectiveTransport > 0 && newM.effectiveTransport === 0) {
        alerts.push({
            kind: 'warn',
            code: 'lost_transport',
            title: 'Cruzas 2 SMMLV (Aux. Transporte)',
            detail: `Dejas de recibir ${formatMoney(curM.effectiveTransport)}/mes de auxilio legal.`
        });
    } else if (curM.effectiveTransport === 0 && newM.effectiveTransport > 0) {
        alerts.push({
            kind: 'good',
            code: 'gained_transport',
            title: 'Activas Auxilio de Transporte',
            detail: `Sumas +${formatMoney(newM.effectiveTransport)}/mes libres de aportes.`
        });
    }

    if (curM.fsp === 0 && newM.fsp > 0) {
        alerts.push({
            kind: 'warn',
            code: 'crossed_fsp',
            title: `Cruzas umbral FSP (${curM.params?.fspSmmlvThreshold || 4} SMMLV)`,
            detail: `Se activa 1% de Solidaridad sobre todo tu IBC (-${formatMoney(newM.fsp)}/mes).`
        });
    } else if (curM.fsp > 0 && newM.fsp > curM.fsp) {
        const curRate = curM.ibc > 0 ? round2((curM.fsp / curM.ibc) * 100) : 1;
        const newRate = newM.ibc > 0 ? round2((newM.fsp / newM.ibc) * 100) : 1;
        if (newRate > curRate + 0.05) {
            alerts.push({
                kind: 'warn',
                code: 'fsp_step_up',
                title: 'Subes de tarifa adicional FSP',
                detail: `Tu aporte solidario pasa de ${String(curRate).replace('.', ',')}% a ${String(newRate).replace('.', ',')}% (-${formatMoney(round2(newM.fsp - curM.fsp))}/mes).`
            });
        }
    }

    const curHRate = Number(curM.healthRatePct) || 4;
                 const newHRate = Number(newM.healthRatePct) || 4;
                 if (newHRate > curHRate + 0.05) {
                     alerts.push({
                         kind: 'warn',
                         code: 'health_step_up',
                         title: 'Subes de tramo en Salud Progresiva',
                         detail: `Tu cotización a salud pasa de ${String(curHRate).replace('.', ',')}% a ${String(newHRate).replace('.', ',')}% sobre tu IBC (-${formatMoney(round2((newM.health || 0) - (curM.health || 0)))}/mes).`
                     });
                 }
                 if (String(newM.retProc) === '1') {
                     const curBr = getArt383MarginalRatePct(curM.numeroUVT || 0, { isReform2027: curM.isReform2027, isPublicForce: curM.isPublicForce });
                     const newBr = getArt383MarginalRatePct(newM.numeroUVT || 0, { isReform2027: newM.isReform2027, isPublicForce: newM.isPublicForce });
        if (newBr > curBr) {
            alerts.push({
                kind: 'info',
                code: 'art383_jump',
                title: curBr === 0 ? 'Entras a Retefuente (Art. 383)' : 'Nuevo tramo Retefuente (Art. 383)',
                detail: `Tu tarifa marginal UVT pasa de ${curBr}% a ${newBr}% (${String(newM.numeroUVT).replace('.', ',')} UVT).`
            });
        }
    }

    if ((curM.excessNonSalary || 0) > 0 && (newM.excessNonSalary || 0) < (curM.excessNonSalary || 0)) {
        const freedIbc = round2(curM.excessNonSalary - newM.excessNonSalary);
        alerts.push({
            kind: 'good',
            code: 'ley1393_relief',
            title: 'Alivio automático Ley 1393 (40%)',
            detail: `El mayor básico amplía tu cupo no salarial y libera ${formatMoney(freedIbc)} de sobrecosto en IBC.`
        });
    }

    return alerts;
};

const computeSalaryRaiseSimulation = ({
    currentBasic, newBasic, baseSalaryConfig = {},
    effMonth, effPeriod = 'M', isRetro = false,
    retroFromMonth, retroFromPeriod = 'M', retroPayMonth, retroPayPeriod = 'M'
}) => {
    const curB = round2(currentBasic || 0);
    const newB = round2(newBasic || 0);
    if (curB <= 0 || newB <= 0 || newB === curB) return null;

    const diff = round2(newB - curB);
    const pct = round2((diff / curB) * 100);

    const currentMetrics = calculateLaborMetrics({ ...baseSalaryConfig, basicSalary: curB }, currentDate);
    const newMetrics = calculateLaborMetrics({ ...baseSalaryConfig, basicSalary: newB }, currentDate);
    const netDiff = round2(newMetrics.net - currentMetrics.net);
    const grossNetDiff = round2(newMetrics.grossNet - currentMetrics.grossNet);

    const netKeepPct = diff !== 0 ? round2((grossNetDiff / diff) * 100) : 0;
    const marginalDeductionPct = diff > 0 ? round2(100 - netKeepPct) : 0;

    const cleanCurM = calculateLaborMetrics({ ...baseSalaryConfig, basicSalary: curB, lastRaise: null, raiseSchedule: null }, currentDate);
    const cleanNewM = calculateLaborMetrics({ ...baseSalaryConfig, basicSalary: newB, lastRaise: null, raiseSchedule: null }, currentDate);
    const annualCompCurrent = computeSteadyAnnualLaborPackage(cleanCurM);
    const annualCompNew = computeSteadyAnnualLaborPackage(cleanNewM);
    const annualBenefitsDiff = round2(annualCompNew.annualBenefits - annualCompCurrent.annualBenefits);
    const annualTotalPackageDiff = round2(annualCompNew.annualTotalComp - annualCompCurrent.annualTotalComp);
    const legalAlerts = detectColombianPayrollStepAlerts(currentMetrics, newMetrics);

    const activeEffMonth = effMonth || getMonthId(currentDate);
    const activeFromMonth = retroFromMonth || activeEffMonth;
    const activePayMonth = retroPayMonth || activeEffMonth;

    let retroHalfMonths = 0;
    let retroNetAmount = 0;

    if (isRetro) {
        const effIdx = getHalfMonthIndex(activeEffMonth, effPeriod);
        const fromIdx = getHalfMonthIndex(activeFromMonth, retroFromPeriod);
        if (effIdx > fromIdx) {
            retroHalfMonths = effIdx - fromIdx;
            for (let h = fromIdx; h < effIdx; h++) {
                const qDiff = (h % 2 === 0)
                    ? round2(newMetrics.net1Q - currentMetrics.net1Q)
                    : round2(newMetrics.net2Q - currentMetrics.net2Q);
                retroNetAmount = round2(retroNetAmount + qDiff);
            }
        }
    }

    return {
        currentBasic: curB, newBasic: newB, diff, pct,
        currentMetrics, newMetrics, netDiff, grossNetDiff,
        netKeepPct, marginalDeductionPct,
        annualCompCurrent, annualCompNew, annualBenefitsDiff, annualTotalPackageDiff,
        legalAlerts,
        effMonth: activeEffMonth, effPeriod,
        isRetro, retroFromMonth: activeFromMonth, retroFromPeriod,
        retroPayMonth: activePayMonth, retroPayPeriod,
        retroHalfMonths, retroNetAmount
    };
};

const computeWorkdayCommuteBaseline90d = (refDate = currentDate) => {
    const txs = Array.isArray(financeData?.transactions) ? financeData.transactions : [];
    const cutoffMs = refDate.getTime() - (90 * 86400000);
    const upperMs = refDate.getTime() + 86400000;
    const activeMonthsSet = new Set();
    let totalMatched = 0;
    let matchedCount = 0;

    const excludeRegex = /tiquete|vuelo|avi[oó]n|hotel|alojamiento|soat|tecnomec|impuesto|mantenimiento|llanta|repuesto|seguro|mercado|supermercado/i;
    const commuteRegex = /\b(transmilenio|sitp|metro|mio|megabus|transcaribe|pasaje|peaje|parqueadero|gasolina|combustible|tanquead|uber|didi|cabify|indrive|picap|taxi|bici)\b/i;
    const lunchRegex = /\b(almuerzo|corrientazo|ejecutivo|cafeter[ií]a|tinto|onces|desayuno oficina)\b/i;

    txs.forEach(t => {
        if (!t || t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isAdjustment) return;
        if (t.type !== 'expense' || !isTxClosed(t) || isTxFixedExpense(t) || String(t.account || '').startsWith('CxC_')) return;
        const ts = Number(t.id) || 0;
        if (ts < cutoffMs || ts > upperMs) return;
        const amt = round2(t.amount || 0);
        if (amt <= 0) return;

        activeMonthsSet.add(getTxMonthId(t));

        const rawCat = normalizeCategoryName(stripLeadingEmoji(t.category || ''));
        const rawSub = normalizeCategoryName(stripLeadingEmoji(t.subcategory || ''));
        const rawDesc = normalizeCategoryName(stripLeadingEmoji(t.description || ''));
        const combined = `${rawCat} ${rawSub} ${rawDesc}`;
        if (excludeRegex.test(combined)) return;

        const isCommute = rawCat.includes('transporte') || commuteRegex.test(combined);
        const dayOfWeek = new Date(ts).getDay();
        const isWeekday = dayOfWeek >= 1 && dayOfWeek <= 5;
        const isWorkdayMeal = isWeekday && amt <= 45000 && lunchRegex.test(`${rawSub} ${rawDesc}`);

        if (isCommute || isWorkdayMeal) {
            totalMatched = round2(totalMatched + amt);
            matchedCount++;
        }
    });

    const monthsDiv = Math.max(1, Math.min(3, activeMonthsSet.size || 1));
    const monthlyAvg = matchedCount > 0 ? round2(totalMatched / monthsDiv) : 0;
    return {
        hasData: monthlyAvg >= 20000,
        monthlyAvg,
        matchedCount,
        monthsEvaluated: monthsDiv,
        save1DayWeek: round2(monthlyAvg * 0.20),
        save2DaysWeek: round2(monthlyAvg * 0.40),
        save5DaysWeek: monthlyAvg
    };
};

const computeSalaryNegotiationSimulation = ({ mode = 'from_net_total', inputAmount = 0, baseSalaryConfig = null }) => {
    const storedSal = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    const rawCfg = baseSalaryConfig || storedSal || {};
    const curBasic = round2(rawCfg.basicSalary || 0);
    const val = round2(inputAmount || 0);
    if (curBasic <= 0 || val <= 0) return null;

    const params = getTaxParams();
    const smmlv = round2(params.smmlv || 1750905);
    const cleanCfg = { ...rawCfg, basicSalary: curBasic, lastRaise: null, raiseSchedule: null };
    const curMetrics = calculateLaborMetrics(cleanCfg, currentDate, params);

    if (mode === 'from_net_total' && val <= curMetrics.net) {
        return {
            status: 'below_current_net',
            mode,
            inputAmount: val,
            curBasic,
            curMetrics
        };
    }

    const nonSalaryCapRatio = Math.min(0.95, Math.max(0, (params.nonSalaryCapPct || 40) / 100));
    const maxShieldedNonSalary = nonSalaryCapRatio > 0 && nonSalaryCapRatio < 1
        ? Math.floor((curBasic * nonSalaryCapRatio) / (1 - nonSalaryCapRatio))
        : 0;
    const availableLey1393Headroom = Math.max(0, round2(maxShieldedNonSalary - (curMetrics.nonSalary || 0)));

    const solveBasicForTargetGrossNet = (targetGrossNet) => {
        if (targetGrossNet <= curMetrics.grossNet) return curBasic;
        const evalGN = (b) => calculateLaborMetrics({ ...cleanCfg, basicSalary: round2(b) }, currentDate, params).grossNet;
        const deltaGoal = Math.max(50000, targetGrossNet - curMetrics.grossNet);
        let maxB = Math.ceil(curBasic + Math.max(deltaGoal * 3.2, smmlv * 4, 1500000));
        if (evalGN(maxB) < targetGrossNet) maxB = Math.ceil(curBasic + deltaGoal * 6 + smmlv * 6);

        const fspMult = params.fspSmmlvThreshold || 4;
        const rawCuts = [2, 3, fspMult, 10, 16, 17, 18, 19, 20, 25].flatMap(k => {
            const directB = Math.floor(smmlv * k);
            const capAdjB = nonSalaryCapRatio < 1
                ? Math.floor(((smmlv * k) / (1 - nonSalaryCapRatio)) - (curMetrics.nonSalary || 0))
                : directB;
            return [directB, directB + 1, capAdjB, capAdjB + 1];
        }).filter(x => x > curBasic && x < maxB);

        const pts = [...new Set([Math.ceil(curBasic), ...rawCuts, maxB])].sort((a, b) => a - b);
        for (let i = 0; i < pts.length - 1; i++) {
            let lo = pts[i];
            let hi = pts[i + 1];
            if (evalGN(hi) < targetGrossNet) continue;
            if (evalGN(lo) >= targetGrossNet) return lo;
            for (let step = 0; step < 36 && lo < hi; step++) {
                const mid = Math.floor((lo + hi) / 2);
                if (evalGN(mid) >= targetGrossNet) hi = mid;
                else lo = mid + 1;
            }
            return lo;
        }
        return maxB;
    };

    const solveNonSalaryForTargetGrossNet = (targetGrossNet) => {
        if (targetGrossNet <= curMetrics.grossNet) return 0;
        const existingItems = Array.isArray(cleanCfg.nonSalaryItems) && cleanCfg.hasNonSalary !== false ? cleanCfg.nonSalaryItems : [];
        const evalNS = (extraNS) => {
            const amt = round2(extraNS);
            const nsCfg = {
                ...cleanCfg,
                hasNonSalary: true,
                nonSalaryItems: [...existingItems, { id: 'sim_neg_ns', name: 'Auxilio No Salarial', amount: amt, month: 'all', taxable: true }],
                nonSalary: round2((cleanCfg.nonSalary || 0) + amt)
            };
            return calculateLaborMetrics(nsCfg, currentDate, params).grossNet;
        };

        const deltaGoal = Math.max(50000, targetGrossNet - curMetrics.grossNet);
        let maxNS = Math.ceil(Math.max(deltaGoal * 2.8, smmlv * 2, 1000000));
        if (evalNS(maxNS) < targetGrossNet) maxNS = Math.ceil(deltaGoal * 5 + smmlv * 4);

        const fspMult = params.fspSmmlvThreshold || 4;
        const fspCutNS = nonSalaryCapRatio < 1
            ? Math.floor(((smmlv * fspMult) / (1 - nonSalaryCapRatio)) - curBasic - (curMetrics.nonSalary || 0))
            : 0;
        const nsCuts = [availableLey1393Headroom, availableLey1393Headroom + 1, fspCutNS, fspCutNS + 1]
            .filter(x => x > 0 && x < maxNS);
        const pts = [...new Set([1, ...nsCuts, maxNS])].sort((a, b) => a - b);

        for (let i = 0; i < pts.length - 1; i++) {
            let lo = pts[i];
            let hi = pts[i + 1];
            if (evalNS(hi) < targetGrossNet) continue;
            if (evalNS(lo) >= targetGrossNet) return lo;
            for (let step = 0; step < 36 && lo < hi; step++) {
                const mid = Math.floor((lo + hi) / 2);
                if (evalNS(mid) >= targetGrossNet) hi = mid;
                else lo = mid + 1;
            }
            return lo;
        }
        return maxNS;
    };

    let targetBasic = curBasic;
    if (mode === 'from_net_total') {
        const desiredNetDelta = round2(val - curMetrics.net);
        targetBasic = solveBasicForTargetGrossNet(round2(curMetrics.grossNet + desiredNetDelta));
    } else if (mode === 'from_net_gain') {
        targetBasic = solveBasicForTargetGrossNet(round2(curMetrics.grossNet + val));
    } else {
        targetBasic = val;
    }

    const offerMetrics = calculateLaborMetrics({ ...cleanCfg, basicSalary: targetBasic }, currentDate, params);
    const basicDiff = round2(targetBasic - curBasic);
    const basicPct = curBasic > 0 ? round2((basicDiff / curBasic) * 100) : 0;
    const netDiff = round2(offerMetrics.net - curMetrics.net);
    const grossNetDiff = round2(offerMetrics.grossNet - curMetrics.grossNet);
    const deltaHealth = round2(offerMetrics.health - curMetrics.health);
    const deltaPension = round2(offerMetrics.pension - curMetrics.pension);
    const deltaFsp = round2(offerMetrics.fsp - curMetrics.fsp);
    const deltaSS = round2(offerMetrics.incrngo - curMetrics.incrngo);
    const deltaRet = round2(offerMetrics.ret - curMetrics.ret);
    const deltaTransport = round2(offerMetrics.effectiveTransport - curMetrics.effectiveTransport);
    const fspThresholdSmmlv = params.fspSmmlvThreshold || 4;
    const fspThresholdCOP = round2(smmlv * fspThresholdSmmlv);
    const fspMarginCOP = Math.max(0, round2(fspThresholdCOP - offerMetrics.ibc));

    const netKeepPct = basicDiff !== 0 ? round2((grossNetDiff / basicDiff) * 100) : 0;
    const annualCur = computeSteadyAnnualLaborPackage(curMetrics);
    const annualOffer = computeSteadyAnnualLaborPackage(offerMetrics);
    const annualBenefitsDiff = round2(annualOffer.annualBenefits - annualCur.annualBenefits);
    const annualTotalCompDiff = round2(annualOffer.annualTotalComp - annualCur.annualTotalComp);
    const legalAlerts = detectColombianPayrollStepAlerts(curMetrics, offerMetrics);

    // Si en modo oferta subió el básico pero cayó el neto (ej. trampa de 2 SMMLV o 4 SMMLV), calcular punto de equilibrio exacto
    const fallsInCliffTrap = basicDiff > 0 && grossNetDiff <= 0;
    const breakEvenBasic = fallsInCliffTrap ? solveBasicForTargetGrossNet(curMetrics.grossNet) : null;

    // Equivalencia Plan B: Auxilio No Salarial (Ley 1393) para lograr el mismo alivio mensual positivo
    const desiredMonthlyGain = grossNetDiff > 0 ? grossNetDiff : (basicDiff > 0 ? basicDiff : 0);
    let nonSalaryAlt = null;
    if (desiredMonthlyGain > 0) {
        const reqNonSalGross = solveNonSalaryForTargetGrossNet(round2(curMetrics.grossNet + desiredMonthlyGain));
        const withinLey1393 = reqNonSalGross <= availableLey1393Headroom + 1;
        const grossSavedForCompany = Math.max(0, round2(Math.max(basicDiff, 0) - reqNonSalGross));
        nonSalaryAlt = {
            targetNetGain: desiredMonthlyGain,
            requiredGross: reqNonSalGross,
            withinLey1393,
            availableLey1393Headroom,
            grossSavedVsBasicRaise: grossSavedForCompany,
            forfeitedAnnualBenefits: Math.max(0, annualBenefitsDiff)
        };
    }

    // Equivalencia Plan C: Trabajo Remoto cruzado con tus gastos reales de últimos 90 días
    const commute = computeWorkdayCommuteBaseline90d(currentDate);
    let remoteAlt = null;
    if (commute.hasData && commute.save2DaysWeek > 0) {
        const eqBasicFor2Days = solveBasicForTargetGrossNet(round2(curMetrics.grossNet + commute.save2DaysWeek));
        remoteAlt = {
            ...commute,
            equivGrossRaise2Days: Math.max(0, round2(eqBasicFor2Days - curBasic))
        };
    }

    return {
        mode,
        inputAmount: val,
        curBasic,
        targetBasic,
        basicDiff,
        basicPct,
        curMetrics,
        offerMetrics,
        netDiff,
        grossNetDiff,
        deltaHealth,
        deltaPension,
        deltaFsp,
        deltaSS,
        deltaRet,
        deltaTransport,
        fspThresholdSmmlv,
        fspThresholdCOP,
        fspMarginCOP,
        netKeepPct,
        annualCur,
        annualOffer,
        annualBenefitsDiff,
        annualTotalCompDiff,
        legalAlerts,
        fallsInCliffTrap,
        breakEvenBasic,
        availableLey1393Headroom,
        nonSalaryAlt,
        remoteAlt
    };
};
globalThis.computeSalaryNegotiationSimulation = computeSalaryNegotiationSimulation;

// Helper centralizado: estado real de Nómina y Anticipos de un mes (Mensual y 1Q/2Q)
const isTxPayrollAdvance = (t) => {
    if (!t || t.isDeleted || t.isAdjustment || t.type !== 'income') return false;
    const catClean = normalizeCategoryName(stripLeadingEmoji(t.category || ''));
    const subClean = normalizeCategoryName(stripLeadingEmoji(t.subcategory || ''));
    const descClean = normalizeCategoryName(t.description || '');
    if (!catClean.includes('nomina') && !catClean.includes('salario') && !descClean.includes('nomina') && !descClean.includes('quincena')) {
        return false;
    }
    return !!(t.isPayrollAdvance || subClean === 'anticipo' || /\b(anticipo|adelanto)\b/.test(descClean));
};

const isTxMainPayrollPayment = (t) => {
    if (!t || t.isDeleted || t.isAdjustment || t.type !== 'income' || !isTxClosed(t)) return false;
    if (isTxPayrollAdvance(t) || t.benefitType) return false;
    const text = normalizeCategoryName(`${stripLeadingEmoji(t.category || '')} ${stripLeadingEmoji(t.subcategory || '')} ${t.description || ''}`);
    if (!/\b(salario|nomina|quincena|sueldo)\b/.test(text)) return false;
    if (/\b(prima|cesantia|vacacion|bono|bonificacion|retroactivo|liquidacion)\b/.test(text)) return false;
    return true;
};

const getPayrollMonthStatus = (monthId, customSalCfg = null, precomputedMetrics = null) => {
    const cfg = customSalCfg || safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    if (!cfg || !(Number(cfg.basicSalary) > 0)) {
        return {
            hasSalary: false, isBiweekly: false, splitBoundary: 15,
            baseNet: 0, baseNet1Q: 0, baseNet2Q: 0,
            advancesTotal: 0, advances1Q: 0, advances2Q: 0,
            paidMonthly: false, paid1Q: false, paid2Q: false,
            netAfterAdvances: 0, effNet1Q: 0, effNet2Q: 0, remNetMonthly: 0, remNet1Q: 0, remNet2Q: 0
        };
    }

    const [yStr, mStr] = String(monthId || getMonthId(currentDate)).split('-');
    const y = parseInt(yStr, 10) || currentDate.getFullYear();
    const m = Math.max(0, Math.min(11, (parseInt(mStr, 10) || (currentDate.getMonth() + 1)) - 1));
    const daysInM = new Date(y, m + 1, 0).getDate();
    const isBiweekly = cfg.frequency === 'biweekly';

    const resolvedDays = typeof globalThis.getResolvedSalaryPayDays === 'function'
        ? globalThis.getResolvedSalaryPayDays(cfg, y, m)
        : (isBiweekly ? [Math.min(15, daysInM), Math.min(30, daysInM)] : [Math.min(parseInt(cfg.payDay, 10) || 30, daysInM)]);
    const d1 = resolvedDays[0] || Math.min(15, daysInM);
    const d2 = resolvedDays[1] || Math.min(30, daysInM);
    const splitBoundary = isBiweekly ? Math.floor((d1 + d2) / 2) : d1;

    const metrics = precomputedMetrics || calculateLaborMetrics(cfg, new Date(y, m, 15));
    const baseNet = round2(metrics.net || 0);
    const baseNet1Q = round2(metrics.net1Q ?? (baseNet / 2));
    const baseNet2Q = round2(metrics.net2Q ?? (baseNet - baseNet1Q));

    let advancesTotal = 0, advances1Q = 0, advances2Q = 0;
    let paidMonthly = false, paid1Q = false, paid2Q = false;

    (financeData.transactions || []).forEach(t => {
        if (t.isDeleted || getTxMonthId(t) !== monthId) return;
        const txDay = getTxEffectiveDateObj(t, new Date(y, m, 15)).getDate();
        const descStr = String(t.description || '');

        /* === FIX R92: PAYDAYS & PAYROLL PERIOD STATUS === */
        if (isTxClosed(t) && isTxPayrollAdvance(t)) {
            const amt = round2(t.amount || 0);
            advancesTotal = round2(advancesTotal + amt);
            const isAdv2Q = t.payrollPeriod === '2Q' || /\(2Q\)|\b2da?\s*quincena\b/i.test(descStr) || (t.payrollPeriod !== '1Q' && !/\(1Q\)|\b1ra?\s*quincena\b/i.test(descStr) && txDay > splitBoundary);
            if (isAdv2Q) advances2Q = round2(advances2Q + amt);
            else advances1Q = round2(advances1Q + amt);
        } else if (isTxMainPayrollPayment(t)) {
            if (isBiweekly) {
                if (t.payrollPeriod === '1Q' || /\(1Q\)|\b1ra?\s*quincena\b|\bquincena\s*1\b/i.test(descStr)) paid1Q = true;
                else if (t.payrollPeriod === '2Q' || /\(2Q\)|\b2da?\s*quincena\b|\bquincena\s*2\b/i.test(descStr)) paid2Q = true;
                else if (t.payrollPeriod === 'M') { paid1Q = true; paid2Q = true; }
                else if (txDay <= splitBoundary) paid1Q = true;
                else paid2Q = true;
            } else {
                paidMonthly = true;
            }
        }
    });
    if (isBiweekly) paidMonthly = Boolean(paid1Q && paid2Q);

    const netAfterAdvances = Math.max(0, round2(baseNet - advancesTotal));
    const raw1Q = round2(baseNet1Q - advances1Q);
    const overflow1Q = raw1Q < 0 ? Math.abs(raw1Q) : 0;
    const raw2Q = round2(baseNet2Q - advances2Q - overflow1Q);
    const overflow2Q = (!paid1Q && raw2Q < 0) ? Math.abs(raw2Q) : 0;

    const effNet1Q = Math.max(0, round2(Math.max(0, raw1Q) - overflow2Q));
    const effNet2Q = Math.max(0, raw2Q);

    return {
        hasSalary: true, isBiweekly, d1, d2, splitBoundary,
        baseNet, baseNet1Q, baseNet2Q,
        advancesTotal, advances1Q, advances2Q,
        paidMonthly, paid1Q, paid2Q,
        netAfterAdvances,
        effNet1Q,
        effNet2Q,
        remNetMonthly: paidMonthly ? 0 : netAfterAdvances,
        remNet1Q: paid1Q ? 0 : effNet1Q,
        remNet2Q: paid2Q ? 0 : effNet2Q
    };
};

// P. Comparador Interanual de Nómina y Renta DIAN (Ej. 2026 vs. 2027)
const compareInterannualPayrollAndTax = ({
    baseYear,
    simYear,
    baseParams = null,
    simParams = null,
    salaryConfig = null,
    simBasicSalary = null,
    flowsYear = null
} = {}) => {
    const bYear = parseInt(baseYear, 10) || currentDate.getFullYear();
    const sYear = parseInt(simYear, 10) || (bYear + 1);
    const pBase = { ...getTaxParamsForYear(bYear), ...(baseParams || {}), year: bYear };
    const pSim = { ...getTaxParamsForYear(sYear), ...(simParams || {}), year: sYear };

    const rawSal = salaryConfig || safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    const hasSalary = !!(rawSal && Number(rawSal.basicSalary) > 0);
    const evalFlowYear = parseInt(flowsYear, 10) || bYear;

    let payrollComparison = null;
    let simSalCfg = null;

    if (hasSalary) {
        const baseBasic = round2(rawSal.basicSalary);
        const nextBasic = simBasicSalary !== null && simBasicSalary !== undefined && round2(simBasicSalary) > 0
            ? round2(simBasicSalary)
            : baseBasic;
        simSalCfg = { ...rawSal, basicSalary: nextBasic, lastRaise: null, raiseSchedule: null };
        const cleanBaseCfg = { ...rawSal, lastRaise: null, raiseSchedule: null };

                const refClock = (typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date();
        const evalMonthIdx = refClock.getMonth();
        const mBase = calculateLaborMetrics(cleanBaseCfg, new Date(bYear, evalMonthIdx, 15), pBase);
        const mSim = calculateLaborMetrics(simSalCfg, new Date(sYear, evalMonthIdx, 15), pSim);

        // Mantener constantes las libranzas/ahorros de nómina vigentes hoy en ambos años para aislar el impacto legal real
        const mCurrDedSnap = calculateLaborMetrics(cleanBaseCfg, refClock, pBase);
        const activePayrollDebtDed = round2(mCurrDedSnap.payrollDebtDeductions || 0);
        const activePayrollSavDed = round2(mCurrDedSnap.payrollSavingsDeductions || 0);
        const activePayrollDed = round2(activePayrollDebtDed + activePayrollSavDed);

        const baseGrossNet = round2(mBase.grossNet || 0);
        const simGrossNet = round2(mSim.grossNet || 0);
        const grossNetDiff = round2(simGrossNet - baseGrossNet);
        const baseNetAligned = Math.max(0, round2(baseGrossNet - activePayrollDed));
        const simNetAligned = Math.max(0, round2(simGrossNet - activePayrollDed));
        const netDiffAligned = round2(simNetAligned - baseNetAligned);

        // Calcular a partir de qué sueldo/honorario bruto exacto comienza Retefuente en simYear con el perfil actual
        const simMinRetUVT = mSim.isPublicForce ? 95 : (mSim.isReform2027 ? 65 : 95);
        let simRetEntryGrossEst = 0;
        if (String(mSim.retProc) === '1') {
            let lo = Math.max(100000, Math.round(pSim.smmlv || 1927746));
            let hi = 80000000;
            const probeRet = (bVal) => calculateLaborMetrics({ ...simSalCfg, basicSalary: bVal }, new Date(sYear, evalMonthIdx, 15), pSim).ret;
            if (probeRet(lo) > 0) {
                simRetEntryGrossEst = lo;
            } else if (probeRet(hi) > 0) {
                for (let it = 0; it < 27 && lo < hi; it++) {
                    const mid = Math.floor((lo + hi) / 2);
                    if (probeRet(mid) > 0) hi = mid;
                    else lo = mid + 1;
                }
                simRetEntryGrossEst = lo;
            }
        }

        payrollComparison = {
            isIndependent: Boolean(mSim.isIndependent),
            isPublicForce: Boolean(mSim.isPublicForce),
            baseBasic,
            simBasic: nextBasic,
            basicDiff: round2(nextBasic - baseBasic),
            baseNonSalary: round2(mBase.nonSalary || 0),
            simNonSalary: round2(mSim.nonSalary || 0),
            baseTransport: mBase.effectiveTransport,
            simTransport: mSim.effectiveTransport,
            transportDiff: round2(mSim.effectiveTransport - mBase.effectiveTransport),
            baseDevengado: round2(mBase.basic + mBase.effectiveTransport + (mBase.nonSalary || 0)),
            simDevengado: round2(mSim.basic + mSim.effectiveTransport + (mSim.nonSalary || 0)),
            devengadoDiff: round2((mSim.basic + mSim.effectiveTransport + (mSim.nonSalary || 0)) - (mBase.basic + mBase.effectiveTransport + (mBase.nonSalary || 0))),
            lostTransportAid: mBase.effectiveTransport > 0 && mSim.effectiveTransport === 0,
            gainedTransportAid: mBase.effectiveTransport === 0 && mSim.effectiveTransport > 0,
            baseHealth: mBase.health,
            simHealth: mSim.health,
            healthDiff: round2(mSim.health - mBase.health),
            baseHealthRatePct: mBase.healthRatePct,
            simHealthRatePct: mSim.healthRatePct,
            basePension: mBase.pension,
            simPension: mSim.pension,
            pensionDiff: round2(mSim.pension - mBase.pension),
            basePensionRatePct: mBase.pensionRatePct,
            simPensionRatePct: mSim.pensionRatePct,
            baseFsp: mBase.fsp,
            simFsp: mSim.fsp,
            fspDiff: round2(mSim.fsp - mBase.fsp),
            baseArl: round2(mBase.arl || 0),
            simArl: round2(mSim.arl || 0),
            arlDiff: round2((mSim.arl || 0) - (mBase.arl || 0)),
            baseSS: mBase.incrngo,
            simSS: mSim.incrngo,
            ssDiff: round2(mSim.incrngo - mBase.incrngo),
            crossedFsp: mBase.fsp === 0 && mSim.fsp > 0,
            freedFsp: mBase.fsp > 0 && mSim.fsp === 0,
            baseTaxableCOP: mBase.baseGravable,
            simTaxableCOP: mSim.baseGravable,
            baseNumeroUVT: mBase.numeroUVT,
            simNumeroUVT: mSim.numeroUVT,
            baseMinRetUVT: mBase.isPublicForce ? 95 : (mBase.isReform2027 ? 65 : 95),
            simMinRetUVT,
            simRetEntryGrossEst,
            baseRet: mBase.ret,
            simRet: mSim.ret,
            retDiff: round2(mSim.ret - mBase.ret),
            baseGrossNet,
            simGrossNet,
            grossNetDiff,
            payrollDeductions: activePayrollDed,
            payrollDebtDeductions: activePayrollDebtDed,
            payrollSavingsDeductions: activePayrollSavDed,
            baseNet: baseNetAligned,
            simNet: simNetAligned,
            netDiff: netDiffAligned,
            netDiffAnnual: round2(netDiffAligned * 12)
        };
    }

const rentaBase = checkRentaDeclaration(evalFlowYear, pBase, hasSalary ? { ...rawSal, lastRaise: null, raiseSchedule: null } : null);
    const rentaSim = checkRentaDeclaration(evalFlowYear, pSim, simSalCfg);

    return {
        baseYear: bYear,
        simYear: sYear,
        evalFlowYear,
        pBase,
        pSim,
        uvtDiff: round2(pSim.uvt - pBase.uvt),
        uvtPct: pBase.uvt > 0 ? round2(((pSim.uvt - pBase.uvt) / pBase.uvt) * 100) : 0,
        smmlvDiff: round2(pSim.smmlv - pBase.smmlv),
        smmlvPct: pBase.smmlv > 0 ? round2(((pSim.smmlv - pBase.smmlv) / pBase.smmlv) * 100) : 0,
        hasSalary,
        payroll: payrollComparison,
        renta: {
                         patrimonioLimitBase: rentaBase.limits.patrimonio,
                         patrimonioLimitSim: rentaSim.limits.patrimonio,
                         flowLimitBase: rentaBase.limits.ingresos,
                         flowLimitSim: rentaSim.limits.ingresos,
                         tcFlowLimitBase: rentaBase.limits.tarjetas,
                         tcFlowLimitSim: rentaSim.limits.tarjetas,
                         ingresosUvtBase: rentaBase.uvtMeta?.ingresosLimitUvt || 1400,
                         ingresosUvtSim: rentaSim.uvtMeta?.ingresosLimitUvt || (isRescateFiscalRegime(pSim) ? 1040 : 1400),
                         impuestoDividendosBase: rentaBase.taxSimulation.impuestoDividendos || 0,
                         impuestoDividendosSim: rentaSim.taxSimulation.impuestoDividendos || 0,
            mustDeclareBase: rentaBase.mustDeclare,
            mustDeclareSim: rentaSim.mustDeclare,
            impuestoBase: rentaBase.taxSimulation.impuestoEstimado,
            impuestoSim: rentaSim.taxSimulation.impuestoEstimado,
            retAnualBase: rentaBase.taxSimulation.retencionesEstimadas,
            retAnualSim: rentaSim.taxSimulation.retencionesEstimadas,
            saldoBase: rentaBase.taxSimulation.saldoAPagar,
            saldoSim: rentaSim.taxSimulation.saldoAPagar,
            saldoDiff: round2(rentaSim.taxSimulation.saldoAPagar - rentaBase.taxSimulation.saldoAPagar)
        }
    };
};

// --- FASE 6C: PAQUETE ANUAL PARA EL CONTADOR (RENTA DIAN COLOMBIA) ---
const buildAccountantTaxPackageData = async (targetYear) => {
    const year = parseInt(targetYear, 10) || currentDate.getFullYear();
    const params = typeof getTaxParamsForYear === 'function' ? getTaxParamsForYear(year) : getTaxParams();
    const snapDec31 = typeof computeBalancesUpToDate === 'function'
        ? computeBalancesUpToDate(`${year}-12-31`)
        : computeBalancesUpTo(`${year}-12`);
    const safeCatLabel = (raw) => (typeof cleanCatName === 'function' ? cleanCatName(raw) : stripLeadingEmoji(raw));
    const resolveTxCalYear = (tx) => {
        const rawTs = Number(tx?.id);
        if (Number.isFinite(rawTs) && rawTs > 946684800000) return new Date(rawTs).getFullYear();
        if (typeof getTxEffectiveDateObj === 'function') return getTxEffectiveDateObj(tx, new Date(year, 5, 15)).getFullYear();
        const mId = String(tx?.monthId || '');
        return /^\d{4}-\d{2}$/.test(mId) ? parseInt(mId.slice(0, 4), 10) : 0;
    };

    // Combinar transacciones activas + archivadas en IndexedDB (1 Ene - 31 Dic calendario) sin duplicar IDs
    const seenIds = new Set();
    const yearTxs = [];
    const addIfMatchesYear = (t) => {
        if (!t || t.isDeleted || !isTxClosed(t) || t.isAdjustment) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        if (resolveTxCalYear(t) !== year) return;
        const key = String(t.id);
        if (seenIds.has(key)) return;
        seenIds.add(key);
        yearTxs.push(t);
    };

    (financeData.transactions || []).forEach(addIfMatchesYear);
    let includedArchivedCount = 0;
    if (typeof getArchivedTransactions === 'function') {
        try {
            const archived = await getArchivedTransactions(null);
            archived.forEach(t => {
                const before = yearTxs.length;
                addIfMatchesYear(t);
                if (yearTxs.length > before) includedArchivedCount++;
            });
        } catch (_) {
            // Si la bóveda está bloqueada o IndexedDB vacía, continúa con transacciones activas
        }
    }

    const renta = checkRentaDeclaration(year, params, null, yearTxs);

    let gmfTotalPaid = 0;
    let refundsExcludedTotal = 0;
    let grossIncomeReal = 0;
    let grossExpenseReal = 0;
    const incomeByCat = {};
    const expenseByCat = {};
    const spendByCard = {};

    yearTxs.forEach(t => {
        const amt = round2(t.amount || 0);
        if (amt <= 0) return;
        const accObj = getAccountObj(t.account);

        if (t.type === 'income') {
            if (String(t.account || '').startsWith('CxC_')) return;
            if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                refundsExcludedTotal = round2(refundsExcludedTotal + amt);
            } else {
                grossIncomeReal = round2(grossIncomeReal + amt);
                const cKey = safeCatLabel(t.category || 'Otros Ingresos') || 'Otros Ingresos';
                incomeByCat[cKey] = round2((incomeByCat[cKey] || 0) + amt);
            }
        } else if (t.type === 'transfer' && accObj?.category === 'credit_card' && String(t.toAccount || '').startsWith('CxC_')) {
            const cardLabel = stripLeadingEmoji(accObj.name || t.account);
            spendByCard[cardLabel] = round2((spendByCard[cardLabel] || 0) + amt);
        } else if (t.type === 'transfer' && String(t.account || '').startsWith('CxC_') && typeof getTransferRealizedAllocations === 'function' && round2(t.realizedIncomeAmt || 0) > 0) {
            getTransferRealizedAllocations(t).forEach(alloc => {
                grossIncomeReal = round2(grossIncomeReal + alloc.amount);
                const cKey = safeCatLabel(alloc.category || 'Otros Ingresos') || 'Otros Ingresos';
                incomeByCat[cKey] = round2((incomeByCat[cKey] || 0) + alloc.amount);
            });
        } else if (t.type === 'expense') {
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
            grossExpenseReal = round2(grossExpenseReal + amt);
            const cKey = safeCatLabel(t.category || 'Otros Gastos') || 'Otros Gastos';
            expenseByCat[cKey] = round2((expenseByCat[cKey] || 0) + amt);

            if (t.isGmfTax || /\b(4x1000|gmf)\b/i.test(`${t.category || ''} ${t.subcategory || ''} ${t.description || ''}`)) {
                gmfTotalPaid = round2(gmfTotalPaid + amt);
            }
            if (accObj?.category === 'credit_card') {
                const cardLabel = stripLeadingEmoji(accObj.name || t.account);
                spendByCard[cardLabel] = round2((spendByCard[cardLabel] || 0) + amt);
            }
        }
    });

    // Nómina y no salariales anuales (si está configurada)
    let laborSummary = null;
    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    if (salCfg && Number(salCfg.basicSalary) > 0) {
        const refSampleMonth = (year === currentDate.getFullYear()) ? currentDate.getMonth() : 5;
        const mSample = calculateLaborMetrics(salCfg, new Date(year, refSampleMonth, 15), params);
        let anualNoSalarial = 0;
        let anualIncrngo = 0;
        let firstActiveM = 0;
        if (salCfg.startDate && /^\d{4}-\d{2}-\d{2}$/.test(salCfg.startDate)) {
            const [sy, sm] = salCfg.startDate.split('-').map(Number);
            if (sy > year) firstActiveM = 12;
            else if (sy === year) firstActiveM = Math.max(0, Math.min(11, (sm || 1) - 1));
        }
        for (let mIdx = firstActiveM; mIdx < 12; mIdx++) {
            const nsM = resolveNonSalaryMonthBreakdown(salCfg, mIdx);
            anualNoSalarial = round2(anualNoSalarial + nsM.total);
            const mMetrics = (mIdx === refSampleMonth)
                ? mSample
                : calculateLaborMetrics(salCfg, new Date(year, mIdx, 15), params);
            anualIncrngo = round2(anualIncrngo + (mMetrics.incrngo || 0));
        }
        laborSummary = {
            basicSalary: round2(salCfg.basicSalary),
            monthlyNetEst: mSample.net,
            annualNonSalaryEst: anualNoSalarial,
            annualHealthPensionFspEst: anualIncrngo,
            retencionesAnualesEst: renta.taxSimulation.retencionesEstimadas,
            baseGravableAnual: renta.taxSimulation.baseGravableAnual,
            impuestoCedulaGeneralEst: renta.taxSimulation.impuestoEstimado,
            saldoAPagarEst: renta.taxSimulation.saldoAPagar
        };
    }

    // CDTs activos desde localStorage
    const cdtsList = safeJsonParse(localStorage.getItem('lumen_cdts_v1'), []);
    const activeCdts = (Array.isArray(cdtsList) ? cdtsList : [])
        .filter(c => c && c.estado !== 'liquidado' && (!c.fechaApertura || String(c.fechaApertura) <= `${year}-12-31`))
        .map(c => ({
            nombre: stripLeadingEmoji(c.nombre || c.entidad || 'CDT'),
            tipo: c.tipo || 'CDT',
            capital: round2(c.capital || 0),
            tasaEA: parseFloat(c.tasaEA) || 0,
            fechaApertura: c.fechaApertura || ''
        }));

    const balancesDec31 = (financeData.customAccounts || []).map(acc => ({
        nombre: stripLeadingEmoji(acc.name),
        tipo: acc.category === 'credit_card' ? 'Tarjeta de Crédito' : (acc.category === 'debt' ? 'Préstamo / Pasivo' : (acc.id.startsWith('CxC_') ? 'Cuenta por Cobrar' : 'Cuenta Bancaria / Liquidez')),
        saldo: round2(snapDec31.bals[acc.id] || 0)
    }));

    const pocketsDec31 = (financeData.pockets || [])
        .filter(p => !(p.startDate && /^\d{4}-\d{2}-\d{2}$/.test(p.startDate) && p.startDate > `${year}-12-31`))
        .map(p => {
            const snapTotal = round2(snapDec31.bals[p.id] ?? ((p.principal || 0) + (p.yields || 0)));
            const effYields = Math.min(snapTotal, round2(p.yields || 0));
            return {
                nombre: stripLeadingEmoji(p.name),
                entidad: p.entity || '',
                capital: Math.max(0, round2(snapTotal - effYields)),
                rendimientos: effYields,
                total: snapTotal
            };
        });

    const fixedAssetsDec31 = (financeData.fixedAssets || [])
        .filter(fa => fa.status === 'active' && !(fa.purchaseDate && /^\d{4}-\d{2}-\d{2}$/.test(fa.purchaseDate) && fa.purchaseDate > `${year}-12-31`))
        .map(fa => ({
            nombre: stripLeadingEmoji(fa.name),
            categoria: fa.category || 'Activo Fijo',
            valorCompra: round2(fa.purchaseValue || 0),
            valorActual: round2(fa.currentValue || 0)
        }));

    return {
        year,
        generatedAt: new Date().toLocaleString('es-CO'),
        params,
        renta,
        includedArchivedCount,
        txCount: yearTxs.length,
        grossIncomeReal,
        grossExpenseReal,
        refundsExcludedTotal,
        gmfTotalPaid,
        gmfDeductible50Est: round2(gmfTotalPaid * 0.5),
        laborSummary,
        spendByCard,
        incomeByCat,
        expenseByCat,
        balancesDec31,
        pocketsDec31,
        activeCdts,
        fixedAssetsDec31,
        snapDec31
    };
};

const formatAccountantPackageToCsv = (pkg) => {
    const cleanCell = (v) => {
        const sanitized = globalThis.LumenSecurity?.sanitizeCsvCell
            ? globalThis.LumenSecurity.sanitizeCsvCell(v)
            : String(v ?? '').replace(/[\r\n]+/g, ' ').trim();
        return `"${String(sanitized).replace(/"/g, '""')}"`;
    };
    const fmtNum = (n) => round2(n || 0).toFixed(2).replace('.', ',');
    const rows = [];
    const pushRow = (...cols) => rows.push(cols.map(cleanCell).join(';'));

    pushRow('PAQUETE INFORMATIVO PARA DECLARACIÓN DE RENTA (COLOMBIA)', `AÑO GRAVABLE ${pkg.year}`);
    pushRow('Generado por Lumen (Local-First)', pkg.generatedAt, `Movimientos analizados: ${pkg.txCount}`, pkg.includedArchivedCount > 0 ? `Incluye ${pkg.includedArchivedCount} archivados de IndexedDB` : 'Datos activos');
    pushRow('AVISO LEGAL / DESCARGO DE RESPONSABILIDAD', 'AVISO: Esta información es construida de acuerdo con lo registrado en la app. NO reemplaza la realidad económica del usuario ni la información exógena oficial con la que la DIAN u otras entidades validan tu obligación de declarar.');
    pushRow('');

    pushRow('1. PARÁMETROS Y TOPES DIAN (ART. 592 Y 594-3 E.T.)', 'VALOR REGISTRADO (COP)', 'TOPE LEGAL (COP)', 'ESTADO');
    pushRow(`UVT ${pkg.year}`, fmtNum(pkg.params.uvt), '-', '-');
    pushRow(`SMMLV ${pkg.year}`, fmtNum(pkg.params.smmlv), '-', '-');
    pushRow('Patrimonio Bruto a 31 Dic (4.500 UVT)', fmtNum(pkg.renta.current.patrimonio), fmtNum(pkg.renta.limits.patrimonio), pkg.renta.exceeds.patrimonio ? 'SUPERA TOPE' : 'Bajo tope');
    pushRow(`Ingresos Brutos Anuales sin reembolsos (${pkg.renta.uvtMeta?.ingresosLimitUvt || (pkg.renta.isReform2027 ? 1040 : 1400)} UVT)`, fmtNum(pkg.renta.current.ingresos), fmtNum(pkg.renta.limits.ingresos), pkg.renta.exceeds.ingresos ? 'SUPERA TOPE' : 'Bajo tope');
                 if (pkg.renta.isReform2027) {
                     pushRow('Renta Líquida Gravable proyectada (720 UVT)', fmtNum(pkg.renta.taxSimulation?.baseGravableAnual || 0), fmtNum(pkg.renta.limits.rentaGravable || 0), pkg.renta.exceeds.rentaGravable ? 'SUPERA TOPE' : 'Bajo tope');
                 }
                 if ((pkg.renta.current.dividendos || 0) > 0) {
                     pushRow('Dividendos registrados (Cédula Propia)', fmtNum(pkg.renta.current.dividendos), pkg.renta.isReform2027 ? '0% <= 300 UVT / 10% exceso' : 'Tabla Art. 242 E.T.', fmtNum(pkg.renta.taxSimulation?.impuestoDividendos || 0));
                 }
    pushRow('Consumos con Tarjetas de Crédito (1.400 UVT)', fmtNum(pkg.renta.current.tarjetas), fmtNum(pkg.renta.limits.tarjetas), pkg.renta.exceeds.tarjetas ? 'SUPERA TOPE' : 'Bajo tope');
    pushRow('Compras y Consumos Totales (1.400 UVT)', fmtNum(pkg.renta.current.compras), fmtNum(pkg.renta.limits.compras), pkg.renta.exceeds.compras ? 'SUPERA TOPE' : 'Bajo tope');
    pushRow('Consignaciones Bancarias (1.400 UVT)', fmtNum(pkg.renta.current.consignaciones), fmtNum(pkg.renta.limits.consignaciones), pkg.renta.exceeds.consignaciones ? 'SUPERA TOPE' : 'Bajo tope');
    pushRow('');

    pushRow('2. IMPUESTOS, RETENCIONES Y 4x1000 (GMF)', 'VALOR (COP)', 'OBSERVACIÓN');
    pushRow('Total 4x1000 (GMF) registrado en el año', fmtNum(pkg.gmfTotalPaid), 'Validar contra certificado anual bancario');
    pushRow('50% GMF deducible estimado (Art. 115 E.T.)', fmtNum(pkg.gmfDeductible50Est), 'Sujeto a certificación bancaria oficial');
    pushRow('Reembolsos / Devoluciones excluidos de ingresos', fmtNum(pkg.refundsExcludedTotal), 'Descontados del gasto neto para no inflar ingresos');
    if (pkg.laborSummary) {
        pushRow('Salario Básico Mensual configurado', fmtNum(pkg.laborSummary.basicSalary), 'Perfil laboral');
        pushRow('Ingresos No Salariales anuales estimados', fmtNum(pkg.laborSummary.annualNonSalaryEst), 'Según configuración de nómina');
        pushRow('Aportes obligatorios Salud + Pensión + FSP (anual est.)', fmtNum(pkg.laborSummary.annualHealthPensionFspEst), 'INCRNGO');
        pushRow('Retenciones en la fuente practicadas (anual est.)', fmtNum(pkg.laborSummary.retencionesAnualesEst), 'Mensual + Primas');
        pushRow('Base Gravable Cédula General estimada', fmtNum(pkg.laborSummary.baseGravableAnual), 'Art. 241 E.T.');
        pushRow('Impuesto a Cargo Cédula General estimado', fmtNum(pkg.laborSummary.impuestoCedulaGeneralEst), 'Simulación orientativa');
        pushRow('Saldo a Pagar / (A Favor) estimado', fmtNum(pkg.laborSummary.saldoAPagarEst), 'Impuesto menos retenciones');
    }
    pushRow('');

    pushRow('3. SALDOS A 31 DE DICIEMBRE (PATRIMONIO Y DEUDAS)', 'TIPO', 'SALDO A 31 DIC (COP)');
    pkg.balancesDec31.forEach(b => pushRow(b.nombre, b.tipo, fmtNum(b.saldo)));
    pkg.pocketsDec31.forEach(p => pushRow(`Bolsillo: ${p.nombre}`, p.entidad || 'Ahorro / Bolsillo', fmtNum(p.total)));
    pkg.activeCdts.forEach(c => pushRow(`${c.tipo}: ${c.nombre}`, `Tasa ${c.tasaEA}% E.A.`, fmtNum(c.capital)));
    pkg.fixedAssetsDec31.forEach(fa => pushRow(`Activo Fijo: ${fa.nombre}`, fa.categoria, fmtNum(fa.valorActual)));
    const totalFiscalNetWorthDec31 = round2((pkg.renta?.current?.patrimonio || 0) - (pkg.snapDec31?.liabilitiesTotal || 0));
    pushRow('TOTAL PATRIMONIO NETO A 31 DIC', 'Activos (incl. CDTs) - Pasivos', fmtNum(totalFiscalNetWorthDec31));
    pushRow('');

    pushRow('4. CONSUMOS ANUALES POR TARJETA DE CRÉDITO', 'TOTAL CONSUMIDO (COP)');
    const cardKeys = Object.keys(pkg.spendByCard);
    if (cardKeys.length === 0) pushRow('Sin consumos de tarjeta registrados', '0,00');
    else cardKeys.forEach(k => pushRow(k, fmtNum(pkg.spendByCard[k])));
    pushRow('');

    pushRow('5. RESUMEN ANUAL POR CATEGORÍA', 'TIPO', 'TOTAL ANUAL (COP)');
    Object.entries(pkg.incomeByCat).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => pushRow(k, 'INGRESO', fmtNum(v)));
    Object.entries(pkg.expenseByCat).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => pushRow(k, 'GASTO', fmtNum(v)));

    return '\uFEFF' + rows.join('\r\n');
};

// --- MOTOR DE CALENDARIO HÁBIL COLOMBIA (LEY EMILIANI + PASCUA, 100% OFFLINE) ---
const _colombianHolidaysCache = new Map();

const getColombianHolidaysSet = (rawYear) => {
    const year = parseInt(rawYear, 10) || new Date().getFullYear();
    if (_colombianHolidaysCache.has(year)) return _colombianHolidaysCache.get(year);

    const set = new Set();
    const fmtKey = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const addFixed = (mIdx, d) => set.add(fmtKey(new Date(year, mIdx, d)));
    const addEmiliani = (mIdx, d) => {
        const dt = new Date(year, mIdx, d);
        const shift = (8 - dt.getDay()) % 7;
        dt.setDate(dt.getDate() + shift);
        set.add(fmtKey(dt));
    };

    // 1. Festivos inamovibles
    addFixed(0, 1);   // Año Nuevo
    addFixed(4, 1);   // Día del Trabajo
    addFixed(6, 20);  // Independencia
    addFixed(7, 7);   // Batalla de Boyacá
    addFixed(11, 8);  // Inmaculada Concepción
    addFixed(11, 25); // Navidad

    // 2. Festivos Ley Emiliani (se trasladan al siguiente lunes si no caen lunes)
    addEmiliani(0, 6);   // Reyes Magos
    addEmiliani(2, 19);  // San José
    addEmiliani(5, 29);  // San Pedro y San Pablo
    addEmiliani(7, 15);  // Asunción de la Virgen
    addEmiliani(9, 12);  // Día de la Raza
    addEmiliani(10, 1);  // Todos los Santos
    addEmiliani(10, 11); // Independencia de Cartagena

    // 3. Festivos móviles respecto al Domingo de Pascua (Meeus/Jones/Butcher)
    const a = year % 19;
    const b = Math.floor(year / 100);
    const c = year % 100;
    const d = Math.floor(b / 4);
    const e = b % 4;
    const f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4);
    const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const easterMonth = Math.floor((h + l - 7 * m + 114) / 31) - 1;
    const easterDay = ((h + l - 7 * m + 114) % 31) + 1;

    const addEasterOffset = (offsetDays) => {
        const dt = new Date(year, easterMonth, easterDay + offsetDays);
        set.add(fmtKey(dt));
    };
    addEasterOffset(-3); // Jueves Santo
    addEasterOffset(-2); // Viernes Santo
    addEasterOffset(43); // Ascensión del Señor (lunes Emiliani)
    addEasterOffset(64); // Corpus Christi (lunes Emiliani)
    addEasterOffset(71); // Sagrado Corazón (lunes Emiliani)

    if (_colombianHolidaysCache.size > 20) _colombianHolidaysCache.clear();
    _colombianHolidaysCache.set(year, set);
    return set;
};

const isColombianBusinessDay = (year, monthIdx, day) => {
    const dt = new Date(year, monthIdx, day);
    const dow = dt.getDay();
    if (dow === 0 || dow === 6) return false;
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    return !getColombianHolidaysSet(dt.getFullYear()).has(key);
};

const getNthLastBusinessDayCol = (year, monthIdx, nthFromEnd = 1) => {
    const norm = new Date(year, monthIdx, 1);
    const y = norm.getFullYear();
    const m = norm.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    const targetCount = Math.max(1, Math.min(10, parseInt(nthFromEnd, 10) || 1));
    let found = 0;

    for (let day = lastDay; day >= 1; day--) {
        if (isColombianBusinessDay(y, m, day)) {
            found++;
            if (found === targetCount) return day;
        }
    }
    return 1;
};

const getResolvedSalaryPayDays = (config = {}, year = currentDate.getFullYear(), monthIdx = currentDate.getMonth()) => {
    const norm = new Date(year, monthIdx, 1);
    const y = norm.getFullYear();
    const m = norm.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    const clampDay = (d, fallback) => {
        const n = parseInt(d, 10);
        const safe = Number.isFinite(n) && n >= 1 ? Math.min(31, n) : fallback;
        return Math.min(safe, lastDay);
    };
    const isBiweekly = config?.frequency === 'biweekly';
    const mode = String(config?.payDay || '30');

    if (mode === 'custom') {
        if (isBiweekly) {
            let d1 = clampDay(config.customPayDay1, 15);
            let d2 = clampDay(config.customPayDay2, 30);
            if (d1 === d2) d2 = d1 < lastDay ? d1 + 1 : Math.max(1, d1 - 1);
            return d1 < d2 ? [d1, d2] : [d2, d1];
        }
        return [clampDay(config.customPayDay1, 30)];
    }
    if (mode === 'last') {
        return isBiweekly ? [Math.min(15, lastDay), lastDay] : [lastDay];
    }
    if (mode === 'penultimate') {
        const penDay = getNthLastBusinessDayCol(y, m, 2);
        return isBiweekly ? [Math.min(15, penDay), penDay] : [penDay];
    }
    if (mode === 'antepenultimate') {
        const anteDay = getNthLastBusinessDayCol(y, m, 3);
        return isBiweekly ? [Math.min(15, anteDay), anteDay] : [anteDay];
    }
    const stdMonthlyDay = /^\d+$/.test(mode) ? clampDay(mode, 30) : Math.min(30, lastDay);
    return isBiweekly ? [Math.min(15, lastDay), Math.min(30, lastDay)] : [stdMonthlyDay];
};
globalThis.getResolvedSalaryPayDays = getResolvedSalaryPayDays;
globalThis.isColombianBusinessDay = isColombianBusinessDay;

globalThis.DEFAULT_TAX_PARAMS_2027 = DEFAULT_TAX_PARAMS_2027;
             globalThis.ARL_RATES_PCT_BY_CLASS = ARL_RATES_PCT_BY_CLASS;
             globalThis.getBaseTaxDefaultsForYear = getBaseTaxDefaultsForYear;
             globalThis.isRescateFiscalRegime = isRescateFiscalRegime;
             globalThis.calcWorkerHealthRatePct = calcWorkerHealthRatePct;
             globalThis.calcArt241AnnualTableUVT = calcArt241AnnualTableUVT;
             globalThis.calcDividendsTaxCOP = calcDividendsTaxCOP;
             globalThis.confirmTaxYearTransitionTo2027 = confirmTaxYearTransitionTo2027;

             const api = Object.freeze({
                 countryCode: 'CO',
                 DEFAULT_TAX_PARAMS_2026,
                 DEFAULT_TAX_PARAMS_2027,
                 ARL_RATES_PCT_BY_CLASS,
                 getBaseTaxDefaultsForYear,
                 isRescateFiscalRegime,
                 calcWorkerHealthRatePct,
                 calcArt241AnnualTableUVT,
                 calcDividendsTaxCOP,
                 confirmTaxYearTransitionTo2027,
        getTaxParams,
        getTaxParamsByYearMap,
        getTaxParamsForYear,
        saveTaxParams,
        checkRentaDeclaration,
        getPocketPayrollMonthlyQuota,
        calcArt383TableUVT,
        calculateLaborMetrics,
        simulateExtraBonus,
        getHalfMonthIndex,
        getArt383MarginalRatePct,
        computeSteadyAnnualLaborPackage,
        detectColombianPayrollStepAlerts,
        computeSalaryRaiseSimulation,
        computeWorkdayCommuteBaseline90d,
        computeSalaryNegotiationSimulation,
        isTxPayrollAdvance,
        isTxMainPayrollPayment,
        getPayrollMonthStatus,
        compareInterannualPayrollAndTax,
        getColombianHolidaysSet,
        isColombianBusinessDay,
        getNthLastBusinessDayCol,
        getResolvedSalaryPayDays,
        buildAccountantTaxPackageData,
        formatAccountantPackageToCsv
    });

    Object.assign(globalThis, api);
    globalThis.LumenNominaCO = api;
})();