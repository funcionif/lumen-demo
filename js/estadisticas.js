// ============================================================
// JS/ESTADISTICAS.JS — MOTOR DE SALUD FINANCIERA, ANALÍTICA Y ESTADÍSTICA ROBUSTA
// Propósito único: varianza, salud financiera, matriz anual, cierre de mes,
// fugas 90d, pulso diario, cuantiles/medianas, tips en vivo, calibrador y NBA.
// ============================================================
(() => {
    'use strict';

// ==========================================
// FASE 2: MOTOR PURO DE PULSO DEL DÍA Y PRIORIZACIÓN CONTEXTUAL (CERO DOM / CERO HTML)
// ==========================================
const evaluateDailyPulse = (options = {}) => {
    const emptyResult = (status, evalDateStr = '', mId = '') => ({
        status,
        evaluatedDate: evalDateStr,
        monthId: mId,
        primarySignal: null,
        signals: [],
        bellSignals: [],
        bellCount: 0,
        secondaryCount: 0,
        secondaryChipLabel: '',
        secondaryPreview: '',
        summaryMetrics: null
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.()) {
        return emptyResult('locked');
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const baseRef = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime()))
        ? opts.refDate
        : currentDate;
    const today = new Date(baseRef.getFullYear(), baseRef.getMonth(), baseRef.getDate(), 0, 0, 0, 0);
    const todayStr = toLocalIsoDateStr(today);
    const currRealMonthId = getMonthId(today);
    const evalMonthId = opts.monthId ? String(opts.monthId) : currRealMonthId;

    if (evalMonthId !== currRealMonthId) {
        return emptyResult('out_of_current_cycle', todayStr, evalMonthId);
    }

    const currSnap = (opts.snap && typeof opts.snap === 'object' && opts.snap.bals)
        ? opts.snap
        : computeBalancesUpTo(currRealMonthId);

    const cdtInsights = getCDTPortfolioInsights(today);
    const payrollStatus = getPayrollMonthStatus(currRealMonthId);

    const activeTxsCount = (financeData.transactions || []).filter(t => !t.isDeleted).length;
    const hasNonDefaultAccounts = (financeData.customAccounts || []).some(a =>
        String(a.id) !== 'Efectivo' || Math.abs(round2(currSnap.bals?.[a.id] || 0)) > 0.01
    );
    const hasAnyActivity =
        activeTxsCount > 0 ||
        hasNonDefaultAccounts ||
        (financeData.pockets || []).length > 0 ||
        (financeData.subscriptions || []).some(s => s.status === 'active') ||
        (financeData.fixedAssets || []).some(fa => fa.status === 'active') ||
        cdtInsights.cantidadActivos > 0 ||
        payrollStatus.hasSalary;

    if (!hasAnyActivity) {
        return emptyResult('empty', todayStr, currRealMonthId);
    }

    const dismissedSet = new Set(Array.isArray(financeData.dismissedAlerts) ? financeData.dismissedAlerts : []);
    const isDismissed = (key) => Boolean(key && dismissedSet.has(key));
    const urgentStripActive = Boolean(opts.urgentStripActive);

    const txt = (v) => ({ t: 'text', v: String(v ?? '') });
    const mon = (v, compact = false) => ({ t: 'money', v: round2(v || 0), compact: Boolean(compact) });
    const partsToPlainText = (parts) => (Array.isArray(parts) ? parts : []).map((p) => {
        if (!p) return '';
        if (p.t === 'money') return p.compact ? formatCompact(p.v) : formatMoney(p.v);
        return String(p.v ?? '');
    }).join('');

    const makeAction = (cmd, args, label, icon, variant = 'secondary') => ({
        cmd: String(cmd),
        args: Array.isArray(args) ? args : [],
        label: String(label || '').trim(),
        icon: ICONS[icon] ? icon : 'layers',
        variant: variant === 'primary' ? 'primary' : 'secondary'
    });

    const buildSignal = ({
        id,
        kind,
        priority,
        tone,
        icon,
        badge,
        titleParts,
        bodyParts,
        dismissKey = '',
        dismissible = false,
        actions = []
    }) => ({
        id: String(id),
        kind: String(kind),
        priority: Number(priority) || 0,
        tone: tone === 'critical' || tone === 'warn' ? tone : 'calm',
        icon: ICONS[icon] ? icon : 'layers',
        badge: String(badge || 'Pulso de hoy'),
        titleParts,
        bodyParts,
        titleText: partsToPlainText(titleParts),
        bodyText: partsToPlainText(bodyParts),
        dismissKey: dismissible && dismissKey ? String(dismissKey) : '',
        dismissible: Boolean(dismissible && dismissKey),
        actions: actions.slice(0, 2)
    });

    const formatRelativeDaysPhrase = (diffDays) => {
        if (diffDays === 0) return 'hoy';
        if (diffDays === 1) return 'mañana';
        if (diffDays > 1) return `en ${diffDays} días`;
        const abs = Math.abs(diffDays);
        return abs === 1 ? 'hace 1 día' : `hace ${abs} días`;
    };

    let liquidNow = 0;
    (financeData.customAccounts || []).forEach(a => {
        if (a.category === 'asset' && !String(a.id || '').startsWith('CxC_') && a.excludeFromLiquidity !== true) {
            liquidNow = round2(liquidNow + round2(currSnap.bals?.[a.id] || 0));
        }
    });

    const upcoming7d = computeUpcoming7DaysCommitments(today);
    const assetObs7d = getAllUpcomingAssetObligations(7, today);
    const proj15 = computeCashProjectionData('15d');
    const recvSummary = getAllActiveReceivablesSummary(currSnap, today);
    const marginInfo = computeDailyMarginUntilNextPayday(currRealMonthId, currSnap, today);
    const healthInfo = calculateFinancialHealth(currRealMonthId, currSnap);

    const actionableSignals = [];

    // 1. P1 — Cobertura líquida inmediata (72h) y proyección de bache en 15 días (Peso 100)
    const urgentCashItems72h = upcoming7d.items.filter(it => {
        if (it.diffDays > 3) return false;
        if (it.affectsLiquidity === false) return false;
        if (it.kind === 'subscription') {
            const subObj = (financeData.subscriptions || []).find(s => String(s.id) === String(it.refId));
            if (subObj && getAccountObj(subObj.accountId)?.category === 'credit_card') return false;
        }
        return true;
    });
    const assetObs72h = assetObs7d.filter(it => (it.metrics?.daysToDue ?? 99) <= 3);
    const urgentCashTotal72h = round2(
        urgentCashItems72h.reduce((s, it) => s + round2(it.amount || 0), 0) +
        assetObs72h.reduce((s, it) => s + round2(it.metrics?.effectiveTargetAmount || 0), 0)
    );
    const totalUrgent72hCount = urgentCashItems72h.length + assetObs72h.length;

    if (liquidNow >= 0 && urgentCashTotal72h > liquidNow + 100) {
        const gap72h = round2(urgentCashTotal72h - liquidNow);
        const countLabel = totalUrgent72hCount === 1
            ? '1 pago inmediato supera tu liquidez disponible'
            : `${totalUrgent72hCount} pagos en las próximas 72 horas superan tu liquidez`;
        actionableSignals.push(buildSignal({
            id: `liq_72h_${todayStr}`,
            kind: 'liquidity_gap',
            priority: 100,
            tone: 'critical',
            icon: 'alert',
            badge: 'Cobertura 72h',
            titleParts: [txt(countLabel)],
            bodyParts: [
                txt('Faltan '),
                mon(gap72h),
                txt(' frente a tu disponible líquido hoy ('),
                mon(liquidNow),
                txt(') para cubrir '),
                mon(urgentCashTotal72h),
                txt(' por vencer.')
            ],
            dismissKey: `pulse_liq72h_${todayStr}_${Math.ceil(gap72h / 50000)}`,
            dismissible: true,
            actions: [
                makeAction('openCashProjectionFlow', ['15d'], 'Ver proyección', 'trending-up', 'primary'),
                makeAction('openLumiPulseTopic', ['liquidity'], 'Analizar con Lumi', 'layers', 'secondary')
            ]
        }));
    } else if (proj15.lowestBalance < -100) {
        const deficitAmt = round2(Math.abs(proj15.lowestBalance));
        const firstDeficitGroup = (proj15.sortedDays || []).find(g => g.endBalance < -100) || null;
        const deficitDateObj = firstDeficitGroup ? firstDeficitGroup.dateObj : today;
        const deficitDateStr = firstDeficitGroup ? firstDeficitGroup.dateStr : todayStr;
        const diffDeficitDays = Math.max(0, Math.round((deficitDateObj.getTime() - today.getTime()) / 86400000));
        const gapDismissKey = `pulse_liqgap_${deficitDateStr}_${Math.ceil(deficitAmt / 50000)}`;

        if (!isDismissed(gapDismissKey)) {
            const whenStr = formatRelativeDaysPhrase(diffDeficitDays);
            const shortDateLbl = `${deficitDateObj.getDate()} ${getShortMonthLabel(deficitDateObj).toLowerCase()}.`;
            actionableSignals.push(buildSignal({
                id: `liq_proj_${deficitDateStr}`,
                kind: 'liquidity_gap',
                priority: 99,
                tone: 'critical',
                icon: 'alert',
                badge: 'Riesgo de caja',
                titleParts: [txt(`Bache de liquidez estimado ${whenStr}`)],
                bodyParts: [
                    txt(`El ${shortDateLbl} tu caja proyectada quedaría en déficit por `),
                    mon(deficitAmt),
                    txt(' según tus compromisos programados.')
                ],
                dismissKey: gapDismissKey,
                dismissible: true,
                actions: [
                    makeAction('openCashProjectionFlow', ['15d'], 'Revisar flujo', 'trending-up', 'primary'),
                    makeAction('openLumiPulseTopic', ['liquidity'], 'Plan con Lumi', 'layers', 'secondary')
                ]
            }));
        }
    }

    // 2. P1 — Crédito puente a nombre del usuario con riesgo en DataCrédito (Peso 96)
    const urgentBridgeItems = (recvSummary.items || []).filter(it => it.bridgeInfo?.isUrgentCreditRisk);
    if (urgentBridgeItems.length > 0) {
        const firstBridge = urgentBridgeItems[0];
        const bridgeTotalSuggested = round2(urgentBridgeItems.reduce((s, it) => {
            const sug = round2(it.bridgeInfo?.suggestedCollectAmount || 0);
            return s + (sug > 0 ? sug : round2(it.balance || 0));
        }, 0));
        const minBridgeDiff = firstBridge.bridgeInfo?.diffDaysToDue ?? firstBridge.dueInfo?.diffDays ?? 0;
        const bridgeDismissKey = `pulse_bridge_${todayStr}_${urgentBridgeItems.length}`;

        if (!isDismissed(bridgeDismissKey)) {
            const titleStr = urgentBridgeItems.length === 1
                ? `Cuota de ${firstBridge.bridgeInfo.primaryLiabilityName} a cargo de ${firstBridge.name}`
                : `${urgentBridgeItems.length} créditos a tu nombre requieren confirmación de pago`;
            const dueHint = formatRelativeDaysPhrase(minBridgeDiff);
            actionableSignals.push(buildSignal({
                id: `bridge_risk_${todayStr}`,
                kind: 'bridge_credit_risk',
                priority: 96,
                tone: 'critical',
                icon: 'shield',
                badge: 'Cuida tu historial',
                titleParts: [txt(titleStr)],
                bodyParts: [
                    txt(`El corte vence ${dueHint} por `),
                    mon(bridgeTotalSuggested),
                    txt('; confirma el pago directo o cúbrelo a tiempo para evitar mora.')
                ],
                dismissKey: bridgeDismissKey,
                dismissible: true,
                actions: [
                    makeAction('openReceivablesModal', [], 'Gestionar cobro', 'users', 'primary'),
                    makeAction('openLumiPulseTopic', ['receivables'], 'Revisar con Lumi', 'layers', 'secondary')
                ]
            }));
        }
    }

    // 3. P1/P2 — Vencimientos próximos sin duplicar la tira urgente de Inicio (Peso 88 / 84)
    const all72hCommitments = upcoming7d.items.filter(it => it.diffDays <= 3);
    const total72hAll = all72hCommitments.length + assetObs72h.length;
    if (!urgentStripActive && total72hAll > 0) {
        const sum72h = round2(
            all72hCommitments.reduce((s, it) => s + round2(it.amount || 0), 0) +
            assetObs72h.reduce((s, it) => s + round2(it.metrics?.effectiveTargetAmount || 0), 0)
        );
        const hasOverdue = all72hCommitments.some(it => it.diffDays < 0) || assetObs72h.some(it => (it.metrics?.daysToDue ?? 0) < 0);
        const firstTitle = all72hCommitments[0]?.title || stripLeadingEmoji(assetObs72h[0]?.obligation?.name || assetObs72h[0]?.assetName || 'Obligación');
        const firstDiff = all72hCommitments[0]?.diffDays ?? assetObs72h[0]?.metrics?.daysToDue ?? 0;
        const titleStr = total72hAll === 1
            ? `${firstTitle} ${firstDiff < 0 ? 'está pendiente de pago' : `vence ${formatRelativeDaysPhrase(firstDiff)}`}`
            : `${total72hAll} obligaciones vencen en los próximos 3 días`;

        const firstUrgent = all72hCommitments[0] || null;
        let urgentPrimaryAction = makeAction('openCashProjectionFlow', ['15d'], 'Ver vencimientos', 'trending-up', 'primary');
        if (firstUrgent) {
            if (firstUrgent.kind === 'subscription') {
                urgentPrimaryAction = makeAction('openSubscriptionsFlow', [], 'Ver recurrentes', 'repeat', 'primary');
            } else if (firstUrgent.kind === 'card') {
                urgentPrimaryAction = makeAction('openCardsOverviewFlow', [], 'Ver tarjetas', 'card', 'primary');
            } else if (firstUrgent.kind === 'debt') {
                urgentPrimaryAction = makeAction('openDebtsOverviewFlow', [], 'Ver deudas', 'scale', 'primary');
            } else if (firstUrgent.kind === 'pending_tx') {
                urgentPrimaryAction = makeAction('openHistoryFilterFlow', ['pending'], 'Ver pendientes', 'clock', 'primary');
            }
        } else if (assetObs72h.length > 0) {
            urgentPrimaryAction = makeAction('openAssetsFlow', [], 'Abrir patrimonio', 'home', 'primary');
        }
        const urgentSecondaryAction = urgentPrimaryAction.cmd === 'openCashProjectionFlow'
            ? makeAction('openLumiPulseTopic', ['briefing'], 'Ver con Lumi', 'layers', 'secondary')
            : makeAction('openCashProjectionFlow', ['15d'], 'Ver caja', 'trending-up', 'secondary');

        actionableSignals.push(buildSignal({
            id: `urgent_72h_${todayStr}`,
            kind: 'urgent_commitments',
            priority: 88,
            tone: hasOverdue ? 'critical' : 'warn',
            icon: 'clock',
            badge: hasOverdue ? 'Pago vencido' : 'Próximas 72h',
            titleParts: [txt(titleStr)],
            bodyParts: [
                txt(total72hAll === 1 ? 'Monto estimado de ' : 'Suman '),
                mon(sum72h),
                txt('; tu liquidez actual alcanza para cubrir este compromiso.')
            ],
            dismissKey: `pulse_urgent_${todayStr}_${total72hAll}`,
            dismissible: true,
            actions: [urgentPrimaryAction, urgentSecondaryAction]
        }));
    } else {
        const upcomingAsset4to7 = assetObs7d.filter(it => {
            const d = it.metrics?.daysToDue;
            return d !== null && d > 3 && d <= 7;
        });
        if (upcomingAsset4to7.length > 0) {
            const firstAssetOb = upcomingAsset4to7[0];
            const assetObKey = `pulse_assetob_${currRealMonthId}_${firstAssetOb.assetId}_${firstAssetOb.obligation?.id || firstAssetOb.obligation?.dueDate || ''}`;
            if (!isDismissed(assetObKey)) {
                const obLabel = stripLeadingEmoji(firstAssetOb.obligation?.name || 'Obligación anual');
                const assetLabel = stripLeadingEmoji(firstAssetOb.assetName || 'Activo');
                const amtAsset = round2(firstAssetOb.metrics?.effectiveTargetAmount || 0);
                const titleStr = upcomingAsset4to7.length === 1
                    ? `${obLabel} (${assetLabel}) vence en ${firstAssetOb.metrics.daysToDue} días`
                    : `${upcomingAsset4to7.length} obligaciones de tus bienes vencen esta semana`;
                actionableSignals.push(buildSignal({
                    id: assetObKey,
                    kind: 'urgent_commitments',
                    priority: 84,
                    tone: 'warn',
                    icon: 'car',
                    badge: 'Agenda patrimonial',
                    titleParts: [txt(titleStr)],
                    bodyParts: [
                        txt('Valor estimado de '),
                        mon(amtAsset),
                        txt(firstAssetOb.metrics?.hasActiveDiscount ? ' aprovechando descuento por pronto pago.' : ' programado en tu agenda anual.')
                    ],
                    dismissKey: assetObKey,
                    dismissible: true,
                    actions: [
                        makeAction('openAssetsFlow', [], 'Abrir patrimonio', 'home', 'primary'),
                        makeAction('openCashProjectionFlow', ['15d'], 'Ver liquidez', 'trending-up', 'secondary')
                    ]
                }));
            }
        }
    }

    // 4. P2 — CDT o CDAT vencido listo para liquidar o renovar (Peso 80)
    const maturedCdts = (cdtInsights.titulos || []).filter(t => t.status?.estaVencido);
    if (maturedCdts.length > 0) {
        const totalMatured = round2(maturedCdts.reduce((s, c) => {
            const tot = round2(c.status?.proyeccionTotal?.totalAcumulado || c.capital || 0);
            return s + tot;
        }, 0));
        const cdtKeyToken = maturedCdts
            .map(c => `${c.id || stripLeadingEmoji(c.entidad || 'cdt')}_${c.status?.fechaVencimiento || ''}`)
            .join('_')
            .slice(0, 72);
        const cdtDismissKey = `pulse_cdt_mat_${cdtKeyToken}`;

        if (!isDismissed(cdtDismissKey)) {
            const firstCdt = maturedCdts[0];
            const firstType = stripLeadingEmoji(firstCdt.tipo || 'CDT');
            const firstEnt = stripLeadingEmoji(firstCdt.entidad || firstCdt.nombre || 'entidad');
            const titleStr = maturedCdts.length === 1
                ? `${firstType} en ${firstEnt} cumplió su plazo`
                : `${maturedCdts.length} inversiones a término cumplieron su plazo`;
            actionableSignals.push(buildSignal({
                id: cdtDismissKey,
                kind: 'cdt_matured',
                priority: 80,
                tone: 'warn',
                icon: 'trending-up',
                badge: 'Inversión vencida',
                titleParts: [txt(titleStr)],
                bodyParts: [
                    txt(maturedCdts.length === 1 ? 'Tienes ' : 'Suman '),
                    mon(totalMatured),
                    txt(' netos listos para trasladar a tu cuenta o renovar.')
                ],
                dismissKey: cdtDismissKey,
                dismissible: true,
                actions: [
                    makeAction('openCdtPortfolioFlow', [], 'Gestionar CDT', 'trending-up', 'primary'),
                    makeAction('openLumiPulseTopic', ['cdt'], 'Evaluar con Lumi', 'layers', 'secondary')
                ]
            }));
        }
    }

    // 5. P2 — Nómina o quincena alcanzada y pendiente de registrar (Peso 75)
    if (payrollStatus.hasSalary) {
        const [ry, rm] = currRealMonthId.split('-').map(Number);
        if (today.getFullYear() === ry && (today.getMonth() + 1) === rm) {
            const dayNum = today.getDate();
            let pendingSlot = null;

            if (payrollStatus.isBiweekly) {
                if (dayNum >= payrollStatus.d2 && !payrollStatus.paid2Q && payrollStatus.remNet2Q > 0) {
                    pendingSlot = { code: '2Q', dueDay: payrollStatus.d2, label: 'segunda quincena', amount: payrollStatus.remNet2Q };
                } else if (dayNum >= payrollStatus.d1 && !payrollStatus.paid1Q && payrollStatus.remNet1Q > 0) {
                    pendingSlot = { code: '1Q', dueDay: payrollStatus.d1, label: 'primera quincena', amount: payrollStatus.remNet1Q };
                }
            } else if (dayNum >= payrollStatus.d1 && !payrollStatus.paidMonthly && payrollStatus.remNetMonthly > 0) {
                pendingSlot = { code: 'M', dueDay: payrollStatus.d1, label: 'nómina del mes', amount: payrollStatus.remNetMonthly };
            }

            if (pendingSlot) {
                const payrollDismissKey = `pulse_payroll_${currRealMonthId}_${pendingSlot.code}`;
                if (!isDismissed(payrollDismissKey)) {
                    const isTodayPay = dayNum === pendingSlot.dueDay;
                    actionableSignals.push(buildSignal({
                        id: payrollDismissKey,
                        kind: 'payroll_due',
                        priority: 75,
                        tone: 'warn',
                        icon: 'briefcase',
                        badge: isTodayPay ? 'Día de pago' : 'Nómina pendiente',
                        titleParts: [txt(isTodayPay ? `Hoy corresponde el pago de tu ${pendingSlot.label}` : `Tu ${pendingSlot.label} aún no figura registrada`)],
                        bodyParts: [
                            txt('Ingreso neto estimado por '),
                            mon(pendingSlot.amount),
                            txt(' pendiente de asentar en tu cuenta.')
                        ],
                        dismissKey: payrollDismissKey,
                        dismissible: true,
                        actions: [
                            makeAction('openQuickTxFlow', ['payroll'], 'Registrar nómina', 'briefcase', 'primary'),
                            makeAction('openNotificationsCenter', [], 'Plan del periodo', 'bell', 'secondary')
                        ]
                    }));
                }
            }
        }
    }

    // 6. P2 — Cobros CxC_ vencidos o que vencen hoy (excluyendo los ya alertados en crédito puente) (Peso 70)
    const dueCxcItems = (recvSummary.items || []).filter(it =>
        !it.bridgeInfo?.isUrgentCreditRisk &&
        (it.dueInfo?.status === 'overdue' || it.dueInfo?.status === 'today')
    );
    if (dueCxcItems.length > 0) {
        const dueCxcTotal = round2(dueCxcItems.reduce((s, it) => s + round2(it.balance || 0), 0));
        const cxcToken = dueCxcItems.map(it => `${it.id}_${it.dueDateStr}`).join('_').slice(0, 70);
        const cxcDismissKey = `pulse_cxc_${cxcToken}`;

        if (!isDismissed(cxcDismissKey)) {
            const firstCxc = dueCxcItems[0];
            const allOverdue = dueCxcItems.every(it => it.dueInfo?.status === 'overdue');
            let titleStr = '';
            if (dueCxcItems.length === 1) {
                titleStr = firstCxc.dueInfo.status === 'overdue'
                    ? `Cobro vencido pendiente de ${firstCxc.name}`
                    : `Hoy vence el cobro pendiente de ${firstCxc.name}`;
            } else {
                titleStr = allOverdue
                    ? `${dueCxcItems.length} cobros a tu favor están vencidos`
                    : `${dueCxcItems.length} cobros a tu favor requieren gestión hoy`;
            }

            actionableSignals.push(buildSignal({
                id: cxcDismissKey,
                kind: 'cxc_overdue',
                priority: 70,
                tone: 'warn',
                icon: 'users',
                badge: 'Por cobrar',
                titleParts: [txt(titleStr)],
                bodyParts: dueCxcItems.length === 1
                    ? [txt('Saldo pendiente por '), mon(firstCxc.balance), txt(` (${firstCxc.dueInfo.label.toLowerCase()}).`)]
                    : [txt('Suman '), mon(dueCxcTotal), txt(' pendientes de ingresar a tu liquidez.')],
                dismissKey: cxcDismissKey,
                dismissible: true,
                actions: [
                    makeAction('openReceivablesModal', [], 'Abrir por cobrar', 'users', 'primary'),
                    makeAction('openLumiPulseTopic', ['receivables'], 'Detalle con Lumi', 'layers', 'secondary')
                ]
            }));
        }
    }

    // 7. P3 — Categorías sobregiradas con opción de rebalanceo (respetando aislamiento en Modo Viaje) (Peso 56)
    const isTripBudgetIsolated = Boolean(financeData.tripMode?.active && financeData.tripMode.isolateBudget !== false);
    if (!isTripBudgetIsolated) {
        const reb = getMonthlyBudgetRebalanceCandidates(currRealMonthId);
        const overCats = reb.overBudgetCats || [];
        const donorCats = reb.donorCats || [];
        const totalOverrun = round2(overCats.reduce((s, c) => s + round2(c.overrun || 0), 0));
        const totalDonorSurplus = round2(donorCats.reduce((s, c) => s + round2(c.surplus || 0), 0));

        if (overCats.length > 0 && totalOverrun >= 5000) {
            const canRebalance = donorCats.length > 0 && totalDonorSurplus >= 5000;
            const rebDismissKey = `pulse_reb_${currRealMonthId}_${overCats.length}_${Math.ceil(totalOverrun / 50000)}`;

            if (!isDismissed(rebDismissKey)) {
                const topOver = overCats[0];
                const titleStr = overCats.length === 1
                    ? `${topOver.label} superó su tope presupuestado`
                    : `${overCats.length} categorías superaron su tope este mes`;
                const bodyParts = overCats.length === 1
                    ? (canRebalance
                        ? [txt('Exceso de '), mon(topOver.overrun), txt(`; tienes holgura en ${donorCats[0].label} para cubrirlo.`)]
                        : [txt('Registra '), mon(topOver.overrun), txt(' por encima del tope asignado al periodo.')])
                    : (canRebalance
                        ? [txt('Sobregiro de '), mon(totalOverrun), txt(' con '), mon(totalDonorSurplus), txt(' disponibles en otras categorías.')]
                        : [txt('Acumulan '), mon(totalOverrun), txt(' por encima de los topes del mes.')]);

                actionableSignals.push(buildSignal({
                    id: rebDismissKey,
                    kind: 'budget_rebalance',
                    priority: 56,
                    tone: 'warn',
                    icon: 'sliders',
                    badge: canRebalance ? 'Rebalanceo sugerido' : 'Tope superado',
                    titleParts: [txt(titleStr)],
                    bodyParts,
                    dismissKey: rebDismissKey,
                    dismissible: true,
                    actions: [
                        makeAction(
                            'openBudgetFlow',
                            [canRebalance ? 'rebalance' : 'overview'],
                            canRebalance ? 'Rebalancear tope' : 'Ver presupuesto',
                            'sliders',
                            'primary'
                        ),
                        makeAction('openLumiPulseTopic', ['budget'], 'Analizar con Lumi', 'layers', 'secondary')
                    ]
                }));
            }
        }
    }

    // 8. P3 — Excedente del mes anterior sin asignar (Peso 45)
    const surplusInfo = computeUnassignedPreviousSurplus(today);
    if (surplusInfo.available && surplusInfo.suggestedAmount >= 5000) {
        const hasExpensiveDebt = Boolean(surplusInfo.topDebt && surplusInfo.topDebt.ea >= 18);
        const bodyParts = hasExpensiveDebt
            ? [
                txt('Tienes '),
                mon(surplusInfo.suggestedAmount),
                txt(` libres sin afectar tu caja; abonar a ${surplusInfo.topDebt.name} reduce intereses futuros.`)
            ]
            : (surplusInfo.targetPocket
                ? [
                    txt('Tienes '),
                    mon(surplusInfo.suggestedAmount),
                    txt(` libres del corte pasado para impulsar ${surplusInfo.targetPocket.name} o abrir un CDT.`)
                ]
                : [
                    txt('Tienes '),
                    mon(surplusInfo.suggestedAmount),
                    txt(' libres del cierre pasado listos para ahorrar o poner a rentar.')
                ]);

        actionableSignals.push(buildSignal({
            id: surplusInfo.alertDismissId,
            kind: 'unassigned_surplus',
            priority: 45,
            tone: 'calm',
            icon: 'piggy',
            badge: 'Capital disponible',
            titleParts: [txt(`Excedente de ${surplusInfo.prevMonthCap.toLowerCase()} sin asignar`)],
            bodyParts,
            dismissKey: surplusInfo.alertDismissId,
            dismissible: true,
            actions: [
                hasExpensiveDebt
                    ? makeAction('openDebtPlannerFlow', [], 'Evaluar abono', 'scale', 'primary')
                    : makeAction('openPocketsFlow', [], 'Llevar a bolsillo', 'piggy', 'primary'),
                makeAction('openCdtPortfolioFlow', [], 'Simular CDT', 'trending-up', 'secondary')
            ]
        }));
    }

    const homeActionableSignals = [];
    const bellSignals = [];
    actionableSignals.forEach(sig => {
        const key = sig?.dismissKey || '';
        if (key && isDismissed(key)) return;
        if (key && dismissedSet.has(`bell:${key}`)) {
            bellSignals.push(sig);
            return;
        }
        homeActionableSignals.push(sig);
    });
    homeActionableSignals.sort((a, b) => b.priority - a.priority);

    const movedPulseToBellKey = `bell:pulse_home_hidden_${todayStr}`;
    const pulseMovedToBell = dismissedSet.has(movedPulseToBellKey);
    if (pulseMovedToBell) {
        homeActionableSignals.forEach(sig => {
            if (!bellSignals.some(b => b.id === sig.id)) {
                bellSignals.push(sig);
            }
        });
        homeActionableSignals.length = 0;
    }

    bellSignals.sort((a, b) => b.priority - a.priority);

    // 9. P4 — Estado base / Margen diario libre seguro (Peso 20)
    let calmSignal = null;
    const calmDismissKey = `pulse_calm_${todayStr}`;
    const calmMovedToBell = dismissedSet.has(`bell:${calmDismissKey}`);
    const calmRead = isDismissed(calmDismissKey);

    if (marginInfo.safeToSpend > 0) {
        const daysLabel = marginInfo.daysUntil === 1 ? '1 día' : `${marginInfo.daysUntil} días`;
        const horizonText = marginInfo.hasSalaryConfig
            ? `hasta ${marginInfo.targetLabel}`
            : `para los ${daysLabel} restantes del ciclo`;
        calmSignal = buildSignal({
            id: `calm_ok_${todayStr}`,
            kind: 'calm_margin',
            priority: 20,
            tone: 'calm',
            icon: 'check',
            badge: 'Todo en orden',
            titleParts: [txt('Margen diario libre de '), mon(marginInfo.dailyAllowance)],
            bodyParts: [
                txt('Cuentas con '),
                mon(marginInfo.safeToSpend),
                txt(` seguros ${horizonText} tras cubrir compromisos del mes.`)
            ],
            dismissKey: calmDismissKey,
            dismissible: true,
            actions: [
                makeAction('openLumiPulseTopic', ['briefing'], 'Pulso en Lumi', 'layers', 'primary'),
                makeAction('openSmartPurchaseModal', [], 'Evaluar compra', 'calculator', 'secondary')
            ]
        });
    } else if (marginInfo.liquidAssets > 0) {
        calmSignal = buildSignal({
            id: `calm_reserved_${todayStr}`,
            kind: 'calm_margin',
            priority: 20,
            tone: 'calm',
            icon: 'shield',
            badge: 'Caja comprometida',
            titleParts: [txt('Tu liquidez cubre justo el plan del mes')],
            bodyParts: [
                txt('Tu disponible de '),
                mon(marginInfo.liquidAssets),
                txt(' está reservado para presupuesto y obligaciones pendientes; evita gastos fuera de plan.')
            ],
            dismissKey: calmDismissKey,
            dismissible: true,
            actions: [
                makeAction('openCashProjectionFlow', ['eom'], 'Ver proyección', 'trending-up', 'primary'),
                makeAction('openLumiPulseTopic', ['briefing'], 'Consultar a Lumi', 'layers', 'secondary')
            ]
        });
    } else if (marginInfo.liquidAssets < 0) {
        calmSignal = buildSignal({
            id: `calm_neg_${todayStr}`,
            kind: 'calm_margin',
            priority: 65,
            tone: 'warn',
            icon: 'alert',
            badge: 'Liquidez en rojo',
            titleParts: [txt('Tus cuentas líquidas registran saldo negativo')],
            bodyParts: [
                txt('El balance líquido actual marca '),
                mon(marginInfo.liquidAssets),
                txt('; revisa saldos o registra ingresos pendientes de asentar.')
            ],
            dismissKey: calmDismissKey,
            dismissible: true,
            actions: [
                makeAction('openQuickTxFlow', ['income'], 'Registrar movimiento', 'plus', 'primary'),
                makeAction('openCashProjectionFlow', ['15d'], 'Revisar caja', 'trending-up', 'secondary')
            ]
        });
    } else {
        calmSignal = buildSignal({
            id: `calm_zero_${todayStr}`,
            kind: 'calm_margin',
            priority: 20,
            tone: 'calm',
            icon: 'wallet',
            badge: 'Liquidez en cero',
            titleParts: [txt('Sin disponible líquido en cuentas operativas')],
            bodyParts: [
                txt('Tus cuentas líquidas están en '),
                mon(0),
                txt(' hoy; registra tu ingreso o saldo actual para calcular tu margen diario.')
            ],
            dismissKey: calmDismissKey,
            dismissible: true,
            actions: [
                makeAction('openQuickTxFlow', ['income'], 'Registrar ingreso', 'plus', 'primary'),
                makeAction('openLumiPulseTopic', ['briefing'], 'Consultar a Lumi', 'layers', 'secondary')
            ]
        });
    }

    if (calmSignal && !calmRead) {
        if (calmMovedToBell || pulseMovedToBell) {
            if (!bellSignals.some(b => b.id === calmSignal.id)) {
                bellSignals.push(calmSignal);
            }
        }
    }

    const effectiveList = (pulseMovedToBell || calmMovedToBell || calmRead)
        ? homeActionableSignals
        : (homeActionableSignals.length > 0 ? homeActionableSignals : (calmSignal ? [calmSignal] : []));
    const primarySignal = effectiveList[0] || null;
    const secondarySignals = homeActionableSignals.length > 1 ? homeActionableSignals.slice(1) : [];
    const secondaryCount = secondarySignals.length;
    const secondaryChipLabel = secondaryCount === 0
        ? ''
        : (secondaryCount === 1 ? '+1 tema hoy' : `+${secondaryCount} temas hoy`);
    const secondaryPreview = secondarySignals.slice(0, 2).map(s => s.badge).join(' • ');

    return {
        status: 'ready',
        evaluatedDate: todayStr,
        monthId: currRealMonthId,
        primarySignal,
        signals: effectiveList,
        bellSignals,
        bellCount: bellSignals.length,
        secondaryCount,
        secondaryChipLabel,
        secondaryPreview,
        summaryMetrics: {
            liquidNow,
            safeToSpend: marginInfo.safeToSpend,
            dailyAllowance: marginInfo.dailyAllowance,
            daysUntilPayday: marginInfo.daysUntil,
            targetLabel: marginInfo.targetLabel,
            upcoming7dCount: upcoming7d.count,
            upcoming7dTotal: upcoming7d.totalAmount,
            lowest15dBalance: proj15.lowestBalance,
            lowest15dDateStr: proj15.lowestDateStr,
            healthScore: healthInfo.isNeutral ? null : healthInfo.scores.global
        }
    };
};

globalThis.evaluateDailyPulse = evaluateDailyPulse;

// ==========================================
// FASE 3: UTILIDADES GRAMATICALES, ESTADÍSTICA ROBUSTA (90D) Y MOTOR PURO DE TIPS EN VIVO
// Arquitectura Estricta: 100% puro, cero DOM, cero HTML, Fail-Closed con bóveda bloqueada.
// ==========================================

const pluralizeEs = (count, singular, plural) => {
    const n = Math.abs(Number(count) || 0);
    return n === 1 ? String(singular) : String(plural);
};

const formatRemainingDaysLabel = (days, periodLabel = 'del mes') => {
    const n = Math.max(0, Math.round(Number(days) || 0));
    const suffix = String(periodLabel || 'del mes').trim();
    if (n === 0) return `Último día ${suffix}`;
    if (n === 1) return `Falta 1 día ${suffix}`;
    return `Faltan ${n} días ${suffix}`;
};

// Utilidades estadísticas puras reutilizables (Fase 3 y Fase 4)
const computeSortedNumeric = (values = []) => {
    if (!Array.isArray(values)) return [];
    return values
        .map(v => Number(v))
        .filter(v => Number.isFinite(v))
        .sort((a, b) => a - b);
};

const computeQuantile = (sortedArr, q) => {
    const clean = computeSortedNumeric(sortedArr);
    if (clean.length === 0) return 0;
    const clampedQ = Math.max(0, Math.min(1, Number(q) || 0));
    if (clean.length === 1) return round2(clean[0]);
    const pos = (clean.length - 1) * clampedQ;
    const base = Math.floor(pos);
    const rest = pos - base;
    const lower = clean[base];
    const upper = clean[Math.min(clean.length - 1, base + 1)];
    return round2(lower + rest * (upper - lower));
};

const computeMedian = (values = []) => {
    const sorted = computeSortedNumeric(values);
    return computeQuantile(sorted, 0.5);
};

const computeRobustStats = (values = []) => {
    const sorted = computeSortedNumeric(values);
    const count = sorted.length;
    if (count === 0) {
        return { count: 0, min: 0, max: 0, q1: 0, median: 0, q3: 0, iqr: 0, upperFence: 0, extremeFence: 0 };
    }
    const q1 = computeQuantile(sorted, 0.25);
    const median = computeQuantile(sorted, 0.5);
    const q3 = computeQuantile(sorted, 0.75);
    const iqr = Math.max(0, round2(q3 - q1));
    return {
        count,
        min: round2(sorted[0]),
        max: round2(sorted[count - 1]),
        q1,
        median,
        q3,
        iqr,
        upperFence: round2(q3 + 1.5 * iqr),
        extremeFence: round2(q3 + 3.0 * iqr)
    };
};

// Helpers internos puros de partes estructuradas (mismo contrato que evaluateDailyPulse)
const _ltTxt = (v) => ({ t: 'text', v: String(v ?? '') });
const _ltStrong = (v) => ({ t: 'strong', v: String(v ?? '') });
const _ltMoney = (v, compact = false) => ({ t: 'money', v: round2(v || 0), compact: Boolean(compact) });

const _ltPartsToPlain = (parts) => (Array.isArray(parts) ? parts : []).map(p => {
    if (!p) return '';
    if (p.t === 'money') return p.compact ? formatCompact(p.v) : formatMoney(p.v);
    return String(p.v ?? '');
}).join('');

const _ltBuildTip = ({
    id,
    axis,
    tone = 'info',
    priority = 50,
    icon = 'info',
    badge = '',
    titleParts = [],
    bodyParts = [],
    pills = [],
    action = null
}) => {
    const safeTone = ['danger', 'warn', 'good', 'info'].includes(tone) ? tone : 'info';
    const safeIcon = ICONS[icon] ? icon : 'info';
    const safePills = Array.isArray(pills)
        ? pills.slice(0, 2).map(p => ({
            label: String(p?.label || '').trim(),
            value: p?.isMoney ? round2(p.value || 0) : String(p?.value ?? ''),
            isMoney: Boolean(p?.isMoney),
            compact: Boolean(p?.compact)
        }))
        : [];
    const safeAction = (action && typeof action === 'object' && action.cmd && action.label)
        ? {
            cmd: String(action.cmd),
            args: Array.isArray(action.args) ? action.args : [],
            label: String(action.label).trim(),
            icon: ICONS[action.icon] ? action.icon : safeIcon,
            variant: action.variant === 'primary' ? 'primary' : 'secondary'
        }
        : null;

    return {
        id: String(id || `${axis}_${priority}`),
        axis: String(axis || 'general'),
        tone: safeTone,
        priority: Number(priority) || 50,
        icon: safeIcon,
        badge: String(badge || '').trim(),
        titleParts,
        bodyParts,
        titleText: _ltPartsToPlain(titleParts),
        bodyText: _ltPartsToPlain(bodyParts),
        pills: safePills,
        action: safeAction
    };
};

// Filtro contable limpio para ventana móvil de 90 días (excluye eliminados, ajustes, viajes aislados, acompañante, GMF, cuota de manejo y CxC)
const _isCleanExpenseSample90d = (t) => {
    if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || t.isCxcWriteOff || t.isGmfTax || t.isAccountMgmtFee) return false;
    if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return false;
    if (t.isSharedTrip && t.paidBy === 'companion') return false;
    if (String(t.account || '').startsWith('CxC_')) return false;
    if (t.type !== 'expense' || !isTxClosed(t)) return false;
    return round2(t.amount || 0) > 0;
};

// EJE 3A: Evaluador robusto de gasto atípico en ventana móvil real de 90 días
const evaluateUnusualExpense90d = ({
    categoryName = '',
    description = '',
    amountCop = 0,
    excludeTxId = null,
    refDate = null,
    isTripIsolated = false
} = {}) => {
    const emptyRes = {
        isUnusual: false,
        severity: 'none',
        avg: 0,
        median: 0,
        q1: 0,
        q3: 0,
        iqr: 0,
        upperFence: 0,
        ratio: 0,
        sampleCount: 0,
        windowDays: 90,
        matchScope: 'none'
    };

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.transactions)) {
        return emptyRes;
    }

    const amt = round2(amountCop || 0);
    if (!categoryName || amt < 30000 || isTripIsolated) {
        return emptyRes;
    }

    const baseDate = (refDate instanceof Date && !Number.isNaN(refDate.getTime())) ? refDate : currentDate;
    const endMs = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), 23, 59, 59, 999).getTime();
    const startMs = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() - 89, 0, 0, 0, 0).getTime();
    const targetCatNorm = normalizeCategoryName(stripLeadingEmoji(categoryName));
    const targetDescNorm = normalizeCategoryName(stripLeadingEmoji(description || ''));

    // Detectar reembolsos en la misma categoría dentro de los 90 días para excluir gastos totalmente devueltos
    const refundBuckets = [];
    financeData.transactions.forEach(t => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || !isTxClosed(t)) return;
        if (!isTxRefundAdjustment(t) || !t.refundCategory) return;
        if (normalizeCategoryName(stripLeadingEmoji(t.refundCategory)) !== targetCatNorm) return;
        const txMs = getTxEffectiveDateObj(t, baseDate).getTime();
        if (txMs < startMs || txMs > endMs) return;
        const rAmt = round2(t.amount || 0);
        if (rAmt > 0) refundBuckets.push({ amt: rAmt, ms: txMs, used: false });
    });

    const categorySamples = [];
    const merchantSamples = [];

    financeData.transactions.forEach(t => {
        if (!_isCleanExpenseSample90d(t)) return;
        if (excludeTxId && String(t.id) === String(excludeTxId)) return;
        if (normalizeCategoryName(stripLeadingEmoji(t.category || '')) !== targetCatNorm) return;

        const txMs = getTxEffectiveDateObj(t, baseDate).getTime();
        if (txMs < startMs || txMs > endMs) return;

        const txAmt = round2(t.amount);
        // Si existe un reembolso exacto en la misma categoría dentro de ±10 días, omitir ese gasto como muestra base
        const matchedRefund = refundBuckets.find(r => !r.used && Math.abs(r.amt - txAmt) <= 1 && Math.abs(r.ms - txMs) <= 10 * 86400000);
        if (matchedRefund) {
            matchedRefund.used = true;
            return;
        }

        categorySamples.push(txAmt);

        if (targetDescNorm.length >= 3) {
            const sampleDesc = normalizeCategoryName(stripLeadingEmoji(t.description || ''));
            if (sampleDesc && (sampleDesc === targetDescNorm || (sampleDesc.length >= 4 && targetDescNorm.includes(sampleDesc)) || (targetDescNorm.length >= 4 && sampleDesc.includes(targetDescNorm)))) {
                merchantSamples.push(txAmt);
            }
        }
    });

    let activeValues = [];
    let matchScope = 'none';
    if (merchantSamples.length >= 3 && targetDescNorm.length >= 3) {
        activeValues = merchantSamples;
        matchScope = 'merchant';
    } else if (categorySamples.length >= 4) {
        activeValues = categorySamples;
        matchScope = 'category';
    } else {
        return { ...emptyRes, sampleCount: categorySamples.length };
    }

    const stats = computeRobustStats(activeValues);
    if (stats.median <= 0) {
        return { ...emptyRes, sampleCount: stats.count };
    }

    const warnThreshold = Math.max(stats.upperFence, round2(stats.median * 2.0));
    const dangerThreshold = Math.max(stats.extremeFence, round2(stats.median * 3.0));
    const diffFromMedian = round2(amt - stats.median);
    const ratio = round2(amt / stats.median);

    const isUnusual = diffFromMedian >= 25000 && amt >= warnThreshold;
    const severity = !isUnusual ? 'none' : (amt >= dangerThreshold ? 'danger' : 'warn');

    return {
        isUnusual,
        severity,
        avg: stats.median,
        median: stats.median,
        q1: stats.q1,
        q3: stats.q3,
        iqr: stats.iqr,
        upperFence: warnThreshold,
        ratio,
        sampleCount: stats.count,
        windowDays: 90,
        matchScope
    };
};

