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

    const syncOmniModalModeMarkers = () => {
        const setMin = (el, minMode) => {
            if (el && el.getAttribute('data-min-mode') !== minMode) {
                el.setAttribute('data-min-mode', minMode);
            }
        };

        // Nivel Intermedio
        setMin(document.getElementById('tx-templates-strip'), 'intermediate');
        setMin(document.getElementById('tx-pending-toggle-row'), 'intermediate');
        setMin(document.getElementById('tx-advanced-disclosure'), 'intermediate');
        setMin(document.getElementById('lumi-quincena-tip-tx'), 'intermediate');
        document.getElementById('transfer-debt-allocation-box')?.removeAttribute('data-min-mode');

        // Cuotas TC: ocultas en Esencial para registros nuevos (1 cuota por defecto), visibles si edita compra diferida previa
        const ccBox = document.getElementById('cc-installments-box');
        if (ccBox) {
            const instVal = parseInt(document.getElementById('trans-installments')?.value, 10) || 1;
            if (isEditMode() && instVal > 1) {
                ccBox.removeAttribute('data-min-mode');
            } else {
                setMin(ccBox, 'intermediate');
            }
        }

        // Atajo "Mañana" en píldoras rápidas de fecha -> desde Intermedio (Esencial deja Hoy / Ayer)
        document.querySelectorAll('#tx-quick-date-pills button').forEach((btn) => {
            const txt = (btn.textContent || '').trim().toLowerCase();
            if (txt === 'mañana' || btn.getAttribute('data-day-offset') === '1') {
                setMin(btn, 'intermediate');
            }
        });

        // Nivel Experto
        setMin(document.getElementById('tx-currency-pills'), 'expert');
        setMin(document.getElementById('quick-payroll-shortcut'), 'expert');
        setMin(document.getElementById('btn-toggle-sms-importer'), 'expert');
        setMin(document.getElementById('tx-sms-importer-wrap'), 'expert');
        setMin(document.getElementById('tx-gmf-impact-box'), 'expert');
        setMin(document.getElementById('tx-shared-trip-controls'), 'expert');

        const tagsGroup = document.getElementById('group-tags') || document.getElementById('trans-tags')?.closest('.form-group');
        setMin(tagsGroup, 'expert');

        const fianzaBox = document.getElementById('trans-fianza')?.closest('.form-row, .form-group');
        setMin(fianzaBox, 'expert');
        const fianzaIvaRow = document.getElementById('trans-fianza-iva')?.closest('.switch-row, .form-group, label');
        setMin(fianzaIvaRow, 'expert');

        const cxcRepayBox = document.getElementById('tx-cxc-repay-mode')?.closest('.glass-sub-box, .form-group');
        setMin(cxcRepayBox, 'expert');
        const cxcWaiveRow = document.getElementById('tx-cxc-waive-interest')?.closest('.switch-row, .form-group, label');
        setMin(cxcWaiveRow, 'expert');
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
            if (budgetGroup && budgetGroup.parentElement !== slotOrg) slotOrg.appendChild(budgetGroup);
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

    const syncAdvancedSectionsByMode = () => {
        const txType = getCurrentType();
        const editing = isEditMode();
        const allowTags = hasModeFeature('tags');
        const allowSharedTrip = hasModeFeature('trip_multileg_group');

        const drawer = document.getElementById('tx-advanced-disclosure');
        const secOrg = document.getElementById('tx-adv-sec-org');
        const secDist = document.getElementById('tx-adv-sec-dist');
        const secAuto = document.getElementById('tx-adv-sec-auto');
        const splitBtn = document.getElementById('tx-adv-split-trigger');
        const sharedWrap = document.getElementById('shared-expense-wrapper');
        const coinWrap = document.getElementById('coin-round-wrapper');
        const refundBox = document.getElementById('tx-refund-income-box');
        const budgetGroup = document.getElementById('group-budgeted-amount');

        const tripSharedActive = Boolean(
            allowSharedTrip &&
            document.getElementById('tx-shared-trip-controls') &&
            !document.getElementById('tx-shared-trip-controls').classList.contains('hidden')
        );

        if (txType === 'expense') {
            if (splitBtn) splitBtn.classList.toggle('hidden', editing);
            if (sharedWrap) sharedWrap.classList.toggle('hidden', tripSharedActive);
            // Nota: #coin-round-wrapper lo controla directamente updateCoinRoundingUI() en app.js
            if (refundBox) refundBox.classList.add('hidden');
            if (budgetGroup) budgetGroup.classList.remove('hidden');
            if (secDist) secDist.classList.remove('hidden');
        } else if (txType === 'income') {
            if (splitBtn) splitBtn.classList.toggle('hidden', editing);
            if (sharedWrap) sharedWrap.classList.add('hidden');
            if (coinWrap) coinWrap.classList.add('hidden');
            if (refundBox) refundBox.classList.remove('hidden');
            if (budgetGroup) budgetGroup.classList.remove('hidden');
            if (secDist) secDist.classList.remove('hidden');
        } else {
            if (splitBtn) splitBtn.classList.add('hidden');
            if (sharedWrap) sharedWrap.classList.add('hidden');
            if (coinWrap) coinWrap.classList.add('hidden');
            if (refundBox) refundBox.classList.add('hidden');
            if (budgetGroup) budgetGroup.classList.add('hidden');
            if (secDist) secDist.classList.add('hidden');
        }

        if (secAuto) {
            secAuto.classList.toggle('hidden', editing);
        }

        const budgetVisible = Boolean(
            budgetGroup &&
            !budgetGroup.classList.contains('hidden') &&
            !budgetGroup.classList.contains('tx-budget-empty')
        );
        if (secOrg) {
            const merchGroup = document.getElementById('group-tx-merchant');
        const alwaysShowMerch = Boolean(typeof financeData !== 'undefined' && financeData?.preferences?.alwaysShowMerchantInTx);
        if (merchGroup) merchGroup.classList.toggle('hidden', txType === 'transfer');
        const allowMerchAdv = hasModeFeature('tx_merchant') && !alwaysShowMerch && txType !== 'transfer';
        secOrg.classList.toggle('hidden', !allowTags && !allowMerchAdv && !budgetVisible);
        }

        if (drawer) {
            syncOmniModalModeMarkers();
            const noOrg = !secOrg || secOrg.classList.contains('hidden');
            const noDist = !secDist || secDist.classList.contains('hidden');
            const noAuto = !secAuto || secAuto.classList.contains('hidden');
            drawer.classList.toggle('lumen-mode-empty-group', noOrg && noDist && noAuto);
        }
    };

    const getAdvancedActiveDetails = () => {
        const activeLabels = [];
        const txType = getCurrentType();
        const alwaysShowMerch = Boolean(typeof financeData !== 'undefined' && financeData?.preferences?.alwaysShowMerchantInTx);
        if (!alwaysShowMerch && txType !== 'transfer' && (hasModeFeature('tx_merchant') || isEditMode())) { const merchVal = (document.getElementById('trans-merchant')?.value || '').trim(); if (merchVal.length > 0) activeLabels.push(merchVal.length > 16 ? (merchVal.slice(0, 15) + '\u2026') : merchVal); }
        if (txType === 'income' && document.getElementById('tx-defer-next-cycle-check')?.checked) activeLabels.push('Pr\u00f3x. ciclo');
        const allowTags = hasModeFeature('tags');
        const tagsVal = (document.getElementById('trans-tags')?.value || '').trim();
        if (tagsVal.length > 0 && (allowTags || isEditMode())) {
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

        const allowTags = hasModeFeature('tags');
        const activeLabels = getAdvancedActiveDetails();
        const count = activeLabels.length;

        drawer.classList.toggle('has-active-opts', count > 0);

        if (count > 0) {
            pill.textContent = count === 1 ? '1 activa' : `${count} activas`;
            pill.classList.remove('hidden');
            subEl.textContent = activeLabels.join(' · ');
            return;
        }

        pill.classList.add('hidden');
        const txType = getCurrentType();
        if (txType === 'expense') {
            const coinVisible = Boolean(document.getElementById('coin-round-wrapper') && !document.getElementById('coin-round-wrapper').classList.contains('hidden'));
            const sharedVisible = Boolean(document.getElementById('shared-expense-wrapper') && !document.getElementById('shared-expense-wrapper').classList.contains('hidden'));
            const parts = [];
            if (hasModeFeature('tx_merchant') && !Boolean(typeof financeData !== 'undefined' && financeData?.preferences?.alwaysShowMerchantInTx)) parts.push('Comercio');
            if (allowTags) parts.push('Etiquetas');
            if (coinVisible) parts.push('Vuelto');
            if (sharedVisible) parts.push('Compartido');
            if (!isEditMode()) {
                parts.push('Dividir', 'Repetir');
            }
            subEl.textContent = parts.join(' · ');
        } else if (txType === 'income') {
            const parts = []; if (hasModeFeature('tx_merchant') && !Boolean(typeof financeData !== 'undefined' && financeData?.preferences?.alwaysShowMerchantInTx)) parts.push('Comercio'); parts.push('Reembolso'); if (hasModeFeature('tx_defer_income')) parts.push('Pr\u00f3x. ciclo');
            if (allowTags) parts.push('Etiquetas');
            if (!isEditMode()) parts.push('Dividir', 'Repetir');
            subEl.textContent = parts.join(' · ');
        } else {
            const parts = [];
            if (allowTags) parts.push('Etiquetas');
            if (!isEditMode()) parts.push('Repetir');
            subEl.textContent = parts.join(' · ');
        }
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
            advancedUserExpanded = activeCount > 0;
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
        const allocBox = document.getElementById('transfer-debt-allocation-box');
        if (allocBox && allocBox.dataset.smartObs !== '1') {
            allocBox.dataset.smartObs = '1';
            new MutationObserver(() => {
                if (!allocBox.classList.contains('hidden')) {
                    enhanceTransferAllocationCard();
                }
            }).observe(allocBox, { attributes: true, attributeFilter: ['class'], childList: true });
        }

        const lumiBox = document.getElementById('lumi-quincena-tip-tx');
        if (lumiBox && lumiBox.dataset.smartObs !== '1') {
            lumiBox.dataset.smartObs = '1';
            new MutationObserver(() => {
                syncQuietLumiTip();
            }).observe(lumiBox, { childList: true });
        }

        const coinWrap = document.getElementById('coin-round-wrapper');
        if (coinWrap && coinWrap.dataset.smartObs !== '1') {
            coinWrap.dataset.smartObs = '1';
            new MutationObserver(() => {
                syncAdvancedSmartSummary();
            }).observe(coinWrap, { attributes: true, attributeFilter: ['class'] });
        }

        };

    window.addEventListener('lumen:mode-changed', () => {
                syncOmniModalModeMarkers();
                const modal = document.getElementById(MODAL_ID);
                if (modal && !modal.classList.contains('hidden')) {
                    refreshSmartTransactionView(false);
                }
            });

            window.addEventListener('lumen:vault-locked', () => {
                const pill = document.getElementById('tx-adv-active-count-pill');
                if (pill) { pill.textContent = ''; pill.classList.add('hidden'); }
                const subEl = document.getElementById('tx-adv-smart-subtitle');
                if (subEl) subEl.textContent = 'Comercio · Etiquetas · Vuelto';
                const allocSub = document.getElementById('tx-alloc-sub-summary');
                if (allocSub) allocSub.textContent = '';
                const drawer = document.getElementById('tx-advanced-disclosure');
                if (drawer) drawer.classList.remove('is-open', 'has-active-opts');
                const body = document.getElementById('tx-advanced-drawer-body');
                if (body) body.classList.add('hidden');
                document.getElementById('tx-adv-toggle-btn')?.setAttribute('aria-expanded', 'false');
            });

    const boot = () => {
        wrapSegmentedUISync(); /* bootEnsureAdv */ try { cleanModalChrome(); ensureAdvancedDisclosureDrawer(); } catch (_) {}
        installObservers();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    window.LumenTxView = Object.freeze({
        refresh: () => refreshSmartTransactionView(false),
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