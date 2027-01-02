// ============================================================
// JS/APP-TX-PACKS.JS — REDISEÑO 5S, REEMBOLSOS/SMS, PACKS A/B Y TIPS EN VIVO
// Propósito único: mejoras modulares de captura en #transaction-modal
// (Rediseño 5s, Fase 4 reembolsos/duplicados/extractor SMS, Pack A blindaje
// de transferencias/pendientes, Pack B captura en 3s y Fase 3 motor de tips).
// ============================================================

// FASE 4: REEMBOLSOS, DETECTOR DE DUPLICADOS Y EXTRACTOR SMS
// ============================================================
const openRefundHelpModal = () => {
    let modalEl = document.getElementById('refund-help-faq-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'refund-help-faq-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2650; align-items: center; justify-content: center; padding: 16px;';
        modalEl.innerHTML = `
            <div class="modal-content" style="width: 100%; max-width: 410px; max-height: 86dvh; overflow-y: auto; margin: auto; border-radius: 26px; padding: 20px 18px; box-shadow: 0 20px 45px rgba(0, 0, 0, 0.22); border: 1px solid var(--border-color); background: var(--modal-bg);">
                <div class="modal-header" style="margin-bottom: 12px;">
                    <h3 style="margin: 0; font-size: 1.0625rem; font-weight: 800; color: var(--text-main);">Preguntas frecuentes</h3>
                    <button type="button" id="close-refund-help-btn" class="mini-action-btn" style="color: var(--accent); font-weight: 700;">Cerrar</button>
                </div>

                <details class="changelog-accordion" open>
                    <summary><span>¿Para qué sirve marcar un ingreso como Reembolso / Devolución?</span><span>▾</span></summary>
                    <p style="font-size: 0.7188rem; color: var(--text-muted); margin-top: 8px; line-height: 1.48;">
                        Cuando una tienda te devuelve plata por una compra cancelada, recibes un <b>cashback</b> o te reintegran un cobro errado, ese dinero <b>no es un ingreso nuevo</b> sino la recuperación de un gasto previo. Activarlo mantiene reales tanto tus ingresos como tus gastos del mes.
                    </p>
                </details>

                <details class="changelog-accordion">
                    <summary><span>¿Cómo afecta mi presupuesto con un ejemplo práctico?</span><span>▾</span></summary>
                    <p style="font-size: 0.7188rem; color: var(--text-muted); margin-top: 8px; line-height: 1.48;">
                        Imagina que compraste ropa por <b>$ 200.000</b> en la categoría <b>Compras</b> y luego devolviste una prenda de <b>$ 80.000</b>. Al registrar los $ 80.000 activando este interruptor y eligiendo <b>Compras</b>:
                        <br>- Tu cuenta bancaria/tarjeta suma los <b>+$ 80.000</b> reales.
                        <br>- Tu gasto neto en <b>Compras</b> baja a <b>$ 120.000</b> y liberas esos $ 80.000 en tu presupuesto del mes.
                        <br>- Tus ingresos mensuales no se inflan artificialmente.
                    </p>
                </details>

                <details class="changelog-accordion">
                    <summary><span>¿Cómo impacta los topes de Renta DIAN (1.400 UVT)?</span><span>▾</span></summary>
                    <p style="font-size: 0.7188rem; color: var(--text-muted); margin-top: 8px; line-height: 1.48;">
                        Al marcarlo como reembolso, Lumen <b>no lo suma</b> al acumulado de <b>Ingresos Brutos</b> (1.400 UVT) para no distorsionar tu proyección tributaria. Sin embargo, si el dinero entró a una cuenta bancaria, seguirá contándose en <b>Consignaciones bancarias</b>, tal como suelen reportarlo los bancos a la DIAN.
                    </p>
                </details>

                <details class="changelog-accordion">
                    <summary><span>¿Qué pasa si no elijo ninguna categoría de gasto?</span><span>▾</span></summary>
                    <p style="font-size: 0.7188rem; color: var(--text-muted); margin-top: 8px; line-height: 1.48;">
                        Si dejas seleccionada la opción general, el movimiento se registrará como un ingreso normal y sí sumará a tus ingresos del mes. Para que compense el gasto y se excluya de ingresos, debes elegir la categoría de gasto correspondiente.
                    </p>
                </details>

                <details class="changelog-accordion" style="margin-bottom: 10px;">
                    <summary><span>¿Cuándo NO debo activar esta opción?</span><span>▾</span></summary>
                    <p style="font-size: 0.7188rem; color: var(--text-muted); margin-top: 8px; line-height: 1.48;">
                        Déjalo apagado cuando recibas salario, bonos, ventas, honorarios, rendimientos de CDT/bolsillos o cuando alguien te pague una deuda registrada en <b>Me debe</b> (para esos cobros usa una <b>Transferencia</b> desde la cuenta <i>Me debe</i> hacia tu banco).
                    </p>
                </details>

                <div style="background: rgba(245, 158, 11, 0.08); border-left: 3px solid #f59e0b; padding: 9px 11px; border-radius: 8px; font-size: 0.6562rem; color: var(--text-muted); line-height: 1.42;">
                    <b>AVISO:</b> Esta clasificación es una herramienta de control personal. <b>NO</b> reemplaza el criterio de un contador ni la información exógena oficial de la DIAN.
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl) modalEl.classList.add('hidden');
        });
        modalEl.querySelector('#close-refund-help-btn')?.addEventListener('click', () => {
            modalEl.classList.add('hidden');
        });
    }
    modalEl.classList.remove('hidden');
};

const syncRefundIncomeUI = () => {
    const txForm = document.getElementById('transaction-form');
    if (!txForm) return;

    let wrap = document.getElementById('tx-refund-income-box');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'tx-refund-income-box';
        wrap.className = 'glass-sub-box hidden';
        wrap.style.cssText = 'grid-column:1 / -1; width:100%; box-sizing:border-box; margin-bottom:12px; padding:11px 13px; border-color:color-mix(in srgb, var(--accent) 30%, var(--border-color));';
        const catAnchor = document.getElementById('trans-category')?.closest('.form-row, .form-group');
        if (catAnchor) catAnchor.insertAdjacentElement('afterend', wrap);
        else txForm.prepend(wrap);

        wrap.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; width:100%;">
                <div style="flex:1 1 auto; min-width:0;">
                    <div style="display:flex; align-items:center; gap:7px; margin-bottom:2px;">
                        <strong style="font-size:0.7812rem; line-height:1.25; color:var(--text-main);">Reembolso / Devolución</strong>
                        <button type="button" id="btn-refund-help-faq" class="mini-action-btn" aria-label="¿Cómo funcionan los reembolsos?" title="¿Cómo funciona?" style="width:24px; height:24px; min-height:24px; padding:0; border-radius:50%; font-size:0.75rem; font-weight:800; color:var(--accent); flex-shrink:0; display:inline-flex; align-items:center; justify-content:center;">?</button>
                    </div>
                    <small style="display:block; font-size:0.6562rem; line-height:1.35; color:var(--text-muted);">Compensa el gasto de su categoría y no infla tus ingresos</small>
                </div>
                <label class="switch" style="margin:0; flex-shrink:0;">
                    <input type="checkbox" id="tx-is-refund-check">
                    <span class="slider"></span>
                </label>
            </div>
            <div id="tx-refund-fields" class="hidden" style="margin-top:10px; padding-top:10px; border-top:1px dashed var(--border-color);">
                <div class="form-group" style="margin-bottom:0;">
                    <label style="font-size:0.6562rem;">Categoría de gasto a compensar</label>
                    <select id="tx-refund-category-select" aria-label="Categoría de gasto a compensar"></select>
                </div>
            </div>
        `;

        wrap.querySelector('#btn-refund-help-faq')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            openRefundHelpModal();
        });

        wrap.querySelector('#tx-is-refund-check')?.addEventListener('change', (e) => {
            document.getElementById('tx-refund-fields')?.classList.toggle('hidden', !e.target.checked);
        });
    }

    const curType = typeSelect?.value || 'expense';
    if (curType !== 'income') {
        wrap.classList.add('hidden');
        const chk = document.getElementById('tx-is-refund-check');
        if (chk) chk.checked = false;
        document.getElementById('tx-refund-fields')?.classList.add('hidden');
        return;
    }

    wrap.classList.remove('hidden');
    const sel = document.getElementById('tx-refund-category-select');
    if (sel) {
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const prevVal = sel.value;
        let opts = `<option value="">Solo ingreso general (sin descontar categoría)</option>`;
        const expCats = [...(financeData.categories?.expense || [])].filter(c => !c.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es'));
        expCats.forEach(cat => {
            const cLabel = esc(cleanCatName(cat.name));
            opts += `<option value="${escA(cat.name)}::General">${cLabel}</option>`;
            (cat.subcategories || []).filter(s => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es')).forEach(sub => {
                opts += `<option value="${escA(cat.name)}::${escA(sub.name)}">${cLabel} - ${esc(cleanCatName(sub.name))}</option>`;
            });
        });
        sel.innerHTML = opts;
        if (prevVal && Array.from(sel.options).some(o => o.value === prevVal)) sel.value = prevVal;
    }
};