// EJE 3B: Detector puro de anomalías silenciosas de los últimos 90 días (para Lumi y vistas de análisis)
const evaluate90DayFinancialAnomalies = (options = {}) => {
    const emptyOut = (status, evalDateStr = '') => ({
        status,
        windowDays: 90,
        evaluatedDate: evalDateStr,
        hasMatureHistory: false,
        anomalies: [],
        counts: { subHikes: 0, catAccelerations: 0, microSurges: 0 }
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.transactions)) {
        return emptyOut('locked');
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refRaw = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime())) ? opts.refDate : currentDate;
    const todayStart = new Date(refRaw.getFullYear(), refRaw.getMonth(), refRaw.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(refRaw.getFullYear(), refRaw.getMonth(), refRaw.getDate(), 23, 59, 59, 999);
    const evaluatedDate = toLocalIsoDateStr(todayStart);

    const recentStartMs = new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate() - 29, 0, 0, 0, 0).getTime();
    const windowStartMs = new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate() - 89, 0, 0, 0, 0).getTime();
    const endMs = todayEnd.getTime();
    const maxItems = Math.max(1, Math.min(5, parseInt(opts.maxAnomalies, 10) || 3));
    const microThreshold = Math.max(5000, round2(opts.microThreshold || 35000));

    const recentCatRaw = {};
    const baseCatRaw = {};
    const recentCatCount = {};
    const recentNonMonthlySubSpend = {};
    const descClusters = {};

    let recentMicroCount = 0;
    let recentMicroSum = 0;
    let baseMicroCount = 0;
    let baseMicroSum = 0;
    let oldestExpenseMs = Infinity;
    let baseBlockTxCount = 0;

    // Mapa de subcategorías con frecuencia no mensual (anual/semestral/trimestral) para no disparar falsa aceleración
    const nonMonthlySubKeys = new Set();
    (financeData.categories?.expense || []).forEach(c => {
        const cNorm = normalizeCategoryName(stripLeadingEmoji(c.name || ''));
        (c.subcategories || []).forEach(s => {
            if (s && s.frequency && s.frequency !== 'monthly') {
                nonMonthlySubKeys.add(`${cNorm}::${normalizeCategoryName(stripLeadingEmoji(s.name || ''))}`);
            }
        });
    });

    // 1. Recolectar gastos limpios de la ventana móvil de 90 días
    financeData.transactions.forEach(t => {
        if (!_isCleanExpenseSample90d(t)) return;
        const txMs = getTxEffectiveDateObj(t, refRaw).getTime();
        if (txMs < windowStartMs || txMs > endMs) return;

        if (txMs < oldestExpenseMs) oldestExpenseMs = txMs;

        const amt = round2(t.amount);
        const isRecent = txMs >= recentStartMs;
        if (!isRecent) baseBlockTxCount++;

        const catLabel = stripLeadingEmoji(t.category || 'Otros Gastos') || 'Otros Gastos';
        const catNorm = normalizeCategoryName(catLabel);
        const subNorm = normalizeCategoryName(stripLeadingEmoji(t.subcategory || ''));

        if (isRecent) {
            if (!recentCatRaw[catNorm]) recentCatRaw[catNorm] = { label: catLabel, total: 0 };
            recentCatRaw[catNorm].total = round2(recentCatRaw[catNorm].total + amt);
            recentCatCount[catNorm] = (recentCatCount[catNorm] || 0) + 1;
            if (subNorm && nonMonthlySubKeys.has(`${catNorm}::${subNorm}`)) {
                recentNonMonthlySubSpend[catNorm] = round2((recentNonMonthlySubSpend[catNorm] || 0) + amt);
            }
        } else {
            if (!baseCatRaw[catNorm]) baseCatRaw[catNorm] = { label: catLabel, total: 0 };
            baseCatRaw[catNorm].total = round2(baseCatRaw[catNorm].total + amt);
        }

        // Micro-gastos no fijos
        if (!isTxFixedExpense(t) && amt <= microThreshold) {
            if (isRecent) {
                recentMicroCount++;
                recentMicroSum = round2(recentMicroSum + amt);
            } else {
                baseMicroCount++;
                baseMicroSum = round2(baseMicroSum + amt);
            }
        }

        // Agrupar cobros repetitivos por concepto normalizado para detectar alzas silenciosas
        const cleanDesc = stripLeadingEmoji(t.description || '').trim();
        const descKey = normalizeCategoryName(cleanDesc);
        if (descKey.length >= 3) {
            if (!descClusters[descKey]) descClusters[descKey] = { label: cleanDesc, items: [] };
            descClusters[descKey].items.push({ ms: txMs, amount: amt });
        }
    });

    // 2. Descontar reembolsos dentro de la ventana de 90 días (sin distorsionar ritmo real)
    financeData.transactions.forEach(t => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || !isTxClosed(t)) return;
        if (!isTxRefundAdjustment(t) || !t.refundCategory) return;
        const txMs = getTxEffectiveDateObj(t, refRaw).getTime();
        if (txMs < windowStartMs || txMs > endMs) return;

        const rAmt = round2(t.amount || 0);
        if (rAmt <= 0) return;

        const catNorm = normalizeCategoryName(stripLeadingEmoji(t.refundCategory));
        if (txMs >= recentStartMs) {
            if (recentCatRaw[catNorm]) {
                recentCatRaw[catNorm].total = Math.max(0, round2(recentCatRaw[catNorm].total - rAmt));
            }
        } else if (baseCatRaw[catNorm]) {
            baseCatRaw[catNorm].total = Math.max(0, round2(baseCatRaw[catNorm].total - rAmt));
        }
    });

    const historySpanDays = Number.isFinite(oldestExpenseMs)
        ? Math.floor((endMs - oldestExpenseMs) / 86400000)
        : 0;
    const hasMatureHistory = baseBlockTxCount >= 3 && historySpanDays >= 35;

    const anomalies = [];
    const seenSubNames = new Set();

    // SEÑAL 1: Alzas silenciosas en suscripciones activas (reutilizando computeAntExpensesAndSubHikes + 90d)
    const currMonthId = getMonthId(refRaw);
    const antExisting = computeAntExpensesAndSubHikes(currMonthId, microThreshold);
    (antExisting.subHikes || []).forEach(h => {
        if (h.delta < 5000 || h.pctIncrease < 10) return;
        const normName = normalizeCategoryName(h.name);
        if (seenSubNames.has(normName)) return;
        seenSubNames.add(normName);

        anomalies.push({
            id: `anom_sub_${h.id || normName}`,
            kind: 'sub_hike',
            tone: 'warn',
            icon: 'repeat',
            badge: `Alza +${String(Math.round(h.pctIncrease))}%`,
            impactCop: round2(h.delta),
            pctChange: round2(h.pctIncrease),
            name: h.name,
            baselineCop: round2(h.expectedAmt),
            currentCop: round2(h.chargedAmt),
            titleParts: [_ltStrong(h.name), _ltTxt(` subió ${String(h.pctIncrease).replace('.', ',')}%`)],
            bodyParts: [
                _ltTxt('El último cobro fue de '),
                _ltMoney(h.chargedAmt),
                _ltTxt(' frente a '),
                _ltMoney(h.expectedAmt),
                _ltTxt(' habituales (+'),
                _ltMoney(h.delta, true),
                _ltTxt(').')
            ]
        });
    });

    // Complementar con cobros repetitivos (mensuales ~22-38 días) en los últimos 90 días que no estén en suscripciones
    Object.entries(descClusters).forEach(([descKey, cluster]) => {
        if (seenSubNames.has(descKey) || cluster.items.length < 3) return;
        const sortedItems = [...cluster.items].sort((a, b) => a.ms - b.ms);
        const gaps = [];
        for (let i = 1; i < sortedItems.length; i++) {
            gaps.push((sortedItems[i].ms - sortedItems[i - 1].ms) / 86400000);
        }
        const looksPeriodic = gaps.every(g => g >= 20 && g <= 40);
        if (!looksPeriodic) return;

        const latest = sortedItems[sortedItems.length - 1];
        if (latest.ms < recentStartMs) return;

        const prevMedian = computeMedian(sortedItems.slice(0, -1).map(it => it.amount));
        if (prevMedian <= 0 || latest.amount <= prevMedian) return;

        const delta = round2(latest.amount - prevMedian);
        const pct = round2((delta / prevMedian) * 100);
        if (delta < 5000 || pct < 10) return;

        seenSubNames.add(descKey);
        anomalies.push({
            id: `anom_rep_${descKey.slice(0, 24)}`,
            kind: 'sub_hike',
            tone: 'warn',
            icon: 'repeat',
            badge: `Alza +${Math.round(pct)}%`,
            impactCop: delta,
            pctChange: pct,
            name: cluster.label,
            baselineCop: prevMedian,
            currentCop: latest.amount,
            titleParts: [_ltStrong(cluster.label), _ltTxt(` subió ${String(pct).replace('.', ',')}%`)],
            bodyParts: [
                _ltTxt('Cobro repetitivo reciente de '),
                _ltMoney(latest.amount),
                _ltTxt(' frente a una mediana previa de '),
                _ltMoney(prevMedian),
                _ltTxt(' (+'),
                _ltMoney(delta, true),
                _ltTxt(').')
            ]
        });
    });

    // SEÑAL 2: Aceleración anómala de categoría (últimos 30d vs promedio mensual de los 60d previos)
    if (hasMatureHistory) {
        const catAnoms = [];
        Object.entries(recentCatRaw).forEach(([catNorm, rInfo]) => {
            const recentNet = round2(rInfo.total);
            const nonMonthlyPart = round2(recentNonMonthlySubSpend[catNorm] || 0);
            const effectiveRecent = Math.max(0, round2(recentNet - nonMonthlyPart));
            const base60Net = round2(baseCatRaw[catNorm]?.total || 0);
            const baseMonthly = round2(base60Net / 2);

            if ((recentCatCount[catNorm] || 0) < 2 || baseMonthly < 20000 || effectiveRecent <= baseMonthly) return;

            const overrun = round2(effectiveRecent - baseMonthly);
            const pctIncrease = round2((overrun / baseMonthly) * 100);

            if (pctIncrease >= 35 && overrun >= 80000) {
                catAnoms.push({
                    id: `anom_cat_${catNorm.slice(0, 24)}`,
                    kind: 'category_acceleration',
                    tone: pctIncrease >= 75 ? 'danger' : 'warn',
                    icon: 'trending-up',
                    badge: `+${Math.round(pctIncrease)}% ritmo`,
                    impactCop: overrun,
                    pctChange: pctIncrease,
                    name: rInfo.label,
                    baselineCop: baseMonthly,
                    currentCop: effectiveRecent,
                    titleParts: [_ltStrong(rInfo.label), _ltTxt(` aceleró +${Math.round(pctIncrease)}%`)],
                    bodyParts: [
                        _ltTxt('Últimos 30 días: '),
                        _ltMoney(effectiveRecent),
                        _ltTxt(' frente a un ritmo base de '),
                        _ltMoney(baseMonthly),
                        _ltTxt('/mes (+'),
                        _ltMoney(overrun, true),
                        _ltTxt(').')
                    ]
                });
            }
        });

        catAnoms.sort((a, b) => b.impactCop - a.impactCop);
        if (catAnoms.length > 0) anomalies.push(catAnoms[0]);
        if (catAnoms.length > 1) anomalies.push(catAnoms[1]);

        // SEÑAL 3: Frecuencia inusual de micro-gastos (últimos 30d vs 60d previos)
        const baseMonthlyMicroCount = baseMicroCount / 2;
        const baseMonthlyMicroSum = round2(baseMicroSum / 2);
        if (recentMicroCount >= 6 && baseMonthlyMicroCount > 0) {
            const freqPct = round2(((recentMicroCount - baseMonthlyMicroCount) / baseMonthlyMicroCount) * 100);
            const extraSpend = round2(recentMicroSum - baseMonthlyMicroSum);
            if (freqPct >= 40 && extraSpend >= 30000) {
                anomalies.push({
                    id: `anom_micro_${evaluatedDate}`,
                    kind: 'micro_spend_surge',
                    tone: 'warn',
                    icon: 'coins',
                    badge: `+${Math.round(freqPct)}% frec.`,
                    impactCop: extraSpend,
                    pctChange: freqPct,
                    name: 'Micro-gastos',
                    baselineCop: baseMonthlyMicroSum,
                    currentCop: recentMicroSum,
                    titleParts: [_ltTxt(`Subieron tus compras pequeñas (${recentMicroCount} en 30 días)`)],
                    bodyParts: [
                        _ltTxt('Suman '),
                        _ltMoney(recentMicroSum),
                        _ltTxt(' frente a '),
                        _ltMoney(baseMonthlyMicroSum),
                        _ltTxt('/mes en los 2 meses previos (+'),
                        _ltMoney(extraSpend, true),
                        _ltTxt(').')
                    ]
                });
            }
        }
    }

    const enriched = anomalies
        .sort((a, b) => b.impactCop - a.impactCop)
        .slice(0, maxItems)
        .map(item => ({
            ...item,
            titleText: _ltPartsToPlain(item.titleParts),
            bodyText: _ltPartsToPlain(item.bodyParts)
        }));

    const counts = {
        subHikes: enriched.filter(a => a.kind === 'sub_hike').length,
        catAccelerations: enriched.filter(a => a.kind === 'category_acceleration').length,
        microSurges: enriched.filter(a => a.kind === 'micro_spend_surge').length
    };

    const status = enriched.length > 0
        ? 'ok'
        : (!hasMatureHistory ? 'insufficient_history' : 'empty');

    return {
        status,
        windowDays: 90,
        evaluatedDate,
        hasMatureHistory,
        anomalies: enriched,
        counts
    };
};

