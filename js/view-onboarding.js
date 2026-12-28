// ============================================================
// JS/VIEW-ONBOARDING.JS — COACHMARKS Y ASISTENTE PRIMEROS PASOS (60s · V3)
// Propósito único: tutorial interactivo post-registro (coachmarks)
// y vista/controlador del Quick Start Wizard (Módulo 19).
// ============================================================

// ============================================================
// MÓDULO 19: ASISTENTE INTERACTIVO DE PRIMEROS PASOS (PC-02 · V3)
// ============================================================
(() => {
    const getModal = () => document.getElementById('quick-start-wizard-modal');
    const esc = (s) => (window.escapeHtml ? window.escapeHtml(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(String(s ?? '')) : esc(s));

    const renderQsIcon = (iconKey, size = 16) => {
        if (iconKey === 'smartphone') {
            return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>`;
        }
        if (iconKey === 'zap') {
            return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;
        }
        if (typeof renderIcon === 'function') {
            return renderIcon(iconKey || 'layers', size);
        }
        return '';
    };

    const clampDay = (val, fallback = 15) => {
        const n = parseInt(String(val || '').replace(/\D/g, ''), 10);
        if (!Number.isFinite(n) || n < 1) return fallback;
        return Math.min(31, n);
    };

    const createInitialQsState = () => ({
        step: 1,
        accountNature: 'savings',
        selectedAccountKey: 'Bancolombia',
        customAccountName: '',
        customBankSubType: 'savings',
        accountBalanceRaw: '',
        makeDefault: true,
        gmfExempt: true,
        extraCashRaw: '',
        extraWallets: [],
        incomeMode: 'contract',
        incomeSkipped: false,
        contractBasicRaw: '',
        contractIsIntegral: false,
        contractFreq: 'monthly',
        contractPayDayMode: 'standard',
        customDay1: 15,
        customDay2: 30,
        indepAmountRaw: '',
        indepLabel: 'Ingreso Principal',
        indepDay: 30,
        indepAlreadyReceived: false,
        utilitiesDrawerOpen: false,
        selectedFixed: [],
        variableAmounts: {},
        commitResult: null
    });

    let qsState = createInitialQsState();
    let qsCustomSeq = 1;

    const getCatalog = () => window.LUMEN_QUICK_START_CATALOG || {
        accountsByNature: { savings: [], wallet: [], cash: [] },
        fixedBills: [],
        utilityBills: [],
        variableBudgets: [],
        exploreModules: []
    };

    const resolveEffectiveAccountSubType = () => {
        if (qsState.accountNature === 'cash') return 'cash';
        if (qsState.accountNature === 'wallet') return 'wallet';
        if (qsState.selectedAccountKey === 'custom_bank') {
            return qsState.customBankSubType === 'checking' ? 'checking' : 'savings';
        }
        return 'savings';
    };

    const resolveContractPayDayCode = () => {
        if (qsState.contractPayDayMode === 'standard') {
            return qsState.contractFreq === 'biweekly' ? '15' : '30';
        }
        return qsState.contractPayDayMode;
    };

    const computeCurrentEstimatedNetIncome = () => {
        if (qsState.incomeSkipped) return 0;
        if (qsState.incomeMode === 'contract') {
            const basic = parseMoneyInput(qsState.contractBasicRaw);
            if (basic <= 0 || typeof window.previewQuickStartLaborSalary !== 'function') return 0;
            const sim = window.previewQuickStartLaborSalary({
                basicSalary: basic,
                isIntegral: Boolean(qsState.contractIsIntegral),
                frequency: qsState.contractFreq,
                payDay: resolveContractPayDayCode(),
                customPayDay1: qsState.customDay1,
                customPayDay2: qsState.customDay2
            });
            return sim?.ok ? round2(sim.net || 0) : 0;
        }
        return Math.max(0, parseMoneyInput(qsState.indepAmountRaw));
    };

    const computePlannedOutflows = () => {
        let fixedSum = 0;
        qsState.selectedFixed.forEach(item => {
            const rawAmt = Math.max(0, parseMoneyInput(item.amountRaw));
            const monthlyEq = item.cycle === 'bimonthly' ? round2(rawAmt / 2) : rawAmt;
            fixedSum = round2(fixedSum + monthlyEq);
        });
        let varSum = 0;
        Object.values(qsState.variableAmounts).forEach(raw => {
            varSum = round2(varSum + Math.max(0, parseMoneyInput(raw)));
        });
        return { fixedSum, varSum, totalOut: round2(fixedSum + varSum) };
    };

    const updateQsLiveBudgetBar = () => {
        const bar = document.getElementById('qs-live-budget-bar');
        const incLbl = document.getElementById('qs-live-income-lbl');
        const incVal = document.getElementById('qs-live-income-val');
        const remLbl = document.getElementById('qs-live-remaining-lbl');
        const remVal = document.getElementById('qs-live-remaining-val');
        const meterFill = document.getElementById('qs-live-meter-fill');
        if (!bar || !incVal || !remVal || !meterFill) return;

        if (qsState.step === 1 || qsState.step === 5) {
            bar.classList.add('hidden');
            return;
        }

        const netInc = computeCurrentEstimatedNetIncome();
        const { totalOut } = computePlannedOutflows();

        if (netInc <= 0 && totalOut <= 0) {
            bar.classList.add('hidden');
            return;
        }

        bar.classList.remove('hidden');
        meterFill.classList.remove('is-warn', 'is-over');

        if (netInc > 0) {
            const rem = round2(netInc - totalOut);
            const ratioPct = Math.max(0, Math.min(100, Math.round((totalOut / netInc) * 100)));
            if (incLbl) incLbl.textContent = 'Ingreso libre mes';
            incVal.textContent = formatMoney(netInc);
            if (remLbl) remLbl.textContent = rem >= 0 ? 'Te queda libre' : 'Exceso proyectado';
            remVal.textContent = formatMoney(rem);
            remVal.className = `${rem >= 0 ? 'positive' : 'negative'} privacy-sensitive`;
            meterFill.style.width = `${ratioPct}%`;
            if (rem < 0) meterFill.classList.add('is-over');
            else if (ratioPct >= 80) meterFill.classList.add('is-warn');
        } else {
            const activeItemsCount = qsState.selectedFixed.filter(x => parseMoneyInput(x.amountRaw) > 0).length
                + Object.values(qsState.variableAmounts).filter(v => parseMoneyInput(v) > 0).length;
            if (incLbl) incLbl.textContent = 'Planeado al mes';
            incVal.textContent = formatMoney(totalOut);
            if (remLbl) remLbl.textContent = 'Rubros activos';
            remVal.textContent = `${activeItemsCount} configurado${activeItemsCount === 1 ? '' : 's'}`;
            remVal.className = 'privacy-sensitive';
            meterFill.style.width = '35%';
        }
    };

    const syncQsGmfSectionUI = () => {
        const effSubType = resolveEffectiveAccountSubType();
        const exemptWrap = document.getElementById('qs-gmf-exempt-wrap');
        const infoBanner = document.getElementById('qs-gmf-info-banner');
        if (!exemptWrap || !infoBanner) return;

        const pol = typeof window.getQuickStartGmfPolicy === 'function'
            ? window.getQuickStartGmfPolicy(effSubType)
            : { allowExemptToggle: effSubType === 'savings', subType: effSubType, capUvt: effSubType === 'wallet' ? 65 : 350, capCop: 0 };

        if (pol.allowExemptToggle) {
            exemptWrap.classList.remove('hidden');
            infoBanner.classList.add('hidden');
            infoBanner.innerHTML = '';
            return;
        }

        exemptWrap.classList.add('hidden');

        if (effSubType === 'wallet') {
            const capTxt = pol.capCop > 0 ? ` (hasta <b class="privacy-sensitive">${esc(formatMoney(pol.capCop))}/mes</b>)` : '';
            infoBanner.innerHTML = `
                <span style="color:var(--accent); display:inline-flex; flex-shrink:0; margin-top:2px;">${renderQsIcon('shield', 16)}</span>
                <div>
                    <strong>Tope propio de billetera digital (65 UVT/mes)</strong>
                    <span>Por ser depósito de bajo monto, Lumen aplica automáticamente tu exención legal${capTxt} sin gastar la marcación de 350 UVT de tu cuenta de ahorros.</span>
                </div>
            `;
            infoBanner.classList.remove('hidden');
        } else if (effSubType === 'checking') {
            infoBanner.innerHTML = `
                <span style="color:var(--accent); display:inline-flex; flex-shrink:0; margin-top:2px;">${renderQsIcon('info', 16)}</span>
                <div>
                    <strong>Cuenta corriente (sin marcación de 350 UVT)</strong>
                    <span>En Colombia la exención de 350 UVT aplica a cuentas de ahorros. En cuenta corriente se calcula el 4x1000 estándar en salidas a terceros.</span>
                </div>
            `;
            infoBanner.classList.remove('hidden');
        } else {
            infoBanner.classList.add('hidden');
            infoBanner.innerHTML = '';
        }
    };

    const syncQsDefaultAccountUI = () => {
        const chk = document.getElementById('qs-account-make-default');
        const sub = document.getElementById('qs-default-acc-sub');
        if (chk) chk.checked = Boolean(qsState.makeDefault);
        if (!sub) return;

        let candidateName = 'Efectivo';
        if (qsState.accountNature !== 'cash') {
            if (qsState.selectedAccountKey === 'custom_bank' || qsState.selectedAccountKey === 'custom_wallet') {
                candidateName = qsState.customAccountName.trim();
            } else {
                candidateName = qsState.selectedAccountKey;
            }
        }
        const otherDefault = (financeData?.customAccounts || []).find(a =>
            a && a.isDefault && String(a.id).toLowerCase() !== String(candidateName || '').toLowerCase()
        );

        if (qsState.makeDefault && otherDefault) {
            sub.textContent = `Reemplazará a "${stripLeadingEmoji(otherDefault.name)}" como tu cuenta principal en (+)`;
        } else if (qsState.makeDefault) {
            sub.textContent = 'Se seleccionará primero al registrar movimientos en (+)';
        } else {
            sub.textContent = 'Se creará activa sin cambiar tu cuenta principal en (+)';
        }
    };

    const renderQsStep1AccountUI = () => {
        syncQsDefaultAccountUI();
        const nature = qsState.accountNature;
        document.querySelectorAll('#qs-acc-nature-tabs [data-qs-nature]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-qs-nature') === nature);
        });

        const grid = document.getElementById('qs-accounts-grid');
        const customWrap = document.getElementById('qs-custom-account-wrap');
        const customInp = document.getElementById('qs-custom-account-name');
        const bankSubWrap = document.getElementById('qs-custom-bank-subtype-wrap');
        const balLbl = document.getElementById('qs-lbl-account-balance');

        if (balLbl) {
            balLbl.textContent = nature === 'cash'
                ? 'Efectivo disponible hoy'
                : (nature === 'wallet' ? 'Saldo disponible hoy en tu billetera' : 'Saldo disponible hoy en tu cuenta');
        }

        if (nature === 'cash') {
            grid?.classList.add('hidden');
            if (grid) grid.innerHTML = '';
            customWrap?.classList.add('hidden');
            syncQsGmfSectionUI();
            return;
        }

        const list = (getCatalog().accountsByNature || {})[nature] || [];
        if (grid) {
            grid.classList.remove('hidden');
            grid.innerHTML = list.map(acc => {
                const isSel = qsState.selectedAccountKey === acc.id;
                return `
                    <button type="button" class="qs-chip-card ${isSel ? 'is-selected' : ''}" data-qs-acc="${escA(acc.id)}">
                        <span class="qs-chip-icon">${renderQsIcon(acc.icon, 15)}</span>
                        <span class="qs-chip-copy">
                            <span class="qs-chip-label">${esc(acc.label)}</span>
                        </span>
                    </button>
                `;
            }).join('');
        }

        const isCustomBank = nature === 'savings' && qsState.selectedAccountKey === 'custom_bank';
        const isCustomWallet = nature === 'wallet' && qsState.selectedAccountKey === 'custom_wallet';

        if (customWrap) {
            customWrap.classList.toggle('hidden', !(isCustomBank || isCustomWallet));
        }
        if (customInp) {
            customInp.placeholder = isCustomWallet
                ? 'Nombre de la billetera (Ej. Billetera digital, Cuenta móvil)'
                : 'Nombre de la entidad (Ej. Banco Principal)';
        }
        if (bankSubWrap) {
            bankSubWrap.classList.toggle('hidden', !isCustomBank);
            bankSubWrap.querySelectorAll('[data-qs-bank-sub]').forEach(btn => {
                btn.classList.toggle('active', btn.getAttribute('data-qs-bank-sub') === qsState.customBankSubType);
            });
        }

        renderQsExtraAccountsUI();
        syncQsGmfSectionUI();
    };

    const renderQsExtraAccountsUI = () => {
        const cashRow = document.getElementById('qs-extra-cash-row');
        const cashInp = document.getElementById('qs-extra-cash-balance');
        const pillsWrap = document.getElementById('qs-extra-wallet-pills');
        const listWrap = document.getElementById('qs-extra-wallets-list');

        if (cashRow) {
            cashRow.classList.toggle('hidden', qsState.accountNature === 'cash');
        }
        if (cashInp && document.activeElement !== cashInp) {
            cashInp.value = qsState.extraCashRaw || '';
        }

        const primaryWalletId = qsState.accountNature === 'wallet' ? String(qsState.selectedAccountKey || '').toLowerCase() : '';
        const walletCatalog = ((getCatalog().accountsByNature || {}).wallet || []).filter(w =>
            w.id !== 'custom_wallet' && String(w.id).toLowerCase() !== primaryWalletId
        );

        if (pillsWrap) {
            const selectedIds = new Set(qsState.extraWallets.filter(w => !w.isCustom).map(w => String(w.catalogId).toLowerCase()));
            pillsWrap.innerHTML = [
                ...walletCatalog.map(w => {
                    const isAdded = selectedIds.has(String(w.id).toLowerCase());
                    return `<button type="button" class="sub-quick-chip ${isAdded ? 'active' : ''}" data-qs-add-extra-wallet="${escA(w.id)}">${isAdded ? '✓ ' : '+ '}${esc(w.label)}</button>`;
                }),
                `<button type="button" class="sub-quick-chip" data-qs-add-extra-wallet="custom_wallet">+ Otra billetera</button>`
            ].join('');
        }

        if (listWrap) {
            listWrap.innerHTML = qsState.extraWallets.map((w, idx) => `
                <div class="qs-extra-acc-row" data-qs-extra-uid="${escA(w.uid)}">
                    <div class="qs-extra-acc-head">
                        <span class="qs-extra-acc-title">
                            <span class="qs-chip-icon" style="width:24px; height:24px; border-radius:7px;">${renderQsIcon('smartphone', 13)}</span>
                            ${w.isCustom
                                ? `<input type="text" class="qs-extra-acc-name-inp qs-extra-wallet-name" data-qs-extra-uid="${escA(w.uid)}" maxlength="24" autocomplete="off" value="${escA(w.label)}" placeholder="Nombre billetera #${idx + 1}">`
                                : `<span>${esc(w.label)}</span>`
                            }
                        </span>
                        <button type="button" class="qs-remove-btn" style="width:24px; height:24px;" data-qs-remove-extra-wallet="${escA(w.uid)}" aria-label="Quitar billetera">✕</button>
                    </div>
                    <div class="qs-inline-money-wrap">
                        <span>$</span>
                        <input type="text" class="qs-inline-money-input qs-extra-wallet-amt" data-qs-extra-uid="${escA(w.uid)}" inputmode="decimal" autocomplete="off" value="${escA(w.amountRaw)}" placeholder="Saldo en billetera hoy">
                    </div>
                </div>
            `).join('');
        }
    };

    const renderQsContractPreview = () => {
        const box = document.getElementById('qs-contract-preview-card');
        if (!box) return;
        const basic = parseMoneyInput(qsState.contractBasicRaw);
        if (basic <= 0 || typeof window.previewQuickStartLaborSalary !== 'function') {
            box.classList.add('hidden');
            box.innerHTML = '';
            return;
        }

        const smmlvParam = round2((typeof getTaxParams === 'function' ? getTaxParams()?.smmlv : 1750905) || 1750905);
        const canIntegralQs = basic >= round2(smmlvParam * 13);
        if (!canIntegralQs) qsState.contractIsIntegral = false;

        let qsIntBox = document.getElementById('qs-integral-check-card');
        const amtCardAnchor = document.getElementById('qs-contract-basic')?.closest('.qs-amount-card');
        if (!qsIntBox && amtCardAnchor) {
            qsIntBox = document.createElement('div');
            qsIntBox.id = 'qs-integral-check-card';
            qsIntBox.className = 'integral-salary-card hidden';
            qsIntBox.style.margin = '0';
            qsIntBox.innerHTML = `
                <label class="integral-salary-check-row">
                    <input type="checkbox" id="qs-contract-is-integral">
                    <div class="integral-salary-copy">
                        <strong>Es Salario Integral (Art. 132 CST)</strong>
                        <small>Cotiza salud y pensión sobre el 70%; prima y cesantías ya incluidas en el 30%.</small>
                    </div>
                </label>
            `;
            amtCardAnchor.insertAdjacentElement('afterend', qsIntBox);
        }
        if (qsIntBox) {
            qsIntBox.classList.toggle('hidden', !canIntegralQs);
            const qChk = qsIntBox.querySelector('#qs-contract-is-integral');
            if (qChk) qChk.checked = Boolean(qsState.contractIsIntegral);
        }

        const payCode = resolveContractPayDayCode();
        const sim = window.previewQuickStartLaborSalary({
            basicSalary: basic,
            isIntegral: Boolean(qsState.contractIsIntegral),
            frequency: qsState.contractFreq,
            payDay: payCode,
            customPayDay1: qsState.customDay1,
            customPayDay2: qsState.customDay2
        });

        if (!sim || !sim.ok) {
            box.classList.add('hidden');
            box.innerHTML = '';
            return;
        }

        let d1Label = `Día ${qsState.customDay1}`;
        let d2Label = `Día ${qsState.customDay2}`;
        if (typeof window.getResolvedSalaryPayDays === 'function') {
            const nowDt = new Date();
            const rDays = window.getResolvedSalaryPayDays({
                frequency: qsState.contractFreq,
                payDay: payCode,
                customPayDay1: qsState.customDay1,
                customPayDay2: qsState.customDay2
            }, nowDt.getFullYear(), nowDt.getMonth());
            if (Array.isArray(rDays) && rDays.length > 0) {
                d1Label = `Día ${rDays[0]}`;
                if (rDays[1]) d2Label = `Día ${rDays[1]}`;
            }
        }

        const quincenaSplitHtml = qsState.contractFreq === 'biweekly'
            ? `<div class="qs-quincena-split">
                    <div class="qs-quincena-box">
                        <small>1ra Quincena · ${esc(d1Label)}</small>
                        <strong class="privacy-sensitive">${formatMoney(sim.net1Q)}</strong>
                    </div>
                    <div class="qs-quincena-box">
                        <small>2da Quincena · ${esc(d2Label)}</small>
                        <strong class="privacy-sensitive">${formatMoney(sim.net2Q)}</strong>
                    </div>
               </div>`
            : '';

        const transportLine = sim.transportAid > 0
            ? `<div class="qs-net-preview-line"><span>+ Auxilio de transporte legal</span><strong class="positive privacy-sensitive">+${formatMoney(sim.transportAid)}</strong></div>`
            : '';
        const dedLabel = sim.ret > 0 ? '- Salud, pensión y retefuente' : '- Salud y pensión de ley (8%)';

        box.innerHTML = `
            <div class="qs-colilla-head">
                <div>
                    <small class="qs-colilla-eyebrow">Te entra libre al mes</small>
                    <strong class="qs-colilla-net privacy-sensitive">${formatMoney(sim.net)}</strong>
                </div>
                <span class="qs-colilla-pill">${qsState.contractFreq === 'biweekly' ? 'Quincenal' : esc(d1Label)} · Sinc.</span>
            </div>
            ${quincenaSplitHtml}
            <div class="qs-colilla-breakdown">
                <div class="qs-net-preview-line">
                    <span>Sueldo básico contrato</span>
                    <strong style="color:var(--text-main);" class="privacy-sensitive">${formatMoney(sim.basic)}</strong>
                </div>
                ${transportLine}
                <div class="qs-net-preview-line">
                    <span>${dedLabel}</span>
                    <strong class="negative privacy-sensitive">-${formatMoney(sim.deductions)}</strong>
                </div>
            </div>
        `;
        box.classList.remove('hidden');
    };

    const syncQsIncomeControlsUI = () => {
        const isContract = qsState.incomeMode === 'contract';
        document.querySelectorAll('#qs-step-2 [data-qs-inc-mode]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-qs-inc-mode') === qsState.incomeMode);
        });
        document.getElementById('qs-inc-contract-panel')?.classList.toggle('hidden', !isContract);
        document.getElementById('qs-inc-independent-panel')?.classList.toggle('hidden', isContract);

        document.querySelectorAll('#qs-contract-freq-group [data-qs-freq]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-qs-freq') === qsState.contractFreq);
        });
        const stdBtn = document.getElementById('qs-payday-std-btn');
        if (stdBtn) stdBtn.textContent = qsState.contractFreq === 'biweekly' ? 'Días 15 y 30' : 'Día 30';

        document.querySelectorAll('#qs-contract-payday-group [data-qs-payday]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-qs-payday') === qsState.contractPayDayMode);
        });

        const isCustomDays = qsState.contractPayDayMode === 'custom';
        const isBiweekly = qsState.contractFreq === 'biweekly';
        document.getElementById('qs-contract-custom-days')?.classList.toggle('hidden', !isCustomDays);
        document.getElementById('qs-custom-day-2-wrap')?.classList.toggle('hidden', !(isCustomDays && isBiweekly));
        const lblD1 = document.getElementById('qs-lbl-custom-d1');
        if (lblD1) lblD1.textContent = isBiweekly ? '1ra Quincena' : 'Día exacto de pago (1-31)';

        renderQsContractPreview();
        updateQsLiveBudgetBar();
    };

    const renderQsFixedCatalogAndList = () => {
        const catGrid = document.getElementById('qs-fixed-catalog-grid');
        const utilDrawer = document.getElementById('qs-utilities-drawer');
        const utilChips = document.getElementById('qs-utilities-subchips');
        const listEl = document.getElementById('qs-fixed-selected-list');
        if (!catGrid || !listEl) return;

        const catalog = getCatalog();
        const catalogBills = catalog.fixedBills || [];
        const utilityBills = catalog.utilityBills || [];
        const utilityIdSet = new Set(utilityBills.map(u => u.id));
        const selectedCatalogIds = new Set(qsState.selectedFixed.filter(x => !x.isCustom).map(x => x.catalogId));
        const activeUtilityCount = qsState.selectedFixed.filter(x => utilityIdSet.has(x.catalogId)).length;

        catGrid.innerHTML = catalogBills.map(bill => {
            if (bill.isUtilityGroup) {
                const isGroupActive = qsState.utilitiesDrawerOpen || activeUtilityCount > 0;
                const subNote = activeUtilityCount > 0
                    ? `${activeUtilityCount} servicio${activeUtilityCount === 1 ? '' : 's'} activo${activeUtilityCount === 1 ? '' : 's'}`
                    : 'Luz, Agua, Gas...';
                return `
                    <button type="button" class="qs-chip-card ${isGroupActive ? 'is-selected' : ''}" data-qs-utilities-group="1">
                        <span class="qs-chip-icon">${renderQsIcon(bill.icon, 15)}</span>
                        <span class="qs-chip-copy">
                            <span class="qs-chip-label">${esc(bill.label)}</span>
                            <span class="qs-chip-sub">${esc(subNote)}</span>
                        </span>
                    </button>
                `;
            }

            const active = selectedCatalogIds.has(bill.id);
            return `
                <button type="button" class="qs-chip-card ${active ? 'is-selected' : ''}" data-qs-fixed-toggle="${escA(bill.id)}">
                    <span class="qs-chip-icon">${renderQsIcon(bill.icon, 15)}</span>
                    <span class="qs-chip-copy">
                        <span class="qs-chip-label">${esc(bill.label)}</span>
                    </span>
                </button>
            `;
        }).join('');

        if (utilDrawer && utilChips) {
            utilDrawer.classList.toggle('hidden', !qsState.utilitiesDrawerOpen);
            if (qsState.utilitiesDrawerOpen) {
                utilChips.innerHTML = utilityBills.map(u => {
                    const isOn = selectedCatalogIds.has(u.id);
                    return `
                        <button type="button" class="qs-pill-choice ${isOn ? 'active' : ''}" data-qs-utility-toggle="${escA(u.id)}">
                            <span>${isOn ? '✓ ' : '+ '}${esc(u.label)}</span>
                        </button>
                    `;
                }).join('');
            }
        }

        if (qsState.selectedFixed.length === 0) {
            listEl.innerHTML = `
                <div style="padding:13px 14px; border-radius:14px; border:1px dashed var(--border-color); text-align:center; color:var(--text-muted); font-size:0.75rem; line-height:1.4;">
                    Toca arriba tus gastos fijos (como Arriendo o Servicios públicos) para asignar su valor y día de pago.
                </div>
            `;
            return;
        }

        const daysArr = Array.from({ length: 31 }, (_, i) => i + 1);
        listEl.innerHTML = qsState.selectedFixed.map(item => {
            const isBimonthly = item.cycle === 'bimonthly';
            const dayGridHtml = item.dayPickerOpen
                ? `<div class="qs-day-grid-popover">
                    ${daysArr.map(d => `<button type="button" class="qs-day-cell ${Number(item.day) === d ? 'active' : ''}" data-qs-pick-day="${d}" data-qs-uid="${escA(item.uid)}">${d}</button>`).join('')}
                   </div>`
                : '';

            const headerContent = item.isCustom
                ? `<input type="text" class="qs-std-input qs-fixed-name-input" data-qs-uid="${escA(item.uid)}" value="${escA(item.label)}" maxlength="30" placeholder="Nombre del gasto fijo (Ej. Parqueadero)" style="min-height:38px; padding:6px 10px; font-size:max(16px, 1rem);">`
                : `<div class="qs-fixed-item-title">
                        <strong>${esc(item.label)}</strong>
                        <small>${esc(item.category)} › ${esc(item.subcategory)} · ${isBimonthly ? 'Prorrateado /2 en Ptto' : 'Recurrente + Ptto'}</small>
                   </div>`;

            const cycleToggleHtml = item.allowCycleToggle
                ? `<div class="qs-cycle-mini-toggle" role="group" aria-label="Frecuencia del recibo">
                        <button type="button" class="qs-cycle-mini-btn ${!isBimonthly ? 'active' : ''}" data-qs-item-cycle="monthly" data-qs-uid="${escA(item.uid)}">Mensual</button>
                        <button type="button" class="qs-cycle-mini-btn ${isBimonthly ? 'active' : ''}" data-qs-item-cycle="bimonthly" data-qs-uid="${escA(item.uid)}">Bimestral</button>
                   </div>`
                : '';

            return `
                <div class="qs-fixed-item-card" data-qs-card-uid="${escA(item.uid)}">
                    <div class="qs-fixed-item-top">
                        ${headerContent}
                        <button type="button" class="qs-remove-btn" data-qs-remove-fixed="${escA(item.uid)}" aria-label="Quitar">✕</button>
                    </div>
                    <div class="qs-fixed-controls-row">
                        <div class="qs-inline-money-wrap">
                            <span>$</span>
                            <input type="text" class="qs-inline-money-input qs-fixed-amt-input" data-qs-uid="${escA(item.uid)}" inputmode="decimal" autocomplete="off" value="${escA(item.amountRaw)}" placeholder="${isBimonthly ? 'Valor recibo bimestral' : 'Valor mensual'}">
                        </div>
                        <button type="button" class="qs-day-trigger-btn ${item.dayPickerOpen ? 'is-open' : ''}" data-qs-toggle-day="${escA(item.uid)}">
                            <span>Día ${Number(item.day) || 15}</span>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                        </button>
                    </div>
                    ${dayGridHtml}
                    <div class="qs-item-bottom-meta">
                        <label class="qs-paid-check-label">
                            <input type="checkbox" class="qs-fixed-paid-chk" data-qs-uid="${escA(item.uid)}" ${item.alreadyPaid ? 'checked' : ''}>
                            <span>${isBimonthly ? 'Ya pagué este ciclo' : 'Ya pagué el de este mes'}</span>
                        </label>
                        ${cycleToggleHtml}
                    </div>
                </div>
            `;
        }).join('');
    };

    const formatWeeklyHint = (monthlyAmt) => {
        if (monthlyAmt <= 0) return 'Opcional';
        const weekly = Math.round(monthlyAmt / 4.33);
        return `≈ ${formatMoney(weekly)} / semana`;
    };

    let qsAutoSavingsPct = 20;

    const getCurrentQsFixedMonthlyEstimate = () => {
        const mode = typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'essential';
        if (mode === 'essential') return 0;
        let total = 0;
        const step3 = document.getElementById('qs-step-3');
        if (step3) {
            step3.querySelectorAll('input[type="text"], input[type="number"]').forEach((inp) => {
                if (inp.disabled || inp.closest('.hidden')) return;
                const val = parseMoneyInput(inp.value);
                if (val > 0 && !/day|dia/i.test(String(inp.id || inp.className || ''))) {
                    const card = inp.closest('[data-qs-fixed-id], .qs-fixed-item-card, .qs-utility-row');
                    const isBimonthly = Boolean(card && card.querySelector('.active[data-cycle="bimonthly"], [data-qs-cycle="bimonthly"].active'));
                    total = round2(total + (isBimonthly ? (val / 2) : val));
                }
            });
        }
        return total;
    };

    const renderQsAutoBudgetHelper = () => {
        const step4 = document.getElementById('qs-step-4');
        const listEl = document.getElementById('qs-variable-list');
        if (!step4 || !listEl || typeof window.buildQuickStartSuggestedBudget !== 'function') return;

        let box = document.getElementById('qs-auto-budget-box');
        if (!box) {
            box = document.createElement('div');
            box.id = 'qs-auto-budget-box';
            box.className = 'qs-auto-budget-card';
            listEl.parentElement.insertBefore(box, listEl);
        }

        let netInc = computeCurrentEstimatedNetIncome();
        if (netInc <= 0 && !qsState.incomeSkipped) {
            const liveIncDom = parseMoneyInput(document.getElementById('qs-live-income-val')?.textContent || '0');
            if (liveIncDom > 0) netInc = liveIncDom;
        }
        const fixedEst = getCurrentQsFixedMonthlyEstimate();
        const fmt = (n) => (typeof formatMoney === 'function' ? formatMoney(n) : `$ ${Math.round(n || 0).toLocaleString('es-CO')}`);

        if (netInc <= 0) {
            box.innerHTML = `
                <div class="qs-auto-budget-empty">
                    <span class="qs-chip-icon">${renderQsIcon('sparkles', 15)}</span>
                    <div style="min-width:0; flex:1;">
                        <strong>Distribución inicial flexible</strong>
                        <small>Define solo los topes que quieras vigilar. Si agregas tu ingreso en el paso anterior, Lumen calcula una base sugerida.</small>
                    </div>
                </div>
            `;
            return;
        }

        const plan = window.buildQuickStartSuggestedBudget({
            netIncome: netInc,
            fixedTotal: fixedEst,
            savingsPct: qsAutoSavingsPct,
            variableItems: getCatalog().variableBudgets || []
        });

        const pctBtns = [10, 20, 30].map((p) => `
            <button type="button" class="qs-save-pct-btn ${qsAutoSavingsPct === p ? 'is-active' : ''}" data-qs-save-pct="${p}">
                Reserva ${p}%
            </button>
        `).join('');

        const splitRows = plan.items.map((it) => `
            <div class="qs-auto-split-row">
                <span>${esc(it.label)} <small style="color:var(--text-muted);">(${it.pctOfVariables}%)</small></span>
                <strong class="privacy-sensitive">${esc(fmt(it.amount))}</strong>
            </div>
        `).join('');

        const capNotice = plan.cappedByFixed
            ? `<small class="qs-auto-cap-note">Tus pagos fijos ya ocupan gran parte del ingreso; ajustamos el ahorro disponible para cuadrar al peso.</small>`
            : '';

        box.innerHTML = `
            <div class="qs-auto-budget-head">
                <div>
                    <strong>Base sugerida según tu ingreso</strong>
                    <small>Base neta estimada: <b class="privacy-sensitive">${esc(fmt(plan.netIncome))}</b>/mes</small>
                </div>
            </div>
            <div class="qs-save-pct-row" role="group" aria-label="Reserva mensual sugerida">
                ${pctBtns}
            </div>
            <div class="qs-auto-metrics-grid">
                <div class="qs-auto-metric">
                    <small>Reserva mensual</small>
                    <strong class="privacy-sensitive" style="color:var(--sem-savings, var(--accent));">${esc(fmt(plan.savingsTarget))}</strong>
                </div>
                ${plan.fixedTotal > 0 ? `
                <div class="qs-auto-metric">
                    <small>Pagos fijos</small>
                    <strong class="privacy-sensitive">${esc(fmt(plan.fixedTotal))}</strong>
                </div>` : ''}
                <div class="qs-auto-metric">
                    <small>Cupo variable</small>
                    <strong class="privacy-sensitive">${esc(fmt(plan.availableForVariables))}</strong>
                </div>
            </div>
            ${capNotice}
            <details class="qs-auto-split-details">
                <summary><span>Ver detalle por categoría</span><span aria-hidden="true">▾</span></summary>
                <div class="qs-auto-split-list">${splitRows}</div>
            </details>
            <div class="qs-auto-budget-foot">
                <button type="button" class="mini-action-btn qs-apply-auto-btn" data-qs-apply-auto="1">Usar esta base</button>
                <small>Es solo un punto de partida: podrás recalibrar cada categoría desde Presupuesto.</small>
            </div>
        `;

        if (step4.dataset.qsAutoBudgetBound !== '1') {
            step4.dataset.qsAutoBudgetBound = '1';
            step4.addEventListener('click', (ev) => {
                const pctBtn = ev.target.closest('[data-qs-save-pct]');
                if (pctBtn) {
                    const nextP = parseInt(pctBtn.getAttribute('data-qs-save-pct'), 10);
                    if ([10, 20, 30].includes(nextP)) {
                        qsAutoSavingsPct = nextP;
                        renderQsAutoBudgetHelper();
                    }
                    return;
                }
                const applyBtn = ev.target.closest('[data-qs-apply-auto]');
                if (applyBtn) {
                    let curNet = computeCurrentEstimatedNetIncome();
                    if (curNet <= 0 && !qsState.incomeSkipped) {
                        const liveIncDom = parseMoneyInput(document.getElementById('qs-live-income-val')?.textContent || '0');
                        if (liveIncDom > 0) curNet = liveIncDom;
                    }
                    const curFix = getCurrentQsFixedMonthlyEstimate();
                    const sug = window.buildQuickStartSuggestedBudget({
                        netIncome: curNet,
                        fixedTotal: curFix,
                        savingsPct: qsAutoSavingsPct,
                        variableItems: getCatalog().variableBudgets || []
                    });
                    if (sug.ok) {
                        sug.items.forEach((it) => {
                            qsState.variableAmounts[it.id] = typeof formatNumberInput === 'function'
                                ? formatNumberInput(it.amount)
                                : String(Math.round(it.amount));
                        });
                        window._qsPendingSavingsGoal = sug.savingsTarget;
                        renderQsVariableBudgetsList();
                        const firstVarInp = document.querySelector('#qs-variable-list .qs-var-amt-input');
                        if (firstVarInp) firstVarInp.dispatchEvent(new Event('input', { bubbles: true }));
                        window.showLumenToast?.('Base inicial cargada. Ajusta cualquier valor a tu ritmo.', 'success');
                    }
                }
            });
        }
    };

    const bindQsStep4VisibilityObserver = () => {
        const step4 = document.getElementById('qs-step-4');
        if (!step4 || step4.dataset.qsStep4VisObsBound === '1') return;
        step4.dataset.qsStep4VisObsBound = '1';
        let wasHidden = step4.classList.contains('hidden');
        new MutationObserver(() => {
            const isHiddenNow = step4.classList.contains('hidden');
            if (wasHidden && !isHiddenNow) {
                renderQsVariableBudgetsList();
            }
            wasHidden = isHiddenNow;
        }).observe(step4, { attributes: true, attributeFilter: ['class'] });
    };

    const renderQsVariableBudgetsList = () => {
        bindQsStep4VisibilityObserver();
        const step4 = document.getElementById('qs-step-4');
        const listEl = document.getElementById('qs-variable-list');
        if (!listEl) return;

        const isEssential = (typeof window.getLumenMode === 'function' ? window.getLumenMode() : 'essential') === 'essential';
        const headTitle = step4?.querySelector('.qs-step-head h3');
        const headDesc = step4?.querySelector('.qs-step-head p');
        if (headTitle) {
            headTitle.textContent = isEssential ? 'Tu presupuesto del mes' : 'Tus gastos del día a día';
        }
        if (headDesc) {
            headDesc.textContent = isEssential
                ? 'Asigna topes aproximados a tus gastos principales (vivienda, servicios y día a día) o usa la base sugerida.'
                : 'Pon un tope mensual aproximado solo en lo que quieras vigilar. Te mostramos cuánto representa por semana.';
        }

        renderQsAutoBudgetHelper();
        const vars = getCatalog().variableBudgets || [];
        listEl.innerHTML = vars.map(v => {
            const rawVal = qsState.variableAmounts[v.id] || '';
            const numVal = parseMoneyInput(rawVal);
            const subLabel = (isEssential && v.hint) ? v.hint : `${v.category} › ${v.subcategory}`;
            return `
                <div class="qs-var-item-card">
                    <div class="qs-fixed-item-top">
                        <div style="display:flex; align-items:center; gap:9px; min-width:0; flex:1;">
                            <span class="qs-chip-icon">${renderQsIcon(v.icon, 15)}</span>
                            <div class="qs-fixed-item-title">
                                <strong>${esc(v.label)}</strong>
                                <small>${esc(subLabel)}</small>
                            </div>
                        </div>
                        <small data-qs-var-weekly="${escA(v.id)}" class="privacy-sensitive" style="font-size:0.6875rem; font-weight:700; color:var(--accent); flex-shrink:0;">${esc(formatWeeklyHint(numVal))}</small>
                    </div>
                    <div class="qs-inline-money-wrap">
                        <span>$</span>
                        <input type="text" class="qs-inline-money-input qs-var-amt-input" data-qs-var-id="${escA(v.id)}" inputmode="decimal" autocomplete="off" value="${escA(rawVal)}" placeholder="Tope mensual (opcional)">
                    </div>
                </div>
            `;
        }).join('');
    };

    const renderQsExploreModulesGrid = () => {
        const listEl = document.getElementById('qs-explore-modules-grid');
        if (!listEl) return;
        const mods = getCatalog().exploreModules || [];
        listEl.innerHTML = mods.map(m => `
            <button type="button" class="qs-explore-row" data-qs-explore="${escA(m.id)}">
                <span class="qs-explore-row-icon">${renderQsIcon(m.icon, 18)}</span>
                <span class="qs-explore-row-copy">
                    <strong>${esc(m.label)}</strong>
                    <small>${esc(m.desc)}</small>
                </span>
                <span class="qs-explore-row-arrow" aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                </span>
            </button>
        `).join('');
    };

    const renderQsFinalSummary = (res, initBalNum) => {
        const box = document.getElementById('qs-final-summary-box');
        if (!box || !res) return;

        const subTypeLabels = {
            savings: 'Ahorros',
            checking: 'Corriente',
            wallet: 'Billetera',
            cash: 'Efectivo'
        };
        const subTag = subTypeLabels[res.accountSubType] || 'Principal';
        const defSuffix = res.isDefaultAccount ? ' · Principal' : '';
        const extraSuffix = res.extraAccountsCount > 0 ? ` (+${res.extraAccountsCount} extra)` : '';
        const accDisplay = (res.accountId === 'Efectivo' ? 'Efectivo' : `${res.accountId} · ${subTag}`) + defSuffix + extraSuffix;

        const incAmt = Math.max(0, round2(res.estimatedMonthlyNetIncome || 0));
        const hasIncome = incAmt > 0;
        const fixedAmt = Math.max(0, round2(res.fixedTotalMonthly || 0));
        const varAmt = Math.max(0, round2(res.variableTotalMonthly || 0));
        const totalPlanned = round2(fixedAmt + varAmt);
        const freeMargin = round2(res.estimatedFreeMonthlyMargin || 0);

        let heroLabel = 'Margen libre mensual estimado';
        let heroVal = formatMoney(freeMargin);
        let heroTone = freeMargin >= 0 ? 'positive' : 'negative';
        let heroSub = 'Después de separar tus pagos fijos y topes diarios';

        if (!hasIncome) {
            heroLabel = totalPlanned > 0 ? 'Presupuesto mensual configurado' : 'Saldo inicial activo';
            heroVal = totalPlanned > 0 ? formatMoney(totalPlanned) : formatMoney(initBalNum || 0);
            heroTone = '';
            heroSub = 'Cuenta activa y calendario conectado';
        }

        const barSegments = [];
        if (hasIncome && freeMargin >= 0) {
            const fixedPct = Math.min(100, Math.round((fixedAmt / incAmt) * 100));
            const varPct = Math.min(100 - fixedPct, Math.round((varAmt / incAmt) * 100));
            const freePct = Math.max(0, 100 - fixedPct - varPct);
            if (fixedPct > 0) barSegments.push({ pct: fixedPct, color: '#2563eb', label: `Fijos ${fixedPct}%` });
            if (varPct > 0) barSegments.push({ pct: varPct, color: '#f59e0b', label: `Topes ${varPct}%` });
            if (freePct > 0) barSegments.push({ pct: freePct, color: 'var(--positive)', label: `Libre ${freePct}%` });
        } else if (hasIncome && freeMargin < 0 && totalPlanned > 0) {
            const coveredPct = Math.max(0, Math.min(100, Math.round((incAmt / totalPlanned) * 100)));
            const excessPct = Math.max(0, 100 - coveredPct);
            if (coveredPct > 0) barSegments.push({ pct: coveredPct, color: '#2563eb', label: `Cubierto ${coveredPct}%` });
            if (excessPct > 0) barSegments.push({ pct: excessPct, color: 'var(--negative)', label: `Exceso ${excessPct}%` });
        } else if (!hasIncome && totalPlanned > 0) {
            const fixedPct = Math.round((fixedAmt / totalPlanned) * 100);
            const varPct = Math.max(0, 100 - fixedPct);
            if (fixedPct > 0) barSegments.push({ pct: fixedPct, color: '#2563eb', label: `Fijos ${fixedPct}%` });
            if (varPct > 0) barSegments.push({ pct: varPct, color: '#f59e0b', label: `Topes ${varPct}%` });
        }

        const ratioBarHtml = barSegments.length > 0
            ? `
                <div class="qs-finish-ratio-track" aria-hidden="true">
                    ${barSegments.map(seg => `<div style="width:${seg.pct}%; height:100%; border-radius:999px; background:${seg.color};"></div>`).join('')}
                </div>
                <div class="qs-finish-legend">
                    ${barSegments.map(seg => `
                        <span class="qs-finish-legend-item">
                            <span class="qs-finish-legend-dot" style="background:${seg.color};"></span>
                            <span>${esc(seg.label)}</span>
                        </span>
                    `).join('')}
                </div>
            `
            : '';

        box.innerHTML = `
            <div class="qs-finish-hero-card">
                <div class="qs-finish-top-bar">
                    <span class="qs-finish-status-pill">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>
                        <span>Base lista</span>
                    </span>
                    <small style="font-size:0.6875rem; font-weight:700; color:var(--hero-muted); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(accDisplay)}</small>
                </div>

                <div class="qs-finish-main-metric">
                    <small>${esc(heroLabel)}</small>
                    <strong class="${heroTone} privacy-sensitive">${heroVal}</strong>
                    <span>${esc(heroSub)}</span>
                </div>

                ${ratioBarHtml}

                <div class="qs-finish-kpi-grid">
                    <div class="qs-finish-kpi-box">
                        <small>Saldo hoy (${esc(res.accountId)})</small>
                        <strong class="privacy-sensitive">${initBalNum !== null ? formatMoney(initBalNum) : '$ 0,00'}</strong>
                    </div>
                    <div class="qs-finish-kpi-box">
                        <small>Ingreso neto / mes</small>
                        <strong class="${hasIncome ? 'positive' : ''} privacy-sensitive">${hasIncome ? formatMoney(incAmt) : 'Por definir'}</strong>
                    </div>
                    <div class="qs-finish-kpi-box">
                        <small>Recurrentes (${res.fixedCount})</small>
                        <strong class="privacy-sensitive">${res.fixedCount > 0 ? formatMoney(fixedAmt) : '$ 0,00'}</strong>
                    </div>
                    <div class="qs-finish-kpi-box">
                        <small>Topes diarios (${res.variableCount})</small>
                        <strong class="privacy-sensitive">${res.variableCount > 0 ? formatMoney(varAmt) : '$ 0,00'}</strong>
                    </div>
                </div>
            </div>
        `;

        renderQsExploreModulesGrid();
    };

    const syncQsStepChrome = () => {
        const step = qsState.step;
        [1, 2, 3, 4, 5].forEach(n => {
            document.getElementById(`qs-step-${n}`)?.classList.toggle('hidden', n !== step);
        });

        const backBtn = document.getElementById('qs-btn-back');
        const skipTopBtn = document.getElementById('qs-btn-skip-all');
        const stepPill = document.getElementById('qs-step-pill');
        const progFill = document.getElementById('qs-progress-fill');
        const skipStepBtn = document.getElementById('qs-btn-skip-step');
        const nextBtn = document.getElementById('qs-btn-next');
        const scrollBody = document.getElementById('qs-body-scroll');

        if (backBtn) backBtn.classList.toggle('hidden', step <= 1 || step === 5);
        if (skipTopBtn) skipTopBtn.classList.toggle('hidden', step === 5);
        if (stepPill) stepPill.textContent = step <= 4 ? `Paso ${step} de 4` : 'Tu base en Lumen';
        if (progFill) progFill.style.width = `${Math.min(100, step * 25)}%`;

        if (step === 1) {
            skipStepBtn?.classList.add('hidden');
            if (nextBtn) nextBtn.textContent = 'Continuar';
        } else if (step === 2 || step === 3) {
            if (skipStepBtn) {
                skipStepBtn.textContent = 'Omitir paso';
                skipStepBtn.classList.remove('hidden');
            }
            if (nextBtn) nextBtn.textContent = 'Continuar';
        } else if (step === 4) {
            if (skipStepBtn) {
                skipStepBtn.textContent = 'Omitir paso';
                skipStepBtn.classList.remove('hidden');
            }
            if (nextBtn) nextBtn.textContent = 'Guardar mi base';
        } else if (step === 5) {
            if (skipStepBtn) {
                skipStepBtn.textContent = '+ Primer gasto';
                skipStepBtn.classList.remove('hidden');
            }
            if (nextBtn) nextBtn.textContent = 'Ir a mi Resumen';
        }

        if (scrollBody) scrollBody.scrollTop = 0;
        updateQsLiveBudgetBar();
    };

    let qsPrepTimers = [];
    let isQsPreparing = false;

    const clearQsPrepRitual = () => {
        qsPrepTimers.forEach((tid) => clearTimeout(tid));
        qsPrepTimers = [];
        isQsPreparing = false;
        document.getElementById('qs-preparing-overlay')?.remove();
        document.getElementById('qs-step-5')?.classList.remove('lumen-cascade-active');
    };

    const triggerQsStep5Cascade = () => {
        const step5 = document.getElementById('qs-step-5');
        if (!step5) return;
        const reduced = Boolean(
            document.body?.classList.contains('no-animations') ||
            window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
        );
        if (reduced) return;

        step5.classList.remove('lumen-cascade-active');
        void step5.offsetWidth;
        step5.classList.add('lumen-cascade-active');
        qsPrepTimers.push(setTimeout(() => {
            step5.classList.remove('lumen-cascade-active');
        }, 620));
    };

    const playQsPreparingRitualAndReveal = (onReveal) => {
        const modal = getModal();
        const sheet = modal?.querySelector('.qs-wizard-sheet');
        const reduced = Boolean(
            document.body?.classList.contains('no-animations') ||
            window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
        );

        if (!sheet || reduced) {
            onReveal();
            triggerQsStep5Cascade();
            return;
        }

        clearQsPrepRitual();
        isQsPreparing = true;

        const overlay = document.createElement('div');
        overlay.id = 'qs-preparing-overlay';
        overlay.className = 'qs-preparing-overlay';
        overlay.setAttribute('role', 'status');
        overlay.setAttribute('aria-live', 'polite');
        overlay.innerHTML = `
            <div class="qs-prep-tile" aria-hidden="true">
                <svg width="48" height="48" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <defs>
                        <linearGradient id="lumenPrepLoopGrad" x1="15%" y1="10%" x2="85%" y2="90%">
                            <stop offset="0%" stop-color="#00C49F"/>
                            <stop offset="50%" stop-color="#0033AA"/>
                            <stop offset="100%" stop-color="#00C49F"/>
                        </linearGradient>
                    </defs>
                    <path d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="rgba(11, 15, 25, 0.10)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
                    <path class="qs-prep-loop-path" pathLength="100" d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="url(#lumenPrepLoopGrad)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </div>
            <div class="qs-prep-copy">
                <h4 id="qs-prep-title" class="qs-prep-title">Preparando tu margen...</h4>
                <span id="qs-prep-sub" class="qs-prep-sub">Cuadrando cuentas y saldos iniciales</span>
            </div>
            <div class="qs-prep-track" aria-hidden="true">
                <div id="qs-prep-fill" class="qs-prep-fill"></div>
            </div>
        `;
        sheet.appendChild(overlay);

        const titleEl = overlay.querySelector('#qs-prep-title');
        const subEl = overlay.querySelector('#qs-prep-sub');
        const fillEl = overlay.querySelector('#qs-prep-fill');

        const swapPrepCopy = (nextTitle, nextSub) => {
            if (titleEl) titleEl.style.opacity = '0';
            if (subEl) subEl.style.opacity = '0';
            qsPrepTimers.push(setTimeout(() => {
                if (titleEl) {
                    titleEl.textContent = nextTitle;
                    titleEl.style.opacity = '1';
                }
                if (subEl) {
                    subEl.textContent = nextSub;
                    subEl.style.opacity = '1';
                }
            }, 150));
        };

        qsPrepTimers.push(setTimeout(() => {
            if (fillEl) fillEl.style.width = '36%';
        }, 60));

        qsPrepTimers.push(setTimeout(() => {
            swapPrepCopy('Conectando tu calendario...', 'Sincronizando pagos fijos y topes diarios');
            if (fillEl) fillEl.style.width = '74%';
        }, 850));

        qsPrepTimers.push(setTimeout(() => {
            swapPrepCopy('¡Tu base está lista!', 'Abriendo tu resumen personalizado');
            if (fillEl) fillEl.style.width = '100%';
            onReveal();
        }, 1700));

        qsPrepTimers.push(setTimeout(() => {
            overlay.classList.add('is-fading');
            triggerQsStep5Cascade();
        }, 2200));

        qsPrepTimers.push(setTimeout(() => {
            overlay.remove();
            isQsPreparing = false;
        }, 2540));
    };

    const executeQsCommitAndShowSummary = (skipVariables = false) => {
        if (isQsPreparing || typeof window.commitQuickStartWizard !== 'function') return;

        const effSubType = resolveEffectiveAccountSubType();
        let finalAccName = 'Bancolombia';

        if (qsState.accountNature === 'cash') {
            finalAccName = 'Efectivo';
        } else if (qsState.selectedAccountKey === 'custom_bank' || qsState.selectedAccountKey === 'custom_wallet') {
            finalAccName = qsState.customAccountName.trim() || (qsState.accountNature === 'wallet' ? 'Mi Billetera' : 'Cuenta Principal');
        } else {
            const list = (getCatalog().accountsByNature || {})[qsState.accountNature] || [];
            const chosen = list.find(a => a.id === qsState.selectedAccountKey);
            finalAccName = chosen?.id || (qsState.accountNature === 'wallet' ? 'Nequi' : 'Bancolombia');
        }

        const hasTypedBal = qsState.accountBalanceRaw.trim() !== '';
        const parsedInitBal = hasTypedBal ? Math.max(0, parseMoneyInput(qsState.accountBalanceRaw)) : null;

        let incomePayload = { mode: 'skip' };
        if (!qsState.incomeSkipped) {
            if (qsState.incomeMode === 'contract' && parseMoneyInput(qsState.contractBasicRaw) > 0) {
                incomePayload = {
                    mode: 'contract',
                    basicSalary: parseMoneyInput(qsState.contractBasicRaw),
                    isIntegral: Boolean(qsState.contractIsIntegral),
                    frequency: qsState.contractFreq,
                    payDay: resolveContractPayDayCode(),
                    customPayDay1: clampDay(qsState.customDay1, 15),
                    customPayDay2: clampDay(qsState.customDay2, 30)
                };
            } else if (qsState.incomeMode === 'independent' && parseMoneyInput(qsState.indepAmountRaw) > 0) {
                incomePayload = {
                    mode: 'independent',
                    monthlyAmount: parseMoneyInput(qsState.indepAmountRaw),
                    label: qsState.indepLabel.trim() || 'Ingreso Principal',
                    day: clampDay(qsState.indepDay, 30),
                    alreadyReceived: qsState.indepAlreadyReceived
                };
            }
        }

        const fixedBillsPayload = qsState.selectedFixed
            .filter(f => parseMoneyInput(f.amountRaw) > 0)
            .map((f, idx) => {
                const cleanTitle = (f.label || '').trim() || `Pago fijo ${idx + 1}`;
                return {
                    label: cleanTitle,
                    category: f.category || 'Otros Gastos',
                    subcategory: f.isCustom ? cleanTitle : (f.subcategory || cleanTitle),
                    amount: parseMoneyInput(f.amountRaw),
                    cycle: f.cycle === 'bimonthly' ? 'bimonthly' : 'monthly',
                    day: f.day,
                    alreadyPaid: Boolean(f.alreadyPaid)
                };
            });

        const variableBudgetsPayload = skipVariables
            ? []
            : (getCatalog().variableBudgets || [])
                .filter(v => parseMoneyInput(qsState.variableAmounts[v.id]) > 0)
                .map(v => ({
                    label: v.label,
                    category: v.category,
                    subcategory: v.subcategory,
                    amount: parseMoneyInput(qsState.variableAmounts[v.id])
                }));

        const extraAccountsPayload = [];
        if (qsState.accountNature !== 'cash' && qsState.extraCashRaw.trim() !== '') {
            const cashAmt = Math.max(0, parseMoneyInput(qsState.extraCashRaw));
            if (cashAmt > 0) {
                extraAccountsPayload.push({
                    name: 'Efectivo',
                    accountSubType: 'cash',
                    initialBalance: cashAmt
                });
            }
        }
        qsState.extraWallets.forEach((w) => {
            const wName = String(w.label || '').trim();
            if (!wName) return;
            const hasWBal = String(w.amountRaw || '').trim() !== '';
            extraAccountsPayload.push({
                name: wName,
                accountSubType: 'wallet',
                initialBalance: hasWBal ? Math.max(0, parseMoneyInput(w.amountRaw)) : null
            });
        });

        const res = window.commitQuickStartWizard({
            account: {
                name: finalAccName,
                accountSubType: effSubType,
                initialBalance: parsedInitBal,
                makeDefault: Boolean(qsState.makeDefault),
                gmfExempt: effSubType === 'savings' && Boolean(qsState.gmfExempt)
            },
            extraAccounts: extraAccountsPayload,
            income: incomePayload,
            fixedBills: fixedBillsPayload,
            variableBudgets: variableBudgetsPayload
        });

        if (!res || !res.ok) return;
        qsState.commitResult = res;

        hasUnsavedChanges = false;
        if (typeof renderAccountSelects === 'function') renderAccountSelects();
        if (typeof renderCategoryOptions === 'function') {
            renderCategoryOptions(document.getElementById('type')?.value || 'expense');
        }
        if (res.savedContractSalary) {
            if (typeof renderSalaryUI === 'function') renderSalaryUI(true);
            if (typeof window.syncPayrollToRecurring === 'function') window.syncPayrollToRecurring();
        }
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        if (typeof renderBudgetView === 'function') renderBudgetView();
        if (typeof updateDashboard === 'function') updateDashboard();

        playQsPreparingRitualAndReveal(() => {
            renderQsFinalSummary(res, parsedInitBal);
            qsState.step = 5;
            syncQsStepChrome();
        });
    };

    const purgeAndCloseQsWizard = () => {
        clearQsPrepRitual();
        const modal = getModal();
        qsState = createInitialQsState();
        hasUnsavedChanges = false;

        ['qs-custom-account-name', 'qs-account-balance', 'qs-extra-cash-balance', 'qs-contract-basic', 'qs-indep-amount'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = '';
        });
        ['qs-gmf-info-banner', 'qs-extra-wallet-pills', 'qs-extra-wallets-list', 'qs-contract-preview-card', 'qs-utilities-subchips', 'qs-fixed-selected-list', 'qs-variable-list', 'qs-final-summary-box', 'qs-explore-modules-grid'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = '';
        });
        const incVal = document.getElementById('qs-live-income-val');
        const remVal = document.getElementById('qs-live-remaining-val');
        if (incVal) incVal.textContent = '$ 0';
        if (remVal) remVal.textContent = '$ 0';

        modal?.classList.add('hidden');
    };

    const navigateFromExploreCard = (targetKey) => {
        purgeAndCloseQsWizard();
        setTimeout(() => {
            if (targetKey === 'cards') {
                document.getElementById('drawer-cards')?.click();
            } else if (targetKey === 'debts') {
                document.getElementById('drawer-debts')?.click();
            } else if (targetKey === 'savings') {
                document.getElementById('drawer-pockets')?.click();
            } else if (targetKey === 'payroll_bonuses') {
                document.getElementById('drawer-salary')?.click();
                setTimeout(() => {
                    const nsToggle = document.getElementById('profile-has-non-salary');
                    const nsTarget = nsToggle?.closest('.switch-row') || document.getElementById('non-salary-section');
                    nsTarget?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
                }, 90);
            }
        }, 60);
    };

    window.openQuickStartWizard = ({ autoFromWelcome = false } = {}) => {
        if (document.body.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.() || financeData?.isDemoMode) {
            return;
        }
        if (autoFromWelcome) {
            const activeTxs = (financeData?.transactions || []).filter(t => t && !t.isDeleted);
            const customAccs = financeData?.customAccounts || [];
            if (activeTxs.length > 0 || customAccs.length > 1 || financeData?.preferences?.quickStartCompleted) {
                return;
            }
        }

        const modal = getModal();
        if (!modal) return;

        qsState = createInitialQsState();
        const existingSal = typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null) : null;
        if (existingSal && Number(existingSal.basicSalary) > 0) {
            qsState.contractBasicRaw = formatNumberInput(existingSal.basicSalary);
            qsState.contractFreq = existingSal.frequency === 'biweekly' ? 'biweekly' : 'monthly';
        }

        const balInp = document.getElementById('qs-account-balance');
        if (balInp) balInp.value = '';
        const customNameInp = document.getElementById('qs-custom-account-name');
        if (customNameInp) customNameInp.value = '';
        const existingDefAcc = (financeData?.customAccounts || []).find(a => a && a.isDefault);
        qsState.makeDefault = !existingDefAcc;
        const defChk = document.getElementById('qs-account-make-default');
        if (defChk) defChk.checked = qsState.makeDefault;
        const gmfChk = document.getElementById('qs-account-gmf-exempt');
        if (gmfChk) gmfChk.checked = true;
        const basicInp = document.getElementById('qs-contract-basic');
        if (basicInp) basicInp.value = qsState.contractBasicRaw;
        const d1Inp = document.getElementById('qs-custom-day-1');
        if (d1Inp) d1Inp.value = '15';
        const d2Inp = document.getElementById('qs-custom-day-2');
        if (d2Inp) d2Inp.value = '30';
        const indepInp = document.getElementById('qs-indep-amount');
        if (indepInp) indepInp.value = '';
        const indepLbl = document.getElementById('qs-indep-label');
        if (indepLbl) indepLbl.value = 'Ingreso Principal';
        const indepDay = document.getElementById('qs-indep-day');
        if (indepDay) indepDay.value = '30';
        const indepRec = document.getElementById('qs-indep-already-received');
        if (indepRec) indepRec.checked = false;

        renderQsStep1AccountUI();
        syncQsIncomeControlsUI();
        renderQsFixedCatalogAndList();
        renderQsVariableBudgetsList();
        syncQsStepChrome();

        hasUnsavedChanges = false;
        modal.classList.remove('hidden');
    };

    const addOrFocusCatalogFixedItem = (billMeta, modal) => {
        if (!billMeta) return;
        const existingIdx = qsState.selectedFixed.findIndex(x => !x.isCustom && x.catalogId === billMeta.id);
        if (existingIdx !== -1) {
            const exItem = qsState.selectedFixed[existingIdx];
            if (parseMoneyInput(exItem.amountRaw) <= 0) {
                qsState.selectedFixed.splice(existingIdx, 1);
                renderQsFixedCatalogAndList();
                updateQsLiveBudgetBar();
            } else {
                modal.querySelector(`.qs-fixed-amt-input[data-qs-uid="${exItem.uid}"]`)?.focus();
            }
            return;
        }

        const todayNum = new Date().getDate();
        const uid = `qsf_${billMeta.id}`;
        qsState.selectedFixed.push({
            uid,
            catalogId: billMeta.id,
            isCustom: false,
            label: billMeta.label,
            category: billMeta.category,
            subcategory: billMeta.subcategory,
            cycle: billMeta.cycle === 'bimonthly' ? 'bimonthly' : 'monthly',
            allowCycleToggle: Boolean(billMeta.allowCycleToggle),
            amountRaw: '',
            day: billMeta.defaultDay || 15,
            alreadyPaid: (billMeta.defaultDay || 15) < todayNum,
            dayPickerOpen: false
        });
        renderQsFixedCatalogAndList();
        setTimeout(() => modal.querySelector(`.qs-fixed-amt-input[data-qs-uid="${uid}"]`)?.focus(), 40);
    };

    const bindQsEvents = () => {
        const modal = getModal();
        if (!modal || modal.dataset.qsBound === '1') return;
        modal.dataset.qsBound = '1';

        modal.addEventListener('click', (e) => {
            if (e.target === modal) e.stopPropagation();
        }, true);

        modal.addEventListener('click', (e) => {
            hasUnsavedChanges = false;

            if (e.target.closest('#qs-btn-skip-all')) {
                purgeAndCloseQsWizard();
                updateDashboard?.();
                return;
            }

            if (e.target.closest('#qs-btn-back')) {
                if (qsState.step > 1 && qsState.step <= 4) {
                    qsState.step -= 1;
                    syncQsStepChrome();
                }
                return;
            }

            if (e.target.closest('#qs-btn-skip-step')) {
                if (qsState.step === 2) {
                    qsState.incomeSkipped = true;
                    qsState.step = 3;
                    syncQsStepChrome();
                } else if (qsState.step === 3) {
                    qsState.selectedFixed = [];
                    qsState.utilitiesDrawerOpen = false;
                    renderQsFixedCatalogAndList();
                    qsState.step = 4;
                    syncQsStepChrome();
                } else if (qsState.step === 4) {
                    executeQsCommitAndShowSummary(true);
                } else if (qsState.step === 5) {
                    purgeAndCloseQsWizard();
                    setTimeout(() => window.openOmniModal?.({ type: 'expense' }), 80);
                }
                return;
            }

            if (e.target.closest('#qs-btn-next')) {
                if (qsState.step === 1) {
                    const needsCustomName = (qsState.accountNature === 'savings' && qsState.selectedAccountKey === 'custom_bank')
                        || (qsState.accountNature === 'wallet' && qsState.selectedAccountKey === 'custom_wallet');
                    if (needsCustomName && !qsState.customAccountName.trim()) {
                        document.getElementById('qs-custom-account-name')?.focus();
                        return;
                    }
                    qsState.step = 2;
                    syncQsStepChrome();
                } else if (qsState.step === 2) {
                    qsState.incomeSkipped = false;
                    qsState.step = 3;
                    syncQsStepChrome();
                } else if (qsState.step === 3) {
                    qsState.step = 4;
                    syncQsStepChrome();
                } else if (qsState.step === 4) {
                    executeQsCommitAndShowSummary(false);
                } else if (qsState.step === 5) {
                    purgeAndCloseQsWizard();
                    window.switchMainTab?.('home');
                    window.scrollTo?.({ top: 0, behavior: 'smooth' });
                }
                return;
            }

            const exploreBtn = e.target.closest('[data-qs-explore]');
            if (exploreBtn) {
                navigateFromExploreCard(exploreBtn.getAttribute('data-qs-explore') || '');
                return;
            }

            const natureBtn = e.target.closest('[data-qs-nature]');
            if (natureBtn) {
                const nextNature = natureBtn.getAttribute('data-qs-nature') || 'savings';
                if (qsState.accountNature !== nextNature) {
                    qsState.accountNature = nextNature;
                    qsState.customAccountName = '';
                    const customInp = document.getElementById('qs-custom-account-name');
                    if (customInp) customInp.value = '';
                    if (nextNature === 'savings') qsState.selectedAccountKey = 'Bancolombia';
                    else if (nextNature === 'wallet') qsState.selectedAccountKey = 'Nequi';
                    else qsState.selectedAccountKey = 'Efectivo';
                }
                renderQsStep1AccountUI();
                if (nextNature === 'cash') {
                    setTimeout(() => document.getElementById('qs-account-balance')?.focus(), 40);
                }
                return;
            }

            const accBtn = e.target.closest('[data-qs-acc]');
            if (accBtn) {
                qsState.selectedAccountKey = accBtn.getAttribute('data-qs-acc') || 'Bancolombia';
                renderQsStep1AccountUI();
                if (qsState.selectedAccountKey === 'custom_bank' || qsState.selectedAccountKey === 'custom_wallet') {
                    setTimeout(() => document.getElementById('qs-custom-account-name')?.focus(), 40);
                } else {
                    setTimeout(() => document.getElementById('qs-account-balance')?.focus(), 40);
                }
                return;
            }

            const bankSubBtn = e.target.closest('[data-qs-bank-sub]');
            if (bankSubBtn) {
                qsState.customBankSubType = bankSubBtn.getAttribute('data-qs-bank-sub') === 'checking' ? 'checking' : 'savings';
                renderQsStep1AccountUI();
                return;
            }

            const addExtraWalletBtn = e.target.closest('[data-qs-add-extra-wallet]');
            if (addExtraWalletBtn) {
                const wId = addExtraWalletBtn.getAttribute('data-qs-add-extra-wallet') || '';
                if (wId === 'custom_wallet') {
                    const uid = `qsw_custom_${qsCustomSeq++}`;
                    qsState.extraWallets.push({ uid, catalogId: 'custom_wallet', label: '', isCustom: true, amountRaw: '' });
                    renderQsExtraAccountsUI();
                    setTimeout(() => modal.querySelector(`.qs-extra-wallet-name[data-qs-extra-uid="${uid}"]`)?.focus(), 40);
                    return;
                }
                const exIdx = qsState.extraWallets.findIndex(w => !w.isCustom && String(w.catalogId).toLowerCase() === wId.toLowerCase());
                if (exIdx !== -1) {
                    if (parseMoneyInput(qsState.extraWallets[exIdx].amountRaw) <= 0) {
                        qsState.extraWallets.splice(exIdx, 1);
                        renderQsExtraAccountsUI();
                    } else {
                        modal.querySelector(`.qs-extra-wallet-amt[data-qs-extra-uid="${qsState.extraWallets[exIdx].uid}"]`)?.focus();
                    }
                    return;
                }
                const walletMeta = ((getCatalog().accountsByNature || {}).wallet || []).find(w => w.id === wId);
                if (walletMeta) {
                    const uid = `qsw_${walletMeta.id}_${qsCustomSeq++}`;
                    qsState.extraWallets.push({ uid, catalogId: walletMeta.id, label: walletMeta.label, isCustom: false, amountRaw: '' });
                    renderQsExtraAccountsUI();
                    setTimeout(() => modal.querySelector(`.qs-extra-wallet-amt[data-qs-extra-uid="${uid}"]`)?.focus(), 40);
                }
                return;
            }

            const remExtraWalletBtn = e.target.closest('[data-qs-remove-extra-wallet]');
            if (remExtraWalletBtn) {
                const uid = remExtraWalletBtn.getAttribute('data-qs-remove-extra-wallet');
                qsState.extraWallets = qsState.extraWallets.filter(w => w.uid !== uid);
                renderQsExtraAccountsUI();
                return;
            }

            const incModeBtn = e.target.closest('[data-qs-inc-mode]');
            if (incModeBtn) {
                qsState.incomeMode = incModeBtn.getAttribute('data-qs-inc-mode') === 'independent' ? 'independent' : 'contract';
                qsState.incomeSkipped = false;
                syncQsIncomeControlsUI();
                return;
            }

            if (e.target.closest('#qs-btn-fill-smmlv')) {
                const smmlvVal = (typeof getTaxParams === 'function' ? getTaxParams()?.smmlv : 1750905) || 1750905;
                const basicInp = document.getElementById('qs-contract-basic');
                qsState.contractBasicRaw = formatNumberInput(smmlvVal);
                qsState.incomeSkipped = false;
                if (basicInp) basicInp.value = qsState.contractBasicRaw;
                renderQsContractPreview();
                updateQsLiveBudgetBar();
                return;
            }

            const freqBtn = e.target.closest('[data-qs-freq]');
            if (freqBtn) {
                qsState.contractFreq = freqBtn.getAttribute('data-qs-freq') === 'biweekly' ? 'biweekly' : 'monthly';
                syncQsIncomeControlsUI();
                return;
            }

            const payDayBtn = e.target.closest('[data-qs-payday]');
            if (payDayBtn) {
                qsState.contractPayDayMode = payDayBtn.getAttribute('data-qs-payday') || 'standard';
                syncQsIncomeControlsUI();
                return;
            }

            if (e.target.closest('[data-qs-utilities-group]')) {
                qsState.utilitiesDrawerOpen = !qsState.utilitiesDrawerOpen;
                renderQsFixedCatalogAndList();
                return;
            }

            const utilToggle = e.target.closest('[data-qs-utility-toggle]');
            if (utilToggle) {
                const utilId = utilToggle.getAttribute('data-qs-utility-toggle');
                const utilMeta = (getCatalog().utilityBills || []).find(u => u.id === utilId);
                addOrFocusCatalogFixedItem(utilMeta, modal);
                return;
            }

            const fixedToggle = e.target.closest('[data-qs-fixed-toggle]');
            if (fixedToggle) {
                const billId = fixedToggle.getAttribute('data-qs-fixed-toggle');
                const billMeta = (getCatalog().fixedBills || []).find(b => b.id === billId && !b.isUtilityGroup);
                addOrFocusCatalogFixedItem(billMeta, modal);
                return;
            }

            if (e.target.closest('#qs-btn-add-custom-fixed')) {
                const uid = `qsf_custom_${qsCustomSeq++}`;
                const todayNum = new Date().getDate();
                qsState.selectedFixed.push({
                    uid,
                    catalogId: '',
                    isCustom: true,
                    label: '',
                    category: 'Otros Gastos',
                    subcategory: '',
                    cycle: 'monthly',
                    allowCycleToggle: true,
                    amountRaw: '',
                    day: 15,
                    alreadyPaid: 15 < todayNum,
                    dayPickerOpen: false
                });
                renderQsFixedCatalogAndList();
                setTimeout(() => modal.querySelector(`.qs-fixed-name-input[data-qs-uid="${uid}"]`)?.focus(), 40);
                return;
            }

            const remFixedBtn = e.target.closest('[data-qs-remove-fixed]');
            if (remFixedBtn) {
                const uid = remFixedBtn.getAttribute('data-qs-remove-fixed');
                qsState.selectedFixed = qsState.selectedFixed.filter(x => x.uid !== uid);
                renderQsFixedCatalogAndList();
                updateQsLiveBudgetBar();
                return;
            }

            const cycleBtn = e.target.closest('[data-qs-item-cycle]');
            if (cycleBtn) {
                const uid = cycleBtn.getAttribute('data-qs-uid');
                const nextCycle = cycleBtn.getAttribute('data-qs-item-cycle') === 'bimonthly' ? 'bimonthly' : 'monthly';
                const hit = qsState.selectedFixed.find(x => x.uid === uid);
                if (hit && hit.cycle !== nextCycle) {
                    hit.cycle = nextCycle;
                    renderQsFixedCatalogAndList();
                    updateQsLiveBudgetBar();
                }
                return;
            }

            const toggleDayBtn = e.target.closest('[data-qs-toggle-day]');
            if (toggleDayBtn) {
                const uid = toggleDayBtn.getAttribute('data-qs-toggle-day');
                qsState.selectedFixed.forEach(item => {
                    item.dayPickerOpen = (item.uid === uid) ? !item.dayPickerOpen : false;
                });
                renderQsFixedCatalogAndList();
                return;
            }

            const pickDayBtn = e.target.closest('[data-qs-pick-day]');
            if (pickDayBtn) {
                const uid = pickDayBtn.getAttribute('data-qs-uid');
                const chosenDay = Math.max(1, Math.min(31, parseInt(pickDayBtn.getAttribute('data-qs-pick-day'), 10) || 15));
                const targetItem = qsState.selectedFixed.find(x => x.uid === uid);
                if (targetItem) {
                    targetItem.day = chosenDay;
                    targetItem.alreadyPaid = chosenDay < new Date().getDate();
                    targetItem.dayPickerOpen = false;
                    renderQsFixedCatalogAndList();
                }
                return;
            }
        });

        modal.addEventListener('input', (e) => {
            hasUnsavedChanges = false;
            const t = e.target;
            if (!t) return;

            if (t.classList.contains('qs-inline-money-input') || t.classList.contains('qs-big-money-input')) {
                window.applyLiveDecimalFormatting?.(t);
            }

            if (t.id === 'qs-custom-day-1' || t.id === 'qs-custom-day-2' || t.id === 'qs-indep-day') {
                const digits = String(t.value || '').replace(/\D/g, '').slice(0, 2);
                if (t.value !== digits) t.value = digits;
            }

            if (t.id === 'qs-custom-account-name') {
                qsState.customAccountName = t.value;
            } else if (t.id === 'qs-account-balance') {
                qsState.accountBalanceRaw = t.value;
            } else if (t.id === 'qs-extra-cash-balance') {
                qsState.extraCashRaw = t.value;
            } else if (t.classList.contains('qs-extra-wallet-name')) {
                const uid = t.getAttribute('data-qs-extra-uid');
                const hit = qsState.extraWallets.find(w => w.uid === uid);
                if (hit) hit.label = t.value;
            } else if (t.classList.contains('qs-extra-wallet-amt')) {
                const uid = t.getAttribute('data-qs-extra-uid');
                const hit = qsState.extraWallets.find(w => w.uid === uid);
                if (hit) hit.amountRaw = t.value;
            } else if (t.id === 'qs-contract-basic') {
                qsState.contractBasicRaw = t.value;
                qsState.incomeSkipped = false;
                renderQsContractPreview();
                updateQsLiveBudgetBar();
            } else if (t.id === 'qs-custom-day-1') {
                qsState.customDay1 = clampDay(t.value, 15);
                renderQsContractPreview();
            } else if (t.id === 'qs-custom-day-2') {
                qsState.customDay2 = clampDay(t.value, 30);
                renderQsContractPreview();
            } else if (t.id === 'qs-indep-amount') {
                qsState.indepAmountRaw = t.value;
                qsState.incomeSkipped = false;
                updateQsLiveBudgetBar();
            } else if (t.id === 'qs-indep-label') {
                qsState.indepLabel = t.value;
            } else if (t.id === 'qs-indep-day') {
                qsState.indepDay = clampDay(t.value, 30);
            } else if (t.classList.contains('qs-fixed-amt-input')) {
                const uid = t.getAttribute('data-qs-uid');
                const hit = qsState.selectedFixed.find(x => x.uid === uid);
                if (hit) hit.amountRaw = t.value;
                updateQsLiveBudgetBar();
            } else if (t.classList.contains('qs-fixed-name-input')) {
                const uid = t.getAttribute('data-qs-uid');
                const hit = qsState.selectedFixed.find(x => x.uid === uid);
                if (hit) {
                    hit.label = t.value;
                    hit.subcategory = t.value;
                }
            } else if (t.classList.contains('qs-var-amt-input')) {
                const varId = t.getAttribute('data-qs-var-id');
                if (varId) {
                    qsState.variableAmounts[varId] = t.value;
                    const weeklyEl = modal.querySelector(`[data-qs-var-weekly="${varId}"]`);
                    if (weeklyEl) weeklyEl.textContent = formatWeeklyHint(parseMoneyInput(t.value));
                    updateQsLiveBudgetBar();
                }
            }
        });

        modal.addEventListener('focusout', (e) => {
            const t = e.target;
            if (!t) return;
            if (t.id === 'qs-custom-day-1') {
                qsState.customDay1 = clampDay(t.value, 15);
                t.value = String(qsState.customDay1);
                renderQsContractPreview();
            } else if (t.id === 'qs-custom-day-2') {
                qsState.customDay2 = clampDay(t.value, 30);
                t.value = String(qsState.customDay2);
                renderQsContractPreview();
            } else if (t.id === 'qs-indep-day') {
                qsState.indepDay = clampDay(t.value, 30);
                t.value = String(qsState.indepDay);
            }
        });

        modal.addEventListener('change', (e) => {
            hasUnsavedChanges = false;
            const t = e.target;
            if (!t) return;
            if (t.id === 'qs-account-make-default') {
                qsState.makeDefault = !!t.checked;
                syncQsDefaultAccountUI();
            } else if (t.id === 'qs-contract-is-integral') {
                qsState.contractIsIntegral = !!t.checked;
                renderQsContractPreview();
                updateQsLiveBudgetBar();
            } else if (t.id === 'qs-account-gmf-exempt') {
                qsState.gmfExempt = !!t.checked;
            } else if (t.id === 'qs-indep-already-received') {
                qsState.indepAlreadyReceived = !!t.checked;
            } else if (t.classList.contains('qs-fixed-paid-chk')) {
                const uid = t.getAttribute('data-qs-uid');
                const hit = qsState.selectedFixed.find(x => x.uid === uid);
                if (hit) hit.alreadyPaid = !!t.checked;
            }
        });
    };

    document.addEventListener('click', (ev) => {
        const starterQuickBtn = ev.target.closest('[data-starter-act="quick_start"]');
        if (starterQuickBtn) {
            ev.preventDefault();
            ev.stopPropagation();
            window.openQuickStartWizard?.({ autoFromWelcome: false });
            return;
        }
        if (ev.target.closest('#btn-done-recovery-modal') && window._pendingQuickStartAfterWelcome) {
            window._pendingQuickStartAfterWelcome = false;
            setTimeout(() => {
                window.openQuickStartWizard?.({ autoFromWelcome: true });
            }, 140);
        }
    }, true);

    window.addEventListener('lumen:vault-locked', purgeAndCloseQsWizard);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindQsEvents);
    } else {
        bindQsEvents();
    }
})();

// ==========================================
// TUTORIAL INTERACTIVO POST-REGISTRO (COACHMARKS)
// ==========================================
window.startAppCoachmarks = (forceReplay = false) => {
    if (!forceReplay && (globalThis.LUMEN_IS_PC_CLIENT || window.matchMedia?.('(min-width: 1024px)')?.matches)) return;
    if (!forceReplay && localStorage.getItem('myFinancesCoachmarksDone') === 'true') return;
    if (document.body.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return;
    if (!forceReplay && typeof isAnyModalOpen === 'function' && isAnyModalOpen()) return;

    document.getElementById('app-coachmark-overlay')?.remove();

    const steps = [
        {
            // Botón principal "+" (#fab-btn)
            selector: '#fab-btn, #open-modal-btn, #add-btn, .fab-container > button:last-of-type',
            radius: '50%',
            padding: 7,
            title: 'Registra un movimiento',
            desc: 'Toca + para anotar un gasto, ingreso o transferencia. Elige la cuenta, la categoría y guarda en segundos.'
        },
        {
            // Botón flotante de Lumi (si tiene otro id en index.html o assistant.js, ponlo aquí primero)
            selector: '#btn-open-lumi, #lumi-fab, #assistant-fab, .fab-container > button:first-of-type',
            radius: '50%',
            padding: 7,
            title: 'Pregunta a Lumi, tu copiloto',
            desc: 'Toca este botón para consultar tus finanzas 100% sin conexión: simula abonos a deudas, revisa qué tarjeta te conviene o proyecta tu cierre de mes.'
        },
        {
            selector: '.bottom-nav',
            radius: '36px',
            padding: 6,
            title: 'Tu navegación principal',
            desc: 'Alterna al instante entre tu tablero de Resumen, el historial de Movimientos y el control de Presupuesto.'
        },
        {
            selector: '.hamburger-btn',
            radius: '18px',
            padding: 7,
            title: 'Cuentas, análisis y herramientas',
            desc: 'Abre el menú lateral para gestionar cuentas, tarjetas, préstamos, reportes de análisis y simuladores.'
        },
        {
            selector: '.profile-avatar',
            radius: '50%',
            padding: 7,
            title: 'Ajustes y tu seguridad',
            desc: 'Tus datos se guardan cifrados solo en este teléfono, sin nube. En tu perfil configuras el bloqueo con PIN, tu nómina y copias de respaldo.'
        }
    ].filter(s => {
        const el = document.querySelector(s.selector);
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
    });

    if (steps.length === 0) return;

    let currentStep = 0;

    const overlay = document.createElement('div');
    overlay.id = 'app-coachmark-overlay';
    overlay.className = 'coachmark-overlay';
    overlay.innerHTML = `
        <div class="coachmark-spotlight" id="coachmark-spotlight"></div>
        <button type="button" class="coachmark-skip-pill is-top" id="coachmark-skip-btn">Saltar</button>
        <div class="coachmark-card arrow-bottom" id="coachmark-card" role="dialog" aria-live="polite">
            <div class="coachmark-arrow"></div>
            <span class="coachmark-step-eyebrow" id="coachmark-eyebrow">1 DE ${steps.length}</span>
            <h3 class="coachmark-title" id="coachmark-title"></h3>
            <p class="coachmark-desc" id="coachmark-desc"></p>
            <div class="coachmark-card-footer">
                <div class="coachmark-dots" id="coachmark-dots"></div>
                <span class="coachmark-next-hint" id="coachmark-next-hint">Toca para seguir ›</span>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);

    const spotlightEl = document.getElementById('coachmark-spotlight');
    const cardEl = document.getElementById('coachmark-card');
    const skipBtn = document.getElementById('coachmark-skip-btn');
    const eyebrowEl = document.getElementById('coachmark-eyebrow');
    const titleEl = document.getElementById('coachmark-title');
    const descEl = document.getElementById('coachmark-desc');
    const dotsEl = document.getElementById('coachmark-dots');
    const nextHintEl = document.getElementById('coachmark-next-hint');

    const cleanup = () => {
        localStorage.setItem('myFinancesCoachmarksDone', 'true');
        window.removeEventListener('resize', renderStep);
        window.visualViewport?.removeEventListener('resize', renderStep);
        overlay.remove();
    };

    const renderStep = () => {
        const step = steps[currentStep];
        const target = document.querySelector(step.selector);
        if (!target) {
            cleanup();
            return;
        }

        const rect = target.getBoundingClientRect();
        const pad = step.padding || 8;
        const spotLeft = Math.max(4, rect.left - pad);
        const spotTop = Math.max(4, rect.top - pad);
        const spotWidth = Math.min(window.innerWidth - 8, rect.width + pad * 2);
        const spotHeight = rect.height + pad * 2;

        spotlightEl.style.left = `${spotLeft}px`;
        spotlightEl.style.top = `${spotTop}px`;
        spotlightEl.style.width = `${spotWidth}px`;
        spotlightEl.style.height = `${spotHeight}px`;
        spotlightEl.style.borderRadius = step.radius;

        eyebrowEl.textContent = `${currentStep + 1} DE ${steps.length}`;
        titleEl.textContent = step.title;
        descEl.textContent = step.desc;
        nextHintEl.textContent = currentStep === steps.length - 1 ? '¡Empezar! ✓' : 'Toca para seguir ›';
        dotsEl.innerHTML = steps
            .map((_, idx) => `<span class="${idx === currentStep ? 'active' : ''}"></span>`)
            .join('');

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const cardWidth = Math.min(340, vw - 32);
        const targetCenterX = rect.left + rect.width / 2;
        const cardLeft = Math.max(16, Math.min(vw - cardWidth - 16, targetCenterX - cardWidth / 2));
        const arrowX = Math.max(24, Math.min(cardWidth - 24, targetCenterX - cardLeft));

        cardEl.style.left = `${cardLeft}px`;
        cardEl.style.setProperty('--arrow-left', `${arrowX}px`);

        const isTargetInLowerHalf = (rect.top + rect.height / 2) > vh * 0.5;
        if (isTargetInLowerHalf) {
            cardEl.classList.remove('arrow-top');
            cardEl.classList.add('arrow-bottom');
            cardEl.style.top = 'auto';
            cardEl.style.bottom = `${vh - spotTop + 14}px`;
            skipBtn.classList.remove('is-bottom');
            skipBtn.classList.add('is-top');
        } else {
            cardEl.classList.remove('arrow-bottom');
            cardEl.classList.add('arrow-top');
            cardEl.style.bottom = 'auto';
            cardEl.style.top = `${spotTop + spotHeight + 14}px`;
            skipBtn.classList.remove('is-top');
            skipBtn.classList.add('is-bottom');
        }
    };

    skipBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cleanup();
    });

    overlay.addEventListener('click', () => {
        if (currentStep < steps.length - 1) {
            currentStep++;
            renderStep();
        } else {
            cleanup();
        }
    });

    window.addEventListener('resize', renderStep);
    window.visualViewport?.addEventListener('resize', renderStep);
    renderStep();
    setTimeout(renderStep, 340);
};

// Detectar automáticamente cuando termina el registro inicial y ya no hay modales superpuestos
(() => {
    let coachTimer = null;
    const scheduleCoachmarks = () => {
        if (localStorage.getItem('myFinancesCoachmarksDone') === 'true') return;
        if (coachTimer) clearTimeout(coachTimer);
        coachTimer = setTimeout(() => {
            coachTimer = null;
            window.startAppCoachmarks(false);
        }, 420);
    };

    const authOverlay = document.getElementById('auth-overlay');
    if (authOverlay) {
        const observer = new MutationObserver(() => {
            if (authOverlay.classList.contains('hidden') && localStorage.getItem('myFinancesAuth')) {
                scheduleCoachmarks();
            }
        });
        observer.observe(authOverlay, { attributes: true, attributeFilter: ['class'] });
    }

    document.addEventListener('click', (ev) => {
        if (localStorage.getItem('myFinancesCoachmarksDone') === 'true') return;
        if (ev.target.closest('#btn-done-recovery-modal, .btn-close-modal, #btn-later-gmf-welcome, #btn-save-gmf-welcome, #btn-none-gmf-welcome')) {
            setTimeout(scheduleCoachmarks, 320);
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', scheduleCoachmarks);
    } else {
        scheduleCoachmarks();
    }
})();



// ============================================================
// ONBOARDING ADAPTATIVO POR MODO DE USO (v2.3.1)
// 1. Selección de Modo en Bienvenida (#welcome-mode-step)
// 2. Asistente Primeros Pasos adaptativo (3 pasos en Esencial / 4 en Intermedio / 4+4x1000 en Experto)
// ============================================================
(() => {
    'use strict';

    const ONB_MODES_META = Object.freeze({
        essential: Object.freeze({
            id: 'essential',
            shortName: 'Esencial',
            tabSub: 'Recomendado',
            title: 'Modo Esencial',
            cta: 'Empezar en Modo Esencial',
            includesTag: 'Base diaria',
            mark: '✓',
            metrics: ['9 widgets', '2 gráficas', 'Bóveda AES-256'],
            desc: 'Control claro de tu dinero diario sin fórmulas ni pantallas técnicas.',
            details: [
                { k: 'Inicio y registro (+):', v: 'Libre Seguro Hoy, calculadora (+10%), + Otro y duplicados.' },
                { k: 'Cuentas, Tarjetas y Préstamos:', v: 'Ahorros, billeteras, efectivo, cupos y cuotas simples.' },
                { k: 'Presupuesto y Bolsillos:', v: 'Tope global o por categoría, gastos del mes y metas.' },
                { k: 'Salud, Gráficas y Lumi:', v: 'Salud (2 pilares), 2 gráficas clave y Lumi offline.' },
                { k: 'Privacidad y Diseño al 100%:', v: 'Sin nube, PIN/huella, 3 temas, Estudio de Color y .lumen.' }
            ]
        }),
        intermediate: Object.freeze({
            id: 'intermediate',
            shortName: 'Intermedio',
            tabSub: 'Nivel 2',
            title: 'Modo Intermedio',
            cta: 'Empezar en Modo Intermedio',
            includesTag: '+ Todo lo de Esencial',
            mark: '+',
            metrics: ['14 widgets', '4 gráficas', '7 asesores'],
            desc: 'Suma cuotas de tarjeta, pagos fijos, calendario y asesores prácticos.',
            details: [
                { k: 'Recurrentes y Pulso del Día:', v: 'Fijos, suscripciones, Próximos 7 Días y recordatorios.' },
                { k: 'Tarjetas y Préstamos pro:', v: 'Cortes, pago mínimo, compras a cuotas y Capital vs. Interés.' },
                { k: 'Registro (+) y Movimientos:', v: 'Plantillas, Pendientes por lote, Split, reembolso y vuelto.' },
                { k: 'Presupuesto y Super-Calendario:', v: 'Subcategorías, Rollover, sobregiros, rendimientos y Calor/Flujo.' },
                { k: '7 Asesores, Viaje y Android:', v: 'Mejor tarjeta, Compra Inteligente, Refinanciación, Compra Cartera, Perfil Crediticio, Modo Viaje y 4 widgets.' }
            ]
        }),
        expert: Object.freeze({
            id: 'expert',
            shortName: 'Experto',
            tabSub: '100%',
            title: 'Modo Experto',
            cta: 'Empezar en Modo Experto',
            includesTag: '+ Todo lo de Intermedio',
            mark: '+',
            metrics: ['21 widgets', '7 gráficas', '10 asesores · 60+ Lumi'],
            desc: 'Todo el motor salarial, bancario, patrimonial y tributario en Colombia.',
            details: [
                { k: 'Nómina CO y Radar DIAN:', v: 'Desprendible, Art. 383, Ley 1393, Integral, primas y UVT.' },
                { k: '4x1000 (GMF) y Banca Pro:', v: 'Exentas 350/65 UVT, giro inverso, extractos y abono extra.' },
                { k: 'CDTs, Activos Fijos y CxC:', v: 'Renta fija 360/365, bienes (SOAT/Predial), A Favor y BNPL.' },
                { k: 'Estrategia y 4 Pilares:', v: 'Avalancha/Nieve, Compra de Cartera, Proyección 30d y Matriz 12M.' },
                { k: 'Suite Pro y Lumi 100%:', v: 'SMS, USD/EUR, #Tags, Viaje Pro 35 divisas, DIAN CSV y 57+ guías.' }
            ]
        })
    });

    let _welcomeSelectedMode = 'essential';
    let _lastQsNavDir = 'next';
    let _bridgingQsStep = false;

    const getResolvedActiveMode = () => {
        if (typeof window.getLumenMode === 'function') return window.getLumenMode();
        return document.documentElement.getAttribute('data-lumen-mode') || 'essential';
    };

    const setMinMode = (el, minMode) => {
        if (el && el.getAttribute('data-min-mode') !== minMode) {
            el.setAttribute('data-min-mode', minMode);
        }
    };

    // --- 1. PANTALLA "ELIGE TU MODO DE LUMEN" EN #welcome-view ---
    const ensureWelcomeModeStepDom = () => {
        let stepEl = document.getElementById('welcome-mode-step');
        if (stepEl) return stepEl;

        const welcomeView = document.getElementById('welcome-view');
        const step2 = document.getElementById('welcome-step-2');
        if (!welcomeView || !step2) return null;

        stepEl = document.createElement('div');
        stepEl.id = 'welcome-mode-step';
        stepEl.className = 'onb-stage hidden';

        const tabsHtml = Object.values(ONB_MODES_META).map((m) => `
            <button type="button" class="lumen-mode-tab-btn ${m.id === 'essential' ? 'is-selected' : ''}" data-mode-card="${m.id}" data-onb-pick-mode="${m.id}" role="radio" aria-checked="${m.id === 'essential' ? 'true' : 'false'}">
                <span class="lumen-mode-tab-name">${m.shortName}</span>
                <span class="lumen-mode-tab-sub ${m.id === 'essential' ? 'is-recommended' : ''}">${m.tabSub}</span>
            </button>
        `).join('');

        const panesHtml = Object.values(ONB_MODES_META).map((m) => `
            <div class="lumen-mode-panel ${m.id === 'essential' ? '' : 'hidden'}" data-mode-pane="${m.id}">
                <div class="lumen-mode-panel-head">
                    <strong class="lumen-mode-panel-title">${m.title}</strong>
                    <span class="lumen-mode-includes-pill">${m.includesTag}</span>
                </div>
                <div class="lumen-mode-metrics-strip">
                    ${m.metrics.map((mc) => `<span class="lumen-mode-metric-chip">${mc}</span>`).join('')}
                </div>
                <p class="lumen-mode-panel-lead">${m.desc}</p>
                <ul class="lumen-mode-checklist">
                    ${m.details.map((it) => `<li><span class="lumen-mode-check-mark" aria-hidden="true">${m.mark}</span><span><strong>${it.k}</strong> ${it.v}</span></li>`).join('')}
                </ul>
                <button type="button" class="lumen-mode-matrix-trigger" data-open-mode-matrix="all">
                    <span>Ver comparativa completa (16 módulos)</span><span aria-hidden="true">›</span>
                </button>
            </div>
        `).join('');

        stepEl.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:11px; text-align:left;">
                <div style="display:flex; align-items:center; justify-content:flex-start;">
                    <button type="button" id="btn-onb-mode-back" class="onb-skip-btn" style="padding:2px 0; font-weight:700;">← Presentación</button>
                </div>

                <div>
                    <h2 style="margin:0 0 3px 0; font-size:1.25rem; font-weight:800; color:var(--text-main); letter-spacing:-0.35px;">Elige tu modo de Lumen</h2>
                    <p style="margin:0; font-size:0.75rem; color:var(--text-muted); line-height:1.38;">
                        Toca cada nivel para ver qué suma. Puedes cambiar cuando quieras sin perder datos.
                    </p>
                </div>

                <div class="onb-origin-box">
                    <span class="onb-origin-label">Tu punto de partida</span>
                    <div id="onb-origin-strip" class="onb-origin-strip" role="group" aria-label="Tu punto de partida financiero">
                        <button type="button" class="onb-origin-pill is-active" data-onb-origin="zero" data-rec-mode="essential">Primera vez</button>
                        <button type="button" class="onb-origin-pill" data-onb-origin="notes" data-rec-mode="essential">Notas o papel</button>
                        <button type="button" class="onb-origin-pill" data-onb-origin="other_app" data-rec-mode="intermediate">Vengo de otra app</button>
                        <button type="button" class="onb-origin-pill" data-onb-origin="excel" data-rec-mode="expert">Hoja de cálculo</button>
                    </div>
                    <small id="onb-origin-hint" class="onb-origin-hint">Base recomendada: Modo Esencial, enfoque directo y sin configuración técnica.</small>
                </div>

                <div id="onb-mode-options-stack" class="lumen-mode-tabs-rail" role="radiogroup" aria-label="Seleccionar modo inicial de Lumen">
                    ${tabsHtml}
                </div>

                <div id="onb-mode-detail-host">
                    ${panesHtml}
                </div>

                <button type="button" id="btn-onb-confirm-mode" class="btn btn-primary" style="width:100%; padding:13px; font-size:0.875rem;">
                    ${ONB_MODES_META.essential.cta}
                </button>
            </div>
        `;

        welcomeView.insertBefore(stepEl, step2);
        const originStrip = stepEl.querySelector('#onb-origin-strip');
        const originHint = stepEl.querySelector('#onb-origin-hint');
        originStrip?.addEventListener('click', (ev) => {
            const btn = ev.target.closest('[data-onb-origin]');
            if (!btn) return;
            const originId = btn.getAttribute('data-onb-origin') || 'zero';
            const recMode = btn.getAttribute('data-rec-mode') || 'essential';
            window._selectedOnboardingOrigin = originId;
            originStrip.querySelectorAll('.onb-origin-pill').forEach((p) => {
                p.classList.toggle('is-active', p === btn);
            });
            const meta = (window.LUMEN_ONBOARDING_ORIGINS || []).find((o) => o.id === originId);
            if (originHint && meta?.hint) originHint.textContent = meta.hint;
            const targetTab = stepEl.querySelector(`[data-onb-pick-mode="${recMode}"]`);
            if (targetTab && !targetTab.classList.contains('is-selected')) {
                targetTab.click();
            }
        });

        const syncWelcomeModeCardsUI = (chosen) => {
            const clean = Object.prototype.hasOwnProperty.call(ONB_MODES_META, chosen) ? chosen : 'essential';
            _welcomeSelectedMode = clean;
            stepEl.querySelectorAll('[data-onb-pick-mode]').forEach((tab) => {
                const isSel = tab.getAttribute('data-onb-pick-mode') === clean;
                tab.classList.toggle('is-selected', isSel);
                tab.setAttribute('aria-checked', isSel ? 'true' : 'false');
            });
            stepEl.querySelectorAll('[data-mode-pane]').forEach((pane) => {
                pane.classList.toggle('hidden', pane.getAttribute('data-mode-pane') !== clean);
            });
            const ctaBtn = stepEl.querySelector('#btn-onb-confirm-mode');
            if (ctaBtn) {
                ctaBtn.textContent = ONB_MODES_META[clean].cta;
            }
        };

        stepEl.addEventListener('click', (ev) => {
            const pickTab = ev.target.closest('[data-onb-pick-mode]');
            if (pickTab) {
                ev.preventDefault();
                syncWelcomeModeCardsUI(pickTab.getAttribute('data-onb-pick-mode'));
                return;
            }
            if (ev.target.closest('#btn-onb-mode-back')) {
                ev.preventDefault();
                stepEl.classList.add('hidden');
                document.getElementById('welcome-step-2')?.classList.add('hidden');
                document.getElementById('welcome-step-1')?.classList.remove('hidden');
                document.getElementById('onb-slides-screen')?.classList.add('hidden');
                document.getElementById('onb-cover-screen')?.classList.remove('hidden');
                return;
            }
            if (ev.target.closest('#btn-onb-confirm-mode')) {
                ev.preventDefault();
                window._selectedOnboardingMode = _welcomeSelectedMode;
                try { localStorage.setItem('myFinancesUiMode', _welcomeSelectedMode); } catch (_) {}
                document.documentElement.setAttribute('data-lumen-mode', _welcomeSelectedMode);
                stepEl.classList.add('hidden');
                document.getElementById('welcome-step-1')?.classList.add('hidden');
                document.getElementById('welcome-step-2')?.classList.remove('hidden');
                setTimeout(() => document.getElementById('welcome-name')?.focus(), 90);
            }
        });

        stepEl._syncCards = syncWelcomeModeCardsUI;
        return stepEl;
    };

    const openOnboardingModeStep = (preselectedMode = _welcomeSelectedMode) => {
        const stepEl = ensureWelcomeModeStepDom();
        if (!stepEl) return false;
        stepEl._syncCards?.(preselectedMode);
        document.getElementById('welcome-step-1')?.classList.add('hidden');
        document.getElementById('welcome-step-2')?.classList.add('hidden');
        document.getElementById('welcome-error')?.classList.add('hidden');
        stepEl.classList.remove('hidden');
        return true;
    };

    window.openOnboardingModeStep = openOnboardingModeStep;

    // Interceptar el paso desde el Tour inicial hacia la selección de Modo y el botón Volver de Registro
    document.addEventListener('click', (ev) => {
        const skipBtn = ev.target.closest('#btn-onb-skip-cover, #btn-onb-skip-slides');
        if (skipBtn) {
            if (ensureWelcomeModeStepDom()) {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                openOnboardingModeStep(_welcomeSelectedMode);
            }
            return;
        }

        const nextSlideBtn = ev.target.closest('#btn-onb-next-slide');
        if (nextSlideBtn && /empecemos/i.test((nextSlideBtn.textContent || '').trim())) {
            if (ensureWelcomeModeStepDom()) {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                openOnboardingModeStep(_welcomeSelectedMode);
            }
            return;
        }

        if (ev.target.closest('#btn-welcome-back')) {
            const modeStep = ensureWelcomeModeStepDom();
            if (modeStep) {
                ev.preventDefault();
                ev.stopPropagation();
                ev.stopImmediatePropagation();
                openOnboardingModeStep(window._selectedOnboardingMode || _welcomeSelectedMode);
            }
        }
    }, true);

    // --- 2. ADAPTACIÓN PROGRESIVA DEL QUICK START WIZARD (#quick-start-wizard-modal) ---
    const getVisibleQsStep = (modalEl) => {
        for (let n = 1; n <= 5; n++) {
            const sEl = modalEl.querySelector(`#qs-step-${n}`);
            if (sEl && !sEl.classList.contains('hidden')) return n;
        }
        return 1;
    };

    const syncAdaptiveQuickStartUI = () => {
        const modalEl = document.getElementById('quick-start-wizard-modal');
        if (!modalEl) return;

        const mode = getResolvedActiveMode();
        const isEssential = mode === 'essential';
        const isExpert = mode === 'expert';

        // 1. Ocultar capa técnica de 4x1000 y Cuenta Corriente fuera de Modo Experto
        setMinMode(document.getElementById('qs-gmf-exempt-wrap'), 'expert');
        setMinMode(document.getElementById('qs-gmf-info-banner'), 'expert');
        setMinMode(document.getElementById('qs-custom-bank-subtype-wrap'), 'expert');

        if (!isExpert) {
            const gmfChk = document.getElementById('qs-account-gmf-exempt');
            if (gmfChk && gmfChk.checked) {
                gmfChk.checked = false;
                gmfChk.dispatchEvent(new Event('change', { bubbles: true }));
            }
            const savSubBtn = document.querySelector('#qs-custom-bank-subtype-wrap [data-qs-bank-sub="savings"]');
            if (savSubBtn && !savSubBtn.classList.contains('active')) {
                savSubBtn.click();
            }
        }

        // 2. En Esencial simplificar el Paso 2 a un único campo de ingreso mensual libre
        const incModeTabsWrap = modalEl.querySelector('#qs-step-2 [data-qs-inc-mode]')?.parentElement;
        setMinMode(incModeTabsWrap, 'intermediate');
        const indepRecRow = document.getElementById('qs-indep-already-received')?.closest('label, .switch-row, .form-group');
        setMinMode(indepRecRow, 'intermediate');

        if (isEssential) {
            const indepTab = modalEl.querySelector('#qs-step-2 [data-qs-inc-mode="independent"]');
            if (indepTab && !indepTab.classList.contains('active')) {
                indepTab.click();
            }
        }

        // 3. Ajustar contador de pasos (3 pasos en Esencial vs. 4 en Intermedio/Experto)
        const visStep = getVisibleQsStep(modalEl);
        const stepPill = document.getElementById('qs-step-pill');
        const progFill = document.getElementById('qs-progress-fill');

        if (isEssential) {
            if (visStep === 1) {
                if (stepPill) stepPill.textContent = 'Paso 1 de 3';
                if (progFill) progFill.style.width = '33%';
            } else if (visStep === 2) {
                if (stepPill) stepPill.textContent = 'Paso 2 de 3';
                if (progFill) progFill.style.width = '66%';
            } else if (visStep === 4) {
                if (stepPill) stepPill.textContent = 'Paso 3 de 3';
                if (progFill) progFill.style.width = '100%';
            } else if (visStep === 5) {
                if (stepPill) stepPill.textContent = 'Completado';
                if (progFill) progFill.style.width = '100%';
                modalEl.querySelectorAll('#qs-final-summary-box .qs-summary-row').forEach((row) => {
                    if (/pagos\s+fijos\s+en\s+recurrentes/i.test(row.textContent || '')) {
                        setMinMode(row, 'intermediate');
                    }
                });
            }
        }
    };

    const bindAdaptiveQuickStartHooks = () => {
        const modalEl = document.getElementById('quick-start-wizard-modal');
        if (!modalEl || modalEl.dataset.qsModeBound === '1') return;
        modalEl.dataset.qsModeBound = '1';

        modalEl.addEventListener('click', (ev) => {
            if (_bridgingQsStep) return;
            if (ev.target.closest('#qs-btn-back')) {
                _lastQsNavDir = 'back';
            } else if (ev.target.closest('#qs-btn-next, #qs-btn-skip-step')) {
                _lastQsNavDir = 'next';
            }
        }, true);

        modalEl.addEventListener('click', () => {
            if (_bridgingQsStep) return;
            const mode = getResolvedActiveMode();
            const visStep = getVisibleQsStep(modalEl);

            if (mode === 'essential' && visStep === 3) {
                _bridgingQsStep = true;
                try {
                    const bridgeTarget = document.getElementById(
                        _lastQsNavDir === 'back' ? 'qs-btn-back' : 'qs-btn-skip-step'
                    );
                    bridgeTarget?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
                } finally {
                    _bridgingQsStep = false;
                }
            }
            syncAdaptiveQuickStartUI();
        });
    };

    if (typeof window.openQuickStartWizard === 'function' && !window.openQuickStartWizard._modeWrapped) {
        const origOpenQs = window.openQuickStartWizard;
        const wrappedOpenQs = function (...args) {
            bindAdaptiveQuickStartHooks();
            _lastQsNavDir = 'next';
            const res = origOpenQs.apply(this, args);
            syncAdaptiveQuickStartUI();
            return res;
        };
        wrappedOpenQs._modeWrapped = true;
        window.openQuickStartWizard = wrappedOpenQs;
    }

    if (typeof window.startAppCoachmarks === 'function' && !window.startAppCoachmarks._modeWrapped) {
        const origCoach = window.startAppCoachmarks;
        const wrappedCoach = function (...args) {
            const res = origCoach.apply(this, args);
            if (getResolvedActiveMode() !== 'expert') {
                const descEl = document.getElementById('coachmark-desc');
                if (descEl && /n[oó]mina/i.test(descEl.textContent || '')) {
                    descEl.textContent = 'Tus datos se guardan cifrados solo en este teléfono. En tu perfil eliges tu Nivel de Uso, el bloqueo con PIN y tus copias de respaldo.';
                }
            }
            return res;
        };
        wrappedCoach._modeWrapped = true;
        window.startAppCoachmarks = wrappedCoach;
    }

    window.addEventListener('lumen:mode-changed', () => {
        if (!document.getElementById('quick-start-wizard-modal')?.classList.contains('hidden')) {
            syncAdaptiveQuickStartUI();
        }
    });

    const bootAdaptiveOnboarding = () => {
        ensureWelcomeModeStepDom();
        bindAdaptiveQuickStartHooks();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootAdaptiveOnboarding, { once: true });
    } else {
        bootAdaptiveOnboarding();
    }
})();

window.addEventListener('lumen:vault-locked', () => {
    delete window._qsPendingSavingsGoal;
    delete window._selectedOnboardingOrigin;
});

globalThis.LumenViewOnboarding = Object.freeze({
    startAppCoachmarks: window.startAppCoachmarks,
    openQuickStartWizard: window.openQuickStartWizard,
    openOnboardingModeStep: window.openOnboardingModeStep
});

// ============================================================
// ENTREGA 1 (V2.3.2): SEMILLA AUTOMATICA PERCEPCION VS. REALIDAD TRAS WIZARD 60s
// ============================================================
(() => {
    'use strict';

    const trySeedBaselineAfterQuickWizard = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined' || !financeData) return;
        if (financeData.diagnosticBaseline) return;
        if (typeof suggestPerceptionBaselineDefaults !== 'function') return;

        const defs = suggestPerceptionBaselineDefaults();
        if ((defs.declaredIncome || 0) <= 0 && (defs.declaredExpenses || 0) <= 0) return;

        const mId = typeof getMonthId === 'function' && typeof currentDate !== 'undefined' ? getMonthId(currentDate) : '';
        financeData.diagnosticBaseline = {
            declaredIncome: defs.declaredIncome || 0,
            declaredExpenses: defs.declaredExpenses || 0,
            declaredDiscretionary: defs.declaredDiscretionary || 0,
            declaredSavings: defs.declaredSavings || 0,
            monthId: mId,
            source: 'onboarding_60s',
            updatedAt: new Date().toISOString().slice(0, 19)
        };
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
    };

    const bindWizardCompletionObserver = () => {
        const wiz = document.getElementById('quick-start-wizard-modal');
        if (!wiz || wiz.dataset.pvrSeedBound === '1') return;
        wiz.dataset.pvrSeedBound = '1';
        let wasOpen = !wiz.classList.contains('hidden');
        const obs = new MutationObserver(() => {
            const isOpen = !wiz.classList.contains('hidden');
            if (wasOpen && !isOpen) {
                setTimeout(trySeedBaselineAfterQuickWizard, 60);
            }
            wasOpen = isOpen;
        });
        obs.observe(wiz, { attributes: true, attributeFilter: ['class'] });
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindWizardCompletionObserver);
    } else {
        bindWizardCompletionObserver();
    }
})();