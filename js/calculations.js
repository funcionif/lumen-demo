// ============================================================
// JS/CALCULATIONS.JS — MOTOR DE CÁLCULO Y OPCIONES DE LUMEN
// Propósito único: reglas financieras, amortización y estado UI
// ============================================================

(() => {
    'use strict';

    const DEFAULT_CALC_OPTIONS = Object.freeze({
        cardAmortMethod: 'german',             // 'german' (Abono fijo a capital CO) | 'french' (Cuota fija)
        oneInstallmentZeroInterest: true,      // true: 1 cuota al 0% al corte | false: causa interés
        cardUnassignedPaymentRule: 'fifo',     // 'fifo' (Más antigua primero) | 'single_first' (1 cuota primero)
        creditInterestDayCount: '30_360',      // '30_360' (Mes comercial) | 'act_365' (Días exactos compra/corte)
        revolvingFianzaMode: 'per_installment',// 'per_installment' (Fianza/N sin interés · BNPL) | 'capitalize' (Al capital)
        cdtYearBase: 360,                      // 360 (Año comercial) | 365 (Año calendario)
        gmfRoundToPeso: true                   // true: redondea 4x1000 al peso entero | false: 2 decimales
    });

    const round2 = (n) => Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;

    const formatCop = (val, decimals = 0) => {
        if (decimals === 0 && typeof window.formatMoney === 'function') {
            try { return window.formatMoney(val); } catch (_) {}
        }
        return new Intl.NumberFormat('es-CO', {
            style: 'currency',
            currency: 'COP',
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals
        }).format(Number(val) || 0);
    };

    const normalizeOptions = (raw) => {
        const src = (raw && typeof raw === 'object') ? raw : {};
        return {
            cardAmortMethod: src.cardAmortMethod === 'french' ? 'french' : 'german',
            oneInstallmentZeroInterest: src.oneInstallmentZeroInterest !== false,
            cardUnassignedPaymentRule: src.cardUnassignedPaymentRule === 'single_first' ? 'single_first' : 'fifo',
            creditInterestDayCount: src.creditInterestDayCount === 'act_365' ? 'act_365' : '30_360',
            revolvingFianzaMode: src.revolvingFianzaMode === 'capitalize' ? 'capitalize' : 'per_installment',
            cdtYearBase: Number(src.cdtYearBase) === 365 ? 365 : 360,
            gmfRoundToPeso: src.gmfRoundToPeso !== false
        };
    };

    const getCalcOptions = () => {
        if (typeof financeData !== 'undefined' && financeData) {
            if (!financeData.preferences) financeData.preferences = {};
            const norm = normalizeOptions(financeData.preferences.calcOptions);
            financeData.preferences.calcOptions = norm;
            return norm;
        }
        try {
            const raw = localStorage.getItem('myFinances');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed?.preferences?.calcOptions) {
                    return normalizeOptions(parsed.preferences.calcOptions);
                }
            }
        } catch (_) {}
        return normalizeOptions(DEFAULT_CALC_OPTIONS);
    };

    const resolveCardAmortMethod = (card) => {
        const override = card && card.amortizationMethod;
        if (override === 'german' || override === 'french') return override;
        return getCalcOptions().cardAmortMethod;
    };

    const resolveCardUnassignedPaymentRule = (card) => {
        const override = card && card.unassignedPaymentRule;
        if (override === 'fifo' || override === 'single_first') return override;
        return getCalcOptions().cardUnassignedPaymentRule;
    };

    const resolveCreditInterestDayCount = (acc) => {
        const override = acc && acc.interestDayCount;
        if (override === '30_360' || override === 'act_365') return override;
        return getCalcOptions().creditInterestDayCount;
    };

    const resolveRevolvingFianzaMode = (acc) => {
        const override = acc && acc.revolvingFianzaMode;
        if (override === 'per_installment' || override === 'capitalize') return override;
        return getCalcOptions().revolvingFianzaMode;
    };

    const isOneInstallmentZeroInterest = (card) => {
        if (card && Number(card.zeroInterestMax) >= 1) return true;
        return getCalcOptions().oneInstallmentZeroInterest !== false;
    };

    const getCardAmortLabel = (card, term, isFallback = true) => {
        if (!isFallback) return 'Cuota fija configurada';
        const method = resolveCardAmortMethod(card);
        const n = Math.max(1, parseInt(term, 10) || 1);
        return method === 'german'
            ? `Abono fijo capital · ${n} cuotas`
            : `Proyección estándar ${n} cuotas`;
    };

    const toMonthlyRate = (rate, rateType = 'monthly') => {
        const r = Number(rate) || 0;
        if (r <= 0) return 0;
        if (rateType === 'annual') {
            return Math.pow(1 + (r / 100), 1 / 12) - 1;
        }
        return r / 100;
    };

    // --- MOTOR DE AMORTIZACIÓN (ALEMÁN / FRANCÉS) ---
    const calculateAmortization = (principal, periods, rate, rateType = 'monthly', method = 'french') => {
        const p = Math.max(0, Number(principal) || 0);
        const n = Math.max(0, parseInt(periods, 10) || 0);
        const monthlyRate = toMonthlyRate(rate, rateType);
        const resolvedMethod = method === 'german' ? 'german' : 'french';

        const schedule = [];
        let balance = p;
        let totalInterest = 0;

        if (n <= 0 || p <= 0) {
            return {
                payment: 0,
                totalInterest: 0,
                totalPayment: 0,
                totalWithInterest: 0,
                monthlyRate,
                method: resolvedMethod,
                schedule: []
            };
        }

        if (resolvedMethod === 'german') {
            const fixedPrincipal = p / n;
            for (let i = 1; i <= n; i++) {
                const interest = balance * monthlyRate;
                const principalPayment = i === n ? balance : fixedPrincipal;
                const periodPayment = principalPayment + interest;
                balance = Math.max(0, balance - principalPayment);
                totalInterest += interest;
                schedule.push({
                    period: i,
                    payment: periodPayment,
                    principal: principalPayment,
                    interest,
                    balance
                });
            }
            const firstPayment = schedule[0] ? schedule[0].payment : 0;
            return {
                payment: firstPayment,
                totalInterest,
                totalPayment: p + totalInterest,
                totalWithInterest: p + totalInterest,
                monthlyRate,
                method: 'german',
                schedule
            };
        }

        // Método Francés (cuota fija nivelada)
        let basePayment = 0;
        if (monthlyRate > 0) {
            const factor = Math.pow(1 + monthlyRate, n);
            basePayment = p * (monthlyRate * factor) / (factor - 1);
        } else {
            basePayment = p / n;
        }

        for (let i = 1; i <= n; i++) {
            const interest = balance * monthlyRate;
            let periodPayment = basePayment;
            let principalPayment = periodPayment - interest;

            if (i === n) {
                principalPayment = balance;
                periodPayment = principalPayment + interest;
            }

            balance = Math.max(0, balance - principalPayment);
            totalInterest += interest;
            schedule.push({
                period: i,
                payment: periodPayment,
                principal: principalPayment,
                interest,
                balance
            });
        }

        return {
            payment: basePayment,
            totalInterest,
            totalPayment: p + totalInterest,
            totalWithInterest: p + totalInterest,
            monthlyRate,
            method: 'french',
            schedule
        };
    };

    // --- MOTOR DE CÁLCULO 4X1000 (GMF) ---
    // mode: 'add' (sumar aparte) | 'deduct' (descontar del valor recibido) | 'included' (el valor ya lo incluye)
    const calculateGMF = (amount, mode = 'add', customOpts = {}) => {
        const val = Math.max(0, Number(amount) || 0);
        const opts = getCalcOptions();
        const roundToPeso = typeof customOpts.roundToPeso === 'boolean'
            ? customOpts.roundToPeso
            : opts.gmfRoundToPeso;
        const perThousand = Number(customOpts.perThousand) > 0 ? Number(customOpts.perThousand) : 4;
        const rate = perThousand / 1000;
        const applyRound = (x) => (roundToPeso ? Math.round(x) : round2(x));

        if (val <= 0) {
            return { base: 0, tax: 0, total: 0, net: 0, rate, roundToPeso };
        }

        if (mode === 'included') {
            const rawBase = val / (1 + rate);
            const base = roundToPeso ? Math.round(rawBase) : round2(rawBase);
            const tax = roundToPeso ? Math.max(0, Math.round(val) - base) : round2(Math.max(0, val - base));
            return { base, tax, total: round2(base + tax), net: base, rate, roundToPeso };
        }

        if (mode === 'deduct') {
            const tax = applyRound(val * rate);
            const net = round2(Math.max(0, val - tax));
            return { base: round2(val), tax, total: round2(val), net, rate, roundToPeso };
        }

        const tax = applyRound(val * rate);
        const total = round2(val + tax);
        return { base: round2(val), tax, total, net: round2(val), rate, roundToPeso };
    };

    const normalizeGmfRoundingMode = (mode) => {
        if (mode === 'peso' || mode === 'cents') return mode;
        return 'global';
    };

    const isTaxableGmfAccount = (acc) => {
        if (!acc || acc.category !== 'asset' || acc.id === 'Efectivo' || String(acc.id).startsWith('CxC_') || acc.accountSubType === 'cash') {
            return false;
        }
        const info = typeof window.getGmfAccountInfo === 'function'
            ? window.getGmfAccountInfo(acc)
            : { applies: true, isExempt: Boolean(acc.gmfExempt || acc.accountSubType === 'wallet') };
        return Boolean(info && info.applies && !info.isExempt);
    };

    const getTaxableGmfAccounts = () => {
        if (typeof financeData === 'undefined' || !Array.isArray(financeData?.customAccounts)) return [];
        return financeData.customAccounts
            .filter(isTaxableGmfAccount)
            .sort((a, b) => {
                const nameA = typeof window.stripLeadingEmoji === 'function' ? window.stripLeadingEmoji(a.name || '') : String(a.name || '');
                const nameB = typeof window.stripLeadingEmoji === 'function' ? window.stripLeadingEmoji(b.name || '') : String(b.name || '');
                return nameA.localeCompare(nameB, 'es', { sensitivity: 'base' });
            });
    };

    const resolveAccountGmfRoundToPeso = (accOrId, overrideGlobalRound = null) => {
        let acc = (accOrId && typeof accOrId === 'object') ? accOrId : null;
        if (!acc && accOrId && typeof financeData !== 'undefined' && Array.isArray(financeData?.customAccounts)) {
            acc = financeData.customAccounts.find((a) => String(a?.id) === String(accOrId)) || null;
        }
        const mode = normalizeGmfRoundingMode(acc?.gmfRoundingMode);
        if (mode === 'peso') return true;
        if (mode === 'cents') return false;
        return typeof overrideGlobalRound === 'boolean'
            ? overrideGlobalRound
            : (getCalcOptions().gmfRoundToPeso !== false);
    };

    const syncProfileMenuSubtitle = () => {
        const subEl = document.getElementById('menu-calc-options-sub');
        if (!subEl) return;
        const opts = getCalcOptions();
        const methodTxt = opts.cardAmortMethod === 'german' ? 'Abono fijo capital' : 'Cuota fija';
        const taxableAccs = getTaxableGmfAccounts();
        const pesoCount = taxableAccs.filter((a) => resolveAccountGmfRoundToPeso(a, opts.gmfRoundToPeso)).length;
        let gmfTxt = opts.gmfRoundToPeso ? '4×1000 redondeado' : '4×1000 exacto';
        if (taxableAccs.length > 1 && pesoCount > 0 && pesoCount < taxableAccs.length) {
            gmfTxt = `4×1000 mixto (${pesoCount}/${taxableAccs.length})`;
        }
        const dayTxt = opts.creditInterestDayCount === 'act_365' ? ' \u00B7 Act/365' : '';
        subEl.textContent = `${methodTxt}${dayTxt} \u00B7 CDT ${opts.cdtYearBase}d \u00B7 ${gmfTxt}`;
    };

    const saveCalcOptions = (nextPartial, accountRoundBoolMap = null) => {
        const current = getCalcOptions();
        const merged = normalizeOptions({ ...current, ...nextPartial });
        try {
            if (typeof financeData !== 'undefined' && financeData) {
                if (!financeData.preferences) financeData.preferences = {};
                financeData.preferences.calcOptions = merged;
                if (accountRoundBoolMap && typeof accountRoundBoolMap === 'object' && Array.isArray(financeData.customAccounts)) {
                    financeData.customAccounts.forEach((acc) => {
                        if (isTaxableGmfAccount(acc) && Object.prototype.hasOwnProperty.call(accountRoundBoolMap, acc.id)) {
                            acc.gmfRoundingMode = accountRoundBoolMap[acc.id] ? 'peso' : 'cents';
                        } else if (!isTaxableGmfAccount(acc) && acc?.gmfRoundingMode) {
                            delete acc.gmfRoundingMode;
                        }
                    });
                }
                localStorage.setItem('myFinances', JSON.stringify(financeData));
            } else {
                const raw = localStorage.getItem('myFinances');
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (!parsed.preferences) parsed.preferences = {};
                    parsed.preferences.calcOptions = merged;
                    localStorage.setItem('myFinances', JSON.stringify(parsed));
                }
            }
        } catch (_) {}

        syncProfileMenuSubtitle();

        if (typeof window.updateDashboard === 'function') {
            try { window.updateDashboard(); } catch (_) {}
        }
        if (typeof window.renderTransactionGmfPreview === 'function') {
            try { window.renderTransactionGmfPreview(); } catch (_) {}
        }
        const detailView = document.getElementById('account-detail-view');
        const activeAccId = document.getElementById('reconcile-account-id')?.value;
        if (detailView && !detailView.classList.contains('hidden') && activeAccId && typeof window.openAccountDetail === 'function') {
            try { window.openAccountDetail(activeAccId, window.lastAccountViewOrigin); } catch (_) {}
        }
        return merged;
    };

    // --- ENLACE DE EVENTOS PARA #profile-calc-options-view (HTML EN INDEX.HTML) ---
    let draftOptions = null;
    let draftAccountRoundMap = {};

    const paintChoiceCard = (btn, active) => {
        if (!btn) return;
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.style.borderColor = active ? 'var(--accent)' : 'var(--border-color)';
        btn.style.background = active
            ? 'color-mix(in srgb, var(--accent) 10%, var(--bg-card))'
            : 'var(--bg-card)';
    };

    const renderGmfAccountsOverridesList = () => {
        const wrapEl = document.getElementById('calc-gmf-accounts-overrides-wrap');
        const listEl = document.getElementById('calc-gmf-accounts-list');
        const badgeEl = document.getElementById('calc-gmf-accounts-badge');
        if (!wrapEl || !listEl || !draftOptions) return;

        const accounts = getTaxableGmfAccounts();
        if (accounts.length === 0) {
            wrapEl.classList.add('hidden');
            listEl.innerHTML = '';
            return;
        }
        wrapEl.classList.remove('hidden');

        const esc = window.escapeHtml || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
        const escA = window.escapeAttr || esc;
        let activePesoCount = 0;

        listEl.innerHTML = accounts.map((acc) => {
            const isPeso = Object.prototype.hasOwnProperty.call(draftAccountRoundMap, acc.id)
                ? Boolean(draftAccountRoundMap[acc.id])
                : resolveAccountGmfRoundToPeso(acc, draftOptions.gmfRoundToPeso);
            if (isPeso) activePesoCount += 1;

            const cleanName = typeof window.stripLeadingEmoji === 'function'
                ? window.stripLeadingEmoji(acc.name || 'Cuenta')
                : String(acc.name || 'Cuenta');
            const subLabel = isPeso
                ? 'Redondea al peso · Ej: $ 853'
                : 'Con centavos exactos · Ej: $ 852,80';

            return `
                <div class="switch-row" style="margin:0; padding:9px 12px; border-radius:12px; background:var(--bg-card); border:1px solid var(--border-color);">
                    <div style="min-width:0; padding-right:8px;">
                        <strong style="display:block; font-size:0.7812rem; font-weight:700; color:var(--text-main); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(cleanName)}</strong>
                        <small style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:1px;">${subLabel}</small>
                    </div>
                    <label class="switch" style="flex-shrink:0;">
                        <input type="checkbox" data-calc-acc-gmf-chk="${escA(acc.id)}" ${isPeso ? 'checked' : ''}>
                        <span class="slider"></span>
                    </label>
                </div>
            `;
        }).join('');

        if (badgeEl) {
            badgeEl.textContent = `${activePesoCount} de ${accounts.length}`;
            badgeEl.style.background = activePesoCount > 0
                ? 'color-mix(in srgb, var(--accent) 15%, transparent)'
                : 'var(--surface-subtle)';
            badgeEl.style.color = activePesoCount > 0 ? 'var(--accent)' : 'var(--text-muted)';
        }
    };

    const refreshCalcOptionsViewUI = () => {
        const view = document.getElementById('profile-calc-options-view');
        if (!view || !draftOptions) return;

        paintChoiceCard(view.querySelector('[data-amort-choice="german"]'), draftOptions.cardAmortMethod === 'german');
        paintChoiceCard(view.querySelector('[data-amort-choice="french"]'), draftOptions.cardAmortMethod === 'french');
        paintChoiceCard(view.querySelector('[data-unassigned-choice="fifo"]'), draftOptions.cardUnassignedPaymentRule === 'fifo');
        paintChoiceCard(view.querySelector('[data-unassigned-choice="single_first"]'), draftOptions.cardUnassignedPaymentRule === 'single_first');
        paintChoiceCard(view.querySelector('[data-daycount-choice="30_360"]'), draftOptions.creditInterestDayCount !== 'act_365');
        paintChoiceCard(view.querySelector('[data-daycount-choice="act_365"]'), draftOptions.creditInterestDayCount === 'act_365');
        paintChoiceCard(view.querySelector('[data-fianza-mode-choice="per_installment"]'), draftOptions.revolvingFianzaMode !== 'capitalize');
        paintChoiceCard(view.querySelector('[data-fianza-mode-choice="capitalize"]'), draftOptions.revolvingFianzaMode === 'capitalize');
        paintChoiceCard(view.querySelector('[data-cdt-choice="360"]'), draftOptions.cdtYearBase === 360);
        paintChoiceCard(view.querySelector('[data-cdt-choice="365"]'), draftOptions.cdtYearBase === 365);
        paintChoiceCard(view.querySelector('[data-gmf-round="true"]'), draftOptions.gmfRoundToPeso === true);
        paintChoiceCard(view.querySelector('[data-gmf-round="false"]'), draftOptions.gmfRoundToPeso === false);

        const zeroChk = document.getElementById('calc-opt-one-quota-zero');
        if (zeroChk) zeroChk.checked = !!draftOptions.oneInstallmentZeroInterest;

        const sim = calculateAmortization(1000000, 12, 28, 'annual', draftOptions.cardAmortMethod);
        const q1El = document.getElementById('calc-sim-q1');
        const q12El = document.getElementById('calc-sim-q12');
        const intEl = document.getElementById('calc-sim-int');
        if (q1El) q1El.textContent = formatCop(round2(sim.schedule[0]?.payment || 0));
        if (q12El) q12El.textContent = formatCop(round2(sim.schedule[sim.schedule.length - 1]?.payment || 0));
        if (intEl) intEl.textContent = formatCop(round2(sim.totalInterest || 0));

        const gmfSim = calculateGMF(213199, 'add', { roundToPeso: draftOptions.gmfRoundToPeso });
        const gmfDec = draftOptions.gmfRoundToPeso ? 0 : 2;
        const gmfEl = document.getElementById('calc-sim-gmf');
        if (gmfEl) {
            gmfEl.textContent = `GMF ${formatCop(gmfSim.tax, gmfDec)} · Tot. ${formatCop(gmfSim.total, gmfDec)}`;
        }

        renderGmfAccountsOverridesList();
    };

    const bindCalcOptionsViewOnce = () => {
        const view = document.getElementById('profile-calc-options-view');
        if (!view || view.dataset.bound === '1') return;
        view.dataset.bound = '1';

        view.querySelectorAll('[data-amort-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!draftOptions) draftOptions = getCalcOptions();
                draftOptions.cardAmortMethod = btn.getAttribute('data-amort-choice') === 'french' ? 'french' : 'german';
                refreshCalcOptionsViewUI();
            });
        });

        view.querySelectorAll('[data-unassigned-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!draftOptions) draftOptions = getCalcOptions();
                draftOptions.cardUnassignedPaymentRule = btn.getAttribute('data-unassigned-choice') === 'single_first' ? 'single_first' : 'fifo';
                refreshCalcOptionsViewUI();
            });

        view.querySelectorAll('[data-daycount-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!draftOptions) draftOptions = getCalcOptions();
                draftOptions.creditInterestDayCount = btn.getAttribute('data-daycount-choice') === 'act_365' ? 'act_365' : '30_360';
                refreshCalcOptionsViewUI();
            });
        });

        view.querySelectorAll('[data-fianza-mode-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!draftOptions) draftOptions = getCalcOptions();
                draftOptions.revolvingFianzaMode = btn.getAttribute('data-fianza-mode-choice') === 'capitalize' ? 'capitalize' : 'per_installment';
                refreshCalcOptionsViewUI();
            });
        });
        });

        view.querySelectorAll('[data-cdt-choice]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!draftOptions) draftOptions = getCalcOptions();
                draftOptions.cdtYearBase = Number(btn.getAttribute('data-cdt-choice')) === 365 ? 365 : 360;
                refreshCalcOptionsViewUI();
            });
        });

        view.querySelectorAll('[data-gmf-round]').forEach((btn) => {
            btn.addEventListener('click', () => {
                if (!draftOptions) draftOptions = getCalcOptions();
                const roundAll = btn.getAttribute('data-gmf-round') === 'true';
                draftOptions.gmfRoundToPeso = roundAll;
                getTaxableGmfAccounts().forEach((acc) => {
                    draftAccountRoundMap[acc.id] = roundAll;
                });
                refreshCalcOptionsViewUI();
            });
        });

        document.getElementById('calc-gmf-accounts-list')?.addEventListener('change', (e) => {
            const chk = e.target.closest('[data-calc-acc-gmf-chk]');
            if (!chk) return;
            const accId = chk.getAttribute('data-calc-acc-gmf-chk');
            if (!accId) return;
            if (!draftOptions) draftOptions = getCalcOptions();
            draftAccountRoundMap[accId] = !!chk.checked;

            const taxable = getTaxableGmfAccounts();
            if (taxable.length > 0) {
                const anyPeso = taxable.some((a) => Boolean(draftAccountRoundMap[a.id]));
                draftOptions.gmfRoundToPeso = anyPeso;
            }
            refreshCalcOptionsViewUI();
        });

        document.getElementById('calc-opt-one-quota-zero')?.addEventListener('change', (e) => {
            if (!draftOptions) draftOptions = getCalcOptions();
            draftOptions.oneInstallmentZeroInterest = !!e.target.checked;
        });

        document.getElementById('back-from-calc-options-btn')?.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            closeCalcOptionsView();
        });

        document.getElementById('btn-save-calc-options')?.addEventListener('click', () => {
            saveCalcOptions(draftOptions || getCalcOptions(), draftAccountRoundMap);
            if (typeof window.showLumenToast === 'function') {
                window.showLumenToast('Opciones de cálculo actualizadas', 'success');
            } else if (typeof window.showBackupToast === 'function') {
                window.showBackupToast('Opciones de cálculo actualizadas');
            }
            closeCalcOptionsView();
        });
    };

    const renderCalcOptionsUI = () => {
        bindCalcOptionsViewOnce();
        draftOptions = getCalcOptions();
        draftAccountRoundMap = {};
        getTaxableGmfAccounts().forEach((acc) => {
            draftAccountRoundMap[acc.id] = resolveAccountGmfRoundToPeso(acc, draftOptions.gmfRoundToPeso);
        });
        refreshCalcOptionsViewUI();
    };

    const openCalcOptionsView = () => {
        document.getElementById('profile-main-view')?.classList.add('hidden');
        document.getElementById('profile-calc-options-view')?.classList.remove('hidden');
        renderCalcOptionsUI();
    };

    const closeCalcOptionsView = () => {
        document.getElementById('profile-calc-options-view')?.classList.add('hidden');
        document.getElementById('profile-main-view')?.classList.remove('hidden');
    };

    // --- CALCULADORA DEL 4X1000 (ASESORES INTELIGENTES · ESTÉTICA NATIVA LUMEN) ---
    const parseMoneyVal = (raw) => {
        if (typeof window.parseMoneyInput === 'function') {
            try { return Math.max(0, Number(window.parseMoneyInput(raw)) || 0); } catch (_) {}
        }
        const clean = String(raw || '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.');
        const num = parseFloat(clean);
        return Number.isFinite(num) && num > 0 ? num : 0;
    };

    const formatInputMoney = (num) => {
        const val = Math.max(0, round2(num || 0));
        if (val <= 0) return '';
        const hasCents = Math.round((val % 1) * 100) !== 0;
        if (typeof window.formatNumberInput === 'function') {
            try {
                return hasCents
                    ? window.formatNumberInput(val.toFixed(2).replace('.', ','))
                    : window.formatNumberInput(Math.round(val));
            } catch (_) {}
        }
        return hasCents
            ? val.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : Math.round(val).toLocaleString('es-CO');
    };

    const formatHeroParts = (val, decimals = 0) => {
        const clean = Math.max(0, Number(val) || 0);
        const fixed = clean.toFixed(decimals);
        const [intRaw, decRaw] = fixed.split('.');
        const intFormatted = Number(intRaw || 0).toLocaleString('es-CO');
        return {
            intPart: `$ ${intFormatted}`,
            decPart: decimals > 0 && decRaw ? `,${decRaw}` : ''
        };
    };

    const getUserExemptQuotaSnapshot = () => {
        try {
            if (typeof financeData === 'undefined' || !Array.isArray(financeData.customAccounts)) return null;
            if (typeof window.getGmfAccountInfo !== 'function' || typeof window.getMonthlyGmfUsedOutflows !== 'function') return null;

            const exemptAcc = financeData.customAccounts.find(a => a.category === 'asset' && a.gmfExempt)
                || financeData.customAccounts.find(a => a.category === 'asset' && a.accountSubType === 'wallet');
            if (!exemptAcc) return null;

            const info = window.getGmfAccountInfo(exemptAcc);
            if (!info || !info.applies || !info.isExempt || info.monthlyCapCop <= 0) return null;

            const refDate = (typeof currentDate !== 'undefined' && currentDate) ? currentDate : new Date();
            const calMId = `${refDate.getFullYear()}-${String(refDate.getMonth() + 1).padStart(2, '0')}`;
            const used = window.getMonthlyGmfUsedOutflows(exemptAcc.id, calMId);
            const remaining = Math.max(0, round2(info.monthlyCapCop - used));
            const cleanName = typeof window.stripLeadingEmoji === 'function'
                ? window.stripLeadingEmoji(exemptAcc.name || 'Cuenta exenta')
                : String(exemptAcc.name || 'Cuenta exenta');

            return {
                accountName: cleanName,
                capUvt: info.capUvt,
                remaining
            };
        } catch (_) {
            return null;
        }
    };

    const closeGmfCalculatorModal = () => {
        const modal = document.getElementById('gmf-calculator-modal');
        if (modal) modal.classList.add('hidden');
    };

    const openGmfCalculatorModal = () => {
        if (document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return;
        window.LumenAppCdtLumi?.cancelPendingLumiReply?.(false);
        document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
        const openedFromDrawer = !!(document.getElementById('side-drawer') && !document.getElementById('side-drawer').classList.contains('closed'));
        if (typeof window.closeSideDrawer === 'function') {
            try { window.closeSideDrawer(); } catch (_) {}
        }
        if (typeof window.attemptCloseModals === 'function') {
            try { if (!window.attemptCloseModals()) return; } catch (_) {}
        }

        const state = {
            ratePerThousand: 4,
            mode: 'add', // 'add' | 'deduct' | 'included'
            roundToPeso: getCalcOptions().gmfRoundToPeso !== false
        };

        let modalEl = document.getElementById('gmf-calculator-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'gmf-calculator-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');

            const uvt = round2((typeof window.getTaxParams === 'function' ? window.getTaxParams()?.uvt : 52374) || 52374);
            const cap350Txt = formatCop(round2(350 * uvt), 0);
            const cap65Txt = formatCop(round2(65 * uvt), 0);

            modalEl.innerHTML = `
                <div class="modal-content sim-modal-shell">
                    <div class="sim-sheet-head">
                        <button type="button" id="back-gmf-sim-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                        </button>
                        <div class="sim-sheet-head-copy">
                            <h3>Simulador 4×1000</h3>
                            <small>Gravamen a los Movimientos Financieros (GMF)</small>
                        </div>
                        <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                    </div>
                    <div class="sim-sheet-body" style="gap:12px;">

                    <!-- 1. TARJETA PROTAGONISTA NATIVA DE LUMEN (.lumen-hero-card) -->
                    <section class="lumen-hero-card" style="margin-bottom:12px;" aria-label="Resultado del cálculo 4x1000">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                            <div style="min-width:0; flex:1;">
                                <span id="gmf-hero-kicker" class="hero-kicker">Total real a debitar</span>
                                <strong id="gmf-hero-main-val" class="hero-amount privacy-sensitive" style="display:block; margin-top:2px;">$ 1.004.000</strong>
                                <span id="gmf-hero-sub-renta" class="hero-safe-sub privacy-sensitive">50 % deducible en Renta: $ 2.000 (Art. 115 E.T.)</span>
                            </div>
                            <button type="button" id="gmf-sim-copy-btn" title="Copiar resultado" style="appearance:none; -webkit-appearance:none; border:1px solid rgba(255,255,255,0.22); background:rgba(255,255,255,0.12); color:#ffffff; border-radius:999px; padding:5px 10px; font-size:0.6875rem; font-weight:700; cursor:pointer; flex-shrink:0;">
                                Copiar
                            </button>
                        </div>

                        <div class="hero-divider"></div>

                        <div class="hero-flow-grid">
                            <div class="hero-flow-item">
                                <span class="hero-flow-badge is-inc" aria-hidden="true">
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>
                                </span>
                                <div class="hero-flow-copy">
                                    <small id="gmf-hero-base-lbl">Valor base</small>
                                    <strong id="gmf-hero-base-val" class="privacy-sensitive">$ 1.000.000</strong>
                                </div>
                            </div>
                            <div class="hero-flow-item">
                                <span class="hero-flow-badge is-exp" aria-hidden="true">
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="7" x2="17" y2="17"/><polyline points="17 7 17 17 7 17"/></svg>
                                </span>
                                <div class="hero-flow-copy">
                                    <small id="gmf-hero-tax-lbl">Impuesto 4×1000</small>
                                    <strong id="gmf-hero-tax-val" class="privacy-sensitive">+$ 4.000</strong>
                                </div>
                            </div>
                        </div>

                        <div id="gmf-hero-account-foot" class="privacy-sensitive" style="margin-top:10px; padding-top:9px; border-top:1px solid rgba(255,255,255,0.14); display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.6875rem;"></div>
                    </section>

                    <!-- 2. BLOQUE DE MONTO PROTAGONISTA NATIVO (.tx-hero-amount-card) -->
                    <div class="tx-hero-amount-card" style="margin-bottom:12px;">
                        <div class="tx-hero-amount-top">
                            <label for="gmf-sim-amount" class="tx-hero-amount-label">Monto a calcular</label>
                            <div class="filter-pills-row" style="margin-bottom:0; gap:4px; padding-bottom:0;">
                                <button type="button" class="pill-btn" data-gmf-preset="200000" style="padding:2px 8px; font-size:0.625rem;">$200k</button>
                                <button type="button" class="pill-btn" data-gmf-preset="500000" style="padding:2px 8px; font-size:0.625rem;">$500k</button>
                                <button type="button" class="pill-btn" data-gmf-preset="1000000" style="padding:2px 8px; font-size:0.625rem;">$1M</button>
                                <button type="button" class="pill-btn" id="gmf-sim-clear-btn" style="padding:2px 8px; font-size:0.625rem;">Limpiar</button>
                            </div>
                        </div>
                        <div class="amount-input-wrap tx-hero-input-wrap">
                            <span class="tx-hero-curr-symbol">$</span>
                            <input type="text" id="gmf-sim-amount" class="money-input tx-hero-amount-input" inputmode="decimal" autocomplete="off" placeholder="0" value="1.000.000">
                        </div>
                    </div>

                    <!-- 3. MODALIDAD Y TARIFA CON CONTROLES NATIVOS DE LUMEN -->
                    <div class="segmented-control" id="gmf-mode-segmented" style="grid-template-columns:repeat(3, 1fr); margin-bottom:8px;">
                        <button type="button" class="segmented-btn active" data-gmf-mode="add" style="font-size:0.6875rem;">Sumar aparte</button>
                        <button type="button" class="segmented-btn" data-gmf-mode="deduct" style="font-size:0.6875rem;">Descontar</button>
                        <button type="button" class="segmented-btn" data-gmf-mode="included" style="font-size:0.6875rem;">Ya incluido</button>
                    </div>
                    <small id="gmf-mode-caption" style="display:block; font-size:0.6875rem; color:var(--text-muted); margin:0 2px 10px; line-height:1.35;">
                        Pagas o giras este monto y el banco cobra el impuesto por aparte.
                    </small>

                    <div class="segmented-control" id="gmf-rate-segmented" style="grid-template-columns:repeat(4, 1fr); margin-bottom:10px;">
                        <button type="button" class="segmented-btn" data-gmf-rate="1" style="font-size:0.6875rem;">1×1000</button>
                        <button type="button" class="segmented-btn" data-gmf-rate="2" style="font-size:0.6875rem;">2×1000</button>
                        <button type="button" class="segmented-btn" data-gmf-rate="3" style="font-size:0.6875rem;">3×1000</button>
                        <button type="button" class="segmented-btn active" data-gmf-rate="4" style="font-size:0.6875rem;">4×1000</button>
                    </div>

                    <div class="pe-flat-list" style="border-top:1px solid var(--border-color); border-bottom:1px solid var(--border-color);">
                        <div class="pe-flat-row">
                            <div>
                                <strong>Redondear al peso entero</strong>
                                <small>Estándar bancario en Colombia (ej. $ 852,80 → $ 853)</small>
                            </div>
                            <label class="switch"><input type="checkbox" id="gmf-sim-round-check"><span class="slider"></span></label>
                        </div>
                    </div>

                    <!-- 4. COMPARATIVA DE TARIFAS Y ACCIONES DIRECTAS -->
                    <div id="gmf-sim-compare-box"></div>

                    <!-- 5. GUÍA LEGAL COMPACTA -->
                    <details class="pe-ia-guide">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                <span>Reglas legales GMF y Renta (Art. 871 y 115 E.T.)</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7188rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:6px;">
                            <span>• <b style="color:var(--text-main);">Tarifa vigente:</b> En Colombia aplica el <b>4 por mil (0,4 %)</b>; las tarifas de 1, 2 y 3 por mil permiten simular escenarios.</span>
                            <span>• <b style="color:var(--text-main);">Topes exentos del año:</b> Cuenta de ahorros marcada hasta <b>350 UVT/mes (${cap350Txt})</b> y billeteras bajo monto hasta <b>65 UVT/mes (${cap65Txt})</b>.</span>
                            <span>• <b style="color:var(--text-main);">Beneficio tributario:</b> Quien declara renta puede deducir el <b>50 % del GMF</b> pagado y certificado por el banco (Art. 115 E.T.).</span>
                        </div>
                    </details>
                    </div>
                </div>
            `;

            document.body.appendChild(modalEl);

            modalEl.addEventListener('click', (e) => {
                if (e.target === modalEl) closeGmfCalculatorModal();
            });
            modalEl.querySelector('.btn-close-modal')?.addEventListener('click', closeGmfCalculatorModal);
            modalEl.querySelector('#back-gmf-sim-btn')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                closeGmfCalculatorModal();
                if (modalEl.dataset.returnDrawer === '1' && typeof window.openSideDrawer === 'function') {
                    window.openSideDrawer();
                }
            });

            modalEl.querySelectorAll('[data-gmf-rate]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    modalEl._gmfState.ratePerThousand = Number(btn.getAttribute('data-gmf-rate')) || 4;
                    renderGmfCalculatorUI();
                });
            });

            modalEl.querySelectorAll('[data-gmf-mode]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    modalEl._gmfState.mode = btn.getAttribute('data-gmf-mode') || 'add';
                    renderGmfCalculatorUI();
                });
            });

            modalEl.querySelectorAll('[data-gmf-preset]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const preset = Number(btn.getAttribute('data-gmf-preset')) || 1000000;
                    const inp = modalEl.querySelector('#gmf-sim-amount');
                    if (inp) inp.value = formatInputMoney(preset);
                    renderGmfCalculatorUI();
                });
            });

            modalEl.querySelector('#gmf-sim-round-check')?.addEventListener('change', (e) => {
                modalEl._gmfState.roundToPeso = !!e.target.checked;
                renderGmfCalculatorUI();
            });

            modalEl.querySelector('#gmf-sim-amount')?.addEventListener('input', () => {
                renderGmfCalculatorUI();
            });

            modalEl.querySelector('#gmf-sim-clear-btn')?.addEventListener('click', () => {
                const inp = modalEl.querySelector('#gmf-sim-amount');
                if (inp) {
                    inp.value = '';
                    inp.focus();
                }
                renderGmfCalculatorUI();
            });

            modalEl.querySelector('#gmf-sim-copy-btn')?.addEventListener('click', async () => {
                const txt = modalEl._lastCopySummary || '';
                if (!txt) return;
                try {
                    await navigator.clipboard.writeText(txt);
                    if (typeof window.showBackupToast === 'function') {
                        window.showBackupToast('Resumen 4×1000 copiado');
                    } else if (typeof window.showToast === 'function') {
                        window.showToast('Resumen 4×1000 copiado');
                    }
                } catch (_) {}
            });
        }

        modalEl.dataset.returnDrawer = openedFromDrawer ? '1' : '0';
        modalEl._gmfState = state;
        const roundChk = modalEl.querySelector('#gmf-sim-round-check');
        if (roundChk) roundChk.checked = state.roundToPeso;

        const renderGmfCalculatorUI = () => {
            const st = modalEl._gmfState;
            modalEl.querySelectorAll('[data-gmf-rate]').forEach((btn) => {
                btn.classList.toggle('active', Number(btn.getAttribute('data-gmf-rate')) === st.ratePerThousand);
            });
            modalEl.querySelectorAll('[data-gmf-mode]').forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-gmf-mode') === st.mode);
            });

            const modeCaptions = {
                add: 'Pagas o giras este monto y el banco cobra el impuesto por aparte.',
                deduct: 'Recibes o retiras este monto y el impuesto se descuenta de él.',
                included: 'Calcula el monto máximo a girar para que el débito total no supere este valor.'
            };
            const capEl = modalEl.querySelector('#gmf-mode-caption');
            if (capEl) capEl.textContent = modeCaptions[st.mode] || modeCaptions.add;

            const rawAmt = parseMoneyVal(modalEl.querySelector('#gmf-sim-amount')?.value);
            const dec = st.roundToPeso ? 0 : 2;
            const res = calculateGMF(rawAmt, st.mode, {
                roundToPeso: st.roundToPeso,
                perThousand: st.ratePerThousand
            });
            const deductible50 = st.roundToPeso ? Math.round(res.tax * 0.5) : round2(res.tax * 0.5);

            const primaryLabel = st.mode === 'add'
                ? 'Total real a debitar'
                : (st.mode === 'deduct' ? 'Neto a recibir' : 'Máximo a girar / gastar');
            const primaryValue = st.mode === 'add' ? res.total : res.net;
            const heroParts = formatHeroParts(primaryValue, dec);

            const kickerEl = modalEl.querySelector('#gmf-hero-kicker');
            const mainValEl = modalEl.querySelector('#gmf-hero-main-val');
            const subRentaEl = modalEl.querySelector('#gmf-hero-sub-renta');
            const baseLblEl = modalEl.querySelector('#gmf-hero-base-lbl');
            const baseValEl = modalEl.querySelector('#gmf-hero-base-val');
            const taxLblEl = modalEl.querySelector('#gmf-hero-tax-lbl');
            const taxValEl = modalEl.querySelector('#gmf-hero-tax-val');
            const footEl = modalEl.querySelector('#gmf-hero-account-foot');

            if (kickerEl) kickerEl.textContent = primaryLabel;
            if (mainValEl) {
                mainValEl.innerHTML = `${heroParts.intPart}${heroParts.decPart ? `<span style="opacity:0.65; font-size:0.72em;">${heroParts.decPart}</span>` : ''}`;
            }
            if (subRentaEl) {
                subRentaEl.textContent = `50 % deducible en Renta: ${formatCop(deductible50, dec)} (Art. 115 E.T.)`;
            }
            if (baseLblEl) baseLblEl.textContent = st.mode === 'included' ? 'Tope ingresado' : 'Valor base';
            if (baseValEl) baseValEl.textContent = formatCop(st.mode === 'included' ? rawAmt : res.base, dec);
            if (taxLblEl) taxLblEl.textContent = `Impuesto ${st.ratePerThousand}×1000`;
            if (taxValEl) taxValEl.textContent = `${st.mode === 'deduct' ? '−' : '+'}${formatCop(res.tax, dec)}`;

            if (footEl) {
                const escFoot = window.escapeHtml || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
                const isPriv = localStorage.getItem('myFinancesPrivacyMode') === 'true';
                const exemptInfo = getUserExemptQuotaSnapshot();
                if (exemptInfo) {
                    const remTxt = isPriv ? '$ ****' : escFoot(formatCop(exemptInfo.remaining, 0));
                    footEl.innerHTML = `
                        <span style="opacity:0.82;">Libre en ${escFoot(exemptInfo.accountName)}: <strong style="color:#ffffff;">${remTxt}</strong></span>
                        <span style="color:var(--accent); font-weight:700;">${Number(exemptInfo.capUvt) || 0} UVT/mes</span>
                    `;
                } else {
                    footEl.innerHTML = `
                        <span style="opacity:0.82;">Tasa aplicada: <strong style="color:#ffffff;">${(st.ratePerThousand / 10).toFixed(1).replace('.', ',')} %</strong></span>
                        <span style="color:var(--accent); font-weight:700;">${st.roundToPeso ? 'Al peso CO' : 'Exacto 2 dec.'}</span>
                    `;
                }
            }

            modalEl._lastCopySummary = rawAmt > 0 ? [
                `Simulación GMF (${st.ratePerThousand}×1000 · ${st.roundToPeso ? 'redondeado al peso' : 'con centavos'})`,
                `Monto: ${formatCop(rawAmt, dec)}`,
                `Impuesto: ${formatCop(res.tax, dec)}`,
                `${primaryLabel}: ${formatCop(primaryValue, dec)}`,
                `50% deducible en Renta (Art. 115 E.T.): ${formatCop(deductible50, dec)}`
            ].join('\n') : '';

            const compareBox = modalEl.querySelector('#gmf-sim-compare-box');
            if (!compareBox) return;

            const ratesGridHtml = [1, 2, 3, 4].map((r) => {
                const item = calculateGMF(rawAmt, st.mode, { roundToPeso: st.roundToPeso, perThousand: r });
                const isSel = r === st.ratePerThousand;
                const finalVal = st.mode === 'add' ? item.total : item.net;
                return `
                    <div style="padding:8px 6px; border-radius:11px; border:1px solid ${isSel ? 'var(--accent)' : 'var(--border-color)'}; background:${isSel ? 'color-mix(in srgb, var(--accent) 10%, var(--bg-card))' : 'var(--bg-card)'}; text-align:center;">
                        <span style="display:block; font-size:0.625rem; font-weight:800; color:${isSel ? 'var(--accent)' : 'var(--text-muted)'};">${r}×1000</span>
                        <strong style="display:block; font-size:0.7188rem; color:var(--negative); margin:2px 0;">${formatCop(item.tax, dec)}</strong>
                        <small style="display:block; font-size:0.625rem; color:var(--text-muted);">${formatCop(finalVal, dec)}</small>
                    </div>
                `;
            }).join('');

            compareBox.innerHTML = `
                <div class="glass-sub-box" style="margin:0; padding:11px; border-radius:14px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:7px;">
                        <span style="font-size:0.625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.35px; color:var(--text-muted);">Comparativa por tarifa</span>
                        <small style="font-size:0.625rem; color:var(--text-muted);">Impuesto / Resultado</small>
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:5px;">
                        ${ratesGridHtml}
                    </div>
                    ${typeof window.openOmniModal === 'function' ? `
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:7px; margin-top:9px;">
                            <button type="button" id="gmf-sim-to-expense" class="btn btn-secondary" style="padding:8px 10px; font-size:0.7188rem;">Usar en Gasto</button>
                            <button type="button" id="gmf-sim-to-transfer" class="btn btn-secondary" style="padding:8px 10px; font-size:0.7188rem;">Usar en Transferencia</button>
                        </div>
                    ` : ''}
                </div>
            `;

            compareBox.querySelector('#gmf-sim-to-expense')?.addEventListener('click', () => {
                const amtToUse = st.mode === 'included' ? res.base : rawAmt;
                closeGmfCalculatorModal();
                window.openOmniModal({ type: 'expense', amount: formatInputMoney(amtToUse) });
            });

            compareBox.querySelector('#gmf-sim-to-transfer')?.addEventListener('click', () => {
                const amtToUse = st.mode === 'included' ? res.base : rawAmt;
                closeGmfCalculatorModal();
                window.openOmniModal({ type: 'transfer', amount: formatInputMoney(amtToUse) });
            });

            // Ruteador real contra tus cuentas líquidas y topes exentos del mes (350 / 65 UVT)
            try {
                if (rawAmt > 0 && typeof financeData !== 'undefined' && Array.isArray(financeData.customAccounts) && typeof window.getGmfAccountInfo === 'function') {
                    const isPriv = localStorage.getItem('myFinancesPrivacyMode') === 'true';
                    const escR = window.escapeHtml || ((s) => String(s ?? ''));
                    const refDt = (typeof currentDate !== 'undefined' && currentDate) ? currentDate : new Date();
                    const calMId = `${refDt.getFullYear()}-${String(refDt.getMonth() + 1).padStart(2, '0')}`;
                    const liveBals = (typeof currentBalances !== 'undefined' && currentBalances) ? currentBalances : {};
                    const amtEff = st.mode === 'included' ? res.base : rawAmt;

                    const evaluatedAccs = financeData.customAccounts
                        .filter(a => a && a.category === 'asset' && !a.isArchived && !String(a.id || '').startsWith('CxC_'))
                        .map(acc => {
                            const info = window.getGmfAccountInfo(acc);
                            const bal = round2(liveBals[acc.id] || 0);
                            const hasFunds = bal >= amtEff - 0.01;
                            const cleanName = typeof window.stripLeadingEmoji === 'function' ? window.stripLeadingEmoji(acc.name || acc.id) : String(acc.name || acc.id);
                            let taxToday = 0;
                            let ruleTag = 'Sin 4×1000';
                            if (info && info.applies) {
                                if (info.isExempt && info.monthlyCapCop > 0 && typeof window.getMonthlyGmfUsedOutflows === 'function') {
                                    const used = window.getMonthlyGmfUsedOutflows(acc.id, calMId);
                                    const remExempt = Math.max(0, round2(info.monthlyCapCop - used));
                                    const taxablePart = Math.max(0, round2(amtEff - remExempt));
                                    taxToday = taxablePart > 0 ? calculateGMF(taxablePart, 'add', { roundToPeso: st.roundToPeso, perThousand: 4 }).tax : 0;
                                    ruleTag = taxablePart <= 0
                                        ? `Exenta (${Number(info.capUvt) || 0} UVT · libre ${isPriv ? '$ ****' : formatCop(remExempt, 0)})`
                                        : `Excede tope libre por ${isPriv ? '$ ****' : formatCop(taxablePart, 0)}`;
                                } else {
                                    taxToday = calculateGMF(amtEff, 'add', { roundToPeso: st.roundToPeso, perThousand: 4 }).tax;
                                    ruleTag = 'Gravada 4×1000';
                                }
                            }
                            return { id: acc.id, name: cleanName, bal, hasFunds, taxToday: round2(taxToday), ruleTag };
                        })
                        .sort((a, b) => (a.hasFunds !== b.hasFunds ? (a.hasFunds ? -1 : 1) : (a.taxToday - b.taxToday || b.bal - a.bal)));

                    if (evaluatedAccs.length > 0) {
                        const topList = evaluatedAccs.slice(0, 4);
                        const bestAcc = topList[0];
                        const routerHtml = `
                            <div class="glass-sub-box" style="margin-top:9px; padding:11px; border-radius:14px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:7px;">
                                    <span style="font-size:0.625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.35px; color:var(--text-muted);">Ruteador con tus cuentas hoy</span>
                                    <small style="font-size:0.625rem; color:var(--text-muted);">GMF estimado al 4×1000</small>
                                </div>
                                <div style="display:flex; flex-direction:column; gap:6px;">
                                    ${topList.map((it, idx) => {
                                        const isBest = idx === 0 && it.hasFunds;
                                        const taxColor = it.taxToday <= 0 ? 'var(--sem-income, var(--positive))' : 'var(--sem-danger, var(--negative))';
                                        return `
                                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 9px; border-radius:10px; background:var(--surface-card, var(--bg-card)); border:1px solid ${isBest ? 'var(--accent)' : 'var(--border-color)'};">
                                                <div style="min-width:0; flex:1;">
                                                    <strong style="display:block; font-size:0.7344rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escR(it.name)}${isBest ? ' · Mejor ruta' : ''}</strong>
                                                    <small style="display:block; font-size:0.625rem; color:var(--text-muted);">${escR(it.ruleTag)}${!it.hasFunds ? ' · Saldo insuficiente' : ''}</small>
                                                </div>
                                                <strong class="privacy-sensitive" style="font-size:0.75rem; color:${taxColor}; white-space:nowrap;">${it.taxToday <= 0 ? '$ 0' : formatCop(it.taxToday, dec)}</strong>
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                                <div class="lumen-notice is-compact" role="note" style="margin-top:8px;">
                                    <svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                                    <div><b>Aviso referencial:</b> Calculado con los saldos y marcaciones de exención ingresados manualmente en Lumen. Verifica tu tope oficial con tu entidad.</div>
                                </div>
                            </div>
                        `;
                        compareBox.insertAdjacentHTML('beforeend', routerHtml);
                    }
                }
            } catch (_) {}
        };

        modalEl.classList.remove('hidden');
        renderGmfCalculatorUI();
    };

    document.addEventListener('click', (e) => {
        if (e.target.closest('#drawer-gmf-calc')) {
            e.preventDefault();
            e.stopPropagation();
            openGmfCalculatorModal();
        }
    }, true);

    if (typeof window.addEventListener === 'function') window.addEventListener('lumen:vault-locked', () => {
        const modalEl = document.getElementById('gmf-calculator-modal');
        if (modalEl) {
            modalEl._lastCopySummary = '';
            const inp = modalEl.querySelector('#gmf-sim-amount');
            if (inp) inp.value = '';
            ['#gmf-hero-main-val', '#gmf-hero-sub-renta', '#gmf-hero-base-val', '#gmf-hero-tax-val', '#gmf-hero-account-foot', '#gmf-sim-compare-box'].forEach((sel) => {
                const n = modalEl.querySelector(sel);
                if (n) n.innerHTML = '';
            });
            modalEl.classList.add('hidden');
        }
    });

    window.LumenCalc = Object.freeze({
        DEFAULT_CALC_OPTIONS,
        getCalcOptions,
        saveCalcOptions,
        normalizeGmfRoundingMode,
        resolveAccountGmfRoundToPeso,
        resolveCardAmortMethod,
        resolveCardUnassignedPaymentRule,
        resolveCreditInterestDayCount,
        resolveRevolvingFianzaMode,
        isOneInstallmentZeroInterest,
        getCardAmortLabel,
        toMonthlyRate,
        calculateAmortization,
        calculateGMF,
        syncProfileMenuSubtitle,
        renderCalcOptionsUI,
        openCalcOptionsView,
        openCalcOptionsModal: openCalcOptionsView,
        openGmfCalculatorModal,
        closeGmfCalculatorModal
    });
    window.openGmfCalculatorFlow = () => openGmfCalculatorModal();

    const init = () => {
        bindCalcOptionsViewOnce();
        syncProfileMenuSubtitle();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

// === EXTENSION V2.3.1.1-r6: AMORTIZACION EXACTA AL CENTAVO Y SETTLEMENT COMPLETO ===
(() => {
    'use strict';
    const r2 = (n) => Math.round(((Number(n) || 0) + Number.EPSILON) * 100) / 100;
    const toMR = (rate, rateType = 'monthly') => {
        const r = Number(rate) || 0;
        if (r <= 0) return 0;
        return rateType === 'annual' ? (Math.pow(1 + (r / 100), 1 / 12) - 1) : (r / 100);
    };

    const calculateAmortizationExact = (principal, periods, rate, rateType = 'monthly', method = 'french') => {
        const p = r2(Math.max(0, Number(principal) || 0));
        const n = Math.max(0, parseInt(periods, 10) || 0);
        const monthlyRate = toMR(rate, rateType);
        const resolvedMethod = method === 'german' ? 'german' : 'french';

        if (p <= 0 || n <= 0) {
            return { payment: 0, schedule: [], monthlyRate, totalInterest: 0, totalWithInterest: p };
        }

        const schedule = [];
        let balance = p;
        let totalInterest = 0;

        if (resolvedMethod === 'german') {
            const fixedPrincipal = r2(p / n);
            for (let i = 1; i <= n; i++) {
                const interest = r2(balance * monthlyRate);
                const principalPayment = i === n ? r2(balance) : Math.min(r2(balance), fixedPrincipal);
                const periodPayment = r2(principalPayment + interest);
                balance = Math.max(0, r2(balance - principalPayment));
                totalInterest = r2(totalInterest + interest);
                schedule.push({
                    period: i,
                    payment: periodPayment,
                    principal: principalPayment,
                    interest,
                    balance
                });
            }
            return {
                payment: schedule[0] ? schedule[0].payment : 0,
                schedule,
                monthlyRate,
                totalInterest,
                totalWithInterest: r2(p + totalInterest)
            };
        }

        const rawPay = monthlyRate > 0
            ? (p * (monthlyRate * Math.pow(1 + monthlyRate, n)) / (Math.pow(1 + monthlyRate, n) - 1))
            : (p / n);
        const basePayment = r2(rawPay);

        for (let i = 1; i <= n; i++) {
            const interest = r2(balance * monthlyRate);
            const principalPayment = i === n
                ? r2(balance)
                : Math.min(r2(balance), Math.max(0, r2(basePayment - interest)));
            const periodPayment = r2(principalPayment + interest);
            balance = Math.max(0, r2(balance - principalPayment));
            totalInterest = r2(totalInterest + interest);
            schedule.push({
                period: i,
                payment: periodPayment,
                principal: principalPayment,
                interest,
                balance
            });
        }

        return {
            payment: basePayment,
            schedule,
            monthlyRate,
            totalInterest,
            totalWithInterest: r2(p + totalInterest)
        };
    };

    const reconcileTotalToBuckets = ({
        typedTotal = 0,
        principal = 0,
        interest = 0,
        extraFees = 0,
        routeDiffTo = 'interest'
    } = {}) => {
        const target = Math.max(0, r2(typedTotal));
        const buckets = {
            principal: Math.max(0, r2(principal)),
            interest: Math.max(0, r2(interest)),
            extraFees: Math.max(0, r2(extraFees))
        };
        const orderMap = {
            interest: ['interest', 'extraFees', 'principal'],
            extraFees: ['extraFees', 'interest', 'principal'],
            principal: ['principal', 'interest', 'extraFees']
        };
        const order = orderMap[routeDiffTo] || orderMap.interest;
        const currentSum = r2(buckets.principal + buckets.interest + buckets.extraFees);
        const diff = r2(target - currentSum);

        if (diff >= 0) {
            buckets[order[0]] = r2(buckets[order[0]] + diff);
        } else {
            let remNeg = r2(-diff);
            for (let idx = 0; idx < order.length && remNeg > 0; idx++) {
                const key = order[idx];
                const take = Math.min(buckets[key], remNeg);
                buckets[key] = r2(buckets[key] - take);
                remNeg = r2(remNeg - take);
            }
        }

        return {
            principal: buckets.principal,
            interest: buckets.interest,
            extraFees: buckets.extraFees,
            total: r2(buckets.principal + buckets.interest + buckets.extraFees),
            diffApplied: diff
        };
    };

    const computePerInstallmentFianza = (totalFee, installments, paidInstallments = 0) => {
        const tot = Math.max(0, r2(totalFee));
        const inst = Math.max(1, parseInt(installments, 10) || 1);
        const paid = Math.max(0, Math.min(inst, Math.floor(Number(paidInstallments) || 0)));
        if (tot <= 0) {
            return { perInstallmentFee: 0, currentFee: 0, paidFeeSoFar: 0, remainingFeeTotal: 0 };
        }
        const unit = r2(tot / inst);
        const paidSoFar = paid >= inst ? tot : Math.min(tot, r2(unit * paid));
        const remTotal = Math.max(0, r2(tot - paidSoFar));
        const curFee = paid >= inst ? 0 : (paid === (inst - 1) ? remTotal : Math.min(remTotal, unit));
        return {
            perInstallmentFee: unit,
            currentFee: r2(curFee),
            paidFeeSoFar: r2(paidSoFar),
            remainingFeeTotal: r2(remTotal)
        };
    };

    if (window.LumenCalc) {
        window.LumenCalc = Object.freeze({
            ...window.LumenCalc,
            calculateAmortization: calculateAmortizationExact
        });
    }

    window.LumenSettlement = Object.freeze({
        ...(window.LumenSettlement || {}),
        reconcileTotalToBuckets,
        computePerInstallmentFianza
    });
})();