// EJE 1: Evaluador puro de corte y ventana óptima de Tarjetas de Crédito
const evaluateCreditCardCutoffTip = ({
    scope = 'tx_modal',
    txType = 'expense',
    accountId = '',
    amountCop = 0,
    installments = 1,
    zeroInterest = false,
    dateObj = null
} = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !accountId) return null;
    if (scope === 'tx_modal' && txType !== 'expense') return null;

    const card = getAccountObj(accountId);
    if (!card || card.category !== 'credit_card') return null;

    const refDate = (dateObj instanceof Date && !Number.isNaN(dateObj.getTime())) ? dateObj : currentDate;
    const cleanRef = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
    const activeWin = getCardActivePayCycle(card, refDate);
    if (!activeWin) return null;

    const cDay = activeWin.cDay;
    const pDay = activeWin.pDay;
    const payMonthOffset = activeWin.payMonthOffset;
    const y = cleanRef.getFullYear();
    const m = cleanRef.getMonth();
    const daysInCurr = new Date(y, m + 1, 0).getDate();

    let nextCutDate;
    let prevCutDate;
    if (cleanRef.getDate() <= Math.min(cDay, daysInCurr)) {
        nextCutDate = new Date(y, m, Math.min(cDay, daysInCurr), 0, 0, 0, 0);
        const daysInPrev = new Date(y, m, 0).getDate();
        prevCutDate = new Date(y, m - 1, Math.min(cDay, daysInPrev), 0, 0, 0, 0);
    } else {
        const daysInNext = new Date(y, m + 2, 0).getDate();
        nextCutDate = new Date(y, m + 1, Math.min(cDay, daysInNext), 0, 0, 0, 0);
        prevCutDate = new Date(y, m, Math.min(cDay, daysInCurr), 0, 0, 0, 0);
    }

    const daysToCutoff = Math.max(0, Math.round((nextCutDate.getTime() - cleanRef.getTime()) / 86400000));
    const daysSinceCut = Math.max(0, Math.round((cleanRef.getTime() - prevCutDate.getTime()) / 86400000));

    const payProbeNow = new Date(nextCutDate.getFullYear(), nextCutDate.getMonth() + payMonthOffset, 1);
    const payDaysNowM = new Date(payProbeNow.getFullYear(), payProbeNow.getMonth() + 1, 0).getDate();
    const payDateNow = new Date(payProbeNow.getFullYear(), payProbeNow.getMonth(), Math.min(pDay, payDaysNowM), 0, 0, 0, 0);
    const daysToPayNow = Math.max(1, Math.round((payDateNow.getTime() - cleanRef.getTime()) / 86400000));

    const payProbeNext = new Date(nextCutDate.getFullYear(), nextCutDate.getMonth() + 1 + payMonthOffset, 1);
    const payDaysNextM = new Date(payProbeNext.getFullYear(), payProbeNext.getMonth() + 1, 0).getDate();
    const payDateAfterCutoff = new Date(payProbeNext.getFullYear(), payProbeNext.getMonth(), Math.min(pDay, payDaysNextM), 0, 0, 0, 0);
    const daysToPayIfWait = Math.max(daysToPayNow, Math.round((payDateAfterCutoff.getTime() - cleanRef.getTime()) / 86400000));
    const extraDaysGain = Math.max(0, daysToPayIfWait - daysToPayNow);

    const amt = Math.max(0, round2(amountCop || 0));
    const inst = Math.max(1, parseInt(installments, 10) || 1);
    const cleanCardName = stripLeadingEmoji(card.name || 'Tarjeta');
    const payNowShort = `${payDateNow.getDate()} ${getShortMonthLabel(payDateNow).toLowerCase()}.`;

    // 1. Zona crítica pre-corte (0 a 3 días antes del corte)
    if (daysToCutoff <= 3) {
        if (scope === 'tx_modal' && amt < 50000) return null;

        const evalAll = evaluateBestCreditCardForPurchase(amt, inst, refDate);
        const betterAlt = (evalAll.cards || []).find(c =>
            String(c.id) !== String(card.id) &&
            c.hasEnoughCredit &&
            c.daysToPayment >= daysToPayNow + 10
        ) || null;

        const cutBadge = daysToCutoff === 0
            ? 'Corta hoy'
            : (daysToCutoff === 1 ? 'Corta mañana' : `Corta en ${daysToCutoff} días`);

        const waitDays = daysToCutoff + 1;
        const cutLeadText = daysToCutoff === 0
            ? 'corta hoy'
            : (daysToCutoff === 1 ? 'corta mañana (falta 1 día)' : `corta en ${daysToCutoff} días`);

        if (betterAlt) {
            const extraAltDays = Math.max(1, betterAlt.daysToPayment - daysToPayNow);
            const actionObj = scope === 'tx_modal'
                ? {
                    cmd: 'selectTxAccountFromTip',
                    args: [String(betterAlt.id)],
                    label: `Usar ${betterAlt.name}`,
                    icon: 'card',
                    variant: 'primary'
                }
                : null;

            return _ltBuildTip({
                id: `cc_precut_alt_${card.id}_${betterAlt.id}`,
                axis: 'cc_cutoff',
                tone: 'warn',
                priority: 18,
                icon: 'card',
                badge: cutBadge,
                titleParts: [_ltStrong(cleanCardName), _ltTxt(` ${cutLeadText}`)],
                bodyParts: [
                    _ltTxt(`Si compras hoy pagarías el ${payNowShort} (en ${daysToPayNow} ${pluralizeEs(daysToPayNow, 'día', 'días')}). Con `),
                    _ltStrong(betterAlt.name),
                    _ltTxt(` ganas ${extraAltDays} ${pluralizeEs(extraAltDays, 'día', 'días')} extra (pago el ${betterAlt.payDateStr}) a 1 cuota sin interés.`)
                ],
                pills: [
                    { label: 'Plazo hoy', value: `${daysToPayNow} ${pluralizeEs(daysToPayNow, 'día', 'días')}`, isMoney: false },
                    { label: betterAlt.name, value: `${betterAlt.daysToPayment} ${pluralizeEs(betterAlt.daysToPayment, 'día', 'días')}`, isMoney: false }
                ],
                action: actionObj
            });
        }

        const nextPayShort = `${payDateAfterCutoff.getDate()} ${getShortMonthLabel(payDateAfterCutoff).toLowerCase()}.`;
        return _ltBuildTip({
            id: `cc_precut_wait_${card.id}_${daysToCutoff}`,
            axis: 'cc_cutoff',
            tone: 'warn',
            priority: 20,
            icon: 'card',
            badge: cutBadge,
            titleParts: [_ltStrong(cleanCardName), _ltTxt(` ${cutLeadText}`)],
            bodyParts: [
                _ltTxt(`Si registras esta compra hoy pagarías el ${payNowShort}. Si esperas ${waitDays} ${pluralizeEs(waitDays, 'día', 'días')} (después del corte), trasladas el pago al ${nextPayShort} (+${extraDaysGain} ${pluralizeEs(extraDaysGain, 'día', 'días')} de plazo).`)
            ],
            pills: [
                { label: 'Pago si compras hoy', value: payNowShort, isMoney: false },
                { label: 'Tras el corte', value: nextPayShort, isMoney: false }
            ]
        });
    }

    // 2. Ventana óptima post-corte (1 a 5 días después del corte, a 1 cuota o 0% interés)
    if (daysSinceCut >= 1 && daysSinceCut <= 5 && (inst <= 1 || zeroInterest)) {
        if (scope === 'tx_modal' && amt < 20000) return null;
        return _ltBuildTip({
            id: `cc_postcut_opt_${card.id}_${daysSinceCut}`,
            axis: 'cc_cutoff',
            tone: 'good',
            priority: 72,
            icon: 'card',
            badge: `${daysToPayNow} ${pluralizeEs(daysToPayNow, 'día', 'días')} a 0%`,
            titleParts: [_ltTxt('Ventana óptima en '), _ltStrong(cleanCardName)],
            bodyParts: [
                _ltTxt(`Recién cortó hace ${daysSinceCut} ${pluralizeEs(daysSinceCut, 'día', 'días')}. A 1 cuota sin interés pagas el ${payNowShort} (${daysToPayNow} ${pluralizeEs(daysToPayNow, 'día', 'días')} de plazo).`)
            ]
        });
    }

    return null;
};

