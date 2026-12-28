// ============================================================
// JS/ONBOARDING.JS — ONBOARDING POR OBJETIVO Y ASISTENTE 60s
// Propósito único: presets de widgets de inicio, catálogo Quick Start,
// política GMF inicial, vista previa salarial, wizard 60s y checklist.
// ============================================================
(() => {
    'use strict';

    // ============================================================
    // BLOQUE D: ONBOARDING POR OBJETIVO Y CHECKLIST PURO DE PRIMEROS PASOS
    // ============================================================
    const LUMEN_DEFAULT_HOME_WIDGETS = Object.freeze([
        'cash-flow',
        'financial-health',
        'budget-preview',
        'balance-sheet'
    ]);

    const LUMEN_FOCUS_PRESETS = Object.freeze({
        control_daily: Object.freeze({
            id: 'control_daily',
            label: 'Gastos diarios y presupuesto',
            enabledWidgets: LUMEN_DEFAULT_HOME_WIDGETS,
            preferredOrder: LUMEN_DEFAULT_HOME_WIDGETS,
            lumiHint: 'Empieza registrando tus gastos del día o definiendo un tope mensual en Presupuesto.'
        }),
        debts: Object.freeze({
            id: 'debts',
            label: 'Salir de tarjetas y créditos',
            enabledWidgets: LUMEN_DEFAULT_HOME_WIDGETS,
            preferredOrder: LUMEN_DEFAULT_HOME_WIDGETS,
            lumiHint: 'Registra tus tarjetas o préstamos con su día de corte y pago para proyectar intereses y estrategia Avalancha.'
        }),
        savings: Object.freeze({
            id: 'savings',
            label: 'Ahorrar y crecer patrimonio',
            enabledWidgets: LUMEN_DEFAULT_HOME_WIDGETS,
            preferredOrder: LUMEN_DEFAULT_HOME_WIDGETS,
            lumiHint: 'Crea tu primer bolsillo con meta o registra tus CDTs para seguir tus rendimientos día a día.'
        }),
        payroll: Object.freeze({
            id: 'payroll',
            label: 'Nómina, impuestos y todo',
            enabledWidgets: LUMEN_DEFAULT_HOME_WIDGETS,
            preferredOrder: LUMEN_DEFAULT_HOME_WIDGETS,
            lumiHint: 'Configura tu salario básico en Mi Perfil para proyectar quincenas, prima, cesantías y topes DIAN/4x1000.'
        })
    });

    const applyFocusPresetToPreferences = (goalId = 'control_daily', explicitMode = null) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
            return { ok: false };
        }

        const pendingModeRaw = explicitMode
            || globalThis._selectedOnboardingMode
            || (typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'essential');
        const chosenMode = globalThis.LumenModes?.normalizeMode
            ? globalThis.LumenModes.normalizeMode(pendingModeRaw, 'essential')
            : (['essential', 'intermediate', 'expert'].includes(String(pendingModeRaw)) ? String(pendingModeRaw) : 'essential');

        let resolvedGoalId = goalId;
        if (chosenMode !== 'expert' && resolvedGoalId === 'payroll') {
            resolvedGoalId = 'control_daily';
        }
        const preset = LUMEN_FOCUS_PRESETS[resolvedGoalId] || LUMEN_FOCUS_PRESETS.control_daily;

        if (!financeData.preferences || typeof financeData.preferences !== 'object') {
            financeData.preferences = {};
        }

        const modeMeta = globalThis.LumenModes?.getModeMeta?.(chosenMode);
        const targetWidgets = Array.isArray(modeMeta?.defaultWidgets) && modeMeta.defaultWidgets.length > 0
            ? [...modeMeta.defaultWidgets]
            : [...LUMEN_DEFAULT_HOME_WIDGETS];

        financeData.preferences.uiMode = chosenMode;
        financeData.preferences.primaryFocusGoal = preset.id;
        financeData.preferences.showStarterGuide = true;
        financeData.preferences.starterGuideDismissed = false;
        financeData.preferences.starterGuideCollapsed = false;
        financeData.preferences.dashboardWidgetsV2 = [...targetWidgets];

        if (typeof globalThis.setLumenMode === 'function') {
            globalThis.setLumenMode(chosenMode, { source: 'onboarding_preset', silent: true });
        }
        localStorage.setItem('myFinances', JSON.stringify(financeData));

        if (globalThis._selectedOnboardingMode) {
            const capturedWidgets = [...targetWidgets];
            const capturedMode = chosenMode;
            Promise.resolve().then(() => {
                delete globalThis._selectedOnboardingMode;
                if (!globalThis.LumenSecurity?.isVaultLocked?.() && financeData?.preferences) {
                    financeData.preferences.uiMode = capturedMode;
                    financeData.preferences.dashboardWidgetsV2 = capturedWidgets;
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    globalThis.applyLumenMode?.(capturedMode, { source: 'onboarding_commit', changed: true, refreshDashboard: true });
                }
            });
        }

        return {
            ok: true,
            mode: chosenMode,
            goalId: preset.id,
            enabledWidgets: [...targetWidgets],
            preferredOrder: [...targetWidgets]
        };
    };

    // ============================================================
    // ASISTENTE INTERACTIVO DE PRIMEROS PASOS (60s · MOTOR PURO V2)
    // ============================================================
    const LUMEN_QUICK_START_CATALOG = Object.freeze({
        accountsByNature: Object.freeze({
            savings: Object.freeze([
                Object.freeze({ id: 'Bancolombia', label: 'Bancolombia', accountSubType: 'savings', icon: 'bank' }),
                Object.freeze({ id: 'Nu', label: 'Nu', accountSubType: 'savings', icon: 'bank' }),
                Object.freeze({ id: 'Davivienda', label: 'Davivienda', accountSubType: 'savings', icon: 'bank' }),
                Object.freeze({ id: 'Banco Falabella', label: 'Banco Falabella', accountSubType: 'savings', icon: 'bank' }),
                Object.freeze({ id: 'Lulo Bank', label: 'Lulo Bank', accountSubType: 'savings', icon: 'bank' }),
                Object.freeze({ id: 'BBVA', label: 'BBVA', accountSubType: 'savings', icon: 'bank' }),
                Object.freeze({ id: 'Caja Social', label: 'Caja Social', accountSubType: 'savings', icon: 'bank' }),
                Object.freeze({ id: 'custom_bank', label: 'Otro banco', accountSubType: 'savings', isCustom: true, icon: 'plus' })
            ]),
            wallet: Object.freeze([
                Object.freeze({ id: 'Nequi', label: 'Nequi', accountSubType: 'wallet', icon: 'smartphone' }),
                Object.freeze({ id: 'DaviPlata', label: 'DaviPlata', accountSubType: 'wallet', icon: 'smartphone' }),
                Object.freeze({ id: 'Dale!', label: 'Dale!', accountSubType: 'wallet', icon: 'smartphone' }),
                Object.freeze({ id: 'Movii', label: 'Movii', accountSubType: 'wallet', icon: 'smartphone' }),
                Object.freeze({ id: 'custom_wallet', label: 'Otra billetera', accountSubType: 'wallet', isCustom: true, icon: 'plus' })
            ]),
            cash: Object.freeze([
                Object.freeze({ id: 'Efectivo', label: 'Efectivo disponible', accountSubType: 'cash', icon: 'wallet' })
            ])
        }),
        fixedBills: Object.freeze([
            Object.freeze({ id: 'arriendo', label: 'Arriendo', category: 'Vivienda y Servicios', subcategory: 'Arriendo', defaultDay: 5, cycle: 'monthly', icon: 'home' }),
            Object.freeze({ id: 'administracion', label: 'Administración', category: 'Vivienda y Servicios', subcategory: 'Administración', defaultDay: 10, cycle: 'monthly', icon: 'layers' }),
            Object.freeze({ id: 'servicios_group', label: 'Servicios públicos', isUtilityGroup: true, icon: 'zap' }),
            Object.freeze({ id: 'internet_hogar', label: 'Internet hogar', category: 'Vivienda y Servicios', subcategory: 'Internet Hogar', defaultDay: 18, cycle: 'monthly', icon: 'home' }),
            Object.freeze({ id: 'plan_celular', label: 'Plan celular', category: 'Vivienda y Servicios', subcategory: 'Plan Celular', defaultDay: 20, cycle: 'monthly', icon: 'smartphone' }),
            Object.freeze({ id: 'streaming', label: 'Streaming / Apps', category: 'Entretenimiento', subcategory: 'Streaming', defaultDay: 15, cycle: 'monthly', icon: 'film' }),
            Object.freeze({ id: 'gimnasio', label: 'Gimnasio / Salud', category: 'Salud', subcategory: 'Gimnasio', defaultDay: 5, cycle: 'monthly', icon: 'stethoscope' }),
            Object.freeze({ id: 'transporte_fijo', label: 'Transporte fijo', category: 'Transporte', subcategory: 'Transporte Mensual', defaultDay: 1, cycle: 'monthly', icon: 'car' })
        ]),
        utilityBills: Object.freeze([
            Object.freeze({ id: 'srv_luz', label: 'Luz / Energía', category: 'Vivienda y Servicios', subcategory: 'Energía / Luz', defaultDay: 15, cycle: 'monthly', allowCycleToggle: true, icon: 'zap' }),
            Object.freeze({ id: 'srv_agua', label: 'Agua / Acueducto', category: 'Vivienda y Servicios', subcategory: 'Acueducto / Agua', defaultDay: 18, cycle: 'monthly', allowCycleToggle: true, icon: 'layers' }),
            Object.freeze({ id: 'srv_gas', label: 'Gas natural', category: 'Vivienda y Servicios', subcategory: 'Gas Natural', defaultDay: 20, cycle: 'monthly', allowCycleToggle: true, icon: 'zap' }),
            Object.freeze({ id: 'srv_aseo', label: 'Aseo / Otro', category: 'Vivienda y Servicios', subcategory: 'Aseo', defaultDay: 22, cycle: 'monthly', allowCycleToggle: true, icon: 'layers' }),
            Object.freeze({ id: 'srv_unificado', label: 'Recibo unificado (Ej. EPM)', category: 'Vivienda y Servicios', subcategory: 'Servicios Públicos', defaultDay: 16, cycle: 'monthly', allowCycleToggle: false, icon: 'receipt' })
        ]),
        essentialBudgets: Object.freeze([
            Object.freeze({ id: 'vivienda', label: 'Vivienda y arriendo', hint: 'Arriendo, cuota o administración', category: 'Vivienda y Servicios', subcategory: 'Arriendo', icon: 'home', weight: 0.30 }),
            Object.freeze({ id: 'servicios', label: 'Servicios públicos e internet', hint: 'Luz, agua, gas, internet y plan celular', category: 'Vivienda y Servicios', subcategory: 'Servicios Públicos', icon: 'zap', weight: 0.10 }),
            Object.freeze({ id: 'mercado', label: 'Mercado y supermercado', hint: 'Despensa y compras del hogar', category: 'Alimentación', subcategory: 'Mercado', icon: 'shopping-bag', weight: 0.22 }),
            Object.freeze({ id: 'transporte_var', label: 'Transporte / Gasolina', hint: 'Pasajes, apps de movilidad o combustible', category: 'Transporte', subcategory: 'Movilidad Diaria', icon: 'car', weight: 0.12 }),
            Object.freeze({ id: 'salud', label: 'Salud y bienestar', hint: 'Medicamentos, citas o gimnasio', category: 'Salud', subcategory: 'General', icon: 'stethoscope', weight: 0.06 }),
            Object.freeze({ id: 'restaurantes', label: 'Restaurantes y domicilios', hint: 'Comidas por fuera, cafés y domicilios', category: 'Alimentación', subcategory: 'Restaurantes y Salidas', icon: 'utensils', weight: 0.08 }),
            Object.freeze({ id: 'entretenimiento', label: 'Entretenimiento y planes', hint: 'Salidas, cine y suscripciones', category: 'Entretenimiento', subcategory: 'Salidas', icon: 'film', weight: 0.06 }),
            Object.freeze({ id: 'personales', label: 'Compras y gastos personales', hint: 'Ropa, cuidado personal y otros', category: 'Compras', subcategory: 'Gastos Personales', icon: 'layers', weight: 0.06 })
        ]),
        standardVariableBudgets: Object.freeze([
            Object.freeze({ id: 'mercado', label: 'Mercado y supermercado', category: 'Alimentación', subcategory: 'Mercado', icon: 'shopping-bag', weight: 0.42 }),
            Object.freeze({ id: 'restaurantes', label: 'Restaurantes y domicilios', category: 'Alimentación', subcategory: 'Restaurantes y Salidas', icon: 'utensils', weight: 0.18 }),
            Object.freeze({ id: 'transporte_var', label: 'Transporte diario / Gasolina', category: 'Transporte', subcategory: 'Movilidad Diaria', icon: 'car', weight: 0.22 }),
            Object.freeze({ id: 'personales', label: 'Compras y gastos personales', category: 'Compras', subcategory: 'Gastos Personales', icon: 'layers', weight: 0.18 })
        ]),
        get variableBudgets() {
            const activeMode = typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'expert';
            return activeMode === 'essential' ? this.essentialBudgets : this.standardVariableBudgets;
        },
        get exploreModules() {
            const activeMode = typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'expert';
            if (activeMode === 'essential') {
                return Object.freeze([
                    Object.freeze({ id: 'cards', label: 'Tarjetas de crédito', desc: 'Cupo total, saldo actual y día de pago', icon: 'card' }),
                    Object.freeze({ id: 'debts', label: 'Préstamos', desc: 'Monto, cuota mensual y día de pago', icon: 'scale' }),
                    Object.freeze({ id: 'savings', label: 'Bolsillos de ahorro', desc: 'Metas simples para separar tus ahorros', icon: 'piggy' })
                ]);
            }
            if (activeMode === 'intermediate') {
                return Object.freeze([
                    Object.freeze({ id: 'cards', label: 'Tarjetas de crédito', desc: 'Cupos, fechas de corte y cuotas', icon: 'card' }),
                    Object.freeze({ id: 'debts', label: 'Préstamos vigentes', desc: 'Seguimiento de cuotas e intereses', icon: 'scale' }),
                    Object.freeze({ id: 'savings', label: 'Bolsillos y rendimientos', desc: 'Metas, escalera de emergencia y ganancias', icon: 'piggy' })
                ]);
            }
            return Object.freeze([
                Object.freeze({ id: 'cards', label: 'Tarjetas de crédito', desc: 'Cupos, fechas de corte y cuotas', icon: 'card' }),
                Object.freeze({ id: 'debts', label: 'Préstamos y cobros', desc: 'Créditos fijos y quién te debe', icon: 'scale' }),
                Object.freeze({ id: 'savings', label: 'Bolsillos y CDTs', desc: 'Metas de ahorro y rendimientos', icon: 'piggy' }),
                Object.freeze({ id: 'payroll_bonuses', label: 'Bonos no salariales', desc: 'Auxilios extra y Ley 1393 en Perfil', icon: 'briefcase' })
            ]);
        }
    });

    const getQuickStartGmfPolicy = (accountSubType = 'savings') => {
        const params = typeof getTaxParams === 'function' ? getTaxParams() : { uvt: 52374 };
        const uvt = round2(params.uvt || 52374);
        if (accountSubType === 'wallet') {
            return { allowExemptToggle: false, subType: 'wallet', capUvt: 65, capCop: round2(65 * uvt) };
        }
        if (accountSubType === 'checking') {
            return { allowExemptToggle: false, subType: 'checking', capUvt: 0, capCop: 0 };
        }
        if (accountSubType === 'cash') {
            return { allowExemptToggle: false, subType: 'cash', capUvt: 0, capCop: 0 };
        }
        return { allowExemptToggle: true, subType: 'savings', capUvt: 350, capCop: round2(350 * uvt) };
    };

    const previewQuickStartLaborSalary = ({
        basicSalary = 0,
        isIntegral = false,
        frequency = 'monthly',
        payDay = '30',
        customPayDay1 = 15,
        customPayDay2 = 30
    } = {}) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) {
            return { ok: false, locked: true, basic: 0, net: 0, net1Q: 0, net2Q: 0, deductions: 0, transportAid: 0 };
        }
        const cleanBasic = Math.max(0, round2(Number(basicSalary) || 0));
        if (cleanBasic <= 0 || typeof calculateLaborMetrics !== 'function') {
            return { ok: false, basic: 0, net: 0, net1Q: 0, net2Q: 0, deductions: 0, transportAid: 0 };
        }
        const freq = frequency === 'biweekly' ? 'biweekly' : 'monthly';
        const startIso = `${currentDate.getFullYear()}-01-01`;
        const simCfg = {
            basicSalary: cleanBasic,
            isIntegral: Boolean(isIntegral),
            frequency: freq,
            payDay: String(payDay || (freq === 'biweekly' ? '15' : '30')),
            customPayDay1: Math.max(1, Math.min(31, parseInt(customPayDay1, 10) || 15)),
            customPayDay2: Math.max(1, Math.min(31, parseInt(customPayDay2, 10) || 30)),
            biweeklyRetMode: 'prorated',
            transportAuto: true,
            transportPayNet: true,
            transportInBenefits: true,
            hasNonSalary: false,
            nonSalary: 0,
            nonSalaryItems: [],
            retProc: '1',
            retPct: 0,
            startDate: startIso,
            syncBudget: true
        };
        const m = calculateLaborMetrics(simCfg, currentDate);
        const mandatoryDeductions = round2((m.health || 0) + (m.pension || 0) + (m.fsp || 0) + (m.ret || 0));
        return {
            ok: true,
            basic: cleanBasic,
            isIntegral: Boolean(m.isIntegral),
            canBeIntegral: Boolean(m.canBeIntegral),
            minIntegral13Smmlv: round2(m.minIntegral13Smmlv || 0),
            ibc: round2(m.ibc || 0),
            frequency: freq,
            transportAid: round2(m.effectiveTransport || 0),
            health: round2(m.health || 0),
            pension: round2(m.pension || 0),
            fsp: round2(m.fsp || 0),
            ret: round2(m.ret || 0),
            deductions: mandatoryDeductions,
            net: round2(m.net || 0),
            net1Q: round2(m.net1Q || 0),
            net2Q: round2(m.net2Q || 0),
            halfPrimaNeta: round2(m.halfPrimaDecNeta ?? m.halfPrimaNeta ?? 0)
        };
    };

    const commitQuickStartWizard = (payload = {}) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || financeData.isDemoMode) {
            return { ok: false, reason: 'La bóveda está bloqueada.' };
        }

        const now = new Date();
        const currYear = now.getFullYear();
        const currMonthIdx = now.getMonth();
        const currMonthId = getMonthId(now);
        const sanitizeLabel = (raw, fallback = '') => {
            const cleaned = stripLeadingEmoji(String(raw || ''))
                .replace(/[<>]/g, '')
                .replace(/::/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
            return cleaned || fallback;
        };

        const ensureParentCategory = (type, desiredName, isFixedDefault = false) => {
            const cleanType = type === 'income' ? 'income' : 'expense';
            if (!financeData.categories) financeData.categories = { expense: [], income: [] };
            if (!Array.isArray(financeData.categories[cleanType])) financeData.categories[cleanType] = [];
            const targetNorm = normalizeCategoryName(sanitizeLabel(desiredName));
            let found = financeData.categories[cleanType].find(c => normalizeCategoryName(stripLeadingEmoji(c.name || '')) === targetNorm);
            if (!found) {
                const safeName = sanitizeLabel(desiredName, cleanType === 'income' ? 'Otros Ingresos' : 'Otros Gastos');
                found = {
                    name: safeName,
                    icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(safeName, cleanType) : 'layers',
                    isArchived: false,
                    isFixed: Boolean(isFixedDefault),
                    rollover: 'none',
                    subcategories: []
                };
                financeData.categories[cleanType].push(found);
            } else {
                found.isArchived = false;
            }
            if (!Array.isArray(found.subcategories)) found.subcategories = [];
            return found;
        };

        const usedTxIds = new Set((financeData.transactions || []).map(t => Number(t.id)));
        const nextSafeTxId = (seedMs = Date.now()) => {
            let candidate = Math.floor(seedMs) + Math.floor(Math.random() * 400);
            while (usedTxIds.has(candidate)) candidate += 1;
            usedTxIds.add(candidate);
            return candidate;
        };

        const clampIsoDate = (yr, mIdx, dayNum) => {
            const probe = new Date(yr, mIdx, 1);
            const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
            const safeDay = Math.max(1, Math.min(dayNum, maxD));
            return `${probe.getFullYear()}-${String(probe.getMonth() + 1).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
        };

        // 1. Cuenta principal + naturaleza exacta + predeterminada + regla legal 4x1000 Colombia
        let resolvedAccountId = getDefaultAccountId(true) || 'Efectivo';
        let resolvedAccountSubType = 'savings';
        let resolvedIsDefault = false;
        let accountCreatedOrUpdated = false;

        const activeWizardMode = typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'expert';
        const isExpertWizard = activeWizardMode === 'expert';
        const isEssentialWizard = activeWizardMode === 'essential';

        if (payload.account && typeof payload.account === 'object') {
            const subTypeRaw = String(payload.account.accountSubType || 'savings');
            const allowedSubTypes = isExpertWizard ? ['savings', 'checking', 'wallet', 'cash'] : ['savings', 'wallet', 'cash'];
            const validSubType = allowedSubTypes.includes(subTypeRaw) ? subTypeRaw : 'savings';
            const rawAccName = validSubType === 'cash'
                ? 'Efectivo'
                : sanitizeLabel(payload.account.name, '');

            if (rawAccName) {
                if (!Array.isArray(financeData.customAccounts)) financeData.customAccounts = [];
                const isCashEfectivo = validSubType === 'cash' || normalizeCategoryName(rawAccName) === 'efectivo';
                const finalAccId = isCashEfectivo ? 'Efectivo' : rawAccName;
                const effSubType = isCashEfectivo ? 'cash' : validSubType;
                const makeDefaultAcc = payload.account.makeDefault !== undefined ? Boolean(payload.account.makeDefault) : true;
                // Solo en Modo Experto se aplica la marcación explícita de 350 UVT desde el asistente
                const markExempt350 = isExpertWizard && effSubType === 'savings' && Boolean(payload.account.gmfExempt);

                financeData.customAccounts.forEach(a => {
                    if (!a) return;
                    if (makeDefaultAcc && String(a.id).toLowerCase() !== finalAccId.toLowerCase()) {
                        a.isDefault = false;
                    }
                    if (a.category === 'asset' && markExempt350 && String(a.id).toLowerCase() !== finalAccId.toLowerCase()) {
                        a.gmfExempt = false;
                    }
                });

                let accObj = financeData.customAccounts.find(a => String(a.id).toLowerCase() === finalAccId.toLowerCase());
                if (!accObj) {
                    accObj = {
                        id: finalAccId,
                        name: finalAccId,
                        category: 'asset',
                        accountSubType: effSubType,
                        isDefault: makeDefaultAcc,
                        showWhenZero: true,
                        gmfExempt: markExempt350,
                        gmfReviewed: isExpertWizard && !isCashEfectivo
                    };
                    financeData.customAccounts.push(accObj);
                } else {
                    accObj.isDefault = makeDefaultAcc;
                    accObj.showWhenZero = true;
                    accObj.accountSubType = effSubType;
                    if (isExpertWizard) {
                        accObj.gmfExempt = markExempt350;
                        if (!isCashEfectivo) accObj.gmfReviewed = true;
                    }
                }

                resolvedAccountId = accObj.id;
                resolvedAccountSubType = effSubType;
                resolvedIsDefault = Boolean(accObj.isDefault);
                accountCreatedOrUpdated = true;

                const hasBalanceInput = payload.account.initialBalance !== null
                    && payload.account.initialBalance !== undefined
                    && payload.account.initialBalance !== '';

                if (hasBalanceInput) {
                    const targetBalance = Math.max(0, round2(Number(payload.account.initialBalance) || 0));
                    const snapNow = computeBalancesUpTo(currMonthId);
                    const currentAccBal = round2(snapNow?.bals?.[resolvedAccountId] || 0);
                    const diffBal = round2(targetBalance - currentAccBal);

                    if (Math.abs(diffBal) > 0) {
                        financeData.transactions.push({
                            id: nextSafeTxId(now.getTime()),
                            monthId: currMonthId,
                            type: diffBal > 0 ? 'income' : 'expense',
                            status: 'closed',
                            account: resolvedAccountId,
                            description: 'Saldo Inicial',
                            amount: round2(Math.abs(diffBal)),
                            date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
                            isAdjustment: true
                        });
                    }
                }
            }
        }

        // 1B. Efectivo y billeteras digitales adicionales (opcionales en Paso 1)
        let extraAccountsCount = 0;
        if (Array.isArray(payload.extraAccounts) && payload.extraAccounts.length > 0) {
            if (!Array.isArray(financeData.customAccounts)) financeData.customAccounts = [];
            const seenExtraIds = new Set([String(resolvedAccountId || '').toLowerCase()]);

            payload.extraAccounts.forEach((rawExtra, extraIdx) => {
                if (!rawExtra || typeof rawExtra !== 'object') return;
                const subType = rawExtra.accountSubType === 'cash' ? 'cash' : 'wallet';
                const cleanExtraName = subType === 'cash'
                    ? 'Efectivo'
                    : sanitizeLabel(rawExtra.name, '');
                if (!cleanExtraName) return;

                const isCashExtra = subType === 'cash' || normalizeCategoryName(cleanExtraName) === 'efectivo';
                const finalExtraId = isCashExtra ? 'Efectivo' : cleanExtraName;
                const dedupKey = finalExtraId.toLowerCase();
                if (seenExtraIds.has(dedupKey)) return;
                seenExtraIds.add(dedupKey);

                const hasExtraBal = rawExtra.initialBalance !== null
                    && rawExtra.initialBalance !== undefined
                    && rawExtra.initialBalance !== '';
                const targetExtraBal = hasExtraBal ? Math.max(0, round2(Number(rawExtra.initialBalance) || 0)) : 0;

                if (isCashExtra && targetExtraBal <= 0) return;

                let extraAccObj = financeData.customAccounts.find(a => String(a.id).toLowerCase() === dedupKey);
                if (!extraAccObj) {
                    extraAccObj = {
                        id: finalExtraId,
                        name: finalExtraId,
                        category: 'asset',
                        accountSubType: isCashExtra ? 'cash' : 'wallet',
                        isDefault: false,
                        showWhenZero: true,
                        gmfExempt: false,
                        gmfReviewed: isExpertWizard
                    };
                    financeData.customAccounts.push(extraAccObj);
                } else {
                    extraAccObj.showWhenZero = true;
                    extraAccObj.accountSubType = isCashExtra ? 'cash' : 'wallet';
                    if (isExpertWizard && !isCashExtra) extraAccObj.gmfReviewed = true;
                }

                extraAccountsCount += 1;

                if (hasExtraBal) {
                    const snapNow = computeBalancesUpTo(currMonthId);
                    const currBal = round2(snapNow?.bals?.[finalExtraId] || 0);
                    const diffBal = round2(targetExtraBal - currBal);
                    if (Math.abs(diffBal) > 0) {
                        financeData.transactions.push({
                            id: nextSafeTxId(now.getTime() + extraIdx + 1),
                            monthId: currMonthId,
                            type: diffBal > 0 ? 'income' : 'expense',
                            status: 'closed',
                            account: finalExtraId,
                            description: 'Saldo Inicial',
                            amount: round2(Math.abs(diffBal)),
                            date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
                            isAdjustment: true
                        });
                    }
                }
            });
        }

        // 2. Ingreso principal: Salario base por contrato (Nómina CO) o Independiente / Otro
        let savedContractSalary = false;
        let savedIndependentIncome = false;
        let estimatedMonthlyNetIncome = 0;

        if (payload.income && typeof payload.income === 'object') {
            const incMode = payload.income.mode === 'independent'
                ? 'independent'
                : (payload.income.mode === 'contract' ? 'contract' : 'skip');

            if (incMode === 'contract') {
                const cleanBasic = Math.max(0, round2(Number(payload.income.basicSalary) || 0));
                if (cleanBasic > 0) {
                    const freq = payload.income.frequency === 'biweekly' ? 'biweekly' : 'monthly';
                    const payDayMode = String(payload.income.payDay || (freq === 'biweekly' ? '15' : '30'));
                    const cDay1 = Math.max(1, Math.min(31, parseInt(payload.income.customPayDay1, 10) || 15));
                    const cDay2 = Math.max(1, Math.min(31, parseInt(payload.income.customPayDay2, 10) || 30));
                    const prevSal = safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) || {};

                    const nextSalCfg = {
                        ...prevSal,
                        basicSalary: cleanBasic,
                        isIntegral: Boolean(payload.income.isIntegral),
                        frequency: freq,
                        payDay: payDayMode,
                        customPayDay1: cDay1,
                        customPayDay2: cDay2,
                        biweeklyRetMode: prevSal.biweeklyRetMode || 'prorated',
                        transportAuto: prevSal.transportAuto !== undefined ? prevSal.transportAuto : true,
                        transportPayNet: prevSal.transportPayNet !== undefined ? prevSal.transportPayNet : true,
                        transportInBenefits: prevSal.transportInBenefits !== undefined ? prevSal.transportInBenefits : true,
                        hasNonSalary: Boolean(prevSal.hasNonSalary),
                        nonSalary: round2(prevSal.nonSalary || 0),
                        nonSalaryItems: Array.isArray(prevSal.nonSalaryItems) ? prevSal.nonSalaryItems : [],
                        retProc: prevSal.retProc !== undefined ? String(prevSal.retProc) : '1',
                        retPct: round2(prevSal.retPct || 0),
                        startDate: prevSal.startDate || `${currYear}-01-01`,
                        syncBudget: true
                    };

                    localStorage.setItem('myFinancesSalary', JSON.stringify(nextSalCfg));
                    if (!financeData.preferences) financeData.preferences = {};
                    financeData.preferences.syncSalaryRecurring = true;

                    const salMetrics = typeof calculateLaborMetrics === 'function'
                        ? calculateLaborMetrics(nextSalCfg, now)
                        : null;
                    estimatedMonthlyNetIncome = round2(salMetrics?.net || cleanBasic);

                    const salCatObj = ensureParentCategory('income', 'Salario / Nómina', true);
                    if (estimatedMonthlyNetIncome > 0) {
                        if (!financeData.categoryBudgets || typeof financeData.categoryBudgets !== 'object') {
                            financeData.categoryBudgets = {};
                        }
                        financeData.categoryBudgets[salCatObj.name] = estimatedMonthlyNetIncome;
                    }
                    savedContractSalary = true;
                }
            } else if (incMode === 'independent') {
                const cleanIndepAmt = Math.max(0, round2(Number(payload.income.monthlyAmount) || 0));
                if (cleanIndepAmt > 0) {
                    const incCatObj = ensureParentCategory('income', 'Honorarios / Ventas', false);
                    if (isEssentialWizard) {
                        if (!financeData.categoryBudgets || typeof financeData.categoryBudgets !== 'object') {
                            financeData.categoryBudgets = {};
                        }
                        financeData.categoryBudgets[incCatObj.name] = cleanIndepAmt;
                        estimatedMonthlyNetIncome = cleanIndepAmt;
                        savedIndependentIncome = true;
                    } else {
                        const incLabel = sanitizeLabel(payload.income.label, 'Ingreso Principal');
                        const incSubName = 'Ingreso Principal';
                        const incDay = Math.max(1, Math.min(31, parseInt(payload.income.day, 10) || 30));
                        const alreadyReceived = Boolean(payload.income.alreadyReceived);
                        const nextIncIso = alreadyReceived
                            ? clampIsoDate(currYear, currMonthIdx + 1, incDay)
                            : clampIsoDate(currYear, currMonthIdx, incDay);

                        if (!Array.isArray(financeData.subscriptions)) financeData.subscriptions = [];
                        const indepId = 'Sub_QS_Indep_Main';
                        const indepPayload = {
                            id: indepId,
                            type: 'income',
                            name: incLabel,
                            amount: cleanIndepAmt,
                            currency: 'COP',
                            cycle: 'monthly',
                            nextBillingDate: nextIncIso,
                            endDate: '',
                            autoPay: false,
                            autoPayConfiguredAt: '',
                            accountId: resolvedAccountId,
                            category: incCatObj.name,
                            subcategory: incSubName,
                            reserveInBudget: true,
                            prorateMode: 'monthly',
                            reminderDays: 2,
                            status: 'active',
                            lastPaidMonthId: alreadyReceived ? currMonthId : ''
                        };

                        const exIdx = financeData.subscriptions.findIndex(s => String(s.id) === indepId);
                        let savedIndepRef = indepPayload;
                        if (exIdx !== -1) {
                            financeData.subscriptions[exIdx] = { ...financeData.subscriptions[exIdx], ...indepPayload };
                            savedIndepRef = financeData.subscriptions[exIdx];
                        } else {
                            financeData.subscriptions.push(indepPayload);
                        }

                        syncRecurringToBudgetSubcat(savedIndepRef, { createSubcatIfMissing: true });
                        estimatedMonthlyNetIncome = cleanIndepAmt;
                        savedIndependentIncome = true;
                    }
                }
            }
        }

        // 3. Pagos fijos y servicios desglosados -> Recurrentes + Subcategoría Presupuesto + OmniModal
        let fixedCount = 0;
        let fixedTotalMonthly = 0;

        if (!isEssentialWizard && Array.isArray(payload.fixedBills)) {
            if (!Array.isArray(financeData.subscriptions)) financeData.subscriptions = [];

            payload.fixedBills.forEach((rawBill, idx) => {
                if (!rawBill || typeof rawBill !== 'object') return;
                const billAmt = Math.max(0, round2(Number(rawBill.amount) || 0));
                if (billAmt <= 0) return;

                const cleanName = sanitizeLabel(rawBill.label || rawBill.name, `Pago fijo ${idx + 1}`);
                const parentCatName = sanitizeLabel(rawBill.category, 'Vivienda y Servicios');
                const catObj = ensureParentCategory('expense', parentCatName, true);

                let subcatName = sanitizeLabel(rawBill.subcategory, cleanName);
                if (!subcatName || normalizeCategoryName(subcatName) === 'general') {
                    subcatName = cleanName;
                }

                const billCycle = rawBill.cycle === 'bimonthly' ? 'bimonthly' : 'monthly';
                const advanceMonths = billCycle === 'bimonthly' ? 2 : 1;
                const billDay = Math.max(1, Math.min(31, parseInt(rawBill.day, 10) || 15));
                const paidThisMonth = Boolean(rawBill.alreadyPaid);
                const nextBillIso = paidThisMonth
                    ? clampIsoDate(currYear, currMonthIdx + advanceMonths, billDay)
                    : clampIsoDate(currYear, currMonthIdx, billDay);

                const slugKey = normalizeCategoryName(`${catObj.name}_${subcatName}`).replace(/[^a-z0-9]+/g, '_').slice(0, 36) || `item_${idx}`;
                const deterministicSubId = `Sub_QS_${slugKey}`;

                const existingSubIdx = financeData.subscriptions.findIndex(s =>
                    String(s.id) === deterministicSubId ||
                    (s.status === 'active' &&
                        s.type !== 'income' &&
                        normalizeCategoryName(String(s.category || '').split('::')[0]) === normalizeCategoryName(catObj.name) &&
                        normalizeCategoryName(s.subcategory || '') === normalizeCategoryName(subcatName))
                );

                const subPayload = {
                    type: 'expense',
                    name: cleanName,
                    amount: billAmt,
                    currency: 'COP',
                    cycle: billCycle,
                    nextBillingDate: nextBillIso,
                    endDate: '',
                    autoPay: false,
                    autoPayConfiguredAt: '',
                    accountId: resolvedAccountId,
                    category: catObj.name,
                    subcategory: subcatName,
                    reserveInBudget: true,
                    prorateMode: 'monthly',
                    reminderDays: 3,
                    status: 'active',
                    lastPaidMonthId: paidThisMonth ? currMonthId : ''
                };

                let savedSubRef = null;
                if (existingSubIdx !== -1) {
                    financeData.subscriptions[existingSubIdx] = {
                        ...financeData.subscriptions[existingSubIdx],
                        ...subPayload
                    };
                    savedSubRef = financeData.subscriptions[existingSubIdx];
                } else {
                    savedSubRef = { id: deterministicSubId, ...subPayload };
                    financeData.subscriptions.push(savedSubRef);
                }

                syncRecurringToBudgetSubcat(savedSubRef, { createSubcatIfMissing: true });
                const monthlyEq = billCycle === 'bimonthly' ? round2(billAmt / 2) : billAmt;
                fixedCount += 1;
                fixedTotalMonthly = round2(fixedTotalMonthly + monthlyEq);
            });
        }

        // 4. Presupuesto cotidiano (en Esencial asigna tope directo por categoría; en Intermedio/Experto por subcategoría)
        let variableCount = 0;
        let variableTotalMonthly = 0;

        if (Array.isArray(payload.variableBudgets)) {
            const essentialParentTotals = new Map();

            payload.variableBudgets.forEach((rawVar, idx) => {
                if (!rawVar || typeof rawVar !== 'object') return;
                const varAmt = Math.max(0, round2(Number(rawVar.amount) || 0));
                if (varAmt <= 0) return;

                const parentCatName = sanitizeLabel(rawVar.category, 'Alimentación');
                const catObj = ensureParentCategory('expense', parentCatName, false);

                if (isEssentialWizard) {
                    essentialParentTotals.set(catObj.name, round2((essentialParentTotals.get(catObj.name) || 0) + varAmt));
                } else {
                    let subcatName = sanitizeLabel(rawVar.subcategory || rawVar.label, `Variable ${idx + 1}`);
                    if (!subcatName || normalizeCategoryName(subcatName) === 'general') {
                        subcatName = sanitizeLabel(rawVar.label, `Presupuesto ${idx + 1}`);
                    }

                    let subObj = catObj.subcategories.find(s => normalizeCategoryName(s.name || '') === normalizeCategoryName(subcatName));
                    if (!subObj) {
                        subObj = {
                            name: subcatName,
                            icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(subcatName, 'expense') : (catObj.icon || 'layers'),
                            limit: varAmt,
                            isArchived: false,
                            isFixed: false,
                            frequency: 'monthly',
                            startMonth: 0,
                            rollover: 'none',
                            isMonthly: false,
                            months: []
                        };
                        catObj.subcategories.push(subObj);
                    } else {
                        subObj.isArchived = false;
                        subObj.isFixed = false;
                        subObj.isMonthly = false;
                        subObj.months = [];
                        subObj.frequency = 'monthly';
                        subObj.limit = varAmt;
                    }
                }

                variableCount += 1;
                variableTotalMonthly = round2(variableTotalMonthly + varAmt);
            });

            if (isEssentialWizard && essentialParentTotals.size > 0) {
                if (!financeData.categoryBudgets || typeof financeData.categoryBudgets !== 'object') {
                    financeData.categoryBudgets = {};
                }
                essentialParentTotals.forEach((totAmt, catKey) => {
                    financeData.categoryBudgets[catKey] = totAmt;
                });
            }
        }

        if (!financeData.preferences || typeof financeData.preferences !== 'object') {
            financeData.preferences = {};
        }
        financeData.preferences.quickStartCompleted = true;
    const pendingSavGoal = round2(Number(payload.savingsTargetMonthly || globalThis._qsPendingSavingsGoal || 0));
    if (pendingSavGoal > 0) {
        financeData.preferences.monthlySavingsGoal = pendingSavGoal;
    }
    const pendingOrigin = String(payload.onboardingOrigin || globalThis._selectedOnboardingOrigin || '').trim();
    if (pendingOrigin && LUMEN_ONBOARDING_ORIGINS.some(o => o.id === pendingOrigin)) {
        financeData.preferences.onboardingOrigin = pendingOrigin;
    }
    delete globalThis._qsPendingSavingsGoal;

        localStorage.setItem('myFinances', JSON.stringify(financeData));

        return {
            ok: true,
            accountId: resolvedAccountId,
            accountSubType: resolvedAccountSubType,
            isDefaultAccount: resolvedIsDefault,
            accountCreatedOrUpdated,
            extraAccountsCount,
            savedContractSalary,
            savedIndependentIncome,
            estimatedMonthlyNetIncome,
            fixedCount,
            fixedTotalMonthly,
            variableCount,
            variableTotalMonthly,
            totalPlannedOutflow: round2(fixedTotalMonthly + variableTotalMonthly),
            estimatedFreeMonthlyMargin: round2(estimatedMonthlyNetIncome - fixedTotalMonthly - variableTotalMonthly)
        };
    };

    globalThis.LUMEN_QUICK_START_CATALOG = LUMEN_QUICK_START_CATALOG;
    globalThis.getQuickStartGmfPolicy = getQuickStartGmfPolicy;
    globalThis.previewQuickStartLaborSalary = previewQuickStartLaborSalary;
    const LUMEN_ONBOARDING_ORIGINS = Object.freeze([
        Object.freeze({
            id: 'zero',
            label: 'Primera vez',
            recommendedMode: 'essential',
            hint: 'Base recomendada: Modo Esencial, enfoque directo y sin configuración técnica.'
        }),
        Object.freeze({
            id: 'notes',
            label: 'Notas o papel',
            recommendedMode: 'essential',
            hint: 'Base recomendada: Modo Esencial, registro ágil con calculadora local y balance diario.'
        }),
        Object.freeze({
            id: 'other_app',
            label: 'Vengo de otra app',
            recommendedMode: 'intermediate',
            hint: 'Base recomendada: Modo Intermedio, incluye recurrentes, tarjetas a cuotas y bolsillos.'
        }),
        Object.freeze({
            id: 'excel',
            label: 'Hoja de cálculo',
            recommendedMode: 'expert',
            hint: 'Base recomendada: Modo Experto, habilita importación CSV, matriz anual 12M y Lumen en PC.'
        })
    ]);

    const buildQuickStartSuggestedBudget = ({
        netIncome = 0,
        fixedTotal = 0,
        savingsPct = 20,
        variableItems = null
    } = {}) => {
        const cleanIncome = Math.max(0, round2(Number(netIncome) || 0));
        const cleanFixed = Math.max(0, round2(Number(fixedTotal) || 0));
        const rawPct = Number(savingsPct);
        const targetPct = Number.isFinite(rawPct) ? Math.max(0, Math.min(60, Math.round(rawPct))) : 20;
        const catalogVars = Array.isArray(variableItems) && variableItems.length > 0
            ? variableItems
            : (LUMEN_QUICK_START_CATALOG.variableBudgets || []);

        if (cleanIncome <= 0 || catalogVars.length === 0) {
            return {
                ok: false,
                netIncome: cleanIncome,
                fixedTotal: cleanFixed,
                savingsPct: targetPct,
                effectiveSavingsPct: 0,
                savingsTarget: 0,
                availableForVariables: 0,
                cappedByFixed: false,
                items: []
            };
        }

        const freeAfterFixed = Math.max(0, round2(cleanIncome - cleanFixed));
        const desiredSavings = round2(cleanIncome * (targetPct / 100));
        const savingsTarget = Math.min(freeAfterFixed, Math.round(desiredSavings / 1000) * 1000);
        const cappedByFixed = desiredSavings > freeAfterFixed + 1;
        const availableForVariables = Math.max(0, round2(freeAfterFixed - savingsTarget));

        const defaultWeights = {
            mercado: 0.42,
            restaurantes: 0.18,
            transporte_var: 0.22,
            personales: 0.18
        };
        const rawWeights = catalogVars.map((v) => {
            const w = (Number.isFinite(Number(v.weight)) && Number(v.weight) > 0) ? Number(v.weight) : defaultWeights[v.id];
            return Number.isFinite(w) && w > 0 ? w : (1 / catalogVars.length);
        });
        const weightSum = rawWeights.reduce((acc, w) => acc + w, 0) || 1;
        const stepUnit = availableForVariables >= 100000 ? 10000 : (availableForVariables >= 10000 ? 1000 : 1);

        const items = catalogVars.map((v, idx) => {
            const share = rawWeights[idx] / weightSum;
            const approx = Math.floor((availableForVariables * share) / stepUnit) * stepUnit;
            return {
                id: v.id,
                label: v.label,
                category: v.category,
                subcategory: v.subcategory,
                pctOfVariables: Math.round(share * 100),
                amount: Math.max(0, round2(approx))
            };
        });

        const assignedSum = round2(items.reduce((acc, it) => acc + it.amount, 0));
        const remainder = round2(availableForVariables - assignedSum);
        if (items.length > 0 && Math.abs(remainder) > 0) {
            items[0].amount = Math.max(0, round2(items[0].amount + remainder));
        }

        const totalAllocated = round2(cleanFixed + savingsTarget + items.reduce((acc, it) => acc + it.amount, 0));
        const effectiveSavingsPct = cleanIncome > 0 ? round2((savingsTarget / cleanIncome) * 100) : 0;

        return {
            ok: true,
            netIncome: cleanIncome,
            fixedTotal: cleanFixed,
            savingsPct: targetPct,
            effectiveSavingsPct,
            savingsTarget,
            availableForVariables,
            totalAllocated,
            cappedByFixed,
            items
        };
    };

    globalThis.LUMEN_ONBOARDING_ORIGINS = LUMEN_ONBOARDING_ORIGINS;
    globalThis.buildQuickStartSuggestedBudget = buildQuickStartSuggestedBudget;
    globalThis.commitQuickStartWizard = commitQuickStartWizard;

    const evaluateStarterChecklist = () => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData || financeData.isDemoMode) {
            return { visible: false, steps: [], completedCount: 0, totalCount: 4 };
        }

        const prefs = financeData.preferences || {};
        if (prefs.starterGuideDismissed === true) {
            return { visible: false, steps: [], completedCount: 0, totalCount: 4 };
        }

        const activeTxs = (financeData.transactions || []).filter(t => t && !t.isDeleted);
        const realNonAdjTxs = activeTxs.filter(t => !t.isAdjustment);
        const customAccs = financeData.customAccounts || [];
        const pockets = financeData.pockets || [];

        const isFreshDatabase = realNonAdjTxs.length === 0
            && pockets.length === 0
            && customAccs.length <= 1
            && activeTxs.length === 0;

        if (prefs.showStarterGuide !== true && !isFreshDatabase) {
            return { visible: false, steps: [], completedCount: 0, totalCount: 4 };
        }

        const activeMode = typeof globalThis.getLumenMode === 'function' ? globalThis.getLumenMode() : 'expert';
        const rawFocusId = LUMEN_FOCUS_PRESETS[prefs.primaryFocusGoal]?.id || 'control_daily';
        const focusId = (rawFocusId === 'payroll' && activeMode !== 'expert') ? 'control_daily' : rawFocusId;

        const hasConfiguredAccount = customAccs.some(a => a && a.id !== 'Efectivo' && !String(a.id).startsWith('CxC_'))
            || activeTxs.some(t => t.account === 'Efectivo' || t.toAccount === 'Efectivo');

        const step1Subtitle = activeMode === 'essential'
            ? 'Tu cuenta principal, ingreso mensual y presupuesto'
            : 'Cuenta hoy, ingreso, pagos fijos y presupuesto';

        const step1 = (!hasConfiguredAccount && !prefs.quickStartCompleted)
            ? {
                id: 'step_account',
                title: 'Arma tu base en 1 minuto',
                eta: '1 min',
                subtitle: step1Subtitle,
                actionKey: 'quick_start',
                actionLabel: 'Iniciar',
                done: false
            }
            : {
                id: 'step_account',
                title: 'Configura tu cuenta principal y saldo',
                eta: '1 min',
                subtitle: 'Agrega tu banco, billetera o efectivo real',
                actionKey: 'accounts',
                actionLabel: 'Cuentas',
                done: hasConfiguredAccount
            };

        const hasFirstRealTx = realNonAdjTxs.length > 0;

        let goalStep = {
            id: 'goal_budget',
            title: 'Define tus topes del mes',
            eta: '1 min',
            subtitle: activeMode === 'essential'
                ? 'Fija un tope global o límites simples por categoría'
                : 'Pagos fijos en recurrentes o gastos diarios',
            actionKey: 'budget',
            actionLabel: 'Presupuesto',
            done: false
        };

        if (focusId === 'debts') {
            const hasLiability = customAccs.some(a => a && (a.category === 'credit_card' || a.category === 'debt'));
            goalStep = {
                id: 'goal_debts',
                title: 'Registra tu tarjeta o préstamo',
                eta: '1 min',
                subtitle: activeMode === 'essential'
                    ? 'Lleva al día tu saldo usado y fecha de pago'
                    : 'Con día de corte y pago para proyectar cuotas',
                actionKey: 'debts',
                actionLabel: 'Agregar',
                done: hasLiability
            };
        } else if (focusId === 'savings') {
            const cdtsList = activeMode === 'expert' ? safeJsonParse(localStorage.getItem('lumen_cdts_v1'), []) : [];
            const hasSavings = pockets.length > 0 || (Array.isArray(cdtsList) && cdtsList.length > 0);
            goalStep = {
                id: 'goal_savings',
                title: 'Crea tu primer bolsillo de ahorro',
                eta: '1 min',
                subtitle: 'Separa tus metas del dinero de gasto diario',
                actionKey: 'savings',
                actionLabel: 'Crear bolsillo',
                done: hasSavings
            };
        } else if (focusId === 'payroll') {
            const salCfg = safeJsonParse(localStorage.getItem('myFinancesSalary'), null);
            const hasSalary = Boolean(salCfg && Number(salCfg.basicSalary) > 0);
            goalStep = {
                id: 'goal_payroll',
                title: 'Configura tu salario y prestaciones',
                eta: '1 min',
                subtitle: 'Calcula neto, prima, cesantías y retención',
                actionKey: 'payroll',
                actionLabel: 'Configurar',
                done: hasSalary
            };
        } else {
            const mIdx = currentDate.getMonth();
            const yr = currentDate.getFullYear();
            const hasCatBudget = (financeData.categories?.expense || []).some(c => !c.isArchived && getCategoryLimitForMonth(c, mIdx, yr) > 0);
            const hasGlobalBudget = Boolean(prefs.useGlobalMonthlyBudget && round2(financeData.monthlyBudget || 0) > 0);
            goalStep.done = hasCatBudget || hasGlobalBudget;
        }

        const hasProtectionReady = Boolean(prefs.notifPromptReviewed || prefs.hasExportedBackup);

        const steps = [
            step1,
            {
                id: 'step_tx',
                title: 'Registra tu primer gasto o ingreso',
            eta: '30 s',
                subtitle: 'Toca (+) y anótalo en menos de 5 segundos',
                actionKey: 'new_tx',
                actionLabel: 'Registrar',
                done: hasFirstRealTx
            },
            goalStep,
            {
                id: 'step_protect',
                title: 'Activa tus avisos de vencimiento',
            eta: '30 s',
                subtitle: 'Recibe alertas locales sin exponer tus saldos',
                actionKey: 'notifications',
                actionLabel: 'Revisar',
                done: hasProtectionReady
            }
        ];

        const completedCount = steps.filter(s => s.done).length;
        if (completedCount >= steps.length) {
            return { visible: false, allCompleted: true, steps, completedCount, totalCount: steps.length };
        }

        return {
            visible: true,
            allCompleted: false,
            collapsed: Boolean(prefs.starterGuideCollapsed),
            focusId,
            completedCount,
            totalCount: steps.length,
            pct: Math.round((completedCount / steps.length) * 100),
            steps
        };
    };

    globalThis.evaluateStarterChecklist = evaluateStarterChecklist;

    const api = Object.freeze({
        LUMEN_DEFAULT_HOME_WIDGETS,
        LUMEN_FOCUS_PRESETS,
        applyFocusPresetToPreferences,
        LUMEN_QUICK_START_CATALOG,
        getQuickStartGmfPolicy,
        previewQuickStartLaborSalary,
        LUMEN_ONBOARDING_ORIGINS,
        buildQuickStartSuggestedBudget,
        commitQuickStartWizard,
        evaluateStarterChecklist
    });

    Object.assign(globalThis, api);
    globalThis.LumenOnboarding = api;
})();