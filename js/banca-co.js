// ============================================================
// JS/BANCA-CO.JS — MOTOR DE BANCA E INVERSIONES COLOMBIA
// Propósito único: gravamen 4x1000 (GMF + cálculo inverso),
// rendimientos y portafolio CDT/CDAT, y cuota de manejo bancaria.
// ============================================================
(() => {
    'use strict';

// ==========================================
// MOTOR DE CUOTA DE MANEJO EN CUENTAS BANCARIAS (AHORROS / CORRIENTE)
// ==========================================
const isAccountMgmtFeeEligible = (acc) => {
                if (!acc || acc.category !== 'asset' || acc.id === 'Efectivo' || acc.id === '__PAYROLL_DEDUCTION__' || acc.isVirtualPayroll || String(acc.id).startsWith('CxC_')) return false;
    const sub = acc.accountSubType || 'savings';
    return sub === 'savings' || sub === 'checking';
};

const getAccountMgmtFeeDueDate = (acc, year, monthIndex) => {
    const rawDay = Math.max(1, Math.min(31, parseInt(acc?.mgmtFeeDay, 10) || 15));
    const startDay = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
    const effMonthIndex = (startDay > 1 && rawDay >= startDay) ? (monthIndex - 1) : monthIndex;
    const probe = new Date(year, effMonthIndex, 1);
    const maxDay = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
    return new Date(probe.getFullYear(), probe.getMonth(), Math.min(rawDay, maxDay), 12, 0, 0);
};

const evaluateAccountMgmtFeeCycle = (acc, monthId, currSnap = null, refDate = currentDate) => {
    if (!isAccountMgmtFeeEligible(acc) || !acc.hasMgmtFee || round2(acc.mgmtFee || 0) <= 0) {
        return { enabled: false, status: 'disabled', amount: 0, day: 15, dueDate: null, dueDateStr: '', waived: false, waiverLabel: '', insufficientFunds: false };
    }

    const [yStr, mStr] = String(monthId || getMonthId(refDate)).split('-');
    const y = parseInt(yStr, 10) || refDate.getFullYear();
    const mIdx = (parseInt(mStr, 10) || (refDate.getMonth() + 1)) - 1;
    const amount = round2(acc.mgmtFee || 0);
    const dueDate = getAccountMgmtFeeDueDate(acc, y, mIdx);
    const dueDateStr = dueDate.toLocaleDateString('en-CA');
    const todayStr = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()).toLocaleDateString('en-CA');
    const snap = currSnap || computeBalancesUpTo(monthId);
    const balance = round2(snap.bals?.[acc.id] || 0);
    const autoCharge = acc.mgmtFeeAutoCharge !== false;
    const isDueOrPast = dueDateStr <= todayStr;
    const isBeforeConfig = !!(acc.mgmtFeeConfiguredAt && dueDateStr < acc.mgmtFeeConfiguredAt);

    // 1. Verificar si ya fue cobrada (activa) o enviada a la Papelera
    const existingActive = (financeData.transactions || []).find(t =>
        !t.isDeleted && t.isAccountMgmtFee && String(t.mgmtFeeAccountId) === String(acc.id) && t.mgmtFeeMonthId === monthId
    );
    if (existingActive) {
        return { enabled: true, status: 'charged', amount, day: dueDate.getDate(), dueDate, dueDateStr, balance, autoCharge, waived: false, waiverLabel: '', existingTxId: existingActive.id, insufficientFunds: false };
    }

    const existingTrash = (financeData.transactions || []).find(t =>
        t.isDeleted && t.isAccountMgmtFee && String(t.mgmtFeeAccountId) === String(acc.id) && t.mgmtFeeMonthId === monthId
    );
    if (existingTrash) {
        return { enabled: true, status: 'in_trash', amount, day: dueDate.getDate(), dueDate, dueDateStr, balance, autoCharge, waived: false, waiverLabel: '', existingTxId: existingTrash.id, insufficientFunds: false };
    }

    // 2. Omitida manualmente por el usuario para este mes
    if (Array.isArray(acc.mgmtFeeSkippedMonths) && acc.mgmtFeeSkippedMonths.includes(monthId)) {
        return { enabled: true, status: 'skipped', amount, day: dueDate.getDate(), dueDate, dueDateStr, balance, autoCharge, waived: false, waiverLabel: 'Omitida este mes', insufficientFunds: false };
    }

    // 3. Reglas opcionales de exoneración bancaria (convenio activo, saldo mínimo o ingresos del mes)
    const waiverType = acc.mgmtFeeWaiverType || 'none';
    const waiverAmount = round2(acc.mgmtFeeWaiverAmount || 0);
    if (waiverType === 'agreement') {
        return { enabled: true, status: 'waived', amount, day: dueDate.getDate(), dueDate, dueDateStr, balance, autoCharge, waived: true, waiverLabel: 'Exonerada por convenio activo', insufficientFunds: false };
    }
    if (waiverType === 'min_balance' && waiverAmount > 0 && balance >= waiverAmount) {
        return { enabled: true, status: 'waived', amount, day: dueDate.getDate(), dueDate, dueDateStr, balance, autoCharge, waived: true, waiverLabel: `Exonerada (saldo ≥ ${formatCompact(waiverAmount)})`, insufficientFunds: false };
    }
    if (waiverType === 'monthly_income' && waiverAmount > 0) {
        const inflows = getAccountMonthlyInflows(acc.id, monthId);
        if (inflows >= waiverAmount) {
            return { enabled: true, status: 'waived', amount, day: dueDate.getDate(), dueDate, dueDateStr, balance, autoCharge, waived: true, waiverLabel: `Exonerada por convenio (ingresos ≥ ${formatCompact(waiverAmount)})`, insufficientFunds: false };
        }
    }

    if (isBeforeConfig) {
        return {
            enabled: true,
            status: 'before_config',
            amount,
            day: dueDate.getDate(),
            dueDate,
            dueDateStr,
            balance,
            autoCharge,
            waived: false,
            waiverLabel: 'Inicia el próximo mes',
            isDueOrPast,
            isBeforeConfig: true,
            insufficientFunds: false,
            canAutoCharge: false
        };
    }

    const insufficientFunds = (acc.accountSubType || 'savings') !== 'checking' && balance < amount;
    const canAutoCharge = autoCharge && isDueOrPast && !insufficientFunds;

    return {
        enabled: true,
        status: 'pending',
        amount,
        day: dueDate.getDate(),
        dueDate,
        dueDateStr,
        balance,
        autoCharge,
        waived: false,
        waiverLabel: '',
        isDueOrPast,
        isBeforeConfig,
        insufficientFunds,
        canAutoCharge
    };
};

const chargeAccountMgmtFee = (accountId, targetMonthId = null, { isAuto = false, allowManualOverride = false, skipSave = false } = {}) => {
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
    if (!acc || !isAccountMgmtFeeEligible(acc) || !acc.hasMgmtFee) return { ok: false, reason: 'Cuenta no elegible' };

    const mId = targetMonthId || getMonthId(currentDate);
    const snap = computeBalancesUpTo(mId);
    const st = evaluateAccountMgmtFeeCycle(acc, mId, snap, currentDate);

    if (!st.enabled || st.amount <= 0) return { ok: false, reason: 'Cuota inválida' };
    if (st.status === 'charged') return { ok: false, reason: 'Ya fue cobrada en este mes' };
    if (!allowManualOverride && (st.status === 'in_trash' || st.status === 'skipped' || st.status === 'waived')) {
        return { ok: false, reason: 'Ciclo omitido o exonerado' };
    }

    // Si estaba omitida y el usuario la cobra manualmente, limpiar la omisión de ese mes
    if (allowManualOverride && Array.isArray(acc.mgmtFeeSkippedMonths)) {
        acc.mgmtFeeSkippedMonths = acc.mgmtFeeSkippedMonths.filter(m => m !== mId);
    }

    const now = new Date();
    const nowMonthId = getMonthId(now);
    const txDateObj = ((isAuto && st.dueDate && st.dueDate <= now) || (mId !== nowMonthId && st.dueDate))
        ? st.dueDate
        : now;
    const usedIds = new Set((financeData.transactions || []).map(t => Number(t.id)));
    let nextId = txDateObj.getTime();
    while (usedIds.has(nextId)) nextId += 1;

    const feeCat = (financeData.categories?.expense || []).find(c => /cuotas\s*\/\s*intereses|bancari|financiero/i.test(stripLeadingEmoji(c.name)));
    const catName = feeCat ? feeCat.name : 'Cuotas / Intereses';
    const cleanAcc = stripLeadingEmoji(acc.name);

    const tx = {
        id: nextId,
        monthId: mId,
        type: 'expense',
        status: 'closed',
        account: acc.id,
        category: catName,
        subcategory: 'General',
        description: `Cuota de manejo (${cleanAcc})`,
        amount: st.amount,
        date: `${txDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
        isAdjustment: false,
        isTripIsolated: false,
        isAccountMgmtFee: true,
        mgmtFeeAccountId: acc.id,
        mgmtFeeMonthId: mId
    };

    financeData.transactions.push(tx);
    if (!skipSave) localStorage.setItem('myFinances', JSON.stringify(financeData));
    return { ok: true, tx };
};

const processAutoAccountMgmtFees = (refDate = currentDate) => {
    if (!financeData || !Array.isArray(financeData.customAccounts)) return 0;
    const currMId = getMonthId(refDate);
    const [cy, cm] = currMId.split('-').map(Number);
    const prevProbe = new Date(cy, cm - 2, 1);
    const prevMId = `${prevProbe.getFullYear()}-${String(prevProbe.getMonth() + 1).padStart(2, '0')}`;
    const targetMonths = [prevMId, currMId];

    let chargedCount = 0;

    targetMonths.forEach(mId => {
        let snap = null;
        financeData.customAccounts.forEach(acc => {
            if (!isAccountMgmtFeeEligible(acc) || !acc.hasMgmtFee || acc.mgmtFeeAutoCharge === false) return;
            if (mId === prevMId) {
                const cfgDate = String(acc.mgmtFeeConfiguredAt || '');
                if (!/^\d{4}-\d{2}-\d{2}$/.test(cfgDate) || cfgDate.slice(0, 7) > prevMId) return;
            }
            if (!snap) snap = computeBalancesUpTo(mId);
            const st = evaluateAccountMgmtFeeCycle(acc, mId, snap, refDate);
            if (st.enabled && st.status === 'pending' && st.canAutoCharge) {
                const res = chargeAccountMgmtFee(acc.id, mId, { isAuto: true, skipSave: true });
                if (res.ok) {
                    chargedCount++;
                    snap = computeBalancesUpTo(mId);
                }
            }
        });
    });

    if (chargedCount > 0) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }

    return chargedCount;
};

// ============================================================
// MOTOR FINANCIERO: CDT Y CDAT (COLOMBIA)
// ============================================================

/**
 * Calcula los rendimientos de un CDT o CDAT a partir de su tasa Efectiva Anual (E.A.).
 * @param {Object} params
 * @param {number} params.capital - Monto invertido en COP
 * @param {number} params.tasaEA - Tasa Efectiva Anual en porcentaje (ej. 10.5 para 10.5% E.A.)
 * @param {number} params.plazoDias - Plazo total en días (ej. 15, 30, 90, 180, 360)
 * @param {number} [params.baseDias=360] - Base anual del banco: 360 (comercial estándar) o 365 (calendario)
 * @param {number} [params.retefuentePct=4] - Retención en la fuente sobre rendimientos (4% en Colombia)
 * @param {'vencimiento'|'mensual'|'trimestral'|'semestral'} [params.periodicidad='vencimiento']
 */
function calculateCDTReturns({
    capital,
    tasaEA,
    plazoDias,
    baseDias = null,
    retefuentePct = 4,
    periodicidad = 'vencimiento'
}) {
    const cap = Math.max(0, Number(capital) || 0);
    const ea = Math.max(0, Number(tasaEA) || 0) / 100;
    const dias = Math.max(1, Math.round(Number(plazoDias) || 0));
    const resolvedBasePref = baseDias !== null && baseDias !== undefined
        ? Number(baseDias)
        : (globalThis.LumenCalc?.getCalcOptions?.()?.cdtYearBase ?? financeData?.preferences?.calcOptions?.cdtYearBase ?? 360);
    const base = Number(resolvedBasePref) === 365 ? 365 : 360;
    const retRate = Math.max(0, Number(retefuentePct) || 0) / 100;

    if (cap === 0 || ea === 0) {
        return {
            capital: cap,
            tasaPeriodoPct: 0,
            rendimientoBruto: 0,
            retefuente: 0,
            rendimientoNeto: 0,
            pagoPeriodicoNeto: 0,
            numeroPagos: 1,
            totalAlVencimiento: cap,
            totalAcumulado: cap
        };
    }

    const diasPorPeriodoMap = {
        vencimiento: dias,
        mensual: 30,
        trimestral: 90,
        semestral: 180
    };

    const diasPeriodo = periodicidad === 'vencimiento'
        ? dias
        : Math.min(dias, diasPorPeriodoMap[periodicidad] || dias);

    const numeroPagos = periodicidad === 'vencimiento'
        ? 1
        : Math.max(1, dias / diasPeriodo);

    // Conversión exacta de E.A. a tasa efectiva del período: (1 + EA)^(días/base) - 1
    const tasaPeriodo = Math.pow(1 + ea, diasPeriodo / base) - 1;
    const brutoPorPeriodo = cap * tasaPeriodo;
    const retefuentePorPeriodo = brutoPorPeriodo * retRate;
    const netoPorPeriodo = brutoPorPeriodo - retefuentePorPeriodo;

    const fullPeriods = periodicidad === 'vencimiento' ? 1 : Math.floor(dias / diasPeriodo);
    const stubDays = periodicidad === 'vencimiento' ? 0 : (dias - fullPeriods * diasPeriodo);
    const stubTasa = stubDays > 0 ? (Math.pow(1 + ea, stubDays / base) - 1) : 0;
    const stubBruto = cap * stubTasa;
    const stubRet = stubBruto * retRate;
    const stubNeto = stubBruto - stubRet;

    const rendimientoBruto = (brutoPorPeriodo * fullPeriods) + stubBruto;
    const retefuente = (retefuentePorPeriodo * fullPeriods) + stubRet;
    const rendimientoNeto = (netoPorPeriodo * fullPeriods) + stubNeto;

    // Si paga al vencimiento, recibe capital + todo el rendimiento neto junto.
    // Si paga periódico, en cada corte recibe el interés neto y al final recibe capital + último corte (o fracción final).
    const finalCouponNeto = stubDays > 0 ? stubNeto : netoPorPeriodo;
    const totalAlVencimiento = cap + finalCouponNeto;
    const totalAcumulado = cap + rendimientoNeto;

    return {
        capital: cap,
        tasaPeriodoPct: +(tasaPeriodo * 100).toFixed(4),
        rendimientoBruto: Math.round(rendimientoBruto * 100) / 100,
        retefuente: Math.round(retefuente * 100) / 100,
        rendimientoNeto: Math.round(rendimientoNeto * 100) / 100,
        pagoPeriodicoNeto: Math.round(netoPorPeriodo * 100) / 100,
        numeroPagos: +numeroPagos.toFixed(2),
        totalAlVencimiento: Math.round(totalAlVencimiento * 100) / 100,
        totalAcumulado: Math.round(totalAcumulado * 100) / 100
    };
}

/**
 * Evalúa fechas, progreso y rendimiento causado hasta hoy de un CDT o CDAT guardado.
 * @param {Object} cdt - Objeto { tipo: 'CDT'|'CDAT', capital, tasaEA, plazoDias, fechaApertura, baseDias, retefuentePct, periodicidad, estado }
 * @param {Date} [refDate=new Date()]
 */
/**
 * Evalúa fechas, progreso y rendimiento causado hasta hoy de un CDT o CDAT guardado.
 * @param {Object} cdt - Objeto { tipo: 'CDT'|'CDAT', capital, tasaEA, plazoDias, fechaApertura, baseDias, retefuentePct, periodicidad, estado }
 * @param {Date} [refDate=new Date()]
 */
function evaluateCDTStatus(cdt, refDate = new Date()) {
    const safeRef = (refDate instanceof Date && !Number.isNaN(refDate.getTime())) ? refDate : new Date();
    const startParts = String(cdt?.fechaApertura || '').split('-').map(Number);
    const candidateStart = (startParts.length === 3 && startParts.every(n => Number.isFinite(n) && n > 0))
        ? new Date(startParts[0], startParts[1] - 1, startParts[2])
        : null;
    const start = (candidateStart && !Number.isNaN(candidateStart.getTime()))
        ? candidateStart
        : new Date(safeRef.getFullYear(), safeRef.getMonth(), safeRef.getDate());

    const today = new Date(safeRef.getFullYear(), safeRef.getMonth(), safeRef.getDate());
    const plazoDias = Math.max(1, Math.round(Number(cdt?.plazoDias) || 30));

    const maturity = new Date(start);
    maturity.setDate(maturity.getDate() + plazoDias);

    const msPerDay = 86400000;
    const rawElapsed = Math.round((today - start) / msPerDay);
    const diasTranscurridos = Math.max(0, Math.min(plazoDias, rawElapsed));
    const diasRestantes = Math.max(0, plazoDias - diasTranscurridos);
    const progresoPct = Math.min(100, Math.max(0, Math.round((diasTranscurridos / plazoDias) * 100)));

    const proyeccionTotal = calculateCDTReturns(cdt || {});
    let causadoNeto = 0;
    if (diasTranscurridos > 0) {
        if (!cdt?.periodicidad || cdt.periodicidad === 'vencimiento') {
            causadoNeto = calculateCDTReturns({ ...cdt, plazoDias: diasTranscurridos, periodicidad: 'vencimiento' }).rendimientoNeto;
        } else {
            causadoNeto = round2(proyeccionTotal.rendimientoNeto * (diasTranscurridos / plazoDias));
        }
    }
    const causadoHoy = { rendimientoNeto: causadoNeto };

    const estaVencido = today >= maturity && cdt?.estado !== 'liquidado';
    const yyyy = maturity.getFullYear();
    const mm = String(maturity.getMonth() + 1).padStart(2, '0');
    const dd = String(maturity.getDate()).padStart(2, '0');

    return {
        fechaVencimiento: `${yyyy}-${mm}-${dd}`,
        diasTranscurridos,
        diasRestantes,
        progresoPct,
        estaVencido,
        rendimientoCausadoNeto: causadoHoy.rendimientoNeto,
        valorActualEstimado: Math.round((Number(cdt?.capital || 0) + causadoHoy.rendimientoNeto) * 100) / 100,
        proyeccionTotal
    };
}

/**
- Consolida el portafolio de CDT/CDAT y genera alertas inteligentes para Recaps y Lumi.
- @param {Date} [refDate=new Date()]
 */
function getCDTPortfolioInsights(refDate = new Date()) {
    let list = [];
    try { list = JSON.parse(localStorage.getItem('lumen_cdts_v1') || '[]'); } catch (e) { list = []; }

    const isPrivOn = localStorage.getItem('myFinancesPrivacyMode') === 'true';
    const fmtAlertCop = (val, withPlus = false) => {
        if (isPrivOn) return '$ ****';
        return `${withPlus ? '+' : ''}$${Math.round(Number(val) || 0).toLocaleString('es-CO')}`;
    };

    const activos = list.filter(item => item && item.estado !== 'liquidado');
    let capitalTotal = 0;
    let valorActualTotal = 0;
    let rendimientoCausadoTotal = 0;
    let rendimientoProyectadoTotal = 0;

    const alertas = [];
    const evaluados = activos.map(item => {
        const st = evaluateCDTStatus(item, refDate);
        const cap = Number(item.capital) || 0;

        capitalTotal += cap;
        valorActualTotal += st.valorActualEstimado;
        rendimientoCausadoTotal += st.rendimientoCausadoNeto;
        rendimientoProyectadoTotal += st.proyeccionTotal.rendimientoNeto;

        // 1. Alerta: Título ya vencido pendiente de gestión
        if (st.estaVencido) {
            alertas.push({
                nivel: 'high',
                tipo: 'vencido',
                diasRestantes: 0,
                titulo: `${item.tipo} en ${item.entidad} vencido`,
                mensaje: `Cumplió su plazo el ${st.fechaVencimiento}. Decide si liquidas ${fmtAlertCop(st.proyeccionTotal.totalAcumulado)} a tu cuenta o lo renuevas.`
            });
        }
        // 2. Alerta: Próximo a vencer en los siguientes 10 días
        else if (st.diasRestantes <= 10) {
            alertas.push({
                nivel: 'medium',
                tipo: 'proximo_vencer',
                diasRestantes: st.diasRestantes,
                titulo: `${item.tipo} en ${item.entidad} vence en ${st.diasRestantes} día${st.diasRestantes === 1 ? '' : 's'}`,
                mensaje: `El ${st.fechaVencimiento} recibirás ${fmtAlertCop(st.proyeccionTotal.totalAcumulado)} netos. Planifica si reinviertes o usas esa liquidez.`
            });
        }

        // 3. Alerta: Pago periódico de intereses (Mensual / Trimestral / Semestral)
        if (!st.estaVencido && item.periodicidad && item.periodicidad !== 'vencimiento') {
            const ciclo = item.periodicidad === 'mensual' ? 30 : (item.periodicidad === 'trimestral' ? 90 : 180);
            if (st.diasTranscurridos > 0 && (st.diasTranscurridos % ciclo <= 3 || st.diasTranscurridos % ciclo >= ciclo - 3)) {
                alertas.push({
                    nivel: 'info',
                    tipo: 'corte_intereses',
                    titulo: `Corte de intereses (${item.tipo} ${item.entidad})`,
                    mensaje: `Pago periódico estimado de ${fmtAlertCop(st.proyeccionTotal.pagoPeriodicoNeto, true)} netos.`
                });
            }
        }

        return { ...item, status: st };
    });

    // 4. Alerta positiva de crecimiento pasivo en el Recap del mes
    if (rendimientoCausadoTotal > 0) {
        alertas.push({
            nivel: 'positive',
            tipo: 'rendimiento_pasivo',
            titulo: 'Tu dinero trabajó por ti',
            mensaje: `Tus títulos acumulan ${fmtAlertCop(rendimientoCausadoTotal, true)} netos en rendimientos sin mover un dedo.`
        });
    }

    return {
        cantidadActivos: activos.length,
        capitalTotal: Math.round(capitalTotal * 100) / 100,
        valorActualTotal: Math.round(valorActualTotal * 100) / 100,
        rendimientoCausadoTotal: Math.round(rendimientoCausadoTotal * 100) / 100,
        rendimientoProyectadoTotal: Math.round(rendimientoProyectadoTotal * 100) / 100,
        titulos: evaluados,
        alertas
    };
}

// --- MOTOR DE GRAVAMEN A LOS MOVIMIENTOS FINANCIEROS (4x1000 / GMF) ---
const getGmfAccountInfo = (acc, customParams = null) => {
    const params = customParams || getTaxParams();
    const uvt = round2(params.uvt || 52374);

    if (!acc || acc.category !== 'asset' || acc.id === 'Efectivo' || acc.id === '__PAYROLL_DEDUCTION__' || acc.isVirtualPayroll || String(acc.id).startsWith('CxC_') || acc.accountSubType === 'cash') {
        return { applies: false, subType: 'cash', isExempt: true, monthlyCapCop: 0, capUvt: 0, needsSetup: false, label: 'Efectivo (Sin 4x1000)' };
    }

    const subType = acc.accountSubType || 'unconfigured';
    const isMarked350 = !!acc.gmfExempt;

    if (subType === 'wallet') {
        const capUvt = isMarked350 ? 350 : 65;
        return {
            applies: true,
            subType: 'wallet',
            isExempt: true,
            capUvt,
            monthlyCapCop: round2(capUvt * uvt),
            needsSetup: false,
            label: isMarked350 ? 'Billetera / Ahorros Exenta (350 UVT)' : 'Billetera / Bajo Monto (65 UVT)'
        };
    }

    if (subType === 'checking') {
        return {
            applies: true,
            subType: 'checking',
            isExempt: false,
            capUvt: 0,
            monthlyCapCop: 0,
            needsSetup: false,
            label: 'Cuenta Corriente (Grava 4x1000)'
        };
    }

    // 'savings' o cuenta bancaria previa a la actualización ('unconfigured')
    const capUvt = isMarked350 ? 350 : 0;
    return {
        applies: true,
        subType: subType === 'unconfigured' ? 'savings' : subType,
        isExempt: isMarked350,
        capUvt,
        monthlyCapCop: round2(capUvt * uvt),
        needsSetup: !acc.accountSubType,
        label: isMarked350 ? 'Ahorros Exenta (350 UVT)' : 'Ahorros (Grava 4x1000)'
    };
};

const toGmfCalendarMonthId = (d = new Date()) => {
    const dt = (d instanceof Date && !Number.isNaN(d.getTime())) ? d : new Date();
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
};

const getTxGmfCalendarMonthId = (t) => {
    const rawTs = Number(t?.id);
    if (Number.isFinite(rawTs) && rawTs > 946684800000) {
        return toGmfCalendarMonthId(new Date(rawTs));
    }
    if (typeof getTxEffectiveDateObj === 'function') {
        return toGmfCalendarMonthId(getTxEffectiveDateObj(t, currentDate));
    }
    return String(t?.monthId || toGmfCalendarMonthId(currentDate));
};

const getMonthlyGmfUsedOutflows = (accountId, monthId = null, excludeTxId = null) => {
                const targetCalMonth = (monthId instanceof Date)
                    ? toGmfCalendarMonthId(monthId)
                    : (/^\d{4}-\d{2}$/.test(String(monthId || '')) ? String(monthId) : toGmfCalendarMonthId(currentDate));
                const exclStr = excludeTxId ? String(excludeTxId) : '';
                const sameBankTransferIds = new Set();
                (financeData.transactions || []).forEach(tr => {
                    if (!tr || tr.isDeleted || tr.type !== 'transfer' || !isTxClosed(tr)) return;
                    if (tr.isSameBankTransfer || areAccountsSameBankGroup(tr.account, tr.toAccount)) {
                        sameBankTransferIds.add(String(tr.id));
                    }
                });
                let used = 0;
                (financeData.transactions || []).forEach(t => {
                    if (t.isDeleted || t.isAdjustment || t.isGmfTax || t.isAccountMgmtFee) return;
                    if (t.isSharedTrip && t.paidBy === 'companion') return;
                    if (exclStr && (String(t.id) === exclStr || String(t.linkedToTransfer || '') === exclStr)) return;
                    if (t.linkedToTransfer && sameBankTransferIds.has(String(t.linkedToTransfer))) return;
                    if (getTxGmfCalendarMonthId(t) !== targetCalMonth || !isTxClosed(t)) return;

        if (t.type === 'expense' && t.account === accountId) {
            used = round2(used + round2(t.amount));
        } else if (
            t.type === 'transfer'
            && t.account === accountId
            && !t.isSameBankTransfer
            && !areAccountsSameBankGroup(t.account, t.toAccount)
        ) {
            used = round2(used + round2(t.amount));
        }
    });
    return used;
};

const calculateTransactionGmf = ({ accountId, amount, type, toAccountId = '', isSameBank = false, dateObj = new Date(), excludeTxId = null }) => {
    const cleanAmt = Math.max(0, round2(amount || 0));
    if (cleanAmt <= 0 || (type !== 'expense' && type !== 'transfer')) {
        return { applies: false, gmfAmount: 0, taxableAmount: 0, remainingCapAfter: 0, monthlyCapCop: 0, usedThisMonth: 0, isExempt: true, needsSetup: false };
    }

    const autoSameBank = type === 'transfer' && (Boolean(isSameBank) || areAccountsSameBankGroup(accountId, toAccountId));
    if (autoSameBank) {
        return { applies: false, gmfAmount: 0, taxableAmount: 0, remainingCapAfter: 0, monthlyCapCop: 0, usedThisMonth: 0, isExempt: true, needsSetup: false, sameBankExempt: true };
    }

    const acc = getAccountObj(accountId);
    const info = getGmfAccountInfo(acc);
    if (!info.applies) {
        return { applies: false, gmfAmount: 0, taxableAmount: 0, remainingCapAfter: 0, monthlyCapCop: 0, usedThisMonth: 0, isExempt: true, needsSetup: false };
    }

    const calMId = toGmfCalendarMonthId(dateObj);
    const usedThisMonth = getMonthlyGmfUsedOutflows(accountId, calMId, excludeTxId);
    const remainingCapBefore = Math.max(0, round2(info.monthlyCapCop - usedThisMonth));
    const taxableAmount = Math.max(0, round2(cleanAmt - remainingCapBefore));
    const rawGmf = taxableAmount * 0.004;
    const roundGmf = window.LumenCalc?.resolveAccountGmfRoundToPeso
        ? window.LumenCalc.resolveAccountGmfRoundToPeso(acc)
        : (acc?.gmfRoundingMode === 'peso'
            ? true
            : (acc?.gmfRoundingMode === 'cents'
                ? false
                : (window.LumenCalc?.getCalcOptions
                    ? window.LumenCalc.getCalcOptions().gmfRoundToPeso !== false
                    : (financeData?.preferences?.calcOptions?.gmfRoundToPeso !== false))));
    const gmfAmount = roundGmf ? Math.round(rawGmf) : round2(rawGmf);
    const remainingCapAfter = Math.max(0, round2(remainingCapBefore - cleanAmt));

    return {
        applies: true,
        subType: info.subType,
        isExempt: info.isExempt,
        needsSetup: info.needsSetup,
        capUvt: info.capUvt,
        monthlyCapCop: info.monthlyCapCop,
        usedThisMonth,
        remainingCapBefore,
        remainingCapAfter,
        taxableAmount,
        roundToPeso: roundGmf,
        roundingMode: acc?.gmfRoundingMode || 'global',
        gmfAmount
    };
};

const calculateInverseGmfAmount = ({
    accountId,
    targetTotalDebit,
    type = 'transfer',
    toAccountId = '',
    isSameBank = false,
    dateObj = new Date(),
    excludeTxId = null
} = {}) => {
    const cleanTarget = Math.max(0, round2(targetTotalDebit || 0));
    const baseInt = Math.max(0, Math.floor(cleanTarget));
    const buildNonApplicable = (extra = {}) => ({
        applies: false,
        needsAdjustment: false,
        partialCapCrossed: false,
        targetTotalDebit: cleanTarget,
        exactAmount: cleanTarget,
        gmfExact: 0,
        totalDebitExact: cleanTarget,
        integerAmount: baseInt,
        gmfInteger: 0,
        gmfIntegerBankRounded: 0,
        totalDebitInteger: baseInt,
        totalDebitBankRounded: baseInt,
        capUvt: 0,
        monthlyCapCop: 0,
        usedThisMonth: 0,
        remainingCapBefore: 0,
        isExempt: true,
        needsSetup: false,
        ...extra
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || cleanTarget <= 0 || (type !== 'expense' && type !== 'transfer')) {
        return buildNonApplicable();
    }

    if (type === 'transfer' && (Boolean(isSameBank) || areAccountsSameBankGroup(accountId, toAccountId))) {
        return buildNonApplicable({ sameBankExempt: true });
    }

    const acc = getAccountObj(accountId);
    const info = getGmfAccountInfo(acc);
    if (!info.applies) {
        return buildNonApplicable();
    }

    const effDate = (dateObj instanceof Date && !isNaN(dateObj.getTime())) ? dateObj : new Date();
    const calMId = toGmfCalendarMonthId(effDate);
    const usedThisMonth = getMonthlyGmfUsedOutflows(accountId, calMId, excludeTxId);
    const remainingCapBefore = Math.max(0, round2(info.monthlyCapCop - usedThisMonth));

    // Si todo el débito deseado cabe dentro del tope exento restante (65 o 350 UVT), el 4x1000 es $0
    if (cleanTarget <= remainingCapBefore) {
        return {
            applies: true,
            subType: info.subType,
            isExempt: info.isExempt,
            needsSetup: info.needsSetup,
            needsAdjustment: false,
            partialCapCrossed: false,
            targetTotalDebit: cleanTarget,
            exactAmount: cleanTarget,
            gmfExact: 0,
            totalDebitExact: cleanTarget,
            integerAmount: baseInt,
            gmfInteger: 0,
            gmfIntegerBankRounded: 0,
            totalDebitInteger: baseInt,
            totalDebitBankRounded: baseInt,
            capUvt: info.capUvt,
            monthlyCapCop: info.monthlyCapCop,
            usedThisMonth,
            remainingCapBefore
        };
    }

    // Ecuación universal: R + (TotalDeseado - R) / 1.004 (cubre R = 0 y cruce parcial de UVT con R > 0)
    let exactAmount = Math.max(0, round2(remainingCapBefore + ((cleanTarget - remainingCapBefore) / 1.004)));
    let exactEval = calculateTransactionGmf({
        accountId,
        amount: exactAmount,
        type,
        toAccountId,
        isSameBank,
        dateObj: effDate,
        excludeTxId
    });
    let exactGuard = 0;
    while (exactAmount > 0 && round2(exactAmount + (exactEval.gmfAmount || 0)) > cleanTarget && exactGuard < 5) {
        exactAmount = Math.max(0, round2(exactAmount - 0.01));
        exactEval = calculateTransactionGmf({
            accountId,
            amount: exactAmount,
            type,
            toAccountId,
            isSameBank,
            dateObj: effDate,
            excludeTxId
        });
        exactGuard += 1;
    }

    // Monto en pesos enteros blindado contra redondeo bancario al peso
    let integerAmount = Math.max(0, Math.floor(exactAmount));
    let intEval = calculateTransactionGmf({
        accountId,
        amount: integerAmount,
        type,
        toAccountId,
        isSameBank,
        dateObj: effDate,
        excludeTxId
    });
    let intGuard = 0;
    while (
        integerAmount > 0 &&
        (
            round2(integerAmount + (intEval.gmfAmount || 0)) > cleanTarget ||
            round2(integerAmount + Math.round(intEval.gmfAmount || 0)) > cleanTarget
        ) &&
        intGuard < 5
    ) {
        integerAmount = Math.max(0, integerAmount - 1);
        intEval = calculateTransactionGmf({
            accountId,
            amount: integerAmount,
            type,
            toAccountId,
            isSameBank,
            dateObj: effDate,
            excludeTxId
        });
        intGuard += 1;
    }

    const gmfExact = round2(exactEval.gmfAmount || 0);
    const totalDebitExact = round2(exactAmount + gmfExact);
    const gmfInteger = round2(intEval.gmfAmount || 0);
    const gmfIntegerBankRounded = Math.round(gmfInteger);
    const totalDebitInteger = round2(integerAmount + gmfInteger);
    const totalDebitBankRounded = round2(integerAmount + gmfIntegerBankRounded);

    return {
        applies: true,
        subType: info.subType,
        isExempt: info.isExempt,
        needsSetup: info.needsSetup,
        needsAdjustment: exactAmount < cleanTarget,
        partialCapCrossed: remainingCapBefore > 0 && cleanTarget > remainingCapBefore,
        targetTotalDebit: cleanTarget,
        exactAmount,
        gmfExact,
        totalDebitExact,
        integerAmount,
        gmfInteger,
        gmfIntegerBankRounded,
        totalDebitInteger,
        totalDebitBankRounded,
        capUvt: info.capUvt,
        monthlyCapCop: info.monthlyCapCop,
        usedThisMonth,
        remainingCapBefore
    };
};

const evaluateAccountGmfMaxOutflow = ({
    accountId,
    attemptedAmount = 0,
    type = 'transfer',
    toAccountId = '',
    isSameBank = false,
    dateObj = new Date(),
    excludeTxId = null
} = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !accountId) {
        return { ok: false };
    }
    const acc = getAccountObj(accountId);
            if (!acc || acc.category !== 'asset' || acc.isVirtualPayroll || String(acc.id) === '__PAYROLL_DEDUCTION__' || String(acc.id).startsWith('CxC_')) {
                return { ok: false };
            }

    const effDate = (dateObj instanceof Date && !isNaN(dateObj.getTime())) ? dateObj : new Date();
    const currMId = getMonthId(currentDate);
    const txMId = getMonthId(effDate);
    const refMId = txMId > currMId ? txMId : currMId;
    const snap = computeBalancesUpTo(refMId);
    const availableBalance = Math.max(0, round2(snap?.bals?.[acc.id] || 0));

    const maxPlan = calculateInverseGmfAmount({
        accountId: acc.id,
        targetTotalDebit: availableBalance,
        type,
        toAccountId,
        isSameBank,
        dateObj: effDate,
        excludeTxId
    });

    const cleanAttempt = Math.max(0, round2(attemptedAmount || 0));
    let attemptGmf = { gmfAmount: 0, applies: false };
    if (cleanAttempt > 0 && (type === 'expense' || type === 'transfer')) {
        attemptGmf = calculateTransactionGmf({
            accountId: acc.id,
            amount: cleanAttempt,
            type,
            toAccountId,
            isSameBank,
            dateObj: effDate,
            excludeTxId
        });
    }

    const attemptTotalDebit = round2(cleanAttempt + (attemptGmf.gmfAmount || 0));
    const exceedsBalance = availableBalance > 0 && cleanAttempt > 0 && attemptTotalDebit > availableBalance;
    const exceedsOnlyByGmf = exceedsBalance && cleanAttempt <= availableBalance && (attemptGmf.gmfAmount || 0) > 0;
    const shortfall = exceedsBalance ? round2(attemptTotalDebit - availableBalance) : 0;

    return {
        ok: true,
        accountId: String(acc.id),
        accountName: typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(acc.name || acc.id) : String(acc.name || acc.id),
        availableBalance,
        attemptedAmount: cleanAttempt,
        attemptGmfAmount: round2(attemptGmf.gmfAmount || 0),
        attemptTotalDebit,
        exceedsBalance,
        exceedsOnlyByGmf,
        shortfall,
        maxPlan
    };
};

globalThis.calculateInverseGmfAmount = calculateInverseGmfAmount;
globalThis.evaluateAccountGmfMaxOutflow = evaluateAccountGmfMaxOutflow;

const hasAnyGmfConfiguredAccount = () => {
    const bankAssets = (financeData.customAccounts || []).filter(
        a => a.category === 'asset' && a.id !== 'Efectivo' && !String(a.id).startsWith('CxC_') && a.accountSubType !== 'cash'
    );
    if (bankAssets.length === 0) return true;
    return bankAssets.some(a => !!a.gmfExempt || !!a.gmfReviewed);
};



    // ============================================================
// FASE 2: AGRUPACIÓN BANCARIA, CUENTAS REMUNERADAS (% E.A.) Y MONOGRAMAS
// ============================================================
const normalizeInstitutionGroup = (raw) => String(raw || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 42);

const _instKey = (raw) => normalizeInstitutionGroup(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const INSTITUTION_BRAND_CATALOG = Object.freeze([
    { key: 'bancolombia', re: /\bbancolombia\b/i, label: 'Bancolombia', initials: 'BC', bg: '#FDDA24', fg: '#111827' },
    { key: 'nequi', re: /\bnequi\b/i, label: 'Nequi', initials: 'NQ', bg: '#200020', fg: '#DA0081' },
    { key: 'nu', re: /\b(?:nu|nubank|cajita\s*nu)\b/i, label: 'Nu', initials: 'Nu', bg: '#820AD1', fg: '#FFFFFF' },
    { key: 'davivienda', re: /\bdavivienda\b/i, label: 'Davivienda', initials: 'DV', bg: '#ED1C24', fg: '#FFFFFF' },
    { key: 'daviplata', re: /\bdaviplata\b/i, label: 'Daviplata', initials: 'DP', bg: '#D91A21', fg: '#FFFFFF' },
    { key: 'lulo', re: /\blulo(?:\s*bank)?\b/i, label: 'Lulo Bank', initials: 'LB', bg: '#111827', fg: '#C6FF00' },
    { key: 'pibank', re: /\bpibank\b/i, label: 'Pibank', initials: 'Pi', bg: '#0F4C81', fg: '#FFFFFF' },
    { key: 'uala', re: /\bual[aá]\b/i, label: 'Ualá', initials: 'UL', bg: '#0055FF', fg: '#FFFFFF' },
    { key: 'rappipay', re: /\brappi(?:pay|cuenta|card)?\b/i, label: 'RappiPay', initials: 'RP', bg: '#FF441F', fg: '#FFFFFF' },
    { key: 'bogota', re: /\bbanco\s+de\s+bogot[aá]\b|\bbogot[aá]\b/i, label: 'Banco de Bogotá', initials: 'BB', bg: '#0033A0', fg: '#FFFFFF' },
    { key: 'bbva', re: /\bbbva\b/i, label: 'BBVA', initials: 'BB', bg: '#004481', fg: '#FFFFFF' },
    { key: 'colpatria', re: /\b(?:scotiabank|colpatria)\b/i, label: 'Scotiabank Colpatria', initials: 'SC', bg: '#EC111A', fg: '#FFFFFF' },
    { key: 'falabella', re: /\bfalabella\b/i, label: 'Banco Falabella', initials: 'BF', bg: '#379E28', fg: '#FFFFFF' },
    { key: 'occidente', re: /\boccidente\b/i, label: 'Banco de Occidente', initials: 'BO', bg: '#005EB8', fg: '#FFFFFF' },
    { key: 'avvillas', re: /\bav\s*villas\b/i, label: 'AV Villas', initials: 'AV', bg: '#E30613', fg: '#FFFFFF' },
    { key: 'popular', re: /\bbanco\s+popular\b/i, label: 'Banco Popular', initials: 'BP', bg: '#007A33', fg: '#FFFFFF' },
    { key: 'cajasocial', re: /\bcaja\s*social\b/i, label: 'Banco Caja Social', initials: 'CS', bg: '#0066B3', fg: '#FFFFFF' },
    { key: 'itau', re: /\bita[uú]\b/i, label: 'Itaú', initials: 'IT', bg: '#EC7000', fg: '#FFFFFF' },
    { key: 'bold', re: /\bbold\b/i, label: 'Bold', initials: 'BD', bg: '#121E6C', fg: '#FF4F64' },
    { key: 'addi', re: /\baddi\b/i, label: 'Addi', initials: 'AD', bg: '#0057FF', fg: '#FFFFFF' },
    { key: 'sistecredito', re: /\bsistecr[eé]dito\b/i, label: 'Sistecrédito', initials: 'ST', bg: '#00A859', fg: '#FFFFFF' },
    { key: 'netflix', re: /\bnetflix\b/i, label: 'Netflix', initials: 'NF', bg: '#141414', fg: '#E50914' },
    { key: 'spotify', re: /\bspotify\b/i, label: 'Spotify', initials: 'SP', bg: '#191414', fg: '#1DB954' },
    { key: 'youtube', re: /\byoutube\b/i, label: 'YouTube', initials: 'YT', bg: '#FF0000', fg: '#FFFFFF' },
    { key: 'icloud', re: /\b(?:icloud|apple)\b/i, label: 'Apple / iCloud', initials: 'AP', bg: '#1D1D1F', fg: '#FFFFFF' },
    { key: 'prime', re: /\b(?:amazon|prime)\b/i, label: 'Prime', initials: 'PR', bg: '#00A8E1', fg: '#FFFFFF' },
    { key: 'disney', re: /\bdisney\b/i, label: 'Disney+', initials: 'D+', bg: '#113CCF', fg: '#FFFFFF' },
    { key: 'claro', re: /\bclaro\b/i, label: 'Claro', initials: 'CL', bg: '#DA291C', fg: '#FFFFFF' },
    { key: 'movistar', re: /\bmovistar\b/i, label: 'Movistar', initials: 'MV', bg: '#019DF4', fg: '#FFFFFF' },
    { key: 'tigo', re: /\btigo\b/i, label: 'Tigo', initials: 'TG', bg: '#00377B', fg: '#FFFFFF' }
]);

const resolveInstitutionBrandMeta = (nameOrGroup = '') => {
    const clean = typeof stripLeadingEmoji === 'function'
        ? stripLeadingEmoji(String(nameOrGroup || '')).trim()
        : String(nameOrGroup || '').trim();
    if (!clean) return null;
    for (let i = 0; i < INSTITUTION_BRAND_CATALOG.length; i++) {
        const item = INSTITUTION_BRAND_CATALOG[i];
        if (item.re.test(clean)) return item;
    }
    return null;
};

const getAccountInstitutionGroup = (acc) => {
    if (!acc || typeof acc !== 'object') return '';
    const explicit = normalizeInstitutionGroup(acc.institutionGroup || '');
    if (explicit) return explicit;
    return '';
};

const areAccountsSameBankGroup = (fromAccId, toAccId) => {
    if (!fromAccId || !toAccId || String(fromAccId) === String(toAccId)) return false;
    const fromAcc = typeof getAccountObj === 'function' ? getAccountObj(fromAccId) : null;
    const toAcc = typeof getAccountObj === 'function' ? getAccountObj(toAccId) : null;
    if (!fromAcc || !toAcc) return false;
    const gFrom = _instKey(getAccountInstitutionGroup(fromAcc));
    if (!gFrom) return false;
    const gTo = _instKey(getAccountInstitutionGroup(toAcc));
    if (gTo && gFrom === gTo) return true;
    // También cubre bolsillos vinculados a la misma entidad bancaria
    if (toAcc.category === 'pocket') {
        const pk = (financeData?.pockets || []).find((p) => String(p.id) === String(toAccId));
        const gPk = _instKey(pk?.entity || '');
        if (gPk) {
            if (gPk === gFrom) return true;
            const bFrom = resolveInstitutionBrandMeta(gFrom);
            const bPk = resolveInstitutionBrandMeta(gPk);
            if (bFrom && bPk && bFrom.key === bPk.key) return true;
        }
    }
    return false;
};

const isAccountRemuneratedEligible = (acc) => {
    if (!acc || acc.category !== 'asset' || acc.id === 'Efectivo' || String(acc.id).startsWith('CxC_')) return false;
    if (acc.isArchived) return false;
    const sub = acc.accountSubType || 'savings';
    return sub === 'savings' || sub === 'wallet' || sub === 'checking';
};

const calculateRemuneratedAccountProjection = (acc, balanceCop = 0, options = {}) => {
    const empty = {
        enabled: false,
        rateEA: 0,
        compounding: 'daily',
        withholdingPct: 7,
        balance: 0,
        dailyGross: 0,
        dailyNet: 0,
        monthlyGross: 0,
        monthlyWithholding: 0,
        monthlyNet: 0,
        annualGross: 0,
        annualNet: 0
    };
    if (!acc || !acc.isRemunerated || !isAccountRemuneratedEligible(acc)) return empty;

    const rateEA = Math.max(0, Math.min(80, Number(acc.remuneratedRateEA) || 0));
    const bal = Math.max(0, round2(balanceCop || 0));
    if (rateEA <= 0) return { ...empty, enabled: true, rateEA: 0, balance: bal };

    const compounding = ['daily', 'monthly', 'annual'].includes(acc.remuneratedCompounding)
        ? acc.remuneratedCompounding
        : 'daily';
    const rawWithholding = acc.remuneratedWithholdingPct;
    const withholdingPct = (rawWithholding !== undefined && rawWithholding !== null && rawWithholding !== '')
        ? Math.max(0, Math.min(35, Number(rawWithholding) || 0))
        : 7;

    const eaDec = rateEA / 100;
    const dailyRate = Math.pow(1 + eaDec, 1 / 365) - 1;
    const monthlyRate = Math.pow(1 + eaDec, 1 / 12) - 1;

    const dailyGross = round2(bal * dailyRate);
    const monthlyGross = compounding === 'daily'
        ? round2(bal * (Math.pow(1 + dailyRate, 30) - 1))
        : (compounding === 'monthly'
            ? round2(bal * monthlyRate)
            : round2((bal * eaDec) / 12));
    const annualGross = round2(bal * eaDec);

    const taxRatio = withholdingPct / 100;
    const dailyNet = round2(dailyGross * (1 - taxRatio));
    const monthlyWithholding = round2(monthlyGross * taxRatio);
    const monthlyNet = Math.max(0, round2(monthlyGross - monthlyWithholding));
    const annualNet = Math.max(0, round2(annualGross * (1 - taxRatio)));

    return {
        enabled: true,
        rateEA,
        compounding,
        withholdingPct,
        balance: bal,
        dailyGross,
        dailyNet,
        monthlyGross,
        monthlyWithholding,
        monthlyNet,
        annualGross,
        annualNet
    };
};

const getRemuneratedPortfolioSummary = (balancesMap = null) => {
    const bals = balancesMap || (typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(getMonthId(currentDate)).bals : {});
    let totalBalance = 0;
    let totalMonthlyGross = 0;
    let totalMonthlyNet = 0;
    let totalAnnualNet = 0;
    let weightedRateSum = 0;
    const items = [];

    (financeData?.customAccounts || []).forEach((acc) => {
        if (!acc || acc.isArchived || !acc.isRemunerated || !isAccountRemuneratedEligible(acc)) return;
        const bal = Math.max(0, round2(bals?.[acc.id] || 0));
        const proj = calculateRemuneratedAccountProjection(acc, bal);
        if (!proj.enabled || proj.rateEA <= 0) return;
        totalBalance = round2(totalBalance + bal);
        totalMonthlyGross = round2(totalMonthlyGross + proj.monthlyGross);
        totalMonthlyNet = round2(totalMonthlyNet + proj.monthlyNet);
        totalAnnualNet = round2(totalAnnualNet + proj.annualNet);
        weightedRateSum += bal * proj.rateEA;
        items.push({ account: acc, ...proj });
    });

    return {
        count: items.length,
        totalBalance,
        avgRateEA: totalBalance > 0 ? round2(weightedRateSum / totalBalance) : 0,
        totalMonthlyGross,
        totalMonthlyNet,
        totalAnnualNet,
        items
    };
};

const api = Object.freeze({
    getGmfAccountInfo,
    getMonthlyGmfUsedOutflows,
    calculateTransactionGmf,
    calculateInverseGmfAmount,
    evaluateAccountGmfMaxOutflow,
    hasAnyGmfConfiguredAccount,
    normalizeInstitutionGroup,
    resolveInstitutionBrandMeta,
    getAccountInstitutionGroup,
    areAccountsSameBankGroup,
    isAccountRemuneratedEligible,
    calculateRemuneratedAccountProjection,
    getRemuneratedPortfolioSummary,
    calculateCDTReturns,
    evaluateCDTStatus,
    getCDTPortfolioInsights,
    isAccountMgmtFeeEligible,
    getAccountMgmtFeeDueDate,
    evaluateAccountMgmtFeeCycle,
    chargeAccountMgmtFee,
    processAutoAccountMgmtFees
});

Object.assign(globalThis, api);
globalThis.LumenBancaCO = api;
})();