// EJE 2: Evaluador puro de exoneración de cuota de manejo (Tarjetas de Crédito y Cuentas Bancarias)
const evaluateMgmtFeeWaiverTip = ({
    scope = 'tx_modal',
    txType = 'expense',
    accountId = '',
    toAccountId = '',
    amountCop = 0,
    dateObj = null,
    excludeTxId = null
} = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) return null;

    const refDate = (dateObj instanceof Date && !Number.isNaN(dateObj.getTime())) ? dateObj : currentDate;
    const monthId = getMonthId(refDate);
    const snap = computeBalancesUpTo(monthId);
    const amt = Math.max(0, round2(amountCop || 0));
    const editingTx = excludeTxId
        ? (financeData.transactions || []).find(t => String(t.id) === String(excludeTxId) && !t.isDeleted && isTxClosed(t))
        : null;

    const candidates = [];

    // A. Evaluar Tarjeta de Crédito como cuenta principal (gasto en formulario o detalle de tarjeta)
    const primaryAcc = accountId ? getAccountObj(accountId) : null;
    if (primaryAcc && primaryAcc.category === 'credit_card' && primaryAcc.hasMgmtFee && round2(primaryAcc.mgmtFee || 0) > 0) {
        const feeAmt = round2(primaryAcc.mgmtFee);
        const debt = Math.max(0, round2(snap.bals?.[primaryAcc.id] || 0));
        const est = calculateCardMinPaymentEstimate(primaryAcc, debt, refDate);
        const liveCycle = getCardCycleActivity(primaryAcc, refDate);
        const waiverType = primaryAcc.mgmtFeeWaiverType || 'spend';
        const waiverSpend = round2(primaryAcc.mgmtFeeWaiverSpend || 0);
        const cleanCard = stripLeadingEmoji(primaryAcc.name || 'Tarjeta');

        if (!liveCycle.hasChargedMgmtFee && (waiverType === 'spend' || waiverType === 'either') && waiverSpend > 0) {
            let baseCycleSpend = round2(liveCycle.cycleSpend || 0);
            if (editingTx && String(editingTx.account) === String(primaryAcc.id) && editingTx.type === 'expense') {
                const eMs = getTxEffectiveDateObj(editingTx, refDate).getTime();
                if (eMs >= liveCycle.cycleStart.getTime() && eMs <= liveCycle.cycleEnd.getTime()) {
                    baseCycleSpend = Math.max(0, round2(baseCycleSpend - round2(editingTx.amount || 0)));
                }
            }

            const alreadyMet = baseCycleSpend >= waiverSpend || est.mgmtFeeStatus === 'waived';
            const cleanRef = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
            const daysLeftCut = Math.max(0, Math.round((new Date(liveCycle.cycleEnd.getFullYear(), liveCycle.cycleEnd.getMonth(), liveCycle.cycleEnd.getDate()).getTime() - cleanRef.getTime()) / 86400000));

            if (scope === 'tx_modal' && txType === 'expense' && amt > 0) {
                const projectedSpend = round2(baseCycleSpend + amt);
                if (!alreadyMet && projectedSpend >= waiverSpend) {
                    candidates.push(_ltBuildTip({
                        id: `waiver_tc_unlock_${primaryAcc.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'good',
                        priority: 30,
                        icon: 'award',
                        badge: 'Exonera manejo',
                        titleParts: [_ltTxt('Esta compra exonera la cuota de manejo')],
                        bodyParts: [
                            _ltTxt('Alcanzas la meta de '),
                            _ltMoney(waiverSpend),
                            _ltTxt(' en '),
                            _ltStrong(cleanCard),
                            _ltTxt(' y ahorras '),
                            _ltMoney(feeAmt),
                            _ltTxt(' este ciclo.')
                        ],
                        pills: [
                            { label: 'Ahorro ciclo', value: feeAmt, isMoney: true, compact: false }
                        ]
                    }));
                } else if (!alreadyMet) {
                    const remAfter = Math.max(0, round2(waiverSpend - projectedSpend));
                    if (remAfter > 0 && remAfter <= round2(waiverSpend * 0.35)) {
                        const cutHint = daysLeftCut === 0
                            ? 'hoy antes del corte'
                            : `en ${daysLeftCut} ${pluralizeEs(daysLeftCut, 'día', 'días')} antes del corte`;
                        candidates.push(_ltBuildTip({
                            id: `waiver_tc_near_${primaryAcc.id}`,
                            axis: 'mgmt_fee_waiver',
                            tone: 'info',
                            priority: 64,
                            icon: 'card',
                            badge: 'Cerca de exonerar',
                            titleParts: [_ltTxt('Quedas cerca de exonerar '), _ltStrong(cleanCard)],
                            bodyParts: [
                                _ltTxt('Tras esta compra te faltarían '),
                                _ltMoney(remAfter),
                                _ltTxt(` ${cutHint} para ahorrar `),
                                _ltMoney(feeAmt),
                                _ltTxt(' de manejo.')
                            ]
                        }));
                    }
                } else if (alreadyMet) {
                    candidates.push(_ltBuildTip({
                        id: `waiver_tc_done_${primaryAcc.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'good',
                        priority: 82,
                        icon: 'check',
                        badge: 'Manejo exonerado',
                        titleParts: [_ltStrong(cleanCard), _ltTxt(' ya exoneró cuota de manejo')],
                        bodyParts: [
                            _ltTxt('Superaste la meta de '),
                            _ltMoney(waiverSpend),
                            _ltTxt(' del ciclo y ahorras '),
                            _ltMoney(feeAmt),
                            _ltTxt('.')
                        ]
                    }));
                }
            } else if (scope === 'card_detail') {
                if (alreadyMet) {
                    candidates.push(_ltBuildTip({
                        id: `waiver_tc_det_done_${primaryAcc.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'good',
                        priority: 60,
                        icon: 'check',
                        badge: 'Exonerada',
                        titleParts: [_ltTxt('Cuota de manejo exonerada este ciclo')],
                        bodyParts: [
                            _ltTxt('Cumpliste el requisito en '),
                            _ltStrong(cleanCard),
                            _ltTxt(' y ahorras '),
                            _ltMoney(feeAmt),
                            _ltTxt('.')
                        ]
                    }));
                } else {
                    const missing = Math.max(0, round2(waiverSpend - baseCycleSpend));
                    if (missing > 0) {
                        candidates.push(_ltBuildTip({
                            id: `waiver_tc_det_miss_${primaryAcc.id}`,
                            axis: 'mgmt_fee_waiver',
                            tone: 'info',
                            priority: 52,
                            icon: 'card',
                            badge: 'Meta de exoneración',
                            titleParts: [_ltTxt('Faltan '), _ltMoney(missing), _ltTxt(' para exonerar manejo')],
                            bodyParts: [
                                _ltTxt('Acumulas '),
                                _ltMoney(baseCycleSpend),
                                _ltTxt(' de '),
                                _ltMoney(waiverSpend),
                                _ltTxt(`; al lograrlo ahorras `),
                                _ltMoney(feeAmt),
                                _ltTxt('.')
                            ]
                        }));
                    }
                }
            }
        }
    }

    if (scope === 'card_detail' && primaryAcc && primaryAcc.category === 'credit_card' && primaryAcc.hasMgmtFee && round2(primaryAcc.mgmtFee || 0) > 0) {
        const wTypeDet = primaryAcc.mgmtFeeWaiverType || 'spend';
        const feeAmtDet = round2(primaryAcc.mgmtFee);
        const liveCycleDet = getCardCycleActivity(primaryAcc, refDate);
        const cleanCardDet = stripLeadingEmoji(primaryAcc.name || 'Tarjeta');

        if (!liveCycleDet.hasChargedMgmtFee && wTypeDet === 'agreement') {
            candidates.push(_ltBuildTip({
                id: `waiver_tc_agree_${primaryAcc.id}`,
                axis: 'mgmt_fee_waiver',
                tone: 'good',
                priority: 58,
                icon: 'check',
                badge: 'Convenio activo',
                titleParts: [_ltTxt('Cuota de manejo exonerada por convenio')],
                bodyParts: [_ltTxt('Tu convenio activo en '), _ltStrong(cleanCardDet), _ltTxt(' te ahorra '), _ltMoney(feeAmtDet), _ltTxt(' este ciclo.')]
            }));
        } else if (!liveCycleDet.hasChargedMgmtFee && (wTypeDet === 'account_income' || wTypeDet === 'either') && primaryAcc.mgmtFeeWaiverAccountId && round2(primaryAcc.mgmtFeeWaiverIncome || 0) > 0) {
            const wIncDet = round2(primaryAcc.mgmtFeeWaiverIncome);
            const linkedAccName = stripLeadingEmoji(getAccountObj(primaryAcc.mgmtFeeWaiverAccountId)?.name || 'Cuenta vinculada');
            const curCycleIn = typeof getCardLinkedAccountCycleInflows === 'function'
                ? getCardLinkedAccountCycleInflows(primaryAcc.mgmtFeeWaiverAccountId, liveCycleDet, false)
                : getAccountMonthlyInflows(primaryAcc.mgmtFeeWaiverAccountId, monthId, false);

            if (curCycleIn >= wIncDet) {
                candidates.push(_ltBuildTip({
                    id: `waiver_tc_conv_ok_${primaryAcc.id}`,
                    axis: 'mgmt_fee_waiver',
                    tone: 'good',
                    priority: 58,
                    icon: 'check',
                    badge: 'Exonerada por convenio',
                    titleParts: [_ltTxt('Convenio cumplido en '), _ltStrong(linkedAccName)],
                    bodyParts: [_ltTxt('Ingresaron '), _ltMoney(curCycleIn), _ltTxt(' en el corte y ahorras '), _ltMoney(feeAmtDet), _ltTxt(' de manejo.')]
                }));
            } else {
                const missConv = Math.max(0, round2(wIncDet - curCycleIn));
                candidates.push(_ltBuildTip({
                    id: `waiver_tc_conv_miss_${primaryAcc.id}`,
                    axis: 'mgmt_fee_waiver',
                    tone: 'info',
                    priority: 51,
                    icon: 'bank',
                    badge: 'Meta de convenio',
                    titleParts: [_ltTxt('Faltan '), _ltMoney(missConv), _ltTxt(' en '), _ltStrong(linkedAccName)],
                    bodyParts: [_ltTxt('Llevas '), _ltMoney(curCycleIn), _ltTxt(' de '), _ltMoney(wIncDet), _ltTxt(' en el corte para exonerar '), _ltMoney(feeAmtDet), _ltTxt(' de manejo.')]
                }));
            }
        }
    }

    // B. Evaluar Tarjetas cuya exoneración depende de ingresos en una cuenta bancaria destino
    const inflowTargetId = (scope === 'tx_modal' && amt > 0)
        ? (txType === 'income' ? accountId : (txType === 'transfer' ? toAccountId : ''))
        : '';

    if (inflowTargetId) {
        (financeData.customAccounts || []).forEach(card => {
            if (card.category !== 'credit_card' || !card.hasMgmtFee || round2(card.mgmtFee || 0) <= 0) return;
            const wType = card.mgmtFeeWaiverType || 'spend';
            const wInc = round2(card.mgmtFeeWaiverIncome || 0);
            if ((wType !== 'account_income' && wType !== 'either') || wInc <= 0) return;
            if (String(card.mgmtFeeWaiverAccountId || '') !== String(inflowTargetId)) return;

            const liveCycle = getCardCycleActivity(card, refDate);
            if (liveCycle.hasChargedMgmtFee) return;

            let baseInflow = typeof getCardLinkedAccountCycleInflows === 'function'
                ? getCardLinkedAccountCycleInflows(inflowTargetId, liveCycle, false)
                : getAccountMonthlyInflows(inflowTargetId, monthId, false);
            if (editingTx && getTxMonthId(editingTx) === monthId) {
                const wasInflow = (editingTx.type === 'income' && String(editingTx.account) === String(inflowTargetId))
                    || (editingTx.type === 'transfer' && String(editingTx.toAccount) === String(inflowTargetId));
                if (wasInflow) baseInflow = Math.max(0, round2(baseInflow - round2(editingTx.amount || 0)));
            }

            if (baseInflow < wInc && round2(baseInflow + amt) >= wInc) {
                candidates.push(_ltBuildTip({
                    id: `waiver_tc_inc_unlock_${card.id}`,
                    axis: 'mgmt_fee_waiver',
                    tone: 'good',
                    priority: 32,
                    icon: 'award',
                    badge: 'Exonera TC',
                    titleParts: [_ltTxt('Este ingreso exonera tu tarjeta '), _ltStrong(stripLeadingEmoji(card.name))],
                    bodyParts: [
                        _ltTxt('Alcanzas '),
                        _ltMoney(wInc),
                        _ltTxt(' en ingresos del mes y ahorras '),
                        _ltMoney(card.mgmtFee),
                        _ltTxt(' en cuota de manejo.')
                    ]
                }));
            }
        });
    }

    // C. Evaluar Cuentas Bancarias (ahorros / corriente) con cuota de manejo configurable
    const evalBankAccount = (accObj, direction) => {
        if (!accObj || !isAccountMgmtFeeEligible(accObj) || !accObj.hasMgmtFee) return;
        const st = evaluateAccountMgmtFeeCycle(accObj, monthId, snap, refDate);
        if (!st.enabled || ['charged', 'in_trash', 'skipped', 'before_config'].includes(st.status)) return;

        const wType = accObj.mgmtFeeWaiverType || 'none';
        const wAmt = round2(accObj.mgmtFeeWaiverAmount || 0);
        if (wType === 'agreement') {
            if (scope === 'account_detail') {
                candidates.push(_ltBuildTip({
                    id: `waiver_acc_agree_${accObj.id}`,
                    axis: 'mgmt_fee_waiver',
                    tone: 'good',
                    priority: 68,
                    icon: 'check',
                    badge: 'Convenio activo',
                    titleParts: [_ltTxt('Cuota de manejo exonerada por convenio')],
                    bodyParts: [_ltTxt('Tu convenio activo evita el cobro de '), _ltMoney(st.amount), _ltTxt(' este mes.')]
                }));
            }
            return;
        }
        if (wType === 'none' || wAmt <= 0) return;

        const cleanAcc = stripLeadingEmoji(accObj.name || 'Cuenta');
        let baseBal = round2(st.balance || 0);
        if (editingTx && getTxMonthId(editingTx) <= monthId) {
            if (String(editingTx.account) === String(accObj.id)) {
                if (editingTx.type === 'expense' || editingTx.type === 'transfer') baseBal = round2(baseBal + round2(editingTx.amount || 0));
                else if (editingTx.type === 'income') baseBal = round2(baseBal - round2(editingTx.amount || 0));
            } else if (editingTx.type === 'transfer' && String(editingTx.toAccount) === String(accObj.id)) {
                baseBal = round2(baseBal - round2(editingTx.amount || 0));
            }
        }

        if (wType === 'min_balance') {
            if (scope === 'tx_modal' && direction === 'out' && amt > 0) {
                const projBal = round2(baseBal - amt);
                if (baseBal >= wAmt && projBal < wAmt) {
                    const belowBy = round2(wAmt - projBal);
                    candidates.push(_ltBuildTip({
                        id: `waiver_acc_risk_${accObj.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'warn',
                        priority: 14,
                        icon: 'alert',
                        badge: 'Riesgo cuota manejo',
                        titleParts: [_ltStrong(cleanAcc), _ltTxt(' bajaría del saldo exento')],
                        bodyParts: [
                            _ltTxt('El saldo proyectado quedaría en '),
                            _ltMoney(projBal),
                            _ltTxt(' ('),
                            _ltMoney(belowBy),
                            _ltTxt(' por debajo de '),
                            _ltMoney(wAmt),
                            _ltTxt(') y podría activar la cuota de manejo de '),
                            _ltMoney(st.amount),
                            _ltTxt('.')
                        ],
                        pills: [
                            { label: 'Saldo mínimo', value: wAmt, isMoney: true, compact: true },
                            { label: 'Cuota', value: st.amount, isMoney: true, compact: false }
                        ]
                    }));
                }
            } else if (scope === 'tx_modal' && direction === 'in' && amt > 0) {
                const projBal = round2(baseBal + amt);
                if (baseBal < wAmt && projBal >= wAmt) {
                    candidates.push(_ltBuildTip({
                        id: `waiver_acc_bal_unlock_${accObj.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'good',
                        priority: 34,
                        icon: 'award',
                        badge: 'Exonera manejo',
                        titleParts: [_ltStrong(cleanAcc), _ltTxt(' alcanza el saldo exento')],
                        bodyParts: [
                            _ltTxt('Con este movimiento superas '),
                            _ltMoney(wAmt),
                            _ltTxt(' y evitas el cobro de '),
                            _ltMoney(st.amount),
                            _ltTxt(` el día ${st.day}.`)
                        ]
                    }));
                }
            } else if (scope === 'account_detail') {
                if (st.status === 'waived') {
                    candidates.push(_ltBuildTip({
                        id: `waiver_acc_det_ok_${accObj.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'good',
                        priority: 70,
                        icon: 'check',
                        badge: 'Exonerada',
                        titleParts: [_ltTxt('Cuota de manejo exonerada por saldo')],
                        bodyParts: [
                            _ltTxt('Mantienes saldo superior a '),
                            _ltMoney(wAmt),
                            _ltTxt(' y ahorras '),
                            _ltMoney(st.amount),
                            _ltTxt(' este mes.')
                        ]
                    }));
                } else if (baseBal < wAmt) {
                    const missingBal = round2(wAmt - baseBal);
                    candidates.push(_ltBuildTip({
                        id: `waiver_acc_det_miss_${accObj.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'info',
                        priority: 54,
                        icon: 'bank',
                        badge: 'Meta de exoneración',
                        titleParts: [_ltTxt('Faltan '), _ltMoney(missingBal), _ltTxt(' para exonerar manejo')],
                        bodyParts: [
                            _ltTxt('Si mantienes al menos '),
                            _ltMoney(wAmt),
                            _ltTxt(` antes del día ${st.day}, ahorras `),
                            _ltMoney(st.amount),
                            _ltTxt('.')
                        ]
                    }));
                }
            }
        } else if (wType === 'monthly_income') {
            let baseInflows = getAccountMonthlyInflows(accObj.id, monthId, false);
            if (editingTx && getTxMonthId(editingTx) === monthId) {
                const wasIn = (editingTx.type === 'income' && String(editingTx.account) === String(accObj.id))
                    || (editingTx.type === 'transfer' && String(editingTx.toAccount) === String(accObj.id));
                if (wasIn) baseInflows = Math.max(0, round2(baseInflows - round2(editingTx.amount || 0)));
            }

            if (scope === 'tx_modal' && direction === 'in' && amt > 0) {
                const projInflows = round2(baseInflows + amt);
                if (baseInflows < wAmt && projInflows >= wAmt) {
                    candidates.push(_ltBuildTip({
                        id: `waiver_acc_inc_unlock_${accObj.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'good',
                        priority: 34,
                        icon: 'award',
                        badge: 'Exonera manejo',
                        titleParts: [_ltTxt('Completas la exoneración en '), _ltStrong(cleanAcc)],
                        bodyParts: [
                            _ltTxt('Alcanzas '),
                            _ltMoney(wAmt),
                            _ltTxt(' en ingresos del mes y ahorras '),
                            _ltMoney(st.amount),
                            _ltTxt('.')
                        ]
                    }));
                } else if (baseInflows < wAmt) {
                    const remInc = Math.max(0, round2(wAmt - projInflows));
                    if (remInc > 0 && remInc <= round2(wAmt * 0.35)) {
                        candidates.push(_ltBuildTip({
                            id: `waiver_acc_inc_near_${accObj.id}`,
                            axis: 'mgmt_fee_waiver',
                            tone: 'info',
                            priority: 66,
                            icon: 'bank',
                            badge: 'Cerca de exonerar',
                            titleParts: [_ltTxt('Quedas cerca de exonerar '), _ltStrong(cleanAcc)],
                            bodyParts: [
                                _ltTxt('Te faltarían '),
                                _ltMoney(remInc),
                                _ltTxt(` en ingresos antes del día ${st.day} para ahorrar `),
                                _ltMoney(st.amount),
                                _ltTxt('.')
                            ]
                        }));
                    }
                }
            } else if (scope === 'account_detail') {
                if (st.status === 'waived') {
                    candidates.push(_ltBuildTip({
                        id: `waiver_acc_inc_det_ok_${accObj.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'good',
                        priority: 70,
                        icon: 'check',
                        badge: 'Exonerada',
                        titleParts: [_ltTxt('Cuota de manejo exonerada por ingresos')],
                        bodyParts: [
                            _ltTxt('Cumpliste la meta de '),
                            _ltMoney(wAmt),
                            _ltTxt(' este mes y ahorras '),
                            _ltMoney(st.amount),
                            _ltTxt('.')
                        ]
                    }));
                } else if (baseInflows < wAmt) {
                    const remInc = round2(wAmt - baseInflows);
                    candidates.push(_ltBuildTip({
                        id: `waiver_acc_inc_det_miss_${accObj.id}`,
                        axis: 'mgmt_fee_waiver',
                        tone: 'info',
                        priority: 54,
                        icon: 'bank',
                        badge: 'Meta de exoneración',
                        titleParts: [_ltTxt('Faltan '), _ltMoney(remInc), _ltTxt(' en ingresos este mes')],
                        bodyParts: [
                            _ltTxt('Llevas '),
                            _ltMoney(baseInflows),
                            _ltTxt(' de '),
                            _ltMoney(wAmt),
                            _ltTxt(` para ahorrar `),
                            _ltMoney(st.amount),
                            _ltTxt(` antes del día ${st.day}.`)
                        ]
                    }));
                }
            }
        }
    };

    if (scope === 'account_detail' && primaryAcc) {
        evalBankAccount(primaryAcc, 'detail');
    } else if (scope === 'tx_modal') {
        if (primaryAcc && (txType === 'expense' || txType === 'transfer')) {
            evalBankAccount(primaryAcc, 'out');
        } else if (primaryAcc && txType === 'income') {
            evalBankAccount(primaryAcc, 'in');
        }
        if (txType === 'transfer' && toAccountId && String(toAccountId) !== String(accountId)) {
            evalBankAccount(getAccountObj(toAccountId), 'in');
        }
    }

    if (candidates.length === 0) return null;
    candidates.sort((a, b) => a.priority - b.priority);
    return candidates[0];
};

// ORQUESTADOR UNIFICADO PURO DE TIPS EN VIVO
const evaluateLiveTips = (context = {}) => {
    const scope = String(context?.scope || 'tx_modal');
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return { status: 'locked', scope, tips: [] };
    }

    const txType = String(context?.txType || 'expense');
    const accountId = String(context?.accountId || '');
    const toAccountId = String(context?.toAccountId || '');
    const amountCop = Math.max(0, round2(context?.amountCop || 0));
    const installments = Math.max(1, parseInt(context?.installments, 10) || 1);
    const zeroInterest = Boolean(context?.zeroInterest);
    const categoryName = String(context?.categoryName || '');
    const description = String(context?.description || '');
    const excludeTxId = context?.excludeTxId ?? null;
    const dateObj = (context?.dateObj instanceof Date && !Number.isNaN(context.dateObj.getTime()))
        ? context.dateObj
        : currentDate;
    const isTripIsolated = context?.isTripIsolated !== undefined
        ? Boolean(context.isTripIsolated)
        : Boolean(txType === 'expense' && financeData.tripMode?.active && financeData.tripMode.isolateBudget !== false);

    const defaultMax = scope === 'tx_modal' ? 2 : 1;
    const maxTips = Math.max(1, Math.min(2, parseInt(context?.maxTips, 10) || defaultMax));

    const collected = [];

    // Eje 1: Corte y ventana óptima de Tarjetas de Crédito
    if (scope === 'tx_modal' || scope === 'card_detail') {
        const ccTip = evaluateCreditCardCutoffTip({
            scope,
            txType,
            accountId,
            amountCop,
            installments,
            zeroInterest,
            dateObj
        });
        if (ccTip) collected.push(ccTip);
    }

    // Eje 2: Exoneración de cuota de manejo (TC y cuentas bancarias)
    if (scope === 'tx_modal' || scope === 'card_detail' || scope === 'account_detail') {
        const waiverTip = evaluateMgmtFeeWaiverTip({
            scope,
            txType,
            accountId,
            toAccountId,
            amountCop,
            dateObj,
            excludeTxId
        });
        if (waiverTip) collected.push(waiverTip);
    }

    // Eje 3A: Gasto atípico en formulario sobre ventana móvil de 90 días
    if (scope === 'tx_modal' && txType === 'expense' && categoryName && amountCop >= 30000 && !isTripIsolated) {
        const unusual = evaluateUnusualExpense90d({
            categoryName,
            description,
            amountCop,
            excludeTxId,
            refDate: dateObj,
            isTripIsolated
        });
        if (unusual.isUnusual) {
            const cleanCat = stripLeadingEmoji(categoryName);
            const scopePhrase = unusual.matchScope === 'merchant'
                ? 'tu patrón habitual en este comercio'
                : `tu mediana en ${cleanCat}`;
            const ratioStr = String(unusual.ratio).replace('.', ',');
            collected.push(_ltBuildTip({
                id: `anomaly_tx_90d_${normalizeCategoryName(cleanCat)}`,
                axis: 'anomaly_90d',
                tone: unusual.severity === 'danger' ? 'danger' : 'warn',
                priority: unusual.severity === 'danger' ? 16 : 36,
                icon: 'alert',
                badge: `${ratioStr}× mediana 90d`,
                titleParts: [_ltTxt('Gasto inusual en '), _ltStrong(cleanCat)],
                bodyParts: [
                    _ltTxt(`Este monto supera ${ratioStr}× ${scopePhrase} (`),
                    _ltMoney(unusual.median),
                    _ltTxt(` en ${unusual.sampleCount} ${pluralizeEs(unusual.sampleCount, 'compra', 'compras')} de los últimos 90 días).`)
                ],
                pills: [
                    { label: 'Mediana 90d', value: unusual.median, isMoney: true, compact: false },
                    { label: 'Muestra', value: `${unusual.sampleCount} mov.`, isMoney: false }
                ]
            }));
        }
    }

    // Deduplicación por eje (prioridad ascendente = más urgente primero)
    collected.sort((a, b) => a.priority - b.priority);
    const byAxis = new Map();
    collected.forEach(tip => {
        if (!byAxis.has(tip.axis)) byAxis.set(tip.axis, tip);
    });

    const finalTips = Array.from(byAxis.values())
        .sort((a, b) => a.priority - b.priority)
        .slice(0, maxTips);

    return {
        status: finalTips.length > 0 ? 'ok' : 'empty',
        scope,
        tips: finalTips
    };
};

globalThis.pluralizeEs = pluralizeEs;
globalThis.formatRemainingDaysLabel = formatRemainingDaysLabel;
globalThis.computeQuantile = computeQuantile;
globalThis.computeMedian = computeMedian;
globalThis.computeRobustStats = computeRobustStats;
globalThis.evaluateUnusualExpense90d = evaluateUnusualExpense90d;
globalThis.evaluate90DayFinancialAnomalies = evaluate90DayFinancialAnomalies;
globalThis.evaluateLiveTips = evaluateLiveTips;

// ==========================================
// FASE 4: MOTOR PURO DE CALIBRACIÓN DE TOPES (MEDIANAS) Y SIGUIENTE MEJOR ACCIÓN
// Arquitectura Estricta: evaluación 100% pura (cero DOM / cero HTML) y Fail-Closed bajo bloqueo.
// ==========================================

const roundCopStep = (amount) => {
    const val = round2(amount || 0);
    if (val <= 0) return 0;
    if (val >= 50000) return Math.round(val / 5000) * 5000;
    return Math.max(1000, Math.round(val / 1000) * 1000);
};

const _buildClosedPriorMonthsWindow = (targetMonthId, refDate, lookbackMonths = 6) => {
    const safeRef = (refDate instanceof Date && !Number.isNaN(refDate.getTime())) ? refDate : currentDate;
    const realCurrMId = getMonthId(safeRef);
    const effAnchorMId = (targetMonthId && /^\d{4}-\d{2}$/.test(String(targetMonthId)) && String(targetMonthId) < realCurrMId)
        ? String(targetMonthId)
        : realCurrMId;
    const [ay, am] = effAnchorMId.split('-').map(Number);
    const count = Math.max(3, Math.min(12, parseInt(lookbackMonths, 10) || 6));
    const months = [];
    for (let i = count; i >= 1; i--) {
        const dt = new Date(ay, (am - 1) - i, 1);
        months.push(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`);
    }
    return { realCurrMId, effAnchorMId, months };
};

const _computeNetCategorySpendByMonthMap = (type = 'expense', allowedMonthsSet = null) => {
    const rawMap = {};
    const refundMap = {};
    const activeAppMonths = new Set();

    (financeData?.transactions || []).forEach(t => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || !isTxClosed(t)) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        const mId = getTxMonthId(t);
        if (allowedMonthsSet && !allowedMonthsSet.has(mId)) return;

        if (type === 'expense') {
            if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) {
                const amt = round2(t.amount || 0);
                if (amt <= 0) return;
                activeAppMonths.add(mId);
                const cName = String(t.category || '');
                if (!cName) return;
                if (!rawMap[cName]) rawMap[cName] = {};
                rawMap[cName][mId] = round2((rawMap[cName][mId] || 0) + amt);
            } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory) {
                const rAmt = round2(t.amount || 0);
                if (rAmt <= 0) return;
                const rCat = String(t.refundCategory);
                if (!refundMap[rCat]) refundMap[rCat] = {};
                refundMap[rCat][mId] = round2((refundMap[rCat][mId] || 0) + rAmt);
            }
        } else if (type === 'income') {
            if (t.type === 'income' && !(typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) && !String(t.account || '').startsWith('CxC_')) {
                if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return;
                const amt = round2(t.amount || 0);
                if (amt <= 0) return;
                activeAppMonths.add(mId);
                const cName = String(t.category || '');
                if (!cName) return;
                if (!rawMap[cName]) rawMap[cName] = {};
                rawMap[cName][mId] = round2((rawMap[cName][mId] || 0) + amt);
            } else if (t.type === 'transfer' && typeof getTransferRealizedAllocations === 'function' && round2(t.realizedIncomeAmt || 0) > 0) {
                getTransferRealizedAllocations(t).forEach(alloc => {
                    const aAmt = round2(alloc?.amount || 0);
                    const cName = String(alloc?.category || '');
                    if (aAmt <= 0 || !cName) return;
                    activeAppMonths.add(mId);
                    if (!rawMap[cName]) rawMap[cName] = {};
                    rawMap[cName][mId] = round2((rawMap[cName][mId] || 0) + aAmt);
                });
            }
        }
    });

    const netByCat = {};
    Object.keys(rawMap).forEach(cName => {
        netByCat[cName] = {};
        Object.keys(rawMap[cName]).forEach(mId => {
            const gross = round2(rawMap[cName][mId] || 0);
            const ref = type === 'expense' ? round2(refundMap[cName]?.[mId] || 0) : 0;
            netByCat[cName][mId] = Math.max(0, round2(gross - ref));
        });
    });

    return { netByCat, activeAppMonths };
};

// Mediana histórica puntual de una categoría (útil para sugerencia 1 toque al editar categoría)
const evaluateCategoryHistoricalMedian = (categoryName, type = 'expense', options = {}) => {
    const cleanType = type === 'income' ? 'income' : 'expense';
    const emptyOut = (status) => ({
        status,
        categoryName: String(categoryName || ''),
        type: cleanType,
        sampleMonthsCount: 0,
        windowMonthsCount: 0,
        median: 0,
        q1: 0,
        q3: 0,
        iqr: 0,
        min: 0,
        max: 0,
        suggestedRounded: 0
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !categoryName) {
        return emptyOut('locked');
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refDate = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime())) ? opts.refDate : currentDate;
    const targetMonthId = opts.monthId ? String(opts.monthId) : getMonthId(typeof viewDate !== 'undefined' && viewDate ? viewDate : refDate);
    const win = _buildClosedPriorMonthsWindow(targetMonthId, refDate, opts.lookbackMonths || 6);
    const winSet = new Set(win.months);
    const { netByCat } = _computeNetCategorySpendByMonthMap(cleanType, winSet);

    const catMap = netByCat[String(categoryName)] || {};
    const activeSeries = win.months
        .map(m => round2(catMap[m] || 0))
        .filter(v => v > 0);

    if (activeSeries.length < 2) {
        return { ...emptyOut('insufficient_history'), sampleMonthsCount: activeSeries.length, windowMonthsCount: win.months.length };
    }

    const stats = computeRobustStats(activeSeries);
    return {
        status: 'ready',
        categoryName: String(categoryName),
        type: cleanType,
        sampleMonthsCount: stats.count,
        windowMonthsCount: win.months.length,
        median: stats.median,
        q1: stats.q1,
        q3: stats.q3,
        iqr: stats.iqr,
        min: stats.min,
        max: stats.max,
        suggestedRounded: roundCopStep(stats.median)
    };
};

// Evaluador puro integral del Calibrador de Topes Basado en Medianas
const evaluateBudgetMedianCalibration = (options = {}) => {
    const emptyRes = (status, evalMId = '', yr = 0, mIdx = 0, closedCount = 0, winMonths = []) => ({
        status,
        targetMonthId: evalMId,
        year: yr,
        monthIndex: mIdx,
        closedMonthsEvaluated: closedCount,
        windowMonths: winMonths,
        categories: [],
        actionableCategories: [],
        summary: null
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return emptyRes('locked');
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refDate = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime())) ? opts.refDate : currentDate;
    const defaultMId = getMonthId(typeof viewDate !== 'undefined' && viewDate ? viewDate : refDate);
    const evalMonthId = (opts.monthId && /^\d{4}-\d{2}$/.test(String(opts.monthId))) ? String(opts.monthId) : defaultMId;
    const [yStr, mStr] = evalMonthId.split('-');
    const yr = parseInt(yStr, 10) || refDate.getFullYear();
    const mIdx = Math.max(0, Math.min(11, (parseInt(mStr, 10) || 1) - 1));

    const win = _buildClosedPriorMonthsWindow(evalMonthId, refDate, opts.lookbackMonths || 6);
    const allEvalSet = new Set([...win.months, evalMonthId]);
    const { netByCat, activeAppMonths } = _computeNetCategorySpendByMonthMap('expense', allEvalSet);

    const activeClosedMonths = win.months.filter(m => activeAppMonths.has(m));
    if (activeClosedMonths.length < 2) {
        return emptyRes('insufficient_history', evalMonthId, yr, mIdx, activeClosedMonths.length, activeClosedMonths);
    }

    // Gastos pendientes del mes evaluado por categoría (para proyectar impacto real en Libre Seguro Hoy)
    const pendingByCat = {};
    (financeData.transactions || []).forEach(t => {
        if (!t || t.isDeleted || t.isTripIsolated || t.isAdjustment || (t.isSharedTrip && t.paidBy === 'companion')) return;
        if (t.type !== 'expense' || t.status !== 'pending' || getTxMonthId(t) !== evalMonthId) return;
        const cName = String(t.category || '');
        if (!cName) return;
        pendingByCat[cName] = round2((pendingByCat[cName] || 0) + round2(t.budgetedAmount || t.amount || 0));
    });

    const reservedSubCats = new Set();
    (financeData.subscriptions || []).forEach(sub => {
        if (sub && sub.status === 'active' && sub.reserveInBudget && sub.category) {
            reservedSubCats.add(String(sub.category).split('::')[0]);
        }
    });

    const categories = [];
    let totalCurrentBudget = 0;
    let totalSuggestedBudget = 0;
    let totalFreedBudget = 0;
    let totalAddedBudget = 0;

    (financeData.categories?.expense || []).forEach(catObj => {
        if (!catObj || catObj.isArchived) return;

        const st = getCategoryBudgetStatus(catObj, null, mIdx, yr);
        const activeSubs = Array.isArray(catObj.subcategories) ? catObj.subcategories.filter(s => !s.isArchived) : [];
        let subLimitsSum = 0;
        let hasFixedOrNonMonthlySub = false;
        let hasSubRollover = false;

        activeSubs.forEach(sub => {
            const subSt = getCategoryBudgetStatus(catObj, sub, mIdx, yr);
            subLimitsSum = round2(subLimitsSum + round2(subSt.baseLimit || 0));
            if (sub.isFixed || (sub.frequency && sub.frequency !== 'monthly')) hasFixedOrNonMonthlySub = true;
            if (sub.rollover && sub.rollover !== 'none') hasSubRollover = true;
        });

        const lockedFloor = round2((st.reservedSubs || 0) + subLimitsSum);
        const currentBaseLimit = round2(st.baseLimit || 0);
        const effectiveCurrentLimit = round2(st.currentLimit || 0);
        const editableParentLimit = Math.max(0, round2(currentBaseLimit - lockedFloor));
        const isProtectedFixed = Boolean(catObj.isFixed || hasFixedOrNonMonthlySub || reservedSubCats.has(catObj.name));
        const hasRollover = Boolean((catObj.rollover && catObj.rollover !== 'none') || hasSubRollover);

        totalCurrentBudget = round2(totalCurrentBudget + currentBaseLimit);

        const catMonthMap = netByCat[catObj.name] || {};
        const nonZeroSeries = activeClosedMonths
            .map(m => round2(catMonthMap[m] || 0))
            .filter(v => v > 0);
        const currentMonthSpent = round2(catMonthMap[evalMonthId] || 0);
        const currentMonthPending = round2(pendingByCat[catObj.name] || 0);

        const cleanLabel = typeof cleanCatName === 'function' ? cleanCatName(catObj.name) : stripLeadingEmoji(catObj.name);

        if (nonZeroSeries.length < 2) {
            totalSuggestedBudget = round2(totalSuggestedBudget + currentBaseLimit);
            categories.push({
                name: catObj.name,
                label: cleanLabel,
                icon: catObj.icon || 'layers',
                diagnosis: 'insufficient_data',
                actionable: false,
                isProtectedFixed,
                hasRollover,
                lockedFloor,
                currentBaseLimit,
                effectiveCurrentLimit,
                suggestedLimit: currentBaseLimit,
                delta: 0,
                freedBudgetReservation: 0,
                sampleMonths: nonZeroSeries.length,
                median: nonZeroSeries.length === 1 ? nonZeroSeries[0] : 0,
                q1: 0,
                q3: 0,
                iqr: 0,
                currentMonthSpent,
                reasonText: 'Menos de 2 meses cerrados con gasto registrado en esta categoría.'
            });
            return;
        }

        const stats = computeRobustStats(nonZeroSeries);
        const overrunCount = currentBaseLimit > 0
            ? nonZeroSeries.filter(v => v > currentBaseLimit * 1.05).length
            : 0;

        let diagnosis = 'aligned';
        let suggestedLimit = currentBaseLimit;
        let reasonText = `Alineada con tu mediana histórica (${stats.count} meses).`;

        if (currentBaseLimit <= 0 && stats.median >= 20000) {
            diagnosis = 'unbudgeted';
            suggestedLimit = Math.max(lockedFloor, roundCopStep(stats.median));
            reasonText = `Gasto habitual sin tope asignado en ${stats.count} de los últimos ${activeClosedMonths.length} meses cerrados.`;
        } else if (
            currentBaseLimit > 0 &&
            stats.median >= currentBaseLimit * 1.15 &&
            (stats.median - currentBaseLimit) >= 20000 &&
            overrunCount >= 2
        ) {
            diagnosis = 'underbudgeted';
            suggestedLimit = Math.max(lockedFloor, roundCopStep(stats.median));
            reasonText = `Superó su tope en ${overrunCount} meses cerrados; tu gasto mediano real es mayor.`;
        } else if (
            currentBaseLimit > 0 &&
            !isProtectedFixed &&
            !hasRollover &&
            editableParentLimit > 0 &&
            stats.median <= currentBaseLimit * 0.75
        ) {
            const comfortTarget = Math.max(round2(stats.median * 1.10), stats.q3);
            const candidate = Math.max(lockedFloor, roundCopStep(comfortTarget));
            if ((currentBaseLimit - candidate) >= 30000 && currentMonthSpent <= candidate) {
                diagnosis = 'overbudgeted';
                suggestedLimit = candidate;
                reasonText = 'Tope holgado frente a tu uso habitual (+10% margen incluido); ajustarlo libera Libre Seguro Hoy.';
            }
        }

        const delta = round2(suggestedLimit - currentBaseLimit);
        const actionable = diagnosis !== 'aligned' && Math.abs(delta) >= 5000;
        if (!actionable) {
            diagnosis = 'aligned';
            suggestedLimit = currentBaseLimit;
        }

        let freedBudgetReservation = 0;
        if (actionable && delta < 0) {
            const curUnused = Math.max(0, round2(effectiveCurrentLimit - currentMonthSpent - currentMonthPending));
            const nextUnused = Math.max(0, round2((effectiveCurrentLimit + delta) - currentMonthSpent - currentMonthPending));
            freedBudgetReservation = Math.max(0, round2(curUnused - nextUnused));
            totalFreedBudget = round2(totalFreedBudget + Math.abs(delta));
        } else if (actionable && delta > 0) {
            totalAddedBudget = round2(totalAddedBudget + delta);
        }

        totalSuggestedBudget = round2(totalSuggestedBudget + (actionable ? suggestedLimit : currentBaseLimit));

        categories.push({
            name: catObj.name,
            label: cleanLabel,
            icon: catObj.icon || 'layers',
            diagnosis,
            actionable,
            isProtectedFixed,
            hasRollover,
            lockedFloor,
            currentBaseLimit,
            effectiveCurrentLimit,
            suggestedLimit,
            delta: actionable ? delta : 0,
            freedBudgetReservation,
            sampleMonths: stats.count,
            overrunCount,
            median: stats.median,
            q1: stats.q1,
            q3: stats.q3,
            iqr: stats.iqr,
            currentMonthSpent,
            reasonText
        });
    });

    const diagOrder = { overbudgeted: 1, underbudgeted: 2, unbudgeted: 3, aligned: 4, insufficient_data: 5 };
    const actionableCategories = categories
        .filter(c => c.actionable)
        .sort((a, b) => (diagOrder[a.diagnosis] - diagOrder[b.diagnosis]) || (Math.abs(b.delta) - Math.abs(a.delta)));

    const currSnap = computeBalancesUpTo(evalMonthId);
    const safeNow = computeSafeToSpendToday(evalMonthId, currSnap);
    const capInfo = calculateBorrowingCapacity(evalMonthId);
    const availableIncomeForExpenses = capInfo.baseIncome > 0
        ? Math.max(0, round2(capInfo.baseIncome - capInfo.committedMonthly))
        : 0;

    const totalFreedReservationNow = round2(actionableCategories.reduce((s, c) => s + (c.freedBudgetReservation || 0), 0));
    const totalNewReservationNeeded = round2(
        actionableCategories
            .filter(c => c.delta > 0)
            .reduce((s, c) => {
                const curRem = Math.max(0, round2(c.effectiveCurrentLimit - c.currentMonthSpent - (pendingByCat[c.name] || 0)));
                const newRem = Math.max(0, round2((c.effectiveCurrentLimit + c.delta) - c.currentMonthSpent - (pendingByCat[c.name] || 0)));
                return s + Math.max(0, round2(newRem - curRem));
            }, 0)
    );

    const projectedObligations = Math.max(0, round2(safeNow.obligations - totalFreedReservationNow + totalNewReservationNeeded));
    const projectedSafeToSpend = Math.max(0, round2(safeNow.liquidAssets - projectedObligations));
    const netSafeToSpendChange = round2(projectedSafeToSpend - safeNow.safeToSpend);
    const exceedsIncomeCapacity = availableIncomeForExpenses > 0 && totalSuggestedBudget > availableIncomeForExpenses + 1000;

    return {
        status: actionableCategories.length > 0 ? 'ready' : 'aligned',
        targetMonthId: evalMonthId,
        year: yr,
        monthIndex: mIdx,
        closedMonthsEvaluated: activeClosedMonths.length,
        windowMonths: activeClosedMonths,
        categories,
        actionableCategories,
        summary: {
            actionableCount: actionableCategories.length,
            overbudgetedCount: actionableCategories.filter(c => c.diagnosis === 'overbudgeted').length,
            underbudgetedCount: actionableCategories.filter(c => c.diagnosis === 'underbudgeted').length,
            unbudgetedCount: actionableCategories.filter(c => c.diagnosis === 'unbudgeted').length,
            totalCurrentBudget,
            totalSuggestedBudget,
            netBudgetDelta: round2(totalSuggestedBudget - totalCurrentBudget),
            totalFreedBudget,
            totalAddedBudget,
            safeToSpendBefore: safeNow.safeToSpend,
            safeToSpendAfter: projectedSafeToSpend,
            netSafeToSpendChange,
            availableIncomeForExpenses,
            exceedsIncomeCapacity
        }
    };
};

// Escritura controlada de topes calibrados (solo bajo acción explícita del usuario)
const applyBudgetMedianCalibration = ({ adjustments = [], year, monthIndex, scope = 'general_year' } = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return { success: false, reason: 'Desbloquea Lumen antes de modificar tu presupuesto.' };
    }
    if (!Array.isArray(adjustments) || adjustments.length === 0) {
        return { success: false, reason: 'Selecciona al menos una categoría para calibrar.' };
    }

    const maxYear = getMaxBudgetProjectionYear();
    const yr = Math.max(2020, Math.min(maxYear, parseInt(year, 10) || currentDate.getFullYear()));
    const mIdx = Math.max(0, Math.min(11, parseInt(monthIndex, 10) || currentDate.getMonth()));
    const safeScope = scope === 'month_only' ? 'month_only' : 'general_year';

    if (!financeData.categoryBudgets || typeof financeData.categoryBudgets !== 'object') {
        financeData.categoryBudgets = {};
    }

    const appliedItems = [];

    adjustments.forEach(item => {
        const catName = String(item?.categoryName || '').trim();
        const rawTarget = round2(item?.newLimit);
        if (!catName || !Number.isFinite(rawTarget) || rawTarget < 0) return;

        const catObj = (financeData.categories?.expense || []).find(c => c && !c.isArchived && c.name === catName);
        if (!catObj) return;

        const st = getCategoryBudgetStatus(catObj, null, mIdx, yr);
        let subLimitsSum = 0;
        (catObj.subcategories || []).forEach(sub => {
            if (!sub.isArchived) {
                subLimitsSum = round2(subLimitsSum + round2(getCategoryBudgetStatus(catObj, sub, mIdx, yr).baseLimit || 0));
            }
        });
        const lockedFloor = round2((st.reservedSubs || 0) + subLimitsSum);
        const newParentVal = Math.max(0, round2(rawTarget - lockedFloor));

        const existingYrCfg = typeof resolveCategoryYearBudget === 'function'
            ? resolveCategoryYearBudget(catName, yr)
            : financeData.categoryBudgets[catName];

        let monthsArr = Array(12).fill(0);
        let generalVal = 0;
        let wasMonthly = false;

        if (existingYrCfg && typeof existingYrCfg === 'object' && existingYrCfg.isMonthly && Array.isArray(existingYrCfg.months)) {
            wasMonthly = true;
            monthsArr = Array.from({ length: 12 }, (_, i) => round2(existingYrCfg.months[i] || 0));
            generalVal = round2(existingYrCfg.general || monthsArr[mIdx] || 0);
        } else if (typeof existingYrCfg === 'number') {
            generalVal = round2(existingYrCfg);
            monthsArr = Array(12).fill(generalVal);
        } else if (existingYrCfg && typeof existingYrCfg === 'object') {
            generalVal = round2(existingYrCfg.general || 0);
            monthsArr = Array(12).fill(generalVal);
        }

        let nextYearObj;
        if (safeScope === 'month_only') {
            monthsArr[mIdx] = newParentVal;
            nextYearObj = { isMonthly: true, general: round2(generalVal), months: monthsArr };
        } else if (wasMonthly) {
            for (let i = mIdx; i < 12; i++) {
                monthsArr[i] = newParentVal;
            }
            nextYearObj = { isMonthly: true, general: newParentVal, months: monthsArr };
        } else {
            nextYearObj = { isMonthly: false, general: newParentVal, months: Array(12).fill(newParentVal) };
        }

        const curEntry = financeData.categoryBudgets[catName];
        if (curEntry && typeof curEntry === 'object' && curEntry.byYear && typeof curEntry.byYear === 'object') {
            curEntry.byYear[yr] = nextYearObj;
            if (yr === currentDate.getFullYear()) {
                curEntry.isMonthly = nextYearObj.isMonthly;
                curEntry.general = nextYearObj.general;
                curEntry.months = [...nextYearObj.months];
            }
        } else {
            const prevYearFallback = (typeof curEntry === 'number' || (curEntry && !curEntry.byYear)) ? curEntry : null;
            financeData.categoryBudgets[catName] = {
                isMonthly: nextYearObj.isMonthly,
                general: nextYearObj.general,
                months: [...nextYearObj.months],
                byYear: {
                    ...(prevYearFallback ? { [currentDate.getFullYear()]: prevYearFallback } : {}),
                    [yr]: nextYearObj
                }
            };
        }

        appliedItems.push({
            categoryName: catName,
            previousTotal: round2(st.baseLimit || 0),
            newTotal: round2(newParentVal + lockedFloor)
        });
    });

    if (appliedItems.length === 0) {
        return { success: false, reason: 'Ninguna categoría válida pudo actualizarse.' };
    }

    if (!globalThis.LumenSecurity?.isVaultLocked?.()) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }

    return {
        success: true,
        appliedCount: appliedItems.length,
        scope: safeScope,
        year: yr,
        monthIndex: mIdx,
        appliedItems
    };
};

// Motor Puro de Siguiente Mejor Acción (NBA)
const evaluateNextBestAction = (options = {}) => {
    const emptyNba = (status, evalDateStr = '', mId = '') => ({
        status,
        evaluatedDate: evalDateStr,
        monthId: mId,
        primaryAction: null,
        secondaryActions: [],
        actionsList: [],
        healthSummary: null,
        calibrationSummary: null
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
        return emptyNba('locked');
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refDate = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime())) ? opts.refDate : currentDate;
    const today = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0, 0);
    const todayStr = toLocalIsoDateStr(today);
    const evalMonthId = (opts.monthId && /^\d{4}-\d{2}$/.test(String(opts.monthId))) ? String(opts.monthId) : getMonthId(today);
    const snap = (opts.snap && typeof opts.snap === 'object' && opts.snap.bals) ? opts.snap : computeBalancesUpTo(evalMonthId);

    const healthInfo = calculateFinancialHealth(evalMonthId, snap);
    const capDetail = computeDetailedBorrowingCapacity(evalMonthId);
    const safeInfo = computeSafeToSpendToday(evalMonthId, snap);
    const cdtInsights = getCDTPortfolioInsights(today);
    const calInfo = evaluateBudgetMedianCalibration({ monthId: evalMonthId, refDate: today });

    const makeBtn = (cmd, args, label, icon, variant = 'secondary') => ({
        cmd: String(cmd),
        args: Array.isArray(args) ? args : [],
        label: String(label || '').trim(),
        icon: ICONS[icon] ? icon : 'layers',
        variant: variant === 'primary' ? 'primary' : 'secondary'
    });

    const buildNbaItem = ({
        id,
        pillar,
        priority,
        tone = 'calm',
        icon = 'layers',
        badge = '',
        titleParts = [],
        bodyParts = [],
        impactParts = [],
        actions = []
    }) => ({
        id: String(id),
        pillar: String(pillar || 'general'),
        priority: Number(priority) || 0,
        tone: ['critical', 'warn', 'good', 'calm'].includes(tone) ? tone : 'calm',
        icon: ICONS[icon] ? icon : 'layers',
        badge: String(badge || '').trim(),
        titleParts,
        bodyParts,
        impactParts,
        titleText: _ltPartsToPlain(titleParts),
        bodyText: _ltPartsToPlain(bodyParts),
        impactText: _ltPartsToPlain(impactParts),
        actions: actions.slice(0, 2)
    });

    if (healthInfo.isNeutral && capDetail.baseIncome <= 0 && cdtInsights.cantidadActivos === 0) {
        const onboardItem = buildNbaItem({
            id: 'nba_onboarding',
            pillar: 'flow',
            priority: 10,
            tone: 'calm',
            icon: 'briefcase',
            badge: 'Primer paso',
            titleParts: [_ltTxt('Configura tu ingreso base o primer movimiento')],
            bodyParts: [_ltTxt('Registra tu salario o tus primeros gastos para activar recomendaciones cuantificadas sobre flujo, deudas, reserva y topes.')],
            impactParts: [_ltTxt('Activa los 4 pilares de Salud Financiera')],
            actions: [
                makeBtn('openQuickTxFlow', ['income'], 'Registrar ingreso', 'plus', 'primary'),
                makeBtn('openBudgetFlow', ['overview'], 'Ir a Presupuesto', 'sliders', 'secondary')
            ]
        });
        return {
            status: 'empty',
            evaluatedDate: todayStr,
            monthId: evalMonthId,
            primaryAction: onboardItem,
            secondaryActions: [],
            actionsList: [onboardItem],
            healthSummary: null,
            calibrationSummary: calInfo.summary
        };
    }

    const candidates = [];

    // 1. PRIORIDAD 1: Protección de Flujo Libre o Bache de Caja a 15 días (Peso 100 / 96)
    const proj15 = evalMonthId === getMonthId(today) ? computeCashProjectionData('15d') : null;
    if (proj15 && proj15.lowestBalance < -100) {
        const gapAmt = round2(Math.abs(proj15.lowestBalance));
        candidates.push(buildNbaItem({
            id: 'nba_cash_gap_15d',
            pillar: 'flow',
            priority: 100,
            tone: 'critical',
            icon: 'alert',
            badge: 'Prioridad #1 • Flujo',
            titleParts: [_ltTxt('Cubre el bache proyectado de caja de '), _ltMoney(gapAmt)],
            bodyParts: [
                _ltTxt('Tus compromisos de los próximos 15 días superan tu liquidez operativa. Reprograma salidas variables o traslada respaldo desde reservas antes del vencimiento.')
            ],
            impactParts: [_ltTxt('Evita sobregiros e intereses de mora por '), _ltMoney(gapAmt)],
            actions: [
                makeBtn('openCashProjectionFlow', ['15d'], 'Revisar proyección', 'trending-up', 'primary'),
                makeBtn('openBudgetFlow', ['overview'], 'Ajustar gastos', 'sliders', 'secondary')
            ]
        }));
    } else if (capDetail.baseIncome > 0 && capDetail.freeCashFlow < -1000) {
        const deficitFixed = round2(Math.abs(capDetail.freeCashFlow));
        candidates.push(buildNbaItem({
            id: 'nba_structural_deficit',
            pillar: 'flow',
            priority: 96,
            tone: 'critical',
            icon: 'scale',
            badge: 'Flujo estructural',
            titleParts: [_ltTxt('Tus fijos y cuotas superan tu ingreso por '), _ltMoney(deficitFixed)],
            bodyParts: [
                _ltTxt('Entre gastos fijos presupuestados ('),
                _ltMoney(capDetail.totalFixedExpenses),
                _ltTxt(') y servicio de deuda ('),
                _ltMoney(capDetail.committedMonthly),
                _ltTxt(') excedes tu ingreso base mensual.')
            ],
            impactParts: [_ltTxt('Recuperar al menos '), _ltMoney(deficitFixed), _ltTxt('/mes de margen positivo')],
            actions: [
                makeBtn('openBudgetFlow', ['overview'], 'Revisar fijos', 'sliders', 'primary'),
                makeBtn('openPortfolioBuyoutFlow', [], 'Bajar cuota deuda', 'scale', 'secondary')
            ]
        }));
    }

    // 2. PRIORIDAD 2: Ataque a Deuda Costosa o Sobreendeudamiento (Peso 88)
    const refiDebts = (typeof getRefinanceEligibleDebts === 'function' ? getRefinanceEligibleDebts(evalMonthId) : [])
        .slice()
        .sort((a, b) => (b.eaRate || 0) - (a.eaRate || 0) || (b.balance || 0) - (a.balance || 0));
    const topExpensiveDebt = refiDebts[0] || null;
    const surplusInfo = computeUnassignedPreviousSurplus(today);
    const hasHighDebtBurden = !healthInfo.isNeutral && healthInfo.metrics.debtBurden > healthInfo.goals.debt;

    if (topExpensiveDebt && ((topExpensiveDebt.eaRate || 0) >= 20 || hasHighDebtBurden)) {
        const rawSuggestedExtra = surplusInfo.available && surplusInfo.suggestedAmount >= 30000
            ? roundCopStep(Math.min(surplusInfo.suggestedAmount, topExpensiveDebt.balance))
            : roundCopStep(Math.max(50000, Math.min(
                capDetail.freeCashFlow > 0 ? capDetail.freeCashFlow * 0.30 : 50000,
                safeInfo.safeToSpend > 0 ? safeInfo.safeToSpend * 0.45 : 80000
            )));

        const debtSim = computeDebtPlannerSimulation({
            monthId: evalMonthId,
            strategy: 'avalanche',
            extraMonthly: rawSuggestedExtra,
            primaMode: 'both'
        });

        const debtObjName = stripLeadingEmoji(getAccountObj(topExpensiveDebt.id)?.name || topExpensiveDebt.name || 'tu deuda más cara');
        const eaStr = String(round2(topExpensiveDebt.eaRate || 0)).replace('.', ',');
        const monthsSaved = (debtSim.baseRes && debtSim.optRes && !debtSim.baseRes.isUnpayable)
            ? Math.max(0, debtSim.baseRes.months - debtSim.optRes.months)
            : 0;

        const impactArr = debtSim.interestSaved >= 10000
            ? [
                _ltTxt('Ahorro estimado de '),
                _ltMoney(debtSim.interestSaved),
                _ltTxt(monthsSaved > 0 ? ` en intereses y ${monthsSaved} ${pluralizeEs(monthsSaved, 'mes', 'meses')} menos` : ' en intereses futuros')
            ]
            : [_ltTxt(`Recorta intereses al ${eaStr}% E.A. y libera capacidad mensual`)];

        const secondaryDebtBtn = (topExpensiveDebt.eaRate >= 24 && topExpensiveDebt.balance >= 800000)
            ? makeBtn('openPortfolioBuyoutFlow', [], 'Evaluar compra cartera', 'percent', 'secondary')
            : makeBtn('openDebtsOverviewFlow', [], 'Ver mis deudas', 'card', 'secondary');

        candidates.push(buildNbaItem({
            id: `nba_debt_attack_${topExpensiveDebt.id}`,
            pillar: 'debt',
            priority: hasHighDebtBurden ? 90 : 86,
            tone: hasHighDebtBurden ? 'critical' : 'warn',
            icon: 'trending-up',
            badge: `Pilar Deuda • ${eaStr}% E.A.`,
            titleParts: [_ltTxt('Prioriza abono a capital en '), _ltStrong(debtObjName)],
            bodyParts: [
                _ltTxt('Es tu obligación más costosa (saldo '),
                _ltMoney(topExpensiveDebt.balance),
                _ltTxt('). Aplicando cascada Avalancha con '),
                _ltMoney(rawSuggestedExtra),
                _ltTxt('/mes reduces drásticamente el costo financiero.')
            ],
            impactParts: impactArr,
            actions: [
                makeBtn('openDebtPlannerFlow', [], 'Simular plan Avalancha', 'scale', 'primary'),
                secondaryDebtBtn
            ]
        }));
    }

    // 3. PRIORIDAD 3: Rebalanceo de Sobregiro Activo o Calibración de Topes con Medianas (Peso 78 / 74)
    const isTripBudgetIsolated = Boolean(financeData.tripMode?.active && financeData.tripMode.isolateBudget !== false);
    if (!isTripBudgetIsolated) {
        const reb = getMonthlyBudgetRebalanceCandidates(evalMonthId);
        const totalOver = round2((reb.overBudgetCats || []).reduce((s, c) => s + (c.overrun || 0), 0));
        const totalDon = round2((reb.donorCats || []).reduce((s, c) => s + (c.surplus || 0), 0));

        if (reb.overBudgetCats.length > 0 && reb.donorCats.length > 0 && totalOver >= 15000 && totalDon >= 15000) {
            const topOver = reb.overBudgetCats[0];
            const coverable = Math.min(totalOver, totalDon);
            candidates.push(buildNbaItem({
                id: `nba_budget_rebalance_${evalMonthId}`,
                pillar: 'budget',
                priority: 78,
                tone: 'warn',
                icon: 'sliders',
                badge: 'Presupuesto del mes',
                titleParts: [
                    _ltTxt(reb.overBudgetCats.length === 1
                        ? `Cubre el sobregiro de ${topOver.label} sin subir tu tope global`
                        : `Rebalancea ${reb.overBudgetCats.length} categorías excedidas este mes`)
                ],
                bodyParts: [
                    _ltTxt('Tienes '),
                    _ltMoney(totalDon),
                    _ltTxt(` libres en categorías con holgura (como ${reb.donorCats[0].label}) para absorber `),
                    _ltMoney(coverable),
                    _ltTxt(' de exceso.')
                ],
                impactParts: [_ltTxt('Mantiene intacto tu presupuesto total del mes')],
                actions: [
                    makeBtn('openBudgetFlow', ['rebalance'], 'Rebalancear en 1 toque', 'sliders', 'primary'),
                    makeBtn('openBudgetFlow', ['calibrate'], 'Calibrar medianas', 'target', 'secondary')
                ]
            }));
        }

        if (calInfo.status === 'ready' && calInfo.actionableCategories.length > 0 && calInfo.summary) {
            const cSum = calInfo.summary;
            const countLbl = `${cSum.actionableCount} ${pluralizeEs(cSum.actionableCount, 'categoría', 'categorías')}`;
            const freesSafe = cSum.netSafeToSpendChange > 10000;
            const bodyArr = freesSafe
                ? [
                    _ltTxt(`Tus últimos ${calInfo.closedMonthsEvaluated} meses cerrados muestran topes sobredimensionados que hoy retienen liquidez. Ajustarlos a tu mediana real despeja tu disponible honesto.`)
                ]
                : [
                    _ltTxt(`Detecté ${countLbl} cuyos topes difieren de tu mediana real de los últimos ${calInfo.closedMonthsEvaluated} meses cerrados (${calInfo.actionableCategories.slice(0, 2).map(c => c.label).join(', ')}).`)
                ];
            const impactArr = freesSafe
                ? [_ltTxt('Libera '), _ltMoney(cSum.netSafeToSpendChange), _ltTxt(' adicionales en tu Libre Seguro Hoy')]
                : [_ltTxt('Sincera tu presupuesto mensual en '), _ltMoney(Math.abs(cSum.netBudgetDelta))];

            candidates.push(buildNbaItem({
                id: `nba_budget_calibrate_${evalMonthId}`,
                pillar: 'budget',
                priority: freesSafe ? 76 : 72,
                tone: freesSafe ? 'calm' : 'warn',
                icon: 'target',
                badge: 'Calibrador por medianas',
                titleParts: [_ltTxt(`Calibra ${countLbl} según tu mediana histórica`)],
                bodyParts: bodyArr,
                impactParts: impactArr,
                actions: [
                    makeBtn('openBudgetFlow', ['calibrate'], 'Abrir calibrador', 'sliders', 'primary'),
                    makeBtn('openBudgetFlow', ['overview'], 'Ver presupuesto', 'layers', 'secondary')
                ]
            }));
        }
    }

    // 4. PRIORIDAD 4: Construcción del Fondo de Emergencia / Pilar Liquidez (Peso 66)
    if (!healthInfo.isNeutral && healthInfo.metrics.monthsReserve < healthInfo.goals.liquidity) {
        const curMonths = healthInfo.metrics.monthsReserve;
        const goalMonths = healthInfo.goals.liquidity;
        const targetReserveCop = round2(goalMonths * (healthInfo.metrics.effectiveExp || 0));
        const currentReserveCop = round2((snap.assetsTotal || 0) + (snap.allPocketsTotal || 0));
        const reserveGap = Math.max(0, round2(targetReserveCop - currentReserveCop));

        const baseSuggestedSave = surplusInfo.available && surplusInfo.suggestedAmount >= 20000
            ? roundCopStep(surplusInfo.suggestedAmount)
            : roundCopStep(Math.max(30000, Math.min(
                safeInfo.safeToSpend > 0 ? safeInfo.safeToSpend * 0.35 : (healthInfo.metrics.effectiveInc || 0) * 0.10,
                reserveGap > 0 ? reserveGap : 200000
            )));

        const dailyBurn = (healthInfo.metrics.effectiveExp || 0) > 0 ? (healthInfo.metrics.effectiveExp / 30) : 0;
        const daysGained = dailyBurn > 0 ? Math.max(1, Math.round(baseSuggestedSave / dailyBurn)) : 0;
        const curMStr = String(curMonths).replace('.', ',');
        const goalMStr = String(goalMonths).replace('.', ',');

        candidates.push(buildNbaItem({
            id: `nba_emergency_fund_${evalMonthId}`,
            pillar: 'liquidity',
            priority: curMonths < 1 ? 82 : 66,
            tone: curMonths < 1 ? 'warn' : 'calm',
            icon: 'shield',
            badge: `Liquidez • ${curMStr}/${goalMStr} meses`,
            titleParts: [_ltTxt('Fortalece tu reserva de liquidez con '), _ltMoney(baseSuggestedSave)],
            bodyParts: [
                _ltTxt(`Hoy cubres ${curMStr} de los ${goalMStr} meses meta (`),
                _ltTxt('faltan '),
                _ltMoney(reserveGap),
                _ltTxt('). Apartar este monto en un bolsillo protegido blinda tu tranquilidad sin afectar tus compromisos.')
            ],
            impactParts: daysGained > 0
                ? [_ltTxt(`Suma +${daysGained} ${pluralizeEs(daysGained, 'día', 'días')} reales de respaldo financiero`)]
                : [_ltTxt('Mejora directamente tu puntaje del pilar Liquidez')],
            actions: [
                makeBtn('openPocketsFlow', [], 'Proteger en bolsillo', 'piggy', 'primary'),
                makeBtn('openHealthFlow', [], 'Ver Salud Financiera', 'shield', 'secondary')
            ]
        }));
    }

    // 5. PRIORIDAD 5: Rentabilidad de Liquidez Ociosa, CDTs Vencidos o Bolsillos Atrasados (Peso 58 / 54 / 50)
    const maturedCdts = (cdtInsights.titulos || []).filter(t => t.status?.estaVencido);
    if (maturedCdts.length > 0) {
        const totalMat = round2(maturedCdts.reduce((s, c) => s + round2(c.status?.proyeccionTotal?.totalAcumulado || c.capital || 0), 0));
        candidates.push(buildNbaItem({
            id: 'nba_cdt_matured',
            pillar: 'networth',
            priority: 58,
            tone: 'warn',
            icon: 'trending-up',
            badge: 'Inversión lista',
            titleParts: [_ltTxt('Reinvierte o liquida tu CDT vencido por '), _ltMoney(totalMat)],
            bodyParts: [_ltTxt('El título ya cumplió su plazo y dejó de devengar nuevos rendimientos mientras permanece sin gestionar.')],
            impactParts: [_ltTxt('Evita tener '), _ltMoney(totalMat), _ltTxt(' estancados al 0% E.A.')],
            actions: [
                makeBtn('openCdtPortfolioFlow', [], 'Gestionar CDT', 'trending-up', 'primary'),
                makeBtn('openPocketsFlow', [], 'Llevar a bolsillo', 'piggy', 'secondary')
            ]
        }));
    } else if (!healthInfo.isNeutral && healthInfo.metrics.monthsReserve >= (healthInfo.goals.liquidity + 1) && safeInfo.safeToSpend >= 300000) {
        const nonRemuneratedLiquid = round2(
            (financeData.customAccounts || []).reduce((sum, a) => {
                if (!a || a.category !== 'asset' || a.isArchived || String(a.id).startsWith('CxC_') || a.excludeFromLiquidity === true) return sum;
                if (a.isRemunerated && (Number(a.remuneratedRateEA) || 0) >= 5) return sum;
                const b = round2(snap.bals?.[a.id] || 0);
                return b > 0 ? round2(sum + b) : sum;
            }, 0)
        );
        const investable = roundCopStep(Math.min(safeInfo.safeToSpend * 0.60, nonRemuneratedLiquid * 0.60));
        if (investable >= 200000) {
            const simCdt = calculateCDTReturns({ capital: investable, tasaEA: 9.5, plazoDias: 180 });
            candidates.push(buildNbaItem({
                id: 'nba_idle_cash_yield',
                pillar: 'networth',
                priority: 54,
                tone: 'calm',
                icon: 'award',
                badge: 'Capital ocioso',
                titleParts: [_ltTxt('Pon a rentar '), _ltMoney(investable), _ltTxt(' de excedente líquido')],
                bodyParts: [
                    _ltTxt('Ya superaste tu meta de emergencia y tienes liquidez sin rendimiento en cuentas operativas. Mover una fracción a una cuenta remunerada, CDT o bolsillo acelera tu patrimonio.')
                ],
                impactParts: [
                    _ltTxt('Genera aprox. +'),
                    _ltMoney(simCdt.rendimientoNeto),
                    _ltTxt(' netos en 180 días (ref. 9,5% E.A.)')
                ],
                actions: [
                    makeBtn('openCdtPortfolioFlow', [], 'Simular CDT', 'trending-up', 'primary'),
                    makeBtn('openPocketsFlow', [], 'Abonar a bolsillo', 'piggy', 'secondary')
                ]
            }));
        }
    } else {
        const laggingPocket = (financeData.pockets || [])
            .map(p => ({ raw: p, metrics: computePocketMetrics(p) }))
            .find(item => item.metrics.paceStatus?.cls === 'warn' && item.metrics.activeQuota > 0);

        if (laggingPocket) {
            const pName = stripLeadingEmoji(laggingPocket.raw.name || 'Meta de ahorro');
            candidates.push(buildNbaItem({
                id: `nba_pocket_pace_${laggingPocket.raw.id}`,
                pillar: 'networth',
                priority: 50,
                tone: 'calm',
                icon: 'piggy',
                badge: 'Meta atrasada',
                titleParts: [_ltTxt('Pon al día tu bolsillo '), _ltStrong(pName)],
                bodyParts: [
                    _ltTxt('Va por debajo del ritmo hacia su fecha objetivo (faltan '),
                    _ltMoney(laggingPocket.metrics.remaining),
                    _ltTxt('). Un abono de '),
                    _ltMoney(laggingPocket.metrics.activeQuota),
                    _ltTxt(' retoma la senda.')
                ],
                impactParts: [_ltTxt(`Cumple tu meta en ${laggingPocket.metrics.monthsLeft} ${pluralizeEs(laggingPocket.metrics.monthsLeft, 'mes', 'meses')}`)],
                actions: [
                    makeBtn('openPocketsFlow', [], 'Abrir bolsillos', 'piggy', 'primary'),
                    makeBtn('openQuickTxFlow', ['transfer'], 'Hacer aporte', 'plus', 'secondary')
                ]
            }));
        }
    }

    // 6. PRIORIDAD 6: Blindaje 4x1000 y Cuotas de Manejo Evitables (Peso 42)
    if (!hasAnyGmfConfiguredAccount()) {
        candidates.push(buildNbaItem({
            id: 'nba_gmf_setup',
            pillar: 'tax',
            priority: 42,
            tone: 'calm',
            icon: 'bank',
            badge: 'Optimización 4x1000',
            titleParts: [_ltTxt('Marca tu cuenta bancaria exenta del 4x1000')],
            bodyParts: [_ltTxt('Aún no has indicado cuál de tus cuentas tiene el beneficio de exención (hasta 350 UVT/mes). Configurarlo permite a Lumen avisarte antes de pagar impuestos innecesarios.')],
            impactParts: [_ltTxt('Ahorra $ 4.000 por cada $ 1.000.000 movido dentro del tope exento')],
            actions: [
                makeBtn('openAccountsOverviewFlow', [], 'Configurar cuentas', 'bank', 'primary'),
                makeBtn('openLumiPulseTopic', ['nba'], 'Consultar a Lumi', 'layers', 'secondary')
            ]
        }));
    }

    candidates.sort((a, b) => b.priority - a.priority);

    // Estado óptimo cuando los 4 pilares están sólidos y no hay alertas pendientes
    if (candidates.length === 0) {
        const gScore = healthInfo.scores?.global ?? 100;
        const mReserve = String(healthInfo.metrics?.monthsReserve ?? 0).replace('.', ',');
        const optimalItem = buildNbaItem({
            id: `nba_optimal_${evalMonthId}`,
            pillar: 'networth',
            priority: 20,
            tone: 'good',
            icon: 'check',
            badge: `Salud ${gScore}/100`,
            titleParts: [_ltTxt('Tus 4 pilares financieros están en zona saludable')],
            bodyParts: [
                _ltTxt(`Mantienes ${mReserve} meses de reserva, deuda bajo control y presupuesto calibrado. Sigue destinando tus excedentes a inversión o metas patrimoniales.`)
            ],
            impactParts: [_ltTxt('Patrimonio Neto actual: '), _ltMoney(healthInfo.metrics?.netWorth || snap.netWorth || 0)],
            actions: [
                makeBtn('openCdtPortfolioFlow', [], 'Explorar CDTs', 'trending-up', 'primary'),
                makeBtn('openMonthlyRecapModal', [], 'Ver resumen del mes', 'award', 'secondary')
            ]
        });
        candidates.push(optimalItem);
    }

    return {
        status: 'ready',
        evaluatedDate: todayStr,
        monthId: evalMonthId,
        primaryAction: candidates[0],
        secondaryActions: candidates.slice(1, 3),
        actionsList: candidates,
        healthSummary: healthInfo.isNeutral ? null : {
            globalScore: healthInfo.scores.global,
            scores: healthInfo.scores,
            monthsReserve: healthInfo.metrics.monthsReserve,
            debtBurden: healthInfo.metrics.debtBurden,
            margin: healthInfo.metrics.margin,
            goals: healthInfo.goals
        },
        calibrationSummary: calInfo.summary
    };
};

globalThis.roundCopStep = roundCopStep;
globalThis.evaluateCategoryHistoricalMedian = evaluateCategoryHistoricalMedian;
globalThis.evaluateBudgetMedianCalibration = evaluateBudgetMedianCalibration;
globalThis.applyBudgetMedianCalibration = applyBudgetMedianCalibration;
globalThis.evaluateNextBestAction = evaluateNextBestAction;

// J. Matriz Consolidada de Control Anual
const computeAnnualControlMatrix = (year) => {
    const incPtto = Array(12).fill(0), incReal = Array(12).fill(0);
    const expPtto = Array(12).fill(0), expReal = Array(12).fill(0);

    const buildRows = (type) => {
        const sortedCats = [...(financeData.categories[type] || [])].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
        return sortedCats.map(catObj => {
            const pttoArr = Array(12).fill(0), realArr = Array(12).fill(0);
            for (let m = 0; m < 12; m++) {
                const mId = `${year}-${String(m + 1).padStart(2, '0')}`;
                const lim = getCategoryLimitForMonth(catObj, m, year);
                pttoArr[m] = lim;

                const directReal = round2(financeData.transactions
                    .filter(t => {
                        if (t.isDeleted || (t.isSharedTrip && t.paidBy === 'companion') || (type === 'expense' && t.isTripIsolated) || getTxMonthId(t) !== mId || t.type !== type || t.category !== catObj.name || t.isAdjustment || !isTxClosed(t)) return false;
                        if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return false;
                        if (type === 'income' && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_'))) return false;
                        if (type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return false;
                        if (type === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return false;
                        return true;
                    })
                    .reduce((s, t) => s + round2(t.amount), 0));
                const realizedCxcInc = type === 'income' && typeof getTransferRealizedAllocations === 'function'
                    ? round2(financeData.transactions
                        .filter(t => !t.isDeleted && !t.isAdjustment && isTxClosed(t) && t.type === 'transfer' && getTxMonthId(t) === mId && round2(t.realizedIncomeAmt || 0) > 0)
                        .reduce((sum, t) => {
                            const catAlloc = getTransferRealizedAllocations(t)
                                .filter(a => a.category === catObj.name)
                                .reduce((sa, a) => round2(sa + round2(a.amount)), 0);
                            return round2(sum + catAlloc);
                        }, 0))
                    : 0;
                const baseReal = round2(directReal + realizedCxcInc);
                const refOffset = type === 'expense'
                    ? round2(financeData.transactions
                        .filter(t => !t.isDeleted && !t.isTripIsolated && getTxMonthId(t) === mId && t.type === 'income' && !t.isAdjustment && isTxClosed(t) && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name)
                        .reduce((s, t) => s + round2(t.amount), 0))
                    : 0;
                realArr[m] = Math.max(0, round2(baseReal - refOffset));

                if (type === 'income') {
                    incPtto[m] = round2(incPtto[m] + lim);
                    incReal[m] = round2(incReal[m] + realArr[m]);
                } else {
                    expPtto[m] = round2(expPtto[m] + lim);
                    expReal[m] = round2(expReal[m] + realArr[m]);
                }
            }
            return { name: catObj.name, pttoArr, realArr };
        });
    };

    const incRows = buildRows('income');
    const expRows = buildRows('expense');

    let totIncP = 0, totIncR = 0, totExpP = 0, totExpR = 0;
    for (let i = 0; i < 12; i++) {
        totIncP = round2(totIncP + incPtto[i]);
        totIncR = round2(totIncR + incReal[i]);
        totExpP = round2(totExpP + expPtto[i]);
        totExpR = round2(totExpR + expReal[i]);
    }

    return {
        incPtto, incReal, expPtto, expReal,
        incRows, expRows,
        totIncP, totIncR, totExpP, totExpR,
        totNetP: round2(totIncP - totExpP),
        totNetR: round2(totIncR - totExpR)
    };
};

// --- 11. ASESORES INTELIGENTES, COMPRA CONSCIENTE, CIERRE DE MES Y GASTOS HORMIGA ---

// M. Resumen / Cierre de Mes en Tarjetas Bento
const computeMonthlyRecapData = (targetMonthId = getMonthId(viewDate)) => {
    const flow = getMonthlyFlow(targetMonthId, false);
    const surplus = round2(flow.inc - flow.exp);
    const savingsRate = flow.inc > 0 ? round2((surplus / flow.inc) * 100) : 0;

    const [yStr, mStr] = targetMonthId.split('-');
    const year = parseInt(yStr, 10);
    const mIdx = parseInt(mStr, 10) - 1;

    const prevDate = new Date(year, mIdx - 1, 1);
    const prevFlow = getMonthlyFlow(getMonthId(prevDate), false);
    const expChangePct = prevFlow.exp > 0 ? round2(((flow.exp - prevFlow.exp) / prevFlow.exp) * 100) : 0;

    const catStats = (financeData.categories.expense || []).map(catObj => {
        const limit = getCategoryLimitForMonth(catObj, mIdx, year);
        const rawSpent = round2(
            financeData.transactions
                .filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && !(typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) && getTxMonthId(t) === targetMonthId && t.type === 'expense' && !t.isAdjustment && isTxClosed(t) && t.category === catObj.name)
                .reduce((s, t) => s + round2(t.amount), 0)
        );
        const refSpent = round2(
            financeData.transactions
                .filter(t => !t.isDeleted && !t.isTripIsolated && getTxMonthId(t) === targetMonthId && t.type === 'income' && !t.isAdjustment && isTxClosed(t) && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name)
                .reduce((s, t) => s + round2(t.amount), 0)
        );
        const spent = Math.max(0, round2(rawSpent - refSpent));
        const diff = limit > 0 ? round2(spent - limit) : 0;
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        return { name: stripLeadingEmoji(catObj.name), rawName: catObj.name, limit, spent, diff, pct };
    }).filter(c => c.spent > 0 || c.limit > 0);

    const bySpent = [...catStats].sort((a, b) => b.spent - a.spent);
    const byOver = [...catStats].filter(c => c.diff > 0).sort((a, b) => b.diff - a.diff);

    const topCategory = bySpent[0] || null;
    const mostOverBudget = byOver[0] || null;

    const pocketsList = (financeData.pockets || []).map(p => {
        const m = computePocketMetrics(p);
        return { id: p.id, name: stripLeadingEmoji(p.name), balance: m.balance, goal: m.goal, remaining: m.remaining };
    });

    return {
        monthId: targetMonthId,
        inc: flow.inc,
        exp: flow.exp,
        surplus,
        savingsRate,
        prevFlow,
        expChangePct,
        topCategory,
        mostOverBudget,
        pockets: pocketsList
    };
};

// N. Detector de Gastos Hormiga y Alzas Silenciosas en Suscripciones
const computeAntExpensesAndSubHikes = (targetMonthId = getMonthId(viewDate), smallTxThreshold = 35000) => {
    const threshold = Math.max(1000, round2(smallTxThreshold));
    const antTxs = financeData.transactions.filter(t =>
        !t.isDeleted &&
        !t.isTripIsolated &&
        !(t.isSharedTrip && t.paidBy === 'companion') &&
        getTxMonthId(t) === targetMonthId &&
        t.type === 'expense' &&
        !t.isAdjustment &&
        isTxClosed(t) &&
        !isTxFixedExpense(t) &&
        round2(t.amount) > 0 &&
        round2(t.amount) <= threshold
    );

    const totalAntSpend = round2(antTxs.reduce((s, t) => s + round2(t.amount), 0));
    const antCount = antTxs.length;
    const annualizedAntSpend = round2(totalAntSpend * 12);

    const grouped = {};
    antTxs.forEach(t => {
        const cleanDesc = stripLeadingEmoji(t.description || t.category || 'Gasto menor').trim();
        const key = cleanDesc.toLowerCase();
        if (!grouped[key]) {
            grouped[key] = { label: cleanDesc, category: stripLeadingEmoji(t.category || ''), count: 0, total: 0 };
        }
        grouped[key].count++;
        grouped[key].total = round2(grouped[key].total + round2(t.amount));
    });

    const topAntItems = Object.values(grouped)
        .sort((a, b) => b.total - a.total || b.count - a.count)
        .slice(0, 4);

    // Detectar suscripciones cuyo último cobro real superó el valor configurado o el cobro anterior
    const subHikes = [];
    (financeData.subscriptions || []).filter(s => s.status === 'active').forEach(sub => {
        const cleanSub = stripLeadingEmoji(sub.name).toLowerCase().trim();
        if (!cleanSub) return;
        const matchingTxs = financeData.transactions
            .filter(t => !t.isDeleted && t.type === 'expense' && !t.isAdjustment && isTxClosed(t) && stripLeadingEmoji(t.description || '').toLowerCase().includes(cleanSub))
            .sort((a, b) => b.id - a.id);

        if (matchingTxs.length > 0) {
            const latestAmt = round2(matchingTxs[0].amount);
            const refAmt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
            const prevAmt = matchingTxs.length > 1 ? round2(matchingTxs[1].amount) : refAmt;
            const baseline = Math.min(refAmt, prevAmt);

            if (latestAmt > baseline + 100 && baseline > 0) {
                const delta = round2(latestAmt - baseline);
                const pctIncrease = round2((delta / baseline) * 100);
                subHikes.push({
                    id: sub.id,
                    name: stripLeadingEmoji(sub.name),
                    expectedAmt: baseline,
                    chargedAmt: latestAmt,
                    delta,
                    pctIncrease
                });
            }
        }
    });

    return {
        threshold,
        totalAntSpend,
        antCount,
        annualizedAntSpend,
        topAntItems,
        subHikes
    };
};

// N2. Control Real de Fugas y Gastos Hormiga (Este mes / Prom. 90 días — 100% basado en registros)
const evaluateExpenseLeaks90d = (options = {}) => {
    const emptySnapshot = () => ({
        totalMonthly: 0,
        annualProjection: 0,
        avoidableBankTotal: 0,
        avoidableBankAnnual: 0,
        avoidableLabels: [],
        items: [],
        antCount: 0,
        antTotalRaw: 0,
        antMonthly: 0,
        topAntItems: [],
        debtImpact: null
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.transactions)) {
        return {
            status: 'locked',
            threshold: 35000,
            monthsDivisor: 1,
            recommendedMode: 'month',
            month: emptySnapshot(),
            avg90d: emptySnapshot(),
            relevantSubHikes: []
        };
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refRaw = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime())) ? opts.refDate : currentDate;
    const microThreshold = Math.max(5000, round2(opts.smallTxThreshold || opts.microThreshold || 35000));
    const currentRealMonthId = getMonthId(refRaw);
    const evalMonthId = opts.monthId ? String(opts.monthId) : currentRealMonthId;
    const isCurrentOrFutureMonth = evalMonthId >= currentRealMonthId;

    const todayStart = new Date(refRaw.getFullYear(), refRaw.getMonth(), refRaw.getDate(), 0, 0, 0, 0);
    const todayEnd = new Date(refRaw.getFullYear(), refRaw.getMonth(), refRaw.getDate(), 23, 59, 59, 999);
    const windowStartMs = new Date(todayStart.getFullYear(), todayStart.getMonth(), todayStart.getDate() - 89, 0, 0, 0, 0).getTime();
    const endMs = todayEnd.getTime();

    let earliestClosedMs = Infinity;
    financeData.transactions.forEach(t => {
        if (!t || t.isDeleted || t.isAdjustment || !isTxClosed(t)) return;
        const ms = getTxEffectiveDateObj(t, refRaw).getTime();
        if (ms <= endMs && ms < earliestClosedMs) earliestClosedMs = ms;
    });

    const activeSpanDays = Number.isFinite(earliestClosedMs)
        ? Math.max(1, Math.min(90, Math.floor((endMs - earliestClosedMs) / 86400000) + 1))
        : 30;
    const monthsDivisor = Math.max(1, Math.min(3, round2(Math.max(30, activeSpanDays) / 30)));

    const currSnap = computeBalancesUpTo(evalMonthId);
    const gmfRegex = /\b(4x1000|4\s*x\s*1000|gmf)\b/i;
    const mgmtRegex = /\b(cuota\s*de\s*manejo|comisi[oó]n\s*bancaria|cobro\s*manejo|administraci[oó]n\s*tarjeta)\b/i;
    const intRegex = /^intereses\b|\b(inter[eé]s\s*de\s*mora|intereses\s*corrientes|intereses\s*rotativo|intereses\s*tarjeta|intereses\s*tc)\b/i;

    const createBucket = () => ({
        gmfSum: 0,
        gmfAccs: new Set(),
        mgmtRecordedSum: 0,
        mgmtAccIds: new Set(),
        mgmtNames: new Set(),
        antSum: 0,
        antCount: 0,
        antGrouped: {}
    });

    const bMonth = createBucket();
    const b90d = createBucket();

    const feedBucket = (b, t, amt, cleanDesc, combinedText, accObj, accLabel) => {
        if (t.isGmfTax || gmfRegex.test(combinedText)) {
            b.gmfSum = round2(b.gmfSum + amt);
            b.gmfAccs.add(accLabel);
            return;
        }
        if (t.isAccountMgmtFee || mgmtRegex.test(combinedText)) {
            b.mgmtRecordedSum = round2(b.mgmtRecordedSum + amt);
            const refAccId = String(t.mgmtFeeAccountId || t.account || '');
            if (refAccId) b.mgmtAccIds.add(refAccId);
            b.mgmtNames.add(accLabel);
            return;
        }
        if (t.isInterestCharge || intRegex.test(cleanDesc)) {
            return;
        }
        if (!isTxFixedExpense(t) && amt <= microThreshold) {
            b.antSum = round2(b.antSum + amt);
            b.antCount += 1;
            const label = cleanDesc || stripLeadingEmoji(t.category || 'Compra menor') || 'Compra menor';
            const key = label.toLowerCase();
            if (!b.antGrouped[key]) {
                b.antGrouped[key] = { label, count: 0, total: 0 };
            }
            b.antGrouped[key].count += 1;
            b.antGrouped[key].total = round2(b.antGrouped[key].total + amt);
        }
    };

    financeData.transactions.forEach(t => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || t.isCxcWriteOff) return;
        if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        if (String(t.account || '').startsWith('CxC_')) return;
        if (t.type !== 'expense' || !isTxClosed(t)) return;

        const amt = round2(t.amount || 0);
        if (amt <= 0) return;

        const txMId = getTxMonthId(t);
        const txMs = getTxEffectiveDateObj(t, refRaw).getTime();
        const inEvalMonth = txMId === evalMonthId;
        const in90d = txMs >= windowStartMs && txMs <= endMs;
        if (!inEvalMonth && !in90d) return;

        const cleanDesc = stripLeadingEmoji(t.description || '').trim();
        const combinedText = `${stripLeadingEmoji(t.category || '')} ${stripLeadingEmoji(t.subcategory || '')} ${cleanDesc}`;
        const accObj = getAccountObj(t.account);
        const accLabel = stripLeadingEmoji(accObj?.name || 'Cuenta');

        if (inEvalMonth) feedBucket(bMonth, t, amt, cleanDesc, combinedText, accObj, accLabel);
        if (in90d) feedBucket(b90d, t, amt, cleanDesc, combinedText, accObj, accLabel);
    });

    const collectPendingMgmtFees = (recordedAccIds, targetNamesSet, includeUncharged) => {
        if (!includeUncharged) return 0;
        let extraMgmt = 0;
        (financeData.customAccounts || []).forEach(acc => {
            if (!acc || recordedAccIds.has(String(acc.id))) return;
            if (typeof isAccountMgmtFeeEligible === 'function' && isAccountMgmtFeeEligible(acc) && acc.hasMgmtFee) {
                const st = evaluateAccountMgmtFeeCycle(acc, evalMonthId, currSnap, refRaw);
                if (st.enabled && !st.waived && st.status === 'pending' && st.amount > 0) {
                    extraMgmt = round2(extraMgmt + st.amount);
                    targetNamesSet.add(stripLeadingEmoji(acc.name || 'Cuenta'));
                }
            } else if (acc.category === 'credit_card' && acc.hasMgmtFee && round2(acc.mgmtFee || 0) > 0) {
                const debt = Math.max(0, round2(currSnap.bals?.[acc.id] || 0));
                const est = calculateCardMinPaymentEstimate(acc, debt, refRaw);
                if ((est.mgmtFeeAmt || 0) > 0 && est.mgmtFeeStatus !== 'waived') {
                    extraMgmt = round2(extraMgmt + round2(est.mgmtFeeAmt));
                    targetNamesSet.add(stripLeadingEmoji(acc.name || 'Tarjeta'));
                }
            }
        });
        return extraMgmt;
    };

    const computeBankDebtImpact = (avoidableAmt) => {
        if (avoidableAmt < 10000 || typeof computeDebtPlannerSimulation !== 'function') return null;
        const baseSim = computeDebtPlannerSimulation({
            monthId: evalMonthId,
            strategy: 'avalanche',
            extraMonthly: 0,
            primaMode: 'both'
        });
        if (!baseSim.activeDebts || baseSim.activeDebts.length === 0 || !baseSim.optRes) return null;
        const accelSim = computeDebtPlannerSimulation({
            monthId: evalMonthId,
            strategy: 'avalanche',
            extraMonthly: avoidableAmt,
            primaMode: 'both'
        });
        if (!accelSim.optRes || accelSim.optRes.isUnpayable) return null;
        const rescuesUnpayable = !!baseSim.optRes.isUnpayable;
        const monthsCut = rescuesUnpayable ? 0 : Math.max(0, baseSim.optRes.months - accelSim.optRes.months);
        const extraInterestSaved = rescuesUnpayable ? 0 : Math.max(0, round2(baseSim.optRes.interest - accelSim.optRes.interest));
        if (!rescuesUnpayable && monthsCut <= 0 && extraInterestSaved < 10000) return null;
        return {
            monthlyInjected: avoidableAmt,
            rescuesUnpayable,
            monthsCut,
            extraInterestSaved,
            freedomDateStr: `${getShortMonthLabel(accelSim.optRes.freedomDate)} ${accelSim.optRes.freedomDate.getFullYear()}`
        };
    };

    const buildSnapshot = (b, divisor, includePendingMgmt, periodSuffix) => {
        const unchargedMgmt = collectPendingMgmtFees(b.mgmtAccIds, b.mgmtNames, includePendingMgmt);
        const mgmtVal = round2((b.mgmtRecordedSum / divisor) + unchargedMgmt);
        const gmfVal = round2(b.gmfSum / divisor);
        const antVal = round2(b.antSum / divisor);

        const items = [];
        const avoidableLabels = [];

        if (mgmtVal > 0) {
            const namesArr = Array.from(b.mgmtNames).slice(0, 2);
            items.push({
                id: 'mgmt',
                kind: 'bank_avoidable',
                badge: 'Evitable',
                title: 'Cuotas de manejo',
                subtitle: namesArr.length > 0 ? namesArr.join(', ') : 'Productos con cobro activo',
                amount: mgmtVal
            });
            avoidableLabels.push('cuotas de manejo');
        }

        if (gmfVal > 0) {
            const accsArr = Array.from(b.gmfAccs).slice(0, 2);
            items.push({
                id: 'gmf',
                kind: 'bank_avoidable',
                badge: 'Evitable',
                title: '4x1000 (GMF)',
                subtitle: accsArr.length > 0 ? `Cobrado en ${accsArr.join(', ')}` : 'Impuesto a salidas bancarias',
                amount: gmfVal
            });
            avoidableLabels.push('4x1000');
        }

        if (antVal > 0) {
            const countTxt = b.antCount === 1 ? '1 compra pequeña' : `${b.antCount} compras pequeñas`;
            items.push({
                id: 'ant',
                kind: 'ant',
                badge: '',
                title: `Gastos hormiga (≤ ${formatCompact(microThreshold)})`,
                subtitle: `${countTxt} ${periodSuffix}`,
                amount: antVal
            });
        }

        items.sort((a, bItem) => bItem.amount - a.amount);

        const totalMonthly = round2(mgmtVal + gmfVal + antVal);
        const avoidableBankTotal = round2(mgmtVal + gmfVal);
        const topAntItems = Object.values(b.antGrouped)
            .sort((a, bItem) => bItem.total - a.total || bItem.count - a.count)
            .slice(0, 4);

        return {
            totalMonthly,
            annualProjection: round2(totalMonthly * 12),
            avoidableBankTotal,
            avoidableBankAnnual: round2(avoidableBankTotal * 12),
            avoidableLabels,
            items,
            antCount: b.antCount,
            antTotalRaw: b.antSum,
            antMonthly: antVal,
            topAntItems,
            debtImpact: computeBankDebtImpact(avoidableBankTotal)
        };
    };

    const monthSnap = buildSnapshot(bMonth, 1, isCurrentOrFutureMonth, 'este mes');
    const avg90dSnap = buildSnapshot(b90d, monthsDivisor, true, 'en los últimos 90 días');

    // Alzas realmente relevantes en recurrentes (descarta ruido menor a $5.000 o menor a 10%)
    const rawAntInfo = computeAntExpensesAndSubHikes(evalMonthId, microThreshold);
    const relevantSubHikes = (rawAntInfo.subHikes || [])
        .filter(h => round2(h.delta || 0) >= 5000 && round2(h.pctIncrease || 0) >= 10)
        .sort((a, b) => b.delta - a.delta);

    const recommendedMode = (monthSnap.antCount === 0 && monthSnap.totalMonthly <= monthSnap.avoidableBankTotal && avg90dSnap.antCount > 0)
        ? '90d'
        : 'month';

    return {
        status: (monthSnap.totalMonthly > 0 || avg90dSnap.totalMonthly > 0 || relevantSubHikes.length > 0) ? 'ready' : 'clean',
        threshold: microThreshold,
        monthsDivisor,
        recommendedMode,
        month: monthSnap,
        avg90d: avg90dSnap,
        relevantSubHikes
    };
};
globalThis.evaluateExpenseLeaks90d = evaluateExpenseLeaks90d;

