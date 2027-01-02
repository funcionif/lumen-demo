// ============================================================
// JS/VIEW-TRANSACTIONS.JS — MÓDULO REGISTRO INTELIGENTE (FASE 3)
// Propósito único: UX/UI adaptativa y Progressive Disclosure
// conservando el 100% de funciones y contratos de #transaction-modal.
// ============================================================

(() => {
    'use strict';

    const MODAL_ID = 'transaction-modal';
    const FORM_ID = 'transaction-form';
    const LS_LAST_ACCOUNT_KEY = 'lumen_tx_last_acc_by_type_v1';

    let allocationUserExpanded = false;
    let advancedUserExpanded = false;
    let lastModalSessionKey = '';

    const icon = (name, size = 15) => {
        if (typeof window.renderIcon === 'function') {
            try { return window.renderIcon(name, size); } catch (_) {}
        }
        if (window.LumenUI?.iconSvg) {
            try { return window.LumenUI.iconSvg(name, size); } catch (_) {}
        }
        return '';
    };

    const esc = (str) => (window.escapeHtml ? window.escapeHtml(str) : String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;'));

    const getCurrentType = () => {
        const val = document.getElementById('type')?.value || 'expense';
        return (val === 'income' || val === 'transfer') ? val : 'expense';
    };

    const isEditMode = () => Boolean(document.getElementById('edit-id')?.value);

    const getTypedAmount = () => {
        if (typeof window.parseMoneyInput === 'function') {
            try { return Math.max(0, Number(window.parseMoneyInput(document.getElementById('amount')?.value || '')) || 0); } catch (_) {}
        }
        return 0;
    };

    // --- 1. MEMORIA ADAPTATIVA DE ÚLTIMA CUENTA ---
    const readLastAccountsMap = () => {
        try {
            const raw = localStorage.getItem(LS_LAST_ACCOUNT_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (_) {
            return {};
        }
    };

    const saveLastAccountForType = (txType, accountId) => {
        if (!accountId || String(accountId).startsWith('CxC_')) return;
        if (typeof financeData !== 'undefined' && financeData?.preferences?.rememberAccount === false) return;
        try {
            const map = readLastAccountsMap();
            map[txType] = String(accountId);
            localStorage.setItem(LS_LAST_ACCOUNT_KEY, JSON.stringify(map));
        } catch (_) {}
    };

    const applyAdaptiveAccountMemory = () => {
        if (isEditMode()) return;
        if (typeof financeData !== 'undefined' && financeData?.preferences?.rememberAccount === false) return;
        if (typeof financeData !== 'undefined' && financeData?.tripMode?.active) return;

        const txType = getCurrentType();
        const accSel = document.getElementById('account');
        if (!accSel || accSel.dataset.userTouched === '1') return;

        const map = readLastAccountsMap();
        const rememberedId = map[txType];
        if (!rememberedId) return;

        const exists = Array.from(accSel.options).some((o) => String(o.value) === String(rememberedId));
        if (exists && String(accSel.value) !== String(rememberedId)) {
            accSel.value = rememberedId;
            accSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
    };

    const hasModeFeature = (featureKey) => {
        if (typeof window.hasLumenFeature === 'function') {
            return window.hasLumenFeature(featureKey);
        }
        return true;
    };

    // --- CATALOGO DE PERSONALIZACION DEL OMNI-MODAL POR PESTANA ---
    const TX_CUSTOMIZER_CATALOG = Object.freeze([
        // Vista principal
        { key: 'templates',        section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'intermediate', label: 'Plantillas r\u00E1pidas',             desc: 'Bot\u00F3n + Guardar plantilla y atajos frecuentes' },
        { key: 'smsImporter',      section: 'main',     tabs: ['expense', 'income'],             defaultMinMode: 'expert',       label: 'Pegar SMS bancario',                  desc: 'Autocompletar leyendo el mensaje del banco' },
        { key: 'multicurrency',    section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'expert',       label: 'Multimoneda (COP / USD / EUR)',       desc: 'Selector de divisa y tasa de cambio' },
        { key: 'budgetStrip',      section: 'main',     tabs: ['expense', 'income'],             defaultMinMode: 'essential',    label: 'Presupuesto disponible',              desc: 'Franja discreta de tope y gastado bajo el monto' },
        { key: 'descChips',        section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'essential',    label: 'Sugerencias en descripci\u00F3n',     desc: 'Chips r\u00E1pidos con tus conceptos frecuentes' },
        { key: 'receipt',          section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'essential',    label: 'Comprobante fotogr\u00E1fico (Recibo)', desc: 'Bot\u00F3n junto a la fecha para adjuntar foto o factura' },
        { key: 'postingDate',      section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'intermediate', label: 'Fecha contable / extracto',           desc: 'Ajustar fecha bancaria dentro de Cambiar fecha' },
        { key: 'pendingToggle',    section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'intermediate', label: 'Programar como pendiente',            desc: 'Switch en Cambiar fecha para no afectar saldo hoy' },
        { key: 'ccInstallments',   section: 'main',     tabs: ['expense', 'transfer'],           defaultMinMode: 'intermediate', label: 'Cuotas e intereses',                  desc: 'Diferido al usar tarjeta de cr\u00E9dito o cupo rotativo' },
        { key: 'debtAllocation',   section: 'main',     tabs: ['transfer'],                      defaultMinMode: 'essential',    label: 'Aplicaci\u00F3n del abono a deuda',   desc: 'Distribuir capital, intereses o cuotas al pagar cr\u00E9ditos' },
        { key: 'payrollShortcuts', section: 'main',     tabs: ['income'],                        defaultMinMode: 'expert',       label: 'Atajos y colilla de n\u00F3mina',     desc: 'Autocompletar salario, anticipos y deducciones' },
        { key: 'expenseSurcharge', section: 'main',     tabs: ['expense'],                       defaultMinMode: 'expert',       label: 'Separar mora, recargo o comisi\u00F3n', desc: 'Registrar cargo financiero aparte del gasto base' },
        { key: 'budgetVariance',   section: 'main',     tabs: ['expense', 'income'],             defaultMinMode: 'essential',    label: 'Diferencia y variaci\u00F3n (%)',     desc: 'Barra comparativa frente al presupuesto del mes' },
        { key: 'gmfImpact',        section: 'main',     tabs: ['expense', 'transfer'],           defaultMinMode: 'expert',       label: 'Impacto 4\u00D71000 (GMF)',           desc: 'C\u00E1lculo y control en vivo del impuesto bancario' },
        { key: 'lumiTips',         section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'intermediate', label: 'Consejos en vivo de Lumi',            desc: 'Avisos contextuales de quincena, corte y saldo' },
        { key: 'saveAndAnother',   section: 'main',     tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'essential',    label: 'Bot\u00F3n "+ Otro"',       desc: 'Guardar y registrar otro movimiento seguido' },

        // Dentro de Opciones adicionales
        { key: 'merchant',         section: 'advanced', tabs: ['expense', 'income'],             defaultMinMode: 'intermediate', label: 'Comercio / Lugar',                    desc: 'Establecimiento, tienda o entidad del movimiento', shortTag: 'Comercio' },
        { key: 'tags',             section: 'advanced', tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'expert',       label: 'Etiquetas (#tags)',                   desc: 'Agrupar y filtrar movimientos con etiquetas',      shortTag: 'Etiquetas' },
        { key: 'split',            section: 'advanced', tabs: ['expense', 'income'],             defaultMinMode: 'intermediate', label: 'Dividir movimiento',                  desc: 'Repartir un pago o ingreso en varias categor\u00EDas', shortTag: 'Dividir' },
        { key: 'sharedExpense',    section: 'advanced', tabs: ['expense'],                       defaultMinMode: 'intermediate', label: 'Gasto compartido',                    desc: 'Registrar cu\u00E1nto te deben otras personas',   shortTag: 'Compartido' },
        { key: 'coinRound',        section: 'advanced', tabs: ['expense'],                       defaultMinMode: 'intermediate', label: 'Ahorrar monedas del vuelto',          desc: 'Redondear pagos en efectivo hacia tu alcanc\u00EDa', shortTag: 'Vuelto' },
        { key: 'refundIncome',     section: 'advanced', tabs: ['income'],                        defaultMinMode: 'intermediate', label: 'Reembolso de un gasto',               desc: 'Descontar devoluci\u00F3n de una categor\u00EDa de gasto', shortTag: 'Reembolso' },
        { key: 'deferIncome',      section: 'advanced', tabs: ['income'],                        defaultMinMode: 'expert',       label: 'Imputar al pr\u00F3ximo mes',         desc: 'Recibir hoy pero contarlo en el siguiente ciclo',  shortTag: 'Pr\u00F3x. ciclo' },
        { key: 'recurrence',       section: 'advanced', tabs: ['expense', 'income', 'transfer'], defaultMinMode: 'intermediate', label: 'Repetir movimiento',                  desc: 'Generar repeticiones peri\u00F3dicas al guardar',  shortTag: 'Repetir' }
    ]);

    const CATALOG_BY_KEY = new Map(TX_CUSTOMIZER_CATALOG.map((item) => [item.key, item]));

    const getModeRankLocal = (m) => (m === 'essential' ? 1 : (m === 'intermediate' ? 2 : 3));
    const getActiveLumenModeLocal = () => {
        if (window.LumenModes?.getMode) return window.LumenModes.getMode();
        const attr = document.documentElement?.getAttribute('data-lumen-mode') || '';
        return (attr === 'essential' || attr === 'intermediate' || attr === 'expert') ? attr : 'expert';
    };

    // Lectura pura (nunca muta financeData mientras la boveda este bloqueada o en arranque)
    const readTxModalLayoutBranch = (txType) => {
        const layout = (typeof financeData !== 'undefined' && financeData?.preferences?.txModalLayout);
        if (!layout || typeof layout !== 'object' || Array.isArray(layout)) return null;
        const branch = layout[txType];
        return (branch && typeof branch === 'object' && !Array.isArray(branch)) ? branch : null;
    };

    // Escritura explicita (solo cuando el usuario mueve un switch o elige un preset)
    const ensureTxModalLayoutPrefsForWrite = () => {
        if (typeof financeData === 'undefined' || !financeData || Object.isFrozen(financeData)) {
            return { expense: {}, income: {}, transfer: {} };
        }
        if (!financeData.preferences || typeof financeData.preferences !== 'object') {
            financeData.preferences = {};
        }
        const prefs = financeData.preferences;
        if (!prefs.txModalLayout || typeof prefs.txModalLayout !== 'object' || Array.isArray(prefs.txModalLayout)) {
            prefs.txModalLayout = { expense: {}, income: {}, transfer: {} };
        }
        ['expense', 'income', 'transfer'].forEach((t) => {
            if (!prefs.txModalLayout[t] || typeof prefs.txModalLayout[t] !== 'object' || Array.isArray(prefs.txModalLayout[t])) {
                prefs.txModalLayout[t] = {};
            }
        });
        return prefs.txModalLayout;
    };

    const getDefaultForFeatureInMode = (featureKey, modeOverride = null) => {
        const meta = CATALOG_BY_KEY.get(featureKey);
        if (!meta) return true;
        const activeRank = getModeRankLocal(modeOverride || getActiveLumenModeLocal());
        const reqRank = getModeRankLocal(meta.defaultMinMode || 'essential');
        return activeRank >= reqRank;
    };

    const isTxFeatureEnabled = (featureKey, tabOverride = null) => {
        const txType = (tabOverride === 'expense' || tabOverride === 'income' || tabOverride === 'transfer')
            ? tabOverride
            : getCurrentType();
        const meta = CATALOG_BY_KEY.get(featureKey);
        if (!meta) return true;
        if (!meta.tabs.includes(txType)) return false;

        const branch = readTxModalLayoutBranch(txType);
        if (branch && typeof branch[featureKey] === 'boolean') {
            return branch[featureKey];
        }
        return getDefaultForFeatureInMode(featureKey);
    };

    window.isTxModalFeatureEnabled = isTxFeatureEnabled;

    // Evita reescrituras no-op del atributo class (previene bucles de MutationObserver en Chromium)
    const setClassFlag = (el, cls, shouldHave) => {
        if (!el) return;
        const has = el.classList.contains(cls);
        if (shouldHave && !has) el.classList.add(cls);
        else if (!shouldHave && has) el.classList.remove(cls);
    };

    const setCustHidden = (el, shouldHide) => {
        setClassFlag(el, 'tx-cust-hidden', Boolean(shouldHide));
    };

    let _applyingCustomLayout = false;
    let _syncingAdvSections = false;
    const isInternalDomSync = () => _applyingCustomLayout || _syncingAdvSections;

    const applyTxModalCustomLayout = () => {
        if (_applyingCustomLayout) return;
        const modal = document.getElementById(MODAL_ID);
        if (!modal) return;

        _applyingCustomLayout = true;
        try {
            modal.querySelectorAll('[data-min-mode]').forEach((node) => {
                node.removeAttribute('data-min-mode');
            });

            const txType = getCurrentType();
            const editing = isEditMode();

            const custBtn = document.getElementById('btn-open-tx-customizer');
            if (custBtn) {
                const branch = readTxModalLayoutBranch(txType);
                const hasCustomOverrides = Boolean(branch && Object.keys(branch).some((k) => typeof branch[k] === 'boolean'));
                setClassFlag(custBtn, 'is-customized', hasCustomOverrides);
            }

            // 1. Plantillas y Pegar SMS
            const allowTemplates = isTxFeatureEnabled('templates', txType);
            const allowSms = txType !== 'transfer' && !editing && isTxFeatureEnabled('smsImporter', txType);
            const tplStrip = document.getElementById('tx-templates-strip');
            const smsWrap = document.getElementById('tx-sms-importer-wrap');
            const smsBtn = document.getElementById('btn-toggle-sms-importer');
            const smsPanel = document.getElementById('tx-sms-importer-panel');

            const smsInsideTpl = Boolean(
                tplStrip && ((smsWrap && tplStrip.contains(smsWrap)) || (smsBtn && tplStrip.contains(smsBtn)))
            );

            if (smsInsideTpl && tplStrip) {
                Array.from(tplStrip.children).forEach((ch) => {
                    const isSmsNode = ch === smsWrap || ch === smsBtn || (smsBtn && ch.contains(smsBtn)) || (smsWrap && ch.contains(smsWrap));
                    setCustHidden(ch, isSmsNode ? !allowSms : !allowTemplates);
                });
                setCustHidden(tplStrip, !allowTemplates && !allowSms);
            } else {
                setCustHidden(tplStrip, !allowTemplates);
                setCustHidden(smsWrap, !allowSms);
                if (smsBtn && (!smsWrap || !smsWrap.contains(smsBtn))) {
                    setCustHidden(smsBtn, !allowSms);
                }
                const sharedTopRow = tplStrip?.parentElement;
                if (
                    sharedTopRow &&
                    sharedTopRow.id !== 'tx-form-scroll-body' &&
                    sharedTopRow.id !== FORM_ID &&
                    ((smsWrap && sharedTopRow.contains(smsWrap)) || (smsBtn && sharedTopRow.contains(smsBtn)))
                ) {
                    const anyTopVisible = Array.from(sharedTopRow.children).some((c) =>
                        !c.classList.contains('hidden') && !c.classList.contains('tx-cust-hidden')
                    );
                    setCustHidden(sharedTopRow, !anyTopVisible);
                }
            }
            if (!allowSms) {
                setClassFlag(smsPanel, 'hidden', true);
                setClassFlag(smsBtn, 'is-open', false);
            }

            // 2. Multimoneda
            const activeCurr = typeof window.getActiveTxCurrency === 'function' ? window.getActiveTxCurrency() : 'COP';
            const showMulti = isTxFeatureEnabled('multicurrency', txType) || (editing && activeCurr !== 'COP');
            setCustHidden(document.getElementById('tx-currency-pills'), !showMulti);
            setCustHidden(document.getElementById('tx-currency-preview'), !showMulti);
            setCustHidden(document.getElementById('tx-custom-fx-rate-wrap'), !showMulti);
            if (!showMulti && activeCurr !== 'COP' && typeof window.setActiveTxCurrency === 'function') {
                window.setActiveTxCurrency('COP', { preserveAmount: true, clearOnSwitch: false });
            }

            // 3. Franja de Presupuesto disponible
            const showBudgetStrip = (txType === 'expense' || txType === 'income') && isTxFeatureEnabled('budgetStrip', txType);
            setCustHidden(document.getElementById('group-budgeted-amount'), !showBudgetStrip);

            // 4. Chips rapidos en Descripcion
            const showDescChips = isTxFeatureEnabled('descChips', txType);
            setCustHidden(document.getElementById('tx-freq-desc-chips'), !showDescChips);
            setCustHidden(document.getElementById('omni-sub-suggest-box'), !showDescChips);

            // 5. Comprobante fotografico (Recibo)
            const hasAttachedReceipt = Boolean(
                document.getElementById('tx-receipt-preview-wrap') &&
                !document.getElementById('tx-receipt-preview-wrap').classList.contains('hidden')
            );
            const showReceipt = isTxFeatureEnabled('receipt', txType) || hasAttachedReceipt;
            const receiptPill = document.getElementById('btn-tx-inline-receipt-pill');
            const receiptDrawer = document.getElementById('tx-drawer-receipt');
            setCustHidden(receiptPill, !showReceipt);
            setCustHidden(receiptDrawer, !showReceipt);
            if (!showReceipt) {
                setClassFlag(receiptDrawer, 'is-open', false);
                if (receiptPill?.getAttribute('aria-expanded') === 'true') {
                    receiptPill.setAttribute('aria-expanded', 'false');
                }
            }

            // 6. Fecha contable y Programar como pendiente
            const hasPostingVal = Boolean((document.getElementById('trans-posting-date')?.value || '').trim());
            const showPosting = isTxFeatureEnabled('postingDate', txType) || hasPostingVal;
            setCustHidden(document.getElementById('tx-posting-date-box'), !showPosting);

            const isCurrentlyPending = Boolean(
                document.getElementById('tx-status-pending-check')?.checked ||
                document.getElementById('trans-status')?.value === 'pending'
            );
            const showPending = isTxFeatureEnabled('pendingToggle', txType) || isCurrentlyPending;
            const pendingRowEl = document.getElementById('tx-pending-toggle-row');
            setCustHidden(pendingRowEl, !showPending);
            if (showPending && pendingRowEl) {
                setClassFlag(pendingRowEl, 'hidden', false);
            }

            // 7. Cuotas TC / Cupo rotativo
            const instEl = document.getElementById('trans-installments');
            const curInst = parseInt(instEl?.value, 10) || 1;
            const showCc = (txType === 'expense' || txType === 'transfer') && (isTxFeatureEnabled('ccInstallments', txType) || (editing && curInst > 1));
            setCustHidden(document.getElementById('cc-installments-box'), !showCc);

            // 8. Aplicacion del abono a deuda (Transferencia)
            const showAlloc = txType === 'transfer' && isTxFeatureEnabled('debtAllocation', 'transfer');
            setCustHidden(document.getElementById('transfer-debt-allocation-box'), !showAlloc);

            // 9. Atajos y colilla de nomina (Ingreso)
            const hasPayrollBase = Boolean((document.getElementById('tx-payroll-base-net')?.value || '').trim());
            const showPayroll = txType === 'income' && (isTxFeatureEnabled('payrollShortcuts', 'income') || hasPayrollBase);
            setCustHidden(document.getElementById('quick-payroll-shortcut'), !showPayroll);
            setCustHidden(document.getElementById('tx-payroll-settlement-box'), !showPayroll);

            // 10. Recargo / mora / comision (Gasto)
            const rawSurcharge = typeof window.parseMoneyInput === 'function'
                ? window.parseMoneyInput(document.getElementById('tx-expense-surcharge-amount')?.value || '')
                : 0;
            const showSurcharge = txType === 'expense' && (isTxFeatureEnabled('expenseSurcharge', 'expense') || rawSurcharge > 0);
            setCustHidden(document.getElementById('tx-expense-surcharge-box'), !showSurcharge);

            // 11. Diferencia / Variacion (%), Impacto 4x1000 y Consejos de Lumi
            const showVariance = (txType === 'expense' || txType === 'income') && isTxFeatureEnabled('budgetVariance', txType);
            setCustHidden(document.getElementById('tx-budget-variance-box'), !showVariance);

            const showGmf = (txType === 'expense' || txType === 'transfer') && isTxFeatureEnabled('gmfImpact', txType);
            setCustHidden(document.getElementById('tx-gmf-impact-box'), !showGmf);

            const showTips = isTxFeatureEnabled('lumiTips', txType);
            setCustHidden(document.getElementById('lumi-quincena-tip-tx'), !showTips);
            setCustHidden(document.getElementById('tx-live-tips-container'), !showTips);
            setCustHidden(document.getElementById('tx-bnpl-impact-box'), !showTips);

            // 12. Boton + Otro
            const showAnother = !editing && isTxFeatureEnabled('saveAndAnother', txType);
            setCustHidden(document.getElementById('btn-save-and-another'), !showAnother);

            // 13. Elementos de Opciones adicionales
            const hasMerchVal = Boolean((document.getElementById('trans-merchant')?.value || '').trim());
            const showMerch = (txType === 'expense' || txType === 'income') && (isTxFeatureEnabled('merchant', txType) || hasMerchVal);
            setCustHidden(document.getElementById('group-tx-merchant'), !showMerch);

            const hasTagsVal = Boolean((document.getElementById('trans-tags')?.value || '').trim());
            const showTags = isTxFeatureEnabled('tags', txType) || hasTagsVal;
            const tagsGroup = document.getElementById('group-tags') || document.getElementById('trans-tags')?.closest('.form-group');
            setCustHidden(tagsGroup, !showTags);

            const showSplit = !editing && (txType === 'expense' || txType === 'income') && isTxFeatureEnabled('split', txType);
            setCustHidden(document.getElementById('tx-adv-split-trigger'), !showSplit);

            const hasSharedOn = Boolean(document.getElementById('is-shared-expense')?.checked);
            const showShared = txType === 'expense' && (isTxFeatureEnabled('sharedExpense', 'expense') || hasSharedOn);
            setCustHidden(document.getElementById('shared-expense-wrapper'), !showShared);
            setCustHidden(document.getElementById('tx-shared-trip-controls'), !showShared);

            const hasCoinOn = Boolean(document.getElementById('is-coin-round')?.checked);
            const showCoin = txType === 'expense' && (isTxFeatureEnabled('coinRound', 'expense') || hasCoinOn);
            setCustHidden(document.getElementById('coin-round-wrapper'), !showCoin);

            const hasRefundOn = Boolean(document.getElementById('tx-is-refund-check')?.checked);
            const showRefund = txType === 'income' && (isTxFeatureEnabled('refundIncome', 'income') || hasRefundOn);
            setCustHidden(document.getElementById('tx-refund-income-box'), !showRefund);

            const hasDeferOn = Boolean(document.getElementById('tx-defer-next-cycle-check')?.checked);
            const showDefer = txType === 'income' && (isTxFeatureEnabled('deferIncome', 'income') || hasDeferOn);
            setCustHidden(document.getElementById('tx-defer-income-wrap'), !showDefer);

            const recSel = document.getElementById('trans-recurrence');
            const hasRecVal = Boolean(!editing && recSel && recSel.value && recSel.value !== 'none');
            const showRec = !editing && (isTxFeatureEnabled('recurrence', txType) || hasRecVal);
            setCustHidden(document.getElementById('group-recurrence'), !showRec);
            setCustHidden(document.getElementById('group-recurrence-count'), !showRec);
        } finally {
            _applyingCustomLayout = false;
        }
    };

    const syncOmniModalModeMarkers = () => {
        applyTxModalCustomLayout();
    };

    // --- 2. LIMPIAR BORDES EN LÍNEA Y OCULTAR BARRA DUPLICADA ---
    const cleanModalChrome = () => {
        const modal = document.getElementById(MODAL_ID);
        if (!modal) return;

        const txType = getCurrentType();
        modal.setAttribute('data-tx-mode', txType);
        syncOmniModalModeMarkers();

        const sheet = modal.querySelector('.modal-content');
        if (sheet) {
            sheet.style.removeProperty('border');
            sheet.style.removeProperty('box-shadow');
        }

        const amountInp = document.getElementById('amount');
        if (amountInp) {
            amountInp.style.removeProperty('background-color');
            amountInp.style.removeProperty('border-color');
        }

        const heroCard = document.getElementById('tx-hero-amount-card');
        if (heroCard) {
            heroCard.setAttribute('data-tx-type', txType);
        }

        const legacyTray = document.getElementById('tx-tools-tray');
        if (legacyTray) legacyTray.classList.add('hidden');
    };

    const wrapSegmentedUISync = () => {
        if (typeof window.syncTxTypeSegmentedUI === 'function' && !window.syncTxTypeSegmentedUI._smartWrapped) {
            const origSync = window.syncTxTypeSegmentedUI;
            const wrapped = function (...args) {
                const res = origSync.apply(this, args);
                cleanModalChrome();
                return res;
            };
            wrapped._smartWrapped = true;
            window.syncTxTypeSegmentedUI = wrapped;
        }
    };

    // --- 3. TIP DE LUMI CONTEXTUAL (SILENCIOSO EN $ 0,00 SIN ALERTAS) ---
    const syncQuietLumiTip = () => {
        const tipBox = document.getElementById('lumi-quincena-tip-tx');
        if (!tipBox) return;
        const amt = getTypedAmount();
        const hasAlert = Boolean(tipBox.querySelector('.is-danger, .is-warn'));
        tipBox.classList.toggle('hidden', amt <= 0 && !hasAlert);
    };

    // --- 4. COMPONENTE COLAPSABLE «APLICACIÓN DEL ABONO» ---
    const enhanceTransferAllocationCard = () => {
        const box = document.getElementById('transfer-debt-allocation-box');
        if (!box) return;

        const txType = getCurrentType();
        if (txType !== 'transfer' || box.classList.contains('hidden')) return;

        const badgeEl = document.getElementById('transfer-alloc-badge');
        const badgeText = (badgeEl?.textContent || '').trim();
        const hasOverdue = /vencid/i.test(box.textContent || '');
        const payMode = document.getElementById('transfer-payment-mode')?.value || 'installments';
        const modeLabel = payMode === 'extraordinary' ? 'Abono extraordinario' : 'Cuotas del mes';

        let toggleHeader = document.getElementById('tx-alloc-accordion-head');
        let bodyWrap = document.getElementById('tx-alloc-collapsible-body');

        if (!toggleHeader || !bodyWrap) {
            bodyWrap = document.createElement('div');
            bodyWrap.id = 'tx-alloc-collapsible-body';
            bodyWrap.className = 'tx-alloc-collapsible-body';

            while (box.firstChild) {
                bodyWrap.appendChild(box.firstChild);
            }

            const legacyHead = bodyWrap.firstElementChild;
            if (legacyHead && legacyHead.querySelector('#transfer-alloc-badge')) {
                legacyHead.classList.add('hidden');
            }

            toggleHeader = document.createElement('button');
            toggleHeader.type = 'button';
            toggleHeader.id = 'tx-alloc-accordion-head';
            toggleHeader.className = 'tx-alloc-accordion-head';
            toggleHeader.setAttribute('aria-expanded', 'false');
            toggleHeader.innerHTML = `
                <div class="tx-alloc-head-left">
                    <span class="tx-alloc-icon-box">${icon('layers', 15)}</span>
                    <div class="tx-alloc-copy">
                        <strong>Aplicación del abono</strong>
                        <small id="tx-alloc-sub-summary">${esc(modeLabel)}</small>
                    </div>
                </div>
                <div class="tx-alloc-head-right">
                    <span id="tx-alloc-smart-pill" class="tx-alloc-smart-pill"></span>
                    <span class="tx-alloc-chev" aria-hidden="true">${icon('chevron-down', 14)}</span>
                </div>
            `;

            box.appendChild(toggleHeader);
            box.appendChild(bodyWrap);

            toggleHeader.addEventListener('click', (e) => {
                e.preventDefault();
                allocationUserExpanded = !allocationUserExpanded;
                syncAllocationExpandedState();
            });
        }

        const subEl = document.getElementById('tx-alloc-sub-summary');
        if (subEl) {
            subEl.textContent = hasOverdue
                ? `${modeLabel} · Ciclo vencido detectado`
                : `${modeLabel} · Seleccionar cuotas o abono`;
        }

        const pillEl = document.getElementById('tx-alloc-smart-pill');
        if (pillEl) {
            pillEl.textContent = badgeText || 'Pendiente';
            pillEl.classList.toggle('is-overdue', hasOverdue);
            pillEl.classList.toggle('hidden', !badgeText);
        }

        syncAllocationExpandedState();
    };

    const syncAllocationExpandedState = () => {
        const box = document.getElementById('transfer-debt-allocation-box');
        const head = document.getElementById('tx-alloc-accordion-head');
        const body = document.getElementById('tx-alloc-collapsible-body');
        if (!box || !head || !body) return;

        box.classList.toggle('is-expanded', allocationUserExpanded);
        head.setAttribute('aria-expanded', allocationUserExpanded ? 'true' : 'false');
        body.classList.toggle('hidden', !allocationUserExpanded);
    };

    // --- 5. GAVETA INTELIGENTE «OPCIONES ADICIONALES» ---
    const ensureAdvancedDisclosureDrawer = () => {
        const txForm = document.getElementById(FORM_ID);
        if (!txForm) return;

        let drawer = document.getElementById('tx-advanced-disclosure');
        if (!drawer) {
            drawer = document.createElement('div');
            drawer.id = 'tx-advanced-disclosure';
            drawer.className = 'tx-advanced-disclosure';
            drawer.innerHTML = `
                <button type="button" id="tx-advanced-toggle-btn" class="tx-advanced-toggle-btn" aria-expanded="false">
                    <span class="tx-adv-toggle-left">
                        <span class="tx-adv-icon-box">${icon('sliders', 14)}</span>
                        <div class="tx-adv-copy">
                            <strong>Opciones adicionales</strong>
                            <small id="tx-adv-smart-subtitle">Etiquetas · Compartido · Dividir · Repetir</small>
                        </div>
                    </span>
                    <span class="tx-adv-toggle-right">
                        <span id="tx-adv-active-count-pill" class="tx-adv-count-pill hidden">0 activas</span>
                        <span class="tx-adv-chev" aria-hidden="true">${icon('chevron-down', 14)}</span>
                    </span>
                </button>

                <div id="tx-advanced-drawer-body" class="tx-advanced-drawer-body hidden">
                    <div id="tx-adv-sec-org" class="tx-adv-group">
                        <span class="tx-adv-group-title">Organización</span>
                        <div id="tx-adv-slot-org" class="tx-adv-slot"></div>
                    </div>

                    <div id="tx-adv-sec-dist" class="tx-adv-group">
                        <span class="tx-adv-group-title">Distribución y ajustes</span>
                        <div id="tx-adv-slot-dist" class="tx-adv-slot"></div>
                    </div>

                    <div id="tx-adv-sec-auto" class="tx-adv-group">
                        <span class="tx-adv-group-title">Automatización</span>
                        <div id="tx-adv-slot-auto" class="tx-adv-slot"></div>
                    </div>
                </div>
            `;

            const warnAnchor = document.getElementById('tx-duplicate-warning-box')
                || document.getElementById('lumi-quincena-tip-tx')
                || document.getElementById('tx-modal-actions-stack');

            if (warnAnchor && warnAnchor.parentElement) {
                warnAnchor.insertAdjacentElement('beforebegin', drawer);
            } else {
                txForm.appendChild(drawer);
            }

            drawer.querySelector('#tx-advanced-toggle-btn')?.addEventListener('click', (e) => {
                e.preventDefault();
                advancedUserExpanded = !advancedUserExpanded;
                syncAdvancedDrawerVisibility();
            });
        }

        const slotOrg = document.getElementById('tx-adv-slot-org');
        const slotDist = document.getElementById('tx-adv-slot-dist');
        const slotAuto = document.getElementById('tx-adv-slot-auto');

        const tagsGroup = document.getElementById('group-tags') || document.getElementById('trans-tags')?.closest('.form-group');
        const budgetGroup = document.getElementById('group-budgeted-amount');
        const sharedWrap = document.getElementById('shared-expense-wrapper');
        const coinWrap = document.getElementById('coin-round-wrapper');
        const refundBox = document.getElementById('tx-refund-income-box');
        const recGroup = document.getElementById('group-recurrence');
        const recCountGroup = document.getElementById('group-recurrence-count');
        const merchGroup = document.getElementById('group-tx-merchant');
        const descGroup = document.getElementById('description')?.closest('.form-group');
        const alwaysShowMerch = Boolean(typeof financeData !== 'undefined' && financeData?.preferences?.alwaysShowMerchantInTx);
        const deferIncomeWrap = document.getElementById('tx-defer-income-wrap');

        if (slotOrg) {
            if (merchGroup) { if (alwaysShowMerch && descGroup && descGroup.parentElement) { if (descGroup.nextElementSibling !== merchGroup) descGroup.insertAdjacentElement('afterend', merchGroup); } else if (merchGroup.parentElement !== slotOrg) { slotOrg.insertBefore(merchGroup, slotOrg.firstChild); } }
            if (tagsGroup && tagsGroup.parentElement !== slotOrg) slotOrg.appendChild(tagsGroup);
        }

        const budgetAnchor = document.getElementById('tx-calculator-panel') || document.getElementById('tx-hero-amount-card');
        if (budgetGroup && budgetAnchor && budgetAnchor.parentElement && budgetAnchor.nextElementSibling !== budgetGroup) {
            budgetAnchor.insertAdjacentElement('afterend', budgetGroup);
        }

        if (slotDist) {
            let splitBtn = document.getElementById('tx-adv-split-trigger');
            if (!splitBtn) {
                splitBtn = document.createElement('button');
                splitBtn.type = 'button';
                splitBtn.id = 'tx-adv-split-trigger';
                splitBtn.className = 'tx-adv-split-btn';
                splitBtn.innerHTML = `
                    <span class="tx-adv-split-btn-left">
                        ${icon('layers', 14)}
                        <span>Dividir en varias categorías o cuentas</span>
                    </span>
                    <span style="color:var(--text-muted); font-size:12px;">›</span>
                `;
                splitBtn.addEventListener('click', (e) => {
                    e.preventDefault();
                    const proxyBtn = document.getElementById('btn-open-split-modal') || document.getElementById('tx-chip-split');
                    proxyBtn?.click();
                });
                slotDist.appendChild(splitBtn);
            }

            if (sharedWrap && sharedWrap.parentElement !== slotDist) slotDist.appendChild(sharedWrap);
            if (coinWrap && coinWrap.parentElement !== slotDist) slotDist.appendChild(coinWrap);
            if (refundBox && refundBox.parentElement !== slotDist) slotDist.appendChild(refundBox);
            if (deferIncomeWrap && deferIncomeWrap.parentElement !== slotDist) slotDist.appendChild(deferIncomeWrap);
        }

        if (slotAuto) {
            if (recGroup && recGroup.parentElement !== slotAuto) slotAuto.appendChild(recGroup);
            if (recCountGroup && recCountGroup.parentElement !== slotAuto) slotAuto.appendChild(recCountGroup);
        }

        syncAdvancedSectionsByMode();
        syncAdvancedSmartSummary();
        syncAdvancedDrawerVisibility();
    };

    const hasVisibleChildrenInSlot = (slotEl) => {
        if (!slotEl) return false;
        return Array.from(slotEl.children).some((ch) =>
            !ch.classList.contains('hidden') && !ch.classList.contains('tx-cust-hidden')
        );
    };

    const syncAdvancedSectionsByMode = () => {
        if (_syncingAdvSections) return;
        _syncingAdvSections = true;
        try {
            const txType = getCurrentType();
            const editing = isEditMode();

            const drawer = document.getElementById('tx-advanced-disclosure');
            const secOrg = document.getElementById('tx-adv-sec-org');
            const secDist = document.getElementById('tx-adv-sec-dist');
            const secAuto = document.getElementById('tx-adv-sec-auto');
            const slotOrg = document.getElementById('tx-adv-slot-org');
            const slotDist = document.getElementById('tx-adv-slot-dist');
            const slotAuto = document.getElementById('tx-adv-slot-auto');
            const splitBtn = document.getElementById('tx-adv-split-trigger');
            const sharedWrap = document.getElementById('shared-expense-wrapper');
            const coinWrap = document.getElementById('coin-round-wrapper');
            const refundBox = document.getElementById('tx-refund-income-box');
            const deferIncomeWrap = document.getElementById('tx-defer-income-wrap');
            const budgetGroup = document.getElementById('group-budgeted-amount');
            const merchGroup = document.getElementById('group-tx-merchant');

            const tripSharedActive = Boolean(
                document.getElementById('tx-shared-trip-controls') &&
                !document.getElementById('tx-shared-trip-controls').classList.contains('hidden')
            );

            if (txType === 'expense') {
                setClassFlag(splitBtn, 'hidden', editing);
                setClassFlag(sharedWrap, 'hidden', tripSharedActive);
                setClassFlag(refundBox, 'hidden', true);
                setClassFlag(deferIncomeWrap, 'hidden', true);
                setClassFlag(budgetGroup, 'hidden', false);
            } else if (txType === 'income') {
                setClassFlag(splitBtn, 'hidden', editing);
                setClassFlag(sharedWrap, 'hidden', true);
                setClassFlag(coinWrap, 'hidden', true);
                setClassFlag(refundBox, 'hidden', false);
                setClassFlag(budgetGroup, 'hidden', false);
            } else {
                setClassFlag(splitBtn, 'hidden', true);
                setClassFlag(sharedWrap, 'hidden', true);
                setClassFlag(coinWrap, 'hidden', true);
                setClassFlag(refundBox, 'hidden', true);
                setClassFlag(deferIncomeWrap, 'hidden', true);
                setClassFlag(budgetGroup, 'hidden', true);
            }

            setClassFlag(merchGroup, 'hidden', txType === 'transfer');

            applyTxModalCustomLayout();

            const orgVisible = hasVisibleChildrenInSlot(slotOrg);
            const distVisible = (txType === 'expense' || txType === 'income') && hasVisibleChildrenInSlot(slotDist);
            const autoVisible = !editing && hasVisibleChildrenInSlot(slotAuto);

            setClassFlag(secOrg, 'hidden', !orgVisible);
            setClassFlag(secDist, 'hidden', !distVisible);
            setClassFlag(secAuto, 'hidden', !autoVisible);

            if (drawer) {
                const allEmpty = !orgVisible && !distVisible && !autoVisible;
                setClassFlag(drawer, 'lumen-mode-empty-group', allEmpty);
                setCustHidden(drawer, allEmpty);
            }
        } finally {
            _syncingAdvSections = false;
        }
    };

    const getAdvancedActiveDetails = () => {
        const activeLabels = [];
        const txType = getCurrentType();
        const alwaysShowMerch = Boolean(typeof financeData !== 'undefined' && financeData?.preferences?.alwaysShowMerchantInTx);
        if (!alwaysShowMerch && txType !== 'transfer' && (isTxFeatureEnabled('merchant', txType) || isEditMode())) {
            const merchVal = (document.getElementById('trans-merchant')?.value || '').trim();
            if (merchVal.length > 0) activeLabels.push(merchVal.length > 16 ? (merchVal.slice(0, 15) + '\u2026') : merchVal);
        }
        if (txType === 'income' && document.getElementById('tx-defer-next-cycle-check')?.checked) {
            activeLabels.push('Pr\u00F3x. ciclo');
        }
        const tagsVal = (document.getElementById('trans-tags')?.value || '').trim();
        if (tagsVal.length > 0 && (isTxFeatureEnabled('tags', txType) || isEditMode())) {
            const firstTag = tagsVal.split(/\s+/)[0];
            activeLabels.push(firstTag.startsWith('#') ? firstTag : `#${firstTag}`);
        }
        if (document.getElementById('is-shared-expense')?.checked) {
            activeLabels.push('Compartido');
        }
        if (document.getElementById('tx-is-refund-check')?.checked) {
            activeLabels.push('Reembolso');
        }
        const coinChk = document.getElementById('is-coin-round');
        const coinAmt = typeof window.parseMoneyInput === 'function'
            ? window.parseMoneyInput(document.getElementById('coin-round-amount')?.value || '')
            : 0;
        if (coinChk && coinChk.checked && coinAmt > 0) {
            activeLabels.push('Vuelto');
        }
        const recSel = document.getElementById('trans-recurrence');
        if (!isEditMode() && recSel && recSel.value !== 'none') {
            const optTxt = recSel.options[recSel.selectedIndex]?.textContent?.trim() || 'Repetir';
            activeLabels.push(optTxt);
        }
        return activeLabels;
    };

    const syncAdvancedSmartSummary = () => {
        const drawer = document.getElementById('tx-advanced-disclosure');
        const pill = document.getElementById('tx-adv-active-count-pill');
        const subEl = document.getElementById('tx-adv-smart-subtitle');
        if (!drawer || !pill || !subEl) return;

        const activeLabels = getAdvancedActiveDetails();
        const count = activeLabels.length;
        setClassFlag(drawer, 'has-active-opts', count > 0);

        if (count > 0) {
            pill.textContent = count === 1 ? '1 activa' : `${count} activas`;
            setClassFlag(pill, 'hidden', false);
            subEl.textContent = activeLabels.join(' \u00B7 ');
            return;
        }

        setClassFlag(pill, 'hidden', true);
        const txType = getCurrentType();
        const editing = isEditMode();
        const alwaysShowMerch = Boolean(typeof financeData !== 'undefined' && financeData?.preferences?.alwaysShowMerchantInTx);
        const parts = [];

        if (txType !== 'transfer' && !alwaysShowMerch && isTxFeatureEnabled('merchant', txType)) parts.push('Comercio');
        if (txType === 'income' && isTxFeatureEnabled('refundIncome', 'income')) parts.push('Reembolso');
        if (txType === 'income' && isTxFeatureEnabled('deferIncome', 'income')) parts.push('Pr\u00F3x. ciclo');
        if (isTxFeatureEnabled('tags', txType)) parts.push('Etiquetas');
        if (txType === 'expense' && isTxFeatureEnabled('coinRound', 'expense')) {
            const coinEl = document.getElementById('coin-round-wrapper');
            if (coinEl && !coinEl.classList.contains('hidden')) parts.push('Vuelto');
        }
        if (txType === 'expense' && isTxFeatureEnabled('sharedExpense', 'expense')) parts.push('Compartido');
        if (!editing && txType !== 'transfer' && isTxFeatureEnabled('split', txType)) parts.push('Dividir');
        if (!editing && isTxFeatureEnabled('recurrence', txType)) parts.push('Repetir');

        subEl.textContent = parts.join(' \u00B7 ');
    };
    const syncAdvancedDrawerVisibility = () => {
        const drawer = document.getElementById('tx-advanced-disclosure');
        const btn = document.getElementById('tx-advanced-toggle-btn');
        const body = document.getElementById('tx-advanced-drawer-body');
        if (!drawer || !btn || !body) return;

        drawer.classList.toggle('is-open', advancedUserExpanded);
        btn.setAttribute('aria-expanded', advancedUserExpanded ? 'true' : 'false');
        body.classList.toggle('hidden', !advancedUserExpanded);
    };

    // --- 6. REFRESCO INTEGRAL AL ABRIR O CAMBIAR MODALIDAD ---
    const refreshSmartTransactionView = (isNewOpen = false) => {
        wrapSegmentedUISync(); /* bootEnsureAdv */ try { cleanModalChrome(); ensureAdvancedDisclosureDrawer(); } catch (_) {}
        cleanModalChrome();
        ensureAdvancedDisclosureDrawer();
        enhanceTransferAllocationCard();
        syncQuietLumiTip();

        if (isNewOpen) {
            const activeCount = getAdvancedActiveDetails().length;
            advancedUserExpanded = isEditMode() && activeCount > 0;
            allocationUserExpanded = false;
            syncAdvancedDrawerVisibility();
            syncAllocationExpandedState();
        }
    };

    // --- 7. EVENTOS DELEGADOS ---
    document.addEventListener('lumen:tx-modal-open', () => {
        const accSel = document.getElementById('account');
        if (accSel) delete accSel.dataset.userTouched;

        const sessionKey = `${isEditMode() ? 'edit' : 'new'}_${Date.now()}`;
        lastModalSessionKey = sessionKey;

        refreshSmartTransactionView(true);
        setTimeout(() => {
            if (lastModalSessionKey !== sessionKey) return;
            applyAdaptiveAccountMemory();
            refreshSmartTransactionView(false);
        }, 45);
    });

    document.addEventListener('click', (e) => {
        const modal = document.getElementById(MODAL_ID);
        if (!modal || modal.classList.contains('hidden')) return;

        if (e.target.closest('#duplicate-tx-btn, #btn-restore-tx-draft, [data-apply-tpl], [data-suggest-tag]')) {
            setTimeout(() => {
                syncAdvancedSmartSummary();
                if (getAdvancedActiveDetails().length > 0 && !advancedUserExpanded) {
                    advancedUserExpanded = true;
                    syncAdvancedDrawerVisibility();
                }
            }, 35);
        }
    }, true);

    document.addEventListener('change', (e) => {
        const modal = document.getElementById(MODAL_ID);
        if (!modal || modal.classList.contains('hidden')) return;

        const id = e.target?.id || '';
        if (id === 'account' && e.isTrusted) {
            e.target.dataset.userTouched = '1';
        }

        if (id === 'type' || id === 'account') {
            if (id === 'type') allocationUserExpanded = false;
            setTimeout(() => {
                if (id === 'type') applyAdaptiveAccountMemory();
                refreshSmartTransactionView(false);
            }, 30);
            return;
        }

        if (id === 'to-account' || id === 'transfer-payment-mode') {
            setTimeout(enhanceTransferAllocationCard, 30);
        }

        if (id === 'trans-category') {
            setTimeout(syncAdvancedSectionsByMode, 35);
        }

        if (['trans-tags', 'trans-merchant', 'tx-defer-next-cycle-check', 'is-shared-expense', 'tx-is-refund-check', 'trans-recurrence', 'is-coin-round'].includes(id)) {
            syncAdvancedSmartSummary();
        }
    }, true);

    document.addEventListener('input', (e) => {
        const modal = document.getElementById(MODAL_ID);
        if (!modal || modal.classList.contains('hidden')) return;
        const id = e.target?.id || '';
        if (id === 'amount') {
            setTimeout(() => {
                syncQuietLumiTip();
                syncAdvancedSmartSummary();
            }, 30);
        }
        if (id === 'trans-tags' || id === 'trans-merchant' || id === 'coin-round-amount') {
            syncAdvancedSmartSummary();
        }
    }, true);

    document.addEventListener('submit', (e) => {
        if (!e.target || e.target.id !== FORM_ID) return;
        if (isEditMode()) return;
        const txType = getCurrentType();
        const accId = document.getElementById('account')?.value || '';
        setTimeout(() => {
            const modal = document.getElementById(MODAL_ID);
            if (modal && (modal.classList.contains('hidden') || modal.classList.contains('tx-burst-reopen'))) {
                saveLastAccountForType(txType, accId);
            }
        }, 30);
    }, false);

    const installObservers = () => {
        let allocObsRaf = 0;
        const allocBox = document.getElementById('transfer-debt-allocation-box');
        if (allocBox && allocBox.dataset.smartObs !== '1') {
            allocBox.dataset.smartObs = '1';
            new MutationObserver(() => {
                if (isInternalDomSync()) return;
                const m = document.getElementById(MODAL_ID);
                if (!m || m.classList.contains('hidden')) return;
                if (allocObsRaf) return;
                allocObsRaf = requestAnimationFrame(() => {
                    allocObsRaf = 0;
                    if (!allocBox.classList.contains('hidden')) {
                        enhanceTransferAllocationCard();
                    }
                });
            }).observe(allocBox, { attributes: true, attributeFilter: ['class'], childList: true });
        }

        let lumiObsRaf = 0;
        const lumiBox = document.getElementById('lumi-quincena-tip-tx');
        if (lumiBox && lumiBox.dataset.smartObs !== '1') {
            lumiBox.dataset.smartObs = '1';
            new MutationObserver(() => {
                const m = document.getElementById(MODAL_ID);
                if (!m || m.classList.contains('hidden')) return;
                if (lumiObsRaf) return;
                lumiObsRaf = requestAnimationFrame(() => {
                    lumiObsRaf = 0;
                    syncQuietLumiTip();
                });
            }).observe(lumiBox, { childList: true });
        }

        let coinObsRaf = 0;
        const coinWrap = document.getElementById('coin-round-wrapper');
        if (coinWrap && coinWrap.dataset.smartObs !== '1') {
            coinWrap.dataset.smartObs = '1';
            new MutationObserver(() => {
                if (isInternalDomSync()) return;
                const m = document.getElementById(MODAL_ID);
                if (!m || m.classList.contains('hidden')) return;
                if (coinObsRaf) return;
                coinObsRaf = requestAnimationFrame(() => {
                    coinObsRaf = 0;
                    syncAdvancedSectionsByMode();
                    syncAdvancedSmartSummary();
                });
            }).observe(coinWrap, { attributes: true, attributeFilter: ['class'] });
        }
    };

    // --- 8. PANEL MODAL «PERSONALIZAR REGISTRO» POR PESTANA ---
    let customizerTab = 'expense';

    const persistLayoutAndSyncLive = () => {
        try {
            if (typeof financeData !== 'undefined' && financeData && !Object.isFrozen(financeData)) {
                localStorage.setItem('myFinances', JSON.stringify(financeData));
            }
        } catch (_) {}

        const txModal = document.getElementById(MODAL_ID);
        if (txModal && !txModal.classList.contains('hidden')) {
            window.refreshTxSmsImporterUI?.();
            window.refreshTxBudgetPreview?.();
            window.refreshTxGmfPreview?.();
            window.LumenAppOmnimodal?.updateCCInstallmentsPreview?.(false);
            window.LumenAppOmnimodal?.updateTransferAllocationUI?.({ keepProvidedAmount: true });
            window.renderLumiQuincenaTipTx?.();
            refreshSmartTransactionView(false);
        } else {
            applyTxModalCustomLayout();
        }
    };

    const getTabCounts = (tabKey) => {
        const items = TX_CUSTOMIZER_CATALOG.filter((it) => it.tabs.includes(tabKey));
        const enabled = items.filter((it) => isTxFeatureEnabled(it.key, tabKey)).length;
        return { enabled, total: items.length };
    };

    const closeTxCustomizerModal = () => {
        const custModal = document.getElementById('tx-layout-customizer-modal');
        if (!custModal) return;
        if (document.activeElement && custModal.contains(document.activeElement)) {
            try { document.activeElement.blur(); } catch (_) {}
        }
        custModal.inert = true;
        custModal.classList.add('hidden');
        custModal.setAttribute('aria-hidden', 'true');
    };

    const renderTxCustomizerContent = () => {
        const custModal = document.getElementById('tx-layout-customizer-modal');
        if (!custModal) return;

        custModal.setAttribute('data-txc-tab', customizerTab);

        custModal.querySelectorAll('[data-txc-tab-btn]').forEach((btn) => {
            const tKey = btn.getAttribute('data-txc-tab-btn');
            const isAct = tKey === customizerTab;
            btn.classList.toggle('active', isAct);
            btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
            const cntEl = btn.querySelector('[data-txc-count]');
            if (cntEl) {
                const { enabled, total } = getTabCounts(tKey);
                cntEl.textContent = `${enabled}/${total}`;
            }
        });

        const modeNames = { essential: 'Esencial', intermediate: 'Intermedio', expert: 'Experto' };
        const modeResetBtn = custModal.querySelector('[data-txc-preset="mode"]');
        if (modeResetBtn) {
            modeResetBtn.textContent = `Seg\u00FAn modo (${modeNames[getActiveLumenModeLocal()] || 'Experto'})`;
        }

        const listEl = custModal.querySelector('#txc-switches-scroll');
        if (!listEl) return;

        const tabItems = TX_CUSTOMIZER_CATALOG.filter((it) => it.tabs.includes(customizerTab));
        const mainItems = tabItems.filter((it) => it.section === 'main');
        const advItems = tabItems.filter((it) => it.section === 'advanced');

        const buildRow = (it) => {
            const checked = isTxFeatureEnabled(it.key, customizerTab);
            return `
                <label class="txc-switch-row">
                    <span class="txc-row-copy">
                        <strong>${esc(it.label)}</strong>
                        <small>${esc(it.desc)}</small>
                    </span>
                    <span class="switch txc-switch-ctrl">
                        <input type="checkbox" data-txc-toggle="${esc(it.key)}" ${checked ? 'checked' : ''}>
                        <span class="slider"></span>
                    </span>
                </label>
            `;
        };

        const fixedNote = customizerTab === 'transfer'
            ? 'Fijos siempre: Tipo, Monto, Cuenta origen y destino, Descripci\u00F3n, Fecha y Guardar.'
            : 'Fijos siempre: Tipo, Monto, Cuenta, Categor\u00EDa, Descripci\u00F3n, Fecha y Guardar.';

        listEl.innerHTML = `
            <div class="txc-fixed-note">
                <span class="txc-fixed-note-ico">${icon('check', 13)}</span>
                <span>${esc(fixedNote)}</span>
            </div>

            <div class="txc-sec-block">
                <div class="txc-sec-head">
                    <span>EN LA VISTA PRINCIPAL</span>
                </div>
                <div class="txc-sec-card">
                    ${mainItems.map(buildRow).join('')}
                </div>
            </div>

            <div class="txc-sec-block">
                <div class="txc-sec-head">
                    <span>EN "OPCIONES ADICIONALES"</span>
                    <small>Si apagas todas, la gaveta se oculta sola</small>
                </div>
                <div class="txc-sec-card">
                    ${advItems.map(buildRow).join('')}
                </div>
            </div>
        `;
    };

    const ensureTxCustomizerModalDom = () => {
        let custModal = document.getElementById('tx-layout-customizer-modal');
        if (custModal) return custModal;

        custModal = document.createElement('div');
        custModal.id = 'tx-layout-customizer-modal';
        custModal.className = 'modal hidden';
        custModal.inert = true;
        custModal.setAttribute('role', 'dialog');
        custModal.setAttribute('aria-modal', 'true');
        custModal.setAttribute('aria-hidden', 'true');
        custModal.setAttribute('aria-labelledby', 'txc-modal-title');

        custModal.innerHTML = `
            <div class="modal-content txc-modal-sheet">
                <div class="modal-header txc-header">
                    <div class="txc-title-wrap">
                        <h3 id="txc-modal-title">Personalizar registro</h3>
                        <small>Elige qu\u00E9 ver en cada tipo (aplica en todos los modos)</small>
                    </div>
                    <button type="button" class="sim-close-x txc-close-btn" aria-label="Cerrar">\u2715</button>
                </div>

                <div class="txc-Subbar">
                    <div class="tx-type-segmented txc-tabs" role="tablist" aria-label="Tipo de movimiento a personalizar">
                        <button type="button" class="tx-type-btn active" role="tab" data-txc-tab-btn="expense" aria-selected="true">
                            <span>Gasto</span>
                            <em class="txc-tab-badge" data-txc-count></em>
                        </button>
                        <button type="button" class="tx-type-btn" role="tab" data-txc-tab-btn="income" aria-selected="false">
                            <span>Ingreso</span>
                            <em class="txc-tab-badge" data-txc-count></em>
                        </button>
                        <button type="button" class="tx-type-btn" role="tab" data-txc-tab-btn="transfer" aria-selected="false">
                            <span>Transferencia</span>
                            <em class="txc-tab-badge" data-txc-count></em>
                        </button>
                    </div>

                    <div class="txc-presets-row">
                        <button type="button" class="txc-preset-pill" data-txc-preset="all">Mostrar todo</button>
                        <button type="button" class="txc-preset-pill" data-txc-preset="clean">Solo b\u00E1sico</button>
                        <button type="button" class="txc-preset-pill" data-txc-preset="mode">Seg\u00FAn modo</button>
                    </div>
                </div>

                <div id="txc-switches-scroll" class="txc-switches-scroll"></div>

                <div class="txc-footer">
                    <button type="button" id="btn-txc-done" class="btn btn-primary txc-done-btn">Listo</button>
                </div>
            </div>
        `;

        document.body.appendChild(custModal);

        custModal.addEventListener('click', (ev) => {
            ev.stopPropagation();

            if (ev.target === custModal || ev.target.closest('.txc-close-btn, #btn-txc-done')) {
                closeTxCustomizerModal();
                return;
            }

            const tabBtn = ev.target.closest('[data-txc-tab-btn]');
            if (tabBtn) {
                const nextTab = tabBtn.getAttribute('data-txc-tab-btn');
                if (nextTab === 'expense' || nextTab === 'income' || nextTab === 'transfer') {
                    customizerTab = nextTab;
                    renderTxCustomizerContent();
                }
                return;
            }

            const presetBtn = ev.target.closest('[data-txc-preset]');
            if (presetBtn) {
                const preset = presetBtn.getAttribute('data-txc-preset');
                const layout = ensureTxModalLayoutPrefsForWrite();
                const tabItems = TX_CUSTOMIZER_CATALOG.filter((it) => it.tabs.includes(customizerTab));

                if (preset === 'all') {
                    tabItems.forEach((it) => { layout[customizerTab][it.key] = true; });
                } else if (preset === 'clean') {
                    tabItems.forEach((it) => { layout[customizerTab][it.key] = false; });
                } else if (preset === 'mode') {
                    layout[customizerTab] = {};
                }

                persistLayoutAndSyncLive();
                renderTxCustomizerContent();
            }
        });

        custModal.addEventListener('change', (ev) => {
            const chk = ev.target.closest?.('input[data-txc-toggle]');
            if (!chk) return;
            ev.stopPropagation();
            const fKey = chk.getAttribute('data-txc-toggle');
            if (!fKey || !CATALOG_BY_KEY.has(fKey)) return;

            const layout = ensureTxModalLayoutPrefsForWrite();
            layout[customizerTab][fKey] = Boolean(chk.checked);
            persistLayoutAndSyncLive();

            custModal.querySelectorAll('[data-txc-tab-btn]').forEach((btn) => {
                const tKey = btn.getAttribute('data-txc-tab-btn');
                const cntEl = btn.querySelector('[data-txc-count]');
                if (cntEl) {
                    const { enabled, total } = getTabCounts(tKey);
                    cntEl.textContent = `${enabled}/${total}`;
                }
            });
        });

        return custModal;
    };

    const openTxLayoutCustomizerModal = (tabOverride = null) => {
        const custModal = ensureTxCustomizerModalDom();
        customizerTab = (tabOverride === 'expense' || tabOverride === 'income' || tabOverride === 'transfer')
            ? tabOverride
            : getCurrentType();
        renderTxCustomizerContent();
        custModal.inert = false;
        custModal.classList.remove('hidden');
        custModal.setAttribute('aria-hidden', 'false');
    };

    window.openTxLayoutCustomizerModal = openTxLayoutCustomizerModal;

    document.addEventListener('click', (ev) => {
        const openBtn = ev.target.closest?.('#btn-open-tx-customizer');
        if (!openBtn) return;
        ev.preventDefault();
        ev.stopPropagation();
        window.LumenWhatsNew?.markSeen?.('tx_layout_customizer_232d');
        openTxLayoutCustomizerModal();
    });

    document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Escape') return;
        const custModal = document.getElementById('tx-layout-customizer-modal');
        if (custModal && !custModal.classList.contains('hidden')) {
            ev.preventDefault();
            ev.stopImmediatePropagation();
            closeTxCustomizerModal();
        }
    }, true);

    window.addEventListener('lumen:mode-changed', () => {
        const modal = document.getElementById(MODAL_ID);
        if (modal && !modal.classList.contains('hidden')) {
            refreshSmartTransactionView(false);
        } else {
            applyTxModalCustomLayout();
        }
        const custModal = document.getElementById('tx-layout-customizer-modal');
        if (custModal && !custModal.classList.contains('hidden')) {
            renderTxCustomizerContent();
        }
    });

    window.addEventListener('lumen:vault-locked', () => {
        closeTxCustomizerModal();
        const pill = document.getElementById('tx-adv-active-count-pill');
        if (pill) { pill.textContent = ''; setClassFlag(pill, 'hidden', true); }
        const subEl = document.getElementById('tx-adv-smart-subtitle');
        if (subEl) subEl.textContent = 'Comercio \u00B7 Etiquetas \u00B7 Vuelto';
        const allocSub = document.getElementById('tx-alloc-sub-summary');
        if (allocSub) allocSub.textContent = '';
        const drawer = document.getElementById('tx-advanced-disclosure');
        if (drawer) drawer.classList.remove('is-open', 'has-active-opts');
        const body = document.getElementById('tx-advanced-drawer-body');
        if (body) setClassFlag(body, 'hidden', true);
        document.getElementById('tx-advanced-toggle-btn')?.setAttribute('aria-expanded', 'false');
    });

    const boot = () => {
        wrapSegmentedUISync();
        try {
            cleanModalChrome();
            ensureAdvancedDisclosureDrawer();
        } catch (_) {}
        installObservers();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    window.LumenTxView = Object.freeze({
        refresh: () => refreshSmartTransactionView(false),
        applyCustomLayout: applyTxModalCustomLayout,
        openCustomizer: openTxLayoutCustomizerModal,
        isFeatureEnabled: isTxFeatureEnabled,
        syncActiveBadges: syncAdvancedSmartSummary,
        toggleAdvanced: (forceState) => {
            advancedUserExpanded = typeof forceState === 'boolean' ? forceState : !advancedUserExpanded;
            syncAdvancedDrawerVisibility();
        },
        toggleAllocation: (forceState) => {
            allocationUserExpanded = typeof forceState === 'boolean' ? forceState : !allocationUserExpanded;
            syncAllocationExpandedState();
        }
    });
    globalThis.LumenViewTransactions = window.LumenTxView;
})();