const renderDuplicateTransactionAlert = () => {
    const anchor = document.getElementById('tx-unusual-expense-alert') || document.getElementById('tx-budget-variance-box');
    if (!anchor) return;

    let dupBox = document.getElementById('tx-duplicate-warning-box');
    if (!dupBox) {
        dupBox = document.createElement('div');
        dupBox.id = 'tx-duplicate-warning-box';
        dupBox.className = 'glass-sub-box hidden';
        dupBox.style.cssText = 'margin-bottom:10px; padding:9px 12px; border-color:color-mix(in srgb, var(--accent) 38%, transparent); background:var(--accent-soft); font-size:0.7188rem; line-height:1.38;';
        anchor.insertAdjacentElement('afterend', dupBox);
    }

    const txType = typeSelect?.value || 'expense';
    const accId = document.getElementById('account')?.value || '';
    const dateVal = document.getElementById('trans-date')?.value || '';
    const editId = document.getElementById('edit-id')?.value || null;
    const rawAmt = parseMoneyInput(document.getElementById('amount')?.value);
    const fxRate = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP')
        ? (typeof window.resolveActiveTxCurrencyRate === 'function' ? window.resolveActiveTxCurrencyRate(activeTxCurrency) : ((financeData.exchangeRates && financeData.exchangeRates[activeTxCurrency]) || (activeTxCurrency === 'USD' ? 4150 : 4420)))
        : 1;
    const amountCop = round2(rawAmt * fxRate);

    if (typeof findPossibleDuplicateTransaction !== 'function') {
        dupBox.classList.add('hidden');
        return;
    }

    const match = findPossibleDuplicateTransaction({
        type: txType,
        accountId: accId,
        amountCop,
        dateStr: dateVal,
        excludeTxId: editId
    });

    if (!match) {
        dupBox.classList.add('hidden');
        dupBox.innerHTML = '';
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    dupBox.classList.remove('hidden');
    dupBox.innerHTML = `
        <div style="display:flex; align-items:flex-start; gap:8px;">
            <span style="color:var(--accent); display:inline-flex; flex-shrink:0; margin-top:1px;">${renderIcon('info', 14)}</span>
            <div style="min-width:0;">
                <strong style="display:block; color:var(--accent); font-size:0.7188rem;">Posible movimiento duplicado hoy</strong>
                <span style="color:var(--text-muted); font-size:0.6875rem;">Ya registraste <b style="color:var(--text-main);">${esc(match.description)}</b> por <b style="color:var(--text-main);">${formatMoney(match.amount)}</b> (${esc(match.date)}).</span>
            </div>
        </div>
    `;
};

const renderSmsImporterUI = () => {
    const txForm = document.getElementById('transaction-form');
    if (!txForm) return;

    let wrap = document.getElementById('tx-sms-importer-wrap');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'tx-sms-importer-wrap';
        wrap.style.cssText = 'margin:0;';
        const heroCard = document.getElementById('tx-hero-amount-card');
        const scrollBody = document.getElementById('tx-form-scroll-body');
        if (heroCard) heroCard.insertAdjacentElement('beforebegin', wrap);
        else if (scrollBody) scrollBody.prepend(wrap);
        else txForm.prepend(wrap);

        wrap.innerHTML = `
            <div id="tx-sms-importer-panel" class="glass-sub-box hidden" style="padding:10px 12px; margin-bottom:10px;">
                <label style="font-size:0.625rem; margin-bottom:4px;">Pega el texto del SMS o alerta bancaria (100% local)</label>
                <textarea id="tx-sms-raw-input" rows="2" placeholder="Ej. Tu Banco: Compra por $ 48.500 en SUPERMERCADO CENTRAL el 25/11/2026" style="width:100%; font-size:max(16px, 1rem) !important; padding:8px 10px; border-radius:10px; border:1px solid var(--border-color); background:var(--card-bg); color:var(--text-main); resize:vertical;"></textarea>
                <div style="display:flex; justify-content:flex-end; gap:6px; margin-top:7px;">
                    <button type="button" id="btn-parse-sms-text" class="mini-action-btn" style="background:var(--accent-soft); color:var(--accent); border-color:var(--accent-border); font-weight:800; font-size:0.6875rem; padding:5px 11px;">
                        Extraer datos
                    </button>
                </div>
            </div>
        `;



        wrap.querySelector('#btn-parse-sms-text')?.addEventListener('click', () => {
            if (typeof parseBankNotificationText !== 'function') return;
            const raw = document.getElementById('tx-sms-raw-input')?.value || '';
            const parsed = parseBankNotificationText(raw);
            if (!parsed.amount && !parsed.merchant) {
                alert('No se detectó un monto ni comercio claro en el texto.');
                return;
            }

            if (typeSelect && parsed.inferredType && typeSelect.value !== parsed.inferredType && !typeSelect.disabled) {
                typeSelect.value = parsed.inferredType;
                typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
            }

            if (parsed.currency && parsed.currency !== 'COP') {
                const currBtn = document.querySelector(`#tx-currency-pills .pill-btn[data-curr="${parsed.currency}"]`);
                currBtn?.click();
            }

            if (parsed.amount > 0) {
                const amtInp = document.getElementById('amount');
                if (amtInp) {
                    amtInp.value = parsed.currency && parsed.currency !== 'COP'
                        ? formatNumberInput(parsed.amount, 2)
                        : formatNumberInput(parsed.amount);
                    amtInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }

            if (parsed.merchant) {
                const cleanSmsMerch = typeof sanitizeMerchantName === 'function'
                    ? sanitizeMerchantName(parsed.merchant)
                    : String(parsed.merchant).trim().slice(0, 60);
                const merchInp = document.getElementById('trans-merchant');
                if (merchInp && cleanSmsMerch) {
                    merchInp.value = cleanSmsMerch;
                    merchInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
                const descInp = document.getElementById('description');
                if (descInp) {
                    descInp.value = cleanSmsMerch || parsed.merchant;
                    descInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }

            if (parsed.accountHint) {
                const accSel = document.getElementById('account');
                if (accSel) {
                    const found = Array.from(accSel.options).find(o => o.textContent.toLowerCase().includes(parsed.accountHint.toLowerCase()));
                    if (found) {
                        accSel.value = found.value;
                        accSel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            }

            if (parsed.dateStr) {
                const dateInp = document.getElementById('trans-date');
                if (dateInp) {
                    dateInp.value = parsed.dateStr;
                    dateInp.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }

            const rawSmsEl = document.getElementById('tx-sms-raw-input');
            if (rawSmsEl) rawSmsEl.value = '';
            hasUnsavedChanges = true;
            renderDuplicateTransactionAlert();
            document.getElementById('tx-sms-importer-panel')?.classList.add('hidden');
        });
    }

    wrap.setAttribute('data-min-mode', 'expert');
    const allowSms = typeof window.isTxModalFeatureEnabled === 'function' ? window.isTxModalFeatureEnabled('smsImporter') : (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tx_sms_importer'));
    const isEdit = !!(document.getElementById('edit-id')?.value);
    const curType = typeSelect?.value || 'expense';
    const hideSms = !allowSms || isEdit || curType === 'transfer';
    wrap.classList.toggle('hidden', hideSms);
    if (hideSms) {
        document.getElementById('tx-sms-importer-panel')?.classList.add('hidden');
        document.getElementById('btn-toggle-sms-importer')?.classList.remove('is-open');
    }
};

['amount', 'account', 'type', 'trans-date'].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener('input', renderDuplicateTransactionAlert);
    el?.addEventListener('change', renderDuplicateTransactionAlert);
});
document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => setTimeout(renderDuplicateTransactionAlert, 30));
});
typeSelect?.addEventListener('change', () => {
    syncRefundIncomeUI();
    renderSmsImporterUI();
    renderDuplicateTransactionAlert();
});
window.refreshTxSmsImporterUI = renderSmsImporterUI;
document.addEventListener('lumen:tx-modal-open', () => {
    syncRefundIncomeUI();
    renderSmsImporterUI();
    renderDuplicateTransactionAlert();
});
// ============================================================
// PACK A: BLINDAJE TRANSFERENCIAS (⇄), PENDIENTE Y AVANCES
// ============================================================
(() => {
    const txModal = document.getElementById('transaction-modal');
    const typeSel = document.getElementById('type');
    const accSel = document.getElementById('account');
    const toAccSel = document.getElementById('to-account');
    const swapBtn = document.getElementById('btn-swap-transfer-accounts');
    const dateInp = document.getElementById('trans-date');
    const statusInp = document.getElementById('trans-status');
    const pendingChk = document.getElementById('tx-status-pending-check');
    const pendingRow = document.getElementById('tx-pending-toggle-row');
    const pendingSub = document.getElementById('tx-pending-toggle-sub');
    const datePill = document.getElementById('tx-datetime-pill');
    const datePillLbl = document.getElementById('tx-datetime-pill-label');

    let userTouchedPending = false;
    let autoSuggestedPending = false;

    const getTodayIsoLocal = () => (typeof toLocalIsoDateStr === 'function'
        ? toLocalIsoDateStr(new Date())
        : new Date().toLocaleDateString('en-CA'));

    // 1. Garantizar Origen !== Destino en Transferencias y sincronizar botón ⇄
    const ensureDistinctTransferAccounts = () => {
        const isTransfer = (typeSel?.value || 'expense') === 'transfer';
        if (swapBtn) {
            swapBtn.classList.toggle('hidden', !isTransfer);
        }
        if (!isTransfer || !accSel || !toAccSel) return;

        const editId = document.getElementById('edit-id')?.value || '';
        const fromVal = String(accSel.value || '');
        const toVal = String(toAccSel.value || '');

        if (!editId && fromVal && toVal && fromVal === toVal) {
            toAccSel.value = '';
            toAccSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
    };

    swapBtn?.addEventListener('click', (e) => {
        e.preventDefault();
        if (!accSel || !toAccSel || (typeSel?.value || '') !== 'transfer') return;
        const curFrom = String(accSel.value || '');
        const curTo = String(toAccSel.value || '');
        if (!curFrom || !curTo || curFrom === curTo) return;

        const canPutToInFrom = Array.from(accSel.options).some(o => String(o.value) === curTo);
        const canPutFromInTo = Array.from(toAccSel.options).some(o => String(o.value) === curFrom);
        if (!canPutToInFrom || !canPutFromInTo) {
            alert('Una de las cuentas seleccionadas no admite invertir el sentido de la transferencia.');
            return;
        }

        accSel.value = curTo;
        toAccSel.value = curFrom;
        accSel.dispatchEvent(new Event('change', { bubbles: true }));
        toAccSel.dispatchEvent(new Event('change', { bubbles: true }));
        if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
    });

    typeSel?.addEventListener('change', () => setTimeout(ensureDistinctTransferAccounts, 15));
    accSel?.addEventListener('change', () => setTimeout(ensureDistinctTransferAccounts, 15));

    // 2. Sincronizar estado Pendiente (#trans-status) y auto-sugerencia en fecha futura
    const syncPendingPillSuffix = () => {
        if (!datePill || !datePillLbl || !statusInp) return;
        const isPend = statusInp.value === 'pending';
        datePill.classList.toggle('is-pending-state', isPend);
        const baseTxt = String(datePillLbl.textContent || '').replace(/\s*·\s*Pendiente$/i, '').trim();
        datePillLbl.textContent = isPend && baseTxt ? `${baseTxt} · Pendiente` : baseTxt;
    };

    const syncPendingUIFromStatus = () => {
        if (!statusInp || !pendingChk) return;
        const isPend = statusInp.value === 'pending';
        pendingChk.checked = isPend;
        pendingRow?.classList.toggle('is-active', isPend);
        if (pendingSub) {
            pendingSub.textContent = isPend
                ? 'Quedará programado sin afectar tu saldo real hasta confirmarlo'
                : 'No descuenta saldo hoy; queda por confirmar';
        }
        setTimeout(syncPendingPillSuffix, 15);
    };

    pendingChk?.addEventListener('change', () => {
        userTouchedPending = true;
        autoSuggestedPending = false;
        if (statusInp) {
            statusInp.value = pendingChk.checked ? 'pending' : 'closed';
        }
        syncPendingUIFromStatus();
        if (typeof renderTransactionGmfPreview === 'function') renderTransactionGmfPreview();
    });

    dateInp?.addEventListener('change', () => {
        const editId = document.getElementById('edit-id')?.value || '';
        const dateVal = dateInp.value || '';
        const todayIso = getTodayIsoLocal();
        const allowPending = typeof window.isTxModalFeatureEnabled === 'function' ? window.isTxModalFeatureEnabled('pendingToggle') : (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tx_pending'));

        if (allowPending && !editId && !userTouchedPending && /^\d{4}-\d{2}-\d{2}$/.test(dateVal)) {
            if (dateVal > todayIso && statusInp?.value !== 'pending') {
                statusInp.value = 'pending';
                autoSuggestedPending = true;
                document.getElementById('tx-drawer-datetime')?.classList.add('is-open');
                datePill?.setAttribute('aria-expanded', 'true');
            } else if (dateVal <= todayIso && autoSuggestedPending && statusInp?.value === 'pending') {
                statusInp.value = 'closed';
                autoSuggestedPending = false;
            }
        }
        syncPendingUIFromStatus();
        if (typeof renderTransactionGmfPreview === 'function') renderTransactionGmfPreview();
    });

    document.getElementById('trans-time')?.addEventListener('change', () => setTimeout(syncPendingPillSuffix, 20));
    document.getElementById('duplicate-tx-btn')?.addEventListener('click', () => {
        userTouchedPending = false;
        autoSuggestedPending = false;
        setTimeout(syncPendingUIFromStatus, 20);
    });

    document.addEventListener('lumen:tx-modal-close', () => { if (toAccSel) toAccSel.value = ''; });

    document.addEventListener('lumen:tx-modal-open', () => {
        userTouchedPending = false;
        autoSuggestedPending = false;
        ensureDistinctTransferAccounts();
        syncPendingUIFromStatus();
    });

    // 3. Mostrar badge de cuotas en Avances diferidos dentro de Movimientos del Mes
    if (typeof window.renderTransactionHistory === 'function' && !window.renderTransactionHistory._advanceQuotaPatched) {
        const _origRenderTxHistory = window.renderTransactionHistory;
        const wrappedRenderHistory = function (...args) {
            const res = _origRenderTxHistory.apply(this, args);
            const listEl = document.getElementById('transaction-list');
            if (!listEl || typeof financeData === 'undefined') return res;

            listEl.querySelectorAll('.history-item[data-action="edit-tx"][data-id]').forEach(li => {
                const txId = li.getAttribute('data-id');
                if (!txId || String(txId).startsWith('v_')) return;
                const t = (financeData.transactions || []).find(x => String(x.id) === String(txId));
                if (!t || t.type !== 'transfer' || t.isBridgeCredit || String(t.toAccount || '').startsWith('CxC_')) return;
                const inst = parseInt(t.installments, 10) || 1;
                if (!t.isCardAdvance && inst <= 1) return;
                if (inst <= 1) return;

                const infoCol = li.querySelector('.history-info');
                if (!infoCol || infoCol.querySelector('.tx-advance-quota-badge')) return;
                if (/Cuotas:\s*\d+\s*\/\s*\d+/i.test(infoCol.textContent || '')) return;

                const paid = Math.min(inst, Math.max(0, parseInt(t.paidInstallments, 10) || 0));
                const badge = document.createElement('small');
                badge.className = 'tx-advance-quota-badge';
                badge.style.cssText = 'display:inline-flex; align-items:center; gap:4px; font-size:0.625rem; font-weight:800; color:#007aff; background:rgba(0, 122, 255, 0.10); padding:2px 7px; border-radius:99px; width:fit-content; margin-top:2px;';
                badge.textContent = (t.wasClosedByExtra && paid >= inst)
                    ? `Avance saldado (${inst}c)`
                    : `Avance · Cuotas: ${paid}/${inst}`;
                infoCol.appendChild(badge);
            });
            return res;
        };
        wrappedRenderHistory._advanceQuotaPatched = true;
        window.renderTransactionHistory = wrappedRenderHistory;
    }
})();
// ============================================================
// PACK B: VELOCIDAD DE CAPTURA («REGISTRO EN 3 SEGUNDOS»)
// 1. Guardar y otro (+ Otro)  2. Chips descripciones frecuentes
// 3. Atajos Hoy/Ayer/Mañana   4. +10% Servicio en calculadora
// ============================================================
(() => {
    const txModal = document.getElementById('transaction-modal');
    const txForm = document.getElementById('transaction-form');
    const typeSel = document.getElementById('type');
    const descInp = document.getElementById('description');
    const freqWrap = document.getElementById('tx-freq-desc-chips');
    const dateInp = document.getElementById('trans-date');
    const quickDateWrap = document.getElementById('tx-quick-date-pills');
    const tip10Btn = document.getElementById('btn-calc-tip10');
    const calcPanel = document.getElementById('tx-calculator-panel');

    const getLocalIsoWithOffset = (dayOffset = 0) => {
        const now = new Date();
        const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, 12, 0, 0);
        return typeof toLocalIsoDateStr === 'function'
            ? toLocalIsoDateStr(dt)
            : dt.toLocaleDateString('en-CA');
    };

    // --- 1. ATAJOS HOY · AYER · MAÑANA EN CAJÓN DE FECHA ---
    const syncQuickDatePills = () => {
        if (!quickDateWrap || !dateInp) return;
        const curVal = String(dateInp.value || '').trim();
        const mapIso = {
            '0': getLocalIsoWithOffset(0),
            '-1': getLocalIsoWithOffset(-1),
            '1': getLocalIsoWithOffset(1)
        };
        quickDateWrap.querySelectorAll('.tx-quick-date-btn[data-day-offset]').forEach(btn => {
            const off = btn.getAttribute('data-day-offset');
            if (off === '1') btn.setAttribute('data-min-mode', 'intermediate');
            btn.classList.toggle('active', Boolean(curVal && mapIso[off] === curVal));
        });
    };

    quickDateWrap?.addEventListener('click', (ev) => {
        const btn = ev.target.closest('.tx-quick-date-btn[data-day-offset]');
        if (!btn || !dateInp) return;
        ev.preventDefault();
        const offset = parseInt(btn.getAttribute('data-day-offset'), 10) || 0;
        const nextIso = getLocalIsoWithOffset(offset);
        if (dateInp.value !== nextIso) {
            dateInp.value = nextIso;
            dateInp.dispatchEvent(new Event('input', { bubbles: true }));
            dateInp.dispatchEvent(new Event('change', { bubbles: true }));
            if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
        }
        syncQuickDatePills();
    });

    dateInp?.addEventListener('change', syncQuickDatePills);
    dateInp?.addEventListener('input', syncQuickDatePills);

    // --- 2. BOTÓN +10% SERVICIO VOLUNTARIO EN CALCULADORA ---
    const syncCalcTip10State = () => {
        if (!tip10Btn) return;
        const expr = typeof calcExpression === 'string' ? calcExpression : '';
        tip10Btn.classList.toggle('is-active', /\+10%$/.test(expr));
    };

    tip10Btn?.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof evaluateCalculatorExpression !== 'function' || typeof updateCalculatorDisplay !== 'function') return;

        if (!calcExpression && activeCalcInput) {
            const seedAmt = parseMoneyInput(activeCalcInput.value);
            if (seedAmt > 0) {
                calcExpression = formatNumberInput(seedAmt).replace(/\./g, '');
            }
        }
        if (!calcExpression) return;

        if (/\+10%$/.test(calcExpression)) {
            calcExpression = calcExpression.slice(0, -4);
            updateCalculatorDisplay();
            syncCalcTip10State();
            return;
        }

        const cleanedExpr = String(calcExpression).replace(/[+\-×÷,]+$/, '');
        const evalRes = evaluateCalculatorExpression(cleanedExpr);
        if (!evalRes.valid || evalRes.value <= 0) return;

        const baseStr = formatNumberInput(evalRes.value).replace(/\./g, '');
        calcExpression = `${baseStr}+10%`;
        updateCalculatorDisplay();
        syncCalcTip10State();
    });

    calcPanel?.addEventListener('click', () => setTimeout(syncCalcTip10State, 0));
    document.getElementById('toggle-tx-calc-btn')?.addEventListener('click', () => setTimeout(syncCalcTip10State, 10));
    document.getElementById('toggle-shared-calc-btn')?.addEventListener('click', () => setTimeout(syncCalcTip10State, 10));

    // --- 3. CHIPS DE CONCEPTOS FRECUENTES BAJO DESCRIPCIÓN ---
    const SYSTEM_DESC_RE = /^(recurrente:\s*|demo\s*[\u00b7\u2022:\-]|saldo inicial|ajuste\b|reconcil|conciliaci[oó]n|redondeo|ahorro de monedas|4x1000|intereses\s*\(|comisi[oó]n avance|cuota de manejo|venta activo:|gasto activo:)/i;

    const getFrequentDescriptions = (targetType) => {
        if (typeof financeData === 'undefined' || !Array.isArray(financeData.transactions)) return [];
        const stats = new Map();

        const acClearedAt = Number(financeData?.preferences?.autocompleteClearedAt || 0);
        financeData.transactions.forEach(t => {
            if (!t || t.acMuted || t.isDeleted || t.isAdjustment || t.isGmfTax || t.isAccountMgmtFee || t.isInterestCharge || t.linkedToTransfer || t.parentId) return;
            if (acClearedAt > 0 && Number(t.id || 0) > 0 && Number(t.id) <= acClearedAt) return;
            if (t.type !== targetType) return;

            let clean = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(t.description || '') : String(t.description || '');
            clean = clean
                .replace(/\s*\[[\d.,]+\s*[A-Z]{3}\]\s*$/i, '')
                .replace(/\s*\(\+Fianza[^)]*\)\s*$/i, '')
                .replace(/\s*\(\d+\/\d+\)\s*$/, '')
                .trim();

            if (clean.length < 2 || clean.length > 34 || SYSTEM_DESC_RE.test(clean)) return;

            const key = clean.toLowerCase();
            const ts = Number(t.id) || 0;
            let entry = stats.get(key);
            if (!entry) {
                entry = { label: clean, count: 0, lastId: 0, catCounts: new Map() };
                stats.set(key, entry);
            }
            entry.count += 1;
            if (ts >= entry.lastId) {
                entry.lastId = ts;
                entry.label = clean;
            }
            if (targetType !== 'transfer' && t.category) {
                const catKey = `${t.category}::${t.subcategory || 'General'}`;
                entry.catCounts.set(catKey, (entry.catCounts.get(catKey) || 0) + 1);
            }
        });

        return Array.from(stats.values())
            .sort((a, b) => (b.count - a.count) || (b.lastId - a.lastId))
            .slice(0, 5)
            .map(item => {
                let bestCat = '';
                let bestCnt = 0;
                item.catCounts.forEach((cnt, cKey) => {
                    if (cnt > bestCnt) {
                        bestCnt = cnt;
                        bestCat = cKey;
                    }
                });
                return { label: item.label, bestCat };
            });
    };

    const renderFrequentDescChips = () => {
        if (!freqWrap || !descInp) return;
        const editId = document.getElementById('edit-id')?.value || '';
        const hasText = descInp.value.trim().length > 0;

        if (editId || hasText || financeData?.preferences?.autocompleteEnabled === false) {
            freqWrap.classList.add('hidden');
            return;
        }

        const curType = typeSel?.value || 'expense';
        const items = getFrequentDescriptions(curType);
        if (items.length === 0) {
            freqWrap.classList.add('hidden');
            freqWrap.innerHTML = '';
            return;
        }

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        freqWrap.innerHTML = items.map(it =>
            `<button type="button" class="tx-freq-desc-chip" data-freq-desc="${escA(it.label)}" data-freq-cat="${escA(it.bestCat || '')}">${esc(it.label)}</button>`
        ).join('');
        freqWrap.classList.remove('hidden');
    };

    freqWrap?.addEventListener('click', (ev) => {
        const chip = ev.target.closest('.tx-freq-desc-chip[data-freq-desc]');
        if (!chip || !descInp) return;
        ev.preventDefault();

        const chosenDesc = chip.getAttribute('data-freq-desc') || '';
        const fallbackCat = chip.getAttribute('data-freq-cat') || '';
        if (!chosenDesc) return;

        descInp.value = chosenDesc;
        freqWrap.classList.add('hidden');
        descInp.dispatchEvent(new Event('input', { bubbles: true }));
        descInp.dispatchEvent(new Event('change', { bubbles: true }));

        // Si el predictor no asignó categoría y el usuario no había fijado una manualmente, usar la histórica
        const curType = typeSel?.value || 'expense';
        const catSel = document.getElementById('trans-category');
        const manualLocked = typeof txManualCategory !== 'undefined' && Boolean(txManualCategory);
        if (curType !== 'transfer' && fallbackCat && catSel && !catSel.value && !manualLocked) {
            if (Array.from(catSel.options).some(o => o.value === fallbackCat)) {
                catSel.value = fallbackCat;
                catSel.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
        const amtInp = document.getElementById('amount');
        if (amtInp && parseMoneyInput(amtInp.value) <= 0) {
            amtInp.focus();
        }
    });

    descInp?.addEventListener('input', renderFrequentDescChips);
    typeSel?.addEventListener('change', () => setTimeout(renderFrequentDescChips, 20));
    document.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-apply-tpl], #btn-tx-quick-payroll, #btn-tx-advance-payroll, #btn-parse-sms-text')) {
            setTimeout(renderFrequentDescChips, 25);
        }
    });

    // --- 4. BOTÓN «+ OTRO» (GUARDAR Y REGISTRAR OTRO EN RÁFAGA) ---
    const syncSaveAndAnotherBtn = (isEditMode = false) => {
        if (!txForm) return;
        const submitBtn = txForm.querySelector('button[type="submit"]');
        if (!submitBtn) return;

        let primaryRow = document.getElementById('tx-primary-submit-row');
        let anotherBtn = document.getElementById('btn-save-and-another');

        if (!primaryRow) {
            primaryRow = document.createElement('div');
            primaryRow.id = 'tx-primary-submit-row';
            primaryRow.className = 'tx-primary-submit-row';
            const parent = submitBtn.parentElement || txForm;
            parent.insertBefore(primaryRow, submitBtn);

            anotherBtn = document.createElement('button');
            anotherBtn.type = 'button';
            anotherBtn.id = 'btn-save-and-another';
            anotherBtn.className = 'btn btn-secondary tx-save-another-btn';
            anotherBtn.title = 'Guardar este movimiento y registrar otro seguido';
            anotherBtn.innerHTML = `
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                <span>Otro</span>
            `;
            primaryRow.appendChild(anotherBtn);
            primaryRow.appendChild(submitBtn);

            anotherBtn.addEventListener('click', (ev) => {
                ev.preventDefault();
                if (typeof txForm.reportValidity === 'function' && !txForm.reportValidity()) return;

                const savedType = typeSel?.value || 'expense';
                const rawAcc = document.getElementById('account')?.value || '';
                const savedToAcc = document.getElementById('to-account')?.value || '';
                const savedDate = dateInp?.value || '';
                const savedTime = document.getElementById('trans-time')?.value || '';
                const savedStatus = document.getElementById('trans-status')?.value || 'closed';
                const savedCurr = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency) ? activeTxCurrency : 'COP';
                const savedCustomFx = String(document.getElementById('tx-custom-fx-rate')?.value || '').trim();
                const wasSharedTripOn = !!document.getElementById('tx-is-shared-check')?.checked;
                const savedTripPayer = document.getElementById('tx-hidden-payer')?.value || 'me';
                const isCompanionAcc = rawAcc === 'CxC_Gastos_Acompanante';

                if (txModal) txModal.classList.add('tx-burst-reopen');

                if (typeof txForm.requestSubmit === 'function') {
                    txForm.requestSubmit(submitBtn);
                } else {
                    txForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
                }

                // Si la validación detuvo el guardado, el modal sigue abierto: salir sin tocar campos
                if (!txModal || !txModal.classList.contains('hidden') || typeof window.openOmniModal !== 'function') {
                    txModal?.classList.remove('tx-burst-reopen');
                    return;
                }

                // Reapertura síncrona en el mismo fotograma (0 ms = cero parpadeo)
                window.openOmniModal({
                    mode: 'create',
                    type: savedType,
                    account: isCompanionAcc ? '' : rawAcc,
                    toAccount: savedType === 'transfer' ? savedToAcc : '',
                    status: savedStatus
                });

                if (dateInp && savedDate) dateInp.value = savedDate;
                const timeEl = document.getElementById('trans-time');
                if (timeEl && savedTime) timeEl.value = savedTime;

                const accEl = document.getElementById('account');
                if (accEl && !isCompanionAcc && rawAcc) {
                    accEl.value = rawAcc;
                    accEl.dispatchEvent(new Event('change', { bubbles: true }));
                }
                const toEl = document.getElementById('to-account');
                if (savedType === 'transfer' && toEl && savedToAcc) {
                    toEl.value = savedToAcc;
                    toEl.dispatchEvent(new Event('change', { bubbles: true }));
                }
                if (dateInp) {
                    dateInp.dispatchEvent(new Event('change', { bubbles: true }));
                }

                const statusEl = document.getElementById('trans-status');
                const pendChk = document.getElementById('tx-status-pending-check');
                if (statusEl && statusEl.value !== savedStatus) {
                    statusEl.value = savedStatus;
                    if (pendChk) {
                        pendChk.checked = (savedStatus === 'pending');
                        pendChk.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }

                if (savedCurr !== 'COP') {
                    if (typeof window.setActiveTxCurrency === 'function') {
                        window.setActiveTxCurrency(savedCurr, { preserveAmount: false, clearOnSwitch: false });
                    } else {
                        document.querySelector(`#tx-currency-pills .pill-btn[data-curr="${savedCurr}"]`)?.click();
                    }
                    const fxInpBurst = document.getElementById('tx-custom-fx-rate');
                    if (fxInpBurst && savedCustomFx) {
                        fxInpBurst.value = savedCustomFx;
                        fxInpBurst.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                }

                if (wasSharedTripOn) {
                    const tripChk = document.getElementById('tx-is-shared-check');
                    if (tripChk && !tripChk.checked) {
                        tripChk.checked = true;
                        tripChk.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    if (savedTripPayer === 'companion') {
                        document.querySelector('[data-trip-payer="companion"]')?.click();
                    }
                }

                const scrollBody = document.getElementById('tx-form-scroll-body');
                if (scrollBody) scrollBody.scrollTop = 0;
                if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = false;
                setTimeout(() => { txModal?.classList.remove('tx-burst-reopen'); }, 55);

                syncQuickDatePills();
                renderFrequentDescChips();
                document.getElementById('amount')?.focus();

                const oldToast = document.getElementById('tx-burst-saved-toast');
                if (oldToast) oldToast.remove();
                const toast = document.createElement('div');
                toast.id = 'tx-burst-saved-toast';
                toast.className = 'sw-toast';
                toast.style.gap = '7px';
                toast.innerHTML = `${typeof renderIcon === 'function' ? renderIcon('check', 15) : '✓'}<span>Guardado · Listo para el siguiente</span>`;
                document.body.appendChild(toast);
                setTimeout(() => toast.remove(), 1900);

                requestAnimationFrame(() => {
                    requestAnimationFrame(() => txModal.classList.remove('tx-burst-reopen'));
                });
            });
        }

        const isLocked = Boolean(typeSel?.disabled);
        const hideAnother = Boolean(isEditMode || isLocked);
        if (anotherBtn) {
            anotherBtn.classList.toggle('hidden', hideAnother);
            anotherBtn.style.display = hideAnother ? 'none' : 'inline-flex';
        }
        submitBtn.style.flex = hideAnother ? '1 1 100%' : '1 1 auto';
        submitBtn.style.width = hideAnother ? '100%' : 'auto';
    };

    if (typeof window.syncTxModalActionButtons === 'function' && !window.syncTxModalActionButtons._packBWrapped) {
        const _origSyncBtns = window.syncTxModalActionButtons;
        const wrappedSyncBtns = function (isEditMode = false) {
            const res = _origSyncBtns.apply(this, arguments);
            syncSaveAndAnotherBtn(isEditMode);
            return res;
        };
        wrappedSyncBtns._packBWrapped = true;
        window.syncTxModalActionButtons = wrappedSyncBtns;
    }

    document.addEventListener('lumen:tx-modal-open', () => {
        const isEdit = Boolean(document.getElementById('edit-id')?.value);
        syncSaveAndAnotherBtn(isEdit);
        syncQuickDatePills();
        renderFrequentDescChips();
        syncCalcTip10State();
    });
})();
// ============================================================
// FASE 3: RENDERIZADOR UNIFICADO DE TIPS EN VIVO + MOTOR ASESOR EN #transaction-modal
// (Seguro CSP/Anti-XSS, .privacy-sensitive, tope máx. 2 tips y purga en bóveda)
// ============================================================
(() => {
    const SPARKLE_ICON = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`;
    let txLiveTipsDebounceTimer = null;

    const isVaultClosedNow = () => Boolean(
        window.LumenSecurity?.isVaultLocked?.() ||
        document.body?.classList?.contains('app-locked')
    );

    const escTxt = (v) => (typeof window.escapeHtml === 'function'
        ? window.escapeHtml(v)
        : String(v ?? '').replace(/[&<>"'`]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[ch])));

    const escAttrVal = (v) => (typeof window.escapeAttr === 'function'
        ? window.escapeAttr(v)
        : escTxt(v).replace(/[\r\n]/g, ' '));

    const fmtMoneySensitive = (val, compact = false) => {
        const raw = compact ? formatCompact(val) : formatMoney(val);
        return `<span class="privacy-sensitive">${escTxt(raw)}</span>`;
    };

    window.renderLumiPartsHtml = (parts) => {
        if (!Array.isArray(parts)) return '';
        return parts.map(p => {
            if (!p) return '';
            if (p.t === 'money') return fmtMoneySensitive(p.v, Boolean(p.compact));
            if (p.t === 'strong') return `<strong>${escTxt(p.v)}</strong>`;
            return escTxt(p.v);
        }).join('');
    };

    window.renderLiveTipsInto = (containerEl, evalResult) => {
        if (!containerEl) return 0;
        if (isVaultClosedNow() || !evalResult || evalResult.status !== 'ok' || !Array.isArray(evalResult.tips) || evalResult.tips.length === 0) {
            if (containerEl.innerHTML !== '') containerEl.innerHTML = '';
            delete containerEl.dataset.lumiTipsSig;
            return 0;
        }

        const privFlag = localStorage.getItem('myFinancesPrivacyMode') === 'true' ? '1' : '0';
        const sig = `${privFlag}|${evalResult.tips.map(t => `${t.id}:${t.tone}:${t.badge}:${t.titleText}:${t.bodyText}:${t.action?.cmd || ''}`).join('||')}`;
        if (containerEl.dataset.lumiTipsSig === sig && containerEl.childElementCount === evalResult.tips.length) {
            return evalResult.tips.length;
        }
        containerEl.dataset.lumiTipsSig = sig;

        containerEl.innerHTML = evalResult.tips.map(tip => {
            const toneClass = tip.tone === 'danger'
                ? 'is-danger'
                : (tip.tone === 'warn' ? 'is-warn' : (tip.tone === 'good' ? 'is-good' : 'is-info'));
            const iconHtml = typeof renderIcon === 'function' ? renderIcon(tip.icon || 'info', 13) : SPARKLE_ICON;
            const titleHtml = window.renderLumiPartsHtml(tip.titleParts);
            const bodyHtml = window.renderLumiPartsHtml(tip.bodyParts);

            const pillsHtml = (Array.isArray(tip.pills) && tip.pills.length > 0)
                ? `<div class="lumi-smart-tip-pills">${tip.pills.map(pl => {
                    const valHtml = pl.isMoney ? fmtMoneySensitive(pl.value, Boolean(pl.compact)) : escTxt(pl.value);
                    return `<span class="lumi-smart-tip-pill">${escTxt(pl.label)}: <b>${valHtml}</b></span>`;
                }).join('')}</div>`
                : '';

            let actionHtml = '';
            if (tip.action && tip.action.cmd && tip.action.label) {
                const actIcon = typeof renderIcon === 'function' ? renderIcon(tip.action.icon || tip.icon || 'card', 12) : '';
                actionHtml = `
                    <div class="lumi-smart-tip-actions">
                        <button type="button" class="lumi-smart-tip-action-btn" data-lumen-cmd="${escAttrVal(tip.action.cmd)}" data-lumen-args="${escAttrVal(JSON.stringify(tip.action.args || []))}">
                            ${actIcon}<span>${escTxt(tip.action.label)}</span>
                        </button>
                    </div>`;
            }

            return `
                <div class="lumi-smart-tip ${toneClass}" data-live-tip-axis="${escAttrVal(tip.axis || '')}">
                    <div class="lumi-smart-tip-head">
                        <span class="lumi-smart-tip-title">${iconHtml}<span>${titleHtml}</span></span>
                        ${tip.badge ? `<span class="lumi-smart-tip-badge">${escTxt(tip.badge)}</span>` : ''}
                    </div>
                    <div class="lumi-smart-tip-body">${bodyHtml}</div>
                    ${pillsHtml}
                    ${actionHtml}
                </div>`;
        }).join('');

        return evalResult.tips.length;
    };

    window.selectTxAccountFromTip = (targetAccountId) => {
        if (isVaultClosedNow() || !targetAccountId) return false;
        const accSel = document.getElementById('account');
        if (!accSel) return false;
        const match = Array.from(accSel.options).some(o => String(o.value) === String(targetAccountId));
        if (!match) return false;
        if (typeof tripUserOverrodeAccount !== 'undefined') tripUserOverrodeAccount = true;
        accSel.value = String(targetAccountId);
        accSel.dispatchEvent(new Event('change', { bubbles: true }));
        window.scheduleTxLiveTipsUpdate?.(true);
        return true;
    };

    const ensureTxLiveTipsContainer = () => {
        let el = document.getElementById('tx-live-tips-container');
        if (el) return el;
        const quincenaBox = document.getElementById('lumi-quincena-tip-tx');
        if (!quincenaBox || !quincenaBox.parentElement) return null;
        el = document.createElement('div');
        el.id = 'tx-live-tips-container';
        el.className = 'lumi-live-tips-stack';
        el.setAttribute('aria-live', 'polite');
        quincenaBox.insertAdjacentElement('beforebegin', el);
        return el;
    };

    const hideLegacyUnusualBanner = () => {
        const legacyUnusual = document.getElementById('tx-unusual-expense-alert');
        if (legacyUnusual) {
            legacyUnusual.classList.add('hidden');
            legacyUnusual.innerHTML = '';
        }
    };

    window.purgeAllLiveTipsDom = () => {
        if (txLiveTipsDebounceTimer) {
            clearTimeout(txLiveTipsDebounceTimer);
            txLiveTipsDebounceTimer = null;
        }
        const clearIds = [
            'tx-live-tips-container',
            'lumi-quincena-tip-tx',
            'tx-unusual-expense-alert',
            'tx-duplicate-warning-box',
            'tx-gmf-impact-box',
            'tx-tc-advance-fee-box',
            'tx-bnpl-impact-box',
            'tx-budget-variance-box',
            'tx-budget-info-banner',
            'lumi-quincena-tip-cat',
            'lumi-quincena-tip-edit-cat',
            'lumi-quincena-tip-subcat',
            'lumi-quincena-tip-card',
            'lumi-quincena-tip-debt',
            'lumi-quincena-tip-sub',
            'card-detail-live-tips-slot',
            'account-detail-live-tips-slot',
            'expenses-lumi-tip-slot',
            'exp-cat-detail-body',
            'health-nba-slot',
            'budget-calibrator-body',
            'cat-median-hint-slot'
        ];
        const hideIds = new Set([
            'tx-unusual-expense-alert',
            'tx-duplicate-warning-box',
            'tx-gmf-impact-box',
            'tx-tc-advance-fee-box',
            'tx-bnpl-impact-box',
            'tx-budget-variance-box'
        ]);
        document.getElementById('budget-calibrator-modal')?.classList.add('hidden');
        clearIds.forEach(id => {
            const node = document.getElementById(id);
            if (!node) return;
            node.innerHTML = '';
            delete node.dataset.lumiTipsSig;
            if (hideIds.has(id)) node.classList.add('hidden');
        });
    };

    const getHourlyNetRate = () => {
        try {
            const salCfg = JSON.parse(localStorage.getItem('myFinancesSalary') || 'null');
            if (!salCfg || !(Number(salCfg.basicSalary) > 0) || typeof calculateLaborMetrics !== 'function') return 0;
            const labor = calculateLaborMetrics(salCfg, currentDate);
            const weeklyHours = parseFloat(salCfg.weeklyHours) || 42;
            const monthlyHours = round2((weeklyHours / 6) * 30);
            return (labor.net > 0 && monthlyHours > 0) ? round2(labor.net / monthlyHours) : 0;
        } catch (_) {
            return 0;
        }
    };

    const getCardTimingInfo = (cardObj, txDateObj) => {
        const cDay = Math.max(1, Math.min(31, parseInt(cardObj.cutoffDay, 10) || 15));
        const pDay = Math.max(1, Math.min(31, parseInt(cardObj.paymentDay, 10) || 30));
        const y = txDateObj.getFullYear();
        const m = txDateObj.getMonth();
        const txDay = txDateObj.getDate();
        const daysInM = new Date(y, m + 1, 0).getDate();
        const effCutDay = Math.min(cDay, daysInM);
        const isBeforeOrOnCut = txDay <= effCutDay;
        const daysToCut = isBeforeOrOnCut ? (effCutDay - txDay) : -1;

        const cutMonthOffset = isBeforeOrOnCut ? 0 : 1;
        const cutDate = new Date(y, m + cutMonthOffset, 1);
        const cutDays = new Date(cutDate.getFullYear(), cutDate.getMonth() + 1, 0).getDate();
        const closeCutObj = new Date(cutDate.getFullYear(), cutDate.getMonth(), Math.min(cDay, cutDays), 12, 0, 0);

        const payMonthShift = pDay <= cDay ? 1 : 0;
        const payProbe = new Date(closeCutObj.getFullYear(), closeCutObj.getMonth() + payMonthShift, 1);
        const payDays = new Date(payProbe.getFullYear(), payProbe.getMonth() + 1, 0).getDate();
        const payDateObj = new Date(payProbe.getFullYear(), payProbe.getMonth(), Math.min(pDay, payDays), 12, 0, 0);

        const baseNoon = new Date(y, m, txDay, 12, 0, 0);
        const daysToPay = Math.max(1, Math.round((payDateObj.getTime() - baseNoon.getTime()) / 86400000));
        const payLabel = `${payDateObj.getDate()} ${typeof getShortMonthLabel === 'function' ? getShortMonthLabel(payDateObj).toLowerCase() : ''}`.trim();
        const nextDayLabel = effCutDay < daysInM ? `el día ${effCutDay + 1}` : 'el día 1 del próximo mes';

        return { cDay, pDay, daysToCut, daysToPay, payLabel, nextDayLabel, justAfterCut: !isBeforeOrOnCut && (txDay - effCutDay) <= 7 };
    };

    window.renderLumiQuincenaTipTx = () => {
        const box = document.getElementById('lumi-quincena-tip-tx');
        const liveContainer = ensureTxLiveTipsContainer();
        if (!box) return;

        if (isVaultClosedNow()) {
            box.innerHTML = '';
            if (liveContainer) {
                liveContainer.innerHTML = '';
                delete liveContainer.dataset.lumiTipsSig;
            }
            return;
        }

        const typeVal = document.getElementById('type')?.value || 'expense';
        const dateVal = document.getElementById('trans-date')?.value || '';
        const accVal = document.getElementById('account')?.value || '';
        const toAccVal = document.getElementById('to-account')?.value || '';
        const editId = document.getElementById('edit-id')?.value || '';
        const rawCat = document.getElementById('trans-category')?.value || '';
        const catName = rawCat ? rawCat.split('::')[0] : '';
        const descVal = document.getElementById('description')?.value || '';
        const instVal = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
        const zeroIntVal = !!document.getElementById('trans-zero-interest')?.checked;
        const txDateObj = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : new Date(currentDate);
        const rawAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
        const fxRate = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP')
            ? (typeof window.resolveActiveTxCurrencyRate === 'function' ? window.resolveActiveTxCurrencyRate(activeTxCurrency) : ((financeData.exchangeRates && financeData.exchangeRates[activeTxCurrency]) || (activeTxCurrency === 'USD' ? 4150 : 4420)))
            : 1;
        const amountCop = round2(rawAmt * fxRate);

        // 1. Evaluar primero el Motor Puro Unificado de Fase 3 (Ejes 1, 2 y 3A)
        let coreTipsCount = 0;
        const activeCoreAxes = new Set();
        if (typeof evaluateLiveTips === 'function' && liveContainer) {
            hideLegacyUnusualBanner();
            if (accVal && accVal !== 'CxC_Gastos_Acompanante') {
                const maxCoreTips = typeVal === 'expense' ? 2 : 1;
                const liveRes = evaluateLiveTips({
                    scope: 'tx_modal',
                    txType: typeVal,
                    accountId: accVal,
                    toAccountId: toAccVal,
                    amountCop,
                    installments: instVal,
                    zeroInterest: zeroIntVal,
                    categoryName: catName,
                    description: descVal,
                    dateObj: txDateObj,
                    excludeTxId: editId || null,
                    maxTips: maxCoreTips
                });
                coreTipsCount = window.renderLiveTipsInto(liveContainer, liveRes);
                (liveRes.tips || []).forEach(t => activeCoreAxes.add(t.axis));
            } else {
                window.renderLiveTipsInto(liveContainer, null);
            }
        }

        // Respeto estricto al tope máximo de 2 tips simultáneos en #transaction-modal
        if (typeVal === 'expense' && coreTipsCount >= 2) {
            box.innerHTML = '';
            return;
        }

        if (typeVal === 'transfer') {
            if (typeof window.renderLumiDebtPaymentTipTx === 'function') window.renderLumiDebtPaymentTipTx();
            return;
        }
        if (typeVal === 'income') {
            if (typeof window.renderLumiIncomeTipTx === 'function') window.renderLumiIncomeTipTx(box);
            return;
        }

        if (typeVal !== 'expense' || !dateVal || accVal === 'CxC_Gastos_Acompanante') {
            box.innerHTML = '';
            return;
        }

        const accObj = typeof getAccountObj === 'function' ? getAccountObj(accVal) : null;
        if (!accObj) {
            box.innerHTML = '';
            return;
        }

        const accName = escTxt(stripLeadingEmoji(accObj.name || 'Cuenta'));
        const txMonthId = typeof getMonthId === 'function' ? getMonthId(txDateObj) : '';
        const isPendingTx = (document.getElementById('trans-status')?.value || 'closed') === 'pending';

        // Si el monto está en $0: silencio en cuentas líquidas; solo consejo táctico de fecha de corte en TC
        if (amountCop <= 0) {
            if (accObj.category === 'credit_card' && !activeCoreAxes.has('cc_cutoff')) {
                const tc = getCardTimingInfo(accObj, txDateObj);
                const nearCut = tc.daysToCut >= 0 && tc.daysToCut <= 3;
                const toneCls = nearCut ? 'is-warn' : 'is-good';
                const badge = nearCut
                    ? (tc.daysToCut === 0 ? 'Corta hoy' : (tc.daysToCut === 1 ? 'Corta mañana' : `Corta en ${tc.daysToCut} días`))
                    : `${tc.daysToPay} ${tc.daysToPay === 1 ? 'día' : 'días'} sin interés`;
                const body = nearCut
                    ? `<b>${accName}</b> cierra extracto ${tc.daysToCut === 0 ? '<b>hoy mismo</b>' : `en <b>${tc.daysToCut} ${tc.daysToCut === 1 ? 'día' : 'días'}</b>`}. Si esta compra puede esperar a ${tc.nextDayLabel}, ganas <b>1 mes adicional</b> para pagarla.`
                    : `Comprando hoy a <b>1 cuota</b> con <b>${accName}</b> no pagas intereses y tienes <b>${tc.daysToPay} ${tc.daysToPay === 1 ? 'día' : 'días'}</b> de plazo (pago el <b>${escTxt(tc.payLabel)}</b>).`;

                box.innerHTML = `
                    <div class="lumi-smart-tip ${toneCls}">
                        <div class="lumi-smart-tip-head">
                            <span class="lumi-smart-tip-title">${SPARKLE_ICON}<span>Consejo de Lumi</span></span>
                            <span class="lumi-smart-tip-badge">${escTxt(badge)}</span>
                        </div>
                        <div class="lumi-smart-tip-body">${body}</div>
                    </div>`;
            } else {
                box.innerHTML = '';
            }
            return;
        }

        const editingClosedTx = editId
            ? (financeData.transactions || []).find(t => String(t.id) === String(editId) && t.status !== 'pending')
            : null;
        const deltaAmount = editingClosedTx ? Math.max(0, round2(amountCop - round2(editingClosedTx.amount || 0))) : amountCop;

        const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(txMonthId) : { bals: currentBalances || {} };
        const safeInfo = typeof computeSafeToSpendToday === 'function' ? computeSafeToSpendToday(txMonthId, snap) : { safeToSpend: 0 };
        const marginInfo = typeof computeDailyMarginUntilNextPayday === 'function' ? computeDailyMarginUntilNextPayday(txMonthId, snap, txDateObj) : null;
        const payDay = Number(dateVal.split('-')[2]) || 1;
        const plan = typeof window.getQuincenaPlanSummary === 'function'
            ? window.getQuincenaPlanSummary(deltaAmount, payDay, false, { targetMonthId: txMonthId, deductCurrentAdvances: true, excludeTxId: editId || null })
            : null;

        let toneCls = '';
        let badgeTxt = '';
        let adviceHtml = '';
        let quickActionHtml = '';
        const pills = [];

        const hourlyRate = getHourlyNetRate();
        if (hourlyRate > 0 && amountCop >= hourlyRate * 0.45) {
            const hrs = round2(amountCop / hourlyRate);
            if (hrs >= 8) {
                const workDays = round2(hrs / 7);
                pills.push(`Equivale a <b>${String(workDays).replace('.', ',')} días</b> de tu trabajo`);
            } else {
                pills.push(`Equivale a <b>${String(hrs).replace('.', ',')} h</b> de tu trabajo`);
            }
        }

        // --- PRIORIDAD 1: TARJETA DE CRÉDITO / CUPO ROTATIVO (sin duplicar Eje 1 de corte TC) ---
        if (accObj.category === 'credit_card' || accObj.debtType === 'revolving') {
            const rateVal = zeroIntVal ? 0 : parseMoneyInput(document.getElementById('trans-rate')?.value || '0');
            const rateType = document.getElementById('trans-rate-type')?.value || 'monthly';
            const limit = round2(accObj.creditLimit || 0);
            const curDebt = Math.max(0, round2(snap.bals[accObj.id] || 0));
            const nextDebt = round2(curDebt + deltaAmount);
            const utilBefore = limit > 0 ? Math.round((curDebt / limit) * 100) : 0;
            const utilAfter = limit > 0 ? Math.round((nextDebt / limit) * 100) : 0;

            if (limit > 0 && nextDebt > limit) {
                toneCls = 'is-danger';
                badgeTxt = 'Excede cupo';
                adviceHtml = `Superas el cupo disponible de <b>${accName}</b> por <b>${fmtMoneySensitive(round2(nextDebt - limit))}</b>. Baja el monto o divide el pago con otra cuenta.`;
            } else if (instVal > 1 && rateVal > 0 && typeof calculateAmortization === 'function') {
                const amort = calculateAmortization(amountCop, instVal, rateVal, rateType);
                const zeroMax = parseInt(accObj.zeroInterestMax, 10) || 1;
                toneCls = 'is-warn';
                badgeTxt = `+${formatCompact(amort.totalInterest)} interés`;
                if (safeInfo.safeToSpend >= amountCop) {
                    adviceHtml = `A <b>${instVal} cuotas</b> pagarás <b>${fmtMoneySensitive(amort.totalInterest)}</b> solo en intereses. Tu Libre Seguro (${fmtMoneySensitive(safeInfo.safeToSpend, true)}) alcanza para pagarlo a <b>1 cuota</b> y ahorrarte ese sobrecosto.`;
                } else if (zeroMax > 1 && instVal > zeroMax) {
                    adviceHtml = `A <b>${instVal} cuotas</b> sumas <b>+${fmtMoneySensitive(amort.totalInterest)}</b> en intereses. Recuerda que <b>${accName}</b> te da 0% hasta <b>${zeroMax} cuotas</b>.`;
                } else {
                    adviceHtml = `Diferirlo a <b>${instVal} cuotas</b> encarece la compra en <b>+${fmtMoneySensitive(amort.totalInterest)}</b> (+${Math.round((amort.totalInterest / amountCop) * 100)}%). Menos cuotas o abono extra el próximo mes reducen ese costo.`;
                }
                pills.push(`Cuota: <b>${fmtMoneySensitive(amort.payment, true)}/mes</b>`);
            } else if (accObj.category === 'credit_card' && !activeCoreAxes.has('cc_cutoff')) {
                const tc = getCardTimingInfo(accObj, txDateObj);
                if (limit > 0 && utilAfter >= 70 && utilBefore < 70) {
                    toneCls = 'is-warn';
                    badgeTxt = `Cupo al ${utilAfter}%`;
                    adviceHtml = `Esta compra sube el uso de <b>${accName}</b> del <b>${utilBefore}% al ${utilAfter}%</b>. Superar el 70% de utilización aprieta tu capacidad crediticia.`;
                } else if (coreTipsCount === 0 && (tc.daysToCut < 0 || tc.daysToCut > 3)) {
                    toneCls = 'is-good';
                    badgeTxt = `${tc.daysToPay} ${tc.daysToPay === 1 ? 'día' : 'días'} a 0%`;
                    adviceHtml = `A ${instVal === 1 ? '<b>1 cuota</b>' : `<b>${instVal} cuotas al 0%</b>`} aprovechas <b>${tc.daysToPay} ${tc.daysToPay === 1 ? 'día' : 'días'}</b> sin interés (primer pago el <b>${escTxt(tc.payLabel)}</b>). Mantén ese monto reservado para pagar el extracto completo.`;
                }
            }
        }

        // --- PRIORIDAD 2: CUENTAS LÍQUIDAS (SALDO Y 4x1000) ---
        if (!adviceHtml && accObj.category === 'asset') {
            const originBal = round2(snap.bals[accObj.id] || 0);

            if (!isPendingTx && deltaAmount > originBal) {
                const altAcc = (financeData.customAccounts || []).find(a =>
                    a.category === 'asset' && a.id !== accObj.id && !String(a.id).startsWith('CxC_') && round2(snap.bals[a.id] || 0) >= deltaAmount
                );
                toneCls = 'is-danger';
                badgeTxt = 'Saldo corto';
                adviceHtml = `A <b>${accName}</b> le faltan <b>${fmtMoneySensitive(round2(deltaAmount - originBal))}</b>.${altAcc ? ` Puedes cambiar a <b>${escTxt(stripLeadingEmoji(altAcc.name))}</b> o tocar <b>Dividir</b> arriba.` : ' Toca <b>Dividir</b> arriba para cubrirlo entre dos cuentas.'}`;
                if (altAcc) {
                    quickActionHtml = `<div class="lumi-action-row"><button type="button" class="lumi-quick-switch-btn" data-lumi-switch-acc="${escAttrVal(altAcc.id)}">Cambiar a ${escTxt(stripLeadingEmoji(altAcc.name))}</button></div>`;
                }
            }

            if (!adviceHtml && !editId && !isPendingTx && typeof calculateTransactionGmf === 'function') {
                const gmfNow = calculateTransactionGmf({ accountId: accVal, amount: amountCop, type: 'expense', dateObj: txDateObj });
                if (gmfNow && gmfNow.gmfAmount > 0) {
                    const exemptAlt = (financeData.customAccounts || []).find(a => {
                        if (a.category !== 'asset' || a.id === accObj.id || String(a.id).startsWith('CxC_')) return false;
                        if (round2(snap.bals[a.id] || 0) < amountCop) return false;
                        const altGmf = calculateTransactionGmf({ accountId: a.id, amount: amountCop, type: 'expense', dateObj: txDateObj });
                        return !altGmf || altGmf.gmfAmount <= 0;
                    });
                    if (exemptAlt) {
                        toneCls = 'is-warn';
                        badgeTxt = `Ahorra ${formatCompact(gmfNow.gmfAmount)}`;
                        adviceHtml = `Desde <b>${accName}</b> pagarás <b>+${fmtMoneySensitive(gmfNow.gmfAmount)}</b> de 4x1000. Si pagas con <b>${escTxt(stripLeadingEmoji(exemptAlt.name))}</b> te ahorras ese impuesto.`;
                        quickActionHtml = `<div class="lumi-action-row"><button type="button" class="lumi-quick-switch-btn" data-lumi-switch-acc="${escAttrVal(exemptAlt.id)}">Usar ${escTxt(stripLeadingEmoji(exemptAlt.name))} (sin 4x1000)</button></div>`;
                    }
                }
            }
        }

        // --- PRIORIDAD 3: LIQUIDEZ COMPROMETIDA, QUINCENA Y MARGEN DIARIO ---
        if (!adviceHtml) {
            const safeBefore = round2(safeInfo.safeToSpend || 0);
            const isQuincenal = Boolean(plan && !plan.isMonthly && (plan.q1Income > 0 || plan.q2Income > 0));
            const chosenQFree = isQuincenal ? (plan.targetQ === '1Q' ? plan.q1Free : plan.q2Free) : 0;
            const otherQFree = isQuincenal ? (plan.targetQ === '1Q' ? plan.q2Free : plan.q1Free) : 0;
            const otherQLabel = isQuincenal ? (plan.targetQ === '1Q' ? `2Q (día ${plan.d2})` : `1Q (día ${plan.d1})`) : '';

            if (isQuincenal && chosenQFree < 0 && otherQFree >= 0) {
                toneCls = 'is-warn';
                badgeTxt = `Mover a ${plan.targetQ === '1Q' ? '2Q' : '1Q'}`;
                adviceHtml = `Este gasto deja tu <b>${plan.targetQ}</b> apretada (${fmtMoneySensitive(chosenQFree)}), mientras tu <b>${otherQLabel}</b> tiene <b>${fmtMoneySensitive(otherQFree)}</b> de holgura. Si no es urgente, aplázalo tras ese pago.`;
            } else if (safeBefore <= 0 && !isPendingTx) {
                const projFree = plan ? (plan.isMonthly ? plan.monthlyFree : chosenQFree) : 0;
                toneCls = projFree > 0 ? 'is-warn' : 'is-danger';
                badgeTxt = projFree > 0 ? 'Esperar nómina' : 'Caja ajustada';
                adviceHtml = projFree > 0
                    ? `Tu efectivo de hoy ya está reservado para cuotas/presupuesto del mes; la holgura real (<b>${fmtMoneySensitive(projFree)}</b>) entra con tu próxima nómina. Si no es urgente, espera ese ingreso.`
                    : `Hoy no tienes margen libre disponible sin tocar dinero de tus compromisos fijos o deudas del mes. Evalúa si este gasto puede esperar.`;
            } else if (safeBefore > 0 && deltaAmount > safeBefore && !isPendingTx) {
                const excess = round2(deltaAmount - safeBefore);
                toneCls = 'is-warn';
                badgeTxt = 'Toca reservas';
                adviceHtml = `Supera tu <b>Libre Seguro Hoy</b> por <b>${fmtMoneySensitive(excess)}</b>: estarías tomando dinero reservado para pagos pendientes o topes del mes.`;
            } else if (coreTipsCount === 0 && marginInfo && safeBefore > 0) {
                let daysLeft = Math.max(1, marginInfo.daysUntil || 1);
                let horizonLabel = marginInfo.targetLabel || 'fin de mes';

                if (marginInfo.isPaydayOverdue || marginInfo.isPaydayToday) {
                    const baseToday = new Date(txDateObj.getFullYear(), txDateObj.getMonth(), txDateObj.getDate());
                    let nextFutureDt = new Date(txDateObj.getFullYear(), txDateObj.getMonth() + 1, 0);
                    horizonLabel = 'fin de mes';
                    try {
                        const sCfg = JSON.parse(localStorage.getItem('myFinancesSalary') || 'null');
                        if (sCfg && Number(sCfg.basicSalary) > 0 && typeof window.getResolvedSalaryPayDays === 'function') {
                            const fut = [];
                            for (let off = 0; off <= 2; off++) {
                                const pr = new Date(txDateObj.getFullYear(), txDateObj.getMonth() + off, 1);
                                const py = pr.getFullYear(), pm = pr.getMonth();
                                const maxD = new Date(py, pm + 1, 0).getDate();
                                window.getResolvedSalaryPayDays(sCfg, py, pm).forEach(dNum => {
                                    const cand = new Date(py, pm, Math.min(dNum, maxD));
                                    if (cand > baseToday) fut.push(cand);
                                });
                                if (fut.length > 0) break;
                            }
                            fut.sort((a, b) => a - b);
                            if (fut.length > 0) {
                                nextFutureDt = fut[0];
                                horizonLabel = `tu próxima nómina (${nextFutureDt.getDate()} ${getShortMonthLabel(nextFutureDt).toLowerCase()}.)`;
                            }
                        }
                    } catch (_) {}
                    daysLeft = Math.max(1, Math.round((nextFutureDt.getTime() - baseToday.getTime()) / 86400000));
                }

                const dailyNow = round2(safeBefore / daysLeft);
                const nextSafe = Math.max(0, round2(safeBefore - deltaAmount));
                const nextDaily = round2(nextSafe / daysLeft);
                const daysConsumed = dailyNow > 0 ? round2(deltaAmount / dailyNow) : 0;

                if (daysConsumed >= 1.8 && daysLeft > 1) {
                    toneCls = 'is-warn';
                    badgeTxt = `${String(daysConsumed).replace('.', ',')}d de margen`;
                    adviceHtml = `Consume el equivalente a <b>${String(daysConsumed).replace('.', ',')} días</b> de tu margen libre diario. Para llegar holgado a ${escTxt(horizonLabel)}, mantén un ritmo de <b>${fmtMoneySensitive(nextDaily)}/día</b>.`;
                } else {
                    toneCls = 'is-good';
                    badgeTxt = 'Dentro de margen';
                    adviceHtml = `Cabe tranquilo en tu ritmo: tu margen libre queda en <b>${fmtMoneySensitive(nextDaily)}/día</b> durante los próximos <b>${daysLeft} ${daysLeft === 1 ? 'día' : 'días'}</b> hasta ${escTxt(horizonLabel)}.`;
                }
            } else if (coreTipsCount === 0 && isPendingTx) {
                toneCls = 'is-good';
                badgeTxt = 'Programado';
                adviceHtml = `Quedará agendado como <b>Pendiente</b>: se reserva en tu proyección del mes sin descontar saldo real hoy.`;
            } else {
                box.innerHTML = '';
                return;
            }
        }

        const pillsHtml = pills.length > 0
            ? `<div class="lumi-smart-tip-pills">${pills.slice(0, 2).map(p => `<span class="lumi-smart-tip-pill">${p}</span>`).join('')}</div>`
            : '';

        box.innerHTML = `
            <div class="lumi-smart-tip ${toneCls}">
                <div class="lumi-smart-tip-head">
                    <span class="lumi-smart-tip-title">${SPARKLE_ICON}<span>Consejo de Lumi</span></span>
                    ${badgeTxt ? `<span class="lumi-smart-tip-badge">${escTxt(badgeTxt)}</span>` : ''}
                </div>
                <div class="lumi-smart-tip-body">${adviceHtml}</div>
                ${pillsHtml}
                ${quickActionHtml}
            </div>`;

        box.querySelectorAll('[data-lumi-switch-acc]').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetId = btn.getAttribute('data-lumi-switch-acc');
                if (targetId) window.selectTxAccountFromTip(targetId);
            });
        });
    };

    window.scheduleTxLiveTipsUpdate = (immediate = false) => {
        if (txLiveTipsDebounceTimer) {
            clearTimeout(txLiveTipsDebounceTimer);
            txLiveTipsDebounceTimer = null;
        }
        if (isVaultClosedNow()) {
            window.purgeAllLiveTipsDom();
            return;
        }
        if (immediate) {
            window.renderLumiQuincenaTipTx?.();
            requestAnimationFrame(hideLegacyUnusualBanner);
            return;
        }
        txLiveTipsDebounceTimer = setTimeout(() => {
            txLiveTipsDebounceTimer = null;
            window.renderLumiQuincenaTipTx?.();
            hideLegacyUnusualBanner();
        }, 120);
    };

    document.getElementById('tx-status-pending-check')?.addEventListener('change', () => window.scheduleTxLiveTipsUpdate(true));
    document.addEventListener('lumen:tx-modal-close', () => {
        if (txLiveTipsDebounceTimer) {
            clearTimeout(txLiveTipsDebounceTimer);
            txLiveTipsDebounceTimer = null;
        }
        const liveEl = document.getElementById('tx-live-tips-container');
        if (liveEl) {
            liveEl.innerHTML = '';
            delete liveEl.dataset.lumiTipsSig;
        }
        const qBox = document.getElementById('lumi-quincena-tip-tx');
        if (qBox) qBox.innerHTML = '';
    });
    window.addEventListener('lumen:vault-locked', () => {
        window.purgeAllLiveTipsDom();
    });
})();
// ============================================================
// CONTROLADOR DEL REDISEÑO "REGISTRO EN 5 SEGUNDOS" (#transaction-modal)
// ============================================================================
(() => {
    const txModal = document.getElementById('transaction-modal');
    if (!txModal || txModal.dataset.txRedesignInit) return;
    txModal.dataset.txRedesignInit = '1';

    const CURR_SYMBOLS = { COP: '$', USD: 'US$', EUR: '€' };
    const REC_LABELS = { biweekly: 'Quincenal', monthly: 'Mensual', bimonthly: 'Bimestral', quarterly: 'Trimestral', annual: 'Anual' };

    const syncTxHeroAndSubmit = () => {
        const typeVal = document.getElementById('type')?.value || 'expense';
        const heroCard = document.getElementById('tx-hero-amount-card');
        if (heroCard) heroCard.setAttribute('data-tx-type', typeVal);

        const currSym = document.getElementById('tx-hero-curr-symbol');
        const activeCurr = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency) ? activeTxCurrency : 'COP';
        if (currSym) currSym.textContent = CURR_SYMBOLS[activeCurr] || '$';

        const submitBtn = document.querySelector('#transaction-modal button[type="submit"]');
        if (submitBtn) {
            const baseLabel = typeVal === 'transfer' ? 'Guardar Transferencia' : (typeVal === 'income' ? 'Guardar Ingreso' : 'Guardar Gasto');
            const rawAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
            if (rawAmt > 0) {
                const fxRate = activeCurr !== 'COP'
                    ? (typeof window.resolveActiveTxCurrencyRate === 'function' ? window.resolveActiveTxCurrencyRate(activeCurr) : ((financeData.exchangeRates && financeData.exchangeRates[activeCurr]) || (activeCurr === 'USD' ? 4150 : 4420)))
                    : 1;
                const amtCop = round2(rawAmt * fxRate);
                submitBtn.textContent = `${baseLabel} · ${formatCompact(amtCop)}`;
            } else {
                submitBtn.textContent = baseLabel;
            }
        }
    };

    const syncTxTriggerMetas = () => {
        const typeVal = document.getElementById('type')?.value || 'expense';
        const dateVal = document.getElementById('trans-date')?.value || '';
        const refDate = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : new Date(currentDate);
        const monthId = typeof getMonthId === 'function' ? getMonthId(refDate) : getMonthId(currentDate);
        const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(monthId) : { bals: currentBalances || {} };

        const fillAccMeta = (selectId, metaId) => {
            const metaEl = document.getElementById(metaId);
            const accId = document.getElementById(selectId)?.value || '';
            if (!metaEl) return;
            metaEl.className = 'tx-trigger-meta';
            if (!accId || accId === 'CxC_Gastos_Acompanante') {
                metaEl.textContent = accId === 'CxC_Gastos_Acompanante' ? 'Sin descuento' : '';
                return;
            }
            const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accId));
            const pocket = (financeData.pockets || []).find(p => String(p.id) === String(accId));
            if (pocket) {
                const bal = typeof computePocketMetrics === 'function' ? computePocketMetrics(pocket).balance : round2((pocket.principal || 0) + (pocket.yields || 0));
                metaEl.textContent = `Ahorro: ${formatCompact(bal)}`;
                metaEl.classList.add('good');
            } else if (acc && acc.category === 'credit_card') {
                const debt = Math.max(0, round2(snap.bals[acc.id] || 0));
                const avail = Math.max(0, round2((acc.creditLimit || 0) - debt));
                metaEl.textContent = acc.creditLimit > 0 ? `Cupo: ${formatCompact(avail)}` : `Deuda: ${formatCompact(debt)}`;
                metaEl.classList.add(avail <= 0 && acc.creditLimit > 0 ? 'danger' : 'good');
            } else if (acc && acc.category === 'debt') {
                const debt = Math.max(0, round2(snap.bals[acc.id] || 0));
                metaEl.textContent = `Saldo: ${formatCompact(debt)}`;
                metaEl.classList.add(debt > 0 ? 'warn' : 'good');
            } else if (acc) {
                const bal = round2(snap.bals[acc.id] || 0);
                metaEl.textContent = `Disp: ${formatCompact(bal)}`;
                metaEl.classList.add(bal < 0 ? 'danger' : 'good');
            } else {
                metaEl.textContent = '';
            }
        };

        fillAccMeta('account', 'tx-account-meta');
        fillAccMeta('to-account', 'tx-to-account-meta');

        const catMeta = document.getElementById('tx-category-meta');
        const budgetGroup = document.getElementById('group-budgeted-amount');
        const rawCat = document.getElementById('trans-category')?.value || '';
        const trip = financeData.tripMode;
        const isIsolatedTrip = !!(trip && trip.active && trip.isolateBudget !== false && typeVal === 'expense');

        if (budgetGroup) {
            const hideEmptyBudget = (typeVal !== 'transfer' && !rawCat && !isIsolatedTrip);
            budgetGroup.classList.toggle('tx-budget-empty', hideEmptyBudget);
        }

        if (catMeta) {
            catMeta.className = 'tx-trigger-meta';
            if (typeVal === 'transfer' || !rawCat) {
                catMeta.textContent = isIsolatedTrip ? 'Modo Viaje aislado' : '';
                if (isIsolatedTrip) catMeta.classList.add('good');
            } else if (isIsolatedTrip) {
                catMeta.textContent = 'No suma al mes';
                catMeta.classList.add('good');
            } else if (typeof getRemainingBudgetForSelection === 'function') {
                const [catName, subName] = rawCat.split('::');
                const editId = document.getElementById('edit-id')?.value || null;
                const info = getRemainingBudgetForSelection(typeVal, catName, subName || 'General', monthId, editId);
                if (info && info.hasBudget) {
                    if (typeVal === 'income') {
                        catMeta.textContent = info.remaining <= 0 ? 'Meta cumplida' : `Faltan: ${formatCompact(info.remaining)}`;
                        catMeta.classList.add(info.remaining <= 0 ? 'good' : 'warn');
                    } else {
                        catMeta.textContent = info.remaining >= 0 ? `Quedan: ${formatCompact(info.remaining)}` : `Excedido: ${formatCompact(Math.abs(info.remaining))}`;
                        catMeta.classList.add(info.remaining > 0 ? 'good' : 'danger');
                    }
                } else {
                    catMeta.textContent = 'Sin tope definido';
                }
            }
        }
    };

    const syncTxDateTimePill = () => {
        const lbl = document.getElementById('tx-datetime-pill-label');
        const dVal = document.getElementById('trans-date')?.value || '';
        const tVal = document.getElementById('trans-time')?.value || '';
        if (!lbl || !dVal) return;

        const todayIso = new Date().toLocaleDateString('en-CA');
        const yest = new Date(); yest.setDate(yest.getDate() - 1);
        const yestIso = yest.toLocaleDateString('en-CA');

        let dateLabel = dVal;
        if (dVal === todayIso) {
            dateLabel = 'Hoy';
        } else if (dVal === yestIso) {
            dateLabel = 'Ayer';
        } else if (/^\d{4}-\d{2}-\d{2}$/.test(dVal)) {
            const dt = new Date(`${dVal}T12:00:00`);
            dateLabel = `${dt.getDate()} ${getShortMonthLabel(dt).toLowerCase()}.`;
        }

        let timeLabel = tVal;
        if (/^\d{2}:\d{2}$/.test(tVal)) {
            const [hh, mm] = tVal.split(':').map(Number);
            const suffix = hh >= 12 ? 'p.m.' : 'a.m.';
            const h12 = (hh % 12) || 12;
            timeLabel = `${h12}:${String(mm).padStart(2, '0')} ${suffix}`;
        }
        lbl.textContent = timeLabel ? `${dateLabel} · ${timeLabel}` : dateLabel;
    };

    const syncTxCCSummaryBar = () => {
        const txtEl = document.getElementById('tx-cc-summary-text');
        const actEl = document.getElementById('tx-cc-summary-action');
        const detWrap = document.getElementById('tx-cc-details-wrap');
        if (!txtEl) return;

        const inst = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
        const zeroChk = !!document.getElementById('trans-zero-interest')?.checked;
        const fianzaVal = parseMoneyInput(document.getElementById('trans-fianza')?.value || '0');
        const quotaTxt = document.getElementById('cc-preview-quota')?.innerText || '';
        const isOpen = detWrap?.classList.contains('is-open');

        const isTransferNow = (document.getElementById('type')?.value === 'transfer');
        const isBridgeToCxc = isTransferNow && String(document.getElementById('to-account')?.value || '').startsWith('CxC_');
        const cuotaWord = inst === 1 ? 'cuota' : 'cuotas';
        if (isBridgeToCxc) {
            const waiveTag = document.getElementById('tx-cxc-waive-interest')?.checked ? ' · Solo cap.' : '';
            const intTag = zeroChk ? 'Sin interés' : (quotaTxt && quotaTxt !== '$ 0,00' ? `${quotaTxt}/m` : 'con interés');
            txtEl.textContent = `Cupo prestado · ${inst} ${cuotaWord} · ${intTag}${fianzaVal > 0 ? ' + fianza' : ''}${waiveTag}`;
        } else if (isTransferNow) {
            const intTag = zeroChk ? '0%' : (quotaTxt && quotaTxt !== '$ 0,00' ? `${quotaTxt}/m` : 'interés día 1');
            txtEl.textContent = `Avance · ${inst} ${cuotaWord} · ${intTag}`;
        } else if (inst === 1 && fianzaVal <= 0 && zeroChk) {
            txtEl.textContent = '1 cuota · Sin interés';
        } else {
            const intTag = zeroChk ? '0%' : (quotaTxt && quotaTxt !== '$ 0,00' ? `${quotaTxt}/m` : 'con interés');
            txtEl.textContent = `${inst} ${cuotaWord} · ${intTag}${fianzaVal > 0 ? ' + fianza' : ''}`;
        }
        if (actEl) actEl.textContent = isOpen ? 'Ocultar ▴' : 'Cuotas ▾';
    };

    const normalizeMatchTxt = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const SHARED_HINT_RE = /\b(restaurante|cena|almuerzo|comida|pizza|hamburguesa|burger|sushi|cine|bar|cafe|domicilio|rappi|uber|didi|salida|plan|regalo|asado|fiesta|copas|cerveza|parrilla|helado)\b/;
    const MIXED_SPLIT_RE = /\b(exito|d1|ara|jumbo|carulla|olimpica|alkosto|mercado|supermercado|farmacia|drogueria|homecenter|dollarcity|falabella|ikea|makro|pricesmart)\b/;
    const RECURRING_HINT_RE = /\b(arriendo|alquiler|administracion|internet|wifi|celular|plan\s+movil|gimnasio|gym|parqueadero|colegio|universidad|seguro|prepagada|agua|luz|energia|gas|netflix|spotify|icloud|youtube|prime|disney|hbo|chatgpt)\b/;

    let lastGlowKey = '';
    let suggestedHistoricalTag = '';

    const ensureSharedHalfBtn = () => {
        const calcBtn = document.getElementById('toggle-shared-calc-btn');
        if (!calcBtn || document.getElementById('btn-shared-half-quick')) return;
        const applyRatio = (ratio) => {
            const totalAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
            if (totalAmt <= 0) return;
            const owedInp = document.getElementById('shared-owed-amount');
            if (!owedInp) return;
            owedInp.value = formatNumberInput(round2(totalAmt * ratio));
            owedInp.dispatchEvent(new Event('input', { bubbles: true }));
            if (typeof updateCCInstallmentsPreview === 'function') updateCCInstallmentsPreview(false);
        };
        const halfBtn = document.createElement('button');
        halfBtn.type = 'button';
        halfBtn.id = 'btn-shared-half-quick';
        halfBtn.className = 'mini-action-btn';
        halfBtn.title = 'Dividir 50/50 del monto total';
        halfBtn.style.cssText = 'padding:0 8px; min-height:44px; border-radius:12px; font-size:0.6875rem; font-weight:800; color:var(--accent); flex-shrink:0;';
        halfBtn.textContent = '50%';
        halfBtn.addEventListener('click', () => applyRatio(0.5));

        const fullBtn = document.createElement('button');
        fullBtn.type = 'button';
        fullBtn.id = 'btn-shared-full-quick';
        fullBtn.className = 'mini-action-btn';
        fullBtn.title = '100% para la otra persona (mi gasto queda en $0)';
        fullBtn.style.cssText = 'padding:0 8px; min-height:44px; border-radius:12px; font-size:0.6875rem; font-weight:800; color:var(--positive); flex-shrink:0;';
        fullBtn.textContent = '100%';
        fullBtn.addEventListener('click', () => applyRatio(1));

        calcBtn.insertAdjacentElement('beforebegin', halfBtn);
        calcBtn.insertAdjacentElement('beforebegin', fullBtn);
    };
    ensureSharedHalfBtn();

    const findHistoricalTagForDesc = (descNorm) => {
        if (!descNorm || descNorm.length < 3) return '';
        const txs = financeData.transactions || [];
        for (let i = txs.length - 1; i >= 0; i--) {
            const t = txs[i];
            if (!t || t.isDeleted || !Array.isArray(t.tags) || t.tags.length === 0) continue;
            const tDesc = normalizeMatchTxt(t.description || '');
            if (tDesc && (tDesc.includes(descNorm) || (tDesc.length >= 4 && descNorm.includes(tDesc)))) {
                return String(t.tags[0] || '').replace(/^#/, '');
            }
        }
        return '';
    };

    const syncTxToolsTray = () => {
        const typeVal = document.getElementById('type')?.value || 'expense';
        const editId = document.getElementById('edit-id')?.value || '';
        const rawAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
        const activeCurr = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency) ? activeTxCurrency : 'COP';
        const fxRate = activeCurr !== 'COP'
            ? (typeof window.resolveActiveTxCurrencyRate === 'function' ? window.resolveActiveTxCurrencyRate(activeCurr) : ((financeData.exchangeRates && financeData.exchangeRates[activeCurr]) || (activeCurr === 'USD' ? 4150 : 4420)))
            : 1;
        const amountCop = round2(rawAmt * fxRate);
        const accId = document.getElementById('account')?.value || '';
        const accObj = (financeData.customAccounts || []).find(a => String(a.id) === String(accId));
        const descNorm = normalizeMatchTxt(document.getElementById('description')?.value || '');
        const catNorm = normalizeMatchTxt(document.getElementById('trans-category')?.value || '');
        const dateVal = document.getElementById('trans-date')?.value || '';
        const refDate = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : new Date(currentDate);
        const mId = typeof getMonthId === 'function' ? getMonthId(refDate) : getMonthId(currentDate);
        const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(mId) : { bals: currentBalances || {} };
        const originBal = (accObj && accObj.category === 'asset') ? round2(snap.bals[accObj.id] || 0) : null;

        // 0. Comprobante / Recibo (oculto solo en demo interactiva)
        const receiptChip = document.getElementById('tx-chip-receipt');
        if (receiptChip) {
            const hideInDemo = Boolean(window.LUMEN_IS_WEB_DEMO);
            receiptChip.classList.toggle('hidden', hideInDemo);
            const hasReceipt = !hideInDemo && Boolean(window.LumenReceipts?.hasPendingReceipt?.());
            receiptChip.classList.toggle('has-value', hasReceipt);
            const rLbl = receiptChip.querySelector('.tx-chip-label');
            if (rLbl) rLbl.textContent = hasReceipt ? 'Recibo ✓' : 'Recibo';
        }

        // 1. Etiquetas
        const tagsChip = document.getElementById('tx-chip-tags');
        const tagsVal = (document.getElementById('trans-tags')?.value || '').trim();
        const hasTags = tagsVal.length > 0;
        if (tagsChip) {
            tagsChip.classList.toggle('has-value', hasTags);
            const firstTag = tagsVal.split(/\s+/)[0] || '';
            const lbl = tagsChip.querySelector('.tx-chip-label');
            if (lbl) lbl.textContent = firstTag ? (firstTag.startsWith('#') ? firstTag : `#${firstTag}`) : 'Etiquetas';
        }

        // 2. Vuelto / Redondeo (visible solo si #coin-round-wrapper está habilitado)
        const coinChip = document.getElementById('tx-chip-coin');
        const coinWrap = document.getElementById('coin-round-wrapper');
        const coinEligible = Boolean(coinWrap && !coinWrap.classList.contains('hidden'));
        const coinOn = !!document.getElementById('is-coin-round')?.checked;
        const coinAmt = parseMoneyInput(document.getElementById('coin-round-amount')?.value || '0');
        const hasCoin = coinEligible && coinOn && coinAmt > 0;
        if (coinChip) {
            coinChip.classList.toggle('hidden', !coinEligible);
            if (!coinEligible) document.getElementById('tx-drawer-coin')?.classList.remove('is-open');
            coinChip.classList.toggle('has-value', hasCoin);
            const lbl = coinChip.querySelector('.tx-chip-label');
            if (lbl) lbl.textContent = hasCoin ? `Vuelto +${formatCompact(coinAmt)}` : 'Vuelto';
        }

        // 3. Gasto Compartido (solo en expense)
        const sharedChip = document.getElementById('tx-chip-shared');
        const sharedEligible = typeVal === 'expense' && accId !== 'CxC_Gastos_Acompanante';
        const sharedOn = !!document.getElementById('is-shared-expense')?.checked;
        const activeSharedDebtors = [];
        const firstOwedAmt = parseMoneyInput(document.getElementById('shared-owed-amount')?.value || '0');
        const firstDebtorName = (document.getElementById('shared-debtor-name')?.value || '').trim();
        if (firstOwedAmt > 0) activeSharedDebtors.push({ name: firstDebtorName, amount: firstOwedAmt });
        document.querySelectorAll('#shared-extra-debtors-list .shared-extra-debtor-row').forEach(row => {
            const pAmt = parseMoneyInput(row.querySelector('.shared-extra-amount')?.value || '0');
            const pName = (row.querySelector('.shared-extra-name')?.value || '').trim();
            if (pAmt > 0) activeSharedDebtors.push({ name: pName, amount: pAmt });
        });
        const totalOwedAmt = round2(activeSharedDebtors.reduce((s, d) => round2(s + d.amount), 0));
        const hasShared = sharedEligible && sharedOn && totalOwedAmt > 0;
        if (sharedChip) {
            sharedChip.classList.toggle('hidden', !sharedEligible);
            if (!sharedEligible) document.getElementById('tx-drawer-shared')?.classList.remove('is-open');
            sharedChip.classList.toggle('has-value', hasShared);
            const lbl = sharedChip.querySelector('.tx-chip-label');
            if (lbl) {
                if (!hasShared) {
                    lbl.textContent = 'Compartido';
                } else if (activeSharedDebtors.length === 1) {
                    const onlyName = activeSharedDebtors[0].name;
                    lbl.textContent = `${onlyName ? `${onlyName} · ` : ''}${formatCompact(totalOwedAmt)}`;
                } else {
                    lbl.textContent = `${activeSharedDebtors.length} personas · ${formatCompact(totalOwedAmt)}`;
                }
            }
        }

        // 4. Dividir (solo en expense / income y creación)
        const splitChip = document.getElementById('tx-chip-split');
        const splitProxy = document.getElementById('btn-open-split-modal');
        const splitEligible = Boolean(splitProxy && !splitProxy.classList.contains('hidden') && !editId && typeVal !== 'transfer');
        if (splitChip) {
            splitChip.classList.toggle('hidden', !splitEligible);
        }

        // 5. Repetir (oculto en edición)
        const recChip = document.getElementById('tx-chip-recurrence');
        const recGroup = document.getElementById('group-recurrence');
        const recEligible = Boolean(recGroup && !recGroup.classList.contains('hidden') && !editId);
        const recVal = document.getElementById('trans-recurrence')?.value || 'none';
        const recCount = parseInt(document.getElementById('trans-recurrence-count')?.value, 10) || 12;
        const hasRec = recEligible && recVal !== 'none';
        if (recChip) {
            recChip.classList.toggle('hidden', !recEligible);
            if (!recEligible) document.getElementById('tx-drawer-recurrence')?.classList.remove('is-open');
            recChip.classList.toggle('has-value', hasRec);
            const lbl = recChip.querySelector('.tx-chip-label');
            if (lbl) lbl.textContent = hasRec ? `${REC_LABELS[recVal] || 'Repetir'} ×${recCount}` : 'Repetir';
        }

        // --- ILUMINACIÓN INTELIGENTE DE CHIPS (Máx. 2 sugeridos simultáneamente por prioridad) ---
        const candidates = [];

        // A. Dividir: prioridad 1 si el monto supera el saldo de la cuenta origen
        const isInsufficientLiquid = splitEligible && typeVal === 'expense' && originBal !== null && originBal > 0 && amountCop > originBal;
        const isMixedLargeBuy = splitEligible && typeVal === 'expense' && amountCop >= 50000 && MIXED_SPLIT_RE.test(descNorm);
        if (isInsufficientLiquid) {
            candidates.push({ chip: splitChip, tool: 'split', glow: 'violet', priority: 100, title: `Saldo corto en ${stripLeadingEmoji(accObj.name)}: divide entre 2 cuentas` });
        } else if (isMixedLargeBuy) {
            candidates.push({ chip: splitChip, tool: 'split', glow: 'violet', priority: 60, title: 'Compra grande o mixta: puedes dividirla por categorías' });
        }

        if (coinWrap && !coinWrap.dataset.trayObs) {
            coinWrap.dataset.trayObs = '1';
            new MutationObserver(() => syncTxToolsTray()).observe(coinWrap, { attributes: true, attributeFilter: ['class'] });
        }

        // B. Vuelto: efectivo con pico de billete ($2k/$5k) o cuenta digital con pico != múltiplo de $1k
        if (coinEligible && !hasCoin && !coinChip?.classList.contains('is-open') && amountCop > 0 && !isInsufficientLiquid) {
            const isCash = accId === 'Efectivo' || accObj?.accountSubType === 'cash';
            const roundedAmt = Math.round(amountCop);
            const suggestedCoinAmt = parseMoneyInput(document.getElementById('coin-round-amount')?.value || '0');
            const cashHasCoins = isCash && (roundedAmt % 2000 !== 0 || roundedAmt % 5000 !== 0);
            const digitalHasOdd = !isCash && (roundedAmt % 1000 !== 0);
            if (cashHasCoins) {
                candidates.push({
                    chip: coinChip,
                    tool: 'coin',
                    glow: 'amber',
                    priority: 95,
                    title: suggestedCoinAmt > 0
                        ? `Guardar ${formatMoney(suggestedCoinAmt)} del vuelto en tu alcancía`
                        : 'Aplica ahorro de monedas del vuelto'
                });
            } else if (digitalHasOdd) {
                candidates.push({
                    chip: coinChip,
                    tool: 'coin',
                    glow: 'amber',
                    priority: 85,
                    title: suggestedCoinAmt > 0
                        ? `Redondear +${formatMoney(suggestedCoinAmt)} a tu bolsillo de ahorro`
                        : 'Redondea el pico a tu bolsillo de ahorro'
                });
            }
        }

        // C. Compartido: plan social / restaurante / domicilio con monto representativo (fuera de viaje 50/50)
        const inSharedTrip = Boolean(financeData.tripMode?.active && financeData.tripMode?.isShared);
        if (sharedEligible && !hasShared && !sharedChip?.classList.contains('is-open') && !inSharedTrip && amountCop > 0) {
            const matchesSocial = SHARED_HINT_RE.test(descNorm) || /\b(restaurante|entretenimiento|ocio|salidas|viaje)\b/.test(catNorm);
            const minSocialAmt = /\b(cine|pizza|bar|cerveza|uber|didi)\b/.test(descNorm) ? 20000 : 35000;
            if (matchesSocial && amountCop >= minSocialAmt) {
                candidates.push({ chip: sharedChip, tool: 'shared', glow: 'sky', priority: 80, title: '¿Dividen la cuenta? Activa Gasto Compartido' });
            }
        }

        // D. Repetir: gasto periódico típico que aún no existe como recurrente activo
        if (recEligible && !hasRec && !recChip?.classList.contains('is-open') && typeVal === 'expense' && RECURRING_HINT_RE.test(descNorm)) {
            const alreadySub = (financeData.subscriptions || []).some(s =>
                s.status === 'active' && s.type !== 'income' && !s.isPatrimonialOnly &&
                descNorm.includes(normalizeMatchTxt(stripLeadingEmoji(s.name || '')))
            );
            if (!alreadySub) {
                candidates.push({ chip: recChip, tool: 'recurrence', glow: 'indigo', priority: 70, title: 'Parece un gasto periódico: puedes programarlo aquí' });
            }
        }

        // E. Etiquetas: comercio/concepto que en tu historial ya tiene una etiqueta asociada
        suggestedHistoricalTag = (!hasTags && descNorm.length >= 3) ? findHistoricalTagForDesc(descNorm) : '';
        if (tagsChip && !hasTags && !tagsChip.classList.contains('is-open') && suggestedHistoricalTag) {
            candidates.push({ chip: tagsChip, tool: 'tags', glow: 'mint', priority: 65, title: `Antes usaste #${suggestedHistoricalTag} en este concepto` });
        }

        // Aplicar máximo 2 chips iluminados (los de mayor prioridad)
        candidates.sort((a, b) => b.priority - a.priority);
        const winners = new Map(candidates.slice(0, 2).map(c => [c.tool, c]));

        [
            ['tags', tagsChip],
            ['coin', coinChip],
            ['shared', sharedChip],
            ['split', splitChip],
            ['recurrence', recChip]
        ].forEach(([toolKey, el]) => {
            if (!el) return;
            const win = winners.get(toolKey);
            if (win) {
                el.classList.add('is-suggested');
                el.setAttribute('data-glow', win.glow);
                el.setAttribute('title', win.title);
            } else {
                el.classList.remove('is-suggested');
                el.removeAttribute('data-glow');
                el.removeAttribute('title');
            }
        });

        // Deslizar suavemente la bandeja si el chip principal iluminado quedó fuera de vista
        const topWinner = candidates[0];
        const nextGlowKey = topWinner ? `${topWinner.tool}:${topWinner.glow}` : '';
        if (topWinner && nextGlowKey !== lastGlowKey) {
            lastGlowKey = nextGlowKey;
            const tray = document.getElementById('tx-tools-tray');
            if (tray && topWinner.chip) {
                const chipLeft = topWinner.chip.offsetLeft;
                const chipRight = chipLeft + topWinner.chip.offsetWidth;
                if (chipRight > tray.scrollLeft + tray.clientWidth || chipLeft < tray.scrollLeft) {
                    tray.scrollTo({ left: Math.max(0, chipLeft - 12), behavior: 'smooth' });
                }
            }
        } else if (!topWinner) {
            lastGlowKey = '';
        }
    };

    const resetTxRedesignDrawers = () => {
        ['tx-drawer-datetime', 'tx-drawer-receipt', 'tx-drawer-tags', 'tx-drawer-coin', 'tx-drawer-shared', 'tx-drawer-recurrence'].forEach(id => {
            document.getElementById(id)?.classList.remove('is-open');
        });
        document.querySelectorAll('#tx-tools-tray .tx-tool-chip').forEach(c => c.classList.remove('is-open'));
        document.getElementById('tx-datetime-pill')?.setAttribute('aria-expanded', 'false');

        // Expandir cuotas automáticamente solo si el movimiento ya trae >1 cuota o fianza (ej. edición)
        const inst = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
        const fianza = parseMoneyInput(document.getElementById('trans-fianza')?.value || '0');
        const ccDet = document.getElementById('tx-cc-details-wrap');
        if (ccDet) {
            const shouldOpenCC = inst > 1 || fianza > 0;
            ccDet.classList.toggle('is-open', shouldOpenCC);
            document.getElementById('tx-cc-summary-bar')?.setAttribute('aria-expanded', String(shouldOpenCC));
        }

        const scrollEl = document.getElementById('tx-form-scroll-body');
        if (scrollEl) scrollEl.scrollTop = 0;
    };

    window.syncTxRedesignUI = () => {
        syncTxHeroAndSubmit();
        syncTxTriggerMetas();
        syncTxDateTimePill();
        syncTxCCSummaryBar();
        syncTxToolsTray();
    };

    // Click en píldora Fecha/Hora
    document.getElementById('tx-datetime-pill')?.addEventListener('click', (e) => {
        const drawer = document.getElementById('tx-drawer-datetime');
        if (!drawer) return;
        const willOpen = !drawer.classList.contains('is-open');
        drawer.classList.toggle('is-open', willOpen);
        e.currentTarget.setAttribute('aria-expanded', String(willOpen));
        const caret = e.currentTarget.querySelector('.tx-datetime-pill-caret');
        if (caret) caret.textContent = willOpen ? 'Listo ▴' : 'Cambiar ▾';
    });

    // Click en barra compacta de Cuotas TC
    document.getElementById('tx-cc-summary-bar')?.addEventListener('click', (e) => {
        const det = document.getElementById('tx-cc-details-wrap');
        if (!det) return;
        const willOpen = !det.classList.contains('is-open');
        det.classList.toggle('is-open', willOpen);
        e.currentTarget.setAttribute('aria-expanded', String(willOpen));
        syncTxCCSummaryBar();
    });

    // Click en bandeja de chips opcionales
    document.getElementById('tx-tools-tray')?.addEventListener('click', (e) => {
        const chip = e.target.closest('.tx-tool-chip');
        if (!chip) return;
        const tool = chip.getAttribute('data-tx-tool');
        if (tool === 'split') {
            document.getElementById('btn-open-split-modal')?.click();
            return;
        }
        const drawerId = `tx-drawer-${tool}`;
        const drawer = document.getElementById(drawerId);
        if (!drawer) return;

        const willOpen = !drawer.classList.contains('is-open');
        // Cerrar otros cajones opcionales para mantener el modal limpio
        ['tx-drawer-receipt', 'tx-drawer-tags', 'tx-drawer-coin', 'tx-drawer-shared', 'tx-drawer-recurrence'].forEach(id => {
            if (id !== drawerId) document.getElementById(id)?.classList.remove('is-open');
        });
        document.querySelectorAll('#tx-tools-tray .tx-tool-chip').forEach(c => {
            if (c !== chip) c.classList.remove('is-open');
        });

        drawer.classList.toggle('is-open', willOpen);
        chip.classList.toggle('is-open', willOpen);

        const wasSuggested = chip.classList.contains('is-suggested');
        if (willOpen) {
            if (tool === 'tags') {
                const tagsInp = document.getElementById('trans-tags');
                if (wasSuggested && suggestedHistoricalTag && tagsInp && !tagsInp.value.trim()) {
                    tagsInp.value = `#${suggestedHistoricalTag}`;
                    tagsInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
                setTimeout(() => tagsInp?.focus(), 40);
            }
            if (tool === 'shared') {
                ensureSharedHalfBtn();
                const chk = document.getElementById('is-shared-expense');
                if (chk && !chk.checked) {
                    chk.checked = true;
                    chk.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
            if (tool === 'coin') {
                const chk = document.getElementById('is-coin-round');
                if (chk && !chk.checked) {
                    chk.checked = true;
                    chk.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
            if (tool === 'recurrence' && wasSuggested) {
                const recSel = document.getElementById('trans-recurrence');
                if (recSel && recSel.value === 'none') {
                    recSel.value = 'monthly';
                    recSel.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
            setTimeout(() => drawer.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
        }
        syncTxToolsTray();
    });

    // Sincronización en vivo con cualquier interacción del formulario
    ['input', 'change'].forEach(evt => {
        txModal.addEventListener(evt, () => {
            requestAnimationFrame(() => window.syncTxRedesignUI());
        });
    });
    document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(btn => {
        btn.addEventListener('click', () => setTimeout(() => window.syncTxRedesignUI(), 35));
    });
    txModal.addEventListener('click', (e) => {
        if (e.target.closest('.tx-type-btn, [data-lumi-apply-amt], [data-lumi-switch-acc], #btn-tx-quick-payroll, #btn-tx-advance-payroll, #btn-parse-sms-text')) {
            setTimeout(() => window.syncTxRedesignUI(), 45);
        }
    });

    // Escuchar apertura del modal para reiniciar cajones y refrescar metadatos
    document.addEventListener('lumen:tx-modal-open', () => {
        setTimeout(() => {
            resetTxRedesignDrawers();
            window.syncTxRedesignUI();
        }, 50);
    });
})();



(() => {
    const _origRenderQuincenaTipTx = window.renderLumiQuincenaTipTx;
    const _origScheduleLiveTips = window.scheduleTxLiveTipsUpdate;

    const isTxTipsAllowed = () => (
        typeof window.isTxModalFeatureEnabled === 'function'
            ? window.isTxModalFeatureEnabled('lumiTips')
            : (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tx_advanced_drawer'))
    );

    const clearModalLiveTipsOnly = () => {
        ['lumi-quincena-tip-tx', 'tx-live-tips-container'].forEach((id) => {
            const el = document.getElementById(id);
            if (el) {
                el.removeAttribute('data-min-mode');
                el.innerHTML = '';
                el.classList.add('hidden');
            }
        });
    };

    if (typeof _origRenderQuincenaTipTx === 'function' && !_origRenderQuincenaTipTx._modeWrapped) {
        const wrappedTip = function (...args) {
            if (!isTxTipsAllowed()) {
                clearModalLiveTipsOnly();
                return;
            }
            return _origRenderQuincenaTipTx.apply(this, args);
        };
        wrappedTip._modeWrapped = true;
        window.renderLumiQuincenaTipTx = wrappedTip;
    }

    if (typeof _origScheduleLiveTips === 'function' && !_origScheduleLiveTips._modeWrapped) {
        const wrappedSched = function (...args) {
            if (!isTxTipsAllowed()) {
                clearModalLiveTipsOnly();
                return;
            }
            return _origScheduleLiveTips.apply(this, args);
        };
        wrappedSched._modeWrapped = true;
        window.scheduleTxLiveTipsUpdate = wrappedSched;
    }

    window.addEventListener('lumen:mode-changed', () => {
        renderSmsImporterUI();
        if (!isTxTipsAllowed()) {
            clearModalLiveTipsOnly();
        } else if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) {
            window.scheduleTxLiveTipsUpdate?.(true);
        }
    });
})();

document.addEventListener('lumen:tx-currency-preview-updated', () => {
    if (typeof window.syncTxRedesignUI === 'function') window.syncTxRedesignUI();
    if (typeof renderDuplicateTransactionAlert === 'function') renderDuplicateTransactionAlert();
    if (typeof window.scheduleTxLiveTipsUpdate === 'function') window.scheduleTxLiveTipsUpdate();
});

globalThis.LumenAppTxPacks = Object.freeze({
    syncTxRedesignUI: window.syncTxRedesignUI,
    openRefundHelpModal,
    syncRefundIncomeUI,
    renderDuplicateTransactionAlert,
    renderSmsImporterUI,
    renderLumiPartsHtml: window.renderLumiPartsHtml,
    renderLiveTipsInto: window.renderLiveTipsInto,
    selectTxAccountFromTip: window.selectTxAccountFromTip,
    purgeAllLiveTipsDom: window.purgeAllLiveTipsDom,
    renderLumiQuincenaTipTx: window.renderLumiQuincenaTipTx,
    scheduleTxLiveTipsUpdate: window.scheduleTxLiveTipsUpdate
});