const calculateFinancialHealth = (monthId, snap) => {
    const goals = financeData.healthGoals || { margin: 15, liquidity: 3, debt: 30, networth: 10 };
    const activeMode = typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'expert';
    const activePillars = activeMode === 'essential'
        ? ['flow', 'liquidity']
        : (activeMode === 'intermediate' ? ['flow', 'liquidity', 'debt'] : ['flow', 'liquidity', 'debt', 'networth']);
    const activePillarsCount = activePillars.length;
    const flow = getMonthlyFlow(monthId, false);

    const cdtCapitalActive = snap.cdtTotal !== undefined
        ? round2(snap.cdtTotal || 0)
        : (typeof getCDTPortfolioInsights === 'function' ? round2(getCDTPortfolioInsights(currentDate).capitalTotal || 0) : 0);
    // Patrimonio Total: Incluye CxC_ y CDTs activos para visión realista de riqueza a largo plazo
    const totalAssets = round2(snap.assetsTotal + snap.cxcTotal + snap.fixedAssetsTotal + snap.allPocketsTotal + cdtCapitalActive);

    if (flow.inc === 0 && flow.exp === 0 && snap.assetsTotal === 0 && snap.liabilitiesTotal === 0 && snap.pocketsTotal === 0 && snap.fixedAssetsTotal === 0 && cdtCapitalActive === 0) {
        return {
            isNeutral: true,
            mode: activeMode,
            activePillars,
            activePillarsCount,
            scores: { flow: 0, liquidity: 0, debt: 0, networth: 0, global: 0 },
            metrics: { margin: 0, monthsReserve: 0, daysReserve: 0, debtBurden: 0, netWorth: 0 },
            goals
        };
    }

    // Liquidez Inmediata: Excluye CxC_ (solo activos líquidos reales y bolsillos)
    const liquidAssets = round2(snap.assetsTotal + snap.allPocketsTotal);
    const monthlyDebtPayments = getCommittedMonthlyDebtQuotas(snap);

    // Proyección inteligente de gasto (Denominador Híbrido Realista)
    let totalBudget = 0;
    const [evalYear, evalMonth] = monthId.split('-').map(Number);
    const evalMonthIdx = evalMonth - 1;

    if (financeData.categories && financeData.categories.expense) {
        financeData.categories.expense.forEach(c => { totalBudget = round2(totalBudget + getCategoryLimitForMonth(c, evalMonthIdx, evalYear)); });
    }

    const regularTrans = financeData.transactions.filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_') && t.type === 'expense' && !t.isAdjustment && isTxClosed(t));
    const regularRefunds = financeData.transactions.filter(t => !t.isDeleted && !t.isTripIsolated && t.type === 'income' && !t.isAdjustment && isTxClosed(t) && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t));
    const monthsCount = new Set(regularTrans.map(t => getTxMonthId(t))).size || 1;
    const netHistExp = Math.max(0, round2(
        regularTrans.reduce((s, t) => round2(s + round2(t.amount)), 0) -
        regularRefunds.reduce((s, t) => round2(s + round2(t.amount)), 0)
    ));
    const avgExpense = round2(netHistExp / monthsCount);

    // Híbrido: el mayor entre lo comprometido (presupuesto + deudas), promedio histórico, o ejecución real del mes
    const committedOutflow = round2(totalBudget + monthlyDebtPayments);
    let effectiveExp = Math.max(committedOutflow, round2(avgExpense + monthlyDebtPayments), round2(flow.exp + monthlyDebtPayments));

    const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
    const salNetEst = (salCfg && Number(salCfg.basicSalary) > 0)
        ? round2(calculateLaborMetrics(salCfg, currentDate).grossNet || salCfg.basicSalary)
        : 0;

    if (effectiveExp === 0) {
        effectiveExp = salNetEst > 0 ? round2(salNetEst * 0.5) : 1000000;
    }

    const monthsReserve = round2(liquidAssets / effectiveExp);
    const daysReserve = Math.floor(monthsReserve * 30);

    let scoreLiq = 0;
    if (monthsReserve >= goals.liquidity) scoreLiq = 100;
    else scoreLiq = Math.max(0, Math.round((monthsReserve / goals.liquidity) * 100));

    // Proyección inteligente de Ingresos (para evitar el falso 100% a inicio de mes)
    let effectiveInc = flow.inc;
    if (effectiveInc === 0) {
        let totalIncBudget = 0;
        if (financeData.categories && financeData.categories.income) {
            financeData.categories.income.forEach(c => { totalIncBudget = round2(totalIncBudget + getCategoryLimitForMonth(c, evalMonthIdx, evalYear)); });
        }
        effectiveInc = totalIncBudget > 0 ? totalIncBudget : salNetEst;
    }

    // Recálculo del Flujo de Caja con datos efectivos
    let realMargin = 0;
    let realScoreFlow = 0;
    if (effectiveInc > 0) {
        realMargin = round2(((effectiveInc - effectiveExp) / effectiveInc) * 100);
        if (realMargin >= goals.margin) realScoreFlow = 100;
        else if (realMargin < 0) realScoreFlow = 0;
        else realScoreFlow = Math.max(0, Math.round((realMargin / goals.margin) * 100));
    }

    let debtBurden = 0, scoreDebt = 100;

    // La deuda se mide contra tu ingreso efectivo (real o proyectado)
    if (effectiveInc > 0) {
        debtBurden = round2((monthlyDebtPayments / effectiveInc) * 100);
        if (debtBurden <= goals.debt) scoreDebt = 100;
        else if (debtBurden >= 60) scoreDebt = 0;
        else scoreDebt = Math.max(0, 100 - Math.round(((debtBurden - goals.debt) / (60 - goals.debt)) * 100));
    } else if (monthlyDebtPayments > 0) {
        scoreDebt = 0;
    }

    let scoreNw = 0;
    if (totalAssets > 0) {
        const liabilityRatio = (snap.liabilitiesTotal / totalAssets) * 100;
        if (liabilityRatio === 0) scoreNw = 100;
        else if (liabilityRatio >= 100) scoreNw = 0;
        else scoreNw = Math.max(0, 100 - Math.round(liabilityRatio));
    } else if (snap.liabilitiesTotal > 0) {
        scoreNw = 0;
    }

    const pillarScoreMap = {
        flow: realScoreFlow,
        liquidity: scoreLiq,
        debt: scoreDebt,
        networth: scoreNw
    };
    const globalScore = Math.round(
        activePillars.reduce((sum, key) => sum + (pillarScoreMap[key] || 0), 0) / activePillarsCount
    );

    return {
        isNeutral: false,
        mode: activeMode,
        activePillars,
        activePillarsCount,
        scores: { flow: realScoreFlow, liquidity: scoreLiq, debt: scoreDebt, networth: scoreNw, global: globalScore },
        metrics: {
            margin: realMargin,
            monthsReserve,
            daysReserve,
            debtBurden,
            netWorth: snap.netWorth,
            effectiveExp,
            effectiveInc,
            monthlyDebtPayments,
            totalAssets,
            totalLiabilities: snap.liabilitiesTotal
        },
        goals
    };
};

