// ============================================================
// JS/PUNTAJE-CREDITICIO.JS — MOTOR DE PERFIL CREDITICIO ESTIMADO (150–950)
// Propósito único: estimación matemática local basada exclusivamente en los
// datos ingresados manual y voluntariamente en Lumen, simulador de escenarios
// sin mutar registros reales y plan priorizado de mejora.
// ============================================================
(() => {
    'use strict';
    /* === AUDIT R90: EXCLUDE INFORMAL LOANS === */
    const _withoutInformalDebts = (arr) => Array.isArray(arr)
        ? arr.filter((a) => !(a && (a.isInformalLoan || String(a.id || '').startsWith('InformalDebt_'))))
        : arr;


    const SCORE_MIN = 150;
    const SCORE_MAX = 950;
    const WEIGHTS = Object.freeze({
        paymentHabit: 0.38,
        utilizationAndBurden: 0.32,
        creditAge: 0.15,
        portfolioMix: 0.15
    });

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const r2 = (v) => (typeof round2 === 'function' ? round2(v) : (Math.round(((Number(v) || 0) + Number.EPSILON) * 100) / 100));

    const getCreditScoreCalibration = () => {
        const raw = financeData?.creditScoreCalibration;
        if (!raw || typeof raw !== 'object') {
            return {
                externalPaymentStatus: '',
                oldestProductYear: null,
                recentInquiries90d: null
            };
        }
        const validStatuses = new Set(['on_time', 'late_lt30', 'late_30_60', 'report_90plus']);
        const extStatus = validStatuses.has(raw.externalPaymentStatus) ? raw.externalPaymentStatus : '';
        const yr = parseInt(raw.oldestProductYear, 10);
        const curY = new Date().getFullYear();
        const oldestProductYear = (Number.isFinite(yr) && yr >= 1970 && yr <= curY) ? yr : null;
        const inq = raw.recentInquiries90d === '' || raw.recentInquiries90d === null || raw.recentInquiries90d === undefined
            ? null
            : parseInt(raw.recentInquiries90d, 10);
        const recentInquiries90d = (inq !== null && Number.isFinite(inq) && inq >= 0 && inq <= 30) ? inq : null;

        return {
            externalPaymentStatus: extStatus,
            oldestProductYear,
            recentInquiries90d
        };
    };

    const clearCreditScoreCalibration = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return false;
        if (typeof financeData !== 'undefined' && financeData && Object.prototype.hasOwnProperty.call(financeData, 'creditScoreCalibration')) {
            delete financeData.creditScoreCalibration;
        }
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
        return true;
    };

    const saveCreditScoreCalibration = ({ externalPaymentStatus = '', oldestProductYear = null, recentInquiries90d = null } = {}) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return false;
        const validStatuses = new Set(['on_time', 'late_lt30', 'late_30_60', 'report_90plus']);
        const cleanStatus = validStatuses.has(externalPaymentStatus) ? externalPaymentStatus : '';
        const curY = new Date().getFullYear();
        const yrNum = oldestProductYear !== null && String(oldestProductYear).trim() !== '' ? parseInt(oldestProductYear, 10) : null;
        const cleanYear = (yrNum !== null && Number.isFinite(yrNum) && yrNum >= 1970 && yrNum <= curY) ? yrNum : null;
        const inqNum = recentInquiries90d !== null && String(recentInquiries90d).trim() !== '' ? parseInt(recentInquiries90d, 10) : null;
        const cleanInq = (inqNum !== null && Number.isFinite(inqNum) && inqNum >= 0 && inqNum <= 30) ? inqNum : null;

        if (!cleanStatus && cleanYear === null && cleanInq === null) {
            return clearCreditScoreCalibration();
        }
        if (typeof financeData === 'undefined' || !financeData) return false;
        financeData.creditScoreCalibration = {
            externalPaymentStatus: cleanStatus,
            oldestProductYear: cleanYear,
            recentInquiries90d: cleanInq,
            updatedAt: new Date().toISOString()
        };
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
        return true;
    };

    const resolveScoreBand = (scoreVal) => {
        const s = Math.round(Number(scoreVal) || SCORE_MIN);
        if (s >= 780) return { key: 'excellent', label: 'Sobresaliente', tone: 'good' };
        if (s >= 700) return { key: 'healthy', label: 'Saludable', tone: 'good' };
        if (s >= 620) return { key: 'moderate', label: 'Moderado', tone: 'warn' };
        if (s >= 500) return { key: 'attention', label: 'En atención', tone: 'warn' };
        return { key: 'high_risk', label: 'Riesgo alto', tone: 'danger' };
    };

    const _scoreUtilizationCurve = (utilPct, hasCreditLines, maxSingleUtilPct) => {
        if (!hasCreditLines) return 70;
        let base;
        if (utilPct <= 10) base = 98;
        else if (utilPct <= 30) base = 98 - ((utilPct - 10) / 20) * 6;
        else if (utilPct <= 50) base = 92 - ((utilPct - 30) / 20) * 20;
        else if (utilPct <= 70) base = 72 - ((utilPct - 50) / 20) * 24;
        else if (utilPct <= 85) base = 48 - ((utilPct - 70) / 15) * 22;
        else if (utilPct < 100) base = 26 - ((utilPct - 85) / 15) * 18;
        else base = 6;

        if (maxSingleUtilPct >= 90 && utilPct < 80) base -= 9;
        else if (maxSingleUtilPct >= 75 && utilPct < 60) base -= 5;
        return Math.round(clamp(base, 5, 100));
    };

    const _scoreBurdenCurve = (usedPct, hasIncome) => {
        if (!hasIncome) return 68;
        let s;
        if (usedPct <= 15) s = 98;
        else if (usedPct <= 30) s = 98 - ((usedPct - 15) / 15) * 16;
        else if (usedPct <= 45) s = 82 - ((usedPct - 30) / 15) * 27;
        else if (usedPct <= 60) s = 55 - ((usedPct - 45) / 15) * 27;
        else s = Math.max(8, 28 - ((usedPct - 60) / 30) * 20);
        return Math.round(clamp(s, 8, 100));
    };

    const _scoreAgeCurve = (years) => {
        const y = Math.max(0, Number(years) || 0);
        if (y < 0.5) return 44;
        if (y < 1) return 54;
        if (y < 2) return 66;
        if (y < 4) return 79;
        if (y < 7) return 90;
        return 98;
    };

    const _collectBaselineSnapshot = (refDate = currentDate) => {
        const refDt = (refDate instanceof Date && !Number.isNaN(refDate.getTime())) ? refDate : new Date();
        const monthId = typeof getMonthId === 'function' ? getMonthId(refDt) : `${refDt.getFullYear()}-${String(refDt.getMonth() + 1).padStart(2, '0')}`;
        const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(monthId) : { bals: {} };
        const cap = typeof computeDetailedBorrowingCapacity === 'function'
            ? computeDetailedBorrowingCapacity(monthId)
            : { baseIncome: 0, committedMonthly: 0, usedPct: 0, maxPct: 30, realSafeQuota: 0, freeCashFlow: 0 };

        const allAccounts = Array.isArray(financeData?.customAccounts) ? _withoutInformalDebts(financeData.customAccounts) : [];
        const allTxs = Array.isArray(financeData?.transactions) ? financeData.transactions : [];

        const liabilities = [];
        const revolvingLines = [];
        const missingLimitCards = [];
        const overdueLiabilities = [];
        let fixedLoansCount = 0;
        let revolvingCount = 0;
        let cardsCount = 0;
        let educationCount = 0;
        let totalLiabilityDebt = 0;
        let totalRevolvingDebtWithLimit = 0;
        let totalRevolvingLimit = 0;
        let totalCardDebtAll = 0;
        let totalCardQuotaMonthly = 0;
        let weightedCardRateNum = 0;
        let recentOpeningsInApp = 0;
        let earliestLiabilityMs = Infinity;
        let verifiablePaymentsCount = 0;

        const nowMs = refDt.getTime();
        const ninetyDaysAgoMs = nowMs - (90 * 86400000);
        const liabilityIdSet = new Set();

        allAccounts.forEach(acc => {
            if (!acc || (acc.category !== 'credit_card' && acc.category !== 'debt')) return;
            const bal = Math.max(0, r2(snap.bals?.[acc.id] || 0));
            if (acc.isArchived && bal <= 0.01) return;

            liabilityIdSet.add(String(acc.id));
            totalLiabilityDebt = r2(totalLiabilityDebt + bal);

            const cleanName = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(acc.name) : String(acc.name || '');
            const isCard = acc.category === 'credit_card';
            const isRev = acc.category === 'debt' && acc.debtType === 'revolving';
            const isEdu = acc.category === 'debt' && acc.debtType === 'education';

            if (isCard) cardsCount++;
            else if (isRev) revolvingCount++;
            else if (isEdu) educationCount++;
            else fixedLoansCount++;

            const lim = (isCard || (isRev && acc.hasCreditLimit)) ? Math.max(0, r2(acc.creditLimit || 0)) : 0;
            if (isCard) {
                totalCardDebtAll = r2(totalCardDebtAll + bal);
                const estCard = (bal > 0.01 && typeof calculateCardMinPaymentEstimate === 'function')
                    ? calculateCardMinPaymentEstimate(acc, bal, refDt)
                    : { totalMinPayment: 0 };
                totalCardQuotaMonthly = r2(totalCardQuotaMonthly + r2(estCard.totalMinPayment || 0));
                const rawR = parseFloat(acc.rate) || 0;
                const eaCard = rawR > 0
                    ? (acc.rateType === 'annual' ? rawR : r2((Math.pow(1 + rawR / 100, 12) - 1) * 100))
                    : 0;
                weightedCardRateNum += bal * eaCard;
            }

            if (isCard || (isRev && acc.hasCreditLimit)) {
                if (lim > 0) {
                    totalRevolvingLimit = r2(totalRevolvingLimit + lim);
                    totalRevolvingDebtWithLimit = r2(totalRevolvingDebtWithLimit + bal);
                    revolvingLines.push({
                        id: acc.id,
                        name: cleanName,
                        isCard,
                        debt: bal,
                        limit: lim,
                        utilPct: r2((bal / lim) * 100)
                    });
                } else if (isCard) {
                    missingLimitCards.push({ id: acc.id, name: cleanName, debt: bal });
                }
            }

            if (bal > 0.01 && typeof getNextUnpaidLiabilityCycle === 'function' && !acc.payrollDeduction) {
                const nextDue = getNextUnpaidLiabilityCycle(acc, bal, refDt, 60);
                if (nextDue && nextDue.diffDays < 0 && nextDue.amount > 0) {
                    overdueLiabilities.push({
                        id: acc.id,
                        name: cleanName,
                        overdueDays: Math.abs(nextDue.diffDays),
                        amount: r2(nextDue.amount)
                    });
                }
            }

            const idTsMatch = String(acc.id || '').match(/_(\d{12,14})$/);
            if (idTsMatch && Number(idTsMatch[1]) > 946684800000) {
                const createdMs = Number(idTsMatch[1]);
                if (createdMs < earliestLiabilityMs) earliestLiabilityMs = createdMs;
                if (createdMs >= ninetyDaysAgoMs) recentOpeningsInApp++;
            }
            if (!isCard && acc.debtType !== 'revolving') {
                const paidQ = Math.max(0, parseInt(acc.debtPaidQuotes, 10) || 0);
                if (paidQ > 0) {
                    verifiablePaymentsCount += paidQ;
                    const estStartMs = nowMs - (paidQ * 30.4 * 86400000);
                    if (estStartMs < earliestLiabilityMs) earliestLiabilityMs = estStartMs;
                }
            }

            liabilities.push({
                id: acc.id,
                name: cleanName,
                category: acc.category,
                debtType: acc.debtType || (isCard ? 'credit_card' : 'fixed'),
                balance: bal,
                limit: lim
            });
        });

        allTxs.forEach(t => {
            if (!t || t.isDeleted || !isTxClosed(t)) return;
            const accIn = liabilityIdSet.has(String(t.account));
            const toIn = t.toAccount && liabilityIdSet.has(String(t.toAccount));
            if (!accIn && !toIn) return;
            const txMs = typeof getTxEffectiveDateObj === 'function'
                ? getTxEffectiveDateObj(t, refDt).getTime()
                : Number(t.id || 0);
            if (txMs > 946684800000 && txMs < earliestLiabilityMs) {
                earliestLiabilityMs = txMs;
            }
            if (!t.isAdjustment && t.type === 'transfer' && toIn && r2(t.amount) > 0) {
                verifiablePaymentsCount++;
            }
        });

        const observableYears = Number.isFinite(earliestLiabilityMs) && earliestLiabilityMs < nowMs
            ? Math.max(0.08, r2((nowMs - earliestLiabilityMs) / (365.25 * 86400000)))
            : 0;

        const weightedCardEA = totalCardDebtAll > 0 ? r2(weightedCardRateNum / totalCardDebtAll) : 0;

        return {
            monthId,
            refDt,
            liabilities,
            revolvingLines,
            missingLimitCards,
            overdueLiabilities,
            cardsCount,
            revolvingCount,
            fixedLoansCount,
            educationCount,
            totalLiabilityDebt,
            totalRevolvingDebtWithLimit,
            totalRevolvingLimit,
            totalCardDebtAll,
            totalCardQuotaMonthly,
            weightedCardEA,
            recentOpeningsInApp,
            observableYears,
            verifiablePaymentsCount,
            baseIncome: Math.max(0, r2(cap.baseIncome || 0)),
            committedMonthly: Math.max(0, r2(cap.committedMonthly || 0)),
            usedPct: Math.max(0, r2(cap.usedPct || 0)),
            maxHealthyPct: Math.max(10, Number(cap.maxPct) || 30),
            freeCashFlow: r2(cap.freeCashFlow || 0)
        };
    };

    const _computeScoreFromState = (state, calibration) => {
        const hasAnyLiability = state.liabilities.length > 0;
        if (!hasAnyLiability) {
            return {
                hasData: false,
                centerScore: null,
                minScore: null,
                maxScore: null,
                halfSpread: 0,
                band: { key: 'empty', label: 'Sin productos de crédito', tone: 'neutral' },
                precisionLevel: 'Sin base',
                completenessPct: 0,
                factors: [],
                metrics: state,
                calibration,
                missingHints: ['Registra al menos una tarjeta de crédito, cupo rotativo o préstamo en Lumen para generar tu estimación referencial.']
            };
        }

        const missingHints = [];
        let completenessPts = 35;
        let halfSpread = 10;

        // FACTOR 1: HÁBITO Y PUNTUALIDAD DE PAGO (38%)
        const overdueCount = state.overdueLiabilities.length;
        const maxOverdueDays = overdueCount > 0 ? Math.max(...state.overdueLiabilities.map(o => o.overdueDays)) : 0;
        let payScore = 90;
        if (overdueCount === 1) payScore = maxOverdueDays > 30 ? 46 : 64;
        else if (overdueCount >= 2) payScore = maxOverdueDays > 30 ? 28 : 44;
        else if (state.verifiablePaymentsCount >= 6) payScore = 96;
        else if (state.verifiablePaymentsCount >= 2) payScore = 93;

        let payStatusText = overdueCount > 0
            ? `${overdueCount === 1 ? '1 obligación' : `${overdueCount} obligaciones`} con ciclo vencido en Lumen (máx. ${maxOverdueDays} ${maxOverdueDays === 1 ? 'día' : 'días'}).`
            : (state.verifiablePaymentsCount > 0
                ? `Sin atrasos registrados · ${state.verifiablePaymentsCount === 1 ? '1 pago verificable' : `${state.verifiablePaymentsCount} pagos verificables`}.`
                : 'Sin atrasos registrados en Lumen.');

        if (calibration.externalPaymentStatus === 'on_time') {
            completenessPts += 20;
            if (overdueCount === 0) payScore = Math.max(payScore, 95);
            payStatusText += ' Antecedente externo: al día.';
        } else if (calibration.externalPaymentStatus === 'late_lt30') {
            completenessPts += 20;
            payScore = Math.min(payScore, 62);
            payStatusText = 'Reportaste mora reciente menor a 30 días fuera de Lumen.';
        } else if (calibration.externalPaymentStatus === 'late_30_60') {
            completenessPts += 20;
            payScore = Math.min(payScore, 38);
            payStatusText = 'Reportaste mora entre 30 y 60 días fuera de Lumen.';
        } else if (calibration.externalPaymentStatus === 'report_90plus') {
            completenessPts += 20;
            payScore = Math.min(payScore, 16);
            payStatusText = 'Reportaste mora > 60 días o reporte negativo vigente.';
        } else {
            if (overdueCount === 0) payScore = Math.min(payScore, 85);
            halfSpread += 18;
            missingHints.push('Calibra tu estado de pagos fuera de Lumen para afinar el rango de puntualidad.');
        }

        // FACTOR 2: UTILIZACIÓN DE CUPOS Y ENDEUDAMIENTO (32%)
        const hasCreditLines = state.totalRevolvingLimit > 0;
        const utilPct = hasCreditLines ? r2((state.totalRevolvingDebtWithLimit / state.totalRevolvingLimit) * 100) : 0;
        const maxSingleUtilPct = state.revolvingLines.length > 0
            ? Math.max(...state.revolvingLines.map(l => l.utilPct))
            : 0;
        const highestUtilLine = state.revolvingLines.length > 0
            ? [...state.revolvingLines].sort((a, b) => b.utilPct - a.utilPct)[0]
            : null;

        const hasIncome = state.baseIncome > 0;
        const burdenPct = hasIncome ? r2((state.committedMonthly / state.baseIncome) * 100) : 0;

        const utilSub = _scoreUtilizationCurve(utilPct, hasCreditLines, maxSingleUtilPct);
        const burdenSub = _scoreBurdenCurve(burdenPct, hasIncome);
        const utilFactorScore = hasCreditLines
            ? Math.round(utilSub * 0.65 + burdenSub * 0.35)
            : burdenSub;

        if (state.missingLimitCards.length === 0) {
            completenessPts += 15;
        } else {
            halfSpread += 10;
            missingHints.push(`Falta configurar el cupo total en ${state.missingLimitCards.map(c => c.name).join(', ')}.`);
        }

        if (hasIncome) {
            completenessPts += 10;
        } else {
            halfSpread += 8;
            missingHints.push('Configura tu ingreso mensual o nómina para cruzar tu carga cuota/ingreso.');
        }

        const utilDetailParts = [];
        if (hasCreditLines) utilDetailParts.push(`Uso global de cupos: ${String(utilPct).replace('.', ',')}%`);
        else if (state.cardsCount > 0) utilDetailParts.push('Tarjetas sin cupo configurado');
        if (hasIncome) utilDetailParts.push(`Cuotas/ingreso: ${String(burdenPct).replace('.', ',')}%`);
        else utilDetailParts.push('Ingreso base sin configurar');

        // FACTOR 3: EXPERIENCIA Y ANTIGÜEDAD CREDITICIA (15%)
        const curYear = state.refDt.getFullYear();
        let effYears = state.observableYears;
        let ageDetail = '';
        if (calibration.oldestProductYear !== null) {
            completenessPts += 12;
            const userYears = Math.max(0.25, curYear - calibration.oldestProductYear);
            effYears = Math.max(userYears, state.observableYears);
            ageDetail = `Producto más antiguo desde ${calibration.oldestProductYear} (~${Math.floor(effYears)} año${Math.floor(effYears) === 1 ? '' : 's'}).`;
        } else {
            halfSpread += 10;
            ageDetail = effYears >= 1
                ? `Antigüedad observada en Lumen: ~${r2(effYears)} años (puedes indicar el año real de tu producto más antiguo).`
                : 'Solo se observa historial reciente dentro de Lumen (indica el año de tu producto más antiguo para afinar).';
            missingHints.push('Indica el año de apertura de tu producto financiero más antiguo.');
        }
        const ageFactorScore = _scoreAgeCurve(effYears);

        // FACTOR 4: MEZCLA DE PORTAFOLIO Y APERTURAS RECIENTES (15%)
        const distinctTypes =
            (state.cardsCount > 0 ? 1 : 0) +
            (state.fixedLoansCount > 0 ? 1 : 0) +
            (state.revolvingCount > 0 ? 1 : 0) +
            (state.educationCount > 0 ? 1 : 0);

        let mixSub = 72;
        if (distinctTypes >= 3) mixSub = 94;
        else if (distinctTypes === 2) mixSub = 88;
        else if (state.liabilities.length >= 2) mixSub = 78;

        let inqCount = 0;
        let inqLabel = '';
        let inqSub = 88;
        if (calibration.recentInquiries90d !== null) {
            completenessPts += 8;
            inqCount = Math.max(calibration.recentInquiries90d, 0);
            inqLabel = `${inqCount === 1 ? '1 solicitud' : `${inqCount} solicitudes`} en últimos 90 días.`;
            inqSub = 96;
            if (inqCount === 1) inqSub = 86;
            else if (inqCount === 2) inqSub = 72;
            else if (inqCount === 3) inqSub = 54;
            else if (inqCount >= 4) inqSub = 32;
        } else {
            halfSpread += 6;
            inqLabel = 'Sin dato de solicitudes externas en últimos 90 días.';
        }

        const mixFactorScore = Math.round(mixSub * 0.6 + inqSub * 0.4);
        const mixDetail = `${distinctTypes === 1 ? '1 tipo' : `${distinctTypes} tipos`} de producto (${state.liabilities.length} activo${state.liabilities.length === 1 ? '' : 's'}) · ${inqLabel}`;

        const weighted100 =
            (payScore * WEIGHTS.paymentHabit) +
            (utilFactorScore * WEIGHTS.utilizationAndBurden) +
            (ageFactorScore * WEIGHTS.creditAge) +
            (mixFactorScore * WEIGHTS.portfolioMix);

        const centerScore = Math.round(clamp(SCORE_MIN + (weighted100 / 100) * (SCORE_MAX - SCORE_MIN), SCORE_MIN, SCORE_MAX));
        const finalHalfSpread = Math.round(clamp(halfSpread, 10, 55));
        const minScore = Math.max(SCORE_MIN, centerScore - finalHalfSpread);
        const maxScore = Math.min(SCORE_MAX, centerScore + finalHalfSpread);

        const completenessPct = Math.round(clamp(completenessPts, 20, 100));
        let precisionLevel = 'Referencial';
        let showRangePrimary = true;
        if (completenessPct >= 85) {
            precisionLevel = 'Alta';
            showRangePrimary = false;
        } else if (completenessPct >= 60) {
            precisionLevel = 'Media';
            showRangePrimary = true;
        }

        const band = resolveScoreBand(centerScore);
        const toneFor = (s) => (s >= 78 ? 'good' : (s >= 55 ? 'warn' : 'danger'));

        const factors = [
            {
                key: 'paymentHabit',
                title: 'Hábito y puntualidad',
                weightPct: 38,
                score100: Math.round(payScore),
                tone: toneFor(payScore),
                icon: 'check',
                summary: payStatusText
            },
            {
                key: 'utilizationAndBurden',
                title: 'Cupos y endeudamiento',
                weightPct: 32,
                score100: Math.round(utilFactorScore),
                tone: toneFor(utilFactorScore),
                icon: 'card',
                summary: utilDetailParts.join(' · ')
            },
            {
                key: 'creditAge',
                title: 'Antigüedad crediticia',
                weightPct: 15,
                score100: Math.round(ageFactorScore),
                tone: toneFor(ageFactorScore),
                icon: 'clock',
                summary: ageDetail
            },
            {
                key: 'portfolioMix',
                title: 'Mezcla y solicitudes',
                weightPct: 15,
                score100: Math.round(mixFactorScore),
                tone: toneFor(mixFactorScore),
                icon: 'sliders',
                summary: mixDetail
            }
        ];

        const target30Debt = hasCreditLines ? r2(state.totalRevolvingLimit * 0.30) : 0;
        const amountToReach30Pct = hasCreditLines ? Math.max(0, r2(state.totalRevolvingDebtWithLimit - target30Debt)) : 0;

        return {
            hasData: true,
            centerScore,
            minScore,
            maxScore,
            halfSpread: finalHalfSpread,
            showRangePrimary,
            band,
            precisionLevel,
            completenessPct,
            factors,
            missingHints,
            metrics: {
                ...state,
                utilPct,
                maxSingleUtilPct,
                highestUtilLine,
                burdenPct,
                effYears,
                distinctTypes,
                inqCount,
                amountToReach30Pct
            },
            calibration
        };
    };

    const buildCreditScorePlan = (evalResult) => {
        if (!evalResult || !evalResult.hasData) return [];
        const m = evalResult.metrics;
        const cal = evalResult.calibration;
        const actions = [];

        if (m.overdueLiabilities.length > 0) {
            const top = m.overdueLiabilities[0];
            actions.push({
                id: 'clear_overdue',
                priority: 1,
                impactLabel: 'Impacto muy alto',
                tone: 'danger',
                title: `Poner al día ${top.name}`,
                desc: `Presenta un ciclo vencido en Lumen (${top.overdueDays} día${top.overdueDays === 1 ? '' : 's'} · ${formatMoney(top.amount)}). La puntualidad pesa el 38 % del perfil estimado.`,
                ctaLabel: 'Ver tarjetas y deudas',
                cmd: 'openDebtsOverviewFlow',
                args: []
            });
        }

        if (m.totalRevolvingLimit > 0 && m.utilPct > 30 && m.amountToReach30Pct > 1000) {
            const highCardTxt = m.highestUtilLine
                ? ` (${m.highestUtilLine.name} está al ${String(m.highestUtilLine.utilPct).replace('.', ',')}%)`
                : '';
            actions.push({
                id: 'lower_utilization',
                priority: 2,
                impactLabel: m.utilPct >= 70 ? 'Impacto alto' : 'Impacto medio',
                tone: m.utilPct >= 70 ? 'danger' : 'warn',
                title: m.revolvingLines.some(l => !l.isCard) ? 'Bajar utilización de cupos debajo del 30 %' : 'Bajar utilización de tarjetas debajo del 30 %',
                desc: `Hoy usas el ${String(m.utilPct).replace('.', ',')}% de tus cupos${highCardTxt}. Abonar ${formatMoney(m.amountToReach30Pct)} o trasladar ese saldo a un préstamo fijo reduce la presión rotativa.`,
                ctaLabel: m.utilPct >= 65 ? 'Evaluar Compra de Cartera' : 'Abrir Plan de Deudas',
                cmd: m.utilPct >= 65 ? 'openPortfolioBuyoutFlow' : 'openDebtPlannerFlow',
                args: []
            });
        }

        if (m.baseIncome > 0 && m.burdenPct > m.maxHealthyPct) {
            actions.push({
                id: 'ease_monthly_burden',
                priority: 3,
                impactLabel: 'Impacto alto',
                tone: 'warn',
                title: 'Reducir carga mensual de cuotas',
                desc: `Tus cuotas comprometen el ${String(m.burdenPct).replace('.', ',')}% de tu ingreso base (por encima de tu tope saludable del ${m.maxHealthyPct} %). Evalúa refinanciar plazo o mejorar tasa.`,
                ctaLabel: 'Refinanciar deuda',
                cmd: 'openDebtRefinanceFlow',
                args: []
            });
        }

        if (m.missingLimitCards.length > 0) {
            actions.push({
                id: 'fill_card_limits',
                priority: 4,
                impactLabel: 'Mejora precisión',
                tone: 'neutral',
                title: 'Configurar cupo total en tus tarjetas',
                desc: `Falta registrar el cupo en ${m.missingLimitCards.map(c => c.name).join(', ')}. Sin ese dato Lumen no puede medir tu % real de utilización.`,
                ctaLabel: 'Ver mis tarjetas',
                cmd: 'openCardsOverviewFlow',
                args: []
            });
        }

        if (m.totalRevolvingLimit > 0 && m.utilPct <= 30 && m.overdueLiabilities.length === 0) {
            actions.push({
                id: 'optimize_card_usage',
                priority: 5,
                impactLabel: 'Mantenimiento',
                tone: 'good',
                title: 'Proteger tu perfil en próximas compras',
                desc: `Tu utilización actual (${String(m.utilPct).replace('.', ',')}%) es saludable. Antes de cada compra grande valida qué tarjeta ofrece más días de gracia sin sobrepasar el 30 %.`,
                ctaLabel: '¿Con qué tarjeta pago?',
                cmd: 'openCardAdvisorModal',
                args: []
            });
        }

        if (!cal.externalPaymentStatus || cal.oldestProductYear === null || cal.recentInquiries90d === null) {
            actions.push({
                id: 'calibrate_external',
                priority: 6,
                impactLabel: 'Afina el rango',
                tone: 'neutral',
                title: 'Completar calibración opcional (3 datos)',
                desc: 'Indica tu estado de pagos externo, el año de tu producto más antiguo y solicitudes en 90 días para estrechar el rango estimado.',
                ctaLabel: 'Ir a Mi puntaje',
                cmd: '__INTERNAL_GO_CALIBRATE__',
                args: []
            });
        }

        return actions.sort((a, b) => a.priority - b.priority);
    };

    const evaluateEstimatedCreditScore = (refDate = currentDate) => {
        const state = _collectBaselineSnapshot(refDate);
        const calibration = getCreditScoreCalibration();
        const result = _computeScoreFromState(state, calibration);
        result.plan = buildCreditScorePlan(result);
        return result;
    };

    const simulateCreditScoreScenario = ({
        extraCardPayment = 0,
        consolidateCardsToLoan = false,
        consolidationMonths = 24,
        consolidationRateEA = null,
        monthlyQuotaDelta = 0,
        monthlyIncomeDelta = 0,
        resolveOverdues = false,
        refDate = currentDate,
        baselineOverride = null
    } = {}) => {
        const hasValidOverride = Boolean(baselineOverride && baselineOverride.hasData && baselineOverride.metrics && Array.isArray(baselineOverride.metrics.liabilities));
        const baselineState = hasValidOverride ? baselineOverride.metrics : _collectBaselineSnapshot(refDate);
        const baselineCal = (hasValidOverride && baselineOverride.calibration) ? baselineOverride.calibration : getCreditScoreCalibration();
        const baseline = hasValidOverride ? baselineOverride : _computeScoreFromState(baselineState, baselineCal);

        if (!baseline.hasData) {
            return { valid: false, baseline, simulated: baseline, deltaCenter: 0, changes: [] };
        }

        const simState = {
            ...baselineState,
            revolvingLines: baselineState.revolvingLines.map(l => ({ ...l })),
            overdueLiabilities: baselineState.overdueLiabilities.map(o => ({ ...o }))
        };
        const simCal = { ...baselineCal };

        let remPay = Math.max(0, r2(extraCardPayment || 0));
        let appliedCardPayment = 0;
        let appliedOnlyCards = 0;
        if (remPay > 0 && simState.revolvingLines.length > 0) {
            const orderedLines = [...simState.revolvingLines].sort((a, b) => b.utilPct - a.utilPct || b.debt - a.debt);
            orderedLines.forEach(line => {
                if (remPay <= 0.01 || line.debt <= 0.01) return;
                const cut = Math.min(line.debt, remPay);
                line.debt = Math.max(0, r2(line.debt - cut));
                line.utilPct = line.limit > 0 ? r2((line.debt / line.limit) * 100) : 0;
                remPay = Math.max(0, r2(remPay - cut));
                appliedCardPayment = r2(appliedCardPayment + cut);
                if (line.isCard) appliedOnlyCards = r2(appliedOnlyCards + cut);
            });
            simState.totalRevolvingDebtWithLimit = r2(simState.revolvingLines.reduce((s, l) => s + l.debt, 0));
            simState.totalCardDebtAll = Math.max(0, r2(simState.totalCardDebtAll - appliedOnlyCards));
            simState.totalLiabilityDebt = Math.max(0, r2(simState.totalLiabilityDebt - appliedCardPayment));

            if (baselineState.totalRevolvingDebtWithLimit > 0 && baselineState.totalCardQuotaMonthly > 0) {
                const ratioCut = Math.min(1, appliedCardPayment / baselineState.totalRevolvingDebtWithLimit);
                const freedCardQuota = r2(baselineState.totalCardQuotaMonthly * ratioCut);
                simState.committedMonthly = Math.max(0, r2(simState.committedMonthly - freedCardQuota));
            }
        }

        let consolidatedPrincipal = 0;
        let simulatedLoanQuota = 0;
        if (consolidateCardsToLoan && simState.totalRevolvingDebtWithLimit > 0.01) {
            consolidatedPrincipal = simState.totalRevolvingDebtWithLimit;
            const prevCardShare = baselineState.totalRevolvingDebtWithLimit > 0
                ? (consolidatedPrincipal / baselineState.totalRevolvingDebtWithLimit)
                : 1;
            const replacedCardQuota = r2(baselineState.totalCardQuotaMonthly * Math.min(1, prevCardShare));

            let clearedCardsDebt = 0;
            simState.revolvingLines.forEach(line => {
                if (line.isCard) clearedCardsDebt = r2(clearedCardsDebt + line.debt);
                line.debt = 0;
                line.utilPct = 0;
            });
            simState.totalRevolvingDebtWithLimit = 0;
            simState.totalCardDebtAll = Math.max(0, r2(simState.totalCardDebtAll - clearedCardsDebt));
            simState.fixedLoansCount = baselineState.fixedLoansCount + 1;

            const safeTerm = Math.max(3, Math.min(120, parseInt(consolidationMonths, 10) || 24));
            const effRate = (consolidationRateEA !== null && Number.isFinite(Number(consolidationRateEA)) && Number(consolidationRateEA) >= 0)
                ? Number(consolidationRateEA)
                : (baselineState.weightedCardEA > 0 ? Math.max(12, r2(baselineState.weightedCardEA - 4)) : 18);

            if (typeof calculateAmortization === 'function') {
                simulatedLoanQuota = r2(calculateAmortization(consolidatedPrincipal, safeTerm, effRate, 'annual', 'french').payment);
            } else {
                simulatedLoanQuota = r2(consolidatedPrincipal / safeTerm);
            }
            simState.committedMonthly = Math.max(0, r2(simState.committedMonthly - replacedCardQuota + simulatedLoanQuota));
        }

        const qDelta = r2(monthlyQuotaDelta || 0);
        if (qDelta !== 0) {
            simState.committedMonthly = Math.max(0, r2(simState.committedMonthly + qDelta));
        }
        const incDelta = r2(monthlyIncomeDelta || 0);
        if (incDelta !== 0) {
            simState.baseIncome = Math.max(0, r2(simState.baseIncome + incDelta));
        }
        simState.usedPct = simState.baseIncome > 0 ? r2((simState.committedMonthly / simState.baseIncome) * 100) : 0;

        if (resolveOverdues) {
            simState.overdueLiabilities = [];
            if (simCal.externalPaymentStatus && simCal.externalPaymentStatus !== 'on_time') {
                simCal.externalPaymentStatus = 'on_time';
            }
        }

        const simulated = _computeScoreFromState(simState, simCal);
        const deltaCenter = Math.round((simulated.centerScore || 0) - (baseline.centerScore || 0));

        const changes = [];
        const baseMap = new Map(baseline.factors.map(f => [f.key, f]));
        simulated.factors.forEach(sf => {
            const bf = baseMap.get(sf.key);
            if (!bf) return;
            const diff100 = sf.score100 - bf.score100;
            if (Math.abs(diff100) < 1) return;
            const weight = WEIGHTS[sf.key] || 0;
            const ptsImpact = Math.round((diff100 / 100) * weight * (SCORE_MAX - SCORE_MIN));

            let why = '';
            if (sf.key === 'utilizationAndBurden') {
                const uFrom = String(baseline.metrics.utilPct).replace('.', ',');
                const uTo = String(simulated.metrics.utilPct).replace('.', ',');
                const bFrom = String(baseline.metrics.burdenPct).replace('.', ',');
                const bTo = String(simulated.metrics.burdenPct).replace('.', ',');
                if (consolidateCardsToLoan && consolidatedPrincipal > 0) {
                    why = `Al consolidar ${formatCompact(consolidatedPrincipal)} en préstamo fijo, tu uso de cupos rotativos baja de ${uFrom}% a ${uTo}%${simState.baseIncome > 0 ? ` y tu carga mensual pasa de ${bFrom}% a ${bTo}%` : ''}.`;
                } else {
                    why = `El uso de cupos cambia de ${uFrom}% a ${uTo}%${simState.baseIncome > 0 ? ` y tu relación cuotas/ingreso pasa de ${bFrom}% a ${bTo}%` : ''}.`;
                }
            } else if (sf.key === 'paymentHabit') {
                why = 'Regularizar ciclos vencidos o mantener puntualidad activa es el factor de mayor peso (38%) en el perfil crediticio.';
            } else if (sf.key === 'portfolioMix') {
                why = 'Combinar cupos rotativos liberados con un crédito a cuota fija mejora el equilibrio de tu mezcla crediticia.';
            } else {
                why = 'Ajuste en la antigüedad o estructura de tus productos.';
            }

            changes.push({
                key: sf.key,
                title: sf.title,
                from100: bf.score100,
                to100: sf.score100,
                diff100,
                ptsImpact,
                why
            });
        });

        return {
            valid: true,
            baseline,
            simulated,
            deltaCenter,
            appliedCardPayment,
            consolidatedPrincipal,
            simulatedLoanQuota,
            changes
        };
    };

    const api = Object.freeze({
        SCORE_MIN,
        SCORE_MAX,
        WEIGHTS,
        getCreditScoreCalibration,
        saveCreditScoreCalibration,
        clearCreditScoreCalibration,
        resolveScoreBand,
        evaluateEstimatedCreditScore,
        simulateCreditScoreScenario,
        buildCreditScorePlan
    });

    Object.assign(globalThis, api);
    globalThis.LumenPuntajeCrediticio = api;
})();