const calculateBudgetVariance = (type, realAmount, budgetedAmount) => {
    const real = round2(realAmount || 0);
    const budget = round2(budgetedAmount || 0);
    if (budget <= 0 || type === 'transfer') {
        return { hasBudget: false, diff: 0, pct: 0, isFavorable: true };
    }

    const diff = round2(real - budget);
    const pct = round2(((real - budget) / budget) * 100);
    const isFavorable = type === 'income' ? (real >= budget) : (real <= budget);

    return { hasBudget: true, diff, pct, isFavorable };
};

const evaluateUnusualExpense = (categoryName, amountCop, excludeTxId = null, options = {}) => {
    if (typeof evaluateUnusualExpense90d === 'function') {
        return evaluateUnusualExpense90d({
            categoryName,
            amountCop,
            excludeTxId,
            ...(options && typeof options === 'object' ? options : {})
        });
    }
    return { isUnusual: false, severity: 'none', avg: 0, median: 0, q1: 0, q3: 0, iqr: 0, upperFence: 0, ratio: 0, sampleCount: 0, windowDays: 90, matchScope: 'none' };
};



const suggestPerceptionBaselineDefaults = (monthId = null) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return { declaredIncome: 0, declaredExpenses: 0, declaredDiscretionary: 0, declaredSavings: 0 };
    }
    const refDt = (typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date();
    const evalMId = monthId || (typeof getMonthId === 'function' ? getMonthId(refDt) : '2026-12');
    const parts = String(evalMId).split('-').map(Number);
    const yr = parts[0] || refDt.getFullYear();
    const mIdx = Math.max(0, (parts[1] || (refDt.getMonth() + 1)) - 1);

    let estIncome = 0;
    try {
        const rawSal = typeof localStorage !== 'undefined' ? localStorage.getItem('myFinancesSalary') : null;
        const salCfg = rawSal ? (typeof safeJsonParse === 'function' ? safeJsonParse(rawSal, null) : JSON.parse(rawSal)) : null;
        if (salCfg && Number(salCfg.basicSalary) > 0) {
            const metrics = typeof calculateLaborMetrics === 'function' ? calculateLaborMetrics(salCfg, refDt) : null;
            estIncome = round2(metrics?.grossNet || salCfg.basicSalary || 0);
        }
    } catch (_) {}

    if (estIncome <= 0 && Array.isArray(financeData.categories?.income) && typeof getCategoryLimitForMonth === 'function') {
        financeData.categories.income.forEach((c) => {
            if (c && !c.isArchived) estIncome = round2(estIncome + getCategoryLimitForMonth(c, mIdx, yr));
        });
    }
    if (estIncome <= 0 && typeof getMonthlyFlow === 'function') {
        const fl = getMonthlyFlow(evalMId, false);
        estIncome = round2(fl?.inc || 0);
    }

    let estExpenses = 0;
    let estDiscretionary = 0;
    const discCatRe = /\b(entretenimiento|compras|restaurantes?|antojos?|ocio|salidas|domicilios?|gustos)\b/i;
    if (Array.isArray(financeData.categories?.expense) && typeof getCategoryLimitForMonth === 'function') {
        financeData.categories.expense.forEach((c) => {
            if (!c || c.isArchived) return;
            const lim = round2(getCategoryLimitForMonth(c, mIdx, yr) || 0);
            estExpenses = round2(estExpenses + lim);
            const cleanN = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(c.name || '') : String(c.name || '');
            if (!c.isFixed && discCatRe.test(cleanN)) {
                estDiscretionary = round2(estDiscretionary + lim);
            }
        });
    }
    if (estExpenses <= 0 && Number(financeData.monthlyBudget) > 0) {
        estExpenses = round2(Number(financeData.monthlyBudget));
    }
    if (estExpenses <= 0 && estIncome > 0) {
        estExpenses = round2(estIncome * 0.8);
    }
    if (estDiscretionary <= 0 && estExpenses > 0) {
        estDiscretionary = round2(estExpenses * 0.22);
    }
    const estSavings = Math.max(0, round2(estIncome - estExpenses));

    return {
        declaredIncome: estIncome,
        declaredExpenses: estExpenses,
        declaredDiscretionary: estDiscretionary,
        declaredSavings: estSavings
    };
};

const computeMonthlyInvisibleFriction = (options = {}) => {
    const emptyFriction = (status = 'empty') => ({
        status,
        gmfAmount: 0,
        mgmtAmount: 0,
        mgmtPendingAmount: 0,
        insuranceAmount: 0,
        interestAmount: 0,
        totalMonthly: 0,
        totalAnnualized: 0,
        dominantKey: 'none',
        recommendedJump: 'gmf_calc',
        recommendedLabel: 'Revisar 4\u00d71000 y manejo',
        items: []
    });

    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return emptyFriction('locked');
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refRaw = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime()))
        ? opts.refDate
        : ((typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date());
    const curRealMId = typeof getMonthId === 'function' ? getMonthId(refRaw) : '2026-12';
    const evalMonthId = opts.monthId ? String(opts.monthId) : curRealMId;
    const snap = opts.snap || (typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(evalMonthId) : { bals: {} });

    let gmfAmount = 0;
    let mgmtPaid = 0;
    let mgmtPending = 0;
    let insuranceAmount = 0;
    let interestAmount = 0;

    const recordedMgmtAccs = new Set();
    const recordedInsAccs = new Set();
    const recordedIntAccs = new Set();

    const gmfRegex = /\b(4x1000|4\s*x\s*1000|gmf)\b/i;
    const mgmtRegex = /\b(cuota\s*de\s*manejo|comisi[o\u00f3]n\s*bancaria|cobro\s*manejo|administraci[o\u00f3]n\s*tarjeta)\b/i;
    const insRegex = /\b(seguro\s*(de\s*)?(vida\s*)?deudor(es)?|seguro\s*tarjeta|seguro\s*cr[e\u00e9]dito)\b/i;
    const intRegex = /^intereses\b|\b(inter[e\u00e9]s\s*de\s*mora|intereses\s*corrientes|intereses\s*rotativo|intereses\s*tarjeta|intereses\s*tc|intereses\s*cr[e\u00e9]dito)\b/i;

    const txs = Array.isArray(financeData.transactions) ? financeData.transactions : [];
    txs.forEach((t) => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || t.isCxcWriteOff) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        if (typeof isTxClosed === 'function' && !isTxClosed(t)) return;
        if (typeof getTxMonthId === 'function' && getTxMonthId(t) !== evalMonthId) return;

        if (t.type === 'expense') {
            if (String(t.account || '').startsWith('CxC_')) return;
            const amt = round2(t.amount || 0);
            if (amt <= 0) return;
            const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
            const cleanDesc = stripFn(t.description || '').trim();
            const combined = `${stripFn(t.category || '')} ${stripFn(t.subcategory || '')} ${cleanDesc}`;

            if (t.isGmfTax || gmfRegex.test(combined)) {
                gmfAmount = round2(gmfAmount + amt);
                return;
            }
            if (t.isAccountMgmtFee || mgmtRegex.test(combined)) {
                mgmtPaid = round2(mgmtPaid + amt);
                const refAcc = String(t.mgmtFeeAccountId || t.account || '');
                if (refAcc) recordedMgmtAccs.add(refAcc);
                return;
            }
            if (t.isDebtInsurance || insRegex.test(combined)) {
                insuranceAmount = round2(insuranceAmount + amt);
                if (t.account) recordedInsAccs.add(String(t.account));
                return;
            }
            if (t.isInterestCharge || intRegex.test(cleanDesc) || intRegex.test(combined)) {
                interestAmount = round2(interestAmount + amt);
                if (t.account) recordedIntAccs.add(String(t.account));
            }
        } else if (t.type === 'transfer' && t.toAccount) {
            const intPart = round2(Number(t.interestPaid || t.interestComponent || 0));
            const insPart = round2(Number(t.insurancePaid || t.insuranceComponent || 0));
            if (intPart > 0 && !recordedIntAccs.has(String(t.toAccount))) {
                interestAmount = round2(interestAmount + intPart);
                recordedIntAccs.add(String(t.toAccount));
            }
            if (insPart > 0 && !recordedInsAccs.has(String(t.toAccount))) {
                insuranceAmount = round2(insuranceAmount + insPart);
                recordedInsAccs.add(String(t.toAccount));
            }
        }
    });

    if (evalMonthId >= curRealMId && Array.isArray(financeData.customAccounts)) {
        financeData.customAccounts.forEach((acc) => {
            if (!acc || acc.isArchived) return;
            const accId = String(acc.id || '');
            if (!recordedMgmtAccs.has(accId) && typeof isAccountMgmtFeeEligible === 'function' && isAccountMgmtFeeEligible(acc) && acc.hasMgmtFee && typeof evaluateAccountMgmtFeeCycle === 'function') {
                const st = evaluateAccountMgmtFeeCycle(acc, evalMonthId, snap, refRaw);
                if (st && st.enabled && !st.waived && st.status === 'pending' && round2(st.amount || 0) > 0) {
                    mgmtPending = round2(mgmtPending + round2(st.amount));
                }
            }
            if (acc.category === 'credit_card' && typeof calculateCardMinPaymentEstimate === 'function') {
                const debt = Math.max(0, round2(snap?.bals?.[acc.id] || 0));
                const est = calculateCardMinPaymentEstimate(acc, debt, refRaw);
                if (est) {
                    if (!recordedMgmtAccs.has(accId) && round2(est.mgmtFeeAmt || 0) > 0 && est.mgmtFeeStatus !== 'waived') {
                        mgmtPending = round2(mgmtPending + round2(est.mgmtFeeAmt));
                    }
                    if (!recordedInsAccs.has(accId) && debt > 0 && round2(est.insuranceAmt || 0) > 0) {
                        insuranceAmount = round2(insuranceAmount + round2(est.insuranceAmt));
                    }
                    if (!recordedIntAccs.has(accId) && debt > 0) {
                        const cardInt = round2((est.deferredInterest || 0) + (est.initialInterestApplied || 0));
                        if (cardInt > 0) interestAmount = round2(interestAmount + cardInt);
                    }
                }
            }
        });
    }

    const mgmtAmount = round2(mgmtPaid + mgmtPending);
    const totalMonthly = round2(gmfAmount + mgmtAmount + insuranceAmount + interestAmount);
    const totalAnnualized = round2(totalMonthly * 12);

    const items = [
        { key: 'interest', label: 'Intereses', amount: interestAmount, jump: 'cards' },
        { key: 'mgmt', label: 'Cuotas de manejo', amount: mgmtAmount, pending: mgmtPending, jump: 'cards' },
        { key: 'gmf', label: '4\u00d71000 (GMF)', amount: gmfAmount, jump: 'gmf_calc' },
        { key: 'insurance', label: 'Seguros deuda', amount: insuranceAmount, jump: 'debts' }
    ].filter((x) => x.amount > 0).sort((a, b) => b.amount - a.amount);

    const top = items[0] || null;
    let recommendedJump = 'gmf_calc';
    let recommendedLabel = 'Optimizar 4\u00d71000';
    if (top) {
        recommendedJump = top.jump;
        if (top.key === 'interest') recommendedLabel = 'Reducir intereses en tarjetas';
        else if (top.key === 'mgmt') recommendedLabel = 'Revisar exoneraci\u00f3n de manejo';
        else if (top.key === 'insurance') recommendedLabel = 'Revisar seguros de cr\u00e9dito';
    }

    return {
        status: totalMonthly > 0 ? 'detected' : 'clean',
        gmfAmount,
        mgmtAmount,
        mgmtPendingAmount: mgmtPending,
        insuranceAmount,
        interestAmount,
        totalMonthly,
        totalAnnualized,
        dominantKey: top ? top.key : 'none',
        recommendedJump,
        recommendedLabel,
        items
    };
};

const evaluatePerceptionVsReality = (options = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return { status: 'locked', rows: [], invisibleFriction: null };
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refRaw = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime()))
        ? opts.refDate
        : ((typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date());
    const curRealMId = typeof getMonthId === 'function' ? getMonthId(refRaw) : '2026-12';
    const evalMonthId = opts.monthId ? String(opts.monthId) : curRealMId;
    const snap = opts.snap || (typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(evalMonthId) : { bals: {} });

    const invisibleFriction = computeMonthlyInvisibleFriction({ monthId: evalMonthId, snap, refDate: refRaw });
    const base = opts.baselineOverride || financeData.diagnosticBaseline || null;
    const hasBaseline = Boolean(
        base &&
        typeof base === 'object' &&
        (Number(base.declaredIncome) > 0 || Number(base.declaredExpenses) > 0 || Number(base.declaredDiscretionary) > 0 || Number(base.declaredSavings) > 0)
    );

    const flow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(evalMonthId, false) : { inc: 0, exp: 0, net: 0 };
    const actualIncome = round2(flow?.inc || 0);
    const actualExpenses = round2(flow?.exp || 0);
    const actualSavings = round2(actualIncome - actualExpenses);

    const deliveryRe = /\b(rappi|didi\s*food|uber\s*eats|ifood|domicilio|domicilios|comida\s*r[a\u00e1]pida|hamburguesa|pizza|sushi|mcdonald|kfc|frisby|el\s*corral|starbucks|juan\s*valdez|tostao|crepes|cine)\b/i;
    const discCatRe = /\b(entretenimiento|compras|restaurantes?|antojos?|ocio|salidas|domicilios?|gustos|bar|licor)\b/i;
    const essentialExcludeRe = /\b(mercado|supermercado|plaza|fruver|d1\b|ara\b|alkosto|exito|\u00e9xito|jumbo|carulla|olimpica|ol\u00edmpica|makro|pricesmart|arriendo|servicios|salud|droguer[i\u00ed]a|farmacia|educaci[o\u00f3]n|impuesto|4x1000|gmf|cuota\s*de\s*manejo|seguro)\b/i;

    let actualDiscretionary = 0;
    let pocketTransfersNet = 0;
    let activeExpenseCount = 0;

    const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
    const txs = Array.isArray(financeData.transactions) ? financeData.transactions : [];
    txs.forEach((t) => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || t.isCxcWriteOff) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        if (typeof isTxClosed === 'function' && !isTxClosed(t)) return;
        if (typeof getTxMonthId === 'function' && getTxMonthId(t) !== evalMonthId) return;

        if (t.type === 'expense' && !String(t.account || '').startsWith('CxC_')) {
            const amt = round2(t.amount || 0);
            if (amt <= 0) return;
            activeExpenseCount += 1;
            if (t.isGmfTax || t.isAccountMgmtFee || t.isInterestCharge || t.isDebtInsurance) return;
            if (typeof isTxFixedExpense === 'function' && isTxFixedExpense(t)) return;

            const cleanCat = stripFn(t.category || '');
            const cleanSub = stripFn(t.subcategory || '');
            const cleanDesc = stripFn(t.description || '');
            const combined = `${cleanCat} ${cleanSub} ${cleanDesc}`;
            if (essentialExcludeRe.test(combined)) return;

            if (discCatRe.test(cleanCat) || discCatRe.test(cleanSub) || deliveryRe.test(combined) || amt <= 35000) {
                actualDiscretionary = round2(actualDiscretionary + amt);
            }
        } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory) {
            const rCat = stripFn(t.refundCategory || '');
            if (discCatRe.test(rCat)) {
                actualDiscretionary = Math.max(0, round2(actualDiscretionary - round2(t.amount || 0)));
            }
        } else if (t.type === 'transfer' && typeof getAccountObj === 'function') {
            const fromObj = getAccountObj(t.account);
            const toObj = getAccountObj(t.toAccount);
            const amt = round2(t.amount || 0);
            if (toObj?.category === 'pocket' && fromObj?.category !== 'pocket') {
                pocketTransfersNet = round2(pocketTransfersNet + amt);
            } else if (fromObj?.category === 'pocket' && toObj?.category !== 'pocket') {
                pocketTransfersNet = round2(pocketTransfersNet - amt);
            }
        }
    });

    const isCurrentMonth = evalMonthId === curRealMId;
    const dayOfMonth = isCurrentMonth ? refRaw.getDate() : 30;
    const isEarlyMonth = isCurrentMonth && dayOfMonth < 12;

    if (!hasBaseline) {
        return {
            status: 'needs_baseline',
            monthId: evalMonthId,
            isCurrentMonth,
            isEarlyMonth,
            dayOfMonth,
            activeExpenseCount,
            actuals: {
                income: actualIncome,
                expenses: actualExpenses,
                discretionary: actualDiscretionary,
                savings: actualSavings,
                pocketTransfersNet: Math.max(0, pocketTransfersNet)
            },
            suggestedDefaults: suggestPerceptionBaselineDefaults(evalMonthId),
            rows: [],
            invisibleFriction,
            primaryAction: invisibleFriction.totalMonthly > 0
                ? { label: invisibleFriction.recommendedLabel, target: invisibleFriction.recommendedJump }
                : { label: 'Calibrar presupuesto', target: 'budget_calibrator' }
        };
    }

    const declInc = round2(base.declaredIncome || 0);
    const declExp = round2(base.declaredExpenses || 0);
    const declDisc = round2(base.declaredDiscretionary || 0);
    const declSav = round2(base.declaredSavings || 0);

    const buildRow = (key, label, declaredVal, actualVal, higherIsBetter) => {
        const delta = round2(actualVal - declaredVal);
        const baseDenom = Math.max(declaredVal, actualVal, 1);
        const pctGap = declaredVal > 0 ? round2((delta / declaredVal) * 100) : (actualVal > 0 ? 100 : 0);
        let tone = 'neutral';
        let badge = 'Alineado';

        if (Math.abs(delta) >= 15000 && Math.abs(pctGap) >= 6) {
            if (higherIsBetter) {
                if (delta > 0) {
                    tone = 'positive';
                    badge = 'Supera lo estimado';
                } else {
                    tone = isEarlyMonth ? 'neutral' : 'warn';
                    badge = isEarlyMonth ? `En curso (d\u00eda ${dayOfMonth})` : 'Debajo de lo estimado';
                }
            } else {
                if (delta > 0) {
                    tone = Math.abs(pctGap) >= 20 ? 'danger' : 'warn';
                    badge = 'Gastas m\u00e1s de lo que crees';
                } else {
                    tone = 'positive';
                    badge = isEarlyMonth ? `En curso (d\u00eda ${dayOfMonth})` : 'Por debajo de lo estimado';
                }
            }
        }

        return {
            key,
            label,
            declared: declaredVal,
            actual: actualVal,
            delta,
            pctGap,
            declaredBarPct: Math.min(100, Math.round((declaredVal / baseDenom) * 100)),
            actualBarPct: Math.min(100, Math.round((actualVal / baseDenom) * 100)),
            tone,
            badge
        };
    };

    const rows = [
        buildRow('income', 'Ingresos netos del mes', declInc, actualIncome, true),
        buildRow('expenses', 'Gasto total mensual', declExp, actualExpenses, false),
        buildRow('discretionary', 'Antojos, domicilios y hormiga', declDisc, actualDiscretionary, false),
        buildRow('savings', 'Margen de ahorro real', declSav, actualSavings, true)
    ];

    let primaryAction = { label: 'Ajustar topes con Calibrador', target: 'budget_calibrator' };
    const expRow = rows[1];
    const discRow = rows[2];
    const savRow = rows[3];

    if (invisibleFriction.totalMonthly >= 25000 && invisibleFriction.totalMonthly >= Math.max(40000, Math.abs(expRow.delta) * 0.35)) {
        primaryAction = { label: invisibleFriction.recommendedLabel, target: invisibleFriction.recommendedJump };
    } else if (expRow.delta > 30000 || discRow.delta > 25000) {
        primaryAction = { label: 'Calibrar topes con tu realidad', target: 'budget_calibrator' };
    } else if (savRow.actual > 50000 && pocketTransfersNet < savRow.actual * 0.5) {
        primaryAction = { label: 'Proteger excedente en Bolsillos', target: 'pockets' };
    }

    return {
        status: 'ready',
        monthId: evalMonthId,
        isCurrentMonth,
        isEarlyMonth,
        dayOfMonth,
        activeExpenseCount,
        baselineMeta: {
            source: base.source || 'manual',
            updatedAt: base.updatedAt || ''
        },
        actuals: {
            income: actualIncome,
            expenses: actualExpenses,
            discretionary: actualDiscretionary,
            savings: actualSavings,
            pocketTransfersNet: Math.max(0, pocketTransfersNet)
        },
        rows,
        invisibleFriction,
        primaryAction
    };
};

const _computeSubMonthlyCopSafe = (sub) => {
    if (!sub || typeof sub !== 'object') return 0;
    if (typeof getRecurringMonthlyEquiv === 'function') {
        return Math.max(0, round2(getRecurringMonthlyEquiv(sub) || 0));
    }
    let amtCop = round2(Number(sub.amount) || 0);
    if (sub.currency && sub.currency !== 'COP') {
        if (typeof getRecurringAmountInCOP === 'function') {
            amtCop = round2(getRecurringAmountInCOP(sub) || 0);
        } else {
            const fx = Number(financeData?.exchangeRates?.[sub.currency]) || (sub.currency === 'USD' ? 4150 : 4420);
            amtCop = round2(amtCop * fx);
        }
    }
    const c = sub.cycle || 'monthly';
    if (c === 'weekly') return round2((amtCop * 52) / 12);
    if (c === 'bimonthly') return round2(amtCop / 2);
    if (c === 'quarterly') return round2(amtCop / 3);
    if (c === 'semiannual') return round2(amtCop / 6);
    if (c === 'annual') return round2(amtCop / 12);
    return amtCop;
};

const _resolveCategoryLockedFloorSafe = (catObj, mIdx, yr) => {
    if (!catObj || typeof getCategoryBudgetStatus !== 'function') return 0;
    try {
        const st = getCategoryBudgetStatus(catObj, null, mIdx, yr);
        let subLimitsSum = 0;
        (catObj.subcategories || []).forEach((sub) => {
            if (sub && !sub.isArchived) {
                subLimitsSum = round2(subLimitsSum + round2(getCategoryBudgetStatus(catObj, sub, mIdx, yr).baseLimit || 0));
            }
        });
        return round2((st?.reservedSubs || 0) + subLimitsSum);
    } catch (_) {
        return 0;
    }
};

const _resolveTopExpensiveDebtCandidate = (snap, refRaw) => {
    const accs = Array.isArray(financeData?.customAccounts) ? financeData.customAccounts : [];
    const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
    const candidates = [];

    accs.forEach((a) => {
        if (!a || a.isArchived || a.payrollDeduction) return;
        const bal = Math.max(0, round2(snap?.bals?.[a.id] || 0));
        if (bal < 30000) return;

        if (a.category === 'credit_card') {
            const rawR = parseFloat(a.rate ?? a.interestRate) || 0;
            let mRateDec = rawR > 0
                ? (a.rateType === 'annual' ? (Math.pow(1 + rawR / 100, 1 / 12) - 1) : (rawR / 100))
                : 0;
            if (mRateDec <= 0 && typeof getPendingCardPurchases === 'function') {
                const pend = getPendingCardPurchases(a.id, refRaw) || [];
                pend.forEach((p) => {
                    const pr = p.zeroInterest ? 0 : (parseFloat(p.rate) || 0);
                    if (pr > 0) {
                        const dec = p.rateType === 'annual' ? (Math.pow(1 + pr / 100, 1 / 12) - 1) : (pr / 100);
                        if (dec > mRateDec) mRateDec = dec;
                    }
                });
            }
            if (mRateDec <= 0) return;
            const est = typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(a, bal, refRaw) : null;
            const quota = round2(est?.totalMinPayment || Math.max(round2(bal / 12), round2(bal * mRateDec * 1.2)));
            const eaRate = round2((Math.pow(1 + mRateDec, 12) - 1) * 100);
            candidates.push({
                id: a.id,
                name: stripFn(a.name || 'Tarjeta'),
                category: 'credit_card',
                debtType: 'credit_card',
                balance: bal,
                monthlyRateDec: mRateDec,
                eaRate,
                monthlyQuota: quota
            });
        } else if (a.category === 'debt') {
            const rawR = parseFloat(a.debtRate ?? a.interestRate) || 0;
            const rType = a.debtRateType || a.rateType || 'monthly';
            const mRateDec = rawR > 0
                ? (rType === 'annual' ? (Math.pow(1 + rawR / 100, 1 / 12) - 1) : (rawR / 100))
                : 0;
            if (mRateDec <= 0) return;
            const qInfo = typeof getDebtMonthlyQuotaBreakdown === 'function' ? getDebtMonthlyQuotaBreakdown(a, bal) : null;
            const quota = round2(qInfo?.totalQuota || a.debtMonthlyPayment || a.monthlyQuota || round2(bal / 12));
            const eaRate = round2((Math.pow(1 + mRateDec, 12) - 1) * 100);
            candidates.push({
                id: a.id,
                name: stripFn(a.name || 'Cr\u00e9dito'),
                category: 'debt',
                debtType: a.debtType || 'fixed',
                balance: bal,
                monthlyRateDec: mRateDec,
                eaRate,
                monthlyQuota: quota
            });
        }
    });

    candidates.sort((x, y) => (y.eaRate - x.eaRate) || (y.balance - x.balance));
    return candidates[0] || null;
};

const evaluateHealthWhatIfLab = (options = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return { status: 'locked', levers: [], summary: null };
    }

    const opts = (options && typeof options === 'object') ? options : {};
    const refRaw = (opts.refDate instanceof Date && !Number.isNaN(opts.refDate.getTime()))
        ? opts.refDate
        : ((typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date());
    const curRealMId = typeof getMonthId === 'function' ? getMonthId(refRaw) : '2026-12';
    const evalMonthId = opts.monthId ? String(opts.monthId) : curRealMId;
    const parts = evalMonthId.split('-').map(Number);
    const yr = parts[0] || refRaw.getFullYear();
    const mIdx = Math.max(0, (parts[1] || (refRaw.getMonth() + 1)) - 1);
    const snap = opts.snap || (typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(evalMonthId) : { bals: {}, assetsTotal: 0, liabilitiesTotal: 0, allPocketsTotal: 0, cxcTotal: 0, fixedAssetsTotal: 0, netWorth: 0 });

    const baseHealth = typeof calculateFinancialHealth === 'function'
        ? calculateFinancialHealth(evalMonthId, snap)
        : { isNeutral: true, scores: { flow: 0, liquidity: 0, debt: 0, networth: 0, global: 0 }, metrics: {}, goals: { margin: 15, liquidity: 3, debt: 30, networth: 10 } };

    const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
    const stepFn = typeof roundCopStep === 'function' ? roundCopStep : ((v) => Math.round((Number(v) || 0) / 5000) * 5000);
    const levers = [];

    // 1. Palancas Grupo A: Suscripciones activas no esenciales
    const essentialSubRe = /\b(arriendo|alquiler|hipoteca|administraci[o\u00f3]n|energ[i\u00ed]a|luz\b|agua\b|acueducto|gas\b|eps\b|salud|prepagada|medicina|colegio|universidad|pens[i\u00f3]n|seguro\s*vida|impuesto|predial|soat)\b/i;
    const activeSubs = (Array.isArray(financeData.subscriptions) ? financeData.subscriptions : [])
        .filter((s) => {
            if (!s || s.status !== 'active' || s.type === 'income' || s.isPatrimonialOnly) return false;
            if (s.nextBillingDate && typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(s, s.nextBillingDate)) return false;
            const labelCheck = `${stripFn(s.name || '')} ${stripFn(s.category || '')} ${stripFn(s.subcategory || '')}`;
            return !essentialSubRe.test(labelCheck);
        })
        .map((s) => ({ sub: s, monthlyCop: _computeSubMonthlyCopSafe(s) }))
        .filter((x) => x.monthlyCop >= 5000)
        .sort((a, b) => b.monthlyCop - a.monthlyCop)
        .slice(0, 4);

    activeSubs.forEach(({ sub, monthlyCop }) => {
        const cleanName = stripFn(sub.name || 'Suscripci\u00f3n').trim();
        const cycleMap = { weekly: 'semanal', monthly: 'mensual', bimonthly: 'bimestral', quarterly: 'trimestral', semiannual: 'semestral', annual: 'anual' };
        const cycLbl = cycleMap[sub.cycle || 'monthly'] || 'mensual';
        levers.push({
            id: `pause_sub::${String(sub.id)}`,
            group: 'subscriptions',
            groupLabel: 'Suscripciones pausables',
            kind: 'pause_sub',
            executable: true,
            subId: String(sub.id),
            title: `Pausar ${cleanName}`,
            subtitle: `Cobro ${cycLbl}${sub.reserveInBudget ? ' \u00b7 libera reserva en presupuesto' : ''}`,
            monthlySave: monthlyCop,
            lumpAmount: 0
        });
    });

    // 2. Palancas Grupo B: Recorte suave en categorias variables reales
    const spentByCat = {};
    const txs = Array.isArray(financeData.transactions) ? financeData.transactions : [];
    const windowStartMs = new Date(refRaw.getFullYear(), refRaw.getMonth(), refRaw.getDate() - 89, 0, 0, 0, 0).getTime();
    const endMs = new Date(refRaw.getFullYear(), refRaw.getMonth(), refRaw.getDate(), 23, 59, 59, 999).getTime();
    let earliestMs = Infinity;

    txs.forEach((t) => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || t.isCxcWriteOff) return;
        if (t.isSharedTrip && t.paidBy === 'companion') return;
        if (typeof isTxClosed === 'function' && !isTxClosed(t)) return;
        if (t.type !== 'expense' || String(t.account || '').startsWith('CxC_')) return;
        if (t.isGmfTax || t.isAccountMgmtFee || t.isInterestCharge || t.isDebtInsurance) return;

        const dt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, refRaw) : refRaw;
        const ms = dt.getTime();
        if (ms < windowStartMs || ms > endMs) return;
        if (ms < earliestMs) earliestMs = ms;

        const cName = String(t.category || '').split('::')[0].trim();
        if (!cName) return;
        spentByCat[cName] = round2((spentByCat[cName] || 0) + round2(t.amount || 0));
    });

    const spanDays = Number.isFinite(earliestMs) ? Math.max(1, Math.min(90, Math.floor((endMs - earliestMs) / 86400000) + 1)) : 30;
    const monthsDiv = Math.max(1, Math.min(3, round2(Math.max(30, spanDays) / 30)));
    const highFlexRe = /\b(entretenimiento|compras|restaurantes?|domicilios?|antojos?|ocio|salidas|gustos)\b/i;
    const fixedCatProtectRe = /\b(vivienda|arriendo|salud|impuestos?|cuotas|intereses|n[o\u00f3]mina)\b/i;

    const catCandidates = [];
    (Array.isArray(financeData.categories?.expense) ? financeData.categories.expense : []).forEach((cat) => {
        if (!cat || cat.isArchived || cat.isFixed) return;
        const cleanCat = stripFn(cat.name || '').trim();
        if (!cleanCat || fixedCatProtectRe.test(cleanCat)) return;

        const curLim = typeof getCategoryLimitForMonth === 'function' ? round2(getCategoryLimitForMonth(cat, mIdx, yr) || 0) : round2(financeData.categoryBudgets?.[cat.name] || 0);
        const avg90 = round2((spentByCat[cat.name] || 0) / monthsDiv);
        const refBase = Math.max(curLim, avg90);
        if (refBase < 60000) return;

        const lockedFloor = _resolveCategoryLockedFloorSafe(cat, mIdx, yr);
        const cutPct = highFlexRe.test(cleanCat) ? 0.25 : 0.20;
        const proposed = Math.max(lockedFloor, stepFn(round2(refBase * (1 - cutPct))));
        const monthlySave = round2(refBase - proposed);
        if (monthlySave < 15000 || proposed <= 0) return;

        catCandidates.push({
            catName: cat.name,
            cleanCat,
            curLim,
            refBase,
            newLimit: proposed,
            cutPct: Math.round(cutPct * 100),
            monthlySave
        });
    });

    catCandidates.sort((a, b) => b.monthlySave - a.monthlySave);
    catCandidates.slice(0, 3).forEach((c) => {
        levers.push({
            id: `trim_cat::${c.catName}`,
            group: 'categories',
            groupLabel: 'Ajuste de topes variables',
            kind: 'trim_cat',
            executable: true,
            categoryName: c.catName,
            newLimit: c.newLimit,
            currentBase: c.refBase,
            title: `Recortar ${c.cutPct}% en ${c.cleanCat}`,
            subtitle: c.curLim > 0
                ? `Nuevo tope mensual sugerido: $ ${Math.round(c.newLimit).toLocaleString('es-CO')}`
                : `Fijar tope mensual de control: $ ${Math.round(c.newLimit).toLocaleString('es-CO')}`,
            monthlySave: c.monthlySave,
            lumpAmount: 0
        });
    });

    // 3. Palanca Grupo C: Costos bancarios evitables (4x1000 + manejo)
    const friction = typeof computeMonthlyInvisibleFriction === 'function'
        ? computeMonthlyInvisibleFriction({ monthId: evalMonthId, snap, refDate: refRaw })
        : null;
    const avoidableFeeMonthly = round2((friction?.gmfAmount || 0) + (friction?.mgmtAmount || 0));
    if (avoidableFeeMonthly >= 5000) {
        levers.push({
            id: 'avoid_friction::bank_fees',
            group: 'friction',
            groupLabel: 'Costos bancarios evitables',
            kind: 'avoid_friction',
            executable: false,
            jumpTarget: (friction?.mgmtAmount || 0) > (friction?.gmfAmount || 0) ? 'cards' : 'gmf_calc',
            title: 'Eliminar 4\u00d71000 y cuotas de manejo',
            subtitle: (friction?.mgmtAmount || 0) > 0
                ? 'Cumpliendo meta de exoneraci\u00f3n y concentrando pagos en cuenta exenta'
                : 'Concentrando salidas en tu cuenta marcada exenta (350 UVT)',
            monthlySave: avoidableFeeMonthly,
            lumpAmount: 0
        });
    }

    // 4. Palancas Grupo D: Desapalancamiento sobre deuda con interes real
    const topDebt = _resolveTopExpensiveDebtCandidate(snap, refRaw);
    if (topDebt) {
        const liquidAssetsList = (Array.isArray(financeData.customAccounts) ? financeData.customAccounts : [])
            .filter((a) => a && !a.isArchived && a.category === 'asset' && !String(a.id).startsWith('CxC_'))
            .map((a) => ({ acc: a, bal: Math.max(0, round2(snap?.bals?.[a.id] || 0)) }))
            .filter((x) => x.bal >= 60000)
            .sort((a, b) => b.bal - a.bal);

        const bestSource = liquidAssetsList[0] || null;
        if (bestSource) {
            const safeInfo = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(evalMonthId, snap) : null;
            const safePool = safeInfo ? Math.max(0, round2(safeInfo.safeToSpend || 0)) : round2(bestSource.bal * 0.4);
            const rawCap = Math.min(topDebt.balance, round2(bestSource.bal * 0.45), round2(safePool * 0.5));
            let lumpAmt = Math.floor(rawCap / 10000) * 10000;
            if (topDebt.balance <= bestSource.bal * 0.45 && topDebt.balance <= safePool * 0.6 && topDebt.balance >= 50000) {
                lumpAmt = topDebt.balance;
            }
            if (lumpAmt >= 50000) {
                let lumpIntSaved = 0;
                let lumpMonthsSaved = 0;
                if ((topDebt.category === 'credit_card' || topDebt.debtType === 'revolving') && typeof simulateExtraPaymentCardOrRevolving === 'function') {
                    try {
                        const simEx = simulateExtraPaymentCardOrRevolving(topDebt.id, lumpAmt, refRaw);
                        lumpIntSaved = Math.max(0, round2(simEx?.termPlan?.interestSaved || 0));
                        lumpMonthsSaved = Math.max(0, Number(simEx?.termPlan?.monthsSaved || 0));
                    } catch (_) {}
                }
                if (lumpIntSaved <= 0) {
                    lumpIntSaved = round2(lumpAmt * topDebt.monthlyRateDec * Math.min(12, Math.max(2, Math.ceil(topDebt.balance / Math.max(1, topDebt.monthlyQuota)))) * 0.55);
                }
                const quotaRelief = lumpAmt >= topDebt.balance
                    ? topDebt.monthlyQuota
                    : round2(Math.min(topDebt.monthlyQuota * 0.85, lumpAmt * (topDebt.monthlyRateDec + (1 / 18))));

                levers.push({
                    id: `lump_debt::${String(topDebt.id)}`,
                    group: 'deleveraging',
                    groupLabel: 'Aceleraci\u00f3n de salida de deudas',
                    kind: 'lump_debt_pay',
                    executable: true,
                    targetDebtId: String(topDebt.id),
                    targetDebtName: topDebt.name,
                    sourceAccountId: String(bestSource.acc.id),
                    sourceAccountName: stripFn(bestSource.acc.name || 'Cuenta'),
                    title: `Abonar liquidez libre a ${topDebt.name}`,
                    subtitle: `Desde ${stripFn(bestSource.acc.name || 'Cuenta')} (${topDebt.eaRate}% E.A.) \u00b7 abre (+) para confirmar`,
                    monthlySave: 0,
                    lumpAmount: lumpAmt,
                    quotaRelief,
                    lumpInterestSaved: lumpIntSaved,
                    lumpMonthsSaved
                });
            }
        }

        const totalPotentialMonthly = round2(levers.reduce((s, l) => s + (l.monthlySave || 0), 0));
        if (totalPotentialMonthly >= 15000) {
            levers.push({
                id: 'redirect_debt::avalanche',
                group: 'deleveraging',
                groupLabel: 'Aceleraci\u00f3n de salida de deudas',
                kind: 'redirect_to_debt',
                executable: false,
                targetDebtId: String(topDebt.id),
                title: `Inyectar ahorro mensual liberado a ${topDebt.name}`,
                subtitle: `Simula destinar lo recortado al Plan Avalancha (${topDebt.eaRate}% E.A.)`,
                monthlySave: 0,
                lumpAmount: 0
            });
        }
    }

    if (levers.length === 0) {
        return {
            status: 'empty',
            monthId: evalMonthId,
            year: yr,
            monthIndex: mIdx,
            levers: [],
            selectedIds: [],
            summary: null
        };
    }

    const validIds = new Set(levers.map((l) => l.id));
    const selectedSet = new Set(
        Array.isArray(opts.selectedIds)
            ? opts.selectedIds.filter((id) => validIds.has(id))
            : []
    );

    let freedMonthly = 0;
    let lumpAmount = 0;
    let quotaRelief = 0;
    let lumpInterestSaved = 0;
    let lumpMonthsSaved = 0;
    let redirectToDebt = false;
    let executableSelectedCount = 0;

    levers.forEach((lv) => {
        lv.selected = selectedSet.has(lv.id);
        if (!lv.selected) return;
        freedMonthly = round2(freedMonthly + (lv.monthlySave || 0));
        if (lv.executable) executableSelectedCount += 1;
        if (lv.kind === 'lump_debt_pay') {
            lumpAmount = round2(lumpAmount + (lv.lumpAmount || 0));
            quotaRelief = round2(quotaRelief + (lv.quotaRelief || 0));
            lumpInterestSaved = round2(lumpInterestSaved + (lv.lumpInterestSaved || 0));
            lumpMonthsSaved = Math.max(lumpMonthsSaved, Number(lv.lumpMonthsSaved || 0));
        } else if (lv.kind === 'redirect_to_debt') {
            redirectToDebt = true;
        }
    });

    const goals = baseHealth.goals || { margin: 15, liquidity: 3, debt: 30, networth: 10 };
    const activeMode = typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'expert';
    const activePillars = activeMode === 'essential'
        ? ['flow', 'liquidity']
        : (activeMode === 'intermediate' ? ['flow', 'liquidity', 'debt'] : ['flow', 'liquidity', 'debt', 'networth']);

    const scoreBefore = baseHealth.isNeutral ? 0 : Number(baseHealth.scores?.global || 0);
    const reserveBefore = round2(baseHealth.metrics?.monthsReserve || 0);

    let scoreAfter = scoreBefore;
    let reserveAfter = reserveBefore;
    let projectedPillars = { ...(baseHealth.scores || { flow: 0, liquidity: 0, debt: 0, networth: 0, global: 0 }) };

    if (selectedSet.size > 0 && !baseHealth.isNeutral) {
        const baseInc = round2(baseHealth.metrics?.effectiveInc || 0);
        const baseExp = Math.max(100000, round2(baseHealth.metrics?.effectiveExp || 1000000));
        const baseDebtQ = round2(baseHealth.metrics?.monthlyDebtPayments || 0);
        const baseLiquid = round2((snap?.assetsTotal || 0) + (snap?.allPocketsTotal || 0));
        const baseTotAssets = round2(baseHealth.metrics?.totalAssets || (baseLiquid + (snap?.cxcTotal || 0) + (snap?.fixedAssetsTotal || 0)));
        const baseTotLiab = round2(baseHealth.metrics?.totalLiabilities ?? (snap?.liabilitiesTotal || 0));

        const projDebtQ = Math.max(0, round2(baseDebtQ - quotaRelief));
        const projExp = Math.max(100000, round2(baseExp - freedMonthly - quotaRelief));

        const useForDebt = redirectToDebt && baseTotLiab > lumpAmount && freedMonthly > 0;
        const projLiquid = useForDebt
            ? Math.max(0, round2(baseLiquid - lumpAmount))
            : Math.max(0, round2(baseLiquid - lumpAmount + freedMonthly));
        const projLiab = useForDebt
            ? Math.max(0, round2(baseTotLiab - lumpAmount - freedMonthly))
            : Math.max(0, round2(baseTotLiab - lumpAmount));
        const projTotAssets = useForDebt
            ? Math.max(0, round2(baseTotAssets - lumpAmount))
            : Math.max(0, round2(baseTotAssets - lumpAmount + freedMonthly));

        reserveAfter = round2(projLiquid / projExp);
        const pScoreLiq = reserveAfter >= goals.liquidity
            ? 100
            : Math.max(0, Math.round((reserveAfter / Math.max(0.1, goals.liquidity)) * 100));

        let pScoreFlow = baseHealth.scores?.flow || 0;
        if (baseInc > 0) {
            const pMargin = round2(((baseInc - projExp) / baseInc) * 100);
            if (pMargin >= goals.margin) pScoreFlow = 100;
            else if (pMargin < 0) pScoreFlow = 0;
            else pScoreFlow = Math.max(0, Math.round((pMargin / Math.max(1, goals.margin)) * 100));
        }

        let pScoreDebt = 100;
        if (baseInc > 0) {
            const pBurden = round2((projDebtQ / baseInc) * 100);
            if (pBurden <= goals.debt) pScoreDebt = 100;
            else if (pBurden >= 60) pScoreDebt = 0;
            else pScoreDebt = Math.max(0, 100 - Math.round(((pBurden - goals.debt) / Math.max(1, 60 - goals.debt)) * 100));
        } else if (projDebtQ > 0) {
            pScoreDebt = 0;
        }

        let pScoreNw = 100;
        if (projTotAssets > 0) {
            const liabRatio = (projLiab / projTotAssets) * 100;
            if (liabRatio <= 0) pScoreNw = 100;
            else if (liabRatio >= 100) pScoreNw = 0;
            else pScoreNw = Math.max(0, 100 - Math.round(liabRatio));
        } else if (projLiab > 0) {
            pScoreNw = 0;
        }

        projectedPillars = { flow: pScoreFlow, liquidity: pScoreLiq, debt: pScoreDebt, networth: pScoreNw, global: 0 };
        scoreAfter = Math.round(activePillars.reduce((sum, k) => sum + (projectedPillars[k] || 0), 0) / activePillars.length);
        projectedPillars.global = scoreAfter;
    }

    let plannerInterestSaved = 0;
    let plannerMonthsCut = 0;
    if (redirectToDebt && freedMonthly >= 10000 && typeof computeDebtPlannerSimulation === 'function') {
        try {
            const basePlan = computeDebtPlannerSimulation({ monthId: evalMonthId, strategy: 'avalanche', extraMonthly: 0, primaMode: 'both' });
            const boostPlan = computeDebtPlannerSimulation({ monthId: evalMonthId, strategy: 'avalanche', extraMonthly: freedMonthly, primaMode: 'both' });
            if (basePlan?.optRes && boostPlan?.optRes && !boostPlan.optRes.isUnpayable) {
                if (!basePlan.optRes.isUnpayable) {
                    plannerMonthsCut = Math.max(0, Number(basePlan.optRes.months || 0) - Number(boostPlan.optRes.months || 0));
                    plannerInterestSaved = Math.max(0, round2((basePlan.optRes.interest || 0) - (boostPlan.optRes.interest || 0)));
                }
            }
        } catch (_) {}
    } else if (redirectToDebt && freedMonthly >= 10000 && topDebt) {
        const baseM = Math.min(48, Math.max(2, Math.ceil(topDebt.balance / Math.max(1, topDebt.monthlyQuota))));
        const boostM = Math.min(48, Math.max(1, Math.ceil(topDebt.balance / Math.max(1, topDebt.monthlyQuota + freedMonthly))));
        plannerMonthsCut = Math.max(0, baseM - boostM);
        plannerInterestSaved = round2(topDebt.balance * topDebt.monthlyRateDec * plannerMonthsCut * 0.5);
    }

    const totalInterestSaved = round2(lumpInterestSaved + plannerInterestSaved);
    const totalMonthsCut = Math.max(lumpMonthsSaved, plannerMonthsCut);

    return {
        status: 'ready',
        monthId: evalMonthId,
        year: yr,
        monthIndex: mIdx,
        levers,
        selectedIds: Array.from(selectedSet),
        summary: {
            selectedCount: selectedSet.size,
            executableSelectedCount,
            scoreBefore,
            scoreAfter,
            scoreDelta: scoreAfter - scoreBefore,
            reserveBefore,
            reserveAfter,
            reserveDelta: round2(reserveAfter - reserveBefore),
            freedMonthly,
            freedAnnual: round2(freedMonthly * 12),
            lumpAmount,
            quotaRelief,
            interestSaved: totalInterestSaved,
            monthsCut: totalMonthsCut,
            projectedPillars
        }
    };
};

const applyHealthWhatIfPlan = (options = {}) => {
    if (globalThis.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) {
        return { success: false, reason: 'Desbloquea tu b\u00f3veda antes de aplicar cambios.' };
    }

    const selectedIds = Array.isArray(options.selectedIds) ? options.selectedIds : [];
    if (selectedIds.length === 0) {
        return { success: false, reason: 'Activa al menos una mejora para aplicarla.' };
    }

    const sim = evaluateHealthWhatIfLab({
        monthId: options.monthId,
        snap: options.snap,
        refDate: options.refDate,
        selectedIds
    });
    if (!sim || sim.status !== 'ready') {
        return { success: false, reason: 'No hay mejoras aplicables en este momento.' };
    }

    const chosen = sim.levers.filter((l) => l.selected);
    let pausedSubsCount = 0;
    const budgetAdjustments = [];
    let pendingTransferDraft = null;
    let advisorJumpTarget = '';

    chosen.forEach((lv) => {
        if (lv.kind === 'pause_sub' && lv.subId) {
            const sub = (financeData.subscriptions || []).find((s) => s && String(s.id) === String(lv.subId));
            if (sub && sub.status === 'active') {
                if (typeof globalThis.toggleSubscriptionPause === 'function') {
                    globalThis.toggleSubscriptionPause(sub.id);
                } else {
                    sub.status = 'paused';
                    const subType = sub.type === 'income' ? 'income' : 'expense';
                    if (sub.reserveInBudget && sub.subcategory && sub.subcategory !== 'General') {
                        const sCatName = String(sub.category || '').split('::')[0];
                        const catObj = (financeData.categories?.[subType] || []).find((c) => c.name === sCatName);
                        const subObj = catObj?.subcategories?.find((x) => x.name === sub.subcategory);
                        if (subObj) {
                            const others = typeof getRecurringLinkedToSubcat === 'function'
                                ? getRecurringLinkedToSubcat(sCatName, sub.subcategory, true, subType)
                                : [];
                            if (others.length === 0) {
                                sub._savedSubcatLimit = subObj.limit || 0;
                                subObj.limit = 0;
                                subObj.isMonthly = false;
                                subObj.months = [];
                            } else if (typeof syncRecurringToBudgetSubcat === 'function') {
                                syncRecurringToBudgetSubcat(others[0]);
                            }
                        }
                    }
                }
                pausedSubsCount += 1;
            }
        } else if (lv.kind === 'trim_cat' && lv.categoryName && lv.newLimit > 0) {
            budgetAdjustments.push({ categoryName: lv.categoryName, newLimit: lv.newLimit });
        } else if (lv.kind === 'lump_debt_pay' && lv.targetDebtId && lv.lumpAmount > 0) {
            pendingTransferDraft = {
                type: 'transfer',
                account: lv.sourceAccountId || '',
                toAccount: lv.targetDebtId,
                amount: lv.lumpAmount,
                description: `Abono extra a ${lv.targetDebtName || 'deuda'}`
            };
        } else if (lv.kind === 'avoid_friction' && lv.jumpTarget) {
            advisorJumpTarget = lv.jumpTarget;
        } else if (lv.kind === 'redirect_to_debt' && !advisorJumpTarget) {
            advisorJumpTarget = 'debt_planner';
        }
    });

    let calibratedCatsCount = 0;
    if (budgetAdjustments.length > 0 && typeof applyBudgetMedianCalibration === 'function') {
        const calRes = applyBudgetMedianCalibration({
            adjustments: budgetAdjustments,
            year: sim.year,
            monthIndex: sim.monthIndex,
            scope: options.scope === 'month_only' ? 'month_only' : 'general_year'
        });
        if (calRes?.success) {
            calibratedCatsCount = Number(calRes.appliedCount || budgetAdjustments.length);
        }
    }

    if (pausedSubsCount > 0 || calibratedCatsCount > 0) {
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
    }

    return {
        success: true,
        pausedSubsCount,
        calibratedCatsCount,
        pendingTransferDraft,
        advisorJumpTarget,
        freedMonthly: sim.summary?.freedMonthly || 0
    };
};

    const api = Object.freeze({
        calculateBudgetVariance,
        evaluateUnusualExpense,
        calculateFinancialHealth,
        computeAnnualControlMatrix,
        computeMonthlyRecapData,
        computeAntExpensesAndSubHikes,
        evaluateExpenseLeaks90d,
        evaluateDailyPulse,
        pluralizeEs,
        formatRemainingDaysLabel,
        computeSortedNumeric,
        computeQuantile,
        computeMedian,
        computeRobustStats,
        evaluateUnusualExpense90d,
        evaluate90DayFinancialAnomalies,
        evaluateCreditCardCutoffTip,
        evaluateMgmtFeeWaiverTip,
        evaluateLiveTips,
        roundCopStep,
        evaluateCategoryHistoricalMedian,
        evaluateBudgetMedianCalibration,
        applyBudgetMedianCalibration,
        evaluateNextBestAction,
        suggestPerceptionBaselineDefaults,
        computeMonthlyInvisibleFriction,
        evaluatePerceptionVsReality,
        evaluateHealthWhatIfLab,
        applyHealthWhatIfPlan
    });

    Object.assign(globalThis, api);
    globalThis.LumenEstadisticas = api;
})();