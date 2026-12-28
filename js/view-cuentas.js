// ============================================================
// JS/VIEW-CUENTAS.JS — CUENTAS, TARJETAS, DEUDAS, COBROS Y AVALANCHA
// Propósito único: interfaz del Módulo 4 (cuentas, tarjetas, préstamos,
// detalle de cuenta, CxC y plan de salida de deudas), recomendador M16,
// cuadre rápido M17, avance TC, ciclos pagados pre-app y cuota de manejo M18.
// ============================================================

// ==========================================
// CONTROL DE CICLOS PAGADOS ANTES DE USAR LA APP (TARJETAS Y DEUDAS)
// ==========================================
(function initPreAppSettledControls() {
    const injectFormSwitches = () => {
        // 1. Switch dentro de Nueva Tarjeta (se muestra automáticamente solo si Deuda a la fecha > 0)
        const cardInitGroup = document.getElementById('new-card-initial-quota-group');
        if (cardInitGroup && !document.getElementById('new-card-cycle-already-paid-row')) {
            const row = document.createElement('label');
            row.id = 'new-card-cycle-already-paid-row';
            row.className = 'switch-row';
            row.style.cssText = 'grid-column:1 / -1; margin-top:4px; margin-bottom:4px;';
            row.innerHTML = `
                <div>
                    <strong>¿Ya pagaste el extracto próximo a vencer?</strong>
                    <small>Actívalo si ya cubriste este corte antes de registrar la tarjeta (no moverá tus cuentas)</small>
                </div>
                <span class="switch"><input type="checkbox" id="new-card-cycle-already-paid"><span class="slider"></span></span>
            `;
            cardInitGroup.appendChild(row);
        }

        // 2. Switch dentro de Nuevo Préstamo / Cupo (visible cuando hay saldo y no es libranza)
        const debtPayrollRow = document.getElementById('new-debt-payroll')?.closest('.switch-row');
        if (debtPayrollRow && !document.getElementById('new-debt-cycle-already-paid-row')) {
            const row = document.createElement('label');
            row.id = 'new-debt-cycle-already-paid-row';
            row.className = 'switch-row hidden';
            row.style.cssText = 'margin-bottom:12px;';
            row.innerHTML = `
                <div>
                    <strong>¿Ya pagaste la cuota de este ciclo?</strong>
                    <small>Actívalo si ya cubriste el próximo vencimiento antes de registrarlo (no moverá tus cuentas)</small>
                </div>
                <span class="switch"><input type="checkbox" id="new-debt-cycle-already-paid"><span class="slider"></span></span>
            `;
            debtPayrollRow.insertAdjacentElement('afterend', row);

            const syncDebtPrePaidVisibility = () => {
                const orig = parseMoneyInput(document.getElementById('new-debt-original')?.value);
                const curr = parseMoneyInput(document.getElementById('new-debt-current')?.value);
                const isLib = !!document.getElementById('new-debt-payroll')?.checked;
                row.classList.toggle('hidden', isLib || (orig <= 0 && curr <= 0));
            };
            ['new-debt-original', 'new-debt-current', 'new-debt-payroll'].forEach(id => {
                document.getElementById(id)?.addEventListener('input', syncDebtPrePaidVisibility);
                document.getElementById(id)?.addEventListener('change', syncDebtPrePaidVisibility);
            });
            document.getElementById('new-debt-form')?.addEventListener('reset', () => {
                setTimeout(() => row.classList.add('hidden'), 10);
            });
        }
    };

    const renderDebtPrePaidDetailButton = (accountId) => {
        const payDebtBtn = document.getElementById('open-pay-installment-btn');
        if (!payDebtBtn || typeof toggleLiabilityCycleSettled !== 'function') return;

        const actionRow = payDebtBtn.closest('.form-row') || payDebtBtn;
        let slot = document.getElementById('debt-prepaid-cycle-slot');
        if (!slot) {
            slot = document.createElement('div');
            slot.id = 'debt-prepaid-cycle-slot';
            slot.style.marginTop = '8px';
            actionRow.insertAdjacentElement('afterend', slot);
        } else if (slot.parentElement === actionRow) {
            actionRow.insertAdjacentElement('afterend', slot);
        }

        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
        const bal = acc ? round2(currentBalances[acc.id] || 0) : 0;
        if (!acc || acc.category !== 'debt' || acc.payrollDeduction || bal <= 0.01) {
            slot.innerHTML = '';
            slot.classList.add('hidden');
            return;
        }

        const refStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate(), 0, 0, 0);
        let settledDateFound = null;

        if (acc.paymentDay) {
            for (let mOff = -1; mOff <= 1; mOff++) {
                const probe = new Date(refStart.getFullYear(), refStart.getMonth() + mOff, 1);
                const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
                const cand = new Date(probe.getFullYear(), probe.getMonth(), Math.min(acc.paymentDay, maxD), 12, 0, 0);
                const diff = Math.round((new Date(cand.getFullYear(), cand.getMonth(), cand.getDate()).getTime() - refStart.getTime()) / 86400000);
                if (diff >= -15 && diff <= 25 && isLiabilityCycleMarkedSettled(acc, cand)) {
                    settledDateFound = cand;
                    break;
                }
            }
        } else if (isLiabilityCycleMarkedSettled(acc, currentDate)) {
            settledDateFound = currentDate;
        }

        if (settledDateFound) {
            const lbl = acc.paymentDay
                ? settledDateFound.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' })
                : 'este mes';
            slot.classList.remove('hidden');
            slot.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 11px; border-radius:12px; background:var(--positive-bg); border:1px solid color-mix(in srgb, var(--positive) 30%, transparent); font-size:0.7188rem;">
                    <span style="color:var(--positive); font-weight:700;">✓ Cuota de ${lbl} marcada como ya pagada</span>
                    <button type="button" id="btn-undo-debt-prepaid" class="mini-action-btn" style="padding:3px 9px; font-size:0.6562rem; color:var(--text-main);">Deshacer</button>
                </div>
            `;
            slot.querySelector('#btn-undo-debt-prepaid')?.addEventListener('click', () => {
                toggleLiabilityCycleSettled(acc.id, settledDateFound, false);
                updateDashboard();
                openAccountDetail(acc.id, lastAccountViewOrigin);
            });
            return;
        }

        let targetUnpaidDate = null;
        let targetPhrase = 'de <b style="color:var(--text-main);">este mes</b>';

        if (acc.paymentDay && typeof getNextUnpaidLiabilityCycle === 'function') {
            const nextDue = getNextUnpaidLiabilityCycle(acc, bal, currentDate, 5);
            if (nextDue && nextDue.diffDays <= 22 && nextDue.amount > 0) {
                targetUnpaidDate = nextDue.dueDate;
                const dateText = nextDue.dueDate.toLocaleDateString('es-CO', { day: 'numeric', month: 'long' });
                targetPhrase = `del <b style="color:var(--text-main);">${dateText}</b>`;
            }
        } else if (!acc.paymentDay) {
            const mId = getMonthId(currentDate);
            const hasTransfer = (financeData.transactions || []).some(
                t => !t.isDeleted && isTxClosed(t) && t.paymentMode !== 'extraordinary' && getTxMonthId(t) === mId && t.type === 'transfer' && t.toAccount === acc.id
            );
            if (!hasTransfer) targetUnpaidDate = currentDate;
        }

        if (targetUnpaidDate) {
            slot.classList.remove('hidden');
            slot.innerHTML = `
                <button type="button" id="btn-mark-debt-prepaid" class="btn btn-secondary" style="width:100%; padding:9px 12px; border-radius:12px; font-size:0.7188rem; font-weight:700; border-style:dashed; color:var(--text-muted); display:flex; align-items:center; justify-content:center; gap:6px;">
                    <span style="color:var(--positive); font-weight:900;">✓</span>
                    <span>Ya pagué la cuota ${targetPhrase} (sin mover cuentas)</span>
                </button>
            `;
            slot.querySelector('#btn-mark-debt-prepaid')?.addEventListener('click', () => {
                toggleLiabilityCycleSettled(acc.id, targetUnpaidDate, true);
                updateDashboard();
                openAccountDetail(acc.id, lastAccountViewOrigin);
            });
        } else {
            slot.innerHTML = '';
            slot.classList.add('hidden');
        }
    };

    injectFormSwitches();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', injectFormSwitches);
    }

    const renderDebtContributionsLedgerUI = (accountId) => {
        const box = document.getElementById('detail-debt-paid-ledger-box');
        if (!box) return;

        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
        if (!acc || acc.category !== 'debt' || typeof computeDebtContributionsLedger !== 'function' || window.LumenSecurity?.isVaultLocked?.()) {
            box.classList.add('hidden');
            return;
        }

        const ledger = computeDebtContributionsLedger(acc.id);
        if (!ledger || ledger.status !== 'ready') {
            box.classList.add('hidden');
            return;
        }

        const bal = Math.max(0, round2(currentBalances?.[acc.id] || 0));
        const totalAmortizedCap = acc.debtType !== 'revolving'
            ? Math.max(ledger.recordedPrincipalPaid, Math.max(0, round2((acc.debtOriginal || 0) - bal)))
            : ledger.recordedPrincipalPaid;

        const hasAnyData = totalAmortizedCap > 0 || ledger.totalInterestPaidToDate > 0 || ledger.entriesCount > 0;
        if (!hasAnyData) {
            box.classList.add('hidden');
            return;
        }

        box.classList.remove('hidden');
        const intTotalEl = document.getElementById('detail-debt-paid-interest-total');
        const capTotalEl = document.getElementById('detail-debt-paid-principal-total');
        const feesWrapEl = document.getElementById('detail-debt-paid-fees-wrap');
        const feesTotalEl = document.getElementById('detail-debt-paid-fees-total');
        const preAppNoteEl = document.getElementById('detail-debt-preapp-note');
        const accAccordion = document.getElementById('detail-debt-history-accordion');
        const countEl = document.getElementById('detail-debt-history-count');
        const listEl = document.getElementById('detail-debt-history-list');

        if (intTotalEl) intTotalEl.textContent = formatMoney(ledger.totalInterestPaidToDate);
        if (capTotalEl) capTotalEl.textContent = formatMoney(totalAmortizedCap);

        const totalFeesToDate = round2(ledger.totalFeesPaidToDate ?? ledger.recordedExtraFeesPaid ?? 0);
        if (feesWrapEl && feesTotalEl) {
            if (totalFeesToDate > 0) {
                feesWrapEl.classList.remove('hidden');
                feesTotalEl.textContent = formatMoney(totalFeesToDate);
            } else {
                feesWrapEl.classList.add('hidden');
            }
        }

        if (preAppNoteEl) {
            if (ledger.preAppQuotesCount > 0 && ledger.estimatedPreAppInterestPaid > 0) {
                const qWord = ledger.preAppQuotesCount === 1 ? 'cuota previa' : 'cuotas previas';
                preAppNoteEl.classList.remove('hidden');
                preAppNoteEl.textContent = `Incluye aprox. ${formatMoney(ledger.estimatedPreAppInterestPaid)} de intereses estimados en ${ledger.preAppQuotesCount} ${qWord} antes de Lumen.`;
            } else {
                preAppNoteEl.classList.add('hidden');
                preAppNoteEl.textContent = '';
            }
        }

        if (accAccordion && listEl && countEl) {
            if (ledger.entriesCount > 0) {
                const esc = window.escapeHtml || ((s) => String(s ?? ''));
                accAccordion.classList.remove('hidden');
                countEl.textContent = String(ledger.entriesCount);
                listEl.innerHTML = ledger.entries.map(item => {
                    const tagType = item.isPreAppEstimate
                        ? 'Estimado'
                        : (item.isExtraordinary
                            ? 'Abono extra'
                            : (item.isLibranza ? 'Libranza' : (item.isBridgePay ? 'Pago tercero' : 'Cuota')));
                    const pills = [];
                    if (item.principal > 0) pills.push(`<span class="debt-ledger-pill is-cap privacy-sensitive">Cap: ${esc(formatMoney(item.principal))}</span>`);
                    if (item.interest > 0) pills.push(`<span class="debt-ledger-pill is-int privacy-sensitive">Int: ${esc(formatMoney(item.interest))}</span>`);
                    if (item.extraFees > 0) pills.push(`<span class="debt-ledger-pill privacy-sensitive">Seg/Otros: ${esc(formatMoney(item.extraFees))}</span>`);

                    return `
                        <div class="debt-ledger-row">
                            <div class="debt-ledger-row-top">
                                <span style="color:var(--text-main); font-weight:700; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                                    ${esc(item.dateLabel)} <small style="color:var(--text-muted); font-weight:600;">· ${item.isPreAppEstimate ? 'Est. previo' : `${esc(tagType)} (${esc(item.sourceName)})`}</small>
                                </span>
                                <strong class="privacy-sensitive" style="color:var(--text-main); white-space:nowrap; flex-shrink:0;">${esc(formatMoney(item.total))}</strong>
                            </div>
                            <div class="debt-ledger-pills">${pills.join('')}</div>
                        </div>
                    `;
                }).join('');
            } else {
                accAccordion.classList.add('hidden');
                accAccordion.removeAttribute('open');
                listEl.innerHTML = '';
                countEl.textContent = '0';
            }
        }
    };

    window.addEventListener('lumen:vault-locked', () => {
        const listEl = document.getElementById('detail-debt-history-list');
        if (listEl) listEl.innerHTML = '';
        document.getElementById('detail-debt-paid-ledger-box')?.classList.add('hidden');
    });

    const bindDebtDetailEnhancers = () => {
        const baseOpenAccountDetail = window.openAccountDetail;
        if (typeof baseOpenAccountDetail === 'function' && !baseOpenAccountDetail._debtLedgerWrapped) {
            const wrappedOpenAccountDetail = function (accountId, originType = 'home') {
                const out = baseOpenAccountDetail.call(this, accountId, originType);
                renderDebtPrePaidDetailButton(accountId);
                renderDebtContributionsLedgerUI(accountId);
                return out;
            };
            wrappedOpenAccountDetail._debtLedgerWrapped = true;
            window.openAccountDetail = wrappedOpenAccountDetail;
        }
    };
    if (typeof queueMicrotask === 'function') {
        queueMicrotask(bindDebtDetailEnhancers);
    } else {
        Promise.resolve().then(bindDebtDetailEnhancers);
    }
})();
// ============================================================
// MÓDULO 18: CUOTA DE MANEJO EN CUENTAS DE AHORROS Y CORRIENTE
// ============================================================
(() => {
    const syncNewMgmtUI = () => {
        const subType = document.getElementById('new-account-subtype')?.value || 'savings';
        const eligible = subType === 'savings' || subType === 'checking';
        const box = document.getElementById('new-account-mgmt-box');
        const chk = document.getElementById('new-account-has-mgmt-fee');
        const fields = document.getElementById('new-account-mgmt-fields');
        const wType = document.getElementById('new-account-mgmt-waiver-type')?.value || 'none';
        const wBox = document.getElementById('new-account-mgmt-waiver-box');
        const wLbl = document.getElementById('new-account-mgmt-waiver-label');

        if (!box) return;
    box.classList.toggle('hidden', !eligible);
    if (!eligible && chk) chk.checked = false;
    if (fields) fields.classList.toggle('hidden', !(eligible && chk?.checked));
    if (wBox) wBox.classList.toggle('hidden', wType === 'none' || wType === 'agreement');
    if (wLbl) {
        wLbl.textContent = wType === 'monthly_income'
            ? 'Ingresos mínimos al mes para exonerar ($)'
            : 'Saldo mínimo en cuenta para exonerar ($)';
    }
};

document.getElementById('new-account-subtype')?.addEventListener('change', syncNewMgmtUI);
document.getElementById('new-account-has-mgmt-fee')?.addEventListener('change', syncNewMgmtUI);
document.getElementById('new-account-mgmt-waiver-type')?.addEventListener('change', syncNewMgmtUI);
const syncNewAccountCurrencyUI = () => {
    const c = String(document.getElementById('new-account-currency')?.value || 'COP').toUpperCase();
    const lbl = document.getElementById('new-account-initial-label');
    if (lbl) lbl.textContent = c !== 'COP' ? `Saldo inicial (${c})` : 'Saldo inicial ($)';
    document.getElementById('new-account-gmf-box')?.classList.toggle('hidden', c !== 'COP');
};
document.getElementById('new-account-currency')?.addEventListener('change', syncNewAccountCurrencyUI);
document.getElementById('add-account-form')?.addEventListener('reset', () => setTimeout(() => { syncNewMgmtUI(); syncNewAccountCurrencyUI(); }, 20));
syncNewMgmtUI();
syncNewAccountCurrencyUI();

const syncEditWaiverUI = () => {
    const wType = document.getElementById('edit-account-mgmt-waiver-type')?.value || 'none';
    const wBox = document.getElementById('edit-account-mgmt-waiver-box');
    const wLbl = document.getElementById('edit-account-mgmt-waiver-label');
    if (wBox) wBox.classList.toggle('hidden', wType === 'none' || wType === 'agreement');
    if (wLbl) {
        wLbl.textContent = wType === 'monthly_income'
            ? 'Ingresos mínimos al mes para exonerar ($)'
            : 'Saldo mínimo en cuenta para exonerar ($)';
    }
};

    const renderEditMgmtStatusBox = (acc) => {
        const statusBox = document.getElementById('edit-account-mgmt-status-box');
        if (!statusBox || !acc || typeof evaluateAccountMgmtFeeCycle !== 'function') return;
        if (!acc.hasMgmtFee || round2(acc.mgmtFee || 0) <= 0) {
            statusBox.innerHTML = '';
            return;
        }

        const mId = getMonthId(currentDate);
        const st = evaluateAccountMgmtFeeCycle(acc, mId, null, currentDate);
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        let toneBg = 'var(--accent-soft)';
        let toneColor = 'var(--accent)';
        let title = `Pendiente • Día ${st.day}`;
        let desc = st.autoCharge
            ? (st.insufficientFunds
                ? `Saldo insuficiente (${formatMoney(st.balance)}) para el cobro automático de ${formatMoney(st.amount)}.`
                : `Se descontará automáticamente (${formatMoney(st.amount)}) el día ${st.day}.`)
            : `Cobro manual programado (${formatMoney(st.amount)}) para el día ${st.day}.`;

        if (st.status === 'charged') {
            toneBg = 'var(--positive-bg)'; toneColor = 'var(--positive)';
            title = 'Cobrada este mes';
            desc = `Ya se descontó ${formatMoney(st.amount)} en ${mId}.`;
        } else if (st.status === 'waived') {
            toneBg = 'var(--positive-bg)'; toneColor = 'var(--positive)';
            title = 'Exonerada este mes';
            desc = esc(st.waiverLabel || 'Cumple condición de exoneración.');
        } else if (st.status === 'skipped') {
            toneBg = 'rgba(245, 158, 11, 0.14)'; toneColor = '#d97706';
            title = 'Omitida este mes';
            desc = 'No se descontará ni restará en Libre Seguro este mes.';
        } else if (st.status === 'in_trash') {
            toneBg = 'rgba(245, 158, 11, 0.14)'; toneColor = '#d97706';
            title = 'En Papelera este mes';
            desc = 'El cobro de este mes fue enviado a la Papelera y no se repetirá solo.';
        } else if (st.status === 'before_config') {
            toneBg = 'var(--hover-bg)'; toneColor = 'var(--text-muted)';
            title = `Inicia el próximo mes • Día ${st.day}`;
            desc = `Como el día ${st.day} ya pasó cuando la activaste, el cobro automático (${formatMoney(st.amount)}) arrancará el próximo ciclo. Si deseas registrarlo también en este mes, toca "Cobrar este mes".`;
        } else if (st.insufficientFunds) {
            toneBg = 'var(--negative-bg)'; toneColor = 'var(--negative)';
            title = 'Saldo insuficiente';
        }

        const actionsHtml = st.status === 'charged'
            ? ''
            : `
                <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">
                    <button type="button" id="btn-charge-acc-mgmt-now" class="mini-action-btn" style="flex:1; justify-content:center; font-weight:800; color:var(--accent);">Cobrar este mes</button>
                    <button type="button" id="btn-toggle-skip-acc-mgmt" class="mini-action-btn" style="flex:1; justify-content:center;">${st.status === 'skipped' ? 'Reactivar mes' : 'Omitir mes'}</button>
                    <button type="button" id="btn-ics-acc-mgmt" class="mini-action-btn" style="justify-content:center;" title="Alarma de calendario">Alarma (.ics)</button>
                </div>
            `;

        statusBox.innerHTML = `
            <div style="padding:9px 11px; border-radius:11px; background:${toneBg}; font-size:0.7188rem; line-height:1.4;">
                <strong style="display:block; color:${toneColor}; margin-bottom:2px;">${title}</strong>
                <span style="color:var(--text-main);">${desc}</span>
                ${actionsHtml}
            </div>
        `;

        statusBox.querySelector('#btn-charge-acc-mgmt-now')?.addEventListener('click', () => {
            const res = chargeAccountMgmtFee(acc.id, mId, { allowManualOverride: true });
            if (res.ok) {
                updateDashboard();
                openAccountDetail(acc.id, lastAccountViewOrigin);
            }
        });

        statusBox.querySelector('#btn-toggle-skip-acc-mgmt')?.addEventListener('click', () => {
            if (!Array.isArray(acc.mgmtFeeSkippedMonths)) acc.mgmtFeeSkippedMonths = [];
            if (acc.mgmtFeeSkippedMonths.includes(mId)) {
                acc.mgmtFeeSkippedMonths = acc.mgmtFeeSkippedMonths.filter(x => x !== mId);
            } else {
                acc.mgmtFeeSkippedMonths.push(mId);
            }
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            updateDashboard();
            renderEditMgmtStatusBox(acc);
        });

        statusBox.querySelector('#btn-ics-acc-mgmt')?.addEventListener('click', () => {
            if (typeof downloadIcsEvent === 'function' && st.dueDate) {
                const cleanAcc = stripLeadingEmoji(acc.name);
                downloadIcsEvent(`Cuota de manejo ${cleanAcc}`, `Cobro estimado: ${formatMoney(st.amount)} en tu cuenta ${cleanAcc}.`, st.dueDate);
            }
        });
    };

    const populateEditAccountMgmtUI = () => {
        const section = document.getElementById('edit-account-mgmt-section');
        const accId = document.getElementById('reconcile-account-id')?.value || '';
        if (!section || !accId || typeof financeData === 'undefined') return;

        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accId));
        const subType = document.getElementById('edit-account-subtype')?.value || acc?.accountSubType || 'savings';
        const eligible = acc && acc.category === 'asset' && acc.id !== 'Efectivo' && !String(acc.id).startsWith('CxC_') && (subType === 'savings' || subType === 'checking');

        section.classList.toggle('hidden', !eligible);
        if (!eligible) return;

        const chk = document.getElementById('edit-account-has-mgmt-fee');
        const fields = document.getElementById('edit-account-mgmt-fields');
        const feeInp = document.getElementById('edit-account-mgmt-fee');
        const dayInp = document.getElementById('edit-account-mgmt-day');
        const autoChk = document.getElementById('edit-account-mgmt-auto');
        const wTypeSel = document.getElementById('edit-account-mgmt-waiver-type');
        const wAmtInp = document.getElementById('edit-account-mgmt-waiver-amt');

        if (chk) chk.checked = !!acc.hasMgmtFee;
        if (fields) fields.classList.toggle('hidden', !acc.hasMgmtFee);
        if (feeInp) feeInp.value = acc.mgmtFee > 0 ? formatNumberInput(acc.mgmtFee) : '';
        if (dayInp) dayInp.value = acc.mgmtFeeDay || 15;
        if (autoChk) autoChk.checked = acc.mgmtFeeAutoCharge !== false;
        if (wTypeSel) wTypeSel.value = acc.mgmtFeeWaiverType || 'none';
        if (wAmtInp) wAmtInp.value = acc.mgmtFeeWaiverAmount > 0 ? formatNumberInput(acc.mgmtFeeWaiverAmount) : '';

        syncEditWaiverUI();
        renderEditMgmtStatusBox(acc);
    };

    document.getElementById('edit-account-has-mgmt-fee')?.addEventListener('change', (e) => {
        const fields = document.getElementById('edit-account-mgmt-fields');
        if (fields) fields.classList.toggle('hidden', !e.target.checked);
        if (!e.target.checked) {
            const accId = document.getElementById('reconcile-account-id')?.value || '';
            const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accId));
            if (acc && acc.hasMgmtFee) {
                acc.hasMgmtFee = false;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                hasUnsavedChanges = false;
                updateDashboard();
            }
        }
    });

    document.getElementById('edit-account-mgmt-waiver-type')?.addEventListener('change', syncEditWaiverUI);

    document.getElementById('edit-account-subtype')?.addEventListener('change', (e) => {
        const sub = e.target.value;
        const accId = document.getElementById('reconcile-account-id')?.value || '';
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accId));
        if (acc && sub !== 'savings' && sub !== 'checking' && acc.hasMgmtFee) {
            acc.hasMgmtFee = false;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
        }
        setTimeout(populateEditAccountMgmtUI, 20);
    });

    document.getElementById('btn-save-account-mgmt-fee')?.addEventListener('click', () => {
        const accId = document.getElementById('reconcile-account-id')?.value || '';
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accId));
        if (!acc) return;

        const enabled = !!document.getElementById('edit-account-has-mgmt-fee')?.checked;
        const feeVal = parseMoneyInput(document.getElementById('edit-account-mgmt-fee')?.value);
        const dayVal = Math.max(1, Math.min(31, parseInt(document.getElementById('edit-account-mgmt-day')?.value, 10) || 15));
        const autoVal = !!document.getElementById('edit-account-mgmt-auto')?.checked;
        const wType = document.getElementById('edit-account-mgmt-waiver-type')?.value || 'none';
        const wAmt = (wType !== 'none' && wType !== 'agreement') ? parseMoneyInput(document.getElementById('edit-account-mgmt-waiver-amt')?.value) : 0;

        if (enabled && feeVal <= 0) {
            alert('Ingresa un valor mayor a $0 para la cuota de manejo.');
            return;
        }

        const wasEnabled = !!acc.hasMgmtFee;
        acc.hasMgmtFee = enabled;
        acc.mgmtFee = enabled ? feeVal : 0;
        acc.mgmtFeeDay = dayVal;
        acc.mgmtFeeAutoCharge = autoVal;
        acc.mgmtFeeWaiverType = enabled ? wType : 'none';
        acc.mgmtFeeWaiverAmount = enabled ? wAmt : 0;
        if (enabled && (!wasEnabled || !acc.mgmtFeeConfiguredAt)) {
            acc.mgmtFeeConfiguredAt = new Date().toLocaleDateString('en-CA');
        }
        if (!Array.isArray(acc.mgmtFeeSkippedMonths)) acc.mgmtFeeSkippedMonths = [];

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        updateDashboard();
        renderEditMgmtStatusBox(acc);

        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.textContent = enabled ? 'Cuota de manejo guardada' : 'Cuota de manejo desactivada';
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2200);
    });

    // Sincronizar automáticamente cuando se abre el detalle de cualquier cuenta
    const detailView = document.getElementById('account-detail-view');
    if (detailView) {
        new MutationObserver(() => {
            if (!detailView.classList.contains('hidden')) {
                setTimeout(populateEditAccountMgmtUI, 25);
            }
        }).observe(detailView, { attributes: true, attributeFilter: ['class'] });
    }

    // Inyectar píldora visual sutil en la lista de Cuentas (#accounts-summary-list)
    const decorateAccountMgmtBadges = () => {
        const listEl = document.getElementById('accounts-summary-list');
        if (!listEl || typeof evaluateAccountMgmtFeeCycle !== 'function') return;
        const mId = getMonthId(currentDate);
        listEl.querySelectorAll('.acc-list-item[data-lumen-args]').forEach(row => {
            if (row.querySelector('.acc-mgmt-pill')) return;
            let accId = '';
            try { accId = JSON.parse(row.getAttribute('data-lumen-args') || '[]')[0] || ''; } catch { return; }
            const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accId));
            if (!acc || !isAccountMgmtFeeEligible(acc) || !acc.hasMgmtFee) return;
            const st = evaluateAccountMgmtFeeCycle(acc, mId, null, currentDate);
            if (!st.enabled) return;

            const footerRow = row.lastElementChild;
            if (!footerRow) return;
            const pill = document.createElement('small');
            pill.className = 'acc-mgmt-pill';
            pill.style.cssText = 'margin-right:auto; font-size:0.6562rem; font-weight:700; color:' +
                (st.status === 'waived' || st.status === 'charged' ? 'var(--positive)' : 'var(--text-muted)') + ';';
            pill.textContent = st.status === 'waived'
                ? 'Manejo exonerado'
                : (st.status === 'charged'
                    ? `Manejo cobrado (${formatCompact(st.amount)})`
                    : (st.status === 'before_config'
                        ? `Manejo desde próx. mes (Día ${st.day})`
                        : `Manejo: ${formatCompact(st.amount)} • Día ${st.day}`));
            footerRow.prepend(pill);
        });
    };

    const accListEl = document.getElementById('accounts-summary-list');
    if (accListEl) {
        new MutationObserver(decorateAccountMgmtBadges).observe(accListEl, { childList: true });
    }
})();

// Garantizar que Cuentas y Liquidez NUNCA abra con ambas sub-vistas en .hidden y ocupe el 100% del alto
const accModalFix = document.getElementById('accounts-modal');
if (accModalFix) {
    const resetAccountsView = () => {
        document.getElementById('account-detail-view')?.classList.add('hidden');
        document.getElementById('accounts-list-view')?.classList.remove('hidden');
    };

    const expandAccountDetailScroll = () => {
        const detailView = document.getElementById('account-detail-view');
        if (!detailView || detailView.classList.contains('hidden')) return;
        detailView.style.setProperty('max-height', 'none', 'important');
        detailView.style.setProperty('margin-bottom', '0', 'important');

        const scrollChild = Array.from(detailView.children).find(el => {
            const ov = window.getComputedStyle(el).overflowY;
            return ov === 'auto' || ov === 'scroll';
        });
        if (scrollChild) {
            scrollChild.style.setProperty('flex', '1 1 auto', 'important');
            scrollChild.style.setProperty('min-height', '0', 'important');
            scrollChild.style.setProperty('max-height', 'none', 'important');
            scrollChild.style.setProperty('height', 'auto', 'important');
            scrollChild.style.setProperty('margin-bottom', '0', 'important');
            scrollChild.style.setProperty('padding-bottom', 'calc(20px + env(safe-area-inset-bottom, 0px))', 'important');
        }
    };
    
    // 1. Si hace clic en el fondo oscuro (por fuera) o en cualquier botón "Cerrar"
    accModalFix.addEventListener('click', (e) => {
        if (e.target === accModalFix) resetAccountsView();
    });
    accModalFix.querySelectorAll('.btn-close-modal').forEach(btn => {
        btn.addEventListener('click', resetAccountsView);
    });

    // 2. Vigilar apertura del modal y de la vista de detalle
    const accObserver = new MutationObserver(() => {
        if (!accModalFix.classList.contains('hidden')) {
            const listView = document.getElementById('accounts-list-view');
            const detailView = document.getElementById('account-detail-view');
            if (listView?.classList.contains('hidden') && detailView?.classList.contains('hidden')) {
                resetAccountsView();
            }
            expandAccountDetailScroll();
        }
    });
    accObserver.observe(accModalFix, { attributes: true, attributeFilter: ['class'] });

    const detailViewEl = document.getElementById('account-detail-view');
    if (detailViewEl) {
        new MutationObserver(expandAccountDetailScroll).observe(detailViewEl, { attributes: true, attributeFilter: ['class'] });
    }
}
// Vista previa de Comisión por Avance al transferir desde Tarjeta de Crédito
const renderTransactionTcAdvancePreview = () => {
    const type = document.getElementById('type')?.value || 'expense';
    const accountId = document.getElementById('account')?.value || '';
    const toAccountId = document.getElementById('to-account')?.value || '';
    const rawAmt = parseMoneyInput(document.getElementById('amount')?.value);
    const editId = document.getElementById('edit-id')?.value;

    let box = document.getElementById('tx-tc-advance-fee-box');
    const acc = typeof getAccountObj === 'function' ? getAccountObj(accountId) : null;
    const feeAmt = (acc && acc.category === 'credit_card' && acc.hasAdvanceFee) ? round2(acc.advanceFee || 0) : 0;

    if (window.LumenSecurity?.isVaultLocked?.() || editId || type !== 'transfer' || feeAmt <= 0 || !toAccountId || toAccountId === accountId || String(toAccountId).startsWith('CxC_') || rawAmt <= 0) {
        if (box) {
            box.classList.add('hidden');
            box.innerHTML = '';
        }
        return;
    }

    if (!box) {
        box = document.createElement('div');
        box.id = 'tx-tc-advance-fee-box';
        box.className = 'glass-sub-box';
        box.style.cssText = 'margin-bottom:12px; padding:10px 12px; border-color:rgba(245, 158, 11, 0.35); background:rgba(245, 158, 11, 0.08);';
        const anchor = document.getElementById('tx-gmf-impact-box') || document.getElementById('amount')?.closest('.form-group');
        if (anchor) anchor.insertAdjacentElement('afterend', box);
    }

    const escAdv = window.escapeHtml || ((s) => String(s ?? ''));
    const fmtAdvPriv = (v) => `<span class="privacy-sensitive">${escAdv(formatMoney(v))}</span>`;
    const fxRate = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP')
        ? ((financeData.exchangeRates && financeData.exchangeRates[activeTxCurrency]) || (activeTxCurrency === 'USD' ? 4150 : 4420))
        : 1;
    const amountCop = round2(rawAmt * fxRate);
    const toAcc = typeof getAccountObj === 'function' ? getAccountObj(toAccountId) : null;
    const destName = escAdv(toAcc ? stripLeadingEmoji(toAcc.name) : 'Cuenta destino');
    const cardName = escAdv(stripLeadingEmoji(acc.name));
    const prevChecked = document.getElementById('tx-apply-tc-advance-fee')?.checked !== false;
    const totalCardCharge = prevChecked ? round2(amountCop + feeAmt) : amountCop;

    box.classList.remove('hidden');
    box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:5px;">
            <span style="font-size:0.7188rem; font-weight:800; color:#d97706;">Comisión por avance (${cardName}):</span>
            <strong class="negative" style="font-size:0.7812rem; white-space:nowrap;">+ ${fmtAdvPriv(feeAmt)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.6875rem; color:var(--text-muted); margin-bottom:3px;">
            <span>Recibe ${destName}:</span>
            <strong class="positive">${fmtAdvPriv(amountCop)}</strong>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7188rem; padding-bottom:6px; margin-bottom:6px; border-bottom:1px dashed rgba(245, 158, 11, 0.3);">
            <span style="color:var(--text-main); font-weight:700;">Total cargado a la tarjeta:</span>
            <strong style="color:var(--text-main);">${fmtAdvPriv(totalCardCharge)}</strong>
        </div>
        <label style="display:flex; align-items:center; gap:7px; font-size:0.6875rem; font-weight:700; color:var(--text-main); cursor:pointer;">
            <input type="checkbox" id="tx-apply-tc-advance-fee" ${prevChecked ? 'checked' : ''} style="width:15px; height:15px; accent-color:#d97706;">
            <span>Sumar comisión por avance a la deuda de la tarjeta</span>
        </label>
    `;

    box.querySelector('#tx-apply-tc-advance-fee')?.addEventListener('change', renderTransactionTcAdvancePreview);
};

['amount', 'account', 'to-account', 'type'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('input', renderTransactionTcAdvancePreview);
        el.addEventListener('change', renderTransactionTcAdvancePreview);
    }
});

// ==========================================
// MÓDULO 16: RECOMENDADOR INTELIGENTE DE SALIDA DE DEUDAS
// ==========================================
const renderDebtPlannerSmartRecommendation = () => {
    const box = document.getElementById('planner-smart-recommendation');
    const methodSel = document.getElementById('planner-method');
    if (!box || !methodSel || typeof financeData === 'undefined') return;

    const activeDebts = (financeData.customAccounts || [])
        .filter(a => (a.category === 'debt' || a.category === 'credit_card') && round2(currentBalances[a.id] || 0) > 0)
        .map(a => {
            const bal = round2(currentBalances[a.id] || 0);
            const isCard = a.category === 'credit_card';
            const rawRate = parseFloat(isCard ? (a.rate ?? 0) : (a.debtRate ?? a.interestRate ?? 0)) || 0;
            const rType = isCard ? (a.rateType || 'monthly') : (a.debtRateType || 'monthly');
            const eaRate = rawRate <= 0
                ? 0
                : (rType === 'monthly' ? round2((Math.pow(1 + rawRate / 100, 12) - 1) * 100) : round2(rawRate));
            const minQuota = isCard
                ? (typeof calculateCardMinPaymentEstimate === 'function' ? calculateCardMinPaymentEstimate(a, bal).totalMinPayment : 0)
                : (typeof getDebtMonthlyQuotaBreakdown === 'function' ? getDebtMonthlyQuotaBreakdown(a, bal).totalQuota : (a.debtMonthlyPayment || 0));
            const rawLabel = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(a.name) : a.name;
            return {
                id: a.id,
                name: String(rawLabel ?? ''),
                bal,
                eaRate,
                minQuota: round2(minQuota)
            };
        })
        .filter(d => d.eaRate > 0);

    if (activeDebts.length === 0) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    const byRate = [...activeDebts].sort((a, b) => b.eaRate - a.eaRate || a.bal - b.bal);
    const byBalance = [...activeDebts].sort((a, b) => a.bal - b.bal || b.eaRate - a.eaRate);

    const topAvalanche = byRate[0];
    const topSnowball = byBalance[0];
    const currentMethod = methodSel.value || 'avalanche';

    let recMethod = 'avalanche';
    let recTitle = 'Te conviene más: Método Avalancha';
    let recReason = '';

    const escPlan = window.escapeHtml || ((s) => String(s ?? ''));
    const safeAvalName = escPlan(topAvalanche.name);
    const safeSnowName = escPlan(topSnowball.name);

    if (activeDebts.length === 1 || topAvalanche.id === topSnowball.id) {
        recMethod = 'avalanche';
        recTitle = 'Punto de partida ideal: Método Avalancha';
        recReason = activeDebts.length === 1
            ? `Solo tienes una obligación con interés activo (<b>${safeAvalName}</b> al <b>${String(topAvalanche.eaRate).replace('.', ',')}% E.A.</b>), así que ambos métodos siguen exactamente la misma ruta.`
            : `Tu deuda más cara (<b>${safeAvalName}</b>, ${String(topAvalanche.eaRate).replace('.', ',')}% E.A.) también es la de menor saldo (<b>${formatCompact(topAvalanche.bal)}</b>). Ambos métodos la atacan primero.`;
    } else {
        const rateSpread = round2(topAvalanche.eaRate - topSnowball.eaRate);
        const cap = typeof computeDetailedBorrowingCapacity === 'function'
            ? computeDetailedBorrowingCapacity(getMonthId(currentDate))
            : { usedPct: 0, freeCashFlow: 1 };
        const highBurden = cap.usedPct > 35 || cap.freeCashFlow < 0;
        const quickWin = topSnowball.bal <= Math.max(1500000, topAvalanche.bal * 0.35);

        if (activeDebts.length >= 3 && highBurden && quickWin && rateSpread < 10) {
            recMethod = 'snowball';
            recTitle = 'Te conviene más: Método Bola de Nieve';
            recReason = `Tu carga de deuda está al <b>${String(cap.usedPct).replace('.', ',')}%</b> y tienes ${activeDebts.length} obligaciones activas. Liquidar primero <b>${safeSnowName}</b> (<b>${formatCompact(topSnowball.bal)}</b>) libera rápido una cuota de <b>${formatCompact(topSnowball.minQuota)}/mes</b> y te da oxígeno en caja.`;
        } else {
            recMethod = 'avalanche';
            recTitle = 'Te conviene más: Método Avalancha';
            recReason = `<b>${safeAvalName}</b> tiene una tasa del <b>${String(topAvalanche.eaRate).replace('.', ',')}% E.A.</b> (${String(rateSpread).replace('.', ',')} puntos más cara que <b>${safeSnowName}</b>). Priorizarla evita que los intereses sigan creciendo y maximiza tu ahorro total.`;
        }
    }

    const isApplied = currentMethod === recMethod;
    const targetLabel = recMethod === 'avalanche' ? 'Avalancha' : 'Bola de Nieve';

    box.classList.remove('hidden');
    box.innerHTML = `
        <div class="planner-smart-rec-card">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
                <span style="font-size:0.5938rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--accent);">Sugerencia según tus finanzas</span>
                ${isApplied
                    ? `<span class="widget-badge good" style="font-size:0.5938rem; padding:2px 7px;">✓ Activo</span>`
                    : `<button type="button" id="btn-apply-rec-method" class="mini-action-btn" style="font-size:0.625rem; padding:3px 8px;">Usar ${targetLabel}</button>`}
            </div>
            <strong style="display:block; font-size:0.7812rem; font-weight:800; color:var(--text-main); margin-bottom:3px;">${recTitle}</strong>
            <small style="display:block; font-size:0.6875rem; color:var(--text-muted); line-height:1.4;">${recReason}</small>
        </div>
    `;

    box.querySelector('#btn-apply-rec-method')?.addEventListener('click', () => {
        methodSel.value = recMethod;
        methodSel.dispatchEvent(new Event('change'));
    });
};

const debtPlannerModalEl = document.getElementById('debt-planner-modal');
if (debtPlannerModalEl) {
    const plannerObs = new MutationObserver(() => {
        if (!debtPlannerModalEl.classList.contains('hidden')) {
            renderDebtPlannerSmartRecommendation();
        }
    });
    plannerObs.observe(debtPlannerModalEl, { attributes: true, attributeFilter: ['class'] });
    document.getElementById('planner-method')?.addEventListener('change', renderDebtPlannerSmartRecommendation);
}
// ==========================================
// MÓDULO 17: CUADRE RÁPIDO DE EXTRACTO DE TARJETA / CUPO
// ==========================================
if (!window._lumenE1PatrimonyBackBound) {
    window._lumenE1PatrimonyBackBound = true;
    const e1Modals = [
        'accounts-modal', 'cards-modal', 'debts-modal', 'receivables-modal', 'assets-modal', 'cdt-modal',
        'health-modal', 'annual-control-modal', 'expenses-modal', 'trash-modal', 'full-calendar-modal', 'cash-projection-modal'
    ];
    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#side-drawer')) {
            e1Modals.forEach((mId) => {
                const el = document.getElementById(mId);
                if (el) el.dataset.returnDrawer = '1';
            });
            return;
        }
        if (ev.target?.closest?.('#dashboard-widgets-container')) {
            e1Modals.forEach((mId) => {
                const el = document.getElementById(mId);
                if (el) el.dataset.returnDrawer = '0';
            });
            return;
        }

        if (ev.target?.closest?.('#back-cdt-modal-btn')) {
            ev.stopPropagation();
            const yieldsView = document.getElementById('cdt-yields-view');
            const mainView = document.getElementById('cdt-main-view');
            if (yieldsView && !yieldsView.classList.contains('hidden')) {
                yieldsView.classList.add('hidden');
                mainView?.classList.remove('hidden');
                return;
            }
            const cdtM = document.getElementById('cdt-modal');
            if (window._returnToMonthlyRecapAfterCdt) {
                document.getElementById('close-cdt-modal-btn')?.click();
                return;
            }
            cdtM?.classList.add('hidden');
            if (cdtM?.dataset.returnDrawer === '1' && typeof openSideDrawer === 'function') {
                openSideDrawer();
            }
            return;
        }

        if (ev.target?.closest?.('#back-pocket-history-btn')) {
            ev.stopPropagation();
            document.getElementById('pocket-history-modal')?.classList.add('hidden');
            return;
        }

        const backMap = {
            '#back-accounts-modal-btn': 'accounts-modal',
            '#back-cards-modal-btn': 'cards-modal',
            '#back-debts-modal-btn': 'debts-modal',
            '#back-receivables-modal-btn': 'receivables-modal',
            '#back-assets-modal-btn': 'assets-modal',
            '#back-health-modal-btn': 'health-modal',
            '#back-annual-control-btn': 'annual-control-modal',
            '#back-expenses-modal-btn': 'expenses-modal',
            '#back-trash-modal-btn': 'trash-modal',
            '#back-full-cal-btn': 'full-calendar-modal',
            '#back-cash-proj-btn': 'cash-projection-modal'
        };
        for (const [sel, modalId] of Object.entries(backMap)) {
            if (ev.target?.closest?.(sel)) {
                ev.stopPropagation();
                const m = document.getElementById(modalId);
                m?.classList.add('hidden');
                if (m?.dataset.returnDrawer === '1' && typeof openSideDrawer === 'function') {
                    openSideDrawer();
                }
                return;
            }
        }

        if (ev.target?.closest?.('#account-detail-view .btn-close-modal')) {
            document.getElementById('account-detail-view')?.classList.add('hidden');
            document.getElementById('accounts-list-view')?.classList.remove('hidden');
        }
    }, true);
}

if (!window._lumenCuentasPlannerBackBound) {
    window._lumenCuentasPlannerBackBound = true;
    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#drawer-debt-planner')) {
            const pm = document.getElementById('debt-planner-modal');
            if (pm) pm.dataset.returnTarget = 'drawer';
        } else if (ev.target?.closest?.('#open-debt-planner-btn')) {
            const pm = document.getElementById('debt-planner-modal');
            if (pm) pm.dataset.returnTarget = 'debts';
        } else if (ev.target?.closest?.('#back-debt-planner-btn')) {
            ev.stopPropagation();
            const pm = document.getElementById('debt-planner-modal');
            const target = pm?.dataset.returnTarget || '';
            pm?.classList.add('hidden');
            if (target === 'drawer' && typeof openSideDrawer === 'function') {
                openSideDrawer();
            } else if (target === 'debts') {
                const dm = document.getElementById('debts-modal');
                if (dm) {
                    dm.classList.remove('hidden');
                    let totalLoansDebt = 0;
                    (financeData.customAccounts || []).forEach(a => {
                        if (a.category === 'debt' && currentBalances[a.id] > 0) {
                            totalLoansDebt = round2(totalLoansDebt + currentBalances[a.id]);
                        }
                    });
                    renderDebtsBreakdown?.(currentBalances, totalLoansDebt);
                }
            }
        }
    }, true);
}

window.openCardStatementChargeModal = (acc, currentBal, est) => {
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('cards_expert')) return;
    let modalEl = document.getElementById('card-statement-charge-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'card-statement-charge-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.zIndex = '1395';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    <button type="button" id="back-csc-modal-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <div class="sim-sheet-head-copy">
                        <h3>Cuadrar Cargos del Extracto</h3>
                        <small id="csc-card-subtitle"></small>
                    </div>
                    <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>

                <div class="sim-sheet-body" style="gap:12px;">
                    <div class="pe-csc-bal-row">
                        <span>Deuda actual en la app</span>
                        <strong id="csc-current-bal" class="privacy-sensitive">$ 0,00</strong>
                    </div>

                    <details class="pe-ia-guide">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                                <span>¿Cómo cuadrar tu extracto sin restar a mano?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7188rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:6px;">
                            <span>• <b style="color:var(--text-main);">Pago total del extracto:</b> ingresa el saldo total del corte; la app calcula la diferencia frente a tu saldo actual y descuenta los cargos fijos marcados abajo para no duplicarlos.</span>
                            <span>• <b style="color:var(--text-main);">Ejemplo:</b> si en la app debes <b style="color:var(--text-main);">$ 6.974.470,30</b> y el extracto reporta <b style="color:var(--text-main);">$ 7.190.945,18</b> (diferencia de <b style="color:var(--text-main);">$ 216.474,88</b>) con manejo de <b style="color:var(--text-main);">$ 9.451</b>, el campo de intereses queda en <b style="color:var(--text-main);">$ 207.023,88</b>.</span>
                        </div>
                    </details>

                    <form id="card-statement-charge-form" class="data-form" style="gap:12px; margin:0;">
                        <div class="form-group">
                            <label for="csc-statement-total">Pago total según extracto ($ · opcional)</label>
                            <input type="text" id="csc-statement-total" class="money-input" inputmode="decimal" placeholder="Ej. 7.190.945,18">
                            <small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px;">Calcula automáticamente la diferencia de intereses y seguros frente a tu saldo actual.</small>
                        </div>

                        <div id="csc-auto-fees-box" class="hidden">
                            <div class="pe-flat-list" style="border-top:1px solid var(--border-color); border-bottom:1px solid var(--border-color);">
                                <label class="switch-row pe-flat-row">
                                    <div>
                                        <strong>Incluir cuota de manejo / seguro fijo</strong>
                                        <small id="csc-auto-fees-desc"></small>
                                    </div>
                                    <span class="switch">
                                        <input type="checkbox" id="csc-include-auto-fees" checked>
                                        <span class="slider"></span>
                                    </span>
                                </label>
                            </div>
                        </div>

                        <div class="form-row" style="gap:10px;">
                            <div class="form-group">
                                <label for="csc-extra-charge">Intereses / Cargos extra ($)</label>
                                <input type="text" id="csc-extra-charge" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                            <div class="form-group">
                                <label for="csc-charge-date">Fecha del cargo</label>
                                <input type="date" id="csc-charge-date" required>
                            </div>
                        </div>

                        <div class="dash-strip-grid" style="margin-bottom:4px; background:var(--card-inner-bg);">
                        <div class="dash-strip-item" style="text-align:left; border:none; padding-left:6px;">
                            <small>Total a cargar al saldo</small>
                            <strong id="csc-total-to-charge" class="negative" style="font-size:0.9375rem;">$ 0,00</strong>
                        </div>
                        <div class="dash-strip-item" style="text-align:right; border:none; padding-right:6px;">
                            <small>Nuevo saldo tarjeta</small>
                            <strong id="csc-new-balance" style="font-size:0.9375rem;">$ 0,00</strong>
                        </div>
                    </div>

                    <button type="submit" class="btn btn-primary" style="width:100%;">Cargar al Saldo de la Tarjeta</button>
                </form>
            </div>
        `;
        document.body.appendChild(modalEl);
        modalEl.querySelector('#back-csc-modal-btn')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            modalEl.classList.add('hidden');
        });
        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.add('hidden'); });
        modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => modalEl.classList.add('hidden'));
    }

    const totalAutoFees = round2((est.mgmtFeeAmt || 0) + (est.insuranceAmt || 0));
    document.getElementById('csc-card-subtitle').innerText = stripLeadingEmoji(acc.name);
    document.getElementById('csc-current-bal').innerText = formatMoney(currentBal);

    const stmtInput = document.getElementById('csc-statement-total');
    const extraInput = document.getElementById('csc-extra-charge');
    const autoBox = document.getElementById('csc-auto-fees-box');
    const autoCheck = document.getElementById('csc-include-auto-fees');
    const autoDesc = document.getElementById('csc-auto-fees-desc');
    const dateInput = document.getElementById('csc-charge-date');

    stmtInput.value = '';
    extraInput.value = '';
    dateInput.value = currentDate.toLocaleDateString('en-CA');

    if (totalAutoFees > 0) {
        autoBox.classList.remove('hidden');
        autoCheck.checked = true;
        const parts = [];
        if (est.mgmtFeeAmt > 0) parts.push(`Manejo: ${formatMoney(est.mgmtFeeAmt)}`);
        if (est.insuranceAmt > 0) parts.push(`Seguro: ${formatMoney(est.insuranceAmt)}`);
        autoDesc.innerText = parts.join(' • ');
    } else {
        autoBox.classList.add('hidden');
        autoCheck.checked = false;
    }

    const recalcChargePreview = (fromStatementTotal = false) => {
        const autoAmt = (totalAutoFees > 0 && autoCheck.checked) ? totalAutoFees : 0;
        const stmtVal = parseMoneyInput(stmtInput.value);

        if (fromStatementTotal && stmtVal > 0) {
            const totalDiff = Math.max(0, round2(stmtVal - currentBal));
            const remainingInt = Math.max(0, round2(totalDiff - autoAmt));
            extraInput.value = remainingInt > 0 ? formatNumberInput(remainingInt) : '';
        }

        const extraVal = parseMoneyInput(extraInput.value);
        const totalCharge = round2(autoAmt + extraVal);
        document.getElementById('csc-total-to-charge').innerText = formatMoney(totalCharge);
        document.getElementById('csc-new-balance').innerText = formatMoney(round2(currentBal + totalCharge));
    };

    stmtInput.oninput = () => recalcChargePreview(true);
    extraInput.oninput = () => recalcChargePreview(false);
    autoCheck.onchange = () => recalcChargePreview(parseMoneyInput(stmtInput.value) > 0);
    recalcChargePreview(false);

    document.getElementById('card-statement-charge-form').onsubmit = (e) => {
        e.preventDefault();
        const autoAmt = (totalAutoFees > 0 && autoCheck.checked) ? totalAutoFees : 0;
        const extraVal = parseMoneyInput(extraInput.value);
        const totalCharge = round2(autoAmt + extraVal);

        if (totalCharge <= 0) {
            alert('Ingresa el Pago Total del extracto o un valor de cargos mayor a $ 0.');
            return;
        }

        const chosenDateStr = /^\d{4}-\d{2}-\d{2}$/.test(dateInput.value || '')
        ? dateInput.value
        : currentDate.toLocaleDateString('en-CA');
    const now = new Date();
    const parsedDate = new Date(`${chosenDateStr}T${now.toTimeString().slice(0, 5)}`);
    const txDateObj = Number.isNaN(parsedDate.getTime()) ? now : parsedDate;
    const mId = getMonthId(txDateObj);
    const dateLabel = `${txDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
    const intCat = financeData.categories.expense.find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
    const catName = intCat ? intCat.name : 'Cuotas / Intereses';
    const cleanCardName = stripLeadingEmoji(acc.name);
    const existingIds = new Set(financeData.transactions.map(t => t.id));
    const nextUniqueTxId = (seedOffset) => {
        let candidateId = txDateObj.getTime() + seedOffset;
        while (existingIds.has(candidateId)) {
            candidateId += 1;
        }
        existingIds.add(candidateId);
        return candidateId;
    };

    if (autoAmt > 0) {
        if (est.mgmtFeeAmt > 0) {
            financeData.transactions.push({
                id: nextUniqueTxId(101), monthId: mId, type: 'expense', status: 'closed',
                account: acc.id, category: catName, subcategory: 'General',
                description: `Cuota de manejo (${cleanCardName})`,
                amount: round2(est.mgmtFeeAmt), date: dateLabel, isAdjustment: false
            });
        }
        if (est.insuranceAmt > 0) {
            financeData.transactions.push({
                id: nextUniqueTxId(102), monthId: mId, type: 'expense', status: 'closed',
                account: acc.id, category: catName, subcategory: 'General',
                description: `Seguro vida deudores (${cleanCardName})`,
                amount: round2(est.insuranceAmt), date: dateLabel, isAdjustment: false
            });
        }
    }

    if (extraVal > 0) {
        financeData.transactions.push({
            id: nextUniqueTxId(103), monthId: mId, type: 'expense', status: 'closed',
            account: acc.id, category: catName, subcategory: 'General',
            description: `Intereses y cargos extracto (${cleanCardName})`,
            amount: round2(extraVal), date: dateLabel, isAdjustment: false, isInterestCharge: true
        });
    }

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        modalEl.classList.add('hidden');
        updateDashboard();
        openAccountDetail(acc.id, lastAccountViewOrigin);
    };

    modalEl.classList.remove('hidden');
};

// ==========================================
// MÓDULO 4: CUENTAS, TARJETAS, PRÉSTAMOS, COBROS Y PLAN AVALANCHA
// ==========================================
const resolveHeroSegmentColor = (rawColor) => {
    const parseRgb = (str) => {
        const s = String(str || '').trim();
        const hexM = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
        if (hexM) {
            const h = hexM[1].length === 3
                ? hexM[1].split('').map((c) => c + c).join('')
                : hexM[1];
            return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
        }
        const rgbM = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(s);
        if (rgbM) return [Number(rgbM[1]), Number(rgbM[2]), Number(rgbM[3])];
        return null;
    };
    const relLum = ([r, g, b]) => {
        const ch = [r, g, b].map((v) => {
            const c = v / 255;
            return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    };
    const contrast = (rgbA, rgbB) => {
        const l1 = relLum(rgbA);
        const l2 = relLum(rgbB);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    const mixRgb = (base, target, ratio) => base.map((v, i) => Math.round(v * (1 - ratio) + target[i] * ratio));
    const toHex = ([r, g, b]) => `#${[r, g, b].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('').toUpperCase()}`;

    const segRgb = parseRgb(rawColor);
    if (!segRgb || typeof document === 'undefined') return rawColor;

    const heroBgStr = getComputedStyle(document.documentElement).getPropertyValue('--hero-bg').trim();
    const heroRgb = parseRgb(heroBgStr);
    if (!heroRgb) return rawColor;

    const dist = Math.hypot(
        (segRgb[0] - heroRgb[0]) * 0.85,
        segRgb[1] - heroRgb[1],
        (segRgb[2] - heroRgb[2]) * 0.9
    );
    if (dist >= 45) return rawColor;

    return relLum(heroRgb) > 0.45
        ? toHex(mixRgb(segRgb, [11, 15, 25], 0.36))
        : toHex(mixRgb(segRgb, [255, 255, 255], 0.42));
};

const renderAccountsBreakdown = (balances, totalLiquidity) => {
    const allStandardAssets = sortAlphabeticallyWithDefault(
        financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_'))
    );
    const assets = allStandardAssets.filter(a => !a.isArchived);
    const archivedAssets = allStandardAssets.filter(a => a.isArchived && a.id !== 'Efectivo');

    const accountsLiquidityTotal = round2(
        assets.reduce((sum, acc) => {
            if (acc.excludeFromLiquidity === true) return sum;
            const bal = round2(balances[acc.id] || 0);
            return bal > 0 ? round2(sum + bal) : sum;
        }, 0)
    );

    const liqEl = document.getElementById('accounts-total-liquidity');
    if (liqEl) {
        liqEl.innerHTML = formatMoneyHtml(accountsLiquidityTotal);
        liqEl.className = 'hero-amount privacy-sensitive';
        liqEl.style.color = accountsLiquidityTotal < 0 ? 'var(--sem-danger)' : 'var(--hero-ink)';
        if (typeof fitAmountTextSize === 'function') {
            fitAmountTextSize(liqEl, accountsLiquidityTotal, 30, 19);
        }
    }

    const combinedBar = document.getElementById('combined-bar');
    const combinedLegend = document.getElementById('combined-legend');
    const list = document.getElementById('accounts-summary-list');
    if (!combinedBar || !combinedLegend || !list) return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    if (assets.length === 0 && archivedAssets.length === 0) {
        combinedBar.innerHTML = '';
        combinedLegend.innerHTML = '';
        list.innerHTML = '<div class="extra-widget-empty">No tienes cuentas registradas todavía.</div>';
        syncDefaultAccountSwitchesUI();
        return;
    }

    const paletteSvg = window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('palette', 14) : renderIcon('sliders', 13);
    const barParts = [];
    const legendParts = [];
    const listParts = [];

    const resolveGroupLabelForAcc = (acc) => {
        if (!acc || acc.id === 'Efectivo' || acc.accountSubType === 'cash') return 'Efectivo';
        const explicit = typeof getAccountInstitutionGroup === 'function' ? getAccountInstitutionGroup(acc) : String(acc.institutionGroup || '').trim();
        if (explicit) return explicit;
        const brand = typeof resolveInstitutionBrandMeta === 'function' ? resolveInstitutionBrandMeta(acc.name || '') : null;
        return brand?.label || 'Otras entidades';
    };

    const resolveEntityGroupLabel = (rawEntity) => {
        const clean = typeof normalizeInstitutionGroup === 'function' ? normalizeInstitutionGroup(rawEntity) : String(rawEntity || '').trim();
        if (!clean) return '';
        const brand = typeof resolveInstitutionBrandMeta === 'function' ? resolveInstitutionBrandMeta(clean) : null;
        return brand?.label || clean;
    };

    const nestedPocketsByBank = new Map();
    const nestedCdtsByBank = new Map();
    (financeData.pockets || []).forEach((pk) => {
        const gLbl = resolveEntityGroupLabel(pk?.entity || '');
        if (!gLbl) return;
        const k = gLbl.toLowerCase();
        if (!nestedPocketsByBank.has(k)) nestedPocketsByBank.set(k, []);
        nestedPocketsByBank.get(k).push(pk);
    });
    try {
        const rawCdts = JSON.parse(localStorage.getItem('lumen_cdts_v1') || '[]');
        (Array.isArray(rawCdts) ? rawCdts : []).filter((c) => c && c.estado !== 'liquidado').forEach((cdt) => {
            const gLbl = resolveEntityGroupLabel(cdt.entidad || '');
            if (!gLbl) return;
            const k = gLbl.toLowerCase();
            if (!nestedCdtsByBank.has(k)) nestedCdtsByBank.set(k, []);
            nestedCdtsByBank.get(k).push(cdt);
        });
    } catch (_) {}

    const groupByBankOn = Boolean(financeData.preferences?.groupAccountsByBank)
        && (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('accounts_groups'));
    const distinctBanks = new Set(assets.map(resolveGroupLabelForAcc));
    const hasNestedInAnyBank = assets.some((a) => {
        const k = resolveGroupLabelForAcc(a).toLowerCase();
        return nestedPocketsByBank.has(k) || nestedCdtsByBank.has(k);
    });
    const canOfferBankGrouping = (assets.length >= 2 && (distinctBanks.size < assets.length || assets.some(a => Boolean(a.institutionGroup)))) || hasNestedInAnyBank;
    const remSummary = typeof getRemuneratedPortfolioSummary === 'function' ? getRemuneratedPortfolioSummary(balances) : null;

    if ((remSummary && remSummary.count > 0 && remSummary.totalMonthlyNet > 0) || canOfferBankGrouping) {
        const remBadgeHtml = (remSummary && remSummary.count > 0 && remSummary.totalMonthlyNet > 0)
            ? `<span data-min-mode="expert" style="font-size:0.7188rem; font-weight:700; color:var(--sem-income);">Remuneradas: <b class="privacy-sensitive">+${formatMoneyHtml(remSummary.totalMonthlyNet)}/mes</b> neto est.</span>`
            : `<span style="font-size:0.7188rem; font-weight:700; color:var(--text-muted);">${assets.length} cuentas activas</span>`;
        const grpBtnHtml = canOfferBankGrouping
            ? `<button type="button" class="pill-btn${groupByBankOn ? ' active' : ''}" data-min-mode="intermediate" data-lumen-cmd="toggleGroupAccountsByBank" data-lumen-args="[]" style="font-size:0.6562rem; padding:4px 10px; height:28px; flex-shrink:0;">Agrupar por banco</button>`
            : '';
        listParts.push(`
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px; flex-wrap:wrap;">
                ${remBadgeHtml}
                ${grpBtnHtml}
            </div>
        `);
    }

    const buildAccountRowHtml = (acc) => {
        const balance = round2(balances[acc.id] || 0);
        const isZero = Math.abs(balance) < 0.01;
        const isExcluded = acc.excludeFromLiquidity === true;
        const percentage = (accountsLiquidityTotal > 0 && !isExcluded)
            ? Math.max(0, (balance / accountsLiquidityTotal) * 100)
            : 0;

        const cleanName = stripLeadingEmoji(acc.name || '');
        const safeName = esc(cleanName);
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(acc, acc.id || cleanName)
            : { solid: 'var(--accent)', softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };

        const heroSegColor = resolveHeroSegmentColor(tokens.solid);
        if (percentage > 0) {
            barParts.push(`<div style="width:${percentage.toFixed(2)}%; height:100%; background-color:${escA(heroSegColor)};"></div>`);
        }

        if (!isExcluded) {
            legendParts.push(`
                <span class="accounts-legend-pill">
                    <span class="accounts-legend-dot" style="background-color:${escA(heroSegColor)};"></span>
                    <span>${safeName}</span>
                    <span class="accounts-legend-pct">${percentage.toFixed(0)}%</span>
                </span>`);
        }

        const subParts = [];
        if (!groupByBankOn && acc.institutionGroup) {
            subParts.push(acc.institutionGroup);
        }
        if (acc.id === 'Efectivo' || acc.accountSubType === 'cash') {
            subParts.push('Efectivo · Sin 4x1000');
        } else if (acc.accountSubType === 'wallet') {
            subParts.push('Billetera · 65 UVT');
        } else if (acc.accountSubType === 'checking') {
            subParts.push('Corriente · 4x1000');
        } else {
            subParts.push(acc.gmfExempt ? 'Ahorros · Exenta 4x1000' : 'Ahorros');
        }
        if (acc.isRemunerated && (Number(acc.remuneratedRateEA) || 0) > 0) {
            subParts.push(`${String(round2(acc.remuneratedRateEA)).replace('.', ',')}% E.A.`);
        }
        if (isExcluded) subParts.push('Aislada');
        if (acc.excludeFromStats) subParts.push('Sin gráficas');
        if (acc.hasMgmtFee && round2(acc.mgmtFee || 0) > 0) subParts.push('Manejo');
        if (acc.lastReconciledAt) subParts.push('Arqueo ✓');

        const mateIconHtml = window.LumenUI?.buildEntityIconBoxHtml
            ? window.LumenUI.buildEntityIconBoxHtml({ iconName: 'bank', entity: acc, fallbackKey: acc.id || cleanName, iconSize: 18 })
            : `<span class="entity-icon-box">${renderIcon('bank', 16)}</span>`;

        const detailArgs = escA(JSON.stringify([String(acc.id), 'asset']));
        const paletteArgs = escA(JSON.stringify(['account', String(acc.id), cleanName]));
        const deleteArgs = escA(JSON.stringify([String(acc.id)]));

        const balCls = balance < 0 ? 'is-neg' : (isZero ? 'is-zero' : '');
        const deleteBtnHtml = acc.id !== 'Efectivo'
            ? `<button type="button" class="btn-icon-only" style="color:var(--sem-danger);" title="Eliminar cuenta" aria-label="Eliminar ${escA(cleanName)}" data-lumen-cmd="deleteAccount" data-lumen-args="${deleteArgs}" data-lumen-stop="1">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
               </button>`
            : '';

        const effAccStyle = tokens.cardStyle || acc.cardStyle || 'outline';
        const accStyleCls = effAccStyle === 'solid' ? 'is-solid' : (effAccStyle === 'soft' ? 'is-soft' : 'is-outline');
        const accVarsStyle = `--entity-solid:${escA(tokens.solid)}; --entity-ink:${escA(tokens.inkOnSolid || '#FFFFFF')}; --entity-fg:${escA(tokens.fgOnCard || tokens.solid)}; --entity-soft:${escA(tokens.softBg || 'var(--accent-soft)')};`;

        let gmfMicroHtml = '';
        const gmfInfo = typeof getGmfAccountInfo === 'function' ? getGmfAccountInfo(acc) : null;
        if (gmfInfo && gmfInfo.applies && gmfInfo.capUvt > 0 && gmfInfo.monthlyCapCop > 0) {
            const taxUvt = round2((typeof getTaxParams === 'function' ? getTaxParams()?.uvt : 52374) || 52374);
            const refMonthId = typeof getMonthId === 'function'
                ? getMonthId(typeof viewDate !== 'undefined' && viewDate ? viewDate : currentDate)
                : '';
            const usedCop = (refMonthId && typeof getMonthlyGmfUsedOutflows === 'function')
                ? round2(getMonthlyGmfUsedOutflows(acc.id, refMonthId))
                : 0;
            const usedUvt = taxUvt > 0 ? round2(usedCop / taxUvt) : 0;
            const usedPct = Math.min(100, Math.max(0, Math.round((usedCop / gmfInfo.monthlyCapCop) * 100)));
            const isOverCap = usedCop >= gmfInfo.monthlyCapCop;
            const isNearCap = !isOverCap && usedPct >= 75;
            const toneCls = isOverCap ? 'is-over' : (isNearCap ? 'is-warn' : '');

            const privOn = (typeof isPrivacyMode !== 'undefined' && isPrivacyMode)
                || localStorage.getItem('myFinancesPrivacyMode') === 'true';
            const uvtLabel = usedUvt >= 10
                ? String(Math.round(usedUvt))
                : String(usedUvt.toFixed(1)).replace(/\.0$/, '').replace('.', ',');

            const leftText = privOn
                ? `GMF · **** / ${gmfInfo.capUvt} UVT`
                : (isOverCap
                    ? `GMF · Tope ${gmfInfo.capUvt} UVT superado`
                    : `GMF · ${uvtLabel} / ${gmfInfo.capUvt} UVT`);
            const rightText = privOn ? '**%' : `${usedPct}%`;
            const titleAttr = privOn
                ? ''
                : ` title="Consumo mensual GMF: ${escA(formatMoney(usedCop))} de ${escA(formatMoney(gmfInfo.monthlyCapCop))}"`;

            gmfMicroHtml = `
                <div class="acc-gmf-micro ${toneCls}"${titleAttr}>
                    <div class="acc-gmf-micro-top">
                        <span>${esc(leftText)}</span>
                        <span class="acc-gmf-micro-pct">${esc(rightText)}</span>
                    </div>
                    <div class="acc-gmf-micro-track" aria-hidden="true">
                        <div class="acc-gmf-micro-fill" style="width:${privOn ? 0 : usedPct}%;"></div>
                    </div>
                </div>`;
        }

        const defaultAccStarHtml = acc.isDefault
            ? '<span class="acc-default-star" title="Cuenta predeterminada" aria-label="Cuenta predeterminada" style="display:inline-flex; align-items:center; flex-shrink:0;"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>'
            : '';

        return `
            <article class="acc-mate-row acc-mate-v2 ${accStyleCls}" style="${accVarsStyle}" data-lumen-cmd="openAccountDetail" data-lumen-args="${detailArgs}">
                <div class="acc-card-head">
                    <div class="acc-mate-left">
                        ${mateIconHtml}
                        <div class="acc-mate-title">
                            <span>${safeName}</span>
                            ${defaultAccStarHtml}
                        </div>
                    </div>
                    <div class="acc-card-actions">
                        <button type="button" class="btn-icon-only" title="Cambiar color mate" aria-label="Cambiar color de ${escA(cleanName)}" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${paletteArgs}" data-lumen-stop="1">
                            ${paletteSvg}
                        </button>
                        ${deleteBtnHtml}
                    </div>
                </div>
                ${gmfMicroHtml}
                <div class="acc-card-foot">
                    <span class="acc-mate-sub">${esc(subParts.join(' · '))}</span>
                    <span class="acc-card-bal-wrap">
                        ${(() => {
                            const accCurr = String(acc.currency || 'COP').toUpperCase();
                            if (accCurr !== 'COP' && typeof computeNativeAccountBalance === 'function' && typeof formatForeignCurrency === 'function') {
                                const nat = computeNativeAccountBalance(acc, getMonthId(viewDate));
                                return `<span style="display:flex; flex-direction:column; align-items:flex-end; line-height:1.15;"><strong class="acc-mate-bal privacy-sensitive ${balCls}">${esc(formatForeignCurrency(nat.nativeBalance, accCurr))}</strong><small class="privacy-sensitive" style="font-size:0.625rem; font-weight:700; color:var(--text-muted);">≈ ${esc(formatMoney(balance))} COP</small></span>`;
                            }
                            return `<strong class="acc-mate-bal privacy-sensitive ${balCls}">${formatMoneyHtml(balance)}</strong>`;
                        })()}
                        <span class="acc-card-chevron" aria-hidden="true" style="display:inline-flex; align-items:center;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span>
                    </span>
                </div>
            </article>`;
    };

    if (groupByBankOn) {
        const groupsMap = new Map();
        assets.forEach((acc) => {
            const gLbl = resolveGroupLabelForAcc(acc);
            if (!groupsMap.has(gLbl)) groupsMap.set(gLbl, []);
            groupsMap.get(gLbl).push(acc);
        });
        Array.from(groupsMap.entries()).forEach(([gName, grpAccs]) => {
            const gKey = gName.toLowerCase();
            const grpPockets = nestedPocketsByBank.get(gKey) || [];
            const grpCdts = nestedCdtsByBank.get(gKey) || [];
            const accSum = round2(grpAccs.reduce((s, a) => s + round2(balances[a.id] || 0), 0));
            const pkSum = round2(grpPockets.reduce((s, p) => s + round2((p.principal || 0) + (p.yields || 0)), 0));
            const cdtSum = round2(grpCdts.reduce((s, c) => {
                const st = typeof evaluateCDTStatus === 'function' ? evaluateCDTStatus(c, currentDate) : null;
                return s + round2(st?.valorActualEstimado ?? c.capital ?? 0);
            }, 0));
            const totalEntitySum = round2(accSum + pkSum + cdtSum);
            const totalItemsCount = grpAccs.length + grpPockets.length + grpCdts.length;
            const rowsHtml = grpAccs.map(buildAccountRowHtml).join('');

            let nestedHtml = '';
            if (grpPockets.length > 0 || grpCdts.length > 0) {
                const nestedItems = [];
                grpPockets.forEach((pk) => {
                    const pBal = round2((pk.principal || 0) + (pk.yields || 0));
                    const pName = esc(stripLeadingEmoji(pk.name || 'Bolsillo'));
                    const pArgs = escA(JSON.stringify([String(pk.id)]));
                    nestedItems.push(`
                        <div class="bank-nested-row" data-lumen-cmd="openPocketHistoryModal" data-lumen-args="${pArgs}">
                            <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                                <span style="color:var(--sem-savings); display:inline-flex; flex-shrink:0;">${typeof renderIcon === 'function' ? renderIcon(pk.icon || 'piggy', 14) : ''}</span>
                                <div style="min-width:0;">
                                    <strong style="display:block; font-size:0.75rem; font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${pName}</strong>
                                    <small style="display:block; font-size:0.625rem; color:var(--text-muted);">Bolsillo de ahorro${pk.annualRate > 0 ? ` · ${String(pk.annualRate).replace('.', ',')}% E.A.` : ''}</small>
                                </div>
                            </div>
                            <strong class="privacy-sensitive" style="font-size:0.75rem; font-weight:800; color:var(--sem-income); white-space:nowrap;">${formatMoneyHtml(pBal)} ›</strong>
                        </div>
                    `);
                });
                grpCdts.forEach((cdt) => {
                    const st = typeof evaluateCDTStatus === 'function' ? evaluateCDTStatus(cdt, currentDate) : null;
                    const valEst = round2(st?.valorActualEstimado ?? cdt.capital ?? 0);
                    const cLabel = esc(`${cdt.tipo || 'CDT'} ${cdt.nombre ? `· ${stripLeadingEmoji(cdt.nombre)}` : ''}`.trim());
                    nestedItems.push(`
                        <div class="bank-nested-row" data-lumen-cmd="openCdtPortfolioFlow" data-lumen-args="[]">
                            <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                                <span style="color:var(--accent); display:inline-flex; flex-shrink:0;">${typeof renderIcon === 'function' ? renderIcon('trending-up', 14) : ''}</span>
                                <div style="min-width:0;">
                                    <strong style="display:block; font-size:0.75rem; font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cLabel}</strong>
                                    <small style="display:block; font-size:0.625rem; color:var(--text-muted);">${cdt.tasaEA ? `${String(cdt.tasaEA).replace('.', ',')}% E.A.` : 'Renta fija'}${st?.fechaVencimiento ? ` · Vence ${esc(st.fechaVencimiento)}` : ''}</small>
                                </div>
                            </div>
                            <strong class="privacy-sensitive" style="font-size:0.75rem; font-weight:800; color:var(--accent); white-space:nowrap;">${formatMoneyHtml(valEst)} ›</strong>
                        </div>
                    `);
                });
                nestedHtml = `<div class="bank-nested-products">${nestedItems.join('')}</div>`;
            }

            listParts.push(`
                <div style="margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:4px 4px 6px 4px;">
                        <strong style="font-size:0.75rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.35px;">${esc(gName)} (${totalItemsCount})</strong>
                        <strong class="privacy-sensitive" style="font-size:0.7812rem; font-weight:800; color:var(--text-main);">${formatMoneyHtml(totalEntitySum)}</strong>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:8px;">${rowsHtml}${nestedHtml}</div>
                </div>
            `);
        });
    } else {
        assets.forEach((acc) => { listParts.push(buildAccountRowHtml(acc)); });
    }

    if (archivedAssets.length > 0) {
        const archRows = archivedAssets.map((acc) => {
            const bal = round2(balances[acc.id] || 0);
            const cleanName = esc(stripLeadingEmoji(acc.name || ''));
            const detArg = escA(JSON.stringify([String(acc.id), 'asset']));
            const archArg = escA(JSON.stringify([String(acc.id)]));
            return `
                <div class="glass-sub-box" style="margin:0 0 7px 0; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:8px; opacity:0.86;">
                    <div style="min-width:0; flex:1; cursor:pointer;" data-lumen-cmd="openAccountDetail" data-lumen-args="${detArg}">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</strong>
                        <small class="privacy-sensitive" style="font-size:0.6875rem; color:var(--text-muted);">Saldo histórico: ${formatMoneyHtml(bal)}</small>
                    </div>
                    <button type="button" class="mini-action-btn" data-lumen-cmd="toggleArchiveAccount" data-lumen-args="${archArg}" style="padding:4px 10px; font-size:0.6875rem; color:var(--accent); font-weight:800; flex-shrink:0;">Restaurar</button>
                </div>`;
        }).join('');
        listParts.push(`
            <details class="changelog-accordion" data-min-mode="intermediate" style="margin-top:10px;">
                <summary style="font-size:0.7188rem; color:var(--text-muted); font-weight:700;">
                    <span>Cuentas archivadas (${archivedAssets.length})</span>
                    <span>▾</span>
                </summary>
                <div style="margin-top:9px;">${archRows}</div>
            </details>
        `);
    }

    combinedBar.innerHTML = barParts.join('');
    combinedLegend.innerHTML = legendParts.join('');
    list.innerHTML = listParts.join('');

    syncDefaultAccountSwitchesUI();
};

const syncDefaultAccountSwitchesUI = () => {
    const existingDefault = financeData.customAccounts.find(a => a.isDefault);
    const configs = [
        { id: 'new-account-default', defaultText: 'Preseleccionar al registrar ingresos o gastos' },
        { id: 'new-card-default', defaultText: 'Preseleccionar al registrar nuevos gastos' }
    ];

    configs.forEach(({ id, defaultText }) => {
        const input = document.getElementById(id);
        if (!input) return;
        const row = input.closest('.switch-row');
        const small = row?.querySelector('small');
        if (existingDefault) {
            input.checked = false;
            input.disabled = true;
            if (row) row.style.opacity = '0.6';
            if (small) small.innerText = `Bloqueado: "${stripLeadingEmoji(existingDefault.name)}" es la predeterminada. Retírala primero.`;
        } else {
            input.disabled = false;
            if (row) row.style.opacity = '1';
            if (small) small.innerText = defaultText;
        }
    });
};

const renderCardsBreakdown = (balances) => {
    const allCards = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'credit_card'));
    const cards = allCards.filter(c => !c.isArchived);
    const archivedCards = allCards.filter(c => c.isArchived);
    let totalCardsDebt = 0, totalCardsAvailable = 0;

    cards.forEach(c => {
        const rawD = round2(balances[c.id] || 0);
        const lim = round2(c.creditLimit || 0);
        totalCardsDebt = round2(totalCardsDebt + Math.max(0, rawD));
        totalCardsAvailable = round2(totalCardsAvailable + Math.max(0, round2(lim - rawD)));
    });

    const debtHeroEl = document.getElementById('cards-total-debt');
    if (debtHeroEl) {
        debtHeroEl.innerHTML = formatMoneyHtml(totalCardsDebt);
        if (typeof fitAmountTextSize === 'function') fitAmountTextSize(debtHeroEl, totalCardsDebt, 23, 16);
    }
    if (document.getElementById('cards-total-available')) document.getElementById('cards-total-available').innerHTML = formatMoneyHtml(totalCardsAvailable);

    const combinedBar = document.getElementById('cards-combined-bar');
    const combinedLegend = document.getElementById('cards-combined-legend');
    const list = document.getElementById('cards-breakdown-list');
    if (!combinedBar || !combinedLegend || !list) return;

    combinedBar.innerHTML = '';
    combinedLegend.innerHTML = '';
    list.innerHTML = '';
    combinedBar.parentElement?.classList.toggle('hidden', totalCardsDebt <= 0);

    if (cards.length === 0 && archivedCards.length === 0) {
        list.innerHTML = '<div class="extra-widget-empty">No tienes tarjetas de crédito registradas todavía.</div>';
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const barParts = [], legendParts = [], listParts = [];

    // Tarjeta superior de recomendación inmediata: ¿Con qué tarjeta comprar hoy?
    if (typeof evaluateBestCreditCardForPurchase === 'function') {
        const evalRes = evaluateBestCreditCardForPurchase(0, 1, currentDate);
        const best = (evalRes?.cards || []).find(x => x.hasEnoughCredit) || null;
        if (best) {
            const sparkleSvg = window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('sparkles', 18) : renderIcon('card', 16);
            listParts.push(`
                <div class="card-advisor-banner" data-min-mode="intermediate" style="cursor:pointer;" data-lumen-cmd="openCardAdvisorModal" data-lumen-args="[]">
                    <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                        <span class="entity-icon-box" style="--entity-soft:var(--accent-soft); --entity-fg:var(--accent);">
                            ${sparkleSvg}
                        </span>
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main);">¿Con qué tarjeta comprar hoy?</strong>
                            <small style="display:block; font-size:0.7188rem; color:var(--text-muted); margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                Mejor opción: <b style="color:var(--text-main);">${esc(best.name)}</b> · ${best.daysToPayment} días sin interés
                            </small>
                        </div>
                    </div>
                    <span style="color:var(--text-muted); display:inline-flex; align-items:center; flex-shrink:0;" aria-hidden="true">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
                    </span>
                </div>
            `);
        }
    }

    const chipSvg = window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('chip', 20) : renderIcon('card', 18);
    const paletteSvg = window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('palette', 14) : renderIcon('sliders', 13);

    cards.forEach((card, index) => {
        const rawDebt = round2(balances[card.id] || 0);
        const debt = Math.max(0, rawDebt);
        const creditBalance = rawDebt < 0 ? Math.abs(rawDebt) : 0;
        const limit = round2(card.creditLimit || 0);
        const available = round2(limit - rawDebt);
        const cleanName = stripLeadingEmoji(card.name || `Tarjeta ${index + 1}`);

        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(card, card.id || cleanName)
            : { solid: '#1E293B', inkOnSolid: '#FFFFFF' };

        const debtShare = totalCardsDebt > 0 && debt > 0 ? (debt / totalCardsDebt) * 100 : 0;
        const heroSegColor = resolveHeroSegmentColor(tokens.solid);
        if (debtShare > 0) {
            barParts.push(`<div style="width:${debtShare.toFixed(2)}%; height:100%; background-color:${escA(heroSegColor)};"></div>`);
        }

        legendParts.push(`
            <span class="accounts-legend-pill">
                <span class="accounts-legend-dot" style="background-color:${escA(heroSegColor)};"></span>
                <span>${esc(cleanName)}</span>
                <span class="accounts-legend-pct">${debtShare.toFixed(0)}%</span>
            </span>`);

        const isOverLimit = limit > 0 && debt > round2(limit + 1);
        const rawUsagePct = limit > 0 ? Math.max(0, Math.round((debt / limit) * 100)) : 0;
        const usagePercent = Math.min(100, rawUsagePct);
        const minEst = typeof calculateCardMinPaymentEstimate === 'function'
            ? calculateCardMinPaymentEstimate(card, rawDebt, currentDate)
            : { totalMinPayment: 0 };
        const nextDue = (debt > 0 && typeof getNextUnpaidLiabilityCycle === 'function')
            ? getNextUnpaidLiabilityCycle(card, debt, currentDate)
            : null;
        const expMonthsLeft = (card.expiryMMYY && typeof parseCardExpiryMonthsLeft === 'function')
            ? parseCardExpiryMonthsLeft(card.expiryMMYY, currentDate)
            : null;

        let statusLabel = 'Al día';
        let isWarn = false;
        if (isOverLimit) {
            statusLabel = 'Sobrecupo';
            isWarn = true;
        } else if (expMonthsLeft !== null && expMonthsLeft < 0) {
            statusLabel = 'Plástico vencido';
            isWarn = true;
        } else if (creditBalance > 0) {
            statusLabel = 'Saldo a favor';
        } else if (debt <= 0.01) {
            statusLabel = (expMonthsLeft !== null && expMonthsLeft <= 1) ? `Vence ${card.expiryMMYY}` : 'Sin deuda';
            if (expMonthsLeft !== null && expMonthsLeft <= 1) isWarn = true;
        } else if (nextDue && nextDue.diffDays < 0) {
            statusLabel = 'Vencida';
            isWarn = true;
        } else if (nextDue && nextDue.diffDays <= 5) {
            statusLabel = nextDue.diffDays === 0 ? 'Paga hoy' : `Paga en ${nextDue.diffDays}d`;
            isWarn = true;
        } else if (expMonthsLeft !== null && expMonthsLeft <= 1) {
            statusLabel = `Vence ${card.expiryMMYY}`;
            isWarn = true;
        }

        const allowCardInterm = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('cards_intermediate');
        const expSuffix = (allowCardInterm && card.expiryMMYY) ? ` · Exp ${card.expiryMMYY}` : '';
        const cycleText = allowCardInterm
            ? `Corte ${card.cutoffDay || '—'} · Pago ${card.paymentDay || '—'}${expSuffix}`
            : `Pago día ${card.paymentDay || '—'}`;
        const minPayAmt = (allowCardInterm && debt > 0 && round2(minEst.totalMinPayment || 0) > 0)
            ? round2(minEst.totalMinPayment)
            : 0;

        const debtLabel = creditBalance > 0 ? 'Saldo a favor' : 'Deuda actual';
        const mainDebtVal = creditBalance > 0 ? formatMoneyHtml(creditBalance) : formatMoneyHtml(debt);

        const cardDetArgs = escA(JSON.stringify([String(card.id), 'credit_card']));
        const paletteArgs = escA(JSON.stringify(['account', String(card.id), cleanName]));
        const cardDelArgs = escA(JSON.stringify([String(card.id)]));

        const effCardStyle = tokens.cardStyle || card.cardStyle || 'solid';
        const cardStyleCls = effCardStyle === 'outline' ? ' is-outline' : (effCardStyle === 'soft' ? ' is-soft' : '');
        const cardVarsStyle = `--entity-solid:${escA(tokens.solid)}; --entity-ink:${escA(tokens.inkOnSolid || '#FFFFFF')}; --entity-fg:${escA(tokens.fgOnCard || tokens.solid)}; --entity-soft:${escA(tokens.softBg || 'var(--accent-soft)')};`;

        const defaultCardStarHtml = card.isDefault
            ? '<span title="Tarjeta predeterminada" aria-label="Tarjeta predeterminada" style="display:inline-flex; align-items:center; flex-shrink:0; opacity:0.95;"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>'
            : '';

        listParts.push(`
            <article class="mate-credit-card${cardStyleCls}" style="${cardVarsStyle}" data-lumen-cmd="openAccountDetail" data-lumen-args="${cardDetArgs}">
                <div class="mate-card-top">
                    <span class="mate-card-title">
                        ${chipSvg}
                        <span class="mate-card-name">${esc(cleanName)}</span>${defaultCardStarHtml}
                    </span>
                    <span class="mate-card-actions">
                        <span class="mate-card-status${isWarn ? ' is-warn' : ''}">${esc(statusLabel)}</span>
                        <button type="button" class="card-palette-btn" title="Cambiar color de tarjeta" aria-label="Cambiar color de ${escA(cleanName)}" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${paletteArgs}" data-lumen-stop="1">
                            ${paletteSvg}
                        </button>
                        <button type="button" class="card-palette-btn" title="Eliminar tarjeta" aria-label="Eliminar ${escA(cleanName)}" data-lumen-cmd="deleteAccount" data-lumen-args="${cardDelArgs}" data-lumen-stop="1">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                    </span>
                </div>

                <div class="mate-card-hero">
                    <div class="mate-card-hero-copy">
                        <small class="mate-card-kicker">${debtLabel}</small>
                        <strong class="mate-card-debt privacy-sensitive">${mainDebtVal}</strong>
                    </div>
                    <span class="mate-card-pct">${rawUsagePct}%</span>
                </div>

                <div class="mate-card-bar-track" aria-hidden="true">
                    <div class="mate-card-bar-fill" style="width:${usagePercent}%;"></div>
                </div>

                <div class="mate-card-specs">
                    <div class="mate-card-spec-row">
                        <span class="mate-card-avail privacy-sensitive">${isOverLimit ? `Exceso <b>-${formatMoneyHtml(Math.abs(available))}</b>` : `Disp. <b>${formatMoneyHtml(available)}</b>`}</span>
                        <span class="mate-card-limit privacy-sensitive">Cupo ${formatCompact(limit)}</span>
                    </div>
                    <div class="mate-card-spec-row">
                        <span class="mate-card-meta">${esc(cycleText)}</span>
                        ${minPayAmt > 0 ? `<strong class="mate-card-min privacy-sensitive">Mín. ${formatCompact(minPayAmt)}</strong>` : ''}
                    </div>
                </div>
            </article>`);
    });

    if (archivedCards.length > 0) {
        const archCardRows = archivedCards.map((c) => {
            const bal = Math.max(0, round2(balances[c.id] || 0));
            const cleanName = esc(stripLeadingEmoji(c.name || ''));
            const detArg = escA(JSON.stringify([String(c.id), 'credit_card']));
            const archArg = escA(JSON.stringify([String(c.id)]));
            return `
                <div class="glass-sub-box" style="margin:0 0 7px 0; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:8px; opacity:0.86;">
                    <div style="min-width:0; flex:1; cursor:pointer;" data-lumen-cmd="openAccountDetail" data-lumen-args="${detArg}">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanName}</strong>
                        <small class="privacy-sensitive" style="font-size:0.6875rem; color:var(--text-muted);">Deuda: ${formatMoneyHtml(bal)}</small>
                    </div>
                    <button type="button" class="mini-action-btn" data-lumen-cmd="toggleArchiveAccount" data-lumen-args="${archArg}" style="padding:4px 10px; font-size:0.6875rem; color:var(--accent); font-weight:800; flex-shrink:0;">Restaurar</button>
                </div>`;
        }).join('');
        listParts.push(`
            <details class="changelog-accordion" data-min-mode="intermediate" style="margin-top:10px;">
                <summary style="font-size:0.7188rem; color:var(--text-muted); font-weight:700;">
                    <span>Tarjetas archivadas (${archivedCards.length})</span>
                    <span>▾</span>
                </summary>
                <div style="margin-top:9px;">${archCardRows}</div>
            </details>
        `);
    }

    combinedBar.innerHTML = barParts.join('');
    combinedLegend.innerHTML = legendParts.join('');
    list.innerHTML = listParts.join('');

    syncDefaultAccountSwitchesUI();
    populateCardWaiverAccountSelects();
};

const syncCardWaiverFieldsVisibility = (prefix) => {
    const typeSel = document.getElementById(`${prefix}-card-mgmt-waiver-type`);
    const typeVal = typeSel?.value || 'spend';
    const spendBox = document.getElementById(`${prefix}-card-waiver-spend-box`);
    const incomeBox = document.getElementById(`${prefix}-card-waiver-income-box`);

    const showSpend = typeVal === 'spend' || typeVal === 'either';
    const showIncome = typeVal === 'account_income' || typeVal === 'either';
    spendBox?.classList.toggle('hidden', !showSpend);
    incomeBox?.classList.toggle('hidden', !showIncome);

    let agreeNote = document.getElementById(`${prefix}-card-waiver-agreement-note`);
    if (!agreeNote && incomeBox?.parentElement) {
        agreeNote = document.createElement('small');
        agreeNote.id = `${prefix}-card-waiver-agreement-note`;
        agreeNote.className = 'hidden';
        agreeNote.style.cssText = 'display:block; margin-top:6px; font-size:0.6875rem; color:var(--sem-income); font-weight:700; line-height:1.38;';
        agreeNote.textContent = 'Convenio activo: no se sumará cuota de manejo mientras mantengas esta opción.';
        incomeBox.insertAdjacentElement('afterend', agreeNote);
    }
    if (agreeNote) {
        agreeNote.classList.toggle('hidden', typeVal !== 'agreement');
        agreeNote.style.display = typeVal === 'agreement' ? 'block' : 'none';
    }
};
const populateCardWaiverAccountSelects = (selectedEditAccId = null) => {
    const escW = window.escapeHtml || ((s) => String(s ?? ''));
    const escWA = window.escapeAttr || escW;
    const assets = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_')));
    const optsHtml = `<option value="">Seleccionar cuenta...</option>` + assets.map(a => `<option value="${escWA(a.id)}">${escW(stripLeadingEmoji(a.name))}</option>`).join('');

    const newSel = document.getElementById('new-card-mgmt-waiver-account');
    if (newSel) {
        const prev = newSel.value;
        newSel.innerHTML = optsHtml;
        if (prev && assets.some(a => a.id === prev)) newSel.value = prev;
    }

    const editSel = document.getElementById('edit-card-mgmt-waiver-account');
    if (editSel) {
        const targetVal = selectedEditAccId !== null ? selectedEditAccId : editSel.value;
        editSel.innerHTML = optsHtml;
        if (targetVal && assets.some(a => a.id === targetVal)) editSel.value = targetVal;
    }
};

const renderDebtsBreakdown = (balances, totalLoansDebt) => {
    const amountEl = document.getElementById('debts-total-amount');
    const combinedBar = document.getElementById('debts-combined-bar');
    const combinedLegend = document.getElementById('debts-combined-legend');
    const list = document.getElementById('debts-breakdown-list');
    if (!amountEl || !combinedBar || !combinedLegend || !list) return;

    /* === AUDIT R90: FORMAL DEBTS ONLY IN DEBTS MODAL === */
    const _isFormalLoan = (a) => Boolean(a && a.category === 'debt' && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_'));
    const resolvedTotalDebt = (financeData.customAccounts || []).reduce((sum, acc) => {
        if (!_isFormalLoan(acc)) return sum;
        const bal = round2(balances?.[acc.id] || 0);
        return bal > 0 ? round2(sum + bal) : sum;
    }, 0);
    const cleanTotal = Math.max(0, round2(resolvedTotalDebt || 0));
    amountEl.innerHTML = formatMoneyHtml(cleanTotal);
    amountEl.className = 'hero-amount privacy-sensitive';
    amountEl.style.color = 'var(--hero-ink)';
    if (typeof fitAmountTextSize === 'function') {
        fitAmountTextSize(amountEl, cleanTotal, 30, 19);
    }

    combinedBar.innerHTML = '';
    combinedLegend.innerHTML = '';
    list.innerHTML = '';

    const allDebts = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(_isFormalLoan));
    const activeDebts = allDebts.filter(a => round2(balances[a.id] || 0) > 0);
    const paidDebts = allDebts.filter(a => round2(balances[a.id] || 0) <= 0);

    combinedBar.parentElement?.classList.toggle('hidden', activeDebts.length === 0);

    const paidAccordion = document.getElementById('debts-paid-accordion');
    const paidList = document.getElementById('debts-paid-list');

    if (allDebts.length === 0) {
        list.innerHTML = '<div class="extra-widget-empty">No tienes préstamos u otras deudas registradas.</div>';
        if (paidAccordion) paidAccordion.classList.add('hidden');
        return;
    }

    if (activeDebts.length === 0) {
        list.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:20px 12px; text-align:center;">
                <span class="entity-icon-box" style="--entity-soft:var(--sem-income-soft); --entity-fg:var(--sem-income);">${renderIcon('check', 18)}</span>
                <p style="color:var(--text-muted); font-size:0.8125rem; font-weight:600; margin:0;">¡Excelente! No tienes deudas activas.</p>
            </div>`;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const paletteSvg = window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('palette', 14) : renderIcon('sliders', 13);

    const renderDebtRow = (acc, balance, isPaid, tokens) => {
        const qInfo = getDebtMonthlyQuotaBreakdown(acc, balance);
        const monthlyPay = isPaid ? 0 : qInfo.totalQuota;
        let subLabel = `${acc.debtPaidQuotes || 0}/${acc.debtTotalQuotes || 1} cuotas`;
        if (qInfo.subPurchases.length > 0) {
            subLabel = acc.debtType === 'revolving'
                ? `${qInfo.subPurchases.length} comp. activas`
                : `${acc.debtPaidQuotes || 0}/${acc.debtTotalQuotes || 1}c + ${qInfo.subPurchases.length} comp.`;
        }

        const cleanName = stripLeadingEmoji(acc.name || '');
        const safeName = esc(cleanName);
        const detailArgs = escA(JSON.stringify([String(acc.id), 'debt']));
        const paletteArgs = escA(JSON.stringify(['account', String(acc.id), cleanName]));
        const deleteArgs = escA(JSON.stringify([String(acc.id)]));

        const allowDebtInterm = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('debts_intermediate');
        const allowDebtExpert = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('debts_payroll_deduction');

        const subParts = allowDebtInterm
            ? [subLabel]
            : (acc.paymentDay ? [`Pago día ${acc.paymentDay}`] : [subLabel]);
        if (allowDebtInterm && acc.debtRate > 0) {
            subParts.push(`${String(acc.debtRate).replace('.', ',')}% ${acc.debtRateType === 'annual' ? 'E.A.' : 'M.V.'}`);
        }
        if (allowDebtInterm && acc.paymentDay) subParts.push(`Pago día ${acc.paymentDay}`);

        const payrollTag = (allowDebtExpert && acc.payrollDeduction)
            ? ` · <span class="debt-libranza-inline" style="display:inline-flex; align-items:center; gap:3px; color:var(--accent);">${renderIcon('briefcase', 11)} Libranza</span>`
            : '';

        const revBadge = (!isPaid && allowDebtExpert && acc.debtType === 'revolving')
            ? '<span class="widget-badge warn" style="font-size:0.5938rem; padding:1px 7px; flex-shrink:0;">Rotativo</span>'
            : '';

        const iconBoxHtml = isPaid
            ? `<span class="entity-icon-box" style="--entity-soft:var(--sem-income-soft); --entity-fg:var(--sem-income);">${renderIcon('check', 18)}</span>`
            : `<span class="entity-icon-box" style="--entity-soft:${escA(tokens.softBg)}; --entity-fg:${escA(tokens.fgOnCard)};">${renderIcon('scale', 18)}</span>`;

        const paletteBtnHtml = !isPaid
            ? `<button type="button" class="btn-icon-only" title="Cambiar color mate" aria-label="Cambiar color de ${escA(cleanName)}" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${paletteArgs}" data-lumen-stop="1">${paletteSvg}</button>`
            : '';

        const metaRowHtml = !isPaid
            ? `<div class="debt-mate-meta-row">
                    <span>Cuota: <b class="debt-quota-val privacy-sensitive" style="color:var(--text-main);">${formatMoneyHtml(monthlyPay)}</b></span>
                    ${(allowDebtInterm && monthlyPay > 0) ? `
                        <div class="debt-mate-pills">
                            <span class="debt-amort-tag cap privacy-sensitive">Cap: ${formatCompact(qInfo.totalPrincipal || 0)}</span>
                            <span class="debt-amort-tag int privacy-sensitive">Int: ${formatCompact(qInfo.totalInterest || 0)}</span>
                        </div>` : ''}
               </div>`
            : '';

        const effDebtStyle = tokens.cardStyle || acc.cardStyle || 'outline';
        const debtStyleCls = isPaid
            ? 'is-paid'
            : (effDebtStyle === 'solid' ? 'is-solid' : (effDebtStyle === 'soft' ? 'is-soft' : 'is-outline'));
        const debtVarsAttr = isPaid
            ? ''
            : `style="--entity-solid:${escA(tokens.solid)}; --entity-ink:${escA(tokens.inkOnSolid || '#FFFFFF')}; --entity-fg:${escA(tokens.fgOnCard || tokens.solid)}; --entity-soft:${escA(tokens.softBg || 'var(--accent-soft)')};"`;

        return `
            <article class="debt-mate-card debt-mate-v2 ${debtStyleCls}" ${debtVarsAttr} data-lumen-cmd="openAccountDetail" data-lumen-args="${detailArgs}">
                <div class="debt-card-head">
                    <div class="debt-card-left">
                        ${iconBoxHtml}
                        <div class="acc-mate-title debt-mate-title ${isPaid ? 'is-paid' : ''}">
                            <span>${safeName}</span>
                            ${revBadge}
                        </div>
                    </div>
                    <div class="debt-card-actions">
                        ${paletteBtnHtml}
                        <button type="button" class="btn-icon-only" style="color:var(--sem-danger);" title="Eliminar deuda" aria-label="Eliminar ${escA(cleanName)}" data-lumen-cmd="deleteAccount" data-lumen-args="${deleteArgs}" data-lumen-stop="1">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                        </button>
                    </div>
                </div>
                <div class="debt-card-foot">
                    <div class="acc-mate-sub">${esc(subParts.join(' · '))}${payrollTag}</div>
                    <span class="debt-card-bal-wrap">
                        <strong class="acc-mate-bal privacy-sensitive ${isPaid ? 'is-zero' : ''}">${formatMoneyHtml(balance)}</strong>
                        <span class="debt-card-chevron" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span>
                    </span>
                </div>
                ${metaRowHtml}
            </article>`;
    };

    const barParts = [], legendParts = [], debtParts = [];
    activeDebts.forEach((acc) => {
        const balance = Math.max(0, round2(balances[acc.id] || 0));
        const percentage = cleanTotal > 0 ? (balance / cleanTotal) * 100 : 0;
        const cleanName = stripLeadingEmoji(acc.name || '');
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(acc, acc.id || cleanName)
            : { solid: 'var(--accent)', softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };

        const heroSegColor = resolveHeroSegmentColor(tokens.solid);
        if (percentage > 0) {
            barParts.push(`<div style="width:${percentage.toFixed(2)}%; height:100%; background-color:${escA(heroSegColor)};"></div>`);
        }
        legendParts.push(`
            <span class="accounts-legend-pill">
                <span class="accounts-legend-dot" style="background-color:${escA(heroSegColor)};"></span>
                <span>${esc(cleanName)}</span>
                <span class="accounts-legend-pct">${percentage.toFixed(0)}%</span>
            </span>`);
        debtParts.push(renderDebtRow(acc, balance, false, tokens));
    });

    combinedBar.innerHTML = barParts.join('');
    combinedLegend.innerHTML = legendParts.join('');
    if (activeDebts.length > 0) list.innerHTML = debtParts.join('');

    if (paidAccordion && paidList) {
        if (paidDebts.length > 0) {
            paidAccordion.classList.remove('hidden');
            paidList.innerHTML = paidDebts.map(acc => renderDebtRow(acc, 0, true, { solid: 'var(--sem-income)', softBg: 'var(--sem-income-soft)', fgOnCard: 'var(--sem-income)' })).join('');
        } else {
            paidAccordion.classList.add('hidden');
            paidList.innerHTML = '';
        }
    }
};

const renderExpensesBreakdown = (viewMonthId) => {
    if (document.getElementById('expenses-month-badge')) {
        document.getElementById('expenses-month-badge').innerText = formatMonthName(viewDate);
    }
    const combinedBar = document.getElementById('expenses-combined-bar');
    const combinedLegend = document.getElementById('expenses-combined-legend');
    const list = document.getElementById('expenses-category-list');
    if (!combinedBar || !combinedLegend || !list) return;
    window._lastExpensesBreakdownMonthId = viewMonthId;
    if (window._lumenExpensesViewMode === 'paymethod' && typeof window._renderExpensesPayMethodView === 'function') {
        window._renderExpensesPayMethodView(viewMonthId);
        return;
    }
    window._resetExpensesHeroForConsumption?.(window._lumenExpensesViewMode === 'merchant' ? 'merchant' : 'category');
    if (window._lumenExpensesViewMode === 'merchant' && typeof window._renderExpensesMerchantView === 'function') {
        window._renderExpensesMerchantView(viewMonthId);
        return;
    }
    queueMicrotask(() => window._syncExpensesViewAuxUI?.(viewMonthId, 'category'));

    combinedBar.innerHTML = '';
    combinedLegend.innerHTML = '';
    list.innerHTML = '';

    const monthExpenses = financeData.transactions.filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_') && getTxMonthId(t) === viewMonthId && t.type === 'expense' && !t.isAdjustment && isTxClosed(t));
    const totalsByCat = {};
    const refundsByCat = {};
    let unassignedRefund = 0;
    monthExpenses.forEach(t => {
        const catKey = cleanCatName(t.category || '') || 'Otros Gastos';
        totalsByCat[catKey] = round2((totalsByCat[catKey] || 0) + round2(t.amount));
    });

    financeData.transactions
        .filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === viewMonthId && t.type === 'income' && !t.isAdjustment && isTxClosed(t) && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t))
        .forEach(t => {
            const rAmt = round2(t.amount);
            if (rAmt <= 0) return;
            if (t.refundCategory) {
                const catKey = cleanCatName(t.refundCategory) || 'Otros Gastos';
                refundsByCat[catKey] = round2((refundsByCat[catKey] || 0) + rAmt);
            } else {
                unassignedRefund = round2(unassignedRefund + rAmt);
            }
        });
    Object.keys(refundsByCat).forEach(catKey => {
        const cur = round2(totalsByCat[catKey] || 0);
        const ref = round2(refundsByCat[catKey] || 0);
        if (ref >= cur) {
            unassignedRefund = round2(unassignedRefund + round2(ref - cur));
            delete totalsByCat[catKey];
        } else {
            totalsByCat[catKey] = round2(cur - ref);
        }
    });
    applyUnassignedRefundToCatMap(totalsByCat, unassignedRefund);

    const totalSpent = round2(Object.values(totalsByCat).reduce((sum, val) => sum + val, 0));

    const totalEl = document.getElementById('expenses-total-amount');
    if (totalEl) {
        totalEl.innerHTML = formatMoneyHtml(totalSpent);
        totalEl.className = 'hero-amount privacy-sensitive';
        totalEl.style.color = 'var(--hero-ink)';
        if (typeof fitAmountTextSize === 'function') {
            fitAmountTextSize(totalEl, totalSpent, 30, 19);
        }
    }

    combinedBar.parentElement?.classList.toggle('hidden', totalSpent <= 0);

    let lumiOverviewSlot = document.getElementById('expenses-lumi-tip-slot');
    if (!lumiOverviewSlot) {
        lumiOverviewSlot = document.createElement('div');
        lumiOverviewSlot.id = 'expenses-lumi-tip-slot';
        list.insertAdjacentElement('beforebegin', lumiOverviewSlot);
    }

    if (totalSpent === 0) {
        lumiOverviewSlot.innerHTML = '';
        list.innerHTML = '<div class="extra-widget-empty">No hay gastos registrados en este mes.</div>';
        return;
    }

    const escExp = window.escapeHtml || ((s) => String(s ?? ''));
    const escExpA = window.escapeAttr || escExp;
    const sortedExpenseCats = Object.entries(totalsByCat).sort((a, b) => b[1] - a[1]);
    lumiOverviewSlot.innerHTML = buildExpenseOverviewLumiTipHtml(viewMonthId, totalSpent, sortedExpenseCats);

    const expenseCatsCatalog = financeData.categories?.expense || [];
    const barParts = [], legendParts = [], listParts = [];

    sortedExpenseCats.forEach(([catName, amount], index) => {
        const percentage = (amount / totalSpent) * 100;
        const cleanRaw = cleanCatName(catName);
        const cleanLabel = escExp(cleanRaw);
        const catObj = expenseCatsCatalog.find(c => cleanCatName(c.name || '') === cleanRaw);
        const fallbackColor = categoryColors[index % categoryColors.length];
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(catObj, catObj?.name || cleanRaw)
            : { solid: fallbackColor, softBg: 'var(--accent-soft)', fgOnCard: fallbackColor };
        const catIcon = getCategoryIcon(catName, 'expense');

        const heroSegColor = resolveHeroSegmentColor(tokens.solid);
        if (percentage > 0) {
            barParts.push(`<div style="width:${percentage.toFixed(2)}%; height:100%; background-color:${escExpA(heroSegColor)};"></div>`);
        }

        legendParts.push(`
            <span class="accounts-legend-pill">
                <span class="accounts-legend-dot" style="background-color:${escExpA(heroSegColor)};"></span>
                <span>${cleanLabel}</span>
                <span class="accounts-legend-pct">${percentage.toFixed(0)}%</span>
            </span>`);

        listParts.push(`
            <article class="expense-mate-row" data-exp-cat="${escExpA(catName)}" data-exp-color="${escExpA(tokens.solid)}" data-exp-month="${escExpA(viewMonthId)}">
                <div class="expense-mate-top">
                    <div class="acc-mate-left">
                        <span class="entity-icon-box" style="--entity-soft:${escExpA(tokens.softBg)}; --entity-fg:${escExpA(tokens.fgOnCard)};">
                            ${catIcon}
                        </span>
                        <div class="acc-mate-copy">
                            <div class="acc-mate-title"><span>${cleanLabel}</span></div>
                            <div class="acc-mate-sub">${percentage.toFixed(1)}% del gasto mensual</div>
                        </div>
                    </div>
                    <div class="acc-mate-right">
                        <strong class="acc-mate-bal privacy-sensitive">${formatMoneyHtml(amount)}</strong>
                        <span style="color:var(--text-muted); font-size:0.9375rem; font-weight:700;" aria-hidden="true">›</span>
                    </div>
                </div>
                <div class="expense-mate-bar-track" aria-hidden="true">
                    <div class="expense-mate-bar-fill" style="width:${Math.min(100, percentage).toFixed(1)}%; background-color:${escExpA(tokens.solid)};"></div>
                </div>
            </article>`);
    });

    combinedBar.innerHTML = barParts.join('');
    combinedLegend.innerHTML = legendParts.join('');
    list.innerHTML = listParts.join('');

    if (!list.dataset.catDetailBound) {
        list.dataset.catDetailBound = '1';
        list.addEventListener('click', (e) => {
            const row = e.target.closest('[data-exp-cat]');
            if (!row) return;
            const targetCat = row.getAttribute('data-exp-cat');
            const targetColor = row.getAttribute('data-exp-color') || '#007aff';
            const targetMonth = row.getAttribute('data-exp-month') || getMonthId(viewDate);
            if (targetCat && typeof window.openExpenseCategoryDetail === 'function') {
                window.openExpenseCategoryDetail(targetCat, targetMonth, targetColor);
            }
        });
    }
};

const buildExpenseOverviewLumiTipHtml = (viewMonthId, totalSpent, sortedCats) => {
    if (window.LumenSecurity?.isVaultLocked?.() || !totalSpent || totalSpent <= 0 || !Array.isArray(sortedCats) || sortedCats.length === 0) return '';
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const fmtPriv = (v, compact = false) => `<span class="privacy-sensitive">${esc(compact ? formatCompact(v) : formatMoney(v))}</span>`;
    const sparkleSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`;

    const [vY, vM] = String(viewMonthId || '').split('-').map(Number);
    if (!vY || !vM) return '';

    const currRealMonthId = getMonthId(currentDate);
    const isPastMonth = String(viewMonthId) < String(currRealMonthId);

    const [topRawName, topAmt] = sortedCats[0];
    const topName = esc(cleanCatName(topRawName));
    const topPct = Math.round((topAmt / totalSpent) * 100);

    let totalPlannedExp = 0;
    (financeData.categories?.expense || []).filter(c => !c.isArchived).forEach(cat => {
        if (typeof getCategoryLimitForMonth === 'function') {
            totalPlannedExp = round2(totalPlannedExp + getCategoryLimitForMonth(cat, vM - 1, vY));
        }
    });

    const prevDate = new Date(vY, vM - 2, 1);
    const prevMonthId = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    const prevLabel = esc(getShortMonthLabel(prevDate));
    let prevExpRaw = 0, prevRefRaw = 0;
    (financeData.transactions || []).forEach(t => {
        if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isAdjustment || !isTxClosed(t)) return;
        if (getTxMonthId(t) !== prevMonthId) return;
        if (t.type === 'expense') {
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
            prevExpRaw = round2(prevExpRaw + round2(t.amount));
        } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
            prevRefRaw = round2(prevRefRaw + round2(t.amount));
        }
    });
    const prevTotal = Math.max(0, round2(prevExpRaw - prevRefRaw));

    let badgeText = 'Lectura del Mes';
    let bodyText = '';

    if (totalPlannedExp > 0) {
        const execPct = Math.round((totalSpent / totalPlannedExp) * 100);
        if (totalSpent > totalPlannedExp) {
            const overAmt = round2(totalSpent - totalPlannedExp);
            badgeText = 'Tope superado';
            bodyText = `${isPastMonth ? 'Cerraste' : 'Superaste'} tu presupuesto mensual por <b>${fmtPriv(overAmt)}</b> (${execPct}% ejecutado). <b>${topName}</b> concentra el <b>${topPct}%</b> (${fmtPriv(topAmt)}); tócala abajo para ver qué subcategoría lo impulsó.`;
        } else if (execPct >= 85) {
            const remAmt = round2(totalPlannedExp - totalSpent);
            badgeText = `${execPct}% del tope`;
            bodyText = `${isPastMonth ? 'Ejecutaste' : 'Llevas'} el <b>${execPct}%</b> de tu presupuesto mensual${!isPastMonth ? ` y te quedan <b>${fmtPriv(remAmt)}</b> de margen` : ''}. Tu mayor rubro es <b>${topName}</b> con el <b>${topPct}%</b> del total.`;
        } else {
            const remAmt = round2(totalPlannedExp - totalSpent);
            badgeText = `En rango (${execPct}%)`;
            bodyText = `${isPastMonth ? 'Cerraste dentro de tu presupuesto' : `Vas al <b>${execPct}%</b> de tu presupuesto con <b>${fmtPriv(remAmt)}</b> disponibles`}. <b>${topName}</b> lidera el mes (${topPct}%)${prevTotal > 0 && totalSpent < prevTotal ? ` y gastas <b>${fmtPriv(round2(prevTotal - totalSpent), true)}</b> menos que en ${prevLabel}` : ''}.`;
        }
    } else if (prevTotal > 0) {
        const diff = round2(totalSpent - prevTotal);
        const diffPct = Math.round((Math.abs(diff) / prevTotal) * 100);
        if (diff > 0.01) {
            badgeText = `+${diffPct}% vs. ${prevLabel}`;
            bodyText = `${isPastMonth ? 'Gastaste' : 'Llevas'} <b>${fmtPriv(diff)}</b> más que en ${prevLabel}. <b>${topName}</b> explica el <b>${topPct}%</b> del mes (${fmtPriv(topAmt)}); toca cualquier categoría para revisar su tendencia.`;
        } else if (diff < -0.01) {
            badgeText = `−${diffPct}% vs. ${prevLabel}`;
            bodyText = `Vas <b>${fmtPriv(Math.abs(diff))}</b> por debajo de ${prevLabel}. <b>${topName}</b> representa el <b>${topPct}%</b> de tus salidas (${fmtPriv(topAmt)}).`;
        } else {
            badgeText = `Igual a ${prevLabel}`;
            bodyText = `Mantienes el mismo nivel de gasto de ${prevLabel}, con <b>${topName}</b> al frente (${topPct}%).`;
        }
    } else {
        badgeText = `${topPct}% en ${topName}`;
        bodyText = `<b>${topName}</b> concentra el <b>${topPct}%</b> de tus gastos del mes (${fmtPriv(topAmt)}). Toca cualquier categoría para ver su desglose y tendencia de 3 meses.`;
    }

    return `
        <div class="lumi-quincena-tip" style="margin: 2px 0 12px 0;">
            <div class="lumi-quincena-header">
                <span style="display:inline-flex; align-items:center; gap:5px;">${sparkleSvg} Tip de Lumi</span>
                <span class="lumi-quincena-badge">${badgeText}</span>
            </div>
            <div>${bodyText}</div>
        </div>
    `;
};

window.openExpenseCategoryDetail = (catKey, targetMonthId = null, accentColor = '#007aff', options = {}) => {
    if (window.LumenSecurity?.isVaultLocked?.()) return;
    const opts = (options && typeof options === 'object') ? options : {};
    const catType = opts.type === 'income' ? 'income' : 'expense';
    const isInc = catType === 'income';
    const fallbackCat = isInc ? 'Otros Ingresos' : 'Otros Gastos';
    const cleanTarget = cleanCatName(catKey || '') || fallbackCat;
    const monthId = targetMonthId || getMonthId(viewDate);
    const [baseY, baseM] = String(monthId).split('-').map(Number);
    if (!baseY || !baseM) return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const isClosedFn = typeof isTxClosed === 'function' ? isTxClosed : ((txObj) => txObj?.status !== 'pending');
    const privOn = Boolean(
        document.body?.classList.contains('privacy-mode-active') ||
        localStorage.getItem('myFinancesPrivacyMode') === 'true'
    );

    const matchedCatObj = (financeData.categories?.[catType] || []).find(
        (c) => c && cleanCatName(c.name) === cleanTarget
    ) || null;
    const rawCatName = matchedCatObj?.name || cleanTarget;
    const catTokens = window.LumenTheme?.resolveEntityTokens
        ? window.LumenTheme.resolveEntityTokens(matchedCatObj, rawCatName)
        : null;
    const safeColor = /^#[0-9a-fA-F]{6}$/.test(String(accentColor || ''))
        ? String(accentColor)
        : (catTokens?.solid || '#0033AA');

    const isExpensesModalOpen = Boolean(
        document.getElementById('expenses-modal') &&
        !document.getElementById('expenses-modal').classList.contains('hidden')
    );
    const origin = opts.origin || (isExpensesModalOpen ? 'expenses' : 'budget');
    let activeSubcat = opts.subcatFilter && opts.subcatFilter !== 'all'
        ? (cleanCatName(opts.subcatFilter) || 'all')
        : 'all';

    let modalEl = document.getElementById('expense-category-detail-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'expense-category-detail-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.zIndex = '2260';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    <button type="button" id="back-expense-cat-detail-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                    </button>
                    <span id="exp-cat-detail-icon" class="entity-icon-box" style="width:34px; height:34px; border-radius:10px; flex-shrink:0;"></span>
                    <div class="sim-sheet-head-copy">
                        <h3 id="exp-cat-detail-title">Categoría</h3>
                        <small id="exp-cat-detail-subtitle" class="privacy-sensitive"></small>
                    </div>
                    <button type="button" id="close-expense-cat-detail-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>
                <div id="exp-cat-detail-body" class="sim-sheet-body" style="gap:10px;"></div>
            </div>
        `;
        document.body.appendChild(modalEl);

        const closeCatDetail = (e) => {
            if (e) e.stopPropagation();
            modalEl.classList.add('hidden');
        };
        modalEl.querySelector('#back-expense-cat-detail-btn')?.addEventListener('click', closeCatDetail);
        modalEl.querySelector('#close-expense-cat-detail-btn')?.addEventListener('click', closeCatDetail);
        let backdropDown = false;
        modalEl.addEventListener('pointerdown', (e) => { backdropDown = (e.target === modalEl); }, { passive: true });
        modalEl.addEventListener('click', (e) => {
            if (e.target === modalEl && backdropDown) closeCatDetail(e);
            backdropDown = false;
        });
    }

    const backBtnEl = modalEl.querySelector('#back-expense-cat-detail-btn');
    if (backBtnEl) {
        const backLbl = origin === 'budget' ? 'Volver a Presupuesto' : 'Volver a Gastos del Mes';
        backBtnEl.setAttribute('aria-label', backLbl);
        backBtnEl.title = backLbl;
    }

    const matchCategoryTx = (t) => {
        if (!t || t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isAdjustment) {
            return null;
        }
        const isRef = t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t);
        if (isInc) {
            if (t.type !== 'income' || isRef || t.isCxcWriteOff) return null;
            const cName = cleanCatName(t.category || '') || 'Otros Ingresos';
            if (cName !== cleanTarget) return null;
            return {
                isRefund: false,
                isPending: !isClosedFn(t),
                subKey: cleanCatName(t.subcategory || '') || 'General'
            };
        }
        if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) {
            const cName = cleanCatName(t.category || '') || 'Otros Gastos';
            if (cName !== cleanTarget) return null;
            return {
                isRefund: false,
                isPending: !isClosedFn(t),
                subKey: cleanCatName(t.subcategory || '') || 'General'
            };
        }
        if (isRef && t.refundCategory && (cleanCatName(t.refundCategory) || 'Otros Gastos') === cleanTarget) {
            return {
                isRefund: true,
                isPending: !isClosedFn(t),
                subKey: cleanCatName(t.refundSubcategory || '') || 'General'
            };
        }
        return null;
    };

    const calcCategoryNetForMonth = (mId) => {
        let posSum = 0;
        let refSum = 0;
        (financeData.transactions || []).forEach((t) => {
            if (getTxMonthId(t) !== mId) return;
            const m = matchCategoryTx(t);
            if (!m || m.isPending) return;
            if (m.isRefund) refSum = round2(refSum + round2(t.amount));
            else posSum = round2(posSum + round2(t.amount));
        });
        return Math.max(0, round2(posSum - refSum));
    };

    // 1. Tendencia de los últimos 3 meses (cerrados reales)
    const trendMonths = [];
    for (let i = 2; i >= 0; i--) {
        const d = new Date(baseY, baseM - 1 - i, 1);
        const mId = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        trendMonths.push({
            mId,
            shortLabel: getShortMonthLabel(d),
            fullLabel: `${getShortMonthLabel(d)} ${String(d.getFullYear()).slice(-2)}`,
            amount: calcCategoryNetForMonth(mId),
            isCurrent: i === 0
        });
    }

    const prevM = trendMonths[1];
    const currM = trendMonths[2];
    const avg3m = round2((trendMonths[0].amount + trendMonths[1].amount + trendMonths[2].amount) / 3);
    const maxTrend = Math.max(...trendMonths.map((m) => m.amount), 1);

    const catBudgetLimit = matchedCatObj && typeof getCategoryLimitForMonth === 'function'
        ? getCategoryLimitForMonth(matchedCatObj, baseM - 1, baseY)
        : 0;

    let deltaPillHtml = '';
    if (prevM.amount <= 0 && currM.amount > 0) {
        deltaPillHtml = `<span class="widget-badge neutral" style="font-size:0.6562rem;">Sin ${isInc ? 'ingreso' : 'gasto'} en ${esc(prevM.shortLabel)}</span>`;
    } else if (prevM.amount > 0) {
        const diffAmt = round2(currM.amount - prevM.amount);
        const diffPct = round2((diffAmt / prevM.amount) * 100);
        if (Math.abs(diffAmt) < 0.01) {
            deltaPillHtml = `<span class="widget-badge neutral" style="font-size:0.6562rem;">Igual que ${esc(prevM.shortLabel)}</span>`;
        } else {
            const isUp = diffAmt > 0;
            const pillCls = isInc ? (isUp ? 'good' : 'danger') : (isUp ? 'danger' : 'good');
            const arrow = isUp ? '↑' : '↓';
            const sign = isUp ? '+' : '−';
            deltaPillHtml = `<span class="widget-badge ${pillCls} privacy-sensitive" style="font-size:0.6562rem;">${arrow} ${sign}${String(Math.abs(diffPct)).replace('.', ',')}% (${sign}${formatCompact(Math.abs(diffAmt))} vs. ${esc(prevM.shortLabel)})</span>`;
        }
    }

    const W = 320, H = 122, padL = 16, padR = 16, padT = 22, padB = 24;
    const plotH = H - padT - padB;
    const baseYLine = padT + plotH;
    const colW = (W - padL - padR) / 3;
    const barW = 44;

    let barsSvg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block;">
        <line x1="${padL}" y1="${baseYLine}" x2="${W - padR}" y2="${baseYLine}" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>`;
    if (catBudgetLimit > 0 && catBudgetLimit <= maxTrend * 1.15) {
        const bY = Math.max(padT, baseYLine - (Math.min(catBudgetLimit, maxTrend) / maxTrend) * plotH);
        barsSvg += `<line x1="${padL}" y1="${bY.toFixed(1)}" x2="${W - padR}" y2="${bY.toFixed(1)}" stroke="var(--sem-alert)" stroke-width="1.3" stroke-dasharray="4,3" stroke-opacity="0.82"/>`;
    }
    trendMonths.forEach((m, idx) => {
        const cx = padL + colW * idx + colW / 2;
        const barH = m.amount > 0 ? Math.max(6, (m.amount / maxTrend) * plotH) : 3;
        const yTop = baseYLine - barH;
        const fillCol = m.isCurrent ? safeColor : `color-mix(in srgb, ${safeColor} 32%, var(--text-muted))`;
        const fillOp = m.isCurrent ? '1' : '0.45';
        const barLbl = privOn ? '••••' : formatCompact(m.amount);
        barsSvg += `
            <rect x="${(cx - barW / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW}" height="${barH.toFixed(1)}" rx="8" fill="${fillCol}" fill-opacity="${fillOp}"/>
            <text x="${cx.toFixed(1)}" y="${Math.max(12, yTop - 6).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="${m.isCurrent ? '800' : '600'}" fill="${m.isCurrent ? 'var(--text-main)' : '#94a3b8'}">${esc(barLbl)}</text>
            <text x="${cx.toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="10" font-weight="${m.isCurrent ? '800' : '600'}" fill="${m.isCurrent ? 'var(--text-main)' : '#94a3b8'}">${esc(m.fullLabel)}</text>
        `;
    });
    barsSvg += `</svg>`;

    // 2. Recolección de movimientos del mes (cerrados + pendientes/programados) y dona
    const monthCatTxs = [];
    const bySubcat = {};
    const refBySubcat = {};
    const byMerchant = {};
    const countBySubcat = {};

    (financeData.transactions || []).forEach((t) => {
        if (getTxMonthId(t) !== monthId) return;
        const m = matchCategoryTx(t);
        if (!m) return;

        const effAmt = round2(m.isPending ? (t.amount > 0 ? t.amount : (t.budgetedAmount || 0)) : t.amount);
        const sortTs = typeof getTxEffectiveDateObj === 'function'
            ? getTxEffectiveDateObj(t, currentDate).getTime()
            : (Number(t.id) || 0);

        monthCatTxs.push({
            tx: t,
            isRefund: m.isRefund,
            isPending: m.isPending,
            subKey: m.subKey,
            amt: effAmt,
            sortTs
        });
        countBySubcat[m.subKey] = (countBySubcat[m.subKey] || 0) + 1;

        if (!m.isPending) {
            if (m.isRefund) {
                refBySubcat[m.subKey] = round2((refBySubcat[m.subKey] || 0) + effAmt);
            } else {
                bySubcat[m.subKey] = round2((bySubcat[m.subKey] || 0) + effAmt);
                const descKey = stripLeadingEmoji(t.description || '').trim() || 'Sin descripción';
                byMerchant[descKey] = round2((byMerchant[descKey] || 0) + effAmt);
            }
        }
    });

    Object.keys(refBySubcat).forEach((refSub) => {
        if (bySubcat[refSub] !== undefined) {
            bySubcat[refSub] = Math.max(0, round2(bySubcat[refSub] - refBySubcat[refSub]));
        }
    });

    const subEntries = Object.entries(bySubcat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const hasRealSubcats = subEntries.length >= 2 || (subEntries.length === 1 && subEntries[0][0] !== 'General');

    let donutTitle = 'Participación por Subcategoría';
    let donutSlices = [];

    if (hasRealSubcats) {
        donutSlices = subEntries.map(([label, value]) => ({ label, value }));
    } else {
        donutTitle = isInc ? 'Principales Ingresos en esta Categoría' : 'Principales Gastos en esta Categoría';
        const merchSorted = Object.entries(byMerchant).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
        if (merchSorted.length <= 4) {
            donutSlices = merchSorted.map(([label, value]) => ({ label, value }));
        } else {
            const top4 = merchSorted.slice(0, 4).map(([label, value]) => ({ label, value }));
            const restSum = round2(merchSorted.slice(4).reduce((s, [, v]) => s + v, 0));
            donutSlices = restSum > 0 ? [...top4, { label: `Otros (${merchSorted.length - 4})`, value: restSum }] : top4;
        }
    }

    const donutTotal = round2(donutSlices.reduce((s, it) => s + it.value, 0));
    const slicePalette = [safeColor, '#10B981', '#F59E0B', '#8B5CF6', '#EC4899', '#06B6D4', '#64748B'];

    let donutSvgHtml = '';
    let donutLegendHtml = '';
    if (donutSlices.length > 0 && donutTotal > 0) {
        const R = 36, C = 2 * Math.PI * R;
        let offset = 0;
        let circles = '';
        donutSlices.forEach((sl, idx) => {
            const pct = (sl.value / donutTotal) * 100;
            const dash = (pct / 100) * C;
            const col = slicePalette[idx % slicePalette.length];
            circles += `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${col}" stroke-width="15" stroke-dasharray="${dash.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"/>`;
            offset += dash;

            donutLegendHtml += `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:5px 0; border-bottom:1px solid var(--border-color); font-size:0.7188rem;">
                    <span style="display:flex; align-items:center; gap:6px; min-width:0; flex:1;">
                        <i class="dot" style="background:${col}; flex-shrink:0;"></i>
                        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--text-main); font-weight:600;">${esc(sl.label)}</span>
                    </span>
                    <span class="privacy-sensitive" style="flex-shrink:0; white-space:nowrap; font-size:0.6875rem; color:var(--text-muted); font-weight:700;">
                        <b style="color:var(--text-main);">${formatCompact(sl.value)}</b> • ${pct.toFixed(0)}%
                    </span>
                </div>
            `;
        });
        donutSvgHtml = `
            <div style="position:relative; width:108px; height:108px; flex-shrink:0;">
                <svg viewBox="0 0 100 100" style="width:108px; height:108px; transform:rotate(-90deg); display:block;">
                    <circle cx="50" cy="50" r="${R}" fill="none" stroke="rgba(148,163,184,0.16)" stroke-width="15"/>
                    ${circles}
                </svg>
                <div style="position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; pointer-events:none;">
                    <small style="font-size:0.5625rem; font-weight:700; color:var(--text-muted); text-transform:uppercase;">${hasRealSubcats ? 'Subcat.' : 'Ítems'}</small>
                    <strong style="font-size:0.875rem; font-weight:800; color:var(--text-main);">${donutSlices.length}</strong>
                </div>
            </div>
        `;
    }

    monthCatTxs.sort((a, b) => (b.sortTs - a.sortTs) || ((Number(b.tx.id) || 0) - (Number(a.tx.id) || 0)));

    // Píldoras de subcategoría (configuradas + presentes en movimientos del mes)
    const subcatOrder = [];
    const seenSubs = new Set();
    const pushSubKey = (sName) => {
        const cleanS = cleanCatName(sName || '') || 'General';
        if (!seenSubs.has(cleanS)) {
            seenSubs.add(cleanS);
            subcatOrder.push(cleanS);
        }
    };
    (matchedCatObj?.subcategories || []).forEach((s) => {
        if (s && !s.isArchived && s.name) pushSubKey(s.name);
    });
    Object.keys(countBySubcat).forEach(pushSubKey);

    const hasSubcatFilterPills = subcatOrder.some((s) => s !== 'General');
    if (activeSubcat !== 'all' && !seenSubs.has(activeSubcat)) {
        activeSubcat = 'all';
    }

    const iconBox = document.getElementById('exp-cat-detail-icon');
    if (iconBox) {
        const softBg = catTokens?.softBg || `color-mix(in srgb, ${safeColor} 14%, transparent)`;
        const fgCol = catTokens?.fgOnCard || safeColor;
        iconBox.style.setProperty('--entity-soft', softBg);
        iconBox.style.setProperty('--entity-fg', fgCol);
        iconBox.style.background = softBg;
        iconBox.style.color = fgCol;
        iconBox.innerHTML = getCategoryIcon(rawCatName, catType);
    }
    const titleEl = document.getElementById('exp-cat-detail-title');
    if (titleEl) titleEl.textContent = cleanTarget;
    const subEl = document.getElementById('exp-cat-detail-subtitle');
    if (subEl) {
        const capWord = isInc ? 'Meta' : 'Presupuesto';
        const budgetTag = catBudgetLimit > 0 ? ` • ${capWord}: ${formatCompact(catBudgetLimit)}` : '';
        subEl.textContent = `${currM.fullLabel.toUpperCase()} • ${monthCatTxs.length} mov.${budgetTag}`;
    }

    const sparkleSvgCat = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>`;
    const isPastCatMonth = String(monthId) < String(getMonthId(currentDate));
    const topSlice = donutSlices.length > 0 ? donutSlices[0] : null;
    const topSlicePct = (topSlice && donutTotal > 0) ? Math.round((topSlice.value / donutTotal) * 100) : 0;
    const topSliceTxt = topSlice ? `<b>${esc(topSlice.label)}</b> (${topSlicePct}%)` : '';

    const fmtPrivCat = (v) => `<span class="privacy-sensitive">${esc(formatMoney(v))}</span>`;
    let catLumiBadge = 'Lectura';
    let catLumiAdvice = '';

    if (!isInc && catBudgetLimit > 0) {
        const execCatPct = Math.round((currM.amount / catBudgetLimit) * 100);
        if (currM.amount > catBudgetLimit) {
            const overCat = round2(currM.amount - catBudgetLimit);
            catLumiBadge = 'Tope superado';
            catLumiAdvice = `${isPastCatMonth ? 'Cerraste' : 'Superaste'} el tope de <b>${esc(cleanTarget)}</b> por <b>${fmtPrivCat(overCat)}</b> (${execCatPct}% ejecutado).${topSlice ? ` El mayor peso estuvo en ${topSliceTxt} con <b>${fmtPrivCat(topSlice.value)}</b>.` : ''}${!isPastCatMonth ? ' Puedes cubrir este exceso con Cubrir en Presupuesto.' : ''}`;
        } else if (execCatPct >= 85) {
            const remCat = round2(catBudgetLimit - currM.amount);
            catLumiBadge = `${execCatPct}% del tope`;
            catLumiAdvice = `${isPastCatMonth ? 'Ejecutaste' : 'Llevas'} el <b>${execCatPct}%</b> del tope de esta categoría${!isPastCatMonth ? ` (te quedan <b>${fmtPrivCat(remCat)}</b> disponibles)` : ''}.${topSlice ? ` Lidera ${topSliceTxt}.` : ''}`;
        } else {
            const remCat = round2(catBudgetLimit - currM.amount);
            catLumiBadge = `En rango (${execCatPct}%)`;
            catLumiAdvice = `Buen control: ${isPastCatMonth ? `usaste el <b>${execCatPct}%</b> y ahorraste <b>${fmtPrivCat(remCat)}</b> frente al tope` : `vas al <b>${execCatPct}%</b> con <b>${fmtPrivCat(remCat)}</b> de margen`}.${topSlice ? ` Tu principal rubro aquí es ${topSliceTxt}.` : ''}`;
        }
    } else if (isInc && catBudgetLimit > 0) {
        const execIncPct = Math.round((currM.amount / catBudgetLimit) * 100);
        if (currM.amount >= catBudgetLimit) {
            catLumiBadge = `Meta cumplida (${execIncPct}%)`;
            catLumiAdvice = `Alcanzaste el <b>${execIncPct}%</b> de la meta en <b>${esc(cleanTarget)}</b> con <b>${fmtPrivCat(currM.amount)}</b>.`;
        } else {
            const missingInc = round2(catBudgetLimit - currM.amount);
            catLumiBadge = `${execIncPct}% de la meta`;
            catLumiAdvice = `Llevas <b>${fmtPrivCat(currM.amount)}</b> recibidos; faltan <b>${fmtPrivCat(missingInc)}</b> para completar la meta mensual.`;
        }
    } else if (prevM.amount > 0) {
        const diffCat = round2(currM.amount - prevM.amount);
        const diffCatPct = Math.round((Math.abs(diffCat) / prevM.amount) * 100);
        if (diffCat > 0.01) {
            catLumiBadge = `+${diffCatPct}% vs. ${esc(prevM.shortLabel)}`;
            catLumiAdvice = `${isPastCatMonth ? 'Subió' : 'Sube'} <b>${fmtPrivCat(diffCat)}</b> frente a ${esc(prevM.shortLabel)}${topSlice ? `, impulsado por ${topSliceTxt}` : ''}.`;
        } else if (diffCat < -0.01) {
            catLumiBadge = `−${diffCatPct}% vs. ${esc(prevM.shortLabel)}`;
            catLumiAdvice = `${isPastCatMonth ? 'Bajó' : 'Baja'} <b>${fmtPrivCat(Math.abs(diffCat))}</b> frente a ${esc(prevM.shortLabel)}.${topSlice ? ` El principal rubro fue ${topSliceTxt}.` : ''}`;
        } else {
            catLumiBadge = 'Estable';
            catLumiAdvice = `Se mantiene igual que en ${esc(prevM.shortLabel)}${topSlice ? `, liderado por ${topSliceTxt}` : ''}.`;
        }
    } else {
        catLumiBadge = topSlice ? `${topSlicePct}% concentrado` : (isInc ? 'Sin meta' : 'Sin tope');
        catLumiAdvice = `${topSlice ? `${topSliceTxt} concentra <b>${fmtPrivCat(topSlice.value)}</b> en <b>${esc(cleanTarget)}</b>. ` : ''}Si asignas ${isInc ? 'una meta' : 'un presupuesto'} a esta categoría, verás la línea de referencia en la gráfica superior.`;
    }

    const catLumiTipHtml = currM.amount > 0 ? `
        <div class="lumi-quincena-tip" style="margin: 0 0 12px 0;">
            <div class="lumi-quincena-header">
                <span style="display:inline-flex; align-items:center; gap:5px;">${sparkleSvgCat} Tip de Lumi</span>
                <span class="lumi-quincena-badge">${catLumiBadge}</span>
            </div>
            <div>${catLumiAdvice}</div>
        </div>` : '';

    const subcatPillsHtml = hasSubcatFilterPills ? `
        <div id="exp-cat-subfilter-bar" class="exp-cat-subfilter-bar" role="tablist" aria-label="Filtrar por subcategoría">
            <button type="button" role="tab" class="exp-cat-subfilter-pill${activeSubcat === 'all' ? ' is-active' : ''}" aria-selected="${activeSubcat === 'all' ? 'true' : 'false'}" data-exp-subfilter="all">
                <span>Todas</span>
                <span class="exp-cat-subfilter-num">${monthCatTxs.length}</span>
            </button>
            ${subcatOrder.map((sKey) => {
                const isAct = activeSubcat === sKey;
                const cnt = countBySubcat[sKey] || 0;
                return `
                    <button type="button" role="tab" class="exp-cat-subfilter-pill${isAct ? ' is-active' : ''}" aria-selected="${isAct ? 'true' : 'false'}" data-exp-subfilter="${escA(sKey)}">
                        <span>${esc(sKey)}</span>
                        <span class="exp-cat-subfilter-num">${cnt}</span>
                    </button>
                `;
            }).join('')}
        </div>
    ` : '';

    const bodyEl = document.getElementById('exp-cat-detail-body');
    if (bodyEl) {
        const lineNoteLabel = isInc ? 'Línea punteada: meta del mes' : 'Línea punteada: presupuesto del mes';
        bodyEl.innerHTML = `
            <div class="glass-sub-box" style="margin-bottom:12px; padding:13px;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                    <div>
                        <small style="display:block; font-size:0.625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted);">Tendencia últimos 3 meses</small>
                        <strong class="privacy-sensitive" style="font-size:1.25rem; font-weight:800; color:var(--text-main); letter-spacing:-0.4px;">${formatMoneyHtml(currM.amount)}</strong>
                    </div>
                    <div style="text-align:right;">
                        ${deltaPillHtml}
                        <small class="privacy-sensitive" style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:4px; font-weight:600;">Prom. 3m: <b style="color:var(--text-main);">${formatCompact(avg3m)}</b></small>
                    </div>
                </div>
                ${barsSvg}
                ${catBudgetLimit > 0 ? `<div class="privacy-sensitive" style="margin-top:6px; font-size:0.6562rem; color:var(--text-muted); display:flex; justify-content:space-between;"><span>${lineNoteLabel}</span><b style="color:var(--sem-alert);">${formatMoney(catBudgetLimit)}</b></div>` : ''}
            </div>

            ${donutSvgHtml ? `
            <div class="glass-sub-box" style="margin-bottom:12px; padding:13px;">
                <strong style="display:block; font-size:0.75rem; font-weight:800; color:var(--text-main); margin-bottom:10px;">${donutTitle}</strong>
                <div style="display:flex; align-items:center; gap:14px;">
                    ${donutSvgHtml}
                    <div style="flex:1; min-width:0;">${donutLegendHtml}</div>
                </div>
            </div>` : ''}

            ${catLumiTipHtml}

            <div>
                <div class="exp-cat-tx-head">
                    <strong id="exp-cat-tx-heading" style="font-size:0.7812rem; font-weight:800; color:var(--text-main);">Movimientos de ${esc(currM.shortLabel)}</strong>
                    <button type="button" id="btn-exp-cat-jump-history" class="section-link-btn" style="font-size:0.7188rem;">Ver en Movimientos ›</button>
                </div>
                ${subcatPillsHtml}
                <div id="exp-cat-tx-list-slot"></div>
            </div>
        `;

        const listSlot = bodyEl.querySelector('#exp-cat-tx-list-slot');
        const headingEl = bodyEl.querySelector('#exp-cat-tx-heading');
        const filterBarEl = bodyEl.querySelector('#exp-cat-subfilter-bar');

        const buildReturnCtx = () => ({
            catKey: rawCatName,
            monthId,
            accentColor: safeColor,
            origin,
            options: {
                type: catType,
                subcatFilter: activeSubcat,
                origin
            }
        });

        const renderFilteredRows = () => {
            if (!listSlot) return;
            const visible = activeSubcat === 'all'
                ? monthCatTxs
                : monthCatTxs.filter((item) => item.subKey === activeSubcat);

            if (headingEl) {
                headingEl.textContent = activeSubcat === 'all'
                    ? `Movimientos de ${currM.shortLabel} (${visible.length})`
                    : `${activeSubcat} · ${currM.shortLabel} (${visible.length})`;
            }

            if (visible.length === 0) {
                const emptyText = activeSubcat !== 'all'
                    ? `Sin movimientos en «${esc(activeSubcat)}» durante ${esc(currM.fullLabel)}.`
                    : `Sin movimientos registrados en esta categoría durante ${esc(currM.fullLabel)}.`;
                const addBtnLbl = activeSubcat !== 'all' && activeSubcat !== 'General'
                    ? `+ Registrar en ${esc(activeSubcat)}`
                    : `+ Registrar ${isInc ? 'ingreso' : 'gasto'} aquí`;
                listSlot.innerHTML = `
                    <div class="exp-cat-empty-box">
                        <small style="color:var(--text-muted); font-size:0.75rem; line-height:1.4;">${emptyText}</small>
                        <button type="button" id="btn-exp-cat-quick-add" class="mini-action-btn" style="font-weight:800; color:var(--accent);">${addBtnLbl}</button>
                    </div>
                `;
                return;
            }

            listSlot.innerHTML = visible.map(({ tx, isRefund, isPending, subKey, amt }) => {
                const showSub = activeSubcat === 'all' && subKey && subKey !== 'General' && !isRefund;
                const subPart = showSub ? ` • ${esc(subKey)}` : '';
                const accLabel = esc(stripLeadingEmoji(getAccountObj(tx.account).name));
                const sign = (isInc || isRefund) ? '+' : '−';
                const amtCls = (isInc || isRefund) ? 'positive' : 'negative';
                const badgesHtml = [
                    isPending ? '<span class="exp-cat-tx-badge is-pending">Programado</span>' : '',
                    isRefund ? '<span class="exp-cat-tx-badge is-refund">Reembolso</span>' : ''
                ].filter(Boolean).join(' ');

                return `
                    <div class="exp-cat-tx-row${isPending ? ' is-pending' : ''}" data-cat-tx-id="${escA(tx.id)}">
                        <div style="min-width:0; flex:1;">
                            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:5px;">
                                <strong style="font-size:0.8125rem; color:var(--text-main); line-height:1.25; overflow-wrap:break-word;">${esc(stripLeadingEmoji(tx.description || cleanTarget))}</strong>
                                ${badgesHtml}
                            </div>
                            <small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px;">${esc(tx.date || '')} • ${accLabel}${subPart}</small>
                        </div>
                        <strong class="${amtCls} privacy-sensitive" style="font-size:0.8125rem; font-weight:800; white-space:nowrap; flex-shrink:0; font-variant-numeric:tabular-nums lining-nums;">${sign}${formatMoney(amt)}</strong>
                    </div>
                `;
            }).join('');
        };

        filterBarEl?.addEventListener('click', (ev) => {
            const pill = ev.target.closest('[data-exp-subfilter]');
            if (!pill) return;
            ev.stopPropagation();
            activeSubcat = pill.getAttribute('data-exp-subfilter') || 'all';
            filterBarEl.querySelectorAll('.exp-cat-subfilter-pill').forEach((btn) => {
                const on = btn === pill;
                btn.classList.toggle('is-active', on);
                btn.setAttribute('aria-selected', on ? 'true' : 'false');
            });
            pill.scrollIntoView?.({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
            renderFilteredRows();
        });

        listSlot?.addEventListener('click', (ev) => {
            if (ev.target.closest('#btn-exp-cat-quick-add')) {
                ev.stopPropagation();
                if (typeof window.openOmniModal === 'function') {
                    const matchedSub = (activeSubcat !== 'all' && activeSubcat !== 'General')
                        ? ((matchedCatObj?.subcategories || []).find((s) => cleanCatName(s.name) === activeSubcat)?.name || activeSubcat)
                        : 'General';
                    const retCtx = buildReturnCtx();
                    window.openOmniModal({
                        type: catType,
                        category: `${rawCatName}::${matchedSub}`
                    });
                    const catSel = document.getElementById('trans-category');
                    if (catSel) catSel.dispatchEvent(new Event('change', { bubbles: true }));
                    window.returnToExpenseCategoryDetail = retCtx;
                }
                return;
            }

            const row = ev.target.closest('[data-cat-tx-id]');
            if (!row) return;
            const txId = row.getAttribute('data-cat-tx-id');
            if (txId && typeof openEditModal === 'function') {
                const retCtx = buildReturnCtx();
                openEditModal(txId);
                window.returnToExpenseCategoryDetail = retCtx;
            }
        });

        bodyEl.querySelector('#btn-exp-cat-jump-history')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            const qText = (activeSubcat !== 'all' && activeSubcat !== 'General') ? activeSubcat : cleanTarget;
            if (typeof window.clearActiveTripHistoryFilter === 'function') {
                window.clearActiveTripHistoryFilter(false);
            }
            if (typeof forceCloseAllModals === 'function') forceCloseAllModals();
            if (typeof activeHistoryFilter !== 'undefined') activeHistoryFilter = catType;
            document.querySelectorAll('.pill-btn[data-filter]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-filter') === catType);
            });
            if (typeof historySearchQuery !== 'undefined') historySearchQuery = qText;
            const searchInp = document.getElementById('history-search-input');
            if (searchInp) searchInp.value = qText;
            window.switchMainTab?.('movements');
            if (typeof updateDashboard === 'function') updateDashboard();
        });

        renderFilteredRows();
    }

    document.body.appendChild(modalEl);
    modalEl.classList.remove('hidden');
};

if (!window._lumenExpCatDetailLifecycleBound) {
    window._lumenExpCatDetailLifecycleBound = true;
    document.addEventListener('lumen:tx-modal-close', () => {
        requestAnimationFrame(() => {
            const txModal = document.getElementById('transaction-modal');
            if (!txModal || !txModal.classList.contains('hidden')) return;
            const pendingRet = window.returnToExpenseCategoryDetail;
            if (!pendingRet) return;
            window.returnToExpenseCategoryDetail = null;
            if (pendingRet.origin === 'budget') {
                if (typeof renderBudgetView === 'function') renderBudgetView();
            } else {
                document.getElementById('expenses-modal')?.classList.remove('hidden');
                if (typeof renderExpensesBreakdown === 'function') renderExpensesBreakdown(getMonthId(viewDate));
            }
            window.openExpenseCategoryDetail?.(
                pendingRet.catKey,
                pendingRet.monthId,
                pendingRet.accentColor,
                pendingRet.options || {}
            );
        });
    });

    window.addEventListener('lumen:vault-locked', () => {
        window.returnToExpenseCategoryDetail = null;
        const m = document.getElementById('expense-category-detail-modal');
        if (m) {
            m.classList.add('hidden');
            const b = m.querySelector('#exp-cat-detail-body');
            if (b) b.innerHTML = '';
        }
    });
}

const syncNewAccountGmfUI = () => {
    const subType = document.getElementById('new-account-subtype')?.value || 'savings';
    const box = document.getElementById('new-account-gmf-box');
    const exemptCheck = document.getElementById('new-account-gmf-exempt');
    const hintEl = document.getElementById('new-account-gmf-hint');
    const subEl = document.getElementById('new-account-gmf-sub');
    if (!box || !exemptCheck || !hintEl || !subEl) return;

    const uvt = round2((typeof getTaxParams === 'function' ? getTaxParams().uvt : 52374) || 52374);
    const isGmf350EligibleAsset = (a) => Boolean(
        a &&
        a.category === 'asset' &&
        String(a.id || '').toLowerCase() !== 'efectivo' &&
        !String(a.id || '').startsWith('CxC_') &&
        a.accountSubType !== 'cash' &&
        a.accountSubType !== 'checking'
    );
    let fixedInvalidGmf = false;
    (financeData.customAccounts || []).forEach(a => {
        if (a && a.gmfExempt && !isGmf350EligibleAsset(a)) {
            a.gmfExempt = false;
            fixedInvalidGmf = true;
        }
    });
    if (fixedInvalidGmf) {
        try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
    }
    const existingExempt = (financeData.customAccounts || []).find(a => isGmf350EligibleAsset(a) && a.gmfExempt);

    if (subType === 'cash' || subType === 'checking') {
        box.classList.add('hidden');
        exemptCheck.checked = false;
        exemptCheck.disabled = false;
        exemptCheck.closest('.switch-row').style.opacity = '1';
        return;
    }

    box.classList.remove('hidden');

    if (existingExempt) {
        const escEx = window.escapeHtml || ((s) => String(s ?? ''));
        exemptCheck.checked = false;
        exemptCheck.disabled = true;
        exemptCheck.closest('.switch-row').style.opacity = '0.5';
        subEl.innerHTML = `<span style="color:#d97706; display:inline-flex; align-items:center; gap:5px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> Bloqueado: "${escEx(stripLeadingEmoji(existingExempt.name))}" ya está exenta.</span>`;
        hintEl.innerHTML = '';
        hintEl.classList.add('hidden');
    } else {
        exemptCheck.disabled = false;
        exemptCheck.closest('.switch-row').style.opacity = '1';
        subEl.innerHTML = `Tope exento hasta 350 UVT/mes (1 cuenta por titular)`;
        hintEl.classList.remove('hidden');
        
        const hintContent = subType === 'wallet'
            ? `Las billeteras tienen exención automática hasta <b>65 UVT/mes</b> sin gastar tu marca de 350 UVT. Actívalo solo si elegiste esta cuenta para el tope principal.`
            : `Por ley en Colombia solo puedes marcar <b>1 cuenta de ahorros</b> exenta hasta 350 UVT/mes (${formatMoney(round2(350 * uvt))}).`;
            
        hintEl.innerHTML = `
            <div style="background:rgba(0,0,0,0.03); border:1px solid var(--border-color); border-radius:10px; padding:8px 10px; font-size:0.6562rem; color:var(--text-muted); line-height:1.35; display:flex; align-items:flex-start; gap:6px;">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                <span>${hintContent}</span>
            </div>
        `;
    }
};

const syncNewAccountRemuneratedUI = () => {
    const subType = document.getElementById('new-account-subtype')?.value || 'savings';
    const eligible = subType === 'savings' || subType === 'wallet' || subType === 'checking';
    const box = document.getElementById('new-account-remunerated-box');
    const chk = document.getElementById('new-account-is-remunerated');
    const fields = document.getElementById('new-account-remunerated-fields');
    if (box) box.classList.toggle('hidden', !eligible);
    if (!eligible && chk) chk.checked = false;
    if (fields) fields.classList.toggle('hidden', !(eligible && chk?.checked));
};
document.getElementById('new-account-subtype')?.addEventListener('change', () => {
    syncNewAccountGmfUI();
    syncNewAccountRemuneratedUI();
});
document.getElementById('new-account-is-remunerated')?.addEventListener('change', syncNewAccountRemuneratedUI);
document.getElementById('new-account-gmf-exempt')?.addEventListener('change', syncNewAccountGmfUI);
syncNewAccountGmfUI();
syncNewAccountRemuneratedUI();

// Formularios de Creación de Cuentas, Tarjetas y Préstamos
document.getElementById('add-account-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('new-account-name').value.trim();
    const rawCurrSel = String(document.getElementById('new-account-currency')?.value || 'COP').trim().toUpperCase();
    const accountCurrency = (rawCurrSel === 'USD' || rawCurrSel === 'EUR') ? rawCurrSel : 'COP';
    const rawInitialText = String(document.getElementById('new-account-initial')?.value || '').trim();
    const isInitialBalancePending = rawInitialText === '';
    const initialRaw = parseMoneyInput(rawInitialText);
    const accFxRate = accountCurrency === 'COP'
        ? 1
        : (Number(financeData?.exchangeRates?.[accountCurrency]) || (accountCurrency === 'EUR' ? 4420 : 4150));
    const initial = accountCurrency === 'COP' ? initialRaw : round2(initialRaw * accFxRate);
    const makeDefault = !!document.getElementById('new-account-default')?.checked;
    const excludeLiquidity = !document.getElementById('new-account-liquidity')?.checked;
    const accountSubType = document.getElementById('new-account-subtype')?.value || 'savings';
    const gmfExempt = accountCurrency === 'COP' && (accountSubType === 'savings' || accountSubType === 'wallet') && !!document.getElementById('new-account-gmf-exempt')?.checked;
    const isMgmtEligible = accountSubType === 'savings' || accountSubType === 'checking';
    const hasMgmtFee = isMgmtEligible && !!document.getElementById('new-account-has-mgmt-fee')?.checked;
    const mgmtFee = hasMgmtFee ? parseMoneyInput(document.getElementById('new-account-mgmt-fee')?.value) : 0;
    const mgmtFeeDay = Math.max(1, Math.min(31, parseInt(document.getElementById('new-account-mgmt-day')?.value, 10) || 15));
    const mgmtFeeAutoCharge = hasMgmtFee ? !!document.getElementById('new-account-mgmt-auto')?.checked : true;
    const mgmtFeeWaiverType = hasMgmtFee ? (document.getElementById('new-account-mgmt-waiver-type')?.value || 'none') : 'none';
    const mgmtFeeWaiverAmount = (hasMgmtFee && mgmtFeeWaiverType !== 'none' && mgmtFeeWaiverType !== 'agreement') ? parseMoneyInput(document.getElementById('new-account-mgmt-waiver-amt')?.value) : 0;

    if (hasMgmtFee && mgmtFee <= 0) {
        alert('Ingresa un valor mayor a $0 para la cuota de manejo o desactiva la opción.');
        return;
    }

    if (!name || financeData.customAccounts.some(a => a.id.toLowerCase() === name.toLowerCase())) {
        alert('Nombre de cuenta inválido o duplicado.');
        return;
    }

    if (gmfExempt) {
        financeData.customAccounts.forEach(a => { if (a.category === 'asset') a.gmfExempt = false; });
    }

    financeData.customAccounts.push({
        ...(isInitialBalancePending ? { initialBalancePending: true } : {}),
        id: name,
        name,
        category: 'asset',
        ...(accountCurrency !== 'COP' ? { currency: accountCurrency } : {}),
        accountSubType,
        gmfExempt,
        gmfReviewed: true,
        hasMgmtFee,
        mgmtFee,
        mgmtFeeDay,
        mgmtFeeAutoCharge,
        mgmtFeeWaiverType,
        mgmtFeeWaiverAmount,
        mgmtFeeConfiguredAt: hasMgmtFee ? new Date().toLocaleDateString('en-CA') : '',
        mgmtFeeSkippedMonths: [],
        ...( (() => {
            const rawGrp = document.getElementById('new-account-institution-group')?.value || '';
            const cleanGrp = typeof normalizeInstitutionGroup === 'function' ? normalizeInstitutionGroup(rawGrp) : rawGrp.trim().slice(0, 42);
            const remEligible = accountSubType === 'savings' || accountSubType === 'wallet' || accountSubType === 'checking';
            const isRem = remEligible && !!document.getElementById('new-account-is-remunerated')?.checked;
            const parseDec = (v) => parseFloat(String(v || '0').replace(',', '.')) || 0;
            const remRate = isRem ? Math.max(0, Math.min(80, parseDec(document.getElementById('new-account-remun-rate')?.value))) : 0;
            const remRet = isRem ? Math.max(0, Math.min(35, parseDec(document.getElementById('new-account-remun-withholding')?.value ?? '7'))) : 7;
            const remComp = document.getElementById('new-account-remun-compounding')?.value || 'daily';
            return {
                ...(cleanGrp ? { institutionGroup: cleanGrp } : {}),
                ...(isRem && remRate > 0 ? {
                    isRemunerated: true,
                    remuneratedRateEA: remRate,
                    remuneratedWithholdingPct: remRet,
                    remuneratedCompounding: ['daily', 'monthly', 'annual'].includes(remComp) ? remComp : 'daily'
                } : {})
            };
        })() ),
        isDefault: false,
        showWhenZero: false,
        excludeFromLiquidity: excludeLiquidity
    });
    if (makeDefault) setDefaultAccount(name, false);

    if (initial > 0) {
        const now = new Date();
        financeData.transactions.push({
            id: now.getTime(), monthId: getMonthId(now), type: 'income', status: 'closed',
            account: name, description: 'Saldo Inicial', amount: initial,
            ...(accountCurrency !== 'COP' ? { originalCurrency: accountCurrency, originalAmount: initialRaw, exchangeRateApplied: accFxRate } : {}),
            date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
            isAdjustment: true
        });
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('add-account-form').reset();
    syncNewAccountRemuneratedUI();
    e.target.closest('details')?.removeAttribute('open');
    hasUnsavedChanges = false;
    renderAccountSelects();
    updateDashboard();
});

const updateNewCardPreview = () => {
    const prevEl = document.getElementById('new-card-available-preview');
    const lim = parseMoneyInput(document.getElementById('new-card-limit')?.value);
    const dbt = parseMoneyInput(document.getElementById('new-card-debt')?.value);
    if (prevEl) prevEl.innerText = `Saldo disponible inicial: ${formatMoney(round2(lim - dbt))}`;

    const initQuotaGroup = document.getElementById('new-card-initial-quota-group');
    if (initQuotaGroup) initQuotaGroup.classList.toggle('hidden', dbt <= 0);

    const insPreview = document.getElementById('new-card-insurance-preview');
    const insRate = parseMoneyInput(document.getElementById('new-card-insurance-rate')?.value);
    const insRule = document.getElementById('new-card-insurance-rule')?.value || 'per_million_min1';
    if (insPreview) {
        if (dbt > 0 && insRate > 0) {
            let estIns = 0;
            if (insRule === 'fixed_if_debt') estIns = insRate;
            else if (insRule === 'per_million_ceil') estIns = round2(Math.max(1, Math.ceil(dbt / 1000000)) * insRate);
            else if (insRule === 'per_million_exact') estIns = round2((dbt / 1000000) * insRate);
            else estIns = round2(Math.max(1, dbt / 1000000) * insRate);
            insPreview.innerText = `Seguro estimado sobre saldo inicial: ${formatMoney(estIns)}/mes`;
        } else if (insRule === 'per_million_min1') {
            insPreview.innerText = 'Si el saldo es ≤ $1M cobra la tarifa base; si es mayor, proporcional.';
        } else {
            insPreview.innerText = 'Solo se suma cuando exista saldo adeudado (> $0).';
        }
    }
};
['new-card-limit', 'new-card-debt', 'new-card-insurance-rate'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateNewCardPreview);
});
document.getElementById('new-card-insurance-rule')?.addEventListener('change', updateNewCardPreview);
document.getElementById('new-card-has-mgmt-fee')?.addEventListener('change', (e) => {
    document.getElementById('new-card-mgmt-fields')?.classList.toggle('hidden', !e.target.checked);
    populateCardWaiverAccountSelects();
    syncCardWaiverFieldsVisibility('new');
});
document.getElementById('new-card-mgmt-waiver-type')?.addEventListener('change', () => syncCardWaiverFieldsVisibility('new'));
document.getElementById('edit-card-mgmt-waiver-type')?.addEventListener('change', () => syncCardWaiverFieldsVisibility('edit'));

document.getElementById('new-card-has-insurance')?.addEventListener('change', (e) => {
    document.getElementById('new-card-insurance-fields')?.classList.toggle('hidden', !e.target.checked);
    updateNewCardPreview();
});

document.getElementById('new-card-has-advance-fee')?.addEventListener('change', (e) => {
    document.getElementById('new-card-advance-fields')?.classList.toggle('hidden', !e.target.checked);
});

document.getElementById('new-card-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('new-card-name').value.trim();
    const limit = parseMoneyInput(document.getElementById('new-card-limit').value);
    const debt = parseMoneyInput(document.getElementById('new-card-debt').value);
    const makeDefault = !!document.getElementById('new-card-default')?.checked;
    const hasMgmtFee = !!document.getElementById('new-card-has-mgmt-fee')?.checked;
    const hasInsurance = !!document.getElementById('new-card-has-insurance')?.checked;
    const hasAdvanceFee = !!document.getElementById('new-card-has-advance-fee')?.checked;
    const waiverType = document.getElementById('new-card-mgmt-waiver-type')?.value || 'spend';

    if (!name || financeData.customAccounts.some(a => a.id.toLowerCase() === name.toLowerCase())) {
        alert('Nombre de tarjeta inválido o duplicado.');
        return;
    }

    const newInitTerm = debt > 0 ? Math.max(1, parseInt(document.getElementById('new-card-initial-term')?.value, 10) || 12) : 12;
    const newInitQuota = debt > 0 ? parseMoneyInput(document.getElementById('new-card-initial-quota')?.value) : 0;
    if (debt >= 5000 && newInitQuota > 0 && newInitQuota <= 120) {
        alert(`En "Cuota en Pesos ($/mes)" escribiste ${newInitQuota}, que corresponde a un número de meses y no a un monto en pesos.\n\nEscribe ${newInitQuota} en "Plazo Deuda Inicial (meses)" y deja la casilla de cuota vacía.`);
        return;
    }

    financeData.customAccounts.push({
        id: name, name, category: 'credit_card', isDefault: false, showWhenZero: false, creditLimit: limit,
        initialDebtTerm: newInitTerm,
        initialDebtQuota: newInitQuota,
        cutoffDay: parseInt(document.getElementById('new-card-cutoff').value, 10) || 15,
        paymentDay: parseInt(document.getElementById('new-card-payment').value, 10) || 30,
        rate: parseMoneyInput(document.getElementById('new-card-rate').value),
        rateType: document.getElementById('new-card-rate-type').value,
        zeroInterestMax: parseInt(document.getElementById('new-card-zero-interest-max').value, 10) || 0,
        hasMgmtFee,
        mgmtFee: hasMgmtFee ? parseMoneyInput(document.getElementById('new-card-mgmt-fee')?.value) : 0,
        mgmtFeeRule: document.getElementById('new-card-mgmt-rule')?.value || 'balance_or_use',
        mgmtFeeWaiverType: waiverType,
        mgmtFeeWaiverSpend: hasMgmtFee && (waiverType === 'spend' || waiverType === 'either') ? parseMoneyInput(document.getElementById('new-card-mgmt-waiver')?.value) : 0,
        mgmtFeeWaiverAccountId: hasMgmtFee && (waiverType === 'account_income' || waiverType === 'either') ? (document.getElementById('new-card-mgmt-waiver-account')?.value || '') : '',
        mgmtFeeWaiverIncome: hasMgmtFee && (waiverType === 'account_income' || waiverType === 'either') ? parseMoneyInput(document.getElementById('new-card-mgmt-waiver-income')?.value) : 0,
        hasInsurance,
        insurancePerMillion: hasInsurance ? parseMoneyInput(document.getElementById('new-card-insurance-rate')?.value) : 0,
        insuranceRule: document.getElementById('new-card-insurance-rule')?.value || 'per_million_min1',
        hasAdvanceFee,
        advanceFee: hasAdvanceFee ? parseMoneyInput(document.getElementById('new-card-advance-fee')?.value) : 0,
        unassignedPaymentRule: (() => { const v = document.getElementById('new-card-unassigned-rule')?.value; return (v === 'fifo' || v === 'single_first') ? v : null; })(),
        notifRule: document.getElementById('new-card-notif-rule')?.value || 'default',
        ...((() => {
            const rawExp = String(document.getElementById('new-card-expiry')?.value || '').trim();
            const expMatch = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(rawExp);
            const cleanExp = expMatch && Number(expMatch[1]) >= 1 && Number(expMatch[1]) <= 12
                ? `${String(Number(expMatch[1])).padStart(2, '0')}/${String(expMatch[2]).slice(-2)}`
                : '';
            const rawGrp = document.getElementById('new-card-institution-group')?.value || '';
            const cleanGrp = typeof normalizeInstitutionGroup === 'function' ? normalizeInstitutionGroup(rawGrp) : rawGrp.trim().slice(0, 42);
            return {
                ...(cleanExp ? { expiryMMYY: cleanExp } : {}),
                ...(cleanGrp ? { institutionGroup: cleanGrp } : {})
            };
        })())
    });

    if (makeDefault) setDefaultAccount(name, false);

    if (debt > 0) {
        const now = new Date();
        financeData.transactions.push({
            id: now.getTime(), monthId: getMonthId(now), type: 'expense', status: 'closed',
            account: name, description: 'Saldo Inicial Tarjeta', amount: debt,
            date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
            isAdjustment: true
        });

        if (document.getElementById('new-card-cycle-already-paid')?.checked && typeof getCardActivePayCycle === 'function') {
            const createdCard = financeData.customAccounts.find(a => a.id === name);
            const activeWin = createdCard ? getCardActivePayCycle(createdCard, now) : null;
            if (createdCard && activeWin?.activePayDate && typeof getCycleDueKey === 'function') {
                createdCard.settledCycles = [getCycleDueKey(activeWin.activePayDate)];
            }
        }
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('new-card-form').reset();
    document.getElementById('new-card-initial-quota-group')?.classList.add('hidden');
    document.getElementById('new-card-mgmt-fields')?.classList.add('hidden');
    document.getElementById('new-card-insurance-fields')?.classList.add('hidden');
    document.getElementById('new-card-advance-fields')?.classList.add('hidden');
    e.target.closest('details')?.removeAttribute('open');
    updateNewCardPreview();
    hasUnsavedChanges = false;
    renderAccountSelects();
    updateDashboard();
    renderCardsBreakdown(currentBalances);
});

const populateNewDebtDisburseAccounts = () => {
    const sel = document.getElementById('new-debt-disburse-account');
    if (!sel) return;
    const prev = sel.value;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const liqAssets = sortAlphabeticallyWithDefault(
        (financeData.customAccounts || []).filter(a => a.category === 'asset' && !String(a.id).startsWith('CxC_'))
    );
    sel.innerHTML = liqAssets.map(a =>
        `<option value="${escA(a.id)}">${esc(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`
    ).join('');
    if (prev && liqAssets.some(a => a.id === prev)) sel.value = prev;
    else if (liqAssets[0]) sel.value = liqAssets[0].id;
    sel.dispatchEvent(new Event('change'));
};

const updateNewDebtDisbursePreview = () => {
    const chk = document.getElementById('new-debt-disburse-check');
    const box = document.getElementById('new-debt-disburse-account-box');
    const prevEl = document.getElementById('new-debt-disburse-preview');
    const debtType = document.getElementById('new-debt-type')?.value || 'fixed';
    const isDisburseOn = Boolean(chk?.checked && debtType === 'fixed');
    box?.classList.toggle('hidden', !isDisburseOn);
    if (!isDisburseOn || !prevEl) return;

    const rawOriginal = parseMoneyInput(document.getElementById('new-debt-original')?.value);
    const fianzaVal = parseMoneyInput(document.getElementById('new-debt-fianza')?.value);
    const fianzaType = document.getElementById('new-debt-fianza-type')?.value || 'pct';
    const fianzaIva = !!document.getElementById('new-debt-fianza-iva')?.checked;
    const fianzaMode = document.getElementById('new-debt-fianza-mode')?.value || 'deduct_from_disbursement';
    const fianzaAmt = typeof calculateFianzaAmount === 'function'
        ? calculateFianzaAmount(rawOriginal, fianzaVal, fianzaType, fianzaIva)
        : 0;

    if (rawOriginal <= 0) {
        prevEl.textContent = '';
        return;
    }
    const netReceived = fianzaMode === 'deduct_from_disbursement'
        ? Math.max(0, round2(rawOriginal - fianzaAmt))
        : rawOriginal;
    const finalLiability = fianzaMode === 'add_to_principal'
        ? round2(rawOriginal + fianzaAmt)
        : rawOriginal;
    prevEl.textContent = fianzaAmt > 0
        ? `Entran ${formatMoney(netReceived)} a tu cuenta · Pasivo registrado: ${formatMoney(finalLiability)}`
        : `Entran ${formatMoney(netReceived)} a tu cuenta`;
};

const renderDebtFixedFeesAutoHint = (prefix = 'new') => {
    const isEdit = prefix === 'edit';
    const hintBox = document.getElementById(isEdit ? 'edit-debt-fees-autodetect-hint' : 'new-debt-fees-autodetect-hint');
    if (!hintBox) return;

    const debtType = document.getElementById(isEdit ? 'edit-debt-type' : 'new-debt-type')?.value || 'fixed';
    if (debtType !== 'fixed') {
        hintBox.classList.add('hidden');
        hintBox.innerHTML = '';
        return;
    }

    const rawOrig = parseMoneyInput(document.getElementById(isEdit ? 'edit-debt-original' : 'new-debt-original')?.value);
    let effOrig = rawOrig;
    if (!isEdit) {
        const fVal = parseMoneyInput(document.getElementById('new-debt-fianza')?.value);
        const fType = document.getElementById('new-debt-fianza-type')?.value || 'pct';
        const fIva = !!document.getElementById('new-debt-fianza-iva')?.checked;
        const fMode = document.getElementById('new-debt-fianza-mode')?.value || 'deduct_from_disbursement';
        const fAmt = typeof calculateFianzaAmount === 'function' ? calculateFianzaAmount(rawOrig, fVal, fType, fIva) : 0;
        if (fMode === 'add_to_principal') effOrig = round2(rawOrig + fAmt);
    }

    const totalQuotes = Math.max(1, parseInt(document.getElementById(isEdit ? 'edit-debt-total-quotes' : 'new-debt-total-quotes')?.value, 10) || 1);
    const rate = typeof parseRateInput === 'function'
        ? parseRateInput(document.getElementById(isEdit ? 'edit-debt-rate' : 'new-debt-rate')?.value)
        : parseMoneyInput(document.getElementById(isEdit ? 'edit-debt-rate' : 'new-debt-rate')?.value);
    const rateType = document.getElementById(isEdit ? 'edit-debt-rate-type' : 'new-debt-rate-type')?.value || 'monthly';
    const quotaInp = document.getElementById(isEdit ? 'edit-debt-monthly-payment' : 'new-debt-monthly-payment');
    const feesInp = document.getElementById(isEdit ? 'edit-debt-fixed-fees' : 'new-debt-fixed-fees');
    const totalQuota = parseMoneyInput(quotaInp?.value);
    const typedFees = parseMoneyInput(feesInp?.value);

    if (effOrig <= 0 || rate <= 0 || totalQuota <= 0 || typedFees > 0) {
        hintBox.classList.add('hidden');
        hintBox.innerHTML = '';
        return;
    }

    const purePay = calculateAmortization(effOrig, totalQuotes, rate, rateType).payment;
    const diffFee = round2(totalQuota - purePay);
    if (diffFee < 500) {
        hintBox.classList.add('hidden');
        hintBox.innerHTML = '';
        return;
    }

    hintBox.classList.remove('hidden');
    hintBox.innerHTML = `
        <div class="cat-median-hint-pill">
            <span>Cuota pura: <b>${formatMoney(purePay)}</b> · Seguros/otros est.: <strong style="color:var(--text-main);">${formatMoney(diffFee)}/mes</strong></span>
            <button type="button" class="cat-median-apply-btn" data-apply-detected-fee="${diffFee}">Usar</button>
        </div>
    `;
    hintBox.querySelector('[data-apply-detected-fee]')?.addEventListener('click', () => {
        if (feesInp) {
            feesInp.value = formatNumberInput(diffFee);
            feesInp.dispatchEvent(new Event('input', { bubbles: true }));
        }
        hintBox.classList.add('hidden');
        if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
    });
};

['new-debt-original', 'new-debt-fianza', 'new-debt-fianza-type', 'new-debt-fianza-iva', 'new-debt-fianza-mode', 'new-debt-total-quotes', 'new-debt-rate', 'new-debt-rate-type', 'new-debt-monthly-payment', 'new-debt-fixed-fees'].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => { renderDebtFixedFeesAutoHint('new'); updateNewDebtDisbursePreview(); });
    el?.addEventListener('change', () => { renderDebtFixedFeesAutoHint('new'); updateNewDebtDisbursePreview(); });
});

['edit-debt-original', 'edit-debt-total-quotes', 'edit-debt-rate', 'edit-debt-rate-type', 'edit-debt-monthly-payment', 'edit-debt-fixed-fees'].forEach(id => {
    const el = document.getElementById(id);
    el?.addEventListener('input', () => renderDebtFixedFeesAutoHint('edit'));
    el?.addEventListener('change', () => renderDebtFixedFeesAutoHint('edit'));
});

document.getElementById('new-debt-disburse-check')?.addEventListener('change', () => {
    populateNewDebtDisburseAccounts();
    updateNewDebtDisbursePreview();
});

document.getElementById('new-debt-type')?.addEventListener('change', (e) => {
    const type = e.target.value;
    const isRevolving = type === 'revolving';
    const isEducation = type === 'education';
    const isFixed = type === 'fixed';

    const nameInput = document.getElementById('new-debt-name');
    const commerceGroup = document.getElementById('new-debt-revolving-commerce-group');
    const limitSection = document.getElementById('new-debt-revolving-limit-section');
    const fianzaGroup = document.getElementById('new-debt-fianza-group');
    const fianzaModeGroup = document.getElementById('new-debt-fianza-mode-group');
    const fianzaModeSel = document.getElementById('new-debt-fianza-mode');
    const disburseWrap = document.getElementById('new-debt-disburse-wrap');
    const fixedFeesWrap = document.getElementById('new-debt-fixed-fees-wrap');
    const eduPeriodGroup = document.getElementById('new-debt-education-period-group');
    const rateInput = document.getElementById('new-debt-rate');

    if (nameInput) {
        nameInput.placeholder = isRevolving ? 'Ej. Cupo rotativo, tienda o financiación' : (isEducation ? 'Ej. Universidad o instituto educativo' : 'Nombre (Ej. Crédito vehículo, libre inversión)');
    }
    if (commerceGroup) commerceGroup.classList.toggle('hidden', !isRevolving);
    if (limitSection) limitSection.classList.toggle('hidden', !isRevolving);
    if (fianzaGroup) fianzaGroup.classList.toggle('hidden', isEducation);
    if (fianzaModeGroup) fianzaModeGroup.classList.toggle('hidden', !isFixed);
    if (fianzaModeSel) {
        fianzaModeSel.value = isRevolving ? 'add_to_principal' : 'deduct_from_disbursement';
        fianzaModeSel.dispatchEvent(new Event('change'));
    }
    if (disburseWrap) disburseWrap.classList.toggle('hidden', !isFixed);
    if (fixedFeesWrap) fixedFeesWrap.classList.toggle('hidden', !isFixed);
    if (eduPeriodGroup) eduPeriodGroup.classList.toggle('hidden', !isEducation);

    if (rateInput && isEducation) {
        rateInput.value = '0';
        rateInput.readOnly = true;
    } else if (rateInput) {
        rateInput.readOnly = false;
    }
    renderDebtFixedFeesAutoHint('new');
    updateNewDebtDisbursePreview();
});
document.getElementById('new-debt-has-limit')?.addEventListener('change', (e) => { document.getElementById('new-debt-limit-amount-group')?.classList.toggle('hidden', !e.target.checked); });
document.getElementById('edit-debt-type')?.addEventListener('change', (e) => {
    document.getElementById('edit-debt-revolving-limit-section')?.classList.toggle('hidden', e.target.value !== 'revolving');
    document.getElementById('edit-debt-fixed-fees-wrap')?.classList.toggle('hidden', e.target.value !== 'fixed');
    renderDebtFixedFeesAutoHint('edit');
});
document.getElementById('edit-debt-has-limit')?.addEventListener('change', (e) => { document.getElementById('edit-debt-limit-amount-group')?.classList.toggle('hidden', !e.target.checked); });

document.getElementById('new-debt-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('new-debt-name').value.trim();
    if (!name) {
        alert('Ingresa un nombre válido para el crédito o deuda.');
        return;
    }
    const debtType = document.getElementById('new-debt-type')?.value || 'fixed';
    const commerceName = document.getElementById('new-debt-commerce')?.value.trim() || '';
    const payrollDeduction = document.getElementById('new-debt-payroll')?.checked || false;
    const isNewExpense = !!document.getElementById('new-debt-is-new-expense')?.checked;

    const hasCreditLimit = debtType === 'revolving' && !!document.getElementById('new-debt-has-limit')?.checked;
    const creditLimit = hasCreditLimit ? parseMoneyInput(document.getElementById('new-debt-credit-limit')?.value) : 0;

    const rawOriginal = parseMoneyInput(document.getElementById('new-debt-original').value);
    const fianzaVal = parseMoneyInput(document.getElementById('new-debt-fianza')?.value);
    const fianzaType = document.getElementById('new-debt-fianza-type')?.value || 'pct';
    const fianzaIva = !!document.getElementById('new-debt-fianza-iva')?.checked;
    const revFianzaPref = (debtType === 'revolving' && window.LumenCalc?.resolveRevolvingFianzaMode)
        ? window.LumenCalc.resolveRevolvingFianzaMode(null)
        : 'per_installment';
    const fianzaMode = debtType === 'revolving'
        ? (revFianzaPref === 'capitalize' ? 'add_to_principal' : 'per_installment')
        : (document.getElementById('new-debt-fianza-mode')?.value || 'deduct_from_disbursement');
    const fianzaAmt = typeof calculateFianzaAmount === 'function'
        ? calculateFianzaAmount(rawOriginal, fianzaVal, fianzaType, fianzaIva)
        : (fianzaVal > 0 ? (fianzaType === 'pct' ? round2(rawOriginal * (fianzaVal / 100)) : fianzaVal) : 0);

    if (fianzaMode === 'deduct_from_disbursement' && rawOriginal > 0 && fianzaAmt >= rawOriginal) {
        alert('El valor del aval deducido no puede ser mayor o igual al monto del préstamo.');
        return;
    }

    const original = fianzaMode === 'add_to_principal' ? round2(rawOriginal + fianzaAmt) : rawOriginal;
    const currentStr = document.getElementById('new-debt-current').value;
    const current = currentStr ? parseMoneyInput(currentStr) : original;

    if (original <= 0 && current <= 0) {
        alert('Ingresa un monto original o saldo actual mayor a $0.');
        return;
    }

    const totalQuotes = Math.max(1, parseInt(document.getElementById('new-debt-total-quotes').value, 10) || 1);
    const paidQuotes = Math.min(totalQuotes, Math.max(0, parseInt(document.getElementById('new-debt-paid-quotes').value, 10) || 0));

    const rate = typeof parseRateInput === 'function'
        ? parseRateInput(document.getElementById('new-debt-rate').value)
        : parseMoneyInput(document.getElementById('new-debt-rate').value);
    const rateType = document.getElementById('new-debt-rate-type').value;

    const rawFixedFeesStr = String(document.getElementById('new-debt-fixed-fees')?.value || '').trim();
    const explicitFixedFees = (debtType === 'fixed' && rawFixedFeesStr !== '')
        ? Math.max(0, parseMoneyInput(rawFixedFeesStr))
        : undefined;

    let monthlyPay = parseMoneyInput(document.getElementById('new-debt-monthly-payment').value);
    if (monthlyPay === 0 && original > 0) {
        const pureP = calculateAmortization(original, totalQuotes, rate, rateType).payment;
        monthlyPay = round2(pureP + (explicitFixedFees || 0));
    }

    const id = 'Deuda_' + Date.now();
    const isRevWithPurchase = debtType === 'revolving' && current > 0;
    const academicPeriod = document.getElementById('new-debt-academic-period')?.value.trim() || '';
    const rawPayDay = parseInt(document.getElementById('new-debt-payment-day')?.value, 10);
    const rawCutDay = parseInt(document.getElementById('new-debt-cycle-cut-day')?.value, 10);
    const paymentDay = (rawPayDay >= 1 && rawPayDay <= 31) ? rawPayDay : (debtType === 'education' ? 1 : null);
    const cutoffDay = (rawCutDay >= 1 && rawCutDay <= 31) ? rawCutDay : null;

    let initialSettledCycles;
    if (current > 0 && !payrollDeduction && document.getElementById('new-debt-cycle-already-paid')?.checked && typeof getCycleDueKey === 'function') {
        const nowRef = new Date();
        let targetDue = nowRef;
        if (paymentDay) {
            const maxCurr = new Date(nowRef.getFullYear(), nowRef.getMonth() + 1, 0).getDate();
            const candCurr = new Date(nowRef.getFullYear(), nowRef.getMonth(), Math.min(paymentDay, maxCurr), 12, 0, 0);
            const diffD = Math.round((candCurr.getTime() - new Date(nowRef.getFullYear(), nowRef.getMonth(), nowRef.getDate()).getTime()) / 86400000);
            if (diffD >= -3) {
                targetDue = candCurr;
            } else {
                const maxNext = new Date(nowRef.getFullYear(), nowRef.getMonth() + 2, 0).getDate();
                targetDue = new Date(nowRef.getFullYear(), nowRef.getMonth() + 1, Math.min(paymentDay, maxNext), 12, 0, 0);
            }
        }
        initialSettledCycles = [getCycleDueKey(targetDue)];
    }

    financeData.customAccounts.push({
        id, name, category: 'debt', debtType, isDefault: false, showWhenZero: false,
        hasCreditLimit, creditLimit, debtOriginal: original,
        debtTotalQuotes: isRevWithPurchase ? 0 : totalQuotes,
        debtPaidQuotes: isRevWithPurchase ? 0 : paidQuotes,
        debtRate: rate, debtRateType: rateType,
        debtMonthlyPayment: isRevWithPurchase ? 0 : monthlyPay,
        ...(explicitFixedFees !== undefined ? { debtMonthlyFixedFees: explicitFixedFees } : {}),
        ...(fianzaAmt > 0 && fianzaMode === 'deduct_from_disbursement' ? { upfrontAvalDeducted: fianzaAmt } : {}),
        payrollDeduction,
        academicPeriod: debtType === 'education' ? academicPeriod : '',
        cutoffDay,
        paymentDay,
        notifRule: document.getElementById('new-debt-notif-rule')?.value || 'default',
        ...(initialSettledCycles ? { settledCycles: initialSettledCycles } : {}),
        extraFees: debtType === 'education' ? [] : undefined
    });

    if (current > 0) {
        const now = new Date();
        const safeTxId = (seed) => (typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(seed) : seed);
        const dateStr = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
        const expenseCats = financeData.categories?.expense || [];
        const comprasCat = expenseCats.find(c => c.name.includes('Compras'))?.name || 'Compras';
        const otrosGastosCat = expenseCats.find(c => c.name.includes('Otros Gastos'))?.name || 'Otros Gastos';
        const finCat = expenseCats.find(c => /cuotas\s*\/\s*intereses/i.test(stripLeadingEmoji(c.name)))?.name || otrosGastosCat;

        const disburseToBank = debtType === 'fixed' && !!document.getElementById('new-debt-disburse-check')?.checked;
        const disburseAccId = document.getElementById('new-debt-disburse-account')?.value || '';

        if (debtType === 'revolving') {
            const amort = calculateAmortization(original, totalQuotes, rate, rateType);
            const remSchedule = amort.schedule.slice(paidQuotes);
            const rawRemCapital = round2(remSchedule.reduce((s, r) => s + r.principal, 0));
            const extraPrincipalPaid = current < rawRemCapital ? round2(rawRemCapital - current) : 0;
            const fianzaPerQuotaInit = (fianzaMode === 'per_installment' && fianzaAmt > 0) ? round2(fianzaAmt / totalQuotes) : 0;
            const fianzaNote = fianzaAmt > 0
                ? ` (+Fianza ${fianzaPerQuotaInit > 0 ? `${formatCompact(fianzaPerQuotaInit)}/c` : formatCompact(fianzaAmt)})`
                : '';

            financeData.transactions.push({
                id: safeTxId(now.getTime()), monthId: getMonthId(now), type: 'expense', status: 'closed',
                account: id, category: comprasCat, subcategory: 'General',
                description: `${commerceName || 'Compra Inicial Cupo'}${fianzaNote}`,
                amount: original,
                ...(fianzaAmt > 0 ? {
                    basePurchaseAmount: rawOriginal,
                    fianzaAmount: fianzaAmt,
                    fianzaRate: fianzaVal,
                    fianzaType,
                    fianzaHasIva: fianzaIva,
                    fianzaMode: fianzaPerQuotaInit > 0 ? 'per_installment' : 'capitalize',
                    ...(fianzaPerQuotaInit > 0 ? { fianzaPerQuota: fianzaPerQuotaInit } : {})
                } : {}),
                date: dateStr,
                isAdjustment: !isNewExpense,
                installments: totalQuotes, paidInstallments: paidQuotes,
                rate, rateType, zeroInterest: rate === 0,
                monthlyQuota: round2(monthlyPay + fianzaPerQuotaInit), totalWithInterest: round2(amort.totalWithInterest + (fianzaPerQuotaInit > 0 ? fianzaAmt : 0)),
                extraPrincipalPaid
            });

            if (current > rawRemCapital) {
                financeData.transactions.push({
                    id: safeTxId(now.getTime() + 600), monthId: getMonthId(now), type: 'expense', status: 'closed',
                    account: id, description: `Ajuste Capital (${commerceName || 'Compra Inicial'})`,
                    amount: round2(current - rawRemCapital),
                    date: dateStr,
                    isAdjustment: true
                });
            }
        } else if (disburseToBank && disburseAccId) {
            const netCash = fianzaMode === 'deduct_from_disbursement'
                ? Math.max(0, round2(current - fianzaAmt))
                : round2(current - (fianzaMode === 'add_to_principal' ? fianzaAmt : 0));

            if (netCash > 0) {
                financeData.transactions.push({
                    id: safeTxId(now.getTime()), monthId: getMonthId(now), type: 'transfer', status: 'closed',
                    account: id, toAccount: disburseAccId,
                    description: `Desembolso crédito (${name})`,
                    amount: netCash,
                    date: dateStr,
                    isAdjustment: false
                });
            }
            if (fianzaAmt > 0) {
                financeData.transactions.push({
                    id: safeTxId(now.getTime() + 20), monthId: getMonthId(now), type: 'expense', status: 'closed',
                    account: id, category: finCat, subcategory: 'General',
                    description: `Aval / Estudio desembolso (${name})`,
                    amount: fianzaAmt,
                    date: dateStr,
                    isAdjustment: false
                });
            }
        } else {
            financeData.transactions.push({
                id: safeTxId(now.getTime()), monthId: getMonthId(now), type: 'expense', status: 'closed',
                account: id, category: otrosGastosCat, subcategory: 'General',
                description: isNewExpense ? `Préstamo: ${name}` : 'Saldo Inicial Préstamo',
                amount: current,
                date: dateStr,
                isAdjustment: !isNewExpense
            });
        }
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('new-debt-form').reset();
    document.getElementById('new-debt-revolving-commerce-group')?.classList.add('hidden');
    document.getElementById('new-debt-revolving-limit-section')?.classList.add('hidden');
    document.getElementById('new-debt-limit-amount-group')?.classList.add('hidden');
    document.getElementById('new-debt-fianza-group')?.classList.remove('hidden');
    document.getElementById('new-debt-fianza-mode-group')?.classList.remove('hidden');
    document.getElementById('new-debt-disburse-wrap')?.classList.remove('hidden');
    document.getElementById('new-debt-disburse-account-box')?.classList.add('hidden');
    document.getElementById('new-debt-fixed-fees-wrap')?.classList.remove('hidden');
    document.getElementById('new-debt-fees-autodetect-hint')?.classList.add('hidden');
    document.getElementById('new-debt-education-period-group')?.classList.add('hidden');
    const resetRateInp = document.getElementById('new-debt-rate');
    if (resetRateInp) resetRateInp.readOnly = false;
    e.target.closest('details')?.removeAttribute('open');
    hasUnsavedChanges = false;
    renderSalaryUI(true);
    updateDashboard();
    renderAccountSelects();
    let totalLoansDebt = 0;
    financeData.customAccounts.forEach(acc => { if (acc.category === 'debt' && currentBalances[acc.id] > 0) totalLoansDebt = round2(totalLoansDebt + currentBalances[acc.id]); });
    renderDebtsBreakdown(currentBalances, totalLoansDebt);
});
// Restaurar gráfica SVG plana de Flujo Comparativo para Analítica (#cashflow-chart-container)
window.renderCashFlowChart = (baseDate, prevDate) => {
    const chartContainer = document.getElementById('cashflow-chart-container');
    if (!chartContainer) return;

    const fmtAxis = (val) => {
        if (typeof formatSvgAxisVal === 'function') return formatSvgAxisVal(val);
        if (localStorage.getItem('myFinancesPrivacyMode') === 'true') return '**';
        return formatCompact(val);
    };

    const months = [];
    for (let i = 2; i >= 0; i--) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
        const flow = getMonthlyFlow(getMonthId(d), false);
        months.push({
            label: `${getShortMonthLabel(d)} ${String(d.getFullYear()).slice(-2)}`,
            inc: flow.inc,
            exp: flow.exp,
            net: flow.net
        });
    }

    const maxVal = Math.max(...months.flatMap(m => [m.inc, m.exp]), 1000);
    const W = 340, H = 130, padL = 52, padR = 12, padT = 14, padB = 22;
    const plotW = W - padL - padR, plotH = H - padT - padB, baseY = padT + plotH;

    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Comparativo de ingresos y gastos en los últimos 3 meses" style="display:block; height:auto; font-variant-numeric:tabular-nums;">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--border-color)" stroke-dasharray="3,3"/>
        <line x1="${padL}" y1="${padT + plotH / 2}" x2="${W - padR}" y2="${padT + plotH / 2}" stroke="var(--border-color)" stroke-dasharray="3,3"/>
        <line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="var(--border-color)" stroke-width="1"/>
        <text x="${padL - 5}" y="${padT + 4}" text-anchor="end" font-size="9" fill="var(--text-muted)">${fmtAxis(maxVal)}</text>
        <text x="${padL - 5}" y="${padT + plotH / 2 + 3}" text-anchor="end" font-size="9" fill="var(--text-muted)">${fmtAxis(maxVal / 2)}</text>
        <text x="${padL - 5}" y="${baseY}" text-anchor="end" font-size="9" fill="var(--text-muted)">$0</text>`;

    const groupW = plotW / 3, barW = Math.min(26, groupW * 0.32);
    months.forEach((m, i) => {
        const centerX = padL + groupW * i + groupW / 2;
        const hInc = (m.inc / maxVal) * plotH;
        const hExp = (m.exp / maxVal) * plotH;
        svg += `
            <rect x="${centerX - barW - 2}" y="${baseY - hInc}" width="${barW}" height="${Math.max(2, hInc)}" rx="4" fill="var(--sem-income)"/>
            <rect x="${centerX + 2}" y="${baseY - hExp}" width="${barW}" height="${Math.max(2, hExp)}" rx="4" fill="var(--sem-danger)"/>
            <text x="${centerX}" y="${H - 5}" text-anchor="middle" font-size="9.5" fill="var(--text-muted)">${m.label}</text>
        `;
    });

    const prevM = months[1], currM = months[2];
    const expDeltaPct = prevM.exp > 0 ? round2(((currM.exp - prevM.exp) / prevM.exp) * 100) : 0;
    const netDelta = round2(currM.net - prevM.net);
    const trendArrow = expDeltaPct > 0 ? '↑' : (expDeltaPct < 0 ? '↓' : '→');
    const trendTop = prevM.exp > 0
        ? `Gastos ${expDeltaPct > 0 ? '+' : ''}${String(expDeltaPct).replace('.', ',')}% ${trendArrow}`
        : `Variación ${netDelta >= 0 ? '+' : ''}${formatCompact(netDelta)}`;

    const summaryHtml = `
        <div class="dash-liability-pair-grid" style="margin-top:8px; margin-bottom:8px;">
            <div class="dash-liability-cell">
                <small>Total Ingresos</small>
                <strong class="positive privacy-sensitive">${formatMoneyHtml(currM.inc)}</strong>
            </div>
            <div class="dash-liability-cell">
                <small>Total Gastos</small>
                <strong class="negative privacy-sensitive">${formatMoneyHtml(currM.exp)}</strong>
            </div>
        </div>
        <div class="dash-liability-hero-box">
            <div style="min-width:0; flex:1;">
                <strong style="display:block; font-size:0.75rem;">${trendTop}</strong>
                <small>vs. ${prevM.label}</small>
            </div>
            <div style="text-align:right; flex-shrink:0;">
                <small>Flujo neto</small>
                <strong class="${currM.net >= 0 ? 'positive' : 'negative'} privacy-sensitive" style="font-size:0.8438rem;">${formatCompact(currM.net)}</strong>
            </div>
        </div>
    `;

    chartContainer.innerHTML = svg + `</svg>` + summaryHtml;

    if (document.getElementById('cf-prev-col')) document.getElementById('cf-prev-col').innerText = getShortMonthLabel(prevDate);
    if (document.getElementById('cf-curr-col')) document.getElementById('cf-curr-col').innerText = getShortMonthLabel(baseDate);
    const cfBody = document.getElementById('cf-comp-body');
    if (cfBody) {
        cfBody.innerHTML = `
            <tr><td><i class="dot positive-bg"></i>Entradas</td><td class="privacy-sensitive">${formatMoney(prevM.inc)}</td><td class="positive privacy-sensitive">${formatMoney(currM.inc)}</td></tr>
            <tr><td><i class="dot negative-bg"></i>Salidas</td><td class="privacy-sensitive">${formatMoney(-prevM.exp)}</td><td class="negative privacy-sensitive">${formatMoney(-currM.exp)}</td></tr>
            <tr><td>Flujo neto</td><td class="privacy-sensitive">${formatMoney(prevM.net)}</td><td class="${currM.net >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoney(currM.net)}</td></tr>
        `;
    }
};

// --- CONTINUACIÓN MÓDULO 4: DETALLE DE CUENTAS, PAGOS, COBROS Y PLAN AVALANCHA ---
window.openAccountDetail = (accountId, originType = 'home') => {
    const acc = financeData.customAccounts.find(a => a.id === accountId);
    if (!acc) return;
    lastAccountViewOrigin = originType;
    window._lumenCurrentDetailCtx = { accountId: acc.id, originType };

    ['analytics-modal', 'cards-modal', 'debts-modal', 'receivables-modal', 'assets-modal', 'asset-detail-modal', 'budget-modal', 'accounts-list-view', 'health-modal'].forEach(id => {
        document.getElementById(id)?.classList.add('hidden');
    });

    document.getElementById('accounts-modal')?.classList.remove('hidden');
    document.getElementById('account-detail-view')?.classList.remove('hidden');

    if (document.getElementById('detail-account-name')) {
        const escDet = window.escapeHtml || ((s) => String(s ?? ''));
        const starSvg = acc.isDefault ? `<span style="color:var(--accent); display:inline-flex; align-items:center; margin-left:6px;"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>` : '';
        document.getElementById('detail-account-name').innerHTML = `${escDet(stripLeadingEmoji(acc.name))}${starSvg}`;
    }
    if (document.getElementById('reconcile-account-id')) document.getElementById('reconcile-account-id').value = acc.id;
    if (document.getElementById('reconcile-real-amount')) document.getElementById('reconcile-real-amount').value = '';

    const lockNoticeEl = document.getElementById('default-account-lock-notice');
    if (lockNoticeEl) {
        lockNoticeEl.classList.add('hidden');
        lockNoticeEl.innerHTML = '';
    }

    const defBtn = document.getElementById('toggle-default-account-btn');
    if (defBtn) {
        if (acc.category === 'debt') defBtn.classList.add('hidden');
        else {
            defBtn.classList.remove('hidden');
            const otherDefault = financeData.customAccounts.find(a => a.isDefault && a.id !== acc.id);
            const starIcon = `<svg width="13" height="13" viewBox="0 0 24 24" fill="${acc.isDefault ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px; margin-bottom:-2px;"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`;
            defBtn.innerHTML = `${starIcon} Predet.`;
            defBtn.style.opacity = otherDefault ? '0.5' : '1';
            defBtn.title = acc.isDefault
                ? 'Toca para retirar de predeterminada'
                : (otherDefault ? `Bloqueado: ${stripLeadingEmoji(otherDefault.name)} ya es predeterminada` : 'Marcar como predeterminada');
        }
    }

    const isCxcAccount = String(acc.id).startsWith('CxC_');
    const isLiquidAsset = acc.category === 'asset' && !isCxcAccount;

    const advDetails = document.getElementById('detail-account-advanced-details');
    if (advDetails) {
        advDetails.open = false;
        advDetails.classList.toggle('hidden', isCxcAccount);
    }

    const liqBadge = document.getElementById('detail-account-liquidity-badge');
    if (liqBadge) {
        if (!liqBadge.dataset.advBound) {
            liqBadge.dataset.advBound = '1';
            liqBadge.addEventListener('click', () => {
                const advEl = document.getElementById('detail-account-advanced-details');
                if (advEl && !advEl.classList.contains('hidden')) {
                    advEl.open = true;
                    const targetRow = document.getElementById('account-include-liquidity')?.closest('.switch-row') || advEl;
                    setTimeout(() => targetRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 30);
                }
            });
        }
        if (isLiquidAsset) {
            const isIncluded = !acc.excludeFromLiquidity;
            liqBadge.classList.remove('hidden');
            liqBadge.classList.toggle('is-on', isIncluded);
            liqBadge.classList.toggle('is-off', !isIncluded);
            liqBadge.innerHTML = `<span class="detail-acc-liq-dot" aria-hidden="true"></span><span>${isIncluded ? 'Cuenta líquida' : 'Cuenta aislada'}</span>`;
        } else {
            liqBadge.classList.add('hidden');
        }
    }

    const showZeroInput = document.getElementById('account-show-when-zero');
    if (showZeroInput) {
        showZeroInput.checked = !!acc.showWhenZero;
        showZeroInput.closest('.switch-row')?.classList.toggle('hidden', isCxcAccount);
    }

    const liqCheck = document.getElementById('account-include-liquidity');
    const liqHint = document.getElementById('edit-account-liquidity-hint');
    if (liqCheck) {
        const liqRow = liqCheck.closest('.switch-row');
        if (isLiquidAsset) {
            liqRow?.classList.remove('hidden');
            liqHint?.classList.remove('hidden');
            liqCheck.checked = !acc.excludeFromLiquidity;
            liqCheck.dispatchEvent(new Event('change'));
        } else {
            liqRow?.classList.add('hidden');
            liqHint?.classList.add('hidden');
        }
    }

    const gmfSection = document.getElementById('edit-account-gmf-section');
    if (gmfSection) {
        const isBankAsset = acc.category === 'asset' && acc.id !== 'Efectivo' && !String(acc.id).startsWith('CxC_');
        gmfSection.classList.toggle('hidden', !isBankAsset);

        if (isBankAsset) {
            const subSel = document.getElementById('edit-account-subtype');
            const exCheck = document.getElementById('edit-account-gmf-exempt');
            const toggleRow = document.getElementById('edit-account-gmf-toggle-row');
            const roundRow = document.getElementById('edit-account-gmf-rounding-row');
            const roundHint = document.getElementById('edit-account-gmf-rounding-hint');
            const roundChk = document.getElementById('edit-account-gmf-round-check');
            const usageHint = document.getElementById('edit-account-gmf-usage-hint');

            const refreshEditGmfState = () => {
                const curSub = acc.accountSubType || 'savings';
                if (subSel) subSel.value = curSub;
                
                const isEligible350 = (a) => Boolean(
                    a &&
                    a.category === 'asset' &&
                    String(a.id || '').toLowerCase() !== 'efectivo' &&
                    !String(a.id || '').startsWith('CxC_') &&
                    a.accountSubType !== 'cash' &&
                    a.accountSubType !== 'checking'
                );
                let cleanedInvalidExempt = false;
                (financeData.customAccounts || []).forEach(a => {
                    if (a && a.gmfExempt && !isEligible350(a)) {
                        a.gmfExempt = false;
                        cleanedInvalidExempt = true;
                    }
                });
                if (cleanedInvalidExempt) {
                    try { localStorage.setItem('myFinances', JSON.stringify(financeData)); } catch (_) {}
                }
                const existingExempt = (financeData.customAccounts || []).find(a => isEligible350(a) && a.gmfExempt && a.id !== acc.id);
                const subEl = document.getElementById('edit-account-gmf-status-sub');

                if (exCheck) {
                    exCheck.checked = !!acc.gmfExempt;
                    if (existingExempt) {
                        exCheck.disabled = true;
                        if (toggleRow) toggleRow.style.opacity = '0.5';
                        if (subEl) {
                            const escExName = (window.escapeHtml || ((s) => String(s ?? '')))(stripLeadingEmoji(existingExempt.name));
                            subEl.innerHTML = `<span style="color:#d97706; display:flex; align-items:flex-start; gap:4px; margin-top:3px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:2px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> <span>Bloqueado: "${escExName}" ya está exenta.</span></span>`;
                        }
                    } else {
                        exCheck.disabled = false;
                        if (toggleRow) toggleRow.style.opacity = '1';
                        if (subEl) subEl.innerHTML = `Tope legal de hasta 350 UVT/mes`;
                    }
                }
                
                if (toggleRow) toggleRow.classList.toggle('hidden', curSub === 'checking' || curSub === 'cash');

                if (roundRow) {
                    const gmfCheckInfo = typeof getGmfAccountInfo === 'function'
                        ? getGmfAccountInfo(acc)
                        : { applies: curSub !== 'cash', isExempt: Boolean(acc.gmfExempt || curSub === 'wallet') };
                    const showRoundSwitch = Boolean(gmfCheckInfo.applies && !gmfCheckInfo.isExempt && curSub !== 'cash');
                    roundRow.classList.toggle('hidden', !showRoundSwitch);

                    if (showRoundSwitch && roundChk) {
                        const isPeso = window.LumenCalc?.resolveAccountGmfRoundToPeso
                            ? window.LumenCalc.resolveAccountGmfRoundToPeso(acc)
                            : (acc.gmfRoundingMode !== 'cents');
                        roundChk.checked = isPeso;
                        if (roundHint) {
                            roundHint.textContent = isPeso
                                ? 'Aproxima al peso entero (ej. $ 853)'
                                : 'Usa centavos exactos (ej. $ 852,80)';
                        }
                        roundChk.onchange = () => {
                            acc.gmfRoundingMode = roundChk.checked ? 'peso' : 'cents';
                            localStorage.setItem('myFinances', JSON.stringify(financeData));
                            window.LumenCalc?.syncProfileMenuSubtitle?.();
                            refreshEditGmfState();
                        };
                    }
                }

                if (usageHint && typeof getGmfAccountInfo === 'function') {
                    const info = getGmfAccountInfo(acc);
                    const used = typeof getMonthlyGmfUsedOutflows === 'function' ? getMonthlyGmfUsedOutflows(acc.id, getMonthId(currentDate)) : 0;
                    
                    usageHint.classList.remove('hidden');
                    
                    if (info.monthlyCapCop > 0) {
                        const rem = Math.max(0, round2(info.monthlyCapCop - used));
                        usageHint.innerHTML = `
                            <div style="background:rgba(16, 185, 129, 0.08); border:1px dashed rgba(16, 185, 129, 0.3); border-radius:10px; padding:10px 12px; margin-top:0;">
                                <strong style="color:var(--positive); font-size:0.7188rem; display:block; margin-bottom:6px;">Cuenta Exenta (Activa)</strong>
                                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.6875rem;"><span>Tope (${info.capUvt} UVT):</span><strong style="color:var(--text-main);">${formatMoney(info.monthlyCapCop)}</strong></div>
                                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:0.6875rem;"><span>Usado este mes:</span><strong style="color:var(--text-main);">${formatMoney(used)}</strong></div>
                                <div style="display:flex; justify-content:space-between; padding-top:4px; border-top:1px solid rgba(16, 185, 129, 0.2); font-size:0.6875rem;"><span>Disponible sin 4x1000:</span><strong class="${rem > 0 ? 'positive' : 'negative'}">${formatMoney(rem)}</strong></div>
                            </div>
                        `;
                    } else {
                        const hintText = curSub === 'cash' 
                            ? `El efectivo no pertenece al sistema financiero y no genera impuesto 4x1000.` 
                            : `<b>Cuenta gravada:</b> se debitará el <b>0,4% (4x1000)</b> automáticamente en cada pago o retiro.`;
                        
                        usageHint.innerHTML = `
                            <div style="background:rgba(0,0,0,0.03); border:1px solid var(--border-color); border-radius:10px; padding:8px 10px; font-size:0.6562rem; color:var(--text-muted); line-height:1.35; display:flex; align-items:flex-start; gap:6px; margin-top:0;">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                                <span>${hintText}</span>
                            </div>
                        `;
                    }
                }
            };

            refreshEditGmfState();

            if (subSel) {
                subSel.onchange = () => {
                    acc.accountSubType = subSel.value;
                    acc.gmfReviewed = true;
                    if (acc.accountSubType === 'checking' || acc.accountSubType === 'cash') acc.gmfExempt = false;
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    refreshEditGmfState();
                    syncNewAccountGmfUI();
                };
            }

            if (exCheck) {
                exCheck.onchange = () => {
                    const checked = !!exCheck.checked;
                    if (checked) {
                        financeData.customAccounts.forEach(a => { if (a.category === 'asset' && a.id !== acc.id) a.gmfExempt = false; });
                        if (!acc.accountSubType) acc.accountSubType = 'savings';
                    }
                    acc.gmfExempt = checked;
                    acc.gmfReviewed = true;
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    refreshEditGmfState();
                    syncNewAccountGmfUI();
                };
            }
        }
    }

    const currentBal = round2(currentBalances[acc.id] || 0);
    const detBalEl = document.getElementById('detail-account-balance');
    const recAmtEl = document.getElementById('reconcile-real-amount');
    const detAccCurr = String(acc.currency || 'COP').toUpperCase();
    if (detBalEl) {
        if (detAccCurr !== 'COP' && typeof computeNativeAccountBalance === 'function' && typeof formatForeignCurrency === 'function') {
            const nat = computeNativeAccountBalance(acc);
            detBalEl.innerText = `${formatForeignCurrency(nat.nativeBalance, detAccCurr)} (≈ ${formatMoney(currentBal)} COP)`;
        } else {
            detBalEl.innerText = formatMoney(currentBal);
        }
    }
    if (recAmtEl) {
        recAmtEl.placeholder = detAccCurr !== 'COP' ? `Monto real (${detAccCurr})` : 'Monto real ($)';
    }

    const cardExtraBox = document.getElementById('card-extra-info'), editCardBtn = document.getElementById('edit-card-settings-btn');
    const debtExtraBox = document.getElementById('debt-extra-info'), editDebtBtn = document.getElementById('edit-debt-settings-btn');
    const cxcExtraBox = document.getElementById('cxc-extra-info');
    cxcExtraBox?.classList.add('hidden');
    ['edit-card-form', 'edit-debt-form', 'pay-installment-box', 'amortization-panel'].forEach(id => document.getElementById(id)?.classList.add('hidden'));
    document.getElementById('card-statement-overview')?.classList.remove('hidden');
    if (editCardBtn) {
        editCardBtn.style.background = '';
        editCardBtn.style.borderColor = '';
    }
    if (document.getElementById('open-education-extra-btn')) document.getElementById('open-education-extra-btn').classList.add('hidden');

    if (acc.category === 'credit_card') {
        cardExtraBox?.classList.remove('hidden'); editCardBtn?.classList.remove('hidden');
        debtExtraBox?.classList.add('hidden'); editDebtBtn?.classList.add('hidden');

        const limit = round2(acc.creditLimit || 0), available = round2(limit - currentBal), availEl = document.getElementById('detail-card-available');
        if (document.getElementById('detail-card-limit')) document.getElementById('detail-card-limit').innerText = formatMoney(limit);
        if (availEl) { availEl.innerText = formatMoney(available); availEl.className = available >= 0 ? 'positive' : 'negative'; }
        if (document.getElementById('detail-card-dates')) document.getElementById('detail-card-dates').innerText = `Corte: día ${acc.cutoffDay || '-'} • Pago: día ${acc.paymentDay || '-'}`;

        const est = calculateCardMinPaymentEstimate(acc, currentBal);
        if (typeof window.renderCardSplitBalanceBar === 'function') {
            window.renderCardSplitBalanceBar(acc, currentBal, est);
        }
        const chartIconSlot = document.getElementById('statement-chart-icon-slot');
        if (chartIconSlot && !chartIconSlot.innerHTML) chartIconSlot.innerHTML = renderIcon('chart', 14);

        const isViewingCurrentMonth = getMonthId(viewDate) === getMonthId(currentDate);
        const statementRefDate = isViewingCurrentMonth
            ? currentDate
            : new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
        const statementOffsets = [-1, 0, 1, 2, 3, 4];
        const statementSeries = statementOffsets.map(off => calculateCardStatementProjection(acc, currentBal, off, statementRefDate));
        const maxBarAmt = Math.max(...statementSeries.map(s => s.minPayment), 1);

        const monthSelectEl = document.getElementById('detail-card-statement-month');
        const chartBoxEl = document.getElementById('card-statement-chart-box');
        const chartToggleBtn = document.getElementById('toggle-card-statement-chart-btn');

        let selectedOffset = 0;

        const renderStatementForOffset = (targetOffset) => {
            selectedOffset = Number(targetOffset);
            const st = statementSeries.find(s => s.monthOffset === selectedOffset) || statementSeries.find(s => s.monthOffset === 0) || statementSeries[1];

            if (monthSelectEl) monthSelectEl.value = String(st.monthOffset);

            if (chartBoxEl) {
                chartBoxEl.innerHTML = `
                    <div class="statement-bars-grid">
                        ${statementSeries.map(s => {
                            const hPct = s.minPayment > 0 ? Math.max(12, Math.round((s.minPayment / maxBarAmt) * 100)) : 8;
                            const isSelected = s.monthOffset === st.monthOffset;
                            return `
                                <button type="button" class="statement-bar-col ${isSelected ? 'active' : ''}" data-stmt-offset="${s.monthOffset}" title="${s.fullMonthLabel}: ${formatMoney(s.minPayment)}">
                                    <div class="statement-bar-fill" style="height:${hPct}%;"></div>
                                    <span class="statement-bar-label">${s.shortLabel}</span>
                                </button>`;
                        }).join('')}
                    </div>`;
            }

            const eyebrowEl = document.getElementById('detail-card-min-eyebrow');
            if (eyebrowEl) {
                eyebrowEl.innerText = st.isHistorical
                    ? 'Total facturado en este extracto'
                    : (st.monthOffset === 0 ? 'Este es tu pago mínimo estimado' : 'Pago mínimo estimado proyectado');
            }
            if (document.getElementById('detail-card-min-payment')) document.getElementById('detail-card-min-payment').innerText = formatMoney(st.minPayment);
            if (document.getElementById('detail-card-next-due-badge')) document.getElementById('detail-card-next-due-badge').innerText = st.badgeText;
            if (document.getElementById('detail-card-cutoff-debt')) document.getElementById('detail-card-cutoff-debt').innerText = formatMoney(st.debtAtCutoff);
            if (document.getElementById('detail-card-pay-date-label')) document.getElementById('detail-card-pay-date-label').innerText = st.paymentDateLabel;
            if (document.getElementById('detail-card-cut-date-label')) document.getElementById('detail-card-cut-date-label').innerText = st.cutoffDateLabel;
            if (document.getElementById('detail-card-cycle-usage')) {
                document.getElementById('detail-card-cycle-usage').innerText = st.monthOffset === 0
                    ? `Consumos en este ciclo: ${formatMoney(st.cycleSpend)} (${st.cycleTxCount} mov.)`
                    : (st.isHistorical ? `Movimientos del periodo: ${st.cycleTxCount}` : 'Proyección basada en cuotas vigentes');
            }

            const breakdownEl = document.getElementById('detail-card-min-breakdown');
            if (breakdownEl) {
                const escSt = window.escapeHtml || ((s) => String(s ?? ''));
                const escStA = window.escapeAttr || escSt;
                let rowsHtml = '';

                st.payments.forEach(pay => {
                    rowsHtml += `
                        <div class="statement-line-item" data-stmt-edit-tx="${escStA(pay.txId)}">
                            <div class="statement-line-top">
                                <div>
                                    <span class="statement-line-title" style="color:var(--positive);">${escSt(pay.title)}</span>
                                    <span class="statement-line-sub">${escSt(pay.subtitle)}</span>
                                </div>
                                <span class="statement-line-amount positive">- ${formatMoney(pay.amount)}</span>
                            </div>
                        </div>`;
                });

                st.items.forEach((it, idx) => {
                    const hasDetail = (it.principal > 0 || it.interest > 0) && it.kind !== 'historical_exp';
                    const detailId = `stmt-item-detail-${st.monthOffset}-${idx}`;
                    const actionAttr = hasDetail
                        ? `data-stmt-toggle-detail="${detailId}"`
                        : (it.txId ? `data-stmt-edit-tx="${escStA(it.txId)}"` : '');

                    rowsHtml += `
                        <div class="statement-line-item" ${actionAttr}>
                            <div class="statement-line-top">
                                <div style="min-width:0; flex:1;">
                                    <span class="statement-line-title">${escSt(it.title)}</span>
                                    <span class="statement-line-sub">${escSt(it.subtitle)}</span>
                                </div>
                                <span class="statement-line-amount ${it.isWaived ? 'positive' : ''}">
                                    ${formatMoney(it.amount)}
                                    ${hasDetail ? '<span style="font-size:0.625rem; color:var(--text-muted);">▾</span>' : ''}
                                </span>
                            </div>
                            ${hasDetail ? `
                                <div id="${detailId}" class="statement-line-detail hidden">
                                    <span>Capital: <b class="positive">${formatMoney(it.principal)}</b> • Interés: <b class="negative">${formatMoney(it.interest)}</b></span>
                                    ${it.txId ? `<button type="button" class="mini-action-btn" style="padding:2px 7px; font-size:0.625rem;" data-stmt-edit-btn="${escStA(it.txId)}">Editar</button>` : ''}
                                </div>` : ''}
                        </div>`;
                });

                const stmtAccEl = document.getElementById('card-statement-items-accordion');
                const stmtCountEl = document.getElementById('detail-card-statement-items-count');
                const stmtTotalEl = document.getElementById('detail-card-statement-items-total');
                const totalStmtRows = (st.payments?.length || 0) + (st.items?.length || 0);
                if (stmtAccEl) stmtAccEl.open = false;
                if (stmtCountEl) {
                    stmtCountEl.innerText = totalStmtRows === 0
                        ? 'Sin movimientos en el periodo'
                        : `${totalStmtRows} ítem${totalStmtRows === 1 ? '' : 's'} · ${st.shortLabel}`;
                }
                if (stmtTotalEl) {
                    stmtTotalEl.innerText = formatMoney(st.minPayment || 0);
                }

                if (!rowsHtml) {
                    rowsHtml = `<span style="color:var(--text-muted); font-size:0.6875rem;">Sin cargos, abonos ni cuotas pendientes en este periodo.</span>`;
                }
                breakdownEl.innerHTML = rowsHtml;

                breakdownEl.onclick = (ev) => {
                    const editBtn = ev.target.closest('[data-stmt-edit-btn]');
                    if (editBtn) {
                        ev.stopPropagation();
                        forceCloseAllModals();
                        openEditModal(editBtn.getAttribute('data-stmt-edit-btn'));
                        return;
                    }
                    const toggleRow = ev.target.closest('[data-stmt-toggle-detail]');
                    if (toggleRow) {
                        const dId = toggleRow.getAttribute('data-stmt-toggle-detail');
                        document.getElementById(dId)?.classList.toggle('hidden');
                        return;
                    }
                    const editRow = ev.target.closest('[data-stmt-edit-tx]');
                    if (editRow) {
                        forceCloseAllModals();
                        openEditModal(editRow.getAttribute('data-stmt-edit-tx'));
                    }
                };
            }
        };

        if (monthSelectEl) {
            monthSelectEl.innerHTML = statementSeries
                .map(s => `<option value="${s.monthOffset}">${s.fullMonthLabel}</option>`)
                .join('');
            monthSelectEl.onchange = (e) => renderStatementForOffset(e.target.value);
        }

        if (chartBoxEl) {
            chartBoxEl.onclick = (e) => {
                const barBtn = e.target.closest('.statement-bar-col');
                if (barBtn) renderStatementForOffset(barBtn.getAttribute('data-stmt-offset'));
            };
        }

        if (chartToggleBtn && chartBoxEl) {
            chartToggleBtn.onclick = () => {
                const isHidden = chartBoxEl.classList.toggle('hidden');
                chartToggleBtn.classList.toggle('active', !isHidden);
            };
        }

        const dueBilledStmt = statementSeries.find(s => s.isBilledOpenCycle && s.minPayment > 0);
        const defaultStmt = dueBilledStmt || statementSeries.find(s => s.isCurrentCycle) || statementSeries.find(s => s.monthOffset === 0) || statementSeries[1];
        renderStatementForOffset(defaultStmt.monthOffset);

        const payCardMinBtn = document.getElementById('btn-pay-card-min');
        if (payCardMinBtn) {
            payCardMinBtn.onclick = () => {
                const activeStmt = statementSeries.find(s => s.monthOffset === selectedOffset) || defaultStmt;
                const cleanCardTitle = stripLeadingEmoji(acc.name);
                window.returnToAccountDetail = { accountId: acc.id, originType: lastAccountViewOrigin || 'credit_card' };
                if (typeof forceCloseAllModals === 'function') forceCloseAllModals();
                else document.getElementById('accounts-modal')?.classList.add('hidden');
                openOmniModal({
                    type: 'transfer',
                    title: `Pagar tarjeta \u00B7 ${cleanCardTitle}`,
                    account: getDefaultAccountId(true),
                    toAccount: acc.id,
                    amount: '',
                    description: `Pago tarjeta ${cleanCardTitle}`,
                    lockType: true,
                    hideRecurrence: true,
                    autoSelectBilled: true,
                    autoExpandAlloc: true
                });
            };

            const syncCardPrePaidSlot = () => {
                const actionRow = payCardMinBtn.parentElement;
                if (!actionRow) return;
                let slot = document.getElementById('card-prepaid-cycle-slot');
                if (!slot) {
                    slot = document.createElement('div');
                    slot.id = 'card-prepaid-cycle-slot';
                    slot.style.marginTop = '8px';
                    actionRow.insertAdjacentElement('afterend', slot);
                }

                const activeStmt = statementSeries.find(s => s.monthOffset === selectedOffset) || defaultStmt;
                if (!activeStmt || !activeStmt.payDateIso || typeof toggleLiabilityCycleSettled !== 'function') {
                    slot.innerHTML = '';
                    slot.classList.add('hidden');
                    return;
                }

                const stmtDueDate = new Date(`${activeStmt.payDateIso}T12:00:00`);
                const diffDays = Math.round((stmtDueDate.getTime() - new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate(), 12, 0, 0).getTime()) / 86400000);
                const canOfferPrePaid = !activeStmt.isHistorical
                    && !activeStmt.isPreAppSettled
                    && activeStmt.minPayment > 0
                    && (!activeStmt.payments || activeStmt.payments.length === 0)
                    && (activeStmt.isBilledOpenCycle || (activeStmt.isCurrentCycle && diffDays <= 22));

                if (activeStmt.isPreAppSettled) {
                    slot.classList.remove('hidden');
                    slot.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 11px; border-radius:12px; background:var(--positive-bg); border:1px solid color-mix(in srgb, var(--positive) 30%, transparent); font-size:0.7188rem;">
                            <span style="color:var(--positive); font-weight:700;">✓ Extracto del ${activeStmt.paymentDateLabel} marcado como pagado</span>
                            <button type="button" id="btn-undo-card-prepaid" class="mini-action-btn" style="padding:3px 9px; font-size:0.6562rem; color:var(--text-main);">Deshacer</button>
                        </div>
                    `;
                    slot.querySelector('#btn-undo-card-prepaid')?.addEventListener('click', () => {
                        toggleLiabilityCycleSettled(acc.id, stmtDueDate, false);
                        updateDashboard();
                        openAccountDetail(acc.id, lastAccountViewOrigin);
                    });
                } else if (canOfferPrePaid) {
                    slot.classList.remove('hidden');
                    slot.innerHTML = `
                        <button type="button" id="btn-mark-card-prepaid" class="btn btn-secondary" style="width:100%; padding:9px 12px; border-radius:12px; font-size:0.7188rem; font-weight:700; border-style:dashed; color:var(--text-muted); display:flex; align-items:center; justify-content:center; gap:6px;">
                            <span style="color:var(--positive); font-weight:900;">✓</span>
                            <span>Ya pagué el extracto del <b style="color:var(--text-main);">${activeStmt.paymentDateLabel}</b> (sin mover cuentas)</span>
                        </button>
                    `;
                    slot.querySelector('#btn-mark-card-prepaid')?.addEventListener('click', () => {
                        toggleLiabilityCycleSettled(acc.id, stmtDueDate, true);
                        updateDashboard();
                        openAccountDetail(acc.id, lastAccountViewOrigin);
                    });
                } else {
                    slot.innerHTML = '';
                    slot.classList.add('hidden');
                }
            };

            window._refreshActiveCardPrePaidSlot = syncCardPrePaidSlot;
            syncCardPrePaidSlot();
            const stmtOverviewEl = payCardMinBtn.closest('#card-statement-overview') || payCardMinBtn.parentElement?.parentElement;
            if (stmtOverviewEl && !stmtOverviewEl.dataset.prepaidListenerBound) {
                stmtOverviewEl.dataset.prepaidListenerBound = '1';
                stmtOverviewEl.addEventListener('click', () => setTimeout(() => window._refreshActiveCardPrePaidSlot?.(), 0));
                stmtOverviewEl.addEventListener('change', () => setTimeout(() => window._refreshActiveCardPrePaidSlot?.(), 0));
            }
        }

        const chargeFeesBtn = document.getElementById('btn-charge-card-fees');
        if (chargeFeesBtn) {
            const totalFees = round2(est.mgmtFeeAmt + est.insuranceAmt);
            if (currentBal > 0 || totalFees > 0) {
                chargeFeesBtn.classList.remove('hidden');
                chargeFeesBtn.onclick = () => {
                    openCardStatementChargeModal(acc, currentBal, est);
                };
            } else {
                chargeFeesBtn.classList.add('hidden');
            }
        }

        const icsBtn = document.getElementById('btn-detail-card-ics');
        if (icsBtn) {
            icsBtn.onclick = () => {
                const pDay = Math.max(1, Math.min(31, parseInt(acc.paymentDay, 10) || 15));
                const maxCurr = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();
                let payDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), Math.min(pDay, maxCurr), 8, 30, 0);
                if (payDate < currentDate) {
                    const maxNext = new Date(currentDate.getFullYear(), currentDate.getMonth() + 2, 0).getDate();
                    payDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, Math.min(pDay, maxNext), 8, 30, 0);
                }
                downloadIcsEvent(`Pagar Tarjeta ${stripLeadingEmoji(acc.name)}`, `Pago tarjeta ${stripLeadingEmoji(acc.name)} • Mínimo estimado: ${formatMoney(est.totalMinPayment)} • Saldo total: ${formatMoney(currentBal)}.`, payDate);
            };
        }

        if (document.getElementById('edit-card-limit')) document.getElementById('edit-card-limit').value = formatNumberInput(limit);
        if (document.getElementById('edit-card-initial-term')) document.getElementById('edit-card-initial-term').value = acc.initialDebtTerm || 12;
        if (document.getElementById('edit-card-initial-quota')) document.getElementById('edit-card-initial-quota').value = acc.initialDebtQuota > 0 ? formatNumberInput(acc.initialDebtQuota) : '';
        if (document.getElementById('edit-card-cutoff')) document.getElementById('edit-card-cutoff').value = acc.cutoffDay || 15;
        if (document.getElementById('edit-card-payment')) document.getElementById('edit-card-payment').value = acc.paymentDay || 30;
        if (document.getElementById('edit-card-rate')) document.getElementById('edit-card-rate').value = acc.rate ? formatNumberInput(acc.rate) : '';
        if (document.getElementById('edit-card-rate-type')) document.getElementById('edit-card-rate-type').value = acc.rateType || 'monthly';
        if (document.getElementById('edit-card-zero-interest-max')) document.getElementById('edit-card-zero-interest-max').value = acc.zeroInterestMax || 0;

        const editMgmtCheck = document.getElementById('edit-card-has-mgmt-fee');
        if (editMgmtCheck) editMgmtCheck.checked = !!acc.hasMgmtFee;
        document.getElementById('edit-card-mgmt-fields')?.classList.toggle('hidden', !acc.hasMgmtFee);
        if (document.getElementById('edit-card-mgmt-fee')) document.getElementById('edit-card-mgmt-fee').value = acc.mgmtFee > 0 ? formatNumberInput(acc.mgmtFee) : '';
        if (document.getElementById('edit-card-mgmt-rule')) document.getElementById('edit-card-mgmt-rule').value = acc.mgmtFeeRule || (acc.mgmtFeeOnlyWithDebt === false ? 'always' : 'balance_or_use');
        const editWaiverType = acc.mgmtFeeWaiverType || 'spend';
        if (document.getElementById('edit-card-mgmt-waiver-type')) document.getElementById('edit-card-mgmt-waiver-type').value = editWaiverType;
        if (document.getElementById('edit-card-mgmt-waiver')) document.getElementById('edit-card-mgmt-waiver').value = acc.mgmtFeeWaiverSpend > 0 ? formatNumberInput(acc.mgmtFeeWaiverSpend) : '';
        populateCardWaiverAccountSelects(acc.mgmtFeeWaiverAccountId || '');
        if (document.getElementById('edit-card-mgmt-waiver-income')) document.getElementById('edit-card-mgmt-waiver-income').value = acc.mgmtFeeWaiverIncome > 0 ? formatNumberInput(acc.mgmtFeeWaiverIncome) : '';
        syncCardWaiverFieldsVisibility('edit');

        const editInsCheck = document.getElementById('edit-card-has-insurance');
        if (editInsCheck) editInsCheck.checked = !!acc.hasInsurance;
        document.getElementById('edit-card-insurance-fields')?.classList.toggle('hidden', !acc.hasInsurance);
        if (document.getElementById('edit-card-insurance-rate')) document.getElementById('edit-card-insurance-rate').value = acc.insurancePerMillion > 0 ? formatNumberInput(acc.insurancePerMillion) : '';
        if (document.getElementById('edit-card-insurance-rule')) document.getElementById('edit-card-insurance-rule').value = acc.insuranceRule || 'per_million_min1';

        const editAdvCheck = document.getElementById('edit-card-has-advance-fee');
        if (editAdvCheck) editAdvCheck.checked = !!acc.hasAdvanceFee;
        document.getElementById('edit-card-advance-fields')?.classList.toggle('hidden', !acc.hasAdvanceFee);
        if (document.getElementById('edit-card-advance-fee')) document.getElementById('edit-card-advance-fee').value = acc.advanceFee > 0 ? formatNumberInput(acc.advanceFee) : '';

        const editAmortSel = document.getElementById('edit-card-amort-method');
        if (editAmortSel) {
            editAmortSel.value = (acc.amortizationMethod === 'german' || acc.amortizationMethod === 'french') ? acc.amortizationMethod : 'global';
            const amortTriggerTxt = document.querySelector('#bento-trigger-edit-card-amort-method .bento-trigger-text');
            if (amortTriggerTxt && editAmortSel.selectedOptions[0]) amortTriggerTxt.textContent = editAmortSel.selectedOptions[0].textContent;
        }

        const editUnassignedSel = document.getElementById('edit-card-unassigned-rule');
        if (editUnassignedSel) {
            editUnassignedSel.value = (acc.unassignedPaymentRule === 'fifo' || acc.unassignedPaymentRule === 'single_first') ? acc.unassignedPaymentRule : 'global';
            const unassignedTriggerTxt = document.querySelector('#bento-trigger-edit-card-unassigned-rule .bento-trigger-text');
            if (unassignedTriggerTxt && editUnassignedSel.selectedOptions[0]) unassignedTriggerTxt.textContent = editUnassignedSel.selectedOptions[0].textContent;
        }

        const buildBridgeItemTag = (item, escFn) => {
            if (!item?.isBridgeCredit || !item?.cxcAccountId) return '';
            const cxcObj = getAccountObj(item.cxcAccountId);
            const debtorLbl = escFn(stripLeadingEmoji(cxcObj?.name || 'Tercero').replace(/^Me debe:\s*/i, '').trim());
            const modeLbl = item.cxcRepaymentMode === 'direct_to_lender' ? 'Paga directo' : 'Me transfiere';
            const waiveLbl = item.cxcWaiveInterest ? ' • Solo cap.' : '';
            return `<div style="margin-top:0.3125rem;"><span style="display:inline-flex; align-items:center; gap:0.25rem; font-size:0.625rem; font-weight:800; padding:0.125rem 0.5rem 0.125rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem; border:none; border-left:2.5px solid var(--sem-income); background:var(--sem-income-soft); color:var(--sem-income);">Por cobrar: ${debtorLbl} • ${modeLbl}${waiveLbl}</span></div>`;
        };

        const deferredListEl = document.getElementById('card-deferred-list');
        if (deferredListEl) {
            const escDef = window.escapeHtml || ((s) => String(s ?? ''));
            const escDefA = window.escapeAttr || escDef;
            const pendingPurchases = getPendingCardPurchases(acc.id);
            const totalDefCap = round2(pendingPurchases.reduce((sum, it) => sum + round2(it.remCapital || 0), 0));
            const defAccEl = document.getElementById('card-deferred-section');
            const defCountEl = document.getElementById('detail-card-deferred-count');
            const defTotalEl = document.getElementById('detail-card-deferred-total');
            if (defAccEl) defAccEl.open = false;
            if (defCountEl) {
                defCountEl.innerText = pendingPurchases.length === 0
                    ? 'Sin compras a cuotas'
                    : `${pendingPurchases.length} compra${pendingPurchases.length === 1 ? '' : 's'} activa${pendingPurchases.length === 1 ? '' : 's'}`;
            }
            if (defTotalEl) {
                defTotalEl.innerText = formatMoney(totalDefCap);
            }
            const allowItemMut = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('cards_item_mutations');
            deferredListEl.innerHTML = pendingPurchases.length === 0
                ? '<small style="color:var(--text-muted); font-size:0.6875rem;">No hay compras con cuotas pendientes.</small>'
                : pendingPurchases.map(item => {
                    const rateTag = item.zeroInterest || (item.rate || 0) <= 0
                        ? '<span class="cpm-mini-pill is-zero">0%</span>'
                        : `<span class="cpm-mini-pill">${String(item.rate).replace('.', ',')}% ${item.rateType === 'annual' ? 'E.A.' : 'M.V.'}</span>`;
                    const retermTag = item.hasReterm ? '<span class="cpm-mini-pill is-reterm">Rediferida</span>' : '';
                    const postLbl = item.tx.postingDate && typeof window.formatTxPostingShortLabel === 'function'
                        ? window.formatTxPostingShortLabel(item.tx.postingDate)
                        : '';
                    const postingTag = postLbl ? `<span class="cpm-mini-pill is-posting">Contable: ${escDef(postLbl)}</span>` : '';
                    return `
                    <div class="deferred-item-card">
                        <div class="deferred-item-top" data-lumen-cmd="openEditModal" data-lumen-args="${escDefA(JSON.stringify([item.tx.id]))}" data-lumen-close="1" style="cursor:pointer;">
                            <span style="min-width:0; overflow:hidden; text-overflow:ellipsis;">${escDef(stripLeadingEmoji(item.tx.description))}</span>
                            <span class="negative privacy-sensitive">${formatMoney(item.remCapital)}</span>
                        </div>
                        <div class="deferred-item-sub">
                            <span>Cuotas: <b>${item.paidInstallments}/${item.installments}</b> ${rateTag} ${retermTag} ${postingTag}</span>
                            <span>Pr\u00f3x. cuota: <b class="privacy-sensitive">${formatMoney(item.nextQuota)}</b></span>
                        </div>
                        ${buildBridgeItemTag(item, escDef)}
                        ${allowItemMut ? `
                            <div class="cpm-item-actions">
                                <button type="button" class="mini-action-btn cpm-btn-manage" data-lumen-cmd="openCardPurchaseMutationModal" data-lumen-args="${escDefA(JSON.stringify([acc.id, item.tx.id]))}">
                                    Abonar / Ajustar cuotas
                                </button>
                                <button type="button" class="mini-action-btn" data-cc-shift-card="${escDefA(acc.id)}" data-cc-shift-tx="${escDefA(item.tx.id)}" data-min-mode="intermediate">
                                    ${item.tx.postingDate ? 'Revertir corte' : 'Sig. corte'}
                                </button>
                                <button type="button" class="mini-action-btn" data-lumen-cmd="openEditModal" data-lumen-args="${escDefA(JSON.stringify([item.tx.id]))}" data-lumen-close="1">
                                    Editar
                                </button>
                            </div>` : ''}
                    </div>`;
                }).join('');
        }
    } else if (acc.category === 'debt') {
        cardExtraBox?.classList.add('hidden'); editCardBtn?.classList.add('hidden');
        debtExtraBox?.classList.remove('hidden'); editDebtBtn?.classList.remove('hidden');

        const originalDebt = round2(acc.debtOriginal || currentBal);
        const rate = typeof parseRateInput === 'function' ? parseRateInput(acc.debtRate || 0) : (acc.debtRate || 0);
        const rateType = acc.debtRateType || 'monthly';
        const revPurchasesSection = document.getElementById('revolving-purchases-section');
        const nextQuotaBox = document.getElementById('detail-debt-next-quota-box');
        const amortBtn = document.getElementById('toggle-amortization-btn');
        const qInfo = getDebtMonthlyQuotaBreakdown(acc, currentBal);

        if (acc.debtType === 'revolving' || acc.debtType === 'fixed') {
            revPurchasesSection?.classList.remove('hidden');
            const secTitle = document.getElementById('debt-purchases-section-title');
            if (secTitle) {
                secTitle.innerText = acc.debtType === 'revolving'
                    ? 'Compras pendientes'
                    : 'Compras o desembolsos';
            }
            const formTitle = document.getElementById('debt-new-purchase-form-title');
            if (formTitle) {
                formTitle.innerText = acc.debtType === 'revolving'
                    ? 'Registrar Compra en Cupo'
                    : 'Registrar Compra / Desembolso';
            }
            const listEl = document.getElementById('revolving-purchases-list');
            if (listEl) {
                const escRev = window.escapeHtml || ((s) => String(s ?? ''));
                const escRevA = window.escapeAttr || escRev;

                let linkedMirrorHtml = '';
                let extraCount = 0;
                let extraCapSum = 0;

                if (acc.debtType !== 'revolving' && typeof getCxcBridgeQuotaSnapshot === 'function') {
                    (financeData.customAccounts || []).forEach(cxcA => {
                        if (!String(cxcA?.id || '').startsWith('CxC_') || round2(currentBalances[cxcA.id] || 0) <= 0.01) return;
                        const bSnap = getCxcBridgeQuotaSnapshot(cxcA.id, null, currentDate);
                        bSnap.items.filter(it => it.liabilityId === acc.id && it.allocKind === 'debt_quota').forEach(it => {
                            const dName = escRev(stripLeadingEmoji(cxcA.name).replace(/^Me debe:\s*/i, '').trim());
                            const mLbl = it.repaymentMode === 'direct_to_lender' ? 'Paga directo al banco' : 'Te transfiere la cuota';
                            const openArgs = escRevA(JSON.stringify([cxcA.id, 'debt']));
                            extraCount += 1;
                            extraCapSum = round2(extraCapSum + round2(it.remCapital || 0));
                            linkedMirrorHtml += `
                                <div class="deferred-item-card" data-lumen-cmd="openAccountDetail" data-lumen-args="${openArgs}" style="cursor:pointer; border-color:color-mix(in srgb, var(--positive) 35%, var(--border-color));">
                                    <div class="deferred-item-top"><span style="color:var(--positive); font-weight:800;">Por cobrar: ${dName}</span><span class="positive">${formatMoney(it.remCapital)}</span></div>
                                    <div class="deferred-item-sub"><span>${mLbl}</span><span>Cuota est.: <b>${formatMoney(it.suggestedCollectTotal)}</b></span></div>
                                </div>`;
                        });
                    });
                }

                const emptyText = acc.debtType === 'revolving'
                    ? 'No hay compras pendientes.'
                    : 'No hay compras o desembolsos adicionales.';
                const subCardsHtml = qInfo.subPurchases.map(item => {
                    const cxcObj = item.cxcAccountId ? getAccountObj(item.cxcAccountId) : null;
                    const debtorLbl = cxcObj ? escRev(stripLeadingEmoji(cxcObj.name).replace(/^Me debe:\s*/i, '').trim()) : '';
                    const modeLbl = item.cxcRepaymentMode === 'direct_to_lender' ? 'Paga directo' : 'Me transfiere';
                    const bridgeBadge = (item.isBridgeCredit && debtorLbl)
                        ? `<div style="margin-top:0.3125rem;"><span style="display:inline-flex; align-items:center; gap:0.25rem; font-size:0.625rem; font-weight:800; padding:0.125rem 0.5rem 0.125rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem; border:none; border-left:2.5px solid var(--sem-income); background:var(--sem-income-soft); color:var(--sem-income);">Por cobrar: ${debtorLbl} • ${modeLbl}</span></div>`
                        : '';
                    extraCount += 1;
                    extraCapSum = round2(extraCapSum + round2(item.remCapital || 0));
                    return `
                        <div class="deferred-item-card" data-lumen-cmd="openEditModal" data-lumen-args="${escRevA(JSON.stringify([item.tx.id]))}" data-lumen-close="1" style="cursor:pointer;">
                            <div class="deferred-item-top"><span>${escRev(stripLeadingEmoji(item.tx.description))}</span><span class="negative">${formatMoney(item.remCapital)}</span></div>
                            <div class="deferred-item-sub"><span>Cuotas: <b>${item.paidInstallments}/${item.installments}</b></span><span>Cuota Mes: <b>${formatMoney(item.nextQuota)}</b></span></div>
                            ${bridgeBadge}
                        </div>`;
                }).join('');

                const revAccEl = document.getElementById('revolving-purchases-accordion');
                const revCountEl = document.getElementById('detail-debt-purchases-count');
                const revTotalEl = document.getElementById('detail-debt-purchases-total');
                if (revAccEl) revAccEl.open = false;
                if (revCountEl) {
                    revCountEl.innerText = extraCount === 0
                        ? 'Sin compras adicionales'
                        : `${extraCount} compra${extraCount === 1 ? '' : 's'} · Cuota ${formatMoney(qInfo.totalQuota)}`;
                }
                if (revTotalEl) {
                    revTotalEl.innerText = formatMoney(extraCapSum > 0 ? extraCapSum : currentBal);
                }

                listEl.innerHTML = (!linkedMirrorHtml && !subCardsHtml)
                    ? `<small style="color:var(--text-muted); font-size:0.6875rem;">${emptyText}</small>`
                    : (linkedMirrorHtml + subCardsHtml);
            }
        } else {
            revPurchasesSection?.classList.add('hidden');
        }

        if (acc.debtType === 'revolving') {
            nextQuotaBox?.classList.add('hidden');
            document.getElementById('detail-debt-total-credit-box')?.classList.add('hidden');
            amortBtn?.classList.add('hidden');
            const intRowRev = document.getElementById('detail-debt-total-interest');
            if (intRowRev && intRowRev.parentElement) intRowRev.parentElement.classList.remove('hidden');
            const rateCellRev = document.getElementById('detail-debt-rate')?.parentElement;
            if (rateCellRev) rateCellRev.style.gridColumn = '';
            const payBtnRev = document.getElementById('open-pay-installment-btn');
            if (payBtnRev) payBtnRev.style.gridColumn = '1 / -1';

            const sumActiveOrig = round2(qInfo.subPurchases.reduce((s, p) => s + round2(p.tx.amount || 0), 0));
            const refOriginalRev = Math.max(originalDebt, sumActiveOrig, currentBal);
            const totalQuotes = acc.debtTotalQuotes || 1, paidQuotes = acc.debtPaidQuotes || 0;
            const progressPct = refOriginalRev > 0 ? Math.min(100, (Math.max(0, round2(refOriginalRev - currentBal)) / refOriginalRev) * 100) : 0;

            let revRemainingInterest = 0;
            qInfo.subPurchases.forEach(p => {
                const pAmort = calculateAmortization(p.remCapital, Math.max(1, p.remainingInstallments), p.zeroInterest ? 0 : p.rate, p.rateType);
                revRemainingInterest = round2(revRemainingInterest + (pAmort.totalInterest || 0));
            });

            if (document.getElementById('detail-debt-original')) document.getElementById('detail-debt-original').innerText = formatMoney(acc.hasCreditLimit && acc.creditLimit > 0 ? acc.creditLimit : refOriginalRev);
            if (document.getElementById('detail-debt-progress-pct')) document.getElementById('detail-debt-progress-pct').innerText = `${progressPct.toFixed(1)}%`;
            if (document.getElementById('detail-debt-progress-fill')) document.getElementById('detail-debt-progress-fill').style.width = `${progressPct}%`;
            if (document.getElementById('detail-debt-payment')) document.getElementById('detail-debt-payment').innerText = formatMoney(qInfo.totalQuota);
            if (document.getElementById('detail-debt-installments')) document.getElementById('detail-debt-installments').innerText = qInfo.subPurchases.length > 0 ? `${qInfo.subPurchases.length} comp.` : `${paidQuotes} / ${totalQuotes}`;
            if (document.getElementById('detail-debt-rate')) document.getElementById('detail-debt-rate').innerText = `${String(rate).replace('.', ',')}% ${rateType === 'monthly' ? 'M.V.' : 'E.A.'}`;
            if (intRowRev) intRowRev.innerText = formatMoney(revRemainingInterest);

            if (document.getElementById('pay-debt-principal')) document.getElementById('pay-debt-principal').value = formatNumberInput(qInfo.totalPrincipal);
            if (document.getElementById('pay-debt-interest')) document.getElementById('pay-debt-interest').value = formatNumberInput(qInfo.totalInterest);
            if (document.getElementById('pay-debt-date')) document.getElementById('pay-debt-date').value = new Date().toLocaleDateString('en-CA');
            if (document.getElementById('pay-debt-source-acc')) {
                const esc = window.escapeHtml || ((s) => String(s ?? ''));
                const escA = window.escapeAttr || esc;
                document.getElementById('pay-debt-source-acc').innerHTML = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_'))).map(a => `<option value="${escA(a.id)}">${esc(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`).join('');
            }
        } else {
            document.getElementById('detail-debt-total-credit-box')?.classList.remove('hidden');
            nextQuotaBox?.classList.remove('hidden');
            amortBtn?.classList.remove('hidden');
            const totalQuotes = acc.debtTotalQuotes || 1, paidQuotes = acc.debtPaidQuotes || 0;
            const remQuotes = Math.max(1, totalQuotes - paidQuotes);
            const amortData = calculateAmortization(originalDebt, totalQuotes, rate, rateType);
            const realRemAmort = (currentBal > 0 && paidQuotes < totalQuotes)
                ? calculateAmortization(currentBal, remQuotes, rate, rateType)
                : { schedule: [], totalInterest: 0, payment: amortData.payment };
            activeAmortizationSchedule = realRemAmort.schedule;
            const principalPaid = Math.max(0, round2(originalDebt - currentBal));
            const progressPct = originalDebt > 0 ? Math.min(100, (principalPaid / originalDebt) * 100) : 0;

            const feeRes = typeof resolveDebtMonthlyFixedFees === 'function'
                ? resolveDebtMonthlyFixedFees(acc, amortData.payment)
                : { fixedFees: round2(qInfo.baseFixedFees || 0) };
            const fixedFeePerMonth = round2(feeRes.fixedFees || 0);
            const grandFixedFees = round2(fixedFeePerMonth * totalQuotes);

            if (document.getElementById('detail-debt-original')) document.getElementById('detail-debt-original').innerText = formatMoney(originalDebt);
            if (document.getElementById('detail-debt-progress-pct')) document.getElementById('detail-debt-progress-pct').innerText = `${progressPct.toFixed(1)}%`;
            if (document.getElementById('detail-debt-progress-fill')) document.getElementById('detail-debt-progress-fill').style.width = `${progressPct}%`;
            if (document.getElementById('detail-debt-payment')) document.getElementById('detail-debt-payment').innerText = formatMoney(qInfo.totalQuota);
            if (document.getElementById('detail-debt-installments')) document.getElementById('detail-debt-installments').innerText = qInfo.subPurchases.length > 0 ? `${paidQuotes}/${totalQuotes} + ${qInfo.subPurchases.length}` : `${paidQuotes} / ${totalQuotes}`;
            if (document.getElementById('detail-debt-rate')) document.getElementById('detail-debt-rate').innerText = `${typeof formatRateDisplay === 'function' ? formatRateDisplay(rate) : String(rate).replace('.', ',')}% ${rateType === 'monthly' ? 'M.V.' : 'E.A.'}`;

            const grandInterest = round2(amortData.totalInterest || 0);
            const grandTotal = round2((amortData.totalWithInterest || (originalDebt + grandInterest)) + grandFixedFees);
            if (document.getElementById('detail-debt-grand-total')) document.getElementById('detail-debt-grand-total').innerText = formatMoney(grandTotal);
            if (document.getElementById('detail-debt-grand-capital')) document.getElementById('detail-debt-grand-capital').innerText = formatMoney(originalDebt);
            if (document.getElementById('detail-debt-grand-interest')) document.getElementById('detail-debt-grand-interest').innerText = formatMoney(grandInterest);
            const grandFeesRow = document.getElementById('detail-debt-grand-fees-row');
            if (grandFeesRow) {
                grandFeesRow.classList.toggle('hidden', grandFixedFees <= 0);
                const gfEl = document.getElementById('detail-debt-grand-fees');
                if (gfEl) gfEl.innerText = formatMoney(grandFixedFees);
            }

            if (document.getElementById('detail-debt-next-total')) document.getElementById('detail-debt-next-total').innerText = formatMoney(qInfo.totalQuota);
            if (document.getElementById('detail-debt-next-principal')) document.getElementById('detail-debt-next-principal').innerText = formatMoney(qInfo.totalPrincipal);
            if (document.getElementById('detail-debt-next-interest')) document.getElementById('detail-debt-next-interest').innerText = formatMoney(qInfo.totalInterest);
            const nextFeesRow = document.getElementById('detail-debt-next-fees-row');
            const nextFeesAmt = round2(qInfo.totalFixedFees || 0);
            if (nextFeesRow) {
                nextFeesRow.classList.toggle('hidden', nextFeesAmt <= 0);
                const nfEl = document.getElementById('detail-debt-next-fees');
                if (nfEl) nfEl.innerText = formatMoney(nextFeesAmt);
            }

            let totalInterestRemaining = 0;
            activeAmortizationSchedule.forEach(r => totalInterestRemaining = round2(totalInterestRemaining + r.interest));
            if (document.getElementById('detail-debt-total-interest')) document.getElementById('detail-debt-total-interest').innerText = formatMoney(totalInterestRemaining);

            if (document.getElementById('pay-debt-principal')) document.getElementById('pay-debt-principal').value = formatNumberInput(qInfo.totalPrincipal);
            if (document.getElementById('pay-debt-interest')) document.getElementById('pay-debt-interest').value = formatNumberInput(qInfo.totalInterest);
            const payExtraChk = document.getElementById('pay-debt-has-extra');
            const payExtraGrp = document.getElementById('pay-debt-extra-group');
            const payExtraAmt = document.getElementById('pay-debt-extra-amount');
            const payExtraDesc = document.getElementById('pay-debt-extra-desc');
            if (payExtraChk && payExtraGrp && payExtraAmt) {
                if (nextFeesAmt > 0) {
                    payExtraChk.checked = true;
                    payExtraGrp.classList.remove('hidden');
                    payExtraAmt.value = formatNumberInput(nextFeesAmt);
                    if (payExtraDesc && !payExtraDesc.value) payExtraDesc.value = 'Seguros y cargos fijos';
                } else {
                    payExtraChk.checked = false;
                    payExtraGrp.classList.add('hidden');
                    payExtraAmt.value = '';
                }
            }
            if (document.getElementById('pay-debt-date')) document.getElementById('pay-debt-date').value = new Date().toLocaleDateString('en-CA');
            if (document.getElementById('pay-debt-source-acc')) {
                const esc = window.escapeHtml || ((s) => String(s ?? ''));
                const escA = window.escapeAttr || esc;
                document.getElementById('pay-debt-source-acc').innerHTML = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_'))).map(a => `<option value="${escA(a.id)}">${esc(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`).join('');
            }
            if (typeof updatePayDebtTotalPreview === 'function') updatePayDebtTotalPreview();

            const standardAmortView = document.getElementById('standard-amortization-view');
            const eduScheduleView = document.getElementById('education-schedule-view');
            const openEduExtraBtn = document.getElementById('open-education-extra-btn');

            if (acc.debtType === 'education') {
                if (openEduExtraBtn) {
                    openEduExtraBtn.classList.remove('hidden');
                    openEduExtraBtn.style.gridColumn = '1 / -1';
                }
                const payBtnEdu = document.getElementById('open-pay-installment-btn');
                if (payBtnEdu) payBtnEdu.style.gridColumn = '';
                if (standardAmortView) standardAmortView.classList.add('hidden');
                if (eduScheduleView) eduScheduleView.classList.remove('hidden');

                const intRow = document.getElementById('detail-debt-total-interest');
                if (intRow && intRow.parentElement) intRow.parentElement.classList.add('hidden');
                const rateCellEdu = document.getElementById('detail-debt-rate')?.parentElement;
                if (rateCellEdu) rateCellEdu.style.gridColumn = '1 / -1';
                
                const quotaAmt = round2(acc.debtMonthlyPayment || 0) > 0 ? round2(acc.debtMonthlyPayment) : amortData.payment;
                const balForEdu = round2(currentBalances[acc.id] || 0);
                const pastStep = paidQuotes > 0 ? round2((originalDebt - balForEdu) / paidQuotes) : quotaAmt;

                const eduBody = document.getElementById('education-table-body');
                if (eduBody) {
                    let html = '';
                    let runningBal = round2(originalDebt);
                    let baseDate = new Date();
                    baseDate.setMonth(baseDate.getMonth() - paidQuotes);

                    for (let i = 1; i <= totalQuotes; i++) {
                        const isPaid = i <= paidQuotes;
                        baseDate.setMonth(baseDate.getMonth() + 1);
                        const mLabel = `${getShortMonthLabel(baseDate)} ${String(baseDate.getFullYear()).slice(-2)}`;
                        
                        if (isPaid) {
                            runningBal = i === paidQuotes ? balForEdu : Math.max(0, round2(runningBal - pastStep));
                        } else {
                            runningBal = Math.max(0, round2(runningBal - quotaAmt));
                        }

                        html += `<tr>
                            <td style="text-align:left;">Cuota ${String(i).padStart(2, '0')}/${totalQuotes}</td>
                            <td>${mLabel}</td>
                            <td class="${isPaid ? 'positive' : 'negative'}">${formatMoney(quotaAmt)}</td>
                            <td>${formatMoney(runningBal)}</td>
                        </tr>`;
                    }
                    
                    if (acc.extraFees && acc.extraFees.length > 0) {
                        const escFee = window.escapeHtml || ((s) => String(s ?? ''));
                        acc.extraFees.forEach(fee => {
                            html += `<tr style="background:var(--hover-bg);">
                                <td style="text-align:left; color:var(--text-muted);">${escFee(fee.name)}</td>
                                <td>Extra</td>
                                <td class="${fee.paid ? 'positive' : 'negative'}">${formatMoney(fee.amount)}</td>
                                <td>-</td>
                            </tr>`;
                        });
                    }
                    eduBody.innerHTML = html;
                }
                
                if (openEduExtraBtn) {
                    openEduExtraBtn.onclick = () => {
                        document.getElementById('edu-extra-fee-modal')?.remove();
                        const modal = document.createElement('div');
                        modal.id = 'edu-extra-fee-modal';
                        modal.className = 'modal';
                        modal.style.cssText = 'z-index:2870; align-items:center; justify-content:center; padding:18px;';
                        modal.innerHTML = `
                            <div class="modal-content" style="width:100%; max-width:390px; margin:auto; border-radius:24px; padding:20px 18px; box-shadow:0 22px 44px rgba(0,0,0,0.24);">
                                <div class="modal-header" style="margin-bottom:12px;">
                                    <div>
                                        <h3 style="margin:0; font-size:1.0312rem; font-weight:800;">Trámite Educativo Extra</h3>
                                        <small style="color:var(--text-muted); font-size:0.6875rem;">Constancias, certificados o derechos de grado</small>
                                    </div>
                                    <button type="button" id="close-edu-fee-modal" class="mini-action-btn">Cerrar</button>
                                </div>
                                <form id="edu-extra-fee-form">
                                    <div class="form-group">
                                        <label>Nombre del trámite</label>
                                        <input type="text" id="edu-fee-name-inp" placeholder="Ej. Derechos de grado" required>
                                    </div>
                                    <div class="form-group">
                                        <label>Valor ($)</label>
                                        <input type="text" id="edu-fee-amt-inp" class="money-input" inputmode="decimal" placeholder="0,00" required>
                                    </div>
                                    <label class="switch-row" style="margin-bottom:14px; padding:9px 11px;">
                                        <div>
                                            <strong style="font-size:0.75rem;">¿Ya fue pagado?</strong>
                                            <small style="font-size:0.6562rem;">Apagado = se suma a tu deuda universitaria</small>
                                        </div>
                                        <span class="switch"><input type="checkbox" id="edu-fee-paid-chk" checked><span class="slider"></span></span>
                                    </label>
                                    <button type="submit" class="btn btn-primary" style="width:100%;">Guardar trámite</button>
                                </form>
                            </div>
                        `;
                        document.body.appendChild(modal);

                        const closeEduModal = () => modal.remove();
                        modal.addEventListener('click', (ev) => { if (ev.target === modal) closeEduModal(); });
                        modal.querySelector('#close-edu-fee-modal')?.addEventListener('click', closeEduModal);
                        modal.querySelector('#edu-fee-amt-inp')?.addEventListener('input', (ev) => applyLiveDecimalFormatting(ev.target));
                        setTimeout(() => modal.querySelector('#edu-fee-name-inp')?.focus(), 50);

                        modal.querySelector('#edu-extra-fee-form')?.addEventListener('submit', (ev) => {
                            ev.preventDefault();
                            const feeName = (modal.querySelector('#edu-fee-name-inp')?.value || '').trim();
                            const feeAmt = parseMoneyInput(modal.querySelector('#edu-fee-amt-inp')?.value);
                            const isPaid = !!modal.querySelector('#edu-fee-paid-chk')?.checked;
                            if (!feeName || feeAmt <= 0) {
                                window.showLumenToast?.('Ingresa un nombre y un monto mayor a $0', 'error');
                                return;
                            }

                            if (!acc.extraFees) acc.extraFees = [];
                            acc.extraFees.push({ name: feeName, amount: feeAmt, paid: isPaid });

                            const now = new Date();
                            const nextId = typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime()) : now.getTime();
                            const dateStr = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;

                            if (!isPaid) {
                                acc.debtOriginal = round2((acc.debtOriginal || 0) + feeAmt);
                                financeData.transactions.push({
                                    id: nextId, monthId: getMonthId(now), type: 'expense', status: 'closed',
                                    account: acc.id, description: `Cargo Universidad: ${feeName}`,
                                    amount: feeAmt, date: dateStr, isAdjustment: true
                                });
                            } else {
                                const eduCat = financeData.categories.expense.find(c => stripLeadingEmoji(c.name) === 'Educación');
                                financeData.transactions.push({
                                    id: nextId, monthId: getMonthId(now), type: 'expense', status: 'closed',
                                    account: getDefaultAccountId(false), category: eduCat ? eduCat.name : 'Educación',
                                    subcategory: 'Trámites', description: `Trámite: ${feeName}`,
                                    amount: feeAmt, date: dateStr, isAdjustment: false
                                });
                            }
                            localStorage.setItem('myFinances', JSON.stringify(financeData));
                            closeEduModal();
                            updateDashboard();
                            openAccountDetail(acc.id, originType);
                        });
                    };
                }

                const btnDownloadEdu = document.getElementById('btn-download-edu-receipt');
                if (btnDownloadEdu) {
                    btnDownloadEdu.onclick = () => {
                        let txt = `COMPROBANTE DE PAGOS - ${acc.name.toUpperCase()}\n`;
                        txt += `Periodo Académico: ${acc.academicPeriod || 'N/A'}\n`;
                        txt += `Fecha de generación: ${new Date().toLocaleDateString('es-CO')} a las ${new Date().toLocaleTimeString('es-CO')}\n`;
                        txt += `----------------------------------------\n\n`;
                        txt += `CUOTAS (${paidQuotes} pagadas de ${totalQuotes}):\n`;
                        for (let i = 1; i <= totalQuotes; i++) {
                            txt += `- Cuota ${String(i).padStart(2, '0')}: ${i <= paidQuotes ? '[PAGADO] (' + formatMoney(quotaAmt) + ')' : '[PENDIENTE] (' + formatMoney(quotaAmt) + ')'}\n`;
                        }
                        if (acc.extraFees && acc.extraFees.length > 0) {
                            txt += `\nTRÁMITES EXTRAORDINARIOS:\n`;
                            acc.extraFees.forEach(fee => {
                                txt += `- ${fee.name}: ${formatMoney(fee.amount)} ${fee.paid ? '[PAGADO]' : '[PENDIENTE]'}\n`;
                            });
                        }
                        txt += `\n----------------------------------------\n`;
                        txt += `Deuda Inicial Base: ${formatMoney(acc.debtOriginal)}\n`;
                        txt += `Generado localmente por Lumen (Función IF)\n`;

                        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
                        const rawReceiptName = `Soporte_Pagos_${String(acc.name || 'Educacion').replace(/\s+/g, '_')}.txt`;
                        const safeReceiptName = window.LumenSecurity?.sanitizeFileName
                            ? window.LumenSecurity.sanitizeFileName(rawReceiptName, 'Soporte_Pagos_Lumen.txt')
                            : rawReceiptName.replace(/[^a-zA-Z0-9._-]/g, '_');

                        if (typeof window.downloadLumenFile === 'function') {
                            window.downloadLumenFile({
                                blob,
                                fileName: safeReceiptName,
                                mimeType: 'text/plain;charset=utf-8',
                                fallbackName: 'Soporte_Pagos_Lumen.txt'
                            }).catch(() => {});
                            return;
                        }

                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = safeReceiptName;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 10000);
                    };
                }
            } else {
                if (openEduExtraBtn) {
                    openEduExtraBtn.classList.add('hidden');
                    openEduExtraBtn.style.gridColumn = '';
                }
                const payBtnFixed = document.getElementById('open-pay-installment-btn');
                if (payBtnFixed) payBtnFixed.style.gridColumn = '';
                if (standardAmortView) standardAmortView.classList.remove('hidden');
                if (eduScheduleView) eduScheduleView.classList.add('hidden');
                
                const intRow = document.getElementById('detail-debt-total-interest');
                if (intRow && intRow.parentElement) intRow.parentElement.classList.remove('hidden');
                const rateCellFixed = document.getElementById('detail-debt-rate')?.parentElement;
                if (rateCellFixed) rateCellFixed.style.gridColumn = '';
                
                const tbody = document.getElementById('amortization-table-body');
                if (tbody) {
                    const remSched = activeAmortizationSchedule;
                    if (remSched.length === 0) {
                        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Préstamo liquidado</td></tr>';
                    } else {
                        let h = '';
                        let baseDate = new Date();
                        const schedFee = typeof resolveDebtMonthlyFixedFees === 'function'
                            ? round2(resolveDebtMonthlyFixedFees(acc, amortData.payment).fixedFees || 0)
                            : 0;
                        remSched.forEach(row => {
                            baseDate.setMonth(baseDate.getMonth() + 1);
                            const mLabel = `${getShortMonthLabel(baseDate)} ${String(baseDate.getFullYear()).slice(-2)}`;
                            h += `<tr><td>${mLabel}</td><td>${formatMoney(round2(row.payment + schedFee))}</td><td class="positive">${formatMoney(row.principal)}</td><td class="negative">${formatMoney(row.interest)}</td><td>${formatMoney(row.balance)}</td></tr>`;
                        });
                        tbody.innerHTML = h;
                    }
                }
            }
        }
        const revLimitBanner = document.getElementById('revolving-limit-banner');
        if (revLimitBanner) {
            if (acc.debtType === 'revolving' && acc.hasCreditLimit && acc.creditLimit > 0) {
                const limitTot = round2(acc.creditLimit);
                const usedAmt = Math.max(0, currentBal);
                const availAmt = round2(limitTot - usedAmt);
                const usedPct = Math.min(100, Math.max(0, (usedAmt / limitTot) * 100));
                const barColor = usedPct > 85 ? 'var(--negative)' : (usedPct > 60 ? '#f59e0b' : 'var(--positive)');
                revLimitBanner.classList.remove('hidden');
                revLimitBanner.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                        <span style="font-size:0.75rem; font-weight:700; color:var(--text-main);">Cupo disponible</span>
                        <strong class="${availAmt >= 0 ? 'positive' : 'negative'}" style="font-size:max(16px, 1rem);">${formatMoney(availAmt)}</strong>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7188rem; color:var(--text-muted); margin-bottom:8px;">
                        <span>Cupo que has gastado</span>
                        <strong style="color:var(--text-main);">${formatMoney(usedAmt)} <small style="font-weight:500;">/ ${formatCompact(limitTot)}</small></strong>
                    </div>
                    <div class="tc-mini-bar" style="margin:0;"><div class="tc-mini-bar-fill" style="width:${usedPct}%; background-color:${barColor};"></div></div>
                `;
            } else {
                revLimitBanner.classList.add('hidden');
            }
        }
        document.getElementById('edit-debt-revolving-limit-section')?.classList.toggle('hidden', acc.debtType !== 'revolving');
        document.getElementById('edit-debt-fixed-fees-wrap')?.classList.toggle('hidden', (acc.debtType || 'fixed') !== 'fixed');
        if (document.getElementById('edit-debt-has-limit')) document.getElementById('edit-debt-has-limit').checked = !!acc.hasCreditLimit;
        document.getElementById('edit-debt-limit-amount-group')?.classList.toggle('hidden', !acc.hasCreditLimit);
        if (document.getElementById('edit-debt-credit-limit')) document.getElementById('edit-debt-credit-limit').value = acc.creditLimit > 0 ? formatNumberInput(acc.creditLimit) : '';
        if (document.getElementById('edit-debt-type')) document.getElementById('edit-debt-type').value = acc.debtType || 'fixed';
        if (document.getElementById('edit-debt-original')) document.getElementById('edit-debt-original').value = formatNumberInput(originalDebt);
        if (document.getElementById('edit-debt-total-quotes')) document.getElementById('edit-debt-total-quotes').value = acc.debtTotalQuotes || 1;
        const editPaidQEl = document.getElementById('edit-debt-paid-quotes');
        if (editPaidQEl) {
            editPaidQEl.setAttribute('step', '0.5');
            editPaidQEl.value = acc.debtPaidQuotes || 0;
        }
        if (document.getElementById('edit-debt-rate')) document.getElementById('edit-debt-rate').value = typeof formatRateDisplay === 'function' ? formatRateDisplay(rate) : String(rate).replace('.', ',');
        if (document.getElementById('edit-debt-rate-type')) document.getElementById('edit-debt-rate-type').value = rateType;
        if (document.getElementById('edit-debt-monthly-payment')) document.getElementById('edit-debt-monthly-payment').value = formatNumberInput(acc.debtMonthlyPayment || 0);
        const editFixedFeesInp = document.getElementById('edit-debt-fixed-fees');
        if (editFixedFeesInp) {
            if (acc.debtMonthlyFixedFees !== undefined && acc.debtMonthlyFixedFees !== null && acc.debtMonthlyFixedFees !== '') {
                editFixedFeesInp.value = acc.debtMonthlyFixedFees > 0 ? formatNumberInput(acc.debtMonthlyFixedFees) : '0';
            } else {
                editFixedFeesInp.value = qInfo.baseFixedFees > 0 ? formatNumberInput(qInfo.baseFixedFees) : '';
            }
        }
        document.getElementById('edit-debt-fees-autodetect-hint')?.classList.add('hidden');
        if (document.getElementById('edit-debt-payroll')) document.getElementById('edit-debt-payroll').checked = !!acc.payrollDeduction;
    } else {
        cardExtraBox?.classList.add('hidden'); editCardBtn?.classList.add('hidden');
        debtExtraBox?.classList.add('hidden'); editDebtBtn?.classList.add('hidden');

        if (String(acc.id).startsWith('CxC_') && cxcExtraBox && typeof getCxcAccountSummary === 'function') {
            cxcExtraBox.classList.remove('hidden');
            const cxcInfo = getCxcAccountSummary(acc.id, currentBal, currentDate);
            const originEl = document.getElementById('detail-cxc-origin-subtitle');
            const breakdownEl = document.getElementById('detail-cxc-breakdown');
            const dueBadgeEl = document.getElementById('detail-cxc-due-badge');
            const actionsRow = document.getElementById('detail-cxc-actions-row');
            const dueEditor = document.getElementById('detail-cxc-due-editor');
            const dueInput = document.getElementById('detail-cxc-due-date');
            const clearDueBtn = document.getElementById('btn-detail-cxc-clear-due');
            const collectBtn = document.getElementById('btn-detail-cxc-collect');
            const shareBtn = document.getElementById('btn-detail-cxc-share');
            const writeOffBtn = document.getElementById('btn-detail-cxc-writeoff');

            if (originEl) originEl.innerText = cxcInfo.originSubtitle;

            if (breakdownEl) {
                if (cxcInfo.balance > 0.01 && cxcInfo.pendingSaleAmt > 0.01 && cxcInfo.pendingLoanAmt > 0.01) {
                    breakdownEl.classList.remove('hidden');
                    breakdownEl.innerText = `Al cobrar se reconocerán primero hasta ${formatMoney(cxcInfo.pendingSaleAmt)} como ingreso real.`;
                } else if (cxcInfo.balance > 0.01 && cxcInfo.pendingSaleAmt > 0.01) {
                    breakdownEl.classList.remove('hidden');
                    breakdownEl.innerText = 'El ingreso real se reflejará en tu flujo del mes cuando registres el cobro.';
                } else if (cxcInfo.balance > 0.01 && cxcInfo.bridgeInfo?.hasActiveBridge) {
                    const bInfo = cxcInfo.bridgeInfo;
                    let msg = `Próximo cobro en ${bInfo.primaryLiabilityName}: ${formatMoney(bInfo.suggestedCollectAmount)}`;
                    if (bInfo.anyWaiveInterest && bInfo.nextBankInterestTotal > 0) {
                        msg += ` (solo capital; tú asumes ~${formatMoney(bInfo.nextBankInterestTotal)} de interés en TC).`;
                    } else if (bInfo.nextDebtorInterestTotal > 0) {
                        msg += ` (capital ${formatMoney(bInfo.nextPrincipalTotal)} + interés est. ${formatMoney(bInfo.nextDebtorInterestTotal)}).`;
                    } else {
                        msg += '.';
                    }
                    if (bInfo.isUrgentCreditRisk) {
                        msg += ' Vence pronto a tu nombre: verifica el pago para proteger tu historial.';
                    }
                    breakdownEl.classList.remove('hidden');
                    breakdownEl.innerText = msg;
                } else {
                    breakdownEl.classList.add('hidden');
                    breakdownEl.innerText = '';
                }
            }

            if (dueBadgeEl) {
                if (cxcInfo.balance > 0.01 && cxcInfo.dueInfo.hasDueDate) {
                    dueBadgeEl.classList.remove('hidden', 'danger', 'warn', 'good', 'neutral');
                    const badgeCls = cxcInfo.dueInfo.tone === 'danger'
                        ? 'danger'
                        : (cxcInfo.dueInfo.tone === 'warn' ? 'warn' : 'neutral');
                    dueBadgeEl.classList.add(badgeCls);
                    dueBadgeEl.innerText = cxcInfo.dueInfo.label;
                } else {
                    dueBadgeEl.classList.add('hidden');
                    dueBadgeEl.innerText = '';
                }
            }

            const hasOpenBalance = cxcInfo.balance > 0.01;
            actionsRow?.classList.toggle('hidden', !hasOpenBalance);
            dueEditor?.classList.toggle('hidden', !hasOpenBalance);

            if (collectBtn) {
                collectBtn.onclick = () => {
                    if (typeof window.openCxcCollectAction === 'function') {
                        window.openCxcCollectAction(acc.id, originType);
                    }
                };
            }
            if (shareBtn) {
                shareBtn.onclick = () => {
                    if (typeof window.shareCxcReminder === 'function') {
                        window.shareCxcReminder(acc.id);
                    }
                };
            }
            if (writeOffBtn) {
                writeOffBtn.onclick = () => {
                    if (typeof window.openCxcWriteOffAction === 'function') {
                        window.openCxcWriteOffAction(acc.id, originType);
                    }
                };
            }

            if (dueInput) {
                const rawExplicitDue = String(acc.cxcDueDate || acc.dueDate || '').trim();
                dueInput.value = rawExplicitDue || cxcInfo.dueDateStr || '';
                clearDueBtn?.classList.toggle('hidden', !rawExplicitDue);
                dueInput.onchange = () => {
                    const targetAcc = financeData.customAccounts.find(a => String(a.id) === String(acc.id));
                    if (!targetAcc) return;
                    const nextDue = String(dueInput.value || '').trim();
                    targetAcc.cxcDueDate = /^\d{4}-\d{2}-\d{2}$/.test(nextDue) ? nextDue : '';
                    delete targetAcc.dueDate;
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    updateDashboard();
                    renderReceivablesBreakdown();
                    window.syncNativeLocalNotifications?.();
                    openAccountDetail(acc.id, originType);
                };
            }

            if (clearDueBtn) {
                clearDueBtn.onclick = () => {
                    const targetAcc = financeData.customAccounts.find(a => String(a.id) === String(acc.id));
                    if (!targetAcc) return;
                    targetAcc.cxcDueDate = '';
                    delete targetAcc.dueDate;
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    updateDashboard();
                    renderReceivablesBreakdown();
                    window.syncNativeLocalNotifications?.();
                    openAccountDetail(acc.id, originType);
                };
            }
        }
    }

    const balEl = document.getElementById('detail-account-balance');
    if (balEl) {
        const scaleIcon = `<svg class="ui-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px; margin-bottom:-2px;"><path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/></svg>`;
        if (isLiabilityCategory(acc.category)) {
            if (document.getElementById('detail-balance-label')) document.getElementById('detail-balance-label').innerText = 'Deuda registrada:';
            if (document.getElementById('reconcile-input-label')) document.getElementById('reconcile-input-label').innerHTML = `${scaleIcon} Ajustar deuda real:`;
            balEl.classList.add('negative');
        } else {
            if (document.getElementById('detail-balance-label')) document.getElementById('detail-balance-label').innerText = String(acc.id).startsWith('CxC_') ? 'Saldo por cobrar:' : 'Saldo registrado:';
            if (document.getElementById('reconcile-input-label')) document.getElementById('reconcile-input-label').innerHTML = `${scaleIcon} Ajustar saldo real:`;
            balEl.classList.remove('negative');
        }
    }

const historyList = document.getElementById('detail-account-history');
    if (historyList) {
        if (!window._lumenEntityMonthEscBound) {
            window._lumenEntityMonthEscBound = true;
            document.addEventListener('keydown', (ev) => {
                if (ev.key !== 'Escape') return;
                const sheetEl = document.getElementById('entity-month-bento-modal');
                if (sheetEl && !sheetEl.classList.contains('hidden')) {
                    ev.stopImmediatePropagation();
                    sheetEl.classList.add('hidden');
                }
            }, true);
        }

        const accIdStr = String(accountId);
        const cleanAccTitle = stripLeadingEmoji(acc.name);
        const isLiabAcc = isLiabilityCategory(acc.category);
        const isCxcDetail = String(acc.id).startsWith('CxC_');
        const isClosedFn = typeof isTxClosed === 'function' ? isTxClosed : ((txObj) => txObj.status !== 'pending');
        const escH = window.escapeHtml || ((s) => String(s ?? ''));

        const getSortKey = (txObj, fallbackIdx) => {
            const n = Number(txObj.id);
            if (Number.isFinite(n) && n > 946684800000) return n;
            if (typeof getTxEffectiveDateObj === 'function') {
                return getTxEffectiveDateObj(txObj, currentDate).getTime();
            }
            return fallbackIdx;
        };

        const accPostBalMap = new Map();
        let runBal = 0;
        (financeData.transactions || [])
            .map((txObj, idx) => ({ txObj, idx }))
            .filter(({ txObj }) =>
                txObj &&
                !txObj.isDeleted &&
                isClosedFn(txObj) &&
                !(txObj.isSharedTrip && txObj.paidBy === 'companion') &&
                (String(txObj.account) === accIdStr || String(txObj.toAccount || '') === accIdStr)
            )
            .sort((a, b) => {
                const diff = getSortKey(a.txObj, a.idx) - getSortKey(b.txObj, b.idx);
                if (diff !== 0) return diff;
                const idDiff = (Number(a.txObj.id) || 0) - (Number(b.txObj.id) || 0);
                return idDiff !== 0 ? idDiff : (a.idx - b.idx);
            })
            .forEach(({ txObj }) => {
                const amt = round2(txObj.amount || 0);
                const fromMatch = String(txObj.account) === accIdStr;
                const toMatch = Boolean(txObj.toAccount && String(txObj.toAccount) === accIdStr);
                if (txObj.type === 'income') {
                    if (fromMatch) runBal = isLiabAcc ? round2(runBal - amt) : round2(runBal + amt);
                } else if (txObj.type === 'expense') {
                    if (fromMatch) runBal = isLiabAcc ? round2(runBal + amt) : round2(runBal - amt);
                } else if (txObj.type === 'transfer') {
                    if (fromMatch) runBal = isLiabAcc ? round2(runBal + amt) : round2(runBal - amt);
                    if (toMatch) runBal = isLiabAcc ? round2(runBal - amt) : round2(runBal + amt);
                }
                accPostBalMap.set(String(txObj.id), runBal);
            });

        const payrollTransfersToAcc = new Set(
                (financeData.transactions || [])
                    .filter(t => t && !t.isDeleted && t.type === 'transfer' && String(t.account) === '__PAYROLL_DEDUCTION__' && String(t.toAccount || '') === accIdStr)
                    .map(t => String(t.id))
            );
            const accTransactions = (financeData.transactions || [])
                .filter(t =>
                    t && !t.isDeleted && (
                        String(t.account) === accIdStr ||
                        String(t.toAccount || '') === accIdStr ||
                        (String(t.account) === '__PAYROLL_DEDUCTION__' && (
                            String(t.targetDebtId || '') === accIdStr ||
                            (t.linkedToTransfer && payrollTransfersToAcc.has(String(t.linkedToTransfer)))
                        ))
                    )
                )
                .sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));

        const renderRows = (visibleTxs) => {
            if (accTransactions.length === 0) {
                historyList.innerHTML = '<li class="history-item"><small style="color:var(--text-muted);">Sin movimientos registrados</small></li>';
                return;
            }
            if (visibleTxs.length === 0) {
                historyList.innerHTML = '<li class="history-item"><small style="color:var(--text-muted);">Sin movimientos en este periodo</small></li>';
                return;
            }

            historyList.innerHTML = '';
            visibleTxs.forEach((t) => {
                const li = document.createElement('li');
                li.className = 'history-item';
                li.onclick = () => {
                    window.returnToAccountDetail = { accountId, originType };
                    forceCloseAllModals();
                    openEditModal(t.id);
                };
                const isPayrollColillaCost = isLiabAcc && String(t.account) === '__PAYROLL_DEDUCTION__' && t.type === 'expense';
                let sign = '', colorClass = '';
                if (isPayrollColillaCost) {
                    sign = '-';
                    colorClass = 'negative';
                } else if (isLiabAcc) {
                    const increasesDebt = t.type === 'expense' || (t.type === 'transfer' && String(t.account) === accIdStr && String(t.toAccount || '') !== accIdStr);
                    if (increasesDebt) { sign = '+'; colorClass = 'negative'; } else { sign = '-'; colorClass = 'positive'; }
                } else {
                    if (t.type === 'income' || (t.type === 'transfer' && String(t.toAccount || '') === accIdStr)) { sign = '+'; colorClass = 'positive'; } else { sign = '-'; colorClass = 'negative'; }
                }

                let metaExtra = isPayrollColillaCost ? ' • Descontado en colilla (no suma a deuda)' : '';
                if (isCxcDetail) {
                    const toObj = t.toAccount ? getAccountObj(t.toAccount) : null;
                    if (typeof isBridgeCreditTx === 'function' && isBridgeCreditTx(t)) {
                        const srcLiab = getAccountObj(t.linkedLiabilityId || t.account);
                        const instCnt = Math.max(1, parseInt(t.installments, 10) || 1);
                        const qText = instCnt > 1 ? ` (${t.paidInstallments || 0}/${instCnt}c)` : ' (1c)';
                        const wText = t.cxcWaiveInterest ? ' • Solo cap.' : '';
                        metaExtra = ` • Cupo/Crédito: ${escH(stripLeadingEmoji(srcLiab.name))}${qText}${wText}`;
                    } else if (typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) {
                        metaExtra = ` • Venta al cobro (${escH(cleanCatName(t.category || 'Otros Ingresos'))})`;
                    } else if (t.type === 'transfer' && String(t.account) === accIdStr && toObj && isLiabilityCategory(toObj.category)) {
                        const intPaid = round2(t.thirdPartyInterestAssumed || 0) > 0
                            ? ` (+${isPrivacyMode ? '****' : escH(formatCompact(t.thirdPartyInterestAssumed))} int.)`
                            : '';
                        metaExtra = ` • Pago directo a ${escH(stripLeadingEmoji(toObj.name))}${intPaid}`;
                    } else if (t.type === 'transfer' && String(t.account) === accIdStr && round2(t.realizedIncomeAmt || 0) > 0) {
                        metaExtra = ` • Ingreso reconocido: ${isPrivacyMode ? '****' : escH(formatCompact(t.realizedIncomeAmt))}`;
                    } else if (t.isCxcWriteOff) {
                        metaExtra = ' • Condonado / Incobrable';
                    }
                }

                let postBalHtml = '';
                if (accPostBalMap.has(String(t.id))) {
                    let postLbl = 'Saldo';
                    let dispPost = round2(accPostBalMap.get(String(t.id)) || 0);
                    if (isLiabAcc) {
                        if (dispPost < -0.005) {
                            postLbl = 'A favor';
                            dispPost = Math.abs(dispPost);
                        } else {
                            postLbl = 'Deuda';
                            dispPost = Math.max(0, dispPost);
                        }
                    } else if (isCxcDetail) {
                        postLbl = 'Por cobrar';
                        dispPost = Math.max(0, dispPost);
                    }
                    postBalHtml = `<div class="history-post-bal"><span class="history-post-bal-part"><span>${escH(postLbl)}</span><span class="privacy-sensitive">${escH(formatMoney(dispPost))}</span></span></div>`;
                }

                const rawDetDesc = stripLeadingEmoji(t.description || '');
                const safeDetDesc = typeof window.maskInlineCurrency === 'function'
                    ? window.maskInlineCurrency(rawDetDesc)
                    : (isPrivacyMode
                        ? rawDetDesc.replace(/([+-]\s*)?(?:(?:COP|USD|EUR|MXN|ARS|CLP|PEN|BRL|GBP|US)\s*\$?|\$)\s*\d[\d.,]*/gi, '$1****')
                        : rawDetDesc);

                li.innerHTML = `<div class="history-info"><strong>${escH(safeDetDesc)}</strong><small>${escH(t.date || '')}${metaExtra}</small>${postBalHtml}</div><div class="history-amount ${colorClass} privacy-sensitive">${sign} ${escH(formatMoney(t.amount))}</div>`;
                historyList.appendChild(li);
            });
        };

        if (typeof window._lumenMountEntityMonthBentoFilter === 'function') {
            window._lumenMountEntityMonthBentoFilter({
                barId: 'detail-account-month-filter',
                anchorEl: historyList,
                stateKey: `acc:${accIdStr}`,
                entityTitle: cleanAccTitle,
                transactions: accTransactions,
                onRenderRows: renderRows
            });
        } else {
            renderRows(accTransactions);
        }
    }

    if (typeof renderCardOrRevolvingExtraSimUI === 'function') {
        renderCardOrRevolvingExtraSimUI(acc, currentBal);
    }

    // Tips en vivo contextuales de Fase 3 en Detalle de Tarjeta / Cuenta (máx. 1 señal)
    const oldCardSlot = document.getElementById('card-detail-live-tips-slot');
    if (oldCardSlot) {
        oldCardSlot.innerHTML = '';
        delete oldCardSlot.dataset.lumiTipsSig;
    }
    const oldAccSlot = document.getElementById('account-detail-live-tips-slot');
    if (oldAccSlot) {
        oldAccSlot.innerHTML = '';
        delete oldAccSlot.dataset.lumiTipsSig;
    }

    if (!window.LumenSecurity?.isVaultLocked?.() && typeof evaluateLiveTips === 'function' && typeof window.renderLiveTipsInto === 'function') {
        if (acc.category === 'credit_card') {
            const stmtOverview = document.getElementById('card-statement-overview');
            const minPayBox = document.getElementById('card-min-payment-box');
            if (stmtOverview) {
                let cardSlot = document.getElementById('card-detail-live-tips-slot');
                if (!cardSlot) {
                    cardSlot = document.createElement('div');
                    cardSlot.id = 'card-detail-live-tips-slot';
                    cardSlot.className = 'lumi-live-tips-stack is-detail-slot';
                    cardSlot.setAttribute('aria-live', 'polite');
                    if (minPayBox && minPayBox.parentElement === stmtOverview) {
                        stmtOverview.insertBefore(cardSlot, minPayBox);
                    } else {
                        stmtOverview.prepend(cardSlot);
                    }
                }
                const cardTips = evaluateLiveTips({
                    scope: 'card_detail',
                    accountId: acc.id,
                    dateObj: currentDate,
                    maxTips: 1
                });
                window.renderLiveTipsInto(cardSlot, cardTips);
            }
        } else if (acc.category === 'asset' && !String(acc.id).startsWith('CxC_') && acc.id !== 'Efectivo') {
            const reconcileBox = document.querySelector('#account-detail-view .reconcile-box');
            if (reconcileBox && reconcileBox.parentElement) {
                let accSlot = document.getElementById('account-detail-live-tips-slot');
                if (!accSlot) {
                    accSlot = document.createElement('div');
                    accSlot.id = 'account-detail-live-tips-slot';
                    accSlot.className = 'lumi-live-tips-stack is-detail-slot';
                    accSlot.setAttribute('aria-live', 'polite');
                    reconcileBox.parentElement.insertBefore(accSlot, reconcileBox);
                }
                const accTips = evaluateLiveTips({
                    scope: 'account_detail',
                    accountId: acc.id,
                    dateObj: currentDate,
                    maxTips: 1
                });
                window.renderLiveTipsInto(accSlot, accTips);
            }
        }
    }
};

const renderCardOrRevolvingExtraSimUI = (acc, currentBal) => {
    const isCard = acc?.category === 'credit_card';
    const isRev = acc?.category === 'debt' && acc?.debtType === 'revolving';
    const hostEl = isCard ? document.getElementById('card-extra-info') : (isRev ? document.getElementById('debt-extra-info') : null);

    document.querySelectorAll('.card-rev-extra-sim-accordion').forEach(el => {
        if (!hostEl || !hostEl.contains(el)) el.classList.add('hidden');
    });

    if (!hostEl || (!isCard && !isRev) || currentBal <= 0 || typeof simulateExtraPaymentCardOrRevolving !== 'function') {
        hostEl?.querySelector('.card-rev-extra-sim-accordion')?.classList.add('hidden');
        return;
    }

    let panel = hostEl.querySelector('.card-rev-extra-sim-accordion');
    if (!panel) {
        panel = document.createElement('details');
        panel.className = 'changelog-accordion card-rev-extra-sim-accordion';
        panel.style.cssText = 'margin-top:12px; margin-bottom:4px; padding:11px 12px; background:var(--card-inner-bg); border:1px solid var(--accent-border);';
        hostEl.appendChild(panel);
    }

    panel.setAttribute('data-min-mode', 'expert');
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('cards_expert')) {
        panel.classList.add('hidden');
        panel.open = false;
        return;
    }

    panel.classList.remove('hidden');
    panel.open = false;

    const p1 = Math.min(currentBal, 100000);
    const p2 = Math.min(currentBal, 300000);
    const p3 = round2(currentBal * 0.5);
    const quickAmounts = Array.from(new Set([p1, p2, p3].filter(v => v >= 10000 && v < currentBal))).slice(0, 3);

    panel.innerHTML = `
        <summary style="font-size:0.75rem; font-weight:800; color:var(--accent); align-items:center;">
            <span style="display:inline-flex; align-items:center; gap:6px;">
                ${renderIcon('trending-up', 14)}
                <span>Simular Abono Extra: ¿Plazo o Cuota?</span>
            </span>
            <span>▾</span>
        </summary>
        <div style="margin-top:10px; padding-top:10px; border-top:1px dashed var(--border-color);">
            <div class="form-group" style="margin-bottom:8px;">
                <label style="font-size:0.625rem;">¿Cuánto capital extra podrías abonar hoy? ($)</label>
                <input type="text" class="money-input crev-sim-extra-input" inputmode="decimal" placeholder="Ej. 300.000">
            </div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">
                ${quickAmounts.map(v => `<button type="button" class="pill-btn crev-sim-preset" data-val="${v}" style="font-size:0.6562rem; padding:4px 9px;">+${formatCompact(v)}</button>`).join('')}
                <button type="button" class="pill-btn crev-sim-preset" data-val="${currentBal}" style="font-size:0.6562rem; padding:4px 9px;">100% (${formatCompact(currentBal)})</button>
            </div>
            <div class="crev-sim-results-slot"></div>
        </div>
    `;

    const inputEl = panel.querySelector('.crev-sim-extra-input');
    const resultsSlot = panel.querySelector('.crev-sim-results-slot');

    const refreshSimResults = () => {
        const extraAmt = parseMoneyInput(inputEl?.value);
        const sim = simulateExtraPaymentCardOrRevolving(acc.id, extraAmt);
        if (!sim.valid || !sim.hasPromptInput) {
            resultsSlot.innerHTML = `
                <div style="font-size:0.6875rem; color:var(--text-muted); padding:6px 2px; line-height:1.4;">
                    Panorama actual sin abonos extra: <b>${sim.basePlan?.months || 0} mes(es)</b> y <b class="${(sim.basePlan?.totalInterest || 0) > 0 ? 'negative' : 'positive'}">${formatMoney(sim.basePlan?.totalInterest || 0)}</b> en intereses futuros estimados.
                </div>
            `;
            return;
        }

        if (sim.isFullPayoff) {
            resultsSlot.innerHTML = `
                <div class="smart-verdict-box good" style="margin-bottom:8px; padding:11px 12px;">
                    <strong class="positive" style="display:block; font-size:0.7812rem; margin-bottom:3px;">Liquidas el 100% de la deuda hoy</strong>
                    <span style="font-size:0.7188rem; color:var(--text-muted);">Ahorras la totalidad de intereses futuros (<b>${formatMoney(sim.basePlan.totalInterest)}</b>) y liberas <b>${formatMoney(sim.basePlan.monthlyQuota)}/mes</b> en tu flujo.</span>
                </div>
                <button type="button" class="btn btn-primary crev-apply-extra-btn" data-strategy="reduce_term" style="width:100%; padding:10px 12px; font-size:0.7812rem;">
                    Ir a registrar pago total (${formatMoney(sim.extra)})
                </button>
            `;
        } else {
            const zeroIntNotice = !sim.hasInterestBearing
                ? `<small style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-bottom:8px;">Tus compras vigentes están al 0% de interés: el abono libera cupo y reduce tiempo o cuota mensual.</small>`
                : '';

            resultsSlot.innerHTML = `
                ${zeroIntNotice}
                <div class="extra-sim-compare-grid">
                    <div class="extra-sim-option-card is-recommended">
                        <span class="extra-sim-tag">Opción A • Reducir Plazo</span>
                        <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-top:3px;">
                            ${sim.termPlan.monthsSaved > 0 ? `-${sim.termPlan.monthsSaved} mes${sim.termPlan.monthsSaved !== 1 ? 'es' : ''}` : `${sim.termPlan.months} mes(es)`}
                        </strong>
                        <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">Terminas en ${sim.termPlan.months}m (antes ${sim.basePlan.months}m)</small>
                        <div style="margin-top:6px; padding-top:6px; border-top:1px dashed var(--border-color); font-size:0.6562rem;">
                            <span style="color:var(--text-muted); display:block;">Ahorro intereses:</span>
                            <b class="positive">${formatMoney(sim.termPlan.interestSaved)}</b>
                        </div>
                        <button type="button" class="mini-action-btn crev-apply-extra-btn" data-strategy="reduce_term" style="width:100%; justify-content:center; margin-top:8px; padding:6px 8px; font-size:0.6562rem; font-weight:800;">
                            Aplicar a Plazo
                        </button>
                    </div>

                    <div class="extra-sim-option-card">
                        <span class="extra-sim-tag neutral">Opción B • Reducir Cuota</span>
                        <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-top:3px;">
                            ${formatCompact(sim.quotaPlan.monthlyQuota)}/m
                        </strong>
                        <small style="display:block; font-size:0.6562rem; color:var(--positive); font-weight:700;">Baja ${formatCompact(sim.quotaPlan.quotaSavedMonthly)}/mes</small>
                        <div style="margin-top:6px; padding-top:6px; border-top:1px dashed var(--border-color); font-size:0.6562rem;">
                            <span style="color:var(--text-muted); display:block;">Ahorro intereses:</span>
                            <b class="positive">${formatMoney(sim.quotaPlan.interestSaved)}</b>
                        </div>
                        <button type="button" class="mini-action-btn crev-apply-extra-btn" data-strategy="reduce_quota" style="width:100%; justify-content:center; margin-top:8px; padding:6px 8px; font-size:0.6562rem; font-weight:800; color:var(--text-main);">
                            Aplicar a Cuota
                        </button>
                    </div>
                </div>
            `;
        }

        resultsSlot.querySelectorAll('.crev-apply-extra-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const chosenStrategy = btn.getAttribute('data-strategy') || 'reduce_term';
                window.returnToAccountDetail = { accountId: acc.id, originType: lastAccountViewOrigin || (isCard ? 'credit_card' : 'debt') };
                if (typeof forceCloseAllModals === 'function') forceCloseAllModals();
                else document.getElementById('accounts-modal')?.classList.add('hidden');
                openOmniModal({
                    type: 'transfer',
                    title: `Abono extra a ${stripLeadingEmoji(acc.name)}`,
                    account: getDefaultAccountId(true),
                    toAccount: acc.id,
                    amount: sim.extra,
                    description: `Abono extra capital (${chosenStrategy === 'reduce_quota' ? 'Reducir cuota' : 'Reducir plazo'}) - ${stripLeadingEmoji(acc.name)}`,
                    lockType: true,
                    hideRecurrence: true
                });

                const payModeSel = document.getElementById('transfer-payment-mode');
                const stratSel = document.getElementById('transfer-extra-strategy');
                if (payModeSel) {
                    payModeSel.value = sim.isFullPayoff ? 'full_payoff' : 'extraordinary';
                    payModeSel.dispatchEvent(new Event('change', { bubbles: true }));
                }
                if (stratSel) {
                    stratSel.value = chosenStrategy;
                    stratSel.dispatchEvent(new Event('change', { bubbles: true }));
                }

                if (Array.isArray(sim.preselectedTxIds) && sim.preselectedTxIds.length > 0) {
                    const targetSet = new Set(sim.preselectedTxIds.map(String));
                    document.querySelectorAll('#transfer-pending-items-list .transfer-alloc-check').forEach(chk => {
                        chk.checked = targetSet.has(String(chk.value));
                    });
                    if (typeof updateTransferAllocationUI === 'function') {
                        updateTransferAllocationUI({ preserveSelection: true, keepProvidedAmount: true });
                    }
                }
                const amtInp = document.getElementById('amount');
                if (amtInp) {
                    amtInp.value = formatNumberInput(sim.extra);
                    amtInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            });
        });
    };

    inputEl?.addEventListener('input', refreshSimResults);
    panel.querySelectorAll('.crev-sim-preset').forEach(chip => {
        chip.addEventListener('click', () => {
            const val = parseFloat(chip.getAttribute('data-val')) || 0;
            if (inputEl && val > 0) {
                inputEl.value = formatNumberInput(val);
                refreshSimResults();
            }
        });
    });

    refreshSimResults();
};

document.getElementById('toggle-default-account-btn')?.addEventListener('click', () => {
    const accountId = document.getElementById('reconcile-account-id')?.value;
    if (!accountId) return;

    const currentAcc = financeData.customAccounts.find(a => a.id === accountId);
    const otherDefault = financeData.customAccounts.find(a => a.isDefault && a.id !== accountId);

    if (currentAcc && !currentAcc.isDefault && otherDefault) {
        const noticeEl = document.getElementById('default-account-lock-notice');
        if (noticeEl) {
            noticeEl.innerHTML = `
                <div style="display:flex; align-items:flex-start; gap:8px;">
                    <span style="color:#d97706; display:inline-flex; margin-top:1px; flex-shrink:0;">${renderIcon('lock', 15)}</span>
                    <div>
                        <strong style="display:block; color:#d97706; margin-bottom:2px;">"${(window.escapeHtml || ((s) => String(s ?? '')))(stripLeadingEmoji(otherDefault.name))}" ya es predeterminada</strong>
                        <span style="color:var(--text-muted);">Ingresa primero a esa cuenta o tarjeta y retira su estrella de predeterminada antes de elegir una nueva.</span>
                    </div>
                </div>
            `;
            noticeEl.classList.remove('hidden', 'shake');
            void noticeEl.offsetWidth;
            noticeEl.classList.add('shake');
        }
        return;
    }

    setDefaultAccount(accountId, true);
    renderAccountSelects(); updateDashboard(); openAccountDetail(accountId, lastAccountViewOrigin);
});

document.getElementById('account-show-when-zero')?.addEventListener('change', (e) => {
    const accountId = document.getElementById('reconcile-account-id')?.value;
    const acc = financeData.customAccounts.find(a => String(a.id) === String(accountId));
    if (!acc) return;
    acc.showWhenZero = !!e.target.checked;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    updateDashboard();
});

document.getElementById('edit-card-settings-btn')?.addEventListener('click', () => {
    const editForm = document.getElementById('edit-card-form');
    const overviewBox = document.getElementById('card-statement-overview');
    const btn = document.getElementById('edit-card-settings-btn');
    if (!editForm) return;
    const willOpen = editForm.classList.contains('hidden');
    if (willOpen) {
        const accountId = document.getElementById('reconcile-account-id')?.value;
        const acc = financeData.customAccounts.find(a => a.id === accountId);
        const qInp = document.getElementById('edit-card-initial-quota');
        if (acc && qInp && round2(acc.initialDebtQuota || 0) > 0 && round2(acc.initialDebtQuota || 0) <= 120 && round2(currentBalances[acc.id] || 0) >= 5000) {
            qInp.value = '';
        }
    }
    editForm.classList.toggle('hidden', !willOpen);
    overviewBox?.classList.toggle('hidden', willOpen);
    if (btn) {
        btn.style.background = willOpen ? 'var(--accent-soft)' : '';
        btn.style.borderColor = willOpen ? 'var(--accent)' : '';
    }
});

document.getElementById('edit-card-has-mgmt-fee')?.addEventListener('change', (e) => {
    document.getElementById('edit-card-mgmt-fields')?.classList.toggle('hidden', !e.target.checked);
    if (e.target.checked) {
        populateCardWaiverAccountSelects();
        syncCardWaiverFieldsVisibility('edit');
    }
});
document.getElementById('edit-card-has-insurance')?.addEventListener('change', (e) => { document.getElementById('edit-card-insurance-fields')?.classList.toggle('hidden', !e.target.checked); });
document.getElementById('edit-card-has-advance-fee')?.addEventListener('change', (e) => { document.getElementById('edit-card-advance-fields')?.classList.toggle('hidden', !e.target.checked); });

document.getElementById('edit-card-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const accountId = document.getElementById('reconcile-account-id').value, acc = financeData.customAccounts.find(a => a.id === accountId);
    if (!acc) return;
    const hasMgmtFee = !!document.getElementById('edit-card-has-mgmt-fee')?.checked;
    const hasInsurance = !!document.getElementById('edit-card-has-insurance')?.checked;
    const hasAdvanceFee = !!document.getElementById('edit-card-has-advance-fee')?.checked;

    const newLimit = parseMoneyInput(document.getElementById('edit-card-limit').value);
    const newInitTerm = Math.max(1, parseInt(document.getElementById('edit-card-initial-term')?.value, 10) || 12);
    const newInitQuota = parseMoneyInput(document.getElementById('edit-card-initial-quota')?.value);
    const newRate = parseMoneyInput(document.getElementById('edit-card-rate').value);
    const newRateType = document.getElementById('edit-card-rate-type').value;

    const cardBalNow = Math.max(0, round2(currentBalances[acc.id] || 0));
    const pendingCapNow = typeof getPendingCardPurchases === 'function'
        ? round2(getPendingCardPurchases(acc.id).reduce((s, p) => s + (p.remCapital || 0), 0))
        : 0;
    const unallocNow = Math.max(0, round2(cardBalNow - pendingCapNow));

    if ((unallocNow >= 5000 || newLimit >= 5000) && newInitQuota > 0 && newInitQuota <= 120) {
        alert(`En "Cuota en Pesos ($/mes)" escribiste ${newInitQuota}, que corresponde a un número de meses y no a un valor en pesos.\n\nEscribe ${newInitQuota} en "Plazo Deuda Inicial (meses)" y deja la casilla de cuota vacía.`);
        return;
    }
    if (unallocNow >= 5000 && newInitQuota > 120 && newRate > 0 && typeof calculateAmortization === 'function') {
        const testAmort = calculateAmortization(unallocNow, newInitTerm, newRate, newRateType);
        const minInterestMonth = round2(unallocNow * testAmort.monthlyRate);
        if (newInitQuota <= minInterestMonth) {
            alert(`La cuota base ingresada (${formatMoney(newInitQuota)}) no alcanza a cubrir los intereses mensuales del saldo inicial (${formatMoney(minInterestMonth)}), por lo que abonaría $ 0 a capital.\n\nIngresa un valor mayor o déjala vacía para calcularla según el plazo (${formatMoney(testAmort.payment)}/mes).`);
            return;
        }
    }

    acc.creditLimit = newLimit;
    acc.initialDebtTerm = newInitTerm;
    acc.initialDebtQuota = newInitQuota;
    acc.cutoffDay = parseInt(document.getElementById('edit-card-cutoff').value, 10) || 15;
    acc.paymentDay = parseInt(document.getElementById('edit-card-payment').value, 10) || 30;
    acc.rate = parseMoneyInput(document.getElementById('edit-card-rate').value);
    acc.rateType = document.getElementById('edit-card-rate-type').value;
    acc.zeroInterestMax = parseInt(document.getElementById('edit-card-zero-interest-max').value, 10) || 0;
    const editWaiverType = document.getElementById('edit-card-mgmt-waiver-type')?.value || 'spend';
    if (hasMgmtFee && editWaiverType === 'account_income') {
        const selConvAcc = document.getElementById('edit-card-mgmt-waiver-account')?.value || '';
        const selConvAmt = parseMoneyInput(document.getElementById('edit-card-mgmt-waiver-income')?.value);
        if (!selConvAcc || selConvAmt <= 0) {
            alert('Selecciona la cuenta del convenio e ingresa el monto mínimo en el corte (o elige "Por convenio fijo / alianza activa" si no exige monto mínimo).');
            return;
        }
    }
    acc.hasMgmtFee = hasMgmtFee;
    acc.mgmtFee = hasMgmtFee ? parseMoneyInput(document.getElementById('edit-card-mgmt-fee')?.value) : 0;
    acc.mgmtFeeRule = document.getElementById('edit-card-mgmt-rule')?.value || 'balance_or_use';
    acc.mgmtFeeWaiverType = editWaiverType;
    acc.mgmtFeeWaiverSpend = hasMgmtFee && (editWaiverType === 'spend' || editWaiverType === 'either') ? parseMoneyInput(document.getElementById('edit-card-mgmt-waiver')?.value) : 0;
    acc.mgmtFeeWaiverAccountId = hasMgmtFee && (editWaiverType === 'account_income' || editWaiverType === 'either') ? (document.getElementById('edit-card-mgmt-waiver-account')?.value || '') : '';
    acc.mgmtFeeWaiverIncome = hasMgmtFee && (editWaiverType === 'account_income' || editWaiverType === 'either') ? parseMoneyInput(document.getElementById('edit-card-mgmt-waiver-income')?.value) : 0;
    acc.hasInsurance = hasInsurance;
    acc.insurancePerMillion = hasInsurance ? parseMoneyInput(document.getElementById('edit-card-insurance-rate')?.value) : 0;
    acc.insuranceRule = document.getElementById('edit-card-insurance-rule')?.value || 'per_million_min1';
    acc.hasAdvanceFee = hasAdvanceFee;
    acc.advanceFee = hasAdvanceFee ? parseMoneyInput(document.getElementById('edit-card-advance-fee')?.value) : 0;
    const editAmortVal = document.getElementById('edit-card-amort-method')?.value || 'global';
    acc.amortizationMethod = (editAmortVal === 'german' || editAmortVal === 'french') ? editAmortVal : null;
    acc.notifRule = document.getElementById('edit-card-notif-rule')?.value || 'default';
    const rawCardExp = String(document.getElementById('edit-card-expiry')?.value || '').trim();
    const expMatch = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(rawCardExp);
    if (expMatch && Number(expMatch[1]) >= 1 && Number(expMatch[1]) <= 12) {
        acc.expiryMMYY = `${String(Number(expMatch[1])).padStart(2, '0')}/${String(expMatch[2]).slice(-2)}`;
    } else if (!rawCardExp) {
        delete acc.expiryMMYY;
    }
    const rawCardGrp = document.getElementById('edit-card-institution-group')?.value || '';
    const cleanCardGrp = typeof normalizeInstitutionGroup === 'function' ? normalizeInstitutionGroup(rawCardGrp) : rawCardGrp.trim().slice(0, 42);
    if (cleanCardGrp) acc.institutionGroup = cleanCardGrp;
    else delete acc.institutionGroup;

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false; updateDashboard(); openAccountDetail(accountId, lastAccountViewOrigin);
});

document.getElementById('btn-revolving-new-purchase')?.addEventListener('click', () => {
    const revForm = document.getElementById('revolving-new-purchase-form');
    if (!revForm) return;
    revForm.classList.toggle('hidden');
    if (!revForm.classList.contains('hidden')) {
        const accountId = document.getElementById('reconcile-account-id')?.value;
        const acc = financeData.customAccounts.find(a => a.id === accountId);
        if (acc) {
            if (document.getElementById('rev-purch-rate')) document.getElementById('rev-purch-rate').value = acc.debtRate ? formatNumberInput(acc.debtRate) : '';
            if (document.getElementById('rev-purch-rate-type')) document.getElementById('rev-purch-rate-type').value = acc.debtRateType || 'annual';
        }
    }
});

document.getElementById('revolving-new-purchase-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const accountId = document.getElementById('reconcile-account-id')?.value;
    const acc = financeData.customAccounts.find(a => a.id === accountId);
    if (!acc) return;

    const rawName = document.getElementById('rev-purch-name').value.trim();
    const rawOriginal = parseMoneyInput(document.getElementById('rev-purch-original').value);
    const fianzaVal = parseMoneyInput(document.getElementById('rev-purch-fianza')?.value);
    const fianzaType = document.getElementById('rev-purch-fianza-type')?.value || 'pct';
    const fianzaIva = !!document.getElementById('rev-purch-fianza-iva')?.checked;
    const fianzaAmt = typeof calculateFianzaAmount === 'function'
        ? calculateFianzaAmount(rawOriginal, fianzaVal, fianzaType, fianzaIva)
        : (fianzaVal > 0 ? (fianzaType === 'pct' ? round2(rawOriginal * (fianzaVal / 100)) : fianzaVal) : 0);
    const totalQuotes = Math.max(1, parseInt(document.getElementById('rev-purch-total-quotes').value, 10) || 1);
    const paidQuotes = Math.max(0, parseInt(document.getElementById('rev-purch-paid-quotes').value, 10) || 0);
    const usePerInstFianza = acc.debtType === 'revolving'
        && (window.LumenCalc?.resolveRevolvingFianzaMode ? window.LumenCalc.resolveRevolvingFianzaMode(acc) === 'per_installment' : true);
    const fianzaPerQuota = (usePerInstFianza && fianzaAmt > 0) ? round2(fianzaAmt / totalQuotes) : 0;
    const original = usePerInstFianza ? rawOriginal : round2(rawOriginal + fianzaAmt);
    const name = fianzaAmt > 0
        ? `${rawName} (+Fianza ${usePerInstFianza ? `${formatCompact(fianzaPerQuota)}/c` : formatCompact(fianzaAmt)})`
        : rawName;
    const currentStr = document.getElementById('rev-purch-current').value;
    const current = currentStr ? parseMoneyInput(currentStr) : original;
    const rate = parseMoneyInput(document.getElementById('rev-purch-rate').value);
    const rateType = document.getElementById('rev-purch-rate-type').value;
    const isNewExpense = !!document.getElementById('rev-purch-is-new-expense')?.checked;

    const amort = calculateAmortization(original, totalQuotes, rate, rateType);
    const customQuota = parseMoneyInput(document.getElementById('rev-purch-monthly-payment').value);
    const monthlyQuota = customQuota > 0 ? customQuota : round2(amort.payment + fianzaPerQuota);

    const remSchedule = amort.schedule.slice(paidQuotes);
    const rawRemCapital = round2(remSchedule.reduce((s, r) => s + r.principal, 0));
    const extraPrincipalPaid = current < rawRemCapital ? round2(rawRemCapital - current) : 0;

    if (acc.debtType === 'fixed' && !round2(acc.debtMonthlyPayment || 0) && round2(acc.debtOriginal || 0) > 0 && (acc.debtTotalQuotes || 0) > 0) {
        acc.debtMonthlyPayment = calculateAmortization(
            round2(acc.debtOriginal),
            acc.debtTotalQuotes,
            acc.debtRate || 0,
            acc.debtRateType || 'monthly'
        ).payment;
    }

    acc.debtOriginal = round2((acc.debtOriginal || 0) + original);

    const comprasCat = financeData.categories.expense.find(c => normalizeCategoryName(stripLeadingEmoji(c.name)) === normalizeCategoryName('Compras'));
    const comprasCatName = comprasCat ? comprasCat.name : (financeData.categories.expense[0]?.name || 'Compras');

    const now = new Date();
    financeData.transactions.push({
        id: now.getTime() + Math.floor(Math.random() * 500),
        monthId: getMonthId(now),
        type: 'expense',
        status: 'closed',
        account: accountId,
        category: comprasCatName,
        subcategory: 'General',
        description: name,
        amount: original,
        ...(fianzaAmt > 0 ? {
            basePurchaseAmount: rawOriginal,
            fianzaAmount: fianzaAmt,
            fianzaRate: fianzaVal,
            fianzaType,
            fianzaHasIva: fianzaIva,
            fianzaMode: usePerInstFianza ? 'per_installment' : 'capitalize',
            ...(fianzaPerQuota > 0 ? { fianzaPerQuota } : {})
        } : {}),
        date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
        isAdjustment: !isNewExpense,
        installments: totalQuotes,
        paidInstallments: paidQuotes,
        rate,
        rateType,
        zeroInterest: rate === 0,
        monthlyQuota,
        totalWithInterest: amort.totalWithInterest,
        extraPrincipalPaid
    });

    if (current > rawRemCapital) {
        const diff = round2(current - rawRemCapital);
        financeData.transactions.push({
            id: now.getTime() + 600 + Math.floor(Math.random() * 500),
            monthId: getMonthId(now),
            type: 'expense',
            status: 'closed',
            account: accountId,
            description: `Ajuste Capital (${name})`,
            amount: diff,
            date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
            isAdjustment: true
        });
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('revolving-new-purchase-form').reset();
    document.getElementById('revolving-new-purchase-form').classList.add('hidden');
    hasUnsavedChanges = false;
    updateDashboard();
    openAccountDetail(accountId, lastAccountViewOrigin);
});

document.getElementById('edit-debt-settings-btn')?.addEventListener('click', () => { document.getElementById('edit-debt-form')?.classList.toggle('hidden'); document.getElementById('pay-installment-box')?.classList.add('hidden'); document.getElementById('amortization-panel')?.classList.add('hidden'); });
document.getElementById('open-pay-installment-btn')?.addEventListener('click', (ev) => {
    ev?.preventDefault?.();
    document.getElementById('pay-installment-box')?.classList.add('hidden');
    document.getElementById('edit-debt-form')?.classList.add('hidden');
    document.getElementById('amortization-panel')?.classList.add('hidden');
    const accountId = document.getElementById('reconcile-account-id')?.value;
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
    if (!acc || typeof window.openOmniModal !== 'function') return;
    const cleanDebtTitle = stripLeadingEmoji(acc.name);
    window.returnToAccountDetail = { accountId: acc.id, originType: lastAccountViewOrigin || 'debt' };
    if (typeof forceCloseAllModals === 'function') forceCloseAllModals();
    else document.getElementById('accounts-modal')?.classList.add('hidden');
    const originAcc = acc.payrollDeduction ? '__PAYROLL_DEDUCTION__' : getDefaultAccountId(true);
    window.openOmniModal({
        type: 'transfer',
        title: `Pagar cuota \u00B7 ${cleanDebtTitle}`,
        account: originAcc,
        toAccount: acc.id,
        amount: '',
        description: `Pago cuota ${cleanDebtTitle}`,
        lockType: true,
        hideRecurrence: true,
        autoSelectBilled: true,
        autoExpandAlloc: true
    });
});
document.getElementById('toggle-amortization-btn')?.addEventListener('click', () => { document.getElementById('amortization-panel')?.classList.toggle('hidden'); document.getElementById('edit-debt-form')?.classList.add('hidden'); document.getElementById('pay-installment-box')?.classList.add('hidden'); });

document.getElementById('sim-extra-payment')?.addEventListener('input', (e) => {
    const accId = document.getElementById('reconcile-account-id').value;
    const acc = financeData.customAccounts.find(a => a.id === accId);
    if (!acc || acc.category !== 'debt' || acc.debtType === 'revolving') return;
    const extra = parseMoneyInput(e.target.value);
    const currentBal = round2(currentBalances[accId] || 0);
    const rate = typeof parseRateInput === 'function' ? parseRateInput(acc.debtRate || 0) : (acc.debtRate || 0);
    const rateType = acc.debtRateType || 'monthly';
    const totalQuotes = acc.debtTotalQuotes || 1;
    const paidQuotes = acc.debtPaidQuotes || 0;
    const remQuotes = Math.max(1, totalQuotes - paidQuotes);

    const origAmort = calculateAmortization(round2(acc.debtOriginal || currentBal), totalQuotes, rate, rateType);
    const fixedFeeM = typeof resolveDebtMonthlyFixedFees === 'function'
        ? round2(resolveDebtMonthlyFixedFees(acc, origAmort.payment).fixedFees || 0)
        : 0;
    const standardAmort = calculateAmortization(currentBal, remQuotes, rate, rateType);
    const configuredTotalQ = round2(acc.debtMonthlyPayment || 0) > 0
        ? round2(acc.debtMonthlyPayment)
        : round2(standardAmort.payment + fixedFeeM);
    const pureServiceQ = Math.max(standardAmort.payment, Math.max(0, round2(configuredTotalQ - fixedFeeM)));

    const tbody = document.getElementById('amortization-table-body');
    const resLab = document.getElementById('sim-savings-result');

    const renderTable = (scheduleArr, feePerRow = fixedFeeM) => {
        let h = '';
        let baseDate = new Date();
        scheduleArr.forEach(row => {
            baseDate.setMonth(baseDate.getMonth() + 1);
            const mLabel = `${getShortMonthLabel(baseDate)} ${String(baseDate.getFullYear()).slice(-2)}`;
            h += `<tr><td>${mLabel}</td><td>${formatMoney(round2(row.payment + feePerRow))}</td><td class="positive">${formatMoney(row.principal)}</td><td class="negative">${formatMoney(row.interest)}</td><td>${formatMoney(row.balance)}</td></tr>`;
        });
        return h;
    };

    if (extra <= 0) {
        if (resLab) resLab.innerHTML = '';
        if (tbody) tbody.innerHTML = renderTable(standardAmort.schedule);
        return;
    }

    if (rate <= 0) {
        if (resLab) resLab.innerHTML = `<span style="color:var(--text-muted);">Tasa 0% - Abonar a capital no genera ahorro en intereses.</span>`;
        if (tbody) {
            const newBal = Math.max(0, currentBal - extra);
            const simpleAmort = calculateAmortization(newBal, remQuotes, 0, rateType);
            tbody.innerHTML = renderTable(simpleAmort.schedule);
        }
        return;
    }

    const newBal = Math.max(0, currentBal - extra);
    let mRate = rate / 100;
    if (rateType === 'annual') mRate = Math.pow(1 + mRate, 1 / 12) - 1;

    let simBal = newBal;
    let newInterest = 0;
    let newMonths = 0;
    const newSchedule = [];

    while (simBal > 0 && newMonths < 360) {
        newMonths++;
        let int = simBal * mRate;
        newInterest += int;
        let p = Math.min(simBal, Math.max(0, pureServiceQ - int));
        if (p <= 0 && int >= pureServiceQ) break;
        simBal = Math.max(0, simBal - p);
        newSchedule.push({ payment: round2(p + int), principal: round2(p), interest: round2(int), balance: round2(simBal) });
    }

    if (simBal === 0 && newMonths <= remQuotes) {
        const savedMonths = Math.max(0, remQuotes - newMonths);
        const savedInt = Math.max(0, round2(standardAmort.totalInterest - newInterest));
        const savedFees = round2(savedMonths * fixedFeeM);
        const totalSaved = round2(savedInt + savedFees);
        const feeNote = savedFees > 0 ? ` (incl. ${formatCompact(savedFees)} en seguros)` : '';
        if (resLab) resLab.innerHTML = `<span style="display:inline-flex; align-items:center; gap:5px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg> Ahorras ${formatMoney(totalSaved)}${feeNote} y terminas ${savedMonths} meses antes.</span>`;
        if (tbody) tbody.innerHTML = renderTable(newSchedule);
    } else {
        const newAmort = calculateAmortization(newBal, remQuotes, rate, rateType);
        const savedInt = Math.max(0, round2(standardAmort.totalInterest - newAmort.totalInterest));
        if (resLab) resLab.innerHTML = `<span style="display:inline-flex; align-items:center; gap:5px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg> Ahorras ${formatMoney(savedInt)} bajando tu cuota.</span>`;
    if (tbody) tbody.innerHTML = renderTable(newAmort.schedule);
}
});

// Sincronizar Plan/Amortización de Detalle de Préstamo al formato de tarjetas de Plan de Salida
(() => {
    if (window._lumenDebtAmortCardsInit) return;
    window._lumenDebtAmortCardsInit = true;

    const syncDebtAmortizationCards = () => {
        const panel = document.getElementById('amortization-panel');
        const tbody = document.getElementById('amortization-table-body');
        if (!panel || !tbody) return;

        let legacyWrap = tbody.closest('table') || tbody;
        while (legacyWrap && legacyWrap.parentElement && legacyWrap.parentElement !== panel) {
            legacyWrap = legacyWrap.parentElement;
        }
        if (legacyWrap && legacyWrap !== panel) {
            legacyWrap.classList.add('lumen-amort-legacy-hidden');
        }

        let cardsList = document.getElementById('amortization-cards-list');
        if (!cardsList) {
            cardsList = document.createElement('div');
            cardsList.id = 'amortization-cards-list';
            cardsList.className = 'lumen-amort-list';
        }
        if (cardsList.parentElement !== panel) {
            if (legacyWrap && legacyWrap.parentElement === panel) {
                legacyWrap.insertAdjacentElement('afterend', cardsList);
            } else {
                panel.appendChild(cardsList);
            }
        }

        const rows = Array.from(tbody.querySelectorAll('tr'));
        if (rows.length === 0) {
            cardsList.innerHTML = '';
            return;
        }

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const fmtCell = (rawTxt) => {
            const clean = String(rawTxt || '').trim();
            if (!clean || clean.includes('*')) return esc(clean);
            const num = typeof parseMoneyInput === 'function' ? parseMoneyInput(clean) : NaN;
            return Number.isFinite(num) && typeof formatMoneyHtml === 'function'
                ? formatMoneyHtml(num)
                : esc(clean);
        };

        const totalRows = rows.length;
        cardsList.innerHTML = rows.map((tr, idx) => {
            const tds = tr.querySelectorAll('td');
            if (tds.length < 5) return '';
            const mLbl = esc((tds[0].textContent || '').trim() || `#${idx + 1}`);
            const payHtml = fmtCell(tds[1].textContent);
            const capHtml = fmtCell(tds[2].textContent);
            const intHtml = fmtCell(tds[3].textContent);
            const balHtml = fmtCell(tds[4].textContent);
            return `
                <article class="lumen-amort-card">
                    <div class="lumen-amort-top">
                        <div class="lumen-amort-left">
                            <span class="lumen-amort-pill">${mLbl}</span>
                            <strong class="lumen-amort-title">Cuota ${idx + 1} de ${totalRows}</strong>
                        </div>
                        <div class="lumen-amort-pay">
                            <small>Pago Tot.</small>
                            <strong class="privacy-sensitive">${payHtml}</strong>
                        </div>
                    </div>
                    <div class="lumen-amort-grid">
                        <div class="lumen-amort-cell">
                            <small>Capital</small>
                            <strong class="positive privacy-sensitive">${capHtml}</strong>
                        </div>
                        <div class="lumen-amort-cell is-center">
                            <small>Interés</small>
                            <strong class="negative privacy-sensitive">${intHtml}</strong>
                        </div>
                        <div class="lumen-amort-cell is-right">
                            <small>Saldo</small>
                            <strong class="is-accent privacy-sensitive">${balHtml}</strong>
                        </div>
                    </div>
                </article>
            `;
        }).join('');
    };

    const initObs = () => {
        const tbody = document.getElementById('amortization-table-body');
        if (!tbody) return;
        new MutationObserver(() => requestAnimationFrame(syncDebtAmortizationCards))
            .observe(tbody, { childList: true, subtree: true });
        syncDebtAmortizationCards();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initObs, { once: true });
    } else {
        initObs();
    }
})();

const DEBT_NOTIF_OPTIONS_HTML = `
    <option value="default">Automático (según Perfil)</option>
    <option value="10,5,1,0">10, 5, 1d antes y el día</option>
    <option value="7,3,1,0">7, 3, 1d antes y el día</option>
    <option value="5,2,0">5, 2d antes y el día</option>
    <option value="3,1,0">3, 1d antes y el día</option>
    <option value="1,0">1d antes y el día</option>
    <option value="0">Solo el día de pago</option>
    <option value="off">No notificar este crédito</option>
`;

const ensureDebtBillingCycleInputs = () => {
    const newPayrollRow = document.getElementById('new-debt-payroll')?.closest('.switch-row');
    if (newPayrollRow && !document.getElementById('new-debt-billing-cycle-row')) {
        const group = document.createElement('div');
        group.id = 'new-debt-billing-cycle-row';
        group.className = 'form-row';
        group.innerHTML = `
            <div class="form-group">
                <label>Día de Corte (Opc.)</label>
                <input type="number" id="new-debt-cycle-cut-day" min="1" max="31" placeholder="Ej. 15">
            </div>
            <div class="form-group">
                <label>Notificarme antes</label>
                <select id="new-debt-notif-rule">${DEBT_NOTIF_OPTIONS_HTML}</select>
            </div>
        `;
        newPayrollRow.insertAdjacentElement('beforebegin', group);
    }

    const editPayrollRow = document.getElementById('edit-debt-payroll')?.closest('.switch-row');
    if (editPayrollRow && !document.getElementById('edit-debt-billing-cycle-row')) {
        const row = document.createElement('div');
        row.id = 'edit-debt-billing-cycle-row';
        row.innerHTML = `
            <div class="form-row">
                <div class="form-group">
                    <label>Día de Corte (Opc.)</label>
                    <input type="number" id="edit-debt-cycle-cut-day" min="1" max="31" placeholder="Sin corte">
                </div>
                <div class="form-group">
                    <label>Día Límite de Pago</label>
                    <input type="number" id="edit-debt-cycle-pay-day" min="1" max="31" placeholder="Ej. 5">
                </div>
            </div>
            <div class="form-group" data-min-mode="intermediate">
                <label for="edit-debt-notif-rule">Notificarme antes</label>
                <select id="edit-debt-notif-rule">${DEBT_NOTIF_OPTIONS_HTML}</select>
            </div>
        `;
        editPayrollRow.insertAdjacentElement('beforebegin', row);
    }
};
ensureDebtBillingCycleInputs();

const syncEditDebtCycleFields = () => {
    ensureDebtBillingCycleInputs();
    const accountId = document.getElementById('reconcile-account-id')?.value;
    const acc = financeData.customAccounts.find(a => a.id === accountId);
    if (acc && acc.category === 'debt') {
        const cutEl = document.getElementById('edit-debt-cycle-cut-day');
        const payEl = document.getElementById('edit-debt-cycle-pay-day');
        const notifEl = document.getElementById('edit-debt-notif-rule');
        if (cutEl) cutEl.value = acc.cutoffDay ? String(acc.cutoffDay) : '';
        if (payEl) payEl.value = acc.paymentDay ? String(acc.paymentDay) : '';
        if (notifEl) notifEl.value = acc.notifRule || 'default';
    }
};

const syncEditDebtVisibilityState = () => {
    const editForm = document.getElementById('edit-debt-form');
    const editBtn = document.getElementById('edit-debt-settings-btn');
    const debtExtra = document.getElementById('debt-extra-info');
    if (!editForm) return;

    const isOpen = !editForm.classList.contains('hidden');

    if (editBtn) {
        editBtn.style.background = isOpen ? 'var(--accent-soft)' : '';
        editBtn.style.borderColor = isOpen ? 'var(--accent)' : '';
        editBtn.style.color = isOpen ? 'var(--accent)' : '';
    }

    if (debtExtra) {
        const revBtn = debtExtra.querySelector('#btn-revolving-new-purchase');
        let revAnchor = revBtn;
        while (revAnchor && revAnchor.parentElement && revAnchor.parentElement !== debtExtra) {
            revAnchor = revAnchor.parentElement;
        }

        if (revAnchor && editForm.parentElement === debtExtra && editForm.nextElementSibling !== revAnchor) {
            debtExtra.insertBefore(editForm, revAnchor);
        }

        if (isOpen && revAnchor) {
            document.getElementById('revolving-new-purchase-form')?.classList.add('hidden');
            let cursor = revAnchor;
            while (cursor) {
                if (cursor !== editForm && cursor.id !== 'pay-installment-box' && cursor.id !== 'amortization-panel') {
                    cursor.style.display = 'none';
                    cursor.dataset.hiddenByDebtEdit = '1';
                }
                cursor = cursor.nextElementSibling;
            }
        } else {
            debtExtra.querySelectorAll('[data-hidden-by-debt-edit="1"]').forEach(el => {
                el.style.display = '';
                delete el.dataset.hiddenByDebtEdit;
            });
        }
    }

    if (isOpen) {
        syncEditDebtCycleFields();
        setTimeout(() => editForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 35);
    }
};

document.getElementById('edit-debt-settings-btn')?.addEventListener('click', () => {
    setTimeout(syncEditDebtVisibilityState, 0);
});
const editDebtFormObsEl = document.getElementById('edit-debt-form');
if (editDebtFormObsEl) {
    new MutationObserver(syncEditDebtVisibilityState).observe(editDebtFormObsEl, {
        attributes: true,
        attributeFilter: ['class']
    });
}

document.getElementById('edit-debt-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const accountId = document.getElementById('reconcile-account-id').value;
    const acc = financeData.customAccounts.find(a => a.id === accountId);
    if (!acc) return;
    acc.debtType = document.getElementById('edit-debt-type').value;
    acc.hasCreditLimit = acc.debtType === 'revolving' && !!document.getElementById('edit-debt-has-limit')?.checked;
    acc.creditLimit = acc.hasCreditLimit ? parseMoneyInput(document.getElementById('edit-debt-credit-limit')?.value) : 0;
    acc.debtOriginal = parseMoneyInput(document.getElementById('edit-debt-original').value);
    acc.debtTotalQuotes = parseInt(document.getElementById('edit-debt-total-quotes').value, 10) || 1;
    acc.debtPaidQuotes = Math.max(0, round2(parseFloat(String(document.getElementById('edit-debt-paid-quotes').value || '0').replace(',', '.')) || 0));
    acc.debtRate = typeof parseRateInput === 'function'
        ? parseRateInput(document.getElementById('edit-debt-rate').value)
        : parseMoneyInput(document.getElementById('edit-debt-rate').value);
    acc.debtRateType = document.getElementById('edit-debt-rate-type').value;
    acc.debtMonthlyPayment = parseMoneyInput(document.getElementById('edit-debt-monthly-payment').value);
    const rawEditFeesStr = String(document.getElementById('edit-debt-fixed-fees')?.value || '').trim();
    if (acc.debtType === 'fixed' && rawEditFeesStr !== '') {
        acc.debtMonthlyFixedFees = Math.max(0, parseMoneyInput(rawEditFeesStr));
    } else {
        delete acc.debtMonthlyFixedFees;
    }
    acc.payrollDeduction = !!document.getElementById('edit-debt-payroll').checked;
    const rawCut = parseInt(document.getElementById('edit-debt-cycle-cut-day')?.value, 10);
    const rawPay = parseInt(document.getElementById('edit-debt-cycle-pay-day')?.value, 10);
    acc.cutoffDay = (rawCut >= 1 && rawCut <= 31) ? rawCut : null;
    acc.paymentDay = (rawPay >= 1 && rawPay <= 31) ? rawPay : null;
    const editDebtNotif = document.getElementById('edit-debt-notif-rule')?.value;
    if (editDebtNotif) acc.notifRule = editDebtNotif;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;
    renderSalaryUI(true);
    updateDashboard();
    openAccountDetail(accountId, lastAccountViewOrigin);
});

const updatePayDebtTotalPreview = () => {
    const principal = parseMoneyInput(document.getElementById('pay-debt-principal')?.value);
    const interest = parseMoneyInput(document.getElementById('pay-debt-interest')?.value);
    const extra = document.getElementById('pay-debt-has-extra')?.checked ? parseMoneyInput(document.getElementById('pay-debt-extra-amount')?.value) : 0;
    const totalEl = document.getElementById('pay-debt-total-preview');
    if (totalEl) totalEl.innerText = formatMoney(principal + interest + extra);
};

['pay-debt-principal', 'pay-debt-interest', 'pay-debt-extra-amount'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updatePayDebtTotalPreview);
});
document.getElementById('pay-debt-has-extra')?.addEventListener('change', (e) => {
    document.getElementById('pay-debt-extra-group')?.classList.toggle('hidden', !e.target.checked);
    updatePayDebtTotalPreview();
});

document.getElementById('pay-installment-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const accountId = document.getElementById('reconcile-account-id').value, acc = financeData.customAccounts.find(a => a.id === accountId);
    if (!acc) return;
    const sourceAcc = document.getElementById('pay-debt-source-acc').value;
    const principalAmt = parseMoneyInput(document.getElementById('pay-debt-principal').value);
    const interestAmt = parseMoneyInput(document.getElementById('pay-debt-interest').value);
    
    const hasExtra = !!document.getElementById('pay-debt-has-extra')?.checked;
    const extraAmt = hasExtra ? parseMoneyInput(document.getElementById('pay-debt-extra-amount')?.value) : 0;
    const extraDesc = hasExtra ? document.getElementById('pay-debt-extra-desc')?.value.trim() || 'Seguros y Cargos Extra' : '';

    if (round2(principalAmt + interestAmt + extraAmt) <= 0) {
        alert('Ingresa un monto mayor a $0 en capital, intereses o cargos adicionales.');
        return;
    }

    const inputDate = (document.getElementById('pay-debt-date')?.value || '').trim();
    const now = new Date();
    const parsedPayDate = /^\d{4}-\d{2}-\d{2}$/.test(inputDate)
        ? new Date(`${inputDate}T${now.toTimeString().slice(0, 5)}`)
        : now;
    const transactionDateObj = Number.isNaN(parsedPayDate.getTime()) ? now : parsedPayDate;
    const allocPayId = (offset = 0) => (typeof window.allocUniqueTxId === 'function'
        ? window.allocUniqueTxId(transactionDateObj.getTime() + offset)
        : (transactionDateObj.getTime() + offset));
    const displayDate = transactionDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
    const displayTime = transactionDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
    const mId = getMonthId(transactionDateObj);
    const currentBal = round2(currentBalances[accountId] || 0);
    const qInfo = getDebtMonthlyQuotaBreakdown(acc, currentBal);

    const allocatedItems = [];
    if (acc.debtType !== 'revolving' && qInfo.basePrincipal > 0 && principalAmt > 0) {
        allocatedItems.push({ kind: 'debt_quota', debtId: accountId, amountApplied: Math.min(principalAmt, qInfo.basePrincipal) });
        acc.debtPaidQuotes = (acc.debtPaidQuotes || 0) + 1;
    }
    
    let remPrincipal = round2(principalAmt - (acc.debtType !== 'revolving' ? Math.min(principalAmt, qInfo.basePrincipal) : 0));
    qInfo.subPurchases.forEach(p => {
        if (remPrincipal > 0.01) {
            const quotaCap = p.nextPrincipal > 0 ? p.nextPrincipal : p.remCapital;
            const applied = Math.min(remPrincipal, quotaCap);
            if (applied > 0) {
                allocatedItems.push({ kind: 'cc_tx', txId: p.tx.id, mode: 'installments', amountApplied: applied });
                p.tx.paidInstallments = (p.tx.paidInstallments || 0) + 1;
                remPrincipal = round2(remPrincipal - applied);
            }
        }
    });

    const payTransferId = principalAmt > 0 ? allocPayId(0) : null;
    if (principalAmt > 0) {
        financeData.transactions.push({ id: payTransferId, monthId: mId, type: 'transfer', status: 'closed', account: sourceAcc, toAccount: accountId, description: `Pago Capital (${stripLeadingEmoji(acc.name)})`, amount: principalAmt, date: `${displayDate}, ${displayTime}`, isAdjustment: false, paymentMode: 'installments', allocatedItems });
    }
    
    const intCat = financeData.categories.expense.find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
    const catName = intCat ? intCat.name : 'Cuotas / Intereses';

    if (interestAmt > 0) {
        financeData.transactions.push({ id: allocPayId(10), monthId: mId, type: 'expense', status: 'closed', account: sourceAcc, category: catName, subcategory: 'General', description: `Intereses Préstamo (${stripLeadingEmoji(acc.name)})`, amount: interestAmt, date: `${displayDate}, ${displayTime}`, isAdjustment: false, isInterestCharge: true, ...(payTransferId ? { linkedToTransfer: payTransferId } : {}) });
    }

    if (extraAmt > 0) {
        financeData.transactions.push({ id: allocPayId(20), monthId: mId, type: 'expense', status: 'closed', account: sourceAcc, category: catName, subcategory: 'General', description: `${extraDesc} (${stripLeadingEmoji(acc.name)})`, amount: extraAmt, date: `${displayDate}, ${displayTime}`, isAdjustment: false, ...(payTransferId ? { linkedToTransfer: payTransferId } : {}) });
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('pay-installment-form').reset();
    document.getElementById('pay-debt-has-extra').checked = false;
    document.getElementById('pay-debt-extra-group').classList.add('hidden');
    hasUnsavedChanges = false; 
    updateDashboard(); 
    openAccountDetail(accountId, lastAccountViewOrigin);
});

document.getElementById('reconcile-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const accountId = document.getElementById('reconcile-account-id').value;
    const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId)) || getAccountObj(accountId);
    const realAmount = parseMoneyInput(document.getElementById('reconcile-real-amount').value);
    const accCurr = String(acc?.currency || 'COP').toUpperCase();
    const isForeignAcc = accCurr !== 'COP' && typeof computeNativeAccountBalance === 'function';
    const natInfo = isForeignAcc ? computeNativeAccountBalance(acc) : null;
    const currentBal = round2(currentBalances[accountId] || 0);
    const diffNative = isForeignAcc ? round2(realAmount - natInfo.nativeBalance) : 0;
    const diff = isForeignAcc ? round2(diffNative * natInfo.rateUsed) : round2(realAmount - currentBal);
    const now = new Date();
    if (acc && financeData.customAccounts.includes(acc)) {
        acc.lastReconciledAt = now.getTime();
        delete acc.initialBalancePending;
    }
    if ((isForeignAcc && Math.abs(diffNative) < 0.01) || (!isForeignAcc && diff === 0)) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        updateDashboard();
        openAccountDetail(accountId, lastAccountViewOrigin);
        window.showLumenToast?.('Saldo verificado: coincide exactamente hoy', 'success');
        return;
    }
    let adjustType = diff > 0 ? 'income' : 'expense';
    if (isLiabilityCategory(acc.category)) adjustType = diff > 0 ? 'expense' : 'income';
    financeData.transactions.push({
        id: now.getTime() + Math.floor(Math.random() * 1000),
        monthId: getMonthId(now),
        type: adjustType,
        status: 'closed',
        account: accountId,
        description: 'Ajuste / Reconciliación',
        amount: round2(Math.abs(diff)),
        ...(isForeignAcc ? { originalCurrency: accCurr, originalAmount: round2(Math.abs(diffNative)), exchangeRateApplied: natInfo.rateUsed } : {}),
        date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
        isAdjustment: true
    });
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false; updateDashboard(); openAccountDetail(accountId, lastAccountViewOrigin);
});

// ============================================================
// FASE 2: CONTROLADORES DE CUENTAS PRO (ARQUEO, ARCHIVO, REMUNERADAS Y GRUPOS)
// ============================================================
(() => {
    const formatReconcileStamp = (ts) => {
        const n = Number(ts);
        if (!Number.isFinite(n) || n <= 0) return 'Sin arqueo verificado';
        const dt = new Date(n);
        if (Number.isNaN(dt.getTime())) return 'Sin arqueo verificado';
        const dateStr = dt.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '');
        const timeStr = dt.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
        return `Último arqueo: ${dateStr} · ${timeStr}`;
    };

    window.toggleGroupAccountsByBank = () => {
        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.groupAccountsByBank = !financeData.preferences.groupAccountsByBank;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
        if (typeof renderAccountsBreakdown === 'function') {
            renderAccountsBreakdown(currentBalances);
        }
    };

    window.markAccountReconciledToday = () => {
        const accountId = document.getElementById('reconcile-account-id')?.value;
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
        if (!acc) return;
        acc.lastReconciledAt = Date.now();
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
        openAccountDetail(acc.id, lastAccountViewOrigin);
        window.showLumenToast?.('Arqueo sellado con fecha y hora de hoy', 'success');
    };

    window.toggleArchiveAccount = (explicitAccId = '') => {
        const targetId = explicitAccId || document.getElementById('reconcile-account-id')?.value || '';
        if (!targetId || targetId === 'Efectivo') {
            window.showLumenToast?.('La cuenta Efectivo permanece siempre disponible', 'info');
            return;
        }
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(targetId));
        if (!acc) return;
        const willArchive = !acc.isArchived;

        const applyToggle = () => {
            acc.isArchived = willArchive;
            if (willArchive && acc.isDefault) acc.isDefault = false;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            renderAccountSelects();
            updateDashboard();
            if (typeof renderAccountsBreakdown === 'function') renderAccountsBreakdown(currentBalances);
            if (typeof renderCardsBreakdown === 'function') renderCardsBreakdown(currentBalances);
            if (!explicitAccId && !document.getElementById('account-detail-view')?.classList.contains('hidden')) {
                document.getElementById('back-to-accounts-btn')?.click();
            }
            window.showLumenToast?.(
                willArchive
                    ? `${stripLeadingEmoji(acc.name)} archivada (su historial sigue intacto)`
                    : `${stripLeadingEmoji(acc.name)} restaurada`,
                'success'
            );
        };

        if (willArchive && typeof window.openBentoConfirmModal === 'function') {
            const bal = round2(currentBalances[acc.id] || 0);
            const balWarn = Math.abs(bal) >= 1
                ? `<br><br><small>Nota: aún registra un saldo de <b>${formatMoney(bal)}</b>. Puedes ponerlo en $0 antes o restaurarla cuando quieras.</small>`
                : '';
            window.openBentoConfirmModal({
                title: `Archivar ${stripLeadingEmoji(acc.name)}`,
                subtitle: 'No borra ninguno de tus movimientos históricos',
                message: `La cuenta dejará de aparecer en los selectores diarios y pasará a la bandeja de <b>Archivadas</b>.${balWarn}`,
                confirmText: 'Archivar',
                cancelText: 'Cancelar',
                danger: false,
                onConfirm: applyToggle
            });
        } else {
            applyToggle();
        }
    };

    window.creditRemuneratedYieldNow = (accountId = '') => {
        const targetId = accountId || document.getElementById('reconcile-account-id')?.value || '';
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(targetId));
        if (!acc || typeof calculateRemuneratedAccountProjection !== 'function') return;
        const bal = Math.max(0, round2(currentBalances[acc.id] || 0));
        const proj = calculateRemuneratedAccountProjection(acc, bal);
        if (!proj.enabled || proj.monthlyNet <= 0) {
            window.showLumenToast?.('Configura una tasa % E.A. y saldo mayor a $0 para proyectar rendimientos', 'info');
            return;
        }
        const rendCat = (financeData.categories?.income || []).find(c => /rendimiento/i.test(stripLeadingEmoji(c.name)))?.name || 'Rendimientos';
        if (typeof openOmniModal === 'function') {
            openOmniModal({
                type: 'income',
                account: acc.id,
                amount: proj.monthlyNet,
                category: `${rendCat}::General`,
                merchant: acc.institutionGroup || stripLeadingEmoji(acc.name),
                description: `Rendimiento remunerado (${String(proj.rateEA).replace('.', ',')}% E.A. neto)`
            });
        }
    };

    const hydrateDetailProFields = (accountId) => {
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
        if (!acc) return;
        const isCxc = String(acc.id).startsWith('CxC_');
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;

        // 1. Sello de Arqueo
        const stampBar = document.getElementById('detail-reconcile-stamp-bar');
        const stampLbl = document.getElementById('detail-last-reconciled-label');
        if (stampBar) stampBar.classList.toggle('hidden', isCxc);
        if (stampLbl) stampLbl.textContent = formatReconcileStamp(acc.lastReconciledAt);

        // 2. Tarjeta de Rendimientos en Cuenta Remunerada
        const remCard = document.getElementById('detail-remunerated-yield-card');
        const remEligible = typeof isAccountRemuneratedEligible === 'function' ? isAccountRemuneratedEligible(acc) : false;
        if (remCard) {
            const bal = Math.max(0, round2(currentBalances[acc.id] || 0));
            const proj = (remEligible && acc.isRemunerated && typeof calculateRemuneratedAccountProjection === 'function')
                ? calculateRemuneratedAccountProjection(acc, bal)
                : null;
            if (proj && proj.enabled && proj.rateEA > 0) {
                const compLabels = { daily: 'Capitalización diaria', monthly: 'Abono mensual', annual: 'Abono anual' };
                const idArg = escA(JSON.stringify([String(acc.id)]));
                remCard.classList.remove('hidden');
                remCard.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
                        <div>
                            <span style="display:inline-block; font-size:0.625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.35px; color:var(--sem-income);">Cuenta remunerada · ${String(proj.rateEA).replace('.', ',')}% E.A.</span>
                            <strong class="privacy-sensitive" style="display:block; font-size:1rem; font-weight:800; color:var(--text-main); margin-top:1px;">+${formatMoneyHtml(proj.monthlyNet)} <small style="font-size:0.7188rem; font-weight:600; color:var(--text-muted);">/mes neto est.</small></strong>
                        </div>
                        <button type="button" class="mini-action-btn" data-lumen-cmd="creditRemuneratedYieldNow" data-lumen-args="${idArg}" style="padding:5px 10px; font-size:0.6875rem; color:var(--sem-income); font-weight:800; flex-shrink:0;">Abonar mes</button>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:6px 12px; font-size:0.6875rem; color:var(--text-muted);">
                        <span>Diario neto: <b class="privacy-sensitive" style="color:var(--text-main);">+${formatMoneyHtml(proj.dailyNet)}</b></span>
                        <span>Anual neto: <b class="privacy-sensitive" style="color:var(--text-main);">+${formatMoneyHtml(proj.annualNet)}</b></span>
                        <span>${esc(compLabels[proj.compounding] || 'Diaria')} · Retefuente ${String(proj.withholdingPct).replace('.', ',')}%</span>
                    </div>
                `;
            } else {
                remCard.classList.add('hidden');
                remCard.innerHTML = '';
            }
        }

        // 3. Opciones Pro en Acordeón de Detalle
        const proBox = document.getElementById('detail-pro-account-options');
        if (proBox) proBox.classList.toggle('hidden', isCxc);
        if (!isCxc) {
            const grpWrap = document.getElementById('detail-group-institution');
            const grpInp = document.getElementById('detail-account-institution-group');
            if (grpWrap) grpWrap.classList.toggle('hidden', acc.id === 'Efectivo' || acc.accountSubType === 'cash');
            if (grpInp) grpInp.value = acc.institutionGroup || '';

            const remBox = document.getElementById('detail-account-remunerated-box');
            const remChk = document.getElementById('detail-account-is-remunerated');
            const remFields = document.getElementById('detail-account-remunerated-fields');
            const remRateInp = document.getElementById('detail-account-remun-rate');
            const remRetInp = document.getElementById('detail-account-remun-withholding');
            const remCompSel = document.getElementById('detail-account-remun-compounding');
            if (remBox) remBox.classList.toggle('hidden', !remEligible);
            if (remChk) remChk.checked = Boolean(remEligible && acc.isRemunerated);
            if (remFields) remFields.classList.toggle('hidden', !(remEligible && acc.isRemunerated));
            if (remRateInp) remRateInp.value = acc.remuneratedRateEA ? String(acc.remuneratedRateEA).replace('.', ',') : '';
            if (remRetInp) remRetInp.value = String(acc.remuneratedWithholdingPct ?? 7).replace('.', ',');
            if (remCompSel) remCompSel.value = acc.remuneratedCompounding || 'daily';

            const exclChk = document.getElementById('account-exclude-stats');
            if (exclChk) exclChk.checked = Boolean(acc.excludeFromStats);

            const trExpRow = document.getElementById('detail-row-transfer-as-expense');
            const trExpChk = document.getElementById('account-transfer-as-expense');
            const canOfferTrAsExp = acc.category === 'asset' && acc.id !== 'Efectivo' && acc.excludeFromLiquidity === true;
            if (trExpRow) trExpRow.classList.toggle('hidden', !canOfferTrAsExp);
            if (trExpChk) trExpChk.checked = Boolean(canOfferTrAsExp && acc.transferAsExpense);

            const archWrap = document.getElementById('detail-archive-account-wrap');
            const archBtn = document.getElementById('btn-toggle-archive-account');
            if (archWrap) archWrap.classList.toggle('hidden', acc.id === 'Efectivo');
            if (archBtn) {
                archBtn.textContent = acc.isArchived
                    ? 'Restaurar cuenta a selectores activos'
                    : `Archivar ${acc.category === 'credit_card' ? 'tarjeta' : (acc.category === 'debt' ? 'crédito' : 'cuenta')} (conserva historial)`;
            }
        }

        // 4. Campos nuevos en Edición de Tarjeta
        if (acc.category === 'credit_card') {
            const expInp = document.getElementById('edit-card-expiry');
            const notifSel = document.getElementById('edit-card-notif-rule');
            const cardGrpInp = document.getElementById('edit-card-institution-group');
            if (expInp) expInp.value = acc.expiryMMYY || '';
            if (notifSel) notifSel.value = acc.notifRule || 'default';
            if (cardGrpInp) cardGrpInp.value = acc.institutionGroup || '';
        }
    };

    const persistActiveDetailAccount = (refreshDetail = true) => {
        const accountId = document.getElementById('reconcile-account-id')?.value;
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(accountId));
        if (!acc) return;
        const parseDec = (v) => parseFloat(String(v || '0').replace(',', '.')) || 0;

        const grpInp = document.getElementById('detail-account-institution-group');
        if (grpInp && acc.id !== 'Efectivo') {
            const cleanGrp = typeof normalizeInstitutionGroup === 'function' ? normalizeInstitutionGroup(grpInp.value) : grpInp.value.trim().slice(0, 42);
            if (cleanGrp) acc.institutionGroup = cleanGrp;
            else delete acc.institutionGroup;
        }

        const remChk = document.getElementById('detail-account-is-remunerated');
        const remFields = document.getElementById('detail-account-remunerated-fields');
        if (remChk) {
            acc.isRemunerated = Boolean(remChk.checked);
            if (remFields) remFields.classList.toggle('hidden', !acc.isRemunerated);
            if (acc.isRemunerated) {
                acc.remuneratedRateEA = Math.max(0, Math.min(80, parseDec(document.getElementById('detail-account-remun-rate')?.value)));
                acc.remuneratedWithholdingPct = Math.max(0, Math.min(35, parseDec(document.getElementById('detail-account-remun-withholding')?.value ?? '7')));
                const cVal = document.getElementById('detail-account-remun-compounding')?.value || 'daily';
                acc.remuneratedCompounding = ['daily', 'monthly', 'annual'].includes(cVal) ? cVal : 'daily';
            }
        }

        const exclChk = document.getElementById('account-exclude-stats');
        if (exclChk) {
            if (exclChk.checked) acc.excludeFromStats = true;
            else delete acc.excludeFromStats;
        }

        const trExpChk = document.getElementById('account-transfer-as-expense');
        if (trExpChk) {
            if (acc.excludeFromLiquidity === true && trExpChk.checked) acc.transferAsExpense = true;
            else delete acc.transferAsExpense;
        }

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
        if (refreshDetail) hydrateDetailProFields(acc.id);
    };

    ['detail-account-institution-group', 'detail-account-is-remunerated', 'detail-account-remun-rate', 'detail-account-remun-withholding', 'detail-account-remun-compounding', 'account-exclude-stats', 'account-transfer-as-expense'].forEach((id) => {
        document.getElementById(id)?.addEventListener('change', () => persistActiveDetailAccount(true));
    });
    document.getElementById('account-include-liquidity')?.addEventListener('change', () => {
        const accountId = document.getElementById('reconcile-account-id')?.value;
        if (accountId) setTimeout(() => hydrateDetailProFields(accountId), 10);
    });

    // Auto-formato suave MM/AA en inputs de vencimiento de tarjeta
    ['new-card-expiry', 'edit-card-expiry'].forEach((id) => {
        document.getElementById(id)?.addEventListener('input', (ev) => {
            const digits = String(ev.target.value || '').replace(/\D/g, '').slice(0, 4);
            ev.target.value = digits.length >= 3 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
        });
    });

    const attachDetailProWrapper = () => {
        const prevOpen = window.openAccountDetail;
        if (typeof prevOpen === 'function' && !prevOpen._proWrappedV231) {
            const wrapped = function (accountId, originType = 'home') {
                const res = prevOpen.call(this, accountId, originType);
                hydrateDetailProFields(accountId);
                return res;
            };
            wrapped._proWrappedV231 = true;
            wrapped._debtLedgerWrapped = prevOpen._debtLedgerWrapped;
            window.openAccountDetail = wrapped;
        }
    };
    queueMicrotask(attachDetailProWrapper);
})();

window.deleteAccount = (accountId) => {
    if (accountId === 'Efectivo') {
        alert("La cuenta Efectivo no se puede eliminar.");
        return;
    }
    const accObj = getAccountObj(accountId);
    const accName = accObj.name;
    const isLiab = isLiabilityCategory(accObj.category);
    const affectedTxs = financeData.transactions.filter(t => t.account === accountId || t.toAccount === accountId).length;
    
    const impactText = [
        `Eliminarás "${stripLeadingEmoji(accName)}".`,
        affectedTxs > 0
            ? (isLiab
                ? `Se limpiarán los cargos internos de esta deuda y se conservarán intactos los pagos ya salidos de tus cuentas bancarias.`
                : `<b>${affectedTxs} movimientos históricos</b> se reasignarán a "Efectivo" para preservar tu trazabilidad.`)
            : 'No hay movimientos asociados que reasignar.'
    ];

    openSafeDeleteModal(accName, impactText, () => {
        if (isLiab) {
            const nextTxs = [];
            financeData.transactions.forEach(t => {
                if (t.account === accountId && !t.toAccount) {
                    return; // Retira compras/ajustes internos del pasivo sin contaminar Efectivo
                }
                if (t.type === 'transfer' && t.toAccount === accountId && t.account !== accountId) {
                    // Conserva el descuento real ya hecho en la cuenta bancaria origen sin duplicar gasto del mes
                    nextTxs.push({
                        ...t,
                        type: 'expense',
                        toAccount: undefined,
                        allocatedItems: undefined,
                        isAdjustment: true,
                        description: `${t.description || 'Abono'} (${stripLeadingEmoji(accName)})`
                    });
                    return;
                }
                if (t.type === 'transfer' && t.account === accountId && t.toAccount && t.toAccount !== accountId) {
                    nextTxs.push({
                        ...t,
                        type: 'income',
                        account: t.toAccount,
                        toAccount: undefined,
                        allocatedItems: undefined,
                        isAdjustment: true,
                        description: `${t.description || 'Desembolso'} (${stripLeadingEmoji(accName)})`
                    });
                    return;
                }
                nextTxs.push(t);
            });
            financeData.transactions = nextTxs;
        } else {
            financeData.transactions = financeData.transactions.filter(t => {
                if (t.account === accountId) t.account = 'Efectivo';
                if (t.toAccount === accountId) t.toAccount = 'Efectivo';
                return !(t.type === 'transfer' && t.account === 'Efectivo' && t.toAccount === 'Efectivo');
            });
        }
        financeData.customAccounts = financeData.customAccounts.filter(a => a.id !== accountId);
        const fallbackAcc = typeof getDefaultAccountId === 'function' ? getDefaultAccountId(false) : 'Efectivo';
        (financeData.subscriptions || []).forEach(s => {
            if (s.accountId === accountId) s.accountId = fallbackAcc;
        });
        (financeData.templates || []).forEach(tpl => {
            if (tpl.account === accountId) tpl.account = fallbackAcc;
            if (tpl.toAccount === accountId) tpl.toAccount = '';
        });
        (financeData.customAccounts || []).forEach(c => {
            if (c.mgmtFeeWaiverAccountId === accountId) c.mgmtFeeWaiverAccountId = '';
        });
        if (financeData.preferences?.lastAccount === accountId) {
            financeData.preferences.lastAccount = fallbackAcc;
        }
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        
        renderSalaryUI(true);
        renderAccountSelects(); 
        updateDashboard();

        let totalLoansDebt = 0;
        financeData.customAccounts.forEach(acc => {
            if (acc.category === 'debt' && currentBalances[acc.id] > 0) {
                totalLoansDebt = round2(totalLoansDebt + currentBalances[acc.id]);
            }
        });
        if (typeof renderDebtsBreakdown === 'function') renderDebtsBreakdown(currentBalances, totalLoansDebt);
        if (typeof renderCardsBreakdown === 'function') renderCardsBreakdown(currentBalances);
    });
};

// Deudas a Favor (Cuentas por Cobrar)
window.shareCxcReminder = async (accountId) => {
    if (typeof buildCxcReminderText !== 'function') return;
    const bal = round2(currentBalances[accountId] || 0);
    const reminderText = buildCxcReminderText(accountId, bal, currentDate);
    if (!reminderText) {
        window.showLumenToast?.('Esta cuenta no tiene saldo pendiente por cobrar.', 'info');
        return;
    }

    const accInfo = typeof getCxcAccountSummary === 'function' ? getCxcAccountSummary(accountId, bal, currentDate) : { name: 'Contacto' };
    const shareTitle = `Recordatorio de pago • ${accInfo.name}`;

    try {
        if (window.Capacitor?.isNativePlatform?.() && window.Capacitor?.Plugins?.Share?.share) {
            await window.Capacitor.Plugins.Share.share({
                title: shareTitle,
                text: reminderText,
                dialogTitle: 'Compartir recordatorio de cobro'
            });
            return;
        }
        if (navigator.share) {
            await navigator.share({ title: shareTitle, text: reminderText });
            return;
        }
    } catch (err) {
        if (err && err.name === 'AbortError') return;
    }

    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(reminderText);
            window.showLumenToast?.('Recordatorio copiado al portapapeles.', 'success');
            return;
        }
    } catch (_) {}

    const ta = document.createElement('textarea');
    ta.value = reminderText;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        window.showLumenToast?.('Recordatorio copiado al portapapeles.', 'success');
    } catch (_) {
        window.showLumenToast?.('No se pudo compartir ni copiar el recordatorio.', 'error');
    } finally {
        document.body.removeChild(ta);
    }
};

window.openCxcWriteOffAction = (accountId, returnOrigin = 'receivable') => {
    const bal = round2(currentBalances[accountId] || 0);
    if (bal <= 0.01 || typeof writeOffCxcAccount !== 'function') {
        window.showLumenToast?.('Esta cuenta ya se encuentra en $ 0,00.', 'info');
        return;
    }
    const info = typeof getCxcAccountSummary === 'function' ? getCxcAccountSummary(accountId, bal, currentDate) : { name: 'Deudor', balance: bal };
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const safeName = esc(info.name);
    const saleClause = info.pendingSaleAmt > 0.01
        ? ' Al darla por incobrable, no se reconocerá ingreso en tu flujo de caja ni en topes DIAN.'
        : ' No se fingirá ninguna entrada de dinero a tus bancos ni afectará tus gastos del mes.';

    const executeWriteOff = () => {
        const res = writeOffCxcAccount(accountId, { dateObj: new Date() });
        if (!res.ok) {
            window.showLumenToast?.(res.reason || 'No se pudo condonar el saldo.', 'error');
            return;
        }
        updateDashboard();
        renderReceivablesBreakdown();
        window.syncNativeLocalNotifications?.();
        const detailVisible = !document.getElementById('account-detail-view')?.classList.contains('hidden');
        const activeDetailId = document.getElementById('reconcile-account-id')?.value;
        if (detailVisible && String(activeDetailId) === String(accountId)) {
            openAccountDetail(accountId, returnOrigin);
        }
        window.showLumenToast?.(`Saldo de ${info.name} condonado y cerrado en $ 0,00.`, 'success');
    };

    if (typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Condonar / Dar por incobrable',
            subtitle: `Cerrar saldo de ${info.name}`,
            message: `¿Confirmas dar por incobrable el saldo pendiente de <b>${formatMoney(info.balance)}</b> de <b>${safeName}</b>?${saleClause} Podrás revertirlo desde la Papelera si cambia de estado.`,
            confirmText: 'Sí, condonar saldo',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: executeWriteOff
        });
    } else {
        executeWriteOff();
    }
};

const renderReceivablesBreakdown = () => {
    const list = document.getElementById('receivables-breakdown-list');
    const totalEl = document.getElementById('receivables-total-amount');
    const metaEl = document.getElementById('receivables-summary-meta');
    if (!list || !totalEl) return;

    const receivables = financeData.customAccounts.filter(a => a.id.startsWith('CxC_'));
    const summary = typeof getAllActiveReceivablesSummary === 'function'
        ? getAllActiveReceivablesSummary({ bals: currentBalances }, currentDate)
        : { totalReceivable: 0, totalPendingSales: 0, totalPendingLoans: 0, overdueCount: 0, items: [] };

    const cleanTotal = Math.max(0, round2(summary.totalReceivable || 0));
    totalEl.innerHTML = formatMoneyHtml(cleanTotal);
    totalEl.className = 'hero-amount privacy-sensitive';
    totalEl.style.color = 'var(--hero-ink)';
    if (typeof fitAmountTextSize === 'function') {
        fitAmountTextSize(totalEl, cleanTotal, 30, 19);
    }

    if (metaEl) {
        const parts = [];
        const pureLoans = Math.max(0, round2((summary.totalPendingLoans || 0) - (summary.totalPendingBridge || 0)));
        if (summary.totalPendingSales > 0.01) parts.push(`Ventas: ${formatCompact(summary.totalPendingSales)}`);
        if ((summary.totalPendingBridge || 0) > 0.01) parts.push(`Cupos/TC: ${formatCompact(summary.totalPendingBridge)}`);
        if (pureLoans > 0.01) parts.push(`Préstamos: ${formatCompact(pureLoans)}`);
        if (summary.overdueCount > 0) {
            parts.push(summary.overdueCount === 1 ? '1 vencido' : `${summary.overdueCount} vencidos`);
        }
        if (parts.length > 0) {
            metaEl.innerText = parts.join(' · ');
            metaEl.classList.remove('hidden');
        } else {
            metaEl.innerText = '';
            metaEl.classList.add('hidden');
        }
    }

    if (receivables.length === 0 || summary.items.length === 0) {
        const emptyIcon = receivables.length === 0 ? 'users' : 'check';
        const emptyText = receivables.length === 0
            ? 'Nadie te debe dinero actualmente.'
            : 'Todas las deudas a favor han sido saldadas.';
        list.innerHTML = `
            <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:20px 12px; text-align:center;">
                <span class="entity-icon-box" style="--entity-soft:var(--sem-income-soft); --entity-fg:var(--sem-income);">
                    ${renderIcon(emptyIcon, 18)}
                </span>
                <p style="color:var(--text-muted); font-size:0.8125rem; font-weight:600; margin:0;">${emptyText}</p>
            </div>`;
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const rowsHtml = summary.items.map(item => {
        const safeIdArg = escA(JSON.stringify([String(item.id), 'receivable']));
        const safeSingleIdArg = escA(JSON.stringify([String(item.id)]));
        const cleanDebtor = esc(item.name);
        const subtitleText = esc(item.originSubtitle);

        const accObj = receivables.find(a => String(a.id) === String(item.id));
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(accObj, item.id || item.name)
            : { solid: 'var(--sem-income)', softBg: 'var(--sem-income-soft)', fgOnCard: 'var(--sem-income)' };

        let dueBadgeHtml = '';
        if (item.dueInfo.hasDueDate) {
            const toneCls = item.dueInfo.tone === 'danger'
                ? 'is-danger'
                : (item.dueInfo.tone === 'warn' ? 'is-warn' : (item.dueInfo.tone === 'accent' ? 'is-accent' : ''));
            dueBadgeHtml = `<span class="cxc-due-pill ${toneCls}" style="margin-top:0; white-space:nowrap; flex-shrink:0;">${renderIcon('clock', 10)} ${esc(item.dueInfo.label)}</span>`;
        }

        const iconSoft = item.dueInfo.tone === 'danger'
            ? 'var(--sem-danger-soft)'
            : (item.dueInfo.tone === 'warn' ? 'var(--sem-alert-soft)' : tokens.softBg);
        const iconFg = item.dueInfo.tone === 'danger'
            ? 'var(--sem-danger)'
            : (item.dueInfo.tone === 'warn' ? 'var(--sem-alert)' : tokens.fgOnCard);

        return `
            <article class="cxc-mate-card" data-lumen-cmd="openAccountDetail" data-lumen-args="${safeIdArg}">
                <div class="cxc-mate-top">
                    <div class="acc-mate-left">
                        <span class="entity-icon-box" style="--entity-soft:${escA(iconSoft)}; --entity-fg:${escA(iconFg)};">
                            ${renderIcon('users', 18)}
                        </span>
                        <div class="acc-mate-copy">
                            <div class="acc-mate-title"><span>${cleanDebtor}</span></div>
                        </div>
                    </div>
                    <div class="acc-mate-right">
                        <strong class="acc-mate-bal privacy-sensitive" style="color:var(--sem-income); font-variant-numeric:tabular-nums lining-nums;">${formatMoneyHtml(item.balance)}</strong>
                        <span style="color:var(--text-muted); display:inline-flex; align-items:center; flex-shrink:0;" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span>
                    </div>
                </div>
                ${(subtitleText || dueBadgeHtml) ? `
                    <div class="cxc-mate-meta" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:6px 8px; width:100%;">
                        ${subtitleText ? `<div class="acc-mate-sub" style="flex:1 1 160px; min-width:0; line-height:1.32;">${subtitleText}</div>` : ''}
                        ${dueBadgeHtml}
                    </div>
                ` : ''}
                <div class="cxc-actions-grid">
                    <button type="button" data-lumen-cmd="openCxcCollectAction" data-lumen-args="${safeIdArg}" data-lumen-stop="1" class="cxc-act-btn is-primary">
                        ${renderIcon('arrow-down-left', 13)}
                        <span>Cobrar</span>
                    </button>
                    <button type="button" data-lumen-cmd="shareCxcReminder" data-lumen-args="${safeSingleIdArg}" data-lumen-stop="1" class="cxc-act-btn">
                        ${renderIcon('share', 12)}
                        <span>Recordar</span>
                    </button>
                    <button type="button" data-lumen-cmd="openCxcWriteOffAction" data-lumen-args="${safeIdArg}" data-lumen-stop="1" class="cxc-act-btn is-danger">
                        ${renderIcon('archive', 12)}
                        <span>Condonar</span>
                    </button>
                </div>
            </article>`;
    });

    list.innerHTML = rowsHtml.join('');
};

let newRecvUserTouchedDueDate = false;

const computeSuggestedLiabilityPayIso = (liabAcc) => {
    if (!liabAcc) return '';
    if (liabAcc.category === 'credit_card' || liabAcc.cutoffDay) {
        const cyc = typeof getCardActivePayCycle === 'function' ? getCardActivePayCycle(liabAcc, currentDate) : null;
        if (cyc?.activePayDate) return toLocalIsoDateStr(cyc.activePayDate);
    }
    const pDay = parseInt(liabAcc.paymentDay, 10);
    if (pDay >= 1 && pDay <= 31) {
        const y = currentDate.getFullYear(), m = currentDate.getMonth();
        const maxCurr = new Date(y, m + 1, 0).getDate();
        let cand = new Date(y, m, Math.min(pDay, maxCurr), 12, 0, 0);
        if (cand < new Date(y, m, currentDate.getDate(), 0, 0, 0)) {
            const maxNext = new Date(y, m + 2, 0).getDate();
            cand = new Date(y, m + 1, Math.min(pDay, maxNext), 12, 0, 0);
        }
        return toLocalIsoDateStr(cand);
    }
    return '';
};

const syncNewReceivableOriginUI = (accountChanged = false) => {
    const typeVal = document.getElementById('new-recv-type')?.value || 'loan';
    const isLoan = typeVal === 'loan';
    document.getElementById('group-new-recv-account')?.classList.toggle('hidden', !isLoan);
    document.getElementById('group-new-recv-category')?.classList.toggle('hidden', isLoan);

    const srcVal = document.getElementById('new-recv-account')?.value || 'adjustment';
    const srcAcc = (isLoan && srcVal !== 'adjustment')
        ? (financeData.customAccounts || []).find(a => String(a.id) === String(srcVal))
        : null;
    const isBridgeLiability = Boolean(srcAcc && isLiabilityCategory(srcAcc.category));
    const isCard = Boolean(srcAcc && srcAcc.category === 'credit_card');
    const isRev = Boolean(srcAcc && srcAcc.category === 'debt' && srcAcc.debtType === 'revolving');
    const isFixedDebt = Boolean(srcAcc && srcAcc.category === 'debt' && srcAcc.debtType !== 'revolving');

    const bridgeBox = document.getElementById('new-recv-bridge-box');
    const fixedModeGroup = document.getElementById('new-recv-fixed-debt-mode-group');
    const creditTermsGroup = document.getElementById('new-recv-credit-terms-group');
    const instInp = document.getElementById('new-recv-installments');
    const zeroChk = document.getElementById('new-recv-zero-interest');
    const rateRow = document.getElementById('new-recv-rate-row');
    const rateInp = document.getElementById('new-recv-rate');
    const rateTypeSel = document.getElementById('new-recv-rate-type');
    const fianzaRow = document.getElementById('new-recv-fianza-row');
    const waiveRow = document.getElementById('new-recv-waive-interest-row');
    const waiveChk = document.getElementById('new-recv-waive-interest');
    const repayModeSel = document.getElementById('new-recv-repay-mode');
    const previewEl = document.getElementById('new-recv-bridge-preview');
    const hintEl = document.getElementById('new-recv-accounting-hint');

    if (bridgeBox) bridgeBox.classList.toggle('hidden', !isBridgeLiability);
    if (!isBridgeLiability) {
        if (waiveChk) waiveChk.checked = false;
        if (hintEl) {
            hintEl.innerText = isLoan
                ? 'Descuenta el dinero de tu cuenta hoy y crea el saldo por cobrar sin afectar tus gastos ni ingresos del mes.'
                : 'Suma hoy a tu Patrimonio y Por Cobrar. El ingreso real y los topes DIAN se reconocerán automáticamente en la categoría elegida cuando te paguen.';
        }
        return;
    }

    if (fixedModeGroup) fixedModeGroup.classList.toggle('hidden', !isFixedDebt);
    if (creditTermsGroup) creditTermsGroup.classList.toggle('hidden', !(isCard || isRev));
    if (fianzaRow) fianzaRow.classList.toggle('hidden', !(isCard || isRev));

    if (accountChanged) {
        if (repayModeSel) {
            repayModeSel.value = 'direct_to_lender';
            repayModeSel.dispatchEvent(new Event('change'));
        }
        if (instInp) instInp.value = '1';
        const defRate = isCard ? (parseFloat(srcAcc.rate) || 0) : (parseFloat(srcAcc.debtRate) || 0);
        const defRateType = isCard ? (srcAcc.rateType || 'monthly') : (srcAcc.debtRateType || 'annual');
        if (rateTypeSel) {
            rateTypeSel.value = defRateType;
            rateTypeSel.dispatchEvent(new Event('change'));
        }
        if (zeroChk) {
            const cardZeroMax = isCard ? Math.max(1, parseInt(srcAcc.zeroInterestMax, 10) || 1) : 1;
            zeroChk.checked = isCard ? (1 <= cardZeroMax || defRate <= 0) : (defRate <= 0);
        }
        if (rateInp) rateInp.value = (!zeroChk?.checked && defRate > 0) ? formatNumberInput(defRate) : '0';
        if (waiveChk) waiveChk.checked = false;

        const fixedModeSel = document.getElementById('new-recv-fixed-debt-mode');
        if (fixedModeSel && isFixedDebt) {
            const hasExistingBal = round2(currentBalances[srcAcc.id] || 0) > 0;
            fixedModeSel.value = hasExistingBal ? 'mirror_existing' : 'new_disbursement';
            fixedModeSel.dispatchEvent(new Event('change'));
        }

        const dueInp = document.getElementById('new-recv-due-date');
        if (dueInp && !newRecvUserTouchedDueDate) {
            const autoDue = computeSuggestedLiabilityPayIso(srcAcc);
            if (autoDue) dueInp.value = autoDue;
        }
    }

    const inst = Math.max(1, parseInt(instInp?.value, 10) || 1);
    const isZero = !!zeroChk?.checked;
    if (rateRow) rateRow.classList.toggle('hidden', isZero || isFixedDebt);

    const rawRate = isZero ? 0 : parseMoneyInput(rateInp?.value);
    // El interruptor «Solo cobrar capital» aplica exclusivamente para Tarjetas de Crédito con intereses (>1 cuota y tasa > 0)
    const canOfferWaive = isCard && inst > 1 && !isZero && rawRate > 0;
    if (waiveRow) waiveRow.classList.toggle('hidden', !canOfferWaive);
    if (!canOfferWaive && waiveChk) waiveChk.checked = false;

    const baseAmt = parseMoneyInput(document.getElementById('new-recv-amount')?.value);
    const fianzaVal = (isCard || isRev) ? parseMoneyInput(document.getElementById('new-recv-fianza')?.value) : 0;
    const fianzaType = document.getElementById('new-recv-fianza-type')?.value || 'cop';
    const fianzaAmt = (fianzaVal > 0 && typeof calculateFianzaAmount === 'function')
        ? calculateFianzaAmount(baseAmt, fianzaVal, fianzaType === 'pct' ? 'pct' : 'cop', false)
        : 0;
    const financedCap = round2(baseAmt + fianzaAmt);
    const repayMode = repayModeSel?.value || 'direct_to_lender';
    const cleanSrcName = stripLeadingEmoji(srcAcc.name);

    if (hintEl) {
        hintEl.innerText = repayMode === 'direct_to_lender'
            ? `Sube tu saldo en "${cleanSrcName}" y crea el respaldo por cobrar (Patrimonio Neto $0). No descuenta tu Libre Seguro Hoy salvo que falten ≤ 2 días para vencer.`
            : `Sube tu saldo en "${cleanSrcName}" y crea el respaldo por cobrar. Cuando la persona te transfiera a tu banco, sumará a tu tope DIAN de consignaciones.`;
    }

    if (previewEl) {
        if (baseAmt <= 0) {
            previewEl.innerHTML = `<small style="color:var(--text-muted); font-size:0.6562rem;">Ingresa el monto arriba para calcular la cuota e impacto DIAN.</small>`;
        } else if (isFixedDebt) {
            const fMode = document.getElementById('new-recv-fixed-debt-mode')?.value || 'mirror_existing';
            previewEl.innerHTML = `<small style="display:block; font-size:0.6875rem; color:var(--text-main); line-height:1.4;">${
                fMode === 'mirror_existing'
                    ? `Vinculará <b>${formatMoney(baseAmt)}</b> por cobrar al préstamo existente <b>${(window.escapeHtml || String)(cleanSrcName)}</b> sin duplicar su saldo.`
                    : `Sumará un desembolso de <b>+${formatMoney(baseAmt)}</b> al préstamo <b>${(window.escapeHtml || String)(cleanSrcName)}</b> y el mismo valor por cobrar.`
            }</small>`;
        } else {
            const rType = rateTypeSel?.value || 'monthly';
            const amort = typeof calculateAmortization === 'function'
                ? calculateAmortization(financedCap, inst, rawRate, rType)
                : { payment: round2(financedCap / inst), totalInterest: 0 };
            const waiveOn = canOfferWaive && !!waiveChk?.checked;
            const debtorQuota = waiveOn ? round2(financedCap / inst) : amort.payment;
            const dianNote = isCard
                ? `• Reporta <b>${formatMoney(financedCap)}</b> en tu tope DIAN de Consumos con TC.${repayMode === 'via_me' ? ' Al recibir pagos en tu banco también sumará a Consignaciones.' : ''}`
                : (repayMode === 'via_me' ? '• Al recibir el dinero en tu cuenta bancaria sumará a tu tope DIAN de Consignaciones.' : '• Si paga directo a la entidad, no toca tus cuentas ni suma a Consignaciones DIAN.');

            previewEl.innerHTML = `
                <div style="display:flex; justify-content:space-between; font-size:0.6875rem; margin-bottom:3px;">
                    <span style="color:var(--text-muted);">${fianzaAmt > 0 ? `Capital + Fianza (${formatCompact(fianzaAmt)}):` : 'Capital financiado:'}</span>
                    <strong style="color:var(--text-main);">${formatMoney(financedCap)}</strong>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.6875rem; margin-bottom:4px;">
                    <span style="color:var(--text-muted);">Cuota a cobrar (${inst}c):</span>
                    <strong class="positive">${formatMoney(debtorQuota)}/mes</strong>
                </div>
                ${waiveOn && amort.totalInterest > 0 ? `<small style="display:block; font-size:0.6562rem; color:#d97706; margin-bottom:3px;">• Tú asumirás aprox. <b>${formatMoney(amort.totalInterest)}</b> de intereses totales en tu TC.</small>` : ''}
                <small style="display:block; font-size:0.625rem; color:var(--text-muted); line-height:1.35;">${dianNote}</small>
            `;
        }
    }
};

const populateReceivableAccounts = () => {
    const select = document.getElementById('new-recv-account');
    if (!select) return;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const assets = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_')));
    const revDebts = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'debt' && a.debtType === 'revolving'));
    const cards = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'credit_card'));
    const fixedDebts = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'debt' && a.debtType !== 'revolving'));

    let html = '<option value="adjustment">Ya lo presté (Solo registrar saldo a favor)</option>';
    if (assets.length > 0) {
        html += `<optgroup label="Descontar dinero ahora mismo de:">`;
        assets.forEach(a => { html += `<option value="${escA(a.id)}">${esc(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`; });
        html += `</optgroup>`;
    }
    if (revDebts.length > 0) {
        html += `<optgroup label="Cupos Rotativos / BNPL (Prestar cupo):">`;
        revDebts.forEach(d => { html += `<option value="${escA(d.id)}">${esc(stripLeadingEmoji(d.name))}</option>`; });
        html += `</optgroup>`;
    }
    if (cards.length > 0) {
        html += `<optgroup label="Tarjetas de Crédito (Prestar tarjeta):">`;
        cards.forEach(c => { html += `<option value="${escA(c.id)}">${esc(stripLeadingEmoji(c.name))}${c.isDefault ? ' ★' : ''}</option>`; });
        html += `</optgroup>`;
    }
    if (fixedDebts.length > 0) {
        html += `<optgroup label="Préstamos a mi nombre (Vincular crédito):">`;
        fixedDebts.forEach(d => { html += `<option value="${escA(d.id)}">${esc(stripLeadingEmoji(d.name))}</option>`; });
        html += `</optgroup>`;
    }
    select.innerHTML = html;
    syncNewReceivableOriginUI(true);
};

window.openReceivablesModal = () => {
    const rModal = document.getElementById('receivables-modal');
    if (!rModal) return;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    newRecvUserTouchedDueDate = false;
    document.getElementById('debts-receivable-view')?.classList.remove('hidden');
    renderReceivablesBreakdown();
    populateReceivableAccounts();
    
    const recvCatSel = document.getElementById('new-recv-category');
    if (recvCatSel) {
        const list = [...(financeData.categories['income'] || [])].filter(c => !c.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
        let html = '';

        if (list.length === 0) {
            html = `<option value="">Crea una categoría en la pestaña Presupuesto</option>`;
        } else {
            list.forEach(cat => {
                const labelCat = esc(cleanCatName(cat.name));
                const labelCatAttr = escA(cleanCatName(cat.name));
                const rawCatAttr = escA(cat.name);
                const subs = Array.isArray(cat.subcategories) ? [...cat.subcategories].filter(s => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' })) : [];
                if (subs.length > 0) {
                    html += `<optgroup label="${labelCatAttr}">`;
                    html += `<option value="${rawCatAttr}::General">${labelCat} (General)</option>`;
                    subs.forEach(sub => {
                        html += `<option value="${rawCatAttr}::${escA(sub.name)}">↳ ${esc(cleanCatName(sub.name))}</option>`;
                    });
                    html += `</optgroup>`;
                } else {
                    html += `<option value="${rawCatAttr}::General">${labelCat}</option>`;
                }
            });
        }
        recvCatSel.innerHTML = html;
    }
    
    syncNewReceivableOriginUI(false);
    hasUnsavedChanges = false;
    rModal.classList.remove('hidden');
};

document.getElementById('back-to-accounts-btn')?.addEventListener('click', () => {
    document.getElementById('account-detail-view')?.classList.add('hidden');
    document.getElementById('accounts-list-view')?.classList.remove('hidden');
    if (lastAccountViewOrigin === 'home') {
        forceCloseAllModals();
        document.getElementById('accounts-list-view')?.classList.remove('hidden');
    }
    else if (lastAccountViewOrigin === 'analytics') { document.getElementById('accounts-modal')?.classList.add('hidden'); document.getElementById('analytics-modal')?.classList.remove('hidden'); }
    else if (lastAccountViewOrigin === 'credit_card') { document.getElementById('accounts-modal')?.classList.add('hidden'); document.getElementById('cards-modal')?.classList.remove('hidden'); }
    else if (lastAccountViewOrigin === 'debt') { document.getElementById('accounts-modal')?.classList.add('hidden'); document.getElementById('debts-modal')?.classList.remove('hidden'); }
    else if (lastAccountViewOrigin === 'receivable') { document.getElementById('accounts-modal')?.classList.add('hidden'); openReceivablesModal(); }
});

document.querySelectorAll('#debts-type-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#debts-type-pills .pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        const type = btn.getAttribute('data-type');
        if (type === 'payable') {
            document.getElementById('debts-payable-view').classList.remove('hidden');
            document.getElementById('debts-receivable-view').classList.add('hidden');
        } else {
            document.getElementById('debts-payable-view').classList.add('hidden');
            document.getElementById('debts-receivable-view').classList.remove('hidden');
            renderReceivablesBreakdown();
            populateReceivableAccounts();
        }
    });
});

document.getElementById('new-recv-type')?.addEventListener('change', () => syncNewReceivableOriginUI(false));
document.getElementById('new-recv-account')?.addEventListener('change', () => syncNewReceivableOriginUI(true));
document.getElementById('new-recv-due-date')?.addEventListener('change', (ev) => {
    if (ev.isTrusted) newRecvUserTouchedDueDate = true;
});
['new-recv-amount', 'new-recv-installments', 'new-recv-zero-interest', 'new-recv-rate', 'new-recv-rate-type', 'new-recv-fianza', 'new-recv-fianza-type', 'new-recv-repay-mode', 'new-recv-waive-interest', 'new-recv-fixed-debt-mode'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
        if (id === 'new-recv-installments') {
            const srcAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(document.getElementById('new-recv-account')?.value));
            const zChk = document.getElementById('new-recv-zero-interest');
            const rInp = document.getElementById('new-recv-rate');
            if (srcAcc && srcAcc.category === 'credit_card' && zChk) {
                const inst = Math.max(1, parseInt(el.value, 10) || 1);
                const zeroMax = Math.max(1, parseInt(srcAcc.zeroInterestMax, 10) || 1);
                const defR = parseFloat(srcAcc.rate) || 0;
                zChk.checked = inst <= zeroMax || defR <= 0;
                if (rInp) rInp.value = (!zChk.checked && defR > 0) ? formatNumberInput(defR) : '0';
            }
        }
        syncNewReceivableOriginUI(false);
    });
    el.addEventListener('change', () => {
        if (id === 'new-recv-zero-interest') {
            const srcAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(document.getElementById('new-recv-account')?.value));
            const rInp = document.getElementById('new-recv-rate');
            if (rInp && srcAcc) {
                const defR = srcAcc.category === 'credit_card' ? (parseFloat(srcAcc.rate) || 0) : (parseFloat(srcAcc.debtRate) || 0);
                rInp.value = (!el.checked && defR > 0) ? formatNumberInput(defR) : '0';
            }
        }
        syncNewReceivableOriginUI(false);
    });
});

document.getElementById('new-receivable-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawName = document.getElementById('new-recv-name').value.trim();
    const amount = parseMoneyInput(document.getElementById('new-recv-amount').value);
    const type = document.getElementById('new-recv-type')?.value || 'loan';
    const rawDueDate = String(document.getElementById('new-recv-due-date')?.value || '').trim();
    let cxcDueDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDueDate) ? rawDueDate : '';
    
    if (!rawName || amount <= 0) return;

    const accId = 'CxC_' + rawName.replace(/\s+/g, '_');
    let targetAcc = financeData.customAccounts.find(a => a.id === accId);

    const now = new Date();
    const mId = getMonthId(now);
    const txId = typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime()) : now.getTime();
    const dateStr = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
    let finalRecordedAmt = amount;
    let confirmSubtitle = type === 'sale' ? 'Venta al cobro causada' : 'Préstamo a favor';
    let bridgeOriginLabel = '';

    if (!targetAcc) {
        targetAcc = { 
            id: accId, 
            name: `Me debe: ${rawName}`, 
            category: 'asset', 
            isDefault: false, 
            showWhenZero: false, 
            isLiquid: false,
            excludeFromLiquidity: true,
            cxcDueDate: ''
        };
        financeData.customAccounts.push(targetAcc);
    }

    if (type === 'loan') {
        const sourceAcc = document.getElementById('new-recv-account')?.value || 'adjustment';
        const srcObj = sourceAcc !== 'adjustment' ? (financeData.customAccounts || []).find(a => String(a.id) === String(sourceAcc)) : null;

        if (sourceAcc === 'adjustment') {
            financeData.transactions.push({
                id: txId, monthId: mId, type: 'income', status: 'closed',
                account: accId, description: 'Saldo Inicial (Préstamo a favor)', amount: amount,
                date: dateStr, isAdjustment: true, cxcDueDate
            });
        } else if (srcObj && isLiabilityCategory(srcObj.category)) {
            const repayMode = document.getElementById('new-recv-repay-mode')?.value || 'direct_to_lender';
            const cleanSrc = stripLeadingEmoji(srcObj.name);
            bridgeOriginLabel = cleanSrc;
            if (!cxcDueDate) cxcDueDate = computeSuggestedLiabilityPayIso(srcObj);

            if (srcObj.category === 'debt' && srcObj.debtType !== 'revolving') {
                const fixedMode = document.getElementById('new-recv-fixed-debt-mode')?.value || 'mirror_existing';
                confirmSubtitle = `Crédito respaldado • ${cleanSrc}`;
                if (fixedMode === 'mirror_existing') {
                    financeData.transactions.push({
                        id: txId, monthId: mId, type: 'income', status: 'closed',
                        account: accId,
                        description: `Crédito ${cleanSrc} a cargo de ${rawName}`,
                        amount: amount,
                        date: dateStr,
                        isAdjustment: true,
                        isBridgeCredit: true,
                        linkedLiabilityId: srcObj.id,
                        cxcRepaymentMode: repayMode,
                        cxcDueDate
                    });
                } else {
                    srcObj.debtOriginal = round2((srcObj.debtOriginal || 0) + amount);
                    financeData.transactions.push({
                        id: txId, monthId: mId, type: 'transfer', status: 'closed',
                        account: srcObj.id, toAccount: accId,
                        description: `Desembolso ${cleanSrc} para ${rawName}`,
                        amount: amount,
                        date: dateStr,
                        isAdjustment: false,
                        isBridgeCredit: true,
                        cxcRepaymentMode: repayMode,
                        cxcDueDate
                    });
                }
            } else {
                const inst = Math.max(1, parseInt(document.getElementById('new-recv-installments')?.value, 10) || 1);
                const isZero = !!document.getElementById('new-recv-zero-interest')?.checked;
                const rateVal = isZero ? 0 : parseMoneyInput(document.getElementById('new-recv-rate')?.value);
                const rateType = document.getElementById('new-recv-rate-type')?.value || (srcObj.category === 'credit_card' ? 'monthly' : 'annual');
                const fianzaVal = parseMoneyInput(document.getElementById('new-recv-fianza')?.value);
                const fianzaType = document.getElementById('new-recv-fianza-type')?.value || 'cop';
                const fianzaAmt = (fianzaVal > 0 && typeof calculateFianzaAmount === 'function')
                    ? calculateFianzaAmount(amount, fianzaVal, fianzaType === 'pct' ? 'pct' : 'cop', false)
                    : 0;
                const financedPrincipal = round2(amount + fianzaAmt);
                finalRecordedAmt = financedPrincipal;
                const amort = typeof calculateAmortization === 'function'
                    ? calculateAmortization(financedPrincipal, inst, rateVal, rateType)
                    : { payment: round2(financedPrincipal / inst), totalWithInterest: financedPrincipal };
                const waiveInterest = Boolean(srcObj.category === 'credit_card' && inst > 1 && !isZero && rateVal > 0 && document.getElementById('new-recv-waive-interest')?.checked);

                confirmSubtitle = srcObj.category === 'credit_card' ? `Tarjeta prestada • ${cleanSrc}` : `Cupo prestado • ${cleanSrc}`;
                let descText = `${srcObj.category === 'credit_card' ? 'Compra con' : 'Cupo'} ${cleanSrc} (${rawName})`;
                if (fianzaAmt > 0) descText += ` (+Fianza ${formatCompact(fianzaAmt)})`;

                financeData.transactions.push({
                    id: txId, monthId: mId, type: 'transfer', status: 'closed',
                    account: srcObj.id, toAccount: accId,
                    description: descText,
                    amount: financedPrincipal,
                    ...(fianzaAmt > 0 ? { basePurchaseAmount: amount, fianzaAmount: fianzaAmt, fianzaRate: fianzaVal, fianzaType: fianzaType === 'pct' ? 'pct' : 'cop' } : {}),
                    date: dateStr,
                    isAdjustment: false,
                    isBridgeCredit: true,
                    cxcRepaymentMode: repayMode,
                    cxcWaiveInterest: waiveInterest,
                    installments: inst,
                    paidInstallments: 0,
                    rate: rateVal,
                    rateType,
                    zeroInterest: isZero || rateVal === 0,
                    monthlyQuota: amort.payment,
                    totalWithInterest: amort.totalWithInterest,
                    cxcDueDate
                });
            }
        } else {
            financeData.transactions.push({
                id: txId, monthId: mId, type: 'transfer', status: 'closed',
                account: sourceAcc, toAccount: accId, description: `Préstamo a ${rawName}`, amount: amount,
                date: dateStr, isAdjustment: false, cxcDueDate
            });
        }
    } else if (type === 'sale') {
        const catVal = document.getElementById('new-recv-category')?.value || 'Otros Ingresos::General';
        const [catName, subName] = catVal.split('::');
        financeData.transactions.push({
            id: txId, monthId: mId, type: 'income', status: 'closed',
            account: accId, category: catName, subcategory: subName || 'General',
            description: `Venta / Servicio por cobrar (${rawName})`, amount: amount,
            date: dateStr,
            isAdjustment: false,
            isCreditSale: true,
            cxcDueDate
        });
    }

    if (cxcDueDate) targetAcc.cxcDueDate = cxcDueDate;

    if (typeof syncCxcRealizedIncomes === 'function') syncCxcRealizedIncomes(accId);
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    newRecvUserTouchedDueDate = false;
    e.target.reset();
    syncNewReceivableOriginUI(true);
    setTimeout(() => e.target.closest('details')?.removeAttribute('open'), 50);
    hasUnsavedChanges = false;
    updateDashboard();
    renderReceivablesBreakdown();
    window.syncNativeLocalNotifications?.();

    if (typeof window.openBentoConfirmModal === 'function') {
        const escC = window.escapeHtml || ((s) => String(s ?? ''));
        const safeDebtor = escC(rawName);
        const safeOrigin = escC(bridgeOriginLabel);
        const msgBody = type === 'sale'
            ? `Se causó la venta por cobrar de <b>${formatMoney(finalRecordedAmt)}</b> a nombre de <b>${safeDebtor}</b> en tu Patrimonio. El ingreso real se sumará a tu flujo del mes cuando registres el cobro.`
            : (bridgeOriginLabel
                ? `Se registró el respaldo por cobrar de <b>${formatMoney(finalRecordedAmt)}</b> a nombre de <b>${safeDebtor}</b> vinculado a <b>${safeOrigin}</b> (efecto neutro en tu Patrimonio Neto).`
                : `La deuda a favor de <b>${formatMoney(finalRecordedAmt)}</b> a nombre de <b>${safeDebtor}</b> fue registrada con éxito.`);
        window.openBentoConfirmModal({
            title: 'Deuda a favor registrada',
            subtitle: confirmSubtitle,
            message: msgBody,
            confirmText: 'Entendido',
            cancelText: '', 
            danger: false,
            onConfirm: () => {}
        });
    }
});

// Planificador de Salida de Deudas v2 (Avalancha / Híbrida / Bola de Nieve)
function renderDebtPlanner() {
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const methodSelEl = document.getElementById('planner-method');
    const strategy = methodSelEl?.value || 'avalanche';
    const extraMonthly = parseMoneyInput(document.getElementById('planner-extra-monthly')?.value) || 0;
    const primaMode = document.getElementById('planner-prima-mode')?.value || 'both';

    const triggerTextEl = document.querySelector('#bento-trigger-planner-method .bento-trigger-text');
    if (methodSelEl && triggerTextEl) {
        const selOpt = methodSelEl.options[methodSelEl.selectedIndex];
        if (selOpt) triggerTextEl.textContent = selOpt.textContent;
    }

    const extrasListEl = document.getElementById('planner-extras-tags');
    if (extrasListEl) {
        extrasListEl.innerHTML = (financeData.plannerExtras || []).map((ex, i) => `
            <span class="widget-badge" style="display:inline-flex; align-items:center; gap:6px;">
                ${esc(ex.month)}: <b>${formatCompact(ex.amount)}</b>
                <button type="button" data-lumen-cmd="removePlannerExtra" data-lumen-args='[${i}]' style="color:var(--negative); background:none; border:none; cursor:pointer; font-weight:bold;">✕</button>
            </span>`).join('');
    }

    const simData = computeDebtPlannerSimulation({
        monthId: getMonthId(viewDate),
        strategy,
        extraMonthly,
        primaMode
    });
    const { activeDebts, excludedZeroRateDebts, baseRes, optRes, comparison } = simData;

    const warnBox = document.getElementById('planner-zero-rate-warning');
    if (warnBox) {
        if (excludedZeroRateDebts.length > 0) {
            const excludedNames = excludedZeroRateDebts.map(d => `${esc(d.name)} (${formatCompact(d.bal)})`).join(', ');
            warnBox.classList.remove('hidden');
            warnBox.innerHTML = `
                <div style="display:flex; align-items:flex-start; gap:8px;">
                    <span style="color:#d97706; display:inline-flex; margin-top:1px; flex-shrink:0;">${renderIcon('alert', 16)}</span>
                    <div>
                        <strong style="display:block; color:#d97706; margin-bottom:2px;">Plan Incompleto • Obligaciones al 0% excluidas</strong>
                        <span style="color:var(--text-muted);">Se excluyeron <b>${excludedNames}</b> porque registran tasa <b>0%</b> o no tienen % de interés configurado. Financieramente no conviene acelerar deudas sin costo financiero.</span>
                    </div>
                </div>
            `;
        } else {
            warnBox.classList.add('hidden');
            warnBox.innerHTML = '';
        }
    }

    const matrixEl = document.getElementById('planner-strategy-matrix');

    if (activeDebts.length === 0 || !baseRes || !optRes) {
        if (matrixEl) {
            matrixEl.classList.add('hidden');
            matrixEl.innerHTML = '';
        }
        const scheduleEl = document.getElementById('planner-schedule-body');
        if (scheduleEl) {
            scheduleEl.innerHTML = `
                <div style="background:var(--card-inner-bg); border:1px dashed var(--border-color); border-radius:14px; padding:18px 14px; text-align:center; color:var(--text-muted); font-size:0.7812rem; font-weight:600;">
                    No hay deudas con tasa de interés vigentes
                </div>`;
        }
        document.getElementById('planner-base-months').innerText = '-';
        document.getElementById('planner-base-interest').innerText = '-';
        document.getElementById('planner-accel-months').innerText = '-';
        document.getElementById('planner-accel-interest').innerText = '-';
        document.getElementById('planner-interest-saved').innerText = '$ 0,00';
        document.getElementById('planner-freedom-date').innerText = '-';
        lastPlannerScheduleText = '';
        return;
    }

    const hasFixedFees = (baseRes.fixedFees || 0) > 0;
    const costPrefix = hasFixedFees ? 'Costo' : 'Int';

    document.getElementById('planner-base-months').innerText = baseRes.isUnpayable ? 'Impagable (+30 años)' : `${baseRes.months} meses`;
    document.getElementById('planner-base-interest').innerText = baseRes.isUnpayable ? `${costPrefix}: Infinito` : `${costPrefix}: ${formatMoney(baseRes.interest)}`;
    document.getElementById('planner-base-interest').className = 'negative';

    document.getElementById('planner-accel-months').innerText = optRes.isUnpayable ? 'Impagable (+30 años)' : `${optRes.months} meses`;
    document.getElementById('planner-accel-interest').innerText = optRes.isUnpayable ? `${costPrefix}: Infinito` : `${costPrefix}: ${formatMoney(optRes.interest)}`;

    const savedEl = document.getElementById('planner-interest-saved');
    if (baseRes.isUnpayable) {
        savedEl.innerHTML = `<span style="display:inline-flex; align-items:center; gap:5px; color:var(--sem-danger);">${renderIcon('alert', 15)} Salva tu vida financiera</span>`;
        savedEl.style.color = 'var(--sem-danger)';
    } else {
        savedEl.innerText = formatMoney(Math.max(0, round2(baseRes.interest - optRes.interest)));
        savedEl.style.color = 'var(--hero-ink)';
    }
    document.getElementById('planner-freedom-date').innerText = optRes.isUnpayable
        ? '+30 años'
        : `${getShortMonthLabel(optRes.freedomDate)} ${optRes.freedomDate.getFullYear()}`;

    if (matrixEl && comparison) {
        const cols = [comparison.avalanche, comparison.hybrid, comparison.snowball];
        const colsHtml = cols.map(item => {
            const isSelected = item.key === strategy;
            const freedomShort = item.isUnpayable
                ? '+30 años'
                : `${item.months} mes${item.months === 1 ? '' : 'es'} · ${getShortMonthLabel(item.freedomDate)} ${String(item.freedomDate.getFullYear()).slice(-2)}`;
            const firstWinTxt = item.firstWinMonth ? `1.ª victoria: Mes ${item.firstWinMonth}` : 'Sin cierre';
            const mainMetric = baseRes.isUnpayable
                ? `Costo ${formatCompact(item.interest)}`
                : `Ahorra ${formatCompact(item.totalSaved)}`;
            const motCostHtml = item.isUnpayable
                ? `<span class="pe-strat-cost negative">Insuficiente</span>`
                : (item.motivationCost <= 0
                    ? `<span class="pe-strat-cost positive">Óptimo ($0 extra)</span>`
                    : `<span class="pe-strat-cost" style="color:var(--sem-alert);">+${formatCompact(item.motivationCost)} vs. óptimo</span>`);

            return `
                <button type="button" class="pe-strat-row ${isSelected ? 'is-active' : ''}" data-planner-strat="${esc(item.key)}">
                    <div class="pe-strat-left">
                        <span class="pe-strat-title">${esc(item.label)}${isSelected ? ' · Activa' : ''}</span>
                        <span class="pe-strat-sub">${esc(freedomShort)} · ${esc(firstWinTxt)}</span>
                    </div>
                    <div class="pe-strat-right">
                        <strong class="pe-strat-save privacy-sensitive">${mainMetric}</strong>
                        ${motCostHtml}
                    </div>
                </button>
            `;
        }).join('');

    let verdictHtml = '';
    if (!comparison.hasMultipleDebts) {
        verdictHtml = `<strong style="color:var(--text-main);">1 obligación activa:</strong> las 3 estrategias aplican el mismo plan acelerado sobre tu deuda vigente.`;
    } else if (comparison.areAllIdentical) {
        const noExtrasConfigured = extraMonthly <= 0 && primaMode === 'none' && (financeData.plannerExtras || []).length === 0;
        verdictHtml = noExtrasConfigured
            ? `<strong style="color:var(--text-main);">Resultados idénticos hoy:</strong> agrega un <b>Extra Fijo Mensual</b> o activa <b>Primas</b> para ver cómo se separan tiempos y ahorro.`
            : `<strong style="color:var(--positive);">Alineación ideal:</strong> tu deuda más rápida de cerrar también es la más costosa; las 3 rutas coinciden en el óptimo matemático.`;
    } else if (strategy === 'avalanche') {
        const diffVsSnow = Math.max(0, round2(comparison.snowball.interest - comparison.avalanche.interest));
        const hybFaster = comparison.hybrid.firstWinMonth && comparison.avalanche.firstWinMonth && comparison.hybrid.firstWinMonth < comparison.avalanche.firstWinMonth;
        verdictHtml = `<strong style="color:var(--positive);">Máximo ahorro activo:</strong> pagas <b class="privacy-sensitive" style="white-space:nowrap;">${formatMoney(diffVsSnow)}</b> menos que en Bola de Nieve.${hybFaster ? ` Si buscas liberar caja antes, <b>Híbrida</b> logra tu 1.ª victoria en el <b>Mes ${comparison.hybrid.firstWinMonth}</b> (${comparison.hybrid.motivationCost > 0 ? `costo: ${formatMoney(comparison.hybrid.motivationCost)}` : '$0 extra'}).` : ''}`;
        } else if (strategy === 'hybrid') {
            const saveVsSnow = Math.max(0, round2(comparison.snowball.interest - comparison.hybrid.interest));
            verdictHtml = `<strong style="color:var(--text-main);">Equilibrio Impulso + Tasa:</strong> 1.ª deuda liquidada en <b>Mes ${comparison.hybrid.firstWinMonth || '-'}</b>${comparison.hybrid.firstWinName ? ` (${esc(comparison.hybrid.firstWinName)})` : ''} con costo de motivación de <b>${comparison.hybrid.motivationCost > 0 ? formatMoney(comparison.hybrid.motivationCost) : '$0'}</b> frente a Avalancha${saveVsSnow > 0 ? ` y ahorrando <b class="positive">${formatMoney(saveVsSnow)}</b> vs. Bola de Nieve` : ''}.`;
        } else {
            const saveSwitchingHybrid = Math.max(0, round2(comparison.snowball.interest - comparison.hybrid.interest));
            verdictHtml = `<strong style="color:#d97706;">Costo de elegir motivación:</strong> priorizar solo menor saldo te cuesta <b>${formatMoney(comparison.snowball.motivationCost)}</b> adicionales frente a Avalancha${saveSwitchingHybrid > 0 ? `. Cambiando a <b>Híbrida</b> recuperas <b class="positive">${formatMoney(saveSwitchingHybrid)}</b> sin perder impulso` : ''}.`;
        }

        let feesBreakdownHtml = '';
        if (hasFixedFees && !baseRes.isUnpayable && !optRes.isUnpayable) {
            const savedPureInt = Math.max(0, round2(baseRes.pureInterest - optRes.pureInterest));
            const savedFees = Math.max(0, round2(baseRes.fixedFees - optRes.fixedFees));
            feesBreakdownHtml = `<div style="margin-top:5px; font-size:0.6562rem; color:var(--text-muted);">Desglose del ahorro: <b class="positive">${formatMoney(savedPureInt)}</b> en intereses + <b class="positive">${formatMoney(savedFees)}</b> en seguros/cargos fijos mensuales.</div>`;
        }

        matrixEl.classList.remove('hidden');
        matrixEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin-bottom:7px;">
                <strong style="font-size:0.8125rem; font-weight:800; color:var(--text-main);">Comparativa de Estrategias</strong>
                <span style="font-size:0.6875rem; font-weight:600; color:var(--text-muted);">Toca para activar</span>
            </div>
            <div class="pe-strat-list">${colsHtml}</div>
            <div class="pe-strat-verdict">
                ${verdictHtml}
                ${feesBreakdownHtml}
            </div>
        `;
    }

    const scheduleContainer = document.getElementById('planner-schedule-body');
    if (scheduleContainer) {
        scheduleContainer.innerHTML = optRes.schedule.map(r => `
            <div style="background:var(--card-inner-bg); border:1px solid var(--border-color); border-radius:14px; padding:10px 12px; display:flex; flex-direction:column; gap:7px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                        <span style="background:var(--accent-soft); color:var(--accent); font-size:0.6562rem; font-weight:800; padding:0.1875rem 0.5rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.4375rem 0.4375rem 0.25rem; border:none; border-left:2.5px solid var(--accent); text-transform:uppercase; flex-shrink:0;">${esc(r.monthStr)}</span>
                        <strong style="font-size:0.7812rem; font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(r.targetName)}</strong>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                        <small style="display:block; font-size:0.5938rem; font-weight:700; color:var(--text-muted); text-transform:uppercase;">Pago Tot.</small>
                        <strong class="privacy-sensitive" style="font-size:0.7812rem; font-weight:800; color:var(--text-main); white-space:nowrap; font-variant-numeric:tabular-nums;">${formatMoneyHtml(r.pay)}</strong>
                    </div>
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:clamp(4px, 1.6vw, 7px); padding-top:7px; border-top:1px dashed var(--border-color); font-size:0.6875rem;">
                    <div style="min-width:0;">
                        <small style="display:block; font-size:0.5938rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${hasFixedFees ? 'Int. + Seg.' : 'Interés'}</small>
                        <strong class="negative privacy-sensitive" style="display:block; font-size:clamp(0.625rem, 2.8vw, 0.7188rem); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:tabular-nums;">${formatMoneyHtml(r.int)}</strong>
                    </div>
                    <div style="min-width:0; text-align:center;">
                        <small style="display:block; font-size:0.5938rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Saldo Enfoque</small>
                        <strong class="privacy-sensitive" style="display:block; font-size:clamp(0.625rem, 2.8vw, 0.7188rem); color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:tabular-nums;">${formatMoneyHtml(r.focusRem)}</strong>
                    </div>
                    <div style="min-width:0; text-align:right;">
                        <small style="display:block; font-size:0.5938rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Saldo Global</small>
                        <strong class="privacy-sensitive" style="display:block; font-size:clamp(0.625rem, 2.8vw, 0.7188rem); color:var(--accent); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-variant-numeric:tabular-nums;">${formatMoneyHtml(r.rem)}</strong>
                    </div>
                </div>
            </div>
        `).join('');
    }

    const stratTitle = strategy === 'hybrid' ? 'Híbrida (Impulso + Tasa)' : (strategy === 'snowball' ? 'Bola de Nieve (Saldo)' : 'Avalancha (Tasa y Seguros)');
    const summaryHeader = `Plan Lumen (${stratTitle}) | Libertad: ${optRes.isUnpayable ? '+30 años' : `${getShortMonthLabel(optRes.freedomDate)} ${optRes.freedomDate.getFullYear()}`} | Ahorro: ${baseRes.isUnpayable ? 'N/A' : formatMoney(Math.max(0, round2(baseRes.interest - optRes.interest)))}`;
    lastPlannerScheduleText = [
        summaryHeader,
        ...optRes.schedule.map(r => `${r.monthStr} | ${r.targetName} | Pago: ${formatMoney(r.pay)} | Saldo Enfoque: ${formatMoney(r.focusRem)} | Saldo Global: ${formatMoney(r.rem)}`)
    ].join('\n');
}

window.selectPlannerStrategy = (strat) => {
    if (!['avalanche', 'hybrid', 'snowball'].includes(strat)) return;
    const sel = document.getElementById('planner-method');
    if (!sel || sel.value === strat) return;
    sel.value = strat;
    const triggerTextEl = document.querySelector('#bento-trigger-planner-method .bento-trigger-text');
    const selOpt = sel.options[sel.selectedIndex];
    if (triggerTextEl && selOpt) triggerTextEl.textContent = selOpt.textContent;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
};

document.getElementById('planner-strategy-matrix')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-planner-strat]');
    if (!btn) return;
    window.selectPlannerStrategy(btn.getAttribute('data-planner-strat'));
});

document.getElementById('open-debt-planner-btn')?.addEventListener('click', () => { document.getElementById('debt-planner-modal')?.classList.remove('hidden'); renderDebtPlanner(); });
document.getElementById('planner-method')?.addEventListener('change', renderDebtPlanner);
document.getElementById('planner-extra-monthly')?.addEventListener('input', renderDebtPlanner);
document.getElementById('planner-prima-mode')?.addEventListener('change', renderDebtPlanner);
document.getElementById('btn-add-planner-extra')?.addEventListener('click', () => {
    const m = document.getElementById('planner-oneoff-month').value, a = parseMoneyInput(document.getElementById('planner-oneoff-amount').value);
    if (!m || a <= 0) return;
    financeData.plannerExtras.push({ month: m, amount: a });
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('planner-oneoff-month').value = ''; document.getElementById('planner-oneoff-amount').value = '';
    renderDebtPlanner();
});
window.removePlannerExtra = (i) => { financeData.plannerExtras.splice(i, 1); localStorage.setItem('myFinances', JSON.stringify(financeData)); renderDebtPlanner(); };
document.getElementById('btn-copy-debt-plan')?.addEventListener('click', async () => { if (lastPlannerScheduleText && navigator.clipboard) { await navigator.clipboard.writeText(lastPlannerScheduleText); alert('Plan copiado al portapapeles.'); } });


// ============================================================
// FORMULARIOS Y DETALLE PROGRESIVOS POR MODO DE USO (v2.3.1)
// ============================================================
(() => {
    'use strict';

    const getActiveRank = () => {
        if (window.LumenModes?.getRank && window.LumenModes?.getMode) {
            return window.LumenModes.getRank(window.LumenModes.getMode());
        }
        const raw = document.documentElement.getAttribute('data-lumen-mode') || 'expert';
        return raw === 'essential' ? 1 : (raw === 'intermediate' ? 2 : 3);
    };

    const getModeRank = (modeName) => {
        if (window.LumenModes?.getRank) return window.LumenModes.getRank(modeName);
        return modeName === 'essential' ? 1 : (modeName === 'intermediate' ? 2 : 3);
    };

    const setMinMode = (el, minMode) => {
        if (el && el.getAttribute('data-min-mode') !== minMode) {
            el.setAttribute('data-min-mode', minMode);
        }
    };

    const markFieldGroupMinMode = (controlId, minMode) => {
        const ctrl = document.getElementById(controlId);
        if (!ctrl) return;
        const grp = ctrl.closest('.form-group, .switch-row') || ctrl;
        setMinMode(grp, minMode);
    };

    const isNodeAllowedInRank = (node, activeRank, stopRoot = document.body) => {
        let cur = node;
        while (cur && cur !== stopRoot && cur.nodeType === 1) {
            const minM = cur.getAttribute('data-min-mode');
            if (minM && getModeRank(minM) > activeRank) return false;
            const maxM = cur.getAttribute('data-max-mode');
            if (maxM && getModeRank(maxM) < activeRank) return false;
            cur = cur.parentElement;
        }
        return true;
    };

    const balanceFormRowsAndRequired = (formId, activeRank) => {
        const formEl = document.getElementById(formId);
        if (!formEl) return;

        // 1. Expandir columnas solitarias y ocultar filas .form-row sin campos visibles
        formEl.querySelectorAll('.form-row').forEach((row) => {
            const groups = Array.from(row.children).filter((ch) => ch.classList?.contains('form-group'));
            if (groups.length === 0) return;
            const visibleGroups = groups.filter((g) => !g.classList.contains('hidden') && isNodeAllowedInRank(g, activeRank, formEl));
            row.classList.toggle('lumen-mode-empty-group', visibleGroups.length === 0);
            groups.forEach((g) => { g.style.gridColumn = ''; });
            if (visibleGroups.length === 1 && groups.length > 1) {
                visibleGroups[0].style.gridColumn = '1 / -1';
            }
        });

        // 2. Evitar bloqueo de submit HTML5 cuando un campo required queda oculto por el modo
        formEl.querySelectorAll('input, select, textarea').forEach((ctrl) => {
            const allowed = isNodeAllowedInRank(ctrl, activeRank, formEl);
            if (!allowed) {
                if (ctrl.required) {
                    ctrl.dataset.origRequired = '1';
                    ctrl.required = false;
                }
            } else if (ctrl.dataset.origRequired === '1') {
                ctrl.required = true;
            }
        });
    };

    const syncCuentasFormsByMode = () => {
        const activeRank = getActiveRank();
        const isExpert = activeRank >= 3;

        // 1. Cuentas y Liquidez (#add-account-form)
        setMinMode(document.getElementById('new-account-advanced-accordion'), 'intermediate');
        setMinMode(document.getElementById('new-account-gmf-box'), 'expert');
        setMinMode(document.getElementById('new-account-mgmt-box'), 'expert');

        const accSubSel = document.getElementById('new-account-subtype');
        if (accSubSel) {
            const checkingOpt = accSubSel.querySelector('option[value="checking"]');
            if (checkingOpt) {
                checkingOpt.disabled = !isExpert;
                checkingOpt.hidden = !isExpert;
            }
            if (!isExpert && accSubSel.value === 'checking') {
                accSubSel.value = 'savings';
                accSubSel.dispatchEvent(new Event('change', { bubbles: true }));
            }
        }

        // 2. Tarjetas de Crédito (#new-card-form y #edit-card-form)
        ['new-card-cutoff', 'new-card-rate', 'new-card-rate-type', 'edit-card-cutoff', 'edit-card-rate', 'edit-card-rate-type', 'edit-card-initial-term', 'edit-card-initial-quota'].forEach((id) => {
            markFieldGroupMinMode(id, 'intermediate');
        });
        setMinMode(document.getElementById('new-card-initial-quota-group'), 'intermediate');
        setMinMode(document.getElementById('lumi-quincena-tip-card'), 'intermediate');
        setMinMode(document.getElementById('new-card-advanced-accordion'), 'intermediate');
        setMinMode(document.getElementById('edit-card-advanced-accordion'), 'intermediate');
    setMinMode(document.getElementById('new-sub-advanced-accordion'), 'intermediate');

        // 3. Préstamos y Deudas (#new-debt-form, #edit-debt-form y cabecera de #debts-modal)
        markFieldGroupMinMode('new-debt-type', 'expert');
        markFieldGroupMinMode('edit-debt-type', 'expert');
        ['new-debt-paid-quotes', 'new-debt-rate', 'new-debt-rate-type', 'edit-debt-paid-quotes', 'edit-debt-rate', 'edit-debt-rate-type'].forEach((id) => {
            markFieldGroupMinMode(id, 'intermediate');
        });
        setMinMode(document.getElementById('lumi-quincena-tip-debt'), 'intermediate');
        setMinMode(document.getElementById('new-debt-advanced-accordion'), 'expert');
        setMinMode(document.getElementById('edit-debt-advanced-accordion'), 'expert');

        const newDebtTypeSel = document.getElementById('new-debt-type');
        if (newDebtTypeSel && !isExpert && newDebtTypeSel.value !== 'fixed') {
            newDebtTypeSel.value = 'fixed';
            newDebtTypeSel.dispatchEvent(new Event('change', { bubbles: true }));
        }

        setMinMode(document.getElementById('debts-type-pills'), 'expert');
        setMinMode(document.getElementById('open-debt-planner-btn'), 'expert');
        setMinMode(document.getElementById('open-portfolio-buyout-from-debts'), 'expert');

        if (!isExpert) {
            const payableView = document.getElementById('debts-payable-view');
            const receivableView = document.getElementById('debts-receivable-view');
            if (payableView && receivableView && !receivableView.classList.contains('hidden')) {
                receivableView.classList.add('hidden');
                payableView.classList.remove('hidden');
                document.querySelectorAll('#debts-type-pills .pill-btn').forEach((b) => {
                    b.classList.toggle('active', b.getAttribute('data-type') === 'payable');
                });
            }
        }

        ['add-account-form', 'new-card-form', 'edit-card-form', 'new-debt-form', 'edit-debt-form'].forEach((fId) => {
            balanceFormRowsAndRequired(fId, activeRank);
        });
    };

    const syncAccountDetailByMode = (accountId = null) => {
        const activeRank = getActiveRank();
        const detailView = document.getElementById('account-detail-view');
        if (!detailView) return;

        // Conciliación dual (Ajuste silencioso vs. Movimiento real) -> desde Intermedio
        const recForm = document.getElementById('reconcile-form');
        if (recForm) {
            recForm.querySelectorAll('.segmented-control, .switch-row, [id*="reconcile-mode"], [class*="reconcile-mode"]').forEach((el) => {
                setMinMode(el, 'intermediate');
            });
            if (activeRank < 2) {
                const silentBtn = recForm.querySelector('[data-reconcile-mode="silent"], [data-rec-mode="adjustment"]');
                if (silentBtn && !silentBtn.classList.contains('active')) silentBtn.click();
                const realChk = recForm.querySelector('input[type="checkbox"][id*="real"]');
                if (realChk && realChk.checked) {
                    realChk.checked = false;
                    realChk.dispatchEvent(new Event('change', { bubbles: true }));
                }
            }
        }

        // Opciones avanzadas de cuenta líquida (4x1000 / Cuota de manejo) -> Experto
        detailView.querySelectorAll('.detail-acc-adv-accordion, .detail-acc-mgmt-wrap').forEach((el) => {
            setMinMode(el, 'expert');
            if (activeRank < 3 && el.tagName === 'DETAILS') el.open = false;
        });
        setMinMode(document.getElementById('account-detail-live-tips-slot'), 'intermediate');

        // Detalle de Tarjeta de Crédito
        setMinMode(document.getElementById('card-min-payment-box'), 'intermediate');
        setMinMode(document.getElementById('card-detail-live-tips-slot'), 'intermediate');
        detailView.querySelectorAll('.card-rev-extra-sim-accordion').forEach((el) => setMinMode(el, 'expert'));
        detailView.querySelectorAll('#card-extra-info button, #card-statement-overview button').forEach((btn) => {
            const probe = `${btn.id || ''} ${btn.textContent || ''}`;
            if (/cuadrar.*extracto|cargos.*extracto|csc/i.test(probe)) {
                setMinMode(btn, 'expert');
            }
        });

        // Detalle de Préstamo / Deuda
        setMinMode(document.getElementById('detail-debt-paid-ledger-box'), 'intermediate');
        setMinMode(document.getElementById('debt-prepaid-cycle-slot'), 'intermediate');
        setMinMode(document.getElementById('toggle-amortization-btn'), 'intermediate');
        setMinMode(document.getElementById('amortization-panel'), 'intermediate');
        if (activeRank < 2) {
            document.getElementById('amortization-panel')?.classList.add('hidden');
        }

        setMinMode(document.getElementById('revolving-limit-banner'), 'expert');
        setMinMode(document.getElementById('btn-revolving-new-purchase'), 'expert');
        setMinMode(document.getElementById('revolving-new-purchase-form'), 'expert');
        if (activeRank < 3) {
            document.getElementById('revolving-new-purchase-form')?.classList.add('hidden');
        }

        syncCuentasFormsByMode();
        if (accountId) {
            ['edit-card-form', 'edit-debt-form'].forEach((fId) => balanceFormRowsAndRequired(fId, activeRank));
        }
    };

    const bindAccountDetailModeWrapper = () => {
        const curOpenDetail = window.openAccountDetail;
        if (typeof curOpenDetail === 'function' && !curOpenDetail._modeCuentasWrapped) {
            const wrapped = function (accountId, originType = 'home') {
                const res = curOpenDetail.call(this, accountId, originType);
                syncAccountDetailByMode(accountId);
                return res;
            };
            wrapped._modeCuentasWrapped = true;
            wrapped._debtLedgerWrapped = curOpenDetail._debtLedgerWrapped;
            window.openAccountDetail = wrapped;
        }
    };

    // Etiquetar también el banner de conversión de ajustes pasados cuando se edita un ajuste
    document.addEventListener('lumen:tx-modal-open', () => {
        setTimeout(() => {
            setMinMode(document.getElementById('tx-adjustment-convert-banner'), 'intermediate');
        }, 10);
    });

    document.addEventListener('click', (ev) => {
        if (ev.target.closest('#drawer-accounts, #drawer-cards, #drawer-debts, #header-liquidity-trigger, #edit-card-settings-btn, #edit-debt-settings-btn, #accounts-modal summary, #cards-modal summary, #debts-modal summary')) {
            requestAnimationFrame(() => {
                bindAccountDetailModeWrapper();
                syncCuentasFormsByMode();
            });
        }
    }, true);

    window.addEventListener('lumen:mode-changed', () => {
        bindAccountDetailModeWrapper();
        syncCuentasFormsByMode();

        if (!document.getElementById('cards-modal')?.classList.contains('hidden') && typeof currentBalances !== 'undefined') {
            renderCardsBreakdown(currentBalances);
        }
        if (!document.getElementById('debts-modal')?.classList.contains('hidden') && typeof currentBalances !== 'undefined') {
            renderDebtsBreakdown(currentBalances);
        }
        const accModal = document.getElementById('accounts-modal');
        const detailView = document.getElementById('account-detail-view');
        if (accModal && !accModal.classList.contains('hidden') && detailView && !detailView.classList.contains('hidden') && window._lumenCurrentDetailCtx?.accountId) {
            window.openAccountDetail?.(window._lumenCurrentDetailCtx.accountId, window._lumenCurrentDetailCtx.originType || 'home');
        } else {
            syncAccountDetailByMode();
        }
    });

    const bootCuentasModes = () => {
        bindAccountDetailModeWrapper();
        syncCuentasFormsByMode();
        setTimeout(() => {
            bindAccountDetailModeWrapper();
            syncCuentasFormsByMode();
        }, 120);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootCuentasModes, { once: true });
    } else {
        bootCuentasModes();
    }
})();

globalThis.LumenViewCuentas = Object.freeze({
    renderAccountsBreakdown,
    renderCardsBreakdown,
    renderDebtsBreakdown,
    renderExpensesBreakdown,
    renderReceivablesBreakdown,
    renderDebtPlanner,
    openExpenseCategoryDetail: window.openExpenseCategoryDetail,
    renderCashFlowChart: window.renderCashFlowChart,
    openAccountDetail: window.openAccountDetail,
    deleteAccount: window.deleteAccount,
    shareCxcReminder: window.shareCxcReminder,
    openCxcWriteOffAction: window.openCxcWriteOffAction,
    openReceivablesModal: window.openReceivablesModal,
    selectPlannerStrategy: window.selectPlannerStrategy,
    removePlannerExtra: window.removePlannerExtra,
    openCardStatementChargeModal: window.openCardStatementChargeModal
});

// === RENOMBRAR CUENTAS, TC Y PRESTAMOS (v2.3.1-r11) ===
(() => {
    'use strict';
    if (globalThis.__lumenAccountRenameInit) return;
    globalThis.__lumenAccountRenameInit = true;

    const getCleanLabel = (raw) => {
        const str = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(raw || '') : String(raw || '');
        return str.replace(/[<>]/g, '').trim();
    };

    const isRenameAllowedAccount = (acc) => Boolean(
        acc
        && !String(acc.id || '').startsWith('CxC_')
        && ['asset', 'credit_card', 'debt'].includes(acc.category)
    );

    const closeRenameBox = () => {
        const box = document.getElementById('detail-account-rename-box');
        const inp = document.getElementById('detail-account-rename-input');
        box?.classList.add('hidden');
        if (inp) inp.value = '';
    };

    const syncRenameButtonForAccount = (accountId) => {
        const btn = document.getElementById('btn-rename-detail-account');
        closeRenameBox();
        if (!btn || typeof financeData === 'undefined') return;
        const acc = (financeData.customAccounts || []).find((a) => String(a.id) === String(accountId));
        btn.classList.toggle('hidden', !isRenameAllowedAccount(acc));
    };

    const openRenameBox = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return;
        const accountId = document.getElementById('reconcile-account-id')?.value || window._lumenCurrentDetailCtx?.accountId;
        const acc = (financeData.customAccounts || []).find((a) => String(a.id) === String(accountId));
        if (!isRenameAllowedAccount(acc)) return;

        const box = document.getElementById('detail-account-rename-box');
        const inp = document.getElementById('detail-account-rename-input');
        if (!box || !inp) return;

        const isVisible = !box.classList.contains('hidden');
        if (isVisible) {
            closeRenameBox();
            return;
        }

        inp.value = getCleanLabel(acc.name || acc.id);
        box.classList.remove('hidden');
        requestAnimationFrame(() => {
            inp.focus();
            try { inp.select(); } catch (_) {}
        });
    };

    const saveRenamedAccount = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return;
        const accountId = document.getElementById('reconcile-account-id')?.value || window._lumenCurrentDetailCtx?.accountId;
        const acc = (financeData.customAccounts || []).find((a) => String(a.id) === String(accountId));
        if (!isRenameAllowedAccount(acc)) return;

        const inp = document.getElementById('detail-account-rename-input');
        const newName = String(inp?.value || '').replace(/[<>]/g, '').trim().slice(0, 42);
        if (!newName) {
            window.showLumenToast?.('Escribe un nombre válido', 'warning');
            inp?.focus();
            return;
        }

        const currClean = getCleanLabel(acc.name || acc.id);
        if (newName === currClean) {
            closeRenameBox();
            return;
        }

        const newLower = newName.toLowerCase();
        const isDuplicate = (financeData.customAccounts || []).some((other) => (
            String(other.id) !== String(acc.id)
            && (getCleanLabel(other.name || other.id).toLowerCase() === newLower || String(other.id || '').trim().toLowerCase() === newLower)
        ));
        if (isDuplicate) {
            window.showLumenToast?.('Ya existe otra cuenta, tarjeta o préstamo con ese nombre', 'warning');
            inp?.focus();
            return;
        }

        acc.name = newName;
        localStorage.setItem('myFinances', JSON.stringify(financeData));

        closeRenameBox();
        if (typeof renderAccountSelects === 'function') renderAccountSelects();
        if (typeof updateDashboard === 'function') updateDashboard();

        if (acc.category === 'credit_card' && typeof renderCardsBreakdown === 'function') {
            renderCardsBreakdown(currentBalances);
        } else if (acc.category === 'debt' && typeof renderDebtsBreakdown === 'function') {
            let totalLoansDebt = 0;
            (financeData.customAccounts || []).forEach((item) => {
                if (item.category === 'debt' && (currentBalances?.[item.id] || 0) > 0) {
                    totalLoansDebt = round2(totalLoansDebt + currentBalances[item.id]);
                }
            });
            renderDebtsBreakdown(currentBalances, totalLoansDebt);
        }

        window.syncAndroidHomeWidgets?.();
        const origin = window._lumenCurrentDetailCtx?.originType || (typeof lastAccountViewOrigin !== 'undefined' ? lastAccountViewOrigin : 'home');
        if (typeof window.openAccountDetail === 'function') {
            window.openAccountDetail(acc.id, origin);
        }
        window.showLumenToast?.('Nombre actualizado correctamente', 'success');
    };

    const bindRenameHandlers = () => {
        const origOpen = window.openAccountDetail;
        if (typeof origOpen === 'function' && !origOpen._renameWrapped) {
            const wrapped = function (accountId, originType) {
                const res = origOpen.apply(this, arguments);
                syncRenameButtonForAccount(accountId);
                return res;
            };
            wrapped._renameWrapped = true;
            window.openAccountDetail = wrapped;
        }

        document.addEventListener('click', (ev) => {
            if (ev.target?.closest?.('#btn-rename-detail-account')) {
                ev.preventDefault();
                openRenameBox();
                return;
            }
            if (ev.target?.closest?.('#btn-save-detail-account-rename')) {
                ev.preventDefault();
                saveRenamedAccount();
                return;
            }
            if (ev.target?.closest?.('#btn-cancel-detail-account-rename')) {
                ev.preventDefault();
                closeRenameBox();
            }
        });

        document.addEventListener('keydown', (ev) => {
            if (ev.target?.id !== 'detail-account-rename-input') return;
            if (ev.key === 'Enter') {
                ev.preventDefault();
                saveRenamedAccount();
            } else if (ev.key === 'Escape') {
                ev.preventDefault();
                closeRenameBox();
            }
        });

        window.addEventListener('lumen:vault-locked', closeRenameBox);
    };

    if (typeof queueMicrotask === 'function') {
        queueMicrotask(bindRenameHandlers);
    } else {
        Promise.resolve().then(bindRenameHandlers);
    }
})();
// === FIN RENOMBRAR CUENTAS, TC Y PRESTAMOS ===

// ============================================================
// EXTENSION V2.3.1.1: NIVELADOR DE COMPRAS PENDIENTES VS. DEUDA REGISTRADA
// ============================================================
(() => {
    const removeDriftBanners = () => {
        document.querySelectorAll('.rev-drift-level-bar[data-drift-banner="1"]').forEach(el => el.remove());
    };

    const mountPendingDriftBanner = (accountId) => {
        removeDriftBanners();
        document.getElementById('pay-installment-box')?.classList.add('hidden');
        if (window.LumenSecurity?.isVaultLocked?.() || !window.LumenSettlement?.getPendingVsLedgerDrift) return;
        const acc = (financeData?.customAccounts || []).find(a => String(a.id) === String(accountId));
        if (!acc || (acc.category !== 'credit_card' && acc.debtType !== 'revolving')) return;

        const info = window.LumenSettlement.getPendingVsLedgerDrift(acc.id);
        if (!info || !info.hasDrift) return;

        const anchorList = acc.category === 'credit_card'
            ? document.getElementById('card-deferred-list')
            : document.getElementById('revolving-purchases-list');
        if (!anchorList) return;

        const insertTarget = anchorList.closest('details') || anchorList;
        if (!insertTarget.parentElement) return;

        const absDrift = Math.abs(info.drift);
        const signTxt = info.drift > 0 ? '+' : '-';
        const bar = document.createElement('div');
        bar.className = 'rev-drift-level-bar';
        bar.setAttribute('data-drift-banner', '1');
        bar.innerHTML = `
            <div style="min-width:0; flex:1; line-height:1.35;">
                <strong style="display:block; font-size:0.7188rem; color:var(--text-main);">Desfase heredado en compras: ${signTxt}${formatMoney(absDrift)}</strong>
                <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">Compras: <b class="privacy-sensitive">${formatMoney(info.pendingSum)}</b> \u00B7 Deuda real: <b class="privacy-sensitive">${formatMoney(info.ledgerBalance)}</b></small>
            </div>
            <button type="button" class="tx-settle-pill-btn is-primary" data-action="level-drift" style="flex:0 0 auto; padding:6px 11px;">Nivelar ahora</button>
        `;

        insertTarget.insertAdjacentElement('beforebegin', bar);
        bar.querySelector('[data-action="level-drift"]')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const res = window.LumenSettlement.levelPendingPurchasesToLedger(acc.id);
            if (res && res.ok) {
                updateDashboard();
                window.openAccountDetail?.(acc.id, typeof lastAccountViewOrigin !== 'undefined' ? lastAccountViewOrigin : 'debt');
                window.showLumenToast?.('Compras pendientes niveladas al centavo con tu deuda registrada', 'success');
            }
        });
    };

    const bindDriftLevelerWrapper = () => {
        const prevOpen = window.openAccountDetail;
        if (typeof prevOpen === 'function' && !prevOpen._driftWrappedV2311) {
            const wrapped = function (accountId, originType = 'home') {
                const out = prevOpen.call(this, accountId, originType);
                mountPendingDriftBanner(accountId);
                return out;
            };
            wrapped._driftWrappedV2311 = true;
            wrapped._proWrappedV231 = prevOpen._proWrappedV231;
            wrapped._debtLedgerWrapped = prevOpen._debtLedgerWrapped;
            window.openAccountDetail = wrapped;
        }
    };

    if (typeof queueMicrotask === 'function') {
        queueMicrotask(() => queueMicrotask(bindDriftLevelerWrapper));
    } else {
        setTimeout(bindDriftLevelerWrapper, 0);
    }

    window.addEventListener('lumen:vault-locked', removeDriftBanners);
})();


// ============================================================
// ENTREGA 3 (V2.3.2): BARRA BICOLOR «ESTE CORTE VS. CUOTAS FUTURAS»
// Y MODAL DE ABONO / LIQUIDACION / REDIFERIDO POR COMPRA INDIVIDUAL
// ============================================================
(() => {
    'use strict';

    const esc = (s) => (typeof window.escapeHtml === 'function'
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));

    const fmtMoney = (n) => (typeof formatMoney === 'function'
        ? formatMoney(Number(n) || 0)
        : ('$ ' + Math.round(Number(n) || 0).toLocaleString('es-CO')));

    const parseCop = (raw) => {
        if (typeof parseMoneyInput === 'function') return Math.max(0, round2(parseMoneyInput(raw) || 0));
        const d = String(raw || '').replace(/[^\d]/g, '');
        return d ? parseInt(d, 10) : 0;
    };

    const fmtInputDots = (n) => {
        const v = Math.max(0, round2(n || 0));
        if (v <= 0) return '';
        return typeof formatNumberInput === 'function' ? formatNumberInput(v) : Math.round(v).toLocaleString('es-CO');
    };

    window.renderCardSplitBalanceBar = (acc, currentBal, est) => {
        const datesEl = document.getElementById('detail-card-dates');
        const overviewEl = document.getElementById('card-statement-overview');
        if (!datesEl && !overviewEl) return;

        let slot = document.getElementById('card-split-balance-slot');
        if (!slot) {
            slot = document.createElement('div');
            slot.id = 'card-split-balance-slot';
            if (datesEl && datesEl.parentElement) {
                datesEl.insertAdjacentElement('afterend', slot);
            } else if (overviewEl && overviewEl.parentElement) {
                overviewEl.insertAdjacentElement('beforebegin', slot);
            }
        }

        if (window.LumenSecurity?.isVaultLocked?.() || typeof computeCardBalanceSplitSummary !== 'function') {
            slot.innerHTML = '';
            slot.classList.add('hidden');
            return;
        }

        const sp = computeCardBalanceSplitSummary(acc, currentBal, est);
        if (!sp || !sp.hasDebt) {
            slot.innerHTML = '';
            slot.classList.add('hidden');
            return;
        }

        slot.classList.remove('hidden');
        const futureNote = sp.futureDeferred > 0
            ? (sp.maxFutureQuotes > 0
                ? `Cuotas futuras (hasta ${sp.maxFutureQuotes} ${sp.maxFutureQuotes === 1 ? 'cuota' : 'cuotas'} m\u00e1s)`
                : 'Saldo diferido a pr\u00f3ximos cortes')
            : 'Todo el saldo vence en este corte';

        slot.innerHTML = `
            <div class="card-split-bar-wrap" aria-label="Desglose deuda de este corte frente a cuotas futuras">
                <div class="card-split-bar-track" aria-hidden="true">
                    <div class="card-split-seg is-due" style="width:${sp.duePct}%;"></div>
                    <div class="card-split-seg is-future" style="width:${sp.futurePct}%;"></div>
                </div>
                <div class="card-split-legend">
                    <div class="card-split-col">
                        <span class="card-split-label"><i class="card-split-dot is-due"></i>Este corte</span>
                        <strong class="privacy-sensitive">${esc(fmtMoney(sp.dueNow))}</strong>
                    </div>
                    <div class="card-split-col is-right">
                        <span class="card-split-label"><i class="card-split-dot is-future"></i>${esc(futureNote)}</span>
                        <strong class="privacy-sensitive">${esc(fmtMoney(sp.futureDeferred))}</strong>
                    </div>
                </div>
            </div>
        `;
    };

    let _cpmState = { cardId: '', txId: '', tab: 'extra', extraMode: 'reduce_term' };

    window.openCardPurchaseMutationModal = (cardId, txId) => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof simulateSingleCardPurchaseMutation !== 'function') return;
        const card = typeof getAccountObj === 'function' ? getAccountObj(cardId) : null;
        const pending = typeof getPendingCardPurchases === 'function' ? (getPendingCardPurchases(cardId) || []) : [];
        const item = pending.find((p) => String(p.tx.id) === String(txId));
        if (!card || !item) {
            if (typeof showToast === 'function') showToast('Esta compra ya no tiene cuotas pendientes.');
            return;
        }

        _cpmState = { cardId: String(cardId), txId: String(txId), tab: 'extra', extraMode: 'reduce_term' };

        let modalEl = document.getElementById('card-purchase-mutation-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'card-purchase-mutation-modal';
            modalEl.className = 'modal hidden';
            modalEl.style.zIndex = '1470';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.innerHTML = `
                <div class="modal-content sim-modal-shell" style="max-width:450px;">
                    <div class="sim-sheet-head">
                        <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                        <div class="sim-sheet-head-copy">
                            <h3 id="cpm-title">Gestionar compra</h3>
                            <small id="cpm-subtitle">--</small>
                        </div>
                        <button type="button" id="close-cpm-modal-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">\u2715</button>
                    </div>
                    <div class="sim-sheet-body" style="gap:11px;">
                        <div id="cpm-summary-strip" class="cpm-summary-strip"></div>

                        <div class="cpm-tabs" role="tablist">
                            <button type="button" class="cpm-tab-btn active" data-cpm-tab="extra">Abonar / Liquidar</button>
                            <button type="button" class="cpm-tab-btn" data-cpm-tab="reterm">Rediferir compra</button>
                        </div>

                        <div id="cpm-panel-extra" class="cpm-panel">
                            <div class="cpm-presets-row">
                                <button type="button" class="mini-action-btn" data-cpm-pct="100">Liquidar 100%</button>
                                <button type="button" class="mini-action-btn" data-cpm-pct="50">50% capital</button>
                                <button type="button" class="mini-action-btn" data-cpm-pct="25">25% capital</button>
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="cpm-extra-amount">Valor a abonar a esta compra ($)</label>
                                <input type="text" id="cpm-extra-amount" inputmode="numeric" autocomplete="off" placeholder="0" />
                            </div>
                            <div id="cpm-extra-mode-wrap" class="cpm-mode-row">
                                <button type="button" class="cpm-mode-btn active" data-cpm-mode="reduce_term">Reducir cuotas</button>
                                <button type="button" class="cpm-mode-btn" data-cpm-mode="reduce_quota">Reducir cuota mensual</button>
                            </div>
                            <div id="cpm-extra-preview" class="cpm-preview-box"></div>
                            <button type="button" id="btn-cpm-go-pay" class="btn btn-primary" style="width:100%;">Continuar pago en (+)</button>
                        </div>

                        <div id="cpm-panel-reterm" class="cpm-panel hidden">
                            <div class="form-row" style="gap:8px; margin:0;">
                                <div class="form-group" style="margin:0; flex:1;">
                                    <label for="cpm-reterm-inst">Nuevas cuotas restantes</label>
                                    <input type="number" id="cpm-reterm-inst" min="1" max="60" value="6" />
                                </div>
                                <div class="form-group" style="margin:0; flex:1;">
                                    <label for="cpm-reterm-rate">Nueva tasa (%)</label>
                                    <input type="number" id="cpm-reterm-rate" min="0" max="200" step="0.01" value="0" />
                                </div>
                                <div class="form-group" style="margin:0; flex:0 0 84px;">
                                    <label for="cpm-reterm-rtype">Tipo</label>
                                    <select id="cpm-reterm-rtype">
                                        <option value="annual">E.A.</option>
                                        <option value="monthly">M.V.</option>
                                    </select>
                                </div>
                            </div>
                            <div id="cpm-reterm-warnings"></div>
                            <div id="cpm-reterm-preview" class="cpm-preview-box"></div>
                            <button type="button" id="btn-cpm-apply-reterm" class="btn btn-primary" style="width:100%;">Aplicar rediferido a esta compra</button>
                            <button type="button" id="btn-cpm-undo-reterm" class="btn hidden" style="width:100%; background:var(--surface-subtle); color:var(--text-muted);">Deshacer \u00faltimo rediferido</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(modalEl);

            const closeCpm = () => modalEl.classList.add('hidden');
            modalEl.addEventListener('click', (e) => { if (e.target === modalEl) closeCpm(); });
            modalEl.querySelector('#close-cpm-modal-btn')?.addEventListener('click', closeCpm);

            modalEl.addEventListener('click', (ev) => {
                const tabBtn = ev.target.closest('[data-cpm-tab]');
                if (tabBtn) {
                    _cpmState.tab = tabBtn.getAttribute('data-cpm-tab') === 'reterm' ? 'reterm' : 'extra';
                    syncCpmUI();
                    return;
                }
                const modeBtn = ev.target.closest('[data-cpm-mode]');
                if (modeBtn) {
                    _cpmState.extraMode = modeBtn.getAttribute('data-cpm-mode') === 'reduce_quota' ? 'reduce_quota' : 'reduce_term';
                    syncCpmUI();
                    return;
                }
                const pctBtn = ev.target.closest('[data-cpm-pct]');
                if (pctBtn) {
                    const pct = Number(pctBtn.getAttribute('data-cpm-pct') || 100);
                    const pendNow = typeof getPendingCardPurchases === 'function' ? (getPendingCardPurchases(_cpmState.cardId) || []) : [];
                    const curIt = pendNow.find((p) => String(p.tx.id) === _cpmState.txId);
                    if (curIt) {
                        const targetAmt = pct >= 100 ? curIt.remCapital : round2(curIt.remCapital * (pct / 100));
                        const inp = modalEl.querySelector('#cpm-extra-amount');
                        if (inp) inp.value = fmtInputDots(targetAmt);
                        syncCpmUI();
                    }
                }
            });

            modalEl.querySelector('#cpm-extra-amount')?.addEventListener('input', (ev) => {
                if (typeof applyLiveDecimalFormatting === 'function') applyLiveDecimalFormatting(ev.target);
                syncCpmUI();
            });
            ['#cpm-reterm-inst', '#cpm-reterm-rate', '#cpm-reterm-rtype'].forEach((sel) => {
                modalEl.querySelector(sel)?.addEventListener('input', syncCpmUI);
                modalEl.querySelector(sel)?.addEventListener('change', syncCpmUI);
            });

            modalEl.querySelector('#btn-cpm-go-pay')?.addEventListener('click', () => {
                if (window.LumenSecurity?.isVaultLocked?.() || typeof window.openOmniModal !== 'function') return;
                const payAmt = parseCop(modalEl.querySelector('#cpm-extra-amount')?.value);
                if (payAmt <= 0) {
                    if (typeof showToast === 'function') showToast('Ingresa un monto mayor a $ 0 para abonar.');
                    return;
                }
                const cardObj = typeof getAccountObj === 'function' ? getAccountObj(_cpmState.cardId) : null;
                const pendNow = typeof getPendingCardPurchases === 'function' ? (getPendingCardPurchases(_cpmState.cardId) || []) : [];
                const curIt = pendNow.find((p) => String(p.tx.id) === _cpmState.txId);
                if (!cardObj || !curIt) return;

                const cleanCard = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(cardObj.name) : cardObj.name;
                const cleanDesc = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(curIt.tx.description || 'compra') : (curIt.tx.description || 'compra');
                const isFull = payAmt >= round2(curIt.remCapital - 0.5);
                const chosenStrategy = _cpmState.extraMode;
                const chosenTxId = _cpmState.txId;
                const safeAmt = Math.min(curIt.remCapital, payAmt);

                closeCpm();
                window.openOmniModal({
                    mode: 'create',
                    type: 'transfer',
                    title: isFull ? `Liquidar compra \u00b7 ${cleanCard}` : `Abono a compra \u00b7 ${cleanCard}`,
                    account: typeof getDefaultAccountId === 'function' ? getDefaultAccountId(true) : '',
                    toAccount: cardObj.id,
                    amount: safeAmt,
                    description: isFull ? `Liquidaci\u00f3n: ${cleanDesc}` : `Abono capital: ${cleanDesc}`,
                    lockType: true,
                    hideRecurrence: true,
                    autoSelectBilled: false
                });

                setTimeout(() => {
                    const modeSel = document.getElementById('transfer-payment-mode');
                    if (modeSel) {
                        modeSel.value = 'extraordinary';
                        modeSel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    const stratSel = document.getElementById('transfer-extra-strategy');
                    if (stratSel) {
                        stratSel.value = chosenStrategy;
                        stratSel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                    let matchedCb = null;
                    document.querySelectorAll('.transfer-alloc-check').forEach((cb) => {
                        const match = String(cb.value) === String(chosenTxId);
                        cb.checked = match;
                        if (match) matchedCb = cb;
                    });
                    if (matchedCb) matchedCb.dispatchEvent(new Event('change', { bubbles: true }));
                    const amtEl = document.getElementById('amount');
                    if (amtEl) {
                        amtEl.value = fmtInputDots(safeAmt);
                        amtEl.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                }, 45);
            });

            modalEl.querySelector('#btn-cpm-apply-reterm')?.addEventListener('click', () => {
                if (window.LumenSecurity?.isVaultLocked?.() || typeof applyCardPurchaseReterm !== 'function') return;
                const newInst = parseInt(modalEl.querySelector('#cpm-reterm-inst')?.value, 10) || 1;
                const newRate = parseFloat(modalEl.querySelector('#cpm-reterm-rate')?.value) || 0;
                const newType = modalEl.querySelector('#cpm-reterm-rtype')?.value === 'monthly' ? 'monthly' : 'annual';

                const res = applyCardPurchaseReterm({
                    cardId: _cpmState.cardId,
                    txId: _cpmState.txId,
                    newRemainingInstallments: newInst,
                    newRate,
                    newRateType: newType
                });
                if (!res || !res.success) {
                    if (typeof showToast === 'function') showToast(res?.reason || 'No se pudo rediferir la compra.');
                    return;
                }
                closeCpm();
                if (typeof updateDashboard === 'function') updateDashboard();
                if (typeof openAccountDetail === 'function') openAccountDetail(_cpmState.cardId, typeof lastAccountViewOrigin !== 'undefined' ? lastAccountViewOrigin : 'home');
                if (typeof showToast === 'function') showToast(`Compra rediferida a ${newInst} ${newInst === 1 ? 'cuota' : 'cuotas'} sin alterar meses pasados.`);
            });

            modalEl.querySelector('#btn-cpm-undo-reterm')?.addEventListener('click', () => {
                if (window.LumenSecurity?.isVaultLocked?.() || typeof undoLastCardPurchaseReterm !== 'function') return;
                const res = undoLastCardPurchaseReterm(_cpmState.txId);
                if (!res || !res.success) {
                    if (typeof showToast === 'function') showToast(res?.reason || 'No fue posible deshacer.');
                    return;
                }
                closeCpm();
                if (typeof updateDashboard === 'function') updateDashboard();
                if (typeof openAccountDetail === 'function') openAccountDetail(_cpmState.cardId, typeof lastAccountViewOrigin !== 'undefined' ? lastAccountViewOrigin : 'home');
                if (typeof showToast === 'function') showToast('Plan de cuotas original restaurado.');
            });
        }

        const cleanTitle = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(item.tx.description || 'Compra') : (item.tx.description || 'Compra');
        const cleanCard = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(card.name || 'Tarjeta') : (card.name || 'Tarjeta');
        modalEl.querySelector('#cpm-title').textContent = cleanTitle;
        modalEl.querySelector('#cpm-subtitle').textContent = `${cleanCard} \u00b7 Cuota ${item.paidInstallments + 1} de ${item.installments}`;

        modalEl.querySelector('#cpm-extra-amount').value = fmtInputDots(item.remCapital);
        modalEl.querySelector('#cpm-reterm-inst').value = String(Math.max(1, item.remainingInstallments));
        const initRate = item.zeroInterest ? (parseFloat(card.rate) || 0) : (parseFloat(item.rate) || 0);
        const initRType = item.zeroInterest ? (card.rateType || 'annual') : (item.rateType || 'monthly');
        modalEl.querySelector('#cpm-reterm-rate').value = String(initRate);
        modalEl.querySelector('#cpm-reterm-rtype').value = initRType === 'monthly' ? 'monthly' : 'annual';

        const syncCpmUI = () => {
            const pendNow = typeof getPendingCardPurchases === 'function' ? (getPendingCardPurchases(_cpmState.cardId) || []) : [];
            const curIt = pendNow.find((p) => String(p.tx.id) === _cpmState.txId);
            if (!curIt) return;

            modalEl.querySelectorAll('[data-cpm-tab]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-cpm-tab') === _cpmState.tab);
            });
            modalEl.querySelector('#cpm-panel-extra')?.classList.toggle('hidden', _cpmState.tab !== 'extra');
            modalEl.querySelector('#cpm-panel-reterm')?.classList.toggle('hidden', _cpmState.tab !== 'reterm');
            modalEl.querySelectorAll('[data-cpm-mode]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-cpm-mode') === _cpmState.extraMode);
            });

            const rateLabel = curIt.zeroInterest || (curIt.rate || 0) <= 0
                ? '0% sin inter\u00e9s'
                : `${String(curIt.rate).replace('.', ',')}% ${curIt.rateType === 'annual' ? 'E.A.' : 'M.V.'}`;

            modalEl.querySelector('#cpm-summary-strip').innerHTML = `
                <div><small>Capital pendiente</small><strong class="privacy-sensitive">${esc(fmtMoney(curIt.remCapital))}</strong></div>
                <div><small>Cuotas restantes</small><strong>${curIt.remainingInstallments} de ${curIt.installments}</strong></div>
                <div><small>Tasa vigente</small><strong>${esc(rateLabel)}</strong></div>
            `;

            if (_cpmState.tab === 'extra') {
                const rawAmt = parseCop(modalEl.querySelector('#cpm-extra-amount')?.value);
                const sim = simulateSingleCardPurchaseMutation({
                    cardId: _cpmState.cardId,
                    txId: _cpmState.txId,
                    kind: 'extra_capital',
                    extraAmount: rawAmt,
                    extraMode: _cpmState.extraMode
                });
                const box = modalEl.querySelector('#cpm-extra-preview');
                const modeWrap = modalEl.querySelector('#cpm-extra-mode-wrap');
                if (modeWrap) modeWrap.classList.toggle('hidden', Boolean(sim?.isFullPayoff));
                if (box && sim?.valid) {
                    box.innerHTML = sim.isFullPayoff
                        ? `
                            <div class="cpm-prev-row"><span>Estado tras pago</span><strong class="is-pos">Compra liquidada al 100%</strong></div>
                            <div class="cpm-prev-row"><span>Cuotas eliminadas</span><strong>${sim.before.months} ${sim.before.months === 1 ? 'cuota' : 'cuotas'}</strong></div>
                            <div class="cpm-prev-row"><span>Intereses futuros evitados</span><strong class="is-pos privacy-sensitive">${esc(fmtMoney(sim.delta.interestSaved))}</strong></div>
                        `
                        : `
                            <div class="cpm-prev-row"><span>Nuevo capital pendiente</span><strong class="privacy-sensitive">${esc(fmtMoney(sim.after.remCapital))}</strong></div>
                            <div class="cpm-prev-row"><span>Cuotas restantes</span><strong>${sim.before.months} \u2192 ${sim.after.months}${sim.delta.monthsSaved > 0 ? ` (-${sim.delta.monthsSaved})` : ''}</strong></div>
                            <div class="cpm-prev-row"><span>Pr\u00f3xima cuota est.</span><strong class="privacy-sensitive">${esc(fmtMoney(sim.after.firstQuota))}</strong></div>
                            <div class="cpm-prev-row"><span>Intereses ahorrados</span><strong class="is-pos privacy-sensitive">${esc(fmtMoney(sim.delta.interestSaved))}</strong></div>
                        `;
                }
            } else {
                const newInst = parseInt(modalEl.querySelector('#cpm-reterm-inst')?.value, 10) || 1;
                const newRate = parseFloat(modalEl.querySelector('#cpm-reterm-rate')?.value) || 0;
                const newType = modalEl.querySelector('#cpm-reterm-rtype')?.value === 'monthly' ? 'monthly' : 'annual';
                const sim = simulateSingleCardPurchaseMutation({
                    cardId: _cpmState.cardId,
                    txId: _cpmState.txId,
                    kind: 'reterm',
                    newRemainingInstallments: newInst,
                    newRate,
                    newRateType: newType
                });
                const warnBox = modalEl.querySelector('#cpm-reterm-warnings');
                if (warnBox) {
                    warnBox.innerHTML = (sim?.warnings || []).map((w) => `<div class="cpm-warn is-${esc(w.tone)}">${esc(w.text)}</div>`).join('');
                }
                const box = modalEl.querySelector('#cpm-reterm-preview');
                if (box && sim?.valid) {
                    const qDiff = sim.delta.quotaDiff;
                    const iDiff = sim.delta.interestDiff;
                    box.innerHTML = `
                        <div class="cpm-prev-row"><span>Cuota mensual</span><strong class="privacy-sensitive">${esc(fmtMoney(sim.before.firstQuota))} \u2192 <span class="${qDiff <= 0 ? 'is-pos' : 'is-neg'}">${esc(fmtMoney(sim.after.firstQuota))}</span></strong></div>
                        <div class="cpm-prev-row"><span>Plazo restante</span><strong>${sim.before.months} \u2192 ${sim.after.months} ${sim.after.months === 1 ? 'cuota' : 'cuotas'}</strong></div>
                        <div class="cpm-prev-row"><span>Intereses futuros</span><strong class="privacy-sensitive">${esc(fmtMoney(sim.before.totalInterest))} \u2192 <span class="${iDiff <= 0 ? 'is-pos' : 'is-neg'}">${esc(fmtMoney(sim.after.totalInterest))}</span></strong></div>
                    `;
                }
                const undoBtn = modalEl.querySelector('#btn-cpm-undo-reterm');
                if (undoBtn) undoBtn.classList.toggle('hidden', !curIt.hasReterm);
            }
        };

        modalEl._syncCpmUI = syncCpmUI;
        syncCpmUI();
        modalEl.classList.remove('hidden');
    };

    globalThis.addEventListener?.('lumen:vault-locked', () => {
        const slot = document.getElementById('card-split-balance-slot');
        if (slot) { slot.innerHTML = ''; slot.classList.add('hidden'); }
        const modalEl = document.getElementById('card-purchase-mutation-modal');
        if (modalEl) modalEl.classList.add('hidden');
    });
})();
/* === BLOQUE 1C: SALDO POR DEFINIR EN CUENTAS === */
(() => {
    'use strict';

    const isAccountBalancePending = (acc, balancesMap = null, txsList = null) => {
        if (!acc || acc.category !== 'asset' || acc.id === 'Efectivo' || String(acc.id || '').startsWith('CxC_')) return false;
        if (!acc.initialBalancePending || acc.lastReconciledAt) return false;
        const bal = Math.abs(Number((balancesMap || {})[acc.id] || 0));
        if (bal >= 0.01) return false;
        if (Array.isArray(txsList)) {
            const hasInitTx = txsList.some((t) => t && !t.isDeleted && t.account === acc.id && t.isAdjustment);
            if (hasInitTx) return false;
        }
        return true;
    };

    const decoratePendingBalanceBadges = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.customAccounts)) return;
        const pendingIds = new Set(
            financeData.customAccounts
                .filter((a) => isAccountBalancePending(a, typeof currentBalances !== 'undefined' ? currentBalances : {}, financeData.transactions))
                .map((a) => String(a.id))
        );

        document.querySelectorAll('.lumen-pending-bal-badge').forEach((b) => b.remove());
        if (pendingIds.size === 0) return;

        const hosts = [
            document.getElementById('accounts-modal'),
            document.getElementById('balance-sheet-list')
        ].filter(Boolean);

        hosts.forEach((rootEl) => {
            rootEl.querySelectorAll('[data-lumen-cmd="openAccountDetail"], [data-bs-acc-id]').forEach((row) => {
                let accId = row.getAttribute('data-bs-acc-id') || '';
                if (!accId) {
                    try {
                        const parsed = JSON.parse(row.getAttribute('data-lumen-args') || '[]');
                        if (Array.isArray(parsed) && parsed[0]) accId = String(parsed[0]);
                    } catch {}
                }
                if (!accId || !pendingIds.has(accId)) return;
                const titleTarget = row.querySelector('strong, .bs-cell-name-text, .acc-row-name, .account-card-title') || row;
                if (!titleTarget || titleTarget.querySelector('.lumen-pending-bal-badge')) return;
                const badge = document.createElement('span');
                badge.className = 'lumen-pending-bal-badge';
                badge.textContent = 'Saldo por definir';
                badge.title = 'Abre esta cuenta y usa Arqueo para registrar tu saldo actual';
                titleTarget.appendChild(badge);
            });
        });
    };

    const bootPendingBalDecor = () => {
        const origDash = window.updateDashboard;
        if (typeof origDash === 'function' && !origDash._b1cBalWrapped) {
            const wrapped = function (...args) {
                const res = origDash.apply(this, args);
                queueMicrotask(decoratePendingBalanceBadges);
                return res;
            };
            wrapped._b1cBalWrapped = true;
            window.updateDashboard = wrapped;
        }
        const accModal = document.getElementById('accounts-modal');
        if (accModal && !accModal.dataset.b1cBalObs) {
            accModal.dataset.b1cBalObs = '1';
            new MutationObserver(() => {
                if (!accModal.classList.contains('hidden')) {
                    queueMicrotask(decoratePendingBalanceBadges);
                }
            }).observe(accModal, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
        }
    };

    globalThis.LumenAccountPendingHelper = Object.freeze({ isAccountBalancePending });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootPendingBalDecor, { once: true });
        else bootPendingBalDecor();
    }
})();
/* === BLOQUE 3A: GASTOS POR COMERCIO + PUENTE LUMI === */
(() => {
    'use strict';

    const r2 = (n) => (typeof round2 === 'function' ? round2(n) : Math.round((Number(n) || 0) * 100) / 100);
    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(String(s ?? '')) : esc(s));

    const DEFAULT_MERCH_COLORS = [
        '#0ea5e9', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899',
        '#14b8a6', '#6366f1', '#f97316', '#64748b'
    ];

    const normalizeMerchantKey = (raw) => String(raw ?? '')
        .replace(/[<>]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    const cleanDisplayMerchant = (raw) => {
        if (typeof sanitizeMerchantName === 'function') return sanitizeMerchantName(raw);
        return String(raw ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
    };

    const computeMerchantExpensesBreakdown = (transactionsList, viewMonthId, opts = {}) => {
        const txs = Array.isArray(transactionsList) ? transactionsList : [];
        const getMId = typeof opts.getTxMonthId === 'function'
            ? opts.getTxMonthId
            : (typeof getTxMonthId === 'function' ? getTxMonthId : (t) => String(t?.monthId || ''));
        const closedFn = typeof opts.isTxClosed === 'function'
            ? opts.isTxClosed
            : (typeof isTxClosed === 'function' ? isTxClosed : (t) => t?.status !== 'pending');
        const refundFn = typeof opts.isTxRefundAdjustment === 'function'
            ? opts.isTxRefundAdjustment
            : (typeof isTxRefundAdjustment === 'function' ? isTxRefundAdjustment : (t) => Boolean(t?.isRefund || t?.refundCategory));
        const cleanCat = typeof opts.cleanCatName === 'function'
            ? opts.cleanCatName
            : (typeof cleanCatName === 'function' ? cleanCatName : (s) => String(s || '').trim());

        const buckets = new Map();
        let unnamedTotal = 0;
        let unnamedCount = 0;
        let grossExpenses = 0;

        txs.forEach((t) => {
            if (!t || t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion')) return;
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_') || t.isAdjustment) return;
            if (!closedFn(t) || getMId(t) !== viewMonthId) return;
            if (t.type !== 'expense') return;

            const amt = Math.max(0, r2(t.amount || 0));
            if (amt <= 0) return;
            grossExpenses = r2(grossExpenses + amt);

            const display = cleanDisplayMerchant(t.merchant || '');
            const key = normalizeMerchantKey(display);
            if (!key) {
                unnamedTotal = r2(unnamedTotal + amt);
                unnamedCount += 1;
                return;
            }

            let entry = buckets.get(key);
            if (!entry) {
                entry = {
                    key,
                    displayName: display,
                    amount: 0,
                    count: 0,
                    labelFreq: Object.create(null),
                    catTotals: Object.create(null)
                };
                buckets.set(key, entry);
            }
            entry.amount = r2(entry.amount + amt);
            entry.count += 1;
            entry.labelFreq[display] = (entry.labelFreq[display] || 0) + 1;
            const cName = cleanCat(t.category || '') || 'Otros Gastos';
            entry.catTotals[cName] = r2((entry.catTotals[cName] || 0) + amt);
        });

        let totalRefunds = 0;
        let unattributedRefunds = 0;
        txs.forEach((t) => {
            if (!t || t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion')) return;
            if (t.isAdjustment || !closedFn(t) || getMId(t) !== viewMonthId) return;
            if (t.type !== 'income' || !refundFn(t)) return;

            const rAmt = Math.max(0, r2(t.amount || 0));
            if (rAmt <= 0) return;
            totalRefunds = r2(totalRefunds + rAmt);

            const mKey = normalizeMerchantKey(cleanDisplayMerchant(t.merchant || ''));
            if (mKey && buckets.has(mKey)) {
                const entry = buckets.get(mKey);
                if (rAmt >= entry.amount) {
                    unattributedRefunds = r2(unattributedRefunds + r2(rAmt - entry.amount));
                    buckets.delete(mKey);
                } else {
                    entry.amount = r2(entry.amount - rAmt);
                }
            } else {
                unattributedRefunds = r2(unattributedRefunds + rAmt);
            }
        });

        const items = Array.from(buckets.values())
            .filter((b) => b.amount > 0.009)
            .map((b) => {
                const bestLabel = Object.entries(b.labelFreq).sort((a, x) => x[1] - a[1])[0]?.[0] || b.displayName;
                const topCategory = Object.entries(b.catTotals).sort((a, x) => x[1] - a[1])[0]?.[0] || '';
                return {
                    key: b.key,
                    displayName: bestLabel,
                    amount: r2(b.amount),
                    count: b.count,
                    avgTicket: b.count > 0 ? r2(b.amount / b.count) : r2(b.amount),
                    topCategory,
                    isUnnamed: false
                };
            })
            .sort((a, b) => b.amount - a.amount);

        const netTotalSpent = Math.max(0, r2(grossExpenses - totalRefunds));
        const namedTotal = r2(items.reduce((s, it) => s + it.amount, 0));

        // Aplicar reembolsos sin comercio primero sobre la bolsa sin comercio y luego proporcionalmente si aplica
        let adjUnnamed = unnamedTotal;
        let remRef = unattributedRefunds;
        if (remRef > 0 && adjUnnamed > 0) {
            const cut = Math.min(adjUnnamed, remRef);
            adjUnnamed = r2(adjUnnamed - cut);
            remRef = r2(remRef - cut);
        }
        if (remRef > 0 && items.length > 0) {
            for (let i = items.length - 1; i >= 0 && remRef > 0; i--) {
                const cut = Math.min(items[i].amount, remRef);
                items[i].amount = r2(items[i].amount - cut);
                remRef = r2(remRef - cut);
            }
        }
        const finalNamedItems = items.filter((it) => it.amount > 0.009);
        const totalForPct = r2(finalNamedItems.reduce((s, it) => s + it.amount, 0) + adjUnnamed);

        finalNamedItems.forEach((it) => {
            it.pct = totalForPct > 0 ? r2((it.amount / totalForPct) * 100) : 0;
        });

        return {
            totalSpent: netTotalSpent,
            grossExpenses,
            totalRefunds,
            namedCount: finalNamedItems.length,
            namedTotal: r2(finalNamedItems.reduce((s, it) => s + it.amount, 0)),
            unnamedCount,
            unnamedTotal: r2(adjUnnamed),
            unnamedPct: totalForPct > 0 ? r2((adjUnnamed / totalForPct) * 100) : 0,
            items: finalNamedItems
        };
    };

    const buildExpensesLumiPrompts = (mode = 'category', topMerchantName = '') => {
        if (mode === 'merchant') {
            const list = [];
            if (topMerchantName) {
                list.push({
                    label: `Cuánto llevo en ${topMerchantName}`,
                    query: `¿Cuánto he gastado en ${topMerchantName} este mes?`
                });
            }
            list.push({
                label: 'Top de comercios del mes',
                query: '¿Cuáles son mis principales comercios este mes?'
            });
            list.push({
                label: 'Cómo va mi presupuesto',
                query: '¿Cómo voy con mi presupuesto este mes?'
            });
            return list.slice(0, 3);
        }
        return [
            { label: 'Dónde gasté más', query: '¿En qué categoría gasté más este mes?' },
            { label: 'Top de comercios', query: '¿Cuáles son mis principales comercios este mes?' },
            { label: 'Pulso del presupuesto', query: '¿Cómo voy con mi presupuesto este mes?' }
        ];
    };

    const askLumiFromExpenses = (questionText) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || !questionText) return;
        document.getElementById('expenses-modal')?.classList.add('hidden');
        if (typeof window.openLumenAssistant === 'function') {
            window.openLumenAssistant();
        }
        if (typeof window.setLumiConsoleView === 'function') {
            window.setLumiConsoleView('hilo');
        }
        if (typeof scheduleLumiQuestion === 'function') {
            scheduleLumiQuestion(questionText, 180);
            return;
        }
        const inp = document.getElementById('lumen-assistant-input');
        const form = document.getElementById('lumen-assistant-form');
        if (inp && form) {
            inp.value = questionText;
            form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        }
    };

    const openMerchantInMovements = (merchantName) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.() || !merchantName) return;
        const clean = cleanDisplayMerchant(merchantName);
        if (!clean) return;
        document.getElementById('expenses-modal')?.classList.add('hidden');
        if (typeof activeHistoryFilter !== 'undefined') {
            activeHistoryFilter = 'expense';
            document.querySelectorAll('.pill-btn[data-filter]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-filter') === 'expense');
            });
        }
        if (typeof selectedCalendarDay !== 'undefined') selectedCalendarDay = null;
        if (typeof historySearchQuery !== 'undefined') historySearchQuery = clean;
        const searchInp = document.getElementById('history-search-input');
        if (searchInp) searchInp.value = clean;
        if (typeof window.switchMainTab === 'function') {
            window.switchMainTab('movements', { preserveScroll: true });
        }
        if (typeof updateDashboard === 'function') updateDashboard();
        const movTop = document.getElementById('movements-page-view') || document.getElementById('transaction-list');
        if (movTop) movTop.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const syncExpensesViewAuxUI = (viewMonthId, activeView = 'category', topMerchantName = '') => {
        if (typeof document === 'undefined') return;
        const subEl = document.getElementById('expenses-modal-subtitle');
        if (subEl) {
            subEl.textContent = activeView === 'merchant' ? 'Desglose por comercio' : 'Desglose por categoría';
        }
        const switchEl = document.getElementById('expenses-view-mode-switch');
        if (switchEl) {
            switchEl.querySelectorAll('[data-exp-view]').forEach((btn) => {
                const isAct = btn.getAttribute('data-exp-view') === activeView;
                btn.classList.toggle('active', isAct);
                btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
            });
        }

        const lumiBox = document.getElementById('expenses-lumi-chips-box');
        if (!lumiBox) return;
        if (globalThis.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            lumiBox.innerHTML = '';
            lumiBox.classList.add('hidden');
            return;
        }
        const prompts = buildExpensesLumiPrompts(activeView, topMerchantName);
        const sparkIcon = typeof window.renderIcon === 'function'
            ? window.renderIcon('sparkles', 13)
            : '';

        lumiBox.classList.remove('hidden');
        lumiBox.innerHTML = `
            <span class="exp-lumi-kicker">${sparkIcon}<span>Profundiza con Lumi</span></span>
            <div class="exp-lumi-chips-row">
                ${prompts.map((p) => `<button type="button" class="exp-lumi-chip" data-exp-lumi-q="${escA(p.query)}">${esc(p.label)}</button>`).join('')}
            </div>
        `;
    };

    const renderExpensesMerchantView = (viewMonthId) => {
        if (typeof document === 'undefined') return;
        const combinedBar = document.getElementById('expenses-combined-bar');
        const combinedLegend = document.getElementById('expenses-combined-legend');
        const list = document.getElementById('expenses-category-list');
        if (!combinedBar || !combinedLegend || !list) return;

        combinedBar.innerHTML = '';
        combinedLegend.innerHTML = '';
        list.innerHTML = '';

        if (globalThis.LumenSecurity?.isVaultLocked?.() || !financeData) {
            syncExpensesViewAuxUI(viewMonthId, 'merchant', '');
            return;
        }

        const res = computeMerchantExpensesBreakdown(financeData.transactions || [], viewMonthId);
        const totalEl = document.getElementById('expenses-total-amount');
        if (totalEl) {
            totalEl.innerHTML = typeof formatMoneyHtml === 'function'
                ? formatMoneyHtml(res.totalSpent)
                : esc(typeof formatMoney === 'function' ? formatMoney(res.totalSpent) : `$ ${Math.round(res.totalSpent).toLocaleString('es-CO')}`);
        }

        if (res.totalSpent <= 0 && res.namedCount === 0 && res.unnamedCount === 0) {
            list.innerHTML = '<p style="color:var(--text-muted); font-size:0.8125rem; padding:12px 2px;">No hay gastos confirmados en este mes.</p>';
            syncExpensesViewAuxUI(viewMonthId, 'merchant', '');
            return;
        }

        const palette = (typeof categoryColors !== 'undefined' && Array.isArray(categoryColors) && categoryColors.length > 0)
            ? categoryColors
            : DEFAULT_MERCH_COLORS;

        const barSegments = [];
        const legendItems = [];
        const rowsHtml = [];

        const fmtAmt = (val) => (typeof formatMoney === 'function' ? formatMoney(val) : `$ ${Math.round(val).toLocaleString('es-CO')}`);
        const fmtComp = (val) => (typeof formatCompact === 'function' ? formatCompact(val) : fmtAmt(val));
        const storeIcon = typeof window.renderIcon === 'function' ? window.renderIcon('shopping-bag', 15) : '';

        res.items.forEach((it, idx) => {
            const color = palette[idx % palette.length];
            if (it.pct > 0) {
                barSegments.push(`<div style="width:${it.pct.toFixed(2)}%; height:100%; background-color:${escA(color)};"></div>`);
            }
            if (idx < 5) {
                legendItems.push(`
                    <span class="accounts-legend-pill">
                        <span class="accounts-legend-dot" style="background-color:${escA(color)};"></span>
                        <span>${esc(it.displayName)}</span>
                        <span class="accounts-legend-pct">${Math.round(it.pct)}%</span>
                    </span>
                `);
            }

            const hasRuleAlready = Boolean(
                typeof window.LumenRules?.evaluateRulesForDraft === 'function' &&
                window.LumenRules.evaluateRulesForDraft({ type: 'expense', merchant: it.displayName }).matched
            );
            const canRule = Boolean(!hasRuleAlready && typeof window.openClassificationRulesModal === 'function');
            const txWord = it.count === 1 ? 'compra' : 'compras';
            const catHint = it.topCategory ? ` · ${it.topCategory}` : '';
            const avgHint = it.count > 1 ? ` · prom. ${fmtComp(it.avgTicket)}` : '';

            rowsHtml.push(`
                <div class="acc-list-item exp-merchant-row" data-exp-merchant="${escA(it.displayName)}" role="button" tabindex="0">
                    <div class="acc-list-name" style="gap:10px; min-width:0; flex:1;">
                        <span class="drawer-icon-box" style="width:32px; height:32px; border-radius:10px; background:color-mix(in srgb, ${escA(color)} 14%, transparent); color:${escA(color)}; flex-shrink:0;">
                            ${storeIcon}
                        </span>
                        <div style="min-width:0; flex:1;">
                            <span style="display:flex; align-items:center; gap:6px; min-width:0;">
                                <span class="dot" style="background-color:${escA(color)}; width:7px; height:7px; flex-shrink:0;"></span>
                                <span style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(it.displayName)}</span>
                            </span>
                            <small style="display:block; color:var(--text-muted); font-size:0.6875rem; font-weight:500; margin-top:2px;">
                                ${it.count} ${txWord} · ${it.pct.toFixed(1).replace('.', ',')}%${esc(catHint)}<span class="privacy-sensitive">${esc(avgHint)}</span>
                            </small>
                        </div>
                    </div>
                    <div class="exp-merchant-right">
                        <span class="acc-list-balance privacy-sensitive">${esc(fmtAmt(it.amount))}</span>
                        ${canRule ? `<button type="button" class="mini-action-btn exp-merchant-rule-btn" data-exp-make-rule="${escA(it.displayName)}" title="Crear regla para este comercio">+ Regla</button>` : ''}
                    </div>
                </div>
            `);
        });

        if (res.unnamedTotal > 0.009) {
            const mutedColor = '#94a3b8';
            barSegments.push(`<div style="width:${res.unnamedPct.toFixed(2)}%; height:100%; background-color:${mutedColor};"></div>`);
            legendItems.push(`
                <span class="accounts-legend-pill">
                    <span class="accounts-legend-dot" style="background-color:${mutedColor};"></span>
                    <span>Sin comercio</span>
                    <span class="accounts-legend-pct">${Math.round(res.unnamedPct)}%</span>
                </span>
            `);
            const uWord = res.unnamedCount === 1 ? 'movimiento' : 'movimientos';
            rowsHtml.push(`
                <div class="acc-list-item exp-merchant-unnamed">
                    <div class="acc-list-name" style="gap:10px; min-width:0; flex:1;">
                        <span class="drawer-icon-box" style="width:32px; height:32px; border-radius:10px; background:var(--surface-subtle); color:var(--text-muted); flex-shrink:0;">
                            ${storeIcon}
                        </span>
                        <div style="min-width:0; flex:1;">
                            <span style="font-weight:700; color:var(--text-muted);">Sin comercio asignado</span>
                            <small style="display:block; color:var(--text-muted); font-size:0.6875rem; margin-top:2px;">
                                ${res.unnamedCount} ${uWord} (${res.unnamedPct.toFixed(1).replace('.', ',')}%) · dilígencialo en (+) para ver tu ranking completo
                            </small>
                        </div>
                    </div>
                    <span class="acc-list-balance privacy-sensitive" style="color:var(--text-muted);">${esc(fmtAmt(res.unnamedTotal))}</span>
                </div>
            `);
        }

        if (res.namedCount === 0 && res.unnamedCount > 0) {
            rowsHtml.unshift(`
                <div class="exp-merchant-empty-tip">
                    <strong>Construye tu mapa por comercio</strong>
                    <small>Aún no tienes gastos con el campo <b>Comercio o lugar</b> en este mes. Cuando lo anotes en <b>(+)</b> o al usar Captura rápida móvil, aparecerán ordenados aquí.</small>
                </div>
            `);
        }

        combinedBar.innerHTML = barSegments.join('');
        combinedLegend.innerHTML = legendItems.join('');
        list.innerHTML = rowsHtml.join('');

        syncExpensesViewAuxUI(viewMonthId, 'merchant', res.items[0]?.displayName || '');
    };

    const bindExpensesViewSwitch = () => {
        const modalEl = document.getElementById('expenses-modal');
        if (!modalEl || modalEl.dataset.expMerchBound === '1') return;
        modalEl.dataset.expMerchBound = '1';

        modalEl.addEventListener('click', (ev) => {
            const tabBtn = ev.target.closest('[data-exp-view]');
            if (tabBtn) {
                const nextView = tabBtn.getAttribute('data-exp-view') === 'merchant' ? 'merchant' : 'category';
                window._lumenExpensesViewMode = nextView;
                const mId = window._lastExpensesBreakdownMonthId || (typeof getMonthId === 'function' && typeof viewDate !== 'undefined' ? getMonthId(viewDate) : '');
                if (typeof renderExpensesBreakdown === 'function') {
                    renderExpensesBreakdown(mId);
                }
                return;
            }

            const ruleBtn = ev.target.closest('[data-exp-make-rule]');
            if (ruleBtn) {
                ev.stopPropagation();
                const mName = ruleBtn.getAttribute('data-exp-make-rule') || '';
                if (mName) {
                    window.openClassificationRulesModal?.({ pattern: mName, txType: 'expense', field: 'merchant' });
                }
                return;
            }

            const merchRow = ev.target.closest('.exp-merchant-row[data-exp-merchant]');
            if (merchRow) {
                const mName = merchRow.getAttribute('data-exp-merchant') || '';
                if (mName) openMerchantInMovements(mName);
                return;
            }

            const lumiChip = ev.target.closest('[data-exp-lumi-q]');
            if (lumiChip) {
                const q = lumiChip.getAttribute('data-exp-lumi-q') || '';
                if (q) askLumiFromExpenses(q);
            }
        });

        window.addEventListener('lumen:vault-locked', () => {
            window._lumenExpensesViewMode = 'category';
            const lumiBox = document.getElementById('expenses-lumi-chips-box');
            if (lumiBox) { lumiBox.innerHTML = ''; lumiBox.classList.add('hidden'); }
        });
    };

    window._lumenExpensesViewMode = 'category';
    window._renderExpensesMerchantView = renderExpensesMerchantView;
    window._syncExpensesViewAuxUI = syncExpensesViewAuxUI;

    globalThis.LumenExpensesMerchantHelper = Object.freeze({
        normalizeMerchantKey,
        computeMerchantExpensesBreakdown,
        buildExpensesLumiPrompts
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindExpensesViewSwitch, { once: true });
        else bindExpensesViewSwitch();
    }
})();
/* === BLOQUE 4: UI PRESTAMOS RAPIDOS (ME DEBEN | LE DEBO) === */
(() => {
    'use strict';

    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(String(s ?? '')) : esc(s));
    const fmtM = (v) => (typeof formatMoney === 'function' ? formatMoney(v) : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`);
    const fmtInp = (v) => (typeof formatNumberInput === 'function' ? formatNumberInput(v) : String(Math.round(Number(v) || 0)));
    const parseM = (v) => (typeof parseMoneyInput === 'function'
        ? parseMoneyInput(v)
        : (parseFloat(String(v || '').replace(/\./g, '').replace(',', '.')) || 0));

    let _activeTab = 'lent'; // 'lent' (Me deben) | 'borrowed' (Le debo)
    let _openSettleId = '';

    const getEligibleAssetAccountsHtml = () => {
        const accs = (typeof financeData !== 'undefined' && Array.isArray(financeData?.customAccounts))
            ? financeData.customAccounts.filter((a) => a && !a.isArchived && a.category === 'asset' && !String(a.id || '').startsWith('CxC_'))
            : [];
        const defAcc = accs.find((a) => a.isDefault) || accs[0];
        const stripFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
        return accs.map((a) => {
            const sel = defAcc && String(a.id) === String(defAcc.id) ? ' selected' : '';
            return `<option value="${escA(a.id)}"${sel}>${esc(stripFn(a.name || a.id))}</option>`;
        }).join('');
    };

    const formatDueTag = (isoStr) => {
        if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return '';
        const [y, m, d] = isoStr.split('-').map(Number);
        const target = new Date(y, m - 1, d, 12, 0, 0);
        const now = (typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
        const diff = Math.round((target.getTime() - today.getTime()) / 86400000);
        if (diff < 0) return `<span class="ql-due-pill is-late">Vencido hace ${Math.abs(diff)} d</span>`;
        if (diff === 0) return `<span class="ql-due-pill is-soon">Vence hoy</span>`;
        if (diff <= 5) return `<span class="ql-due-pill is-soon">En ${diff} d</span>`;
        const lbl = target.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
        return `<span class="ql-due-pill">Acordado: ${esc(lbl)}</span>`;
    };

    const syncTabCounters = (snap) => {
        const tabs = document.getElementById('receivables-direction-tabs');
        if (!tabs || !snap) return;
        const lentBtn = tabs.querySelector('[data-recv-dir="lent"]');
        const borBtn = tabs.querySelector('[data-recv-dir="borrowed"]');
        if (lentBtn) lentBtn.textContent = snap.lent.length > 0 ? `Me deben (${snap.lent.length})` : 'Me deben';
        if (borBtn) borBtn.textContent = snap.borrowed.length > 0 ? `Le debo (${snap.borrowed.length})` : 'Le debo';
    };

    const renderBorrowedPane = () => {
        const pane = document.getElementById('receivables-borrowed-pane');
        if (!pane || !window.LumenQuickLoans) return;
        const snap = window.LumenQuickLoans.getQuickLoansSnapshot();
        syncTabCounters(snap);

        const helpIcon = typeof window.renderIcon === 'function'
            ? window.renderIcon('help', 14)
            : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
        const accOpts = getEligibleAssetAccountsHtml();

        const listHtml = snap.borrowed.length === 0
            ? `<div class="ql-empty-box"><strong>Sin préstamos informales pendientes</strong><small>Registra aquí el dinero que te presten amigos o familia sin intereses para llevar tus abonos claros y sin enredos.</small></div>`
            : snap.borrowed.map((it) => {
                const isSettleOpen = _openSettleId === it.accountId;
                const settleBox = isSettleOpen ? `
                    <div class="ql-settle-panel" data-ql-settle-box="${escA(it.accountId)}">
                        <div class="ql-settle-grid">
                            <div class="form-group" style="margin:0;">
                                <label style="font-size:0.625rem;">Valor a abonar ($)</label>
                                <input type="text" class="money-input ql-settle-amt" inputmode="decimal" value="${escA(fmtInp(it.balance))}">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label style="font-size:0.625rem;">Cuenta desde donde pagas</label>
                                <select class="rule-native-select ql-settle-acc">${accOpts}</select>
                            </div>
                        </div>
                        <label class="ql-settle-check-row">
                            <input type="checkbox" class="ql-settle-bank-chk" checked>
                            <span>Afectar mi saldo bancario hoy</span>
                        </label>
                        <div style="display:flex; gap:6px; justify-content:flex-end;">
                            <button type="button" class="mini-action-btn" data-ql-act="cancel-settle">Cancelar</button>
                            <button type="button" class="mini-action-btn ql-btn-primary" data-ql-act="confirm-settle">Confirmar abono</button>
                        </div>
                    </div>
                ` : '';

                return `
                    <div class="ql-item-card" data-ql-acc-id="${escA(it.accountId)}">
                        <div class="ql-item-top">
                            <div style="min-width:0; flex:1;">
                                <strong class="ql-item-person">${esc(it.personName)}</strong>
                                <div class="ql-item-meta">${formatDueTag(it.dueDate)}</div>
                            </div>
                            <strong class="ql-item-bal privacy-sensitive negative">${esc(fmtM(it.balance))}</strong>
                        </div>
                        <div class="ql-item-actions">
                            <button type="button" class="mini-action-btn ql-btn-primary" data-ql-act="open-settle">Registrar abono</button>
                            <button type="button" class="mini-action-btn" data-ql-act="open-detail">Ver detalle</button>
                        </div>
                        ${settleBox}
                    </div>
                `;
            }).join('');

        pane.innerHTML = `
            <section class="lumen-hero-card" aria-label="Resumen de préstamos informales que debes">
                <div class="hero-header-row">
                    <div style="min-width:0; flex:1;">
                        <span class="hero-kicker">Le debo (sin intereses)</span>
                        <strong class="hero-amount privacy-sensitive">${esc(fmtM(snap.totalBorrowed))}</strong>
                        <small class="hero-meta-sub">${snap.borrowed.length === 0 ? 'Al día con amigos y familia' : `${snap.borrowed.length} ${snap.borrowed.length === 1 ? 'acuerdo activo' : 'acuerdos activos'} · 0 % interés`}</small>
                    </div>
                </div>
            </section>

            <details class="pe-ia-guide rules-guide-accordion">
                <summary>
                    <span style="display:inline-flex; align-items:center; gap:6px;">
                        ${helpIcon}
                        <span>¿Cómo funciona «Le debo»?</span>
                    </span>
                    <span style="color:var(--text-muted);">▾</span>
                </summary>
                <div class="rules-guide-content">
                    <p class="rules-guide-lead">
                        Anota dinero que te prestan amigos o familia sin configurar cuotas ni tasas. Queda integrado en tu <b>Hoja de Balance</b> al 0 % de interés.
                    </p>
                    <small class="rules-guide-footnote">• <b>Afectar saldo hoy activado:</b> suma el dinero recibido a tu cuenta bancaria sin inflar tus ingresos del mes.<br>• <b>Desactivado:</b> anota un compromiso anterior sin modificar el saldo actual de tus bancos.</small>
                </div>
            </details>

            <form id="recv-borrowed-form" class="data-form rules-form-card">
                <div class="rules-form-kicker">Registrar préstamo que te hicieron</div>
                <div class="form-row rules-grid-2">
                    <div class="form-group">
                        <label for="ql-inp-person">¿A quién le debes?</label>
                        <input type="text" id="ql-inp-person" maxlength="48" placeholder="Ej. Mamá, Juan, Hermano" required>
                    </div>
                    <div class="form-group">
                        <label for="ql-inp-amount">Monto ($)</label>
                        <input type="text" id="ql-inp-amount" class="money-input" inputmode="decimal" placeholder="Ej. 150.000" required>
                    </div>
                </div>
                <div class="form-row rules-grid-2">
                    <div class="form-group">
                        <label for="ql-inp-note">Motivo breve (opc.)</label>
                        <input type="text" id="ql-inp-note" maxlength="80" placeholder="Ej. Pasajes, almuerzo">
                    </div>
                    <div class="form-group">
                        <label for="ql-inp-due">Fecha acordada (opc.)</label>
                        <input type="date" id="ql-inp-due">
                    </div>
                </div>
                <div class="switch-row ql-bank-switch-row">
                    <div style="min-width:0; flex:1;">
                        <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Afectar mi saldo bancario hoy</strong>
                        <small id="ql-bank-hint" style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:2px; line-height:1.32;">Suma el dinero recibido en la cuenta elegida hoy sin inflar tus ingresos.</small>
                    </div>
                    <label class="switch" style="flex-shrink:0;">
                        <input type="checkbox" id="ql-inp-affect-bank" checked>
                        <span class="slider"></span>
                    </label>
                </div>
                <div id="ql-bank-select-wrap" class="form-group" style="margin-bottom:10px;">
                    <label for="ql-inp-account">Cuenta donde recibiste el dinero</label>
                    <select id="ql-inp-account" class="rule-native-select">${accOpts}</select>
                </div>
                <button type="submit" class="btn btn-primary" style="width:100%; min-height:40px; font-size:0.8125rem;">Guardar «Le debo»</button>
            </form>

            <div class="rules-list-head">
                <strong>Personas a las que les debes (${snap.borrowed.length})</strong>
                <small>0 % interés · integrado con tu balance</small>
            </div>
            <div class="rules-list-stack">${listHtml}</div>
        `;
    };

    const setReceivablesDirectionTab = (dir = 'lent') => {
        _activeTab = dir === 'borrowed' ? 'borrowed' : 'lent';
        _openSettleId = '';

        const viewEl = document.getElementById('debts-receivable-view');
        const tabs = document.getElementById('receivables-direction-tabs');
        const borPane = document.getElementById('receivables-borrowed-pane');
        if (!viewEl || !tabs || !borPane) return;

        tabs.querySelectorAll('[data-recv-dir]').forEach((b) => {
            const act = b.getAttribute('data-recv-dir') === _activeTab;
            b.classList.toggle('active', act);
            b.setAttribute('aria-selected', act ? 'true' : 'false');
        });

        Array.from(viewEl.children).forEach((child) => {
            if (child === tabs) return;
            if (child === borPane) {
                child.classList.toggle('hidden', _activeTab !== 'borrowed');
            } else {
                child.classList.toggle('hidden', _activeTab === 'borrowed');
            }
        });

        const snap = window.LumenQuickLoans?.getQuickLoansSnapshot?.();
        if (snap) syncTabCounters(snap);

        if (_activeTab === 'borrowed') {
            renderBorrowedPane();
        } else if (typeof renderReceivablesBreakdown === 'function') {
            renderReceivablesBreakdown();
        }
    };

    const bindUnifiedReceivablesTabs = () => {
        const modal = document.getElementById('receivables-modal');
        if (!modal || modal.dataset.recvDirBound === '1') return;
        modal.dataset.recvDirBound = '1';

        modal.addEventListener('click', (ev) => {
            const tabBtn = ev.target.closest('[data-recv-dir]');
            if (tabBtn) {
                setReceivablesDirectionTab(tabBtn.getAttribute('data-recv-dir') || 'lent');
                return;
            }
            const actBtn = ev.target.closest('[data-ql-act]');
            if (!actBtn) return;
            const card = actBtn.closest('[data-ql-acc-id]');
            const accId = card?.getAttribute('data-ql-acc-id') || '';
            const act = actBtn.getAttribute('data-ql-act');

            if (act === 'open-settle') {
                _openSettleId = (_openSettleId === accId) ? '' : accId;
                renderBorrowedPane();
            } else if (act === 'cancel-settle') {
                _openSettleId = '';
                renderBorrowedPane();
            } else if (act === 'open-detail') {
                modal.classList.add('hidden');
                window.openAccountDetail?.(accId, 'debt');
            } else if (act === 'confirm-settle') {
                const box = card?.querySelector('[data-ql-settle-box]');
                const payAmt = parseM(box?.querySelector('.ql-settle-amt')?.value || '0');
                const affect = Boolean(box?.querySelector('.ql-settle-bank-chk')?.checked);
                const bankAcc = box?.querySelector('.ql-settle-acc')?.value || '';
                const res = window.LumenQuickLoans?.settleQuickLoanEntry({
                    accountId: accId,
                    amount: payAmt,
                    affectBankToday: affect,
                    bankAccountId: bankAcc
                });
                if (!res?.ok) {
                    window.showLumenToast?.(res?.reason || 'No se pudo registrar el abono.', 'warning');
                    return;
                }
                _openSettleId = '';
                if (typeof updateDashboard === 'function') updateDashboard();
                renderBorrowedPane();
                window.showLumenToast?.('Abono registrado en tu balance', 'success');
            }
        });

        modal.addEventListener('change', (ev) => {
            if (ev.target?.id === 'ql-inp-affect-bank') {
                const on = Boolean(ev.target.checked);
                modal.querySelector('#ql-bank-select-wrap')?.classList.toggle('hidden', !on);
                const hint = modal.querySelector('#ql-bank-hint');
                if (hint) {
                    hint.textContent = on
                        ? 'Suma el dinero recibido en la cuenta elegida hoy sin inflar tus ingresos.'
                        : 'Anota este compromiso al 0 % como deuda previa sin tocar el saldo actual de tus bancos.';
                }
            }
            if (ev.target?.classList?.contains('ql-settle-bank-chk')) {
                const box = ev.target.closest('[data-ql-settle-box]');
                const accSel = box?.querySelector('.ql-settle-acc');
                if (accSel) accSel.disabled = !ev.target.checked;
            }
        });

        modal.addEventListener('submit', (ev) => {
            if (ev.target?.id !== 'recv-borrowed-form') return;
            ev.preventDefault();
            if (!window.LumenQuickLoans) return;
            const res = window.LumenQuickLoans.createQuickLoanEntry({
                direction: 'borrowed',
                personName: modal.querySelector('#ql-inp-person')?.value || '',
                amount: parseM(modal.querySelector('#ql-inp-amount')?.value || '0'),
                note: modal.querySelector('#ql-inp-note')?.value || '',
                dueDate: modal.querySelector('#ql-inp-due')?.value || '',
                affectBankToday: Boolean(modal.querySelector('#ql-inp-affect-bank')?.checked),
                bankAccountId: modal.querySelector('#ql-inp-account')?.value || ''
            });
            if (!res.ok) {
                window.showLumenToast?.(res.reason || 'Revisa los datos ingresados.', 'warning');
                return;
            }
            if (typeof updateDashboard === 'function') updateDashboard();
            renderBorrowedPane();
            window.showLumenToast?.('Préstamo «Le debo» guardado', 'success');
        });
    };

    // Envolver openReceivablesModal para sincronizar siempre pestañas Me deben | Le debo
    if (typeof window.openReceivablesModal === 'function' && !window.openReceivablesModal._qlUnified) {
        const _origOpenRecv = window.openReceivablesModal;
        const wrappedOpenRecv = function (initialDir = 'lent') {
            bindUnifiedReceivablesTabs();
            const out = _origOpenRecv.call(this);
            setReceivablesDirectionTab(initialDir === 'borrowed' ? 'borrowed' : 'lent');
            return out;
        };
        wrappedOpenRecv._qlUnified = true;
        window.openReceivablesModal = wrappedOpenRecv;
    }

    // Alias de compatibilidad: abre directamente A Favor en la pestaña elegida
    window.openQuickLoansModal = (initialDir = 'lent') => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        if (typeof closeSideDrawer === 'function') closeSideDrawer();
        document.getElementById('debts-modal')?.classList.add('hidden');
        window.openReceivablesModal?.(initialDir === 'borrowed' ? 'borrowed' : 'lent');
    };

    window.addEventListener?.('lumen:vault-locked', () => {
        _activeTab = 'lent';
        _openSettleId = '';
        const borPane = document.getElementById('receivables-borrowed-pane');
        if (borPane) borPane.innerHTML = '';
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindUnifiedReceivablesTabs, { once: true });
        else bindUnifiedReceivablesTabs();
    }
})();
/* === GASTOS DEL MES: MEDIO DE PAGO (OPCION A) === */
(() => {
    'use strict';

    const r2 = (n) => (typeof round2 === 'function' ? round2(n) : Math.round((Number(n) || 0) * 100) / 100);
    const esc = (s) => (window.escapeHtml
        ? window.escapeHtml(String(s ?? ''))
        : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(String(s ?? '')) : esc(s));
    const fmtM = (v) => (typeof formatMoney === 'function' ? formatMoney(v) : `$ ${Math.round(Number(v) || 0).toLocaleString('es-CO')}`);
    const cleanName = (s) => (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(String(s || '')) : String(s || '').trim());
    const getAcc = (id) => {
        if (!id) return null;
        if (typeof getAccountObj === 'function') return getAccountObj(id);
        return (financeData?.customAccounts || []).find(a => String(a?.id) === String(id)) || null;
    };
    const isClosed = (t) => (typeof isTxClosed === 'function' ? isTxClosed(t) : t?.status !== 'pending');
    const getTxAmt = (t) => (t?.status === 'pending' ? r2(t.budgetedAmount || t.amount || 0) : r2(t.amount || 0));

    const isLiquidOrigin = (accId) => {
        const s = String(accId || '');
        if (!s || s === '__PAYROLL_DEDUCTION__' || s.startsWith('CxC_')) return false;
        const a = getAcc(s);
        return Boolean(a && a.category === 'asset' && !a.isVirtualPayroll);
    };
    const isDebtOrCard = (a) => Boolean(a && (a.category === 'credit_card' || a.category === 'debt'));
    const isBuyoutOrRefinance = (t) => Boolean(
        t && (t.isDebtRestructure || t.isInternalNovation || t.paymentMode === 'buyout' || t.paymentMode === 'refinance')
    );

    const computeMonthlyPayMethodBreakdown = (viewMonthId) => {
        const empty = {
            locked: false,
            totalCashOut: 0,
            directTotal: 0,
            cardQuotaTotal: 0,
            loanQuotaTotal: 0,
            extraTotal: 0,
            totalInstallmentsAndExtra: 0,
            totalInstallmentFees: 0,
            pendingTotal: 0,
            directAccounts: [],
            cardPayments: [],
            loanPayments: [],
            extraPayments: [],
            pendingPayments: [],
            upcomingUnscheduled: [],
            cardSpendList: [],
            consumptionTotal: 0,
            skippedCardSpend: 0
        };
        if (window.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.transactions)) {
            return { ...empty, locked: true };
        }

        const allTxs = financeData.transactions;
        const monthOk = (t) => {
            if (!t || t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isAdjustment) return false;
            if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return false;
            return getTxMonthId(t) === viewMonthId;
        };

        const closedInMonth = allTxs.filter(t => monthOk(t) && isClosed(t));
        const pendingInMonth = allTxs.filter(t => monthOk(t) && !isClosed(t));

        const childrenByTransfer = new Map();
        closedInMonth.forEach(t => {
            if (t.type === 'expense' && t.linkedToTransfer !== undefined && t.linkedToTransfer !== null && t.linkedToTransfer !== '') {
                const k = String(t.linkedToTransfer);
                const prev = childrenByTransfer.get(k) || { total: 0, ids: [] };
                prev.total = r2(prev.total + r2(t.amount || 0));
                prev.ids.push(String(t.id));
                childrenByTransfer.set(k, prev);
            }
        });

        const consumedChildTxIds = new Set();
        const consumedLibranzaTransferIds = new Set();
        const cardMap = new Map();
        const loanMap = new Map();
        const extraMap = new Map();
        const directAccMap = new Map();
        const cardSpendMap = new Map();
        const pendingPayments = [];

        const addPaymentBucket = (map, acc, key, principal, fees, info = {}) => {
            const name = acc ? cleanName(acc.name || acc.id) : (info.fallbackName || 'Deuda');
            const cur = map.get(key) || {
                accId: acc ? String(acc.id) : String(info.accId || ''),
                accCategory: acc ? String(acc.category || 'debt') : 'debt',
                debtType: acc ? String(acc.debtType || (acc.category === 'credit_card' ? 'credit_card' : 'fixed')) : 'fixed',
                isQuickLoan: Boolean(acc?.isQuickLoan),
                name,
                principal: 0,
                fees: 0,
                total: 0,
                count: 0,
                hasLibranza: false,
                isFullPayoff: false,
                isExtra: Boolean(info.isExtra),
                originsSet: new Set()
            };
            cur.principal = r2(cur.principal + r2(principal));
            cur.fees = r2(cur.fees + r2(fees));
            cur.total = r2(cur.principal + cur.fees);
            cur.count += 1;
            if (info.isLibranza) cur.hasLibranza = true;
            if (info.isFullPayoff) cur.isFullPayoff = true;
            if (info.originName) cur.originsSet.add(String(info.originName));
            map.set(key, cur);
        };

        const addDirectAccountAmount = (accId, accObj, amount, fallbackName = 'Otra cuenta') => {
            const key = accObj ? String(accObj.id) : (String(accId || '') || '__SIN_CUENTA__');
            const name = accObj ? cleanName(accObj.name || accObj.id) : fallbackName;
            const cur = directAccMap.get(key) || {
                accId: accObj ? String(accObj.id) : '',
                isRealAccount: Boolean(accObj),
                accCategory: accObj ? String(accObj.category || 'asset') : 'asset',
                name,
                amount: 0,
                count: 0
            };
            cur.amount = r2(cur.amount + r2(amount));
            cur.count += 1;
            directAccMap.set(key, cur);
        };

        // 1. Libranzas descontadas directamente en colilla de nomina
        closedInMonth.forEach(t => {
            if (t.type !== 'income' || !Array.isArray(t.linkedLibranzas)) return;
            t.linkedLibranzas.forEach(lib => {
                if (!lib) return;
                const debtId = String(lib.debtId || lib.id || lib.accountId || '');
                if (!debtId || debtId.startsWith('CxC_')) return;
                const destAcc = getAcc(debtId);
                if (destAcc && !isDebtOrCard(destAcc)) return;
                const libCap = r2(lib.principal !== undefined ? lib.principal : (lib.amount || 0));
                const libFees = r2((lib.interest || 0) + (lib.extraFees || 0));
                if (libCap <= 0 && libFees <= 0) return;

                if (lib.txId !== undefined && lib.txId !== null && lib.txId !== '') consumedLibranzaTransferIds.add(String(lib.txId));
                if (lib.intTxId !== undefined && lib.intTxId !== null && lib.intTxId !== '') consumedChildTxIds.add(String(lib.intTxId));
                if (lib.feeTxId !== undefined && lib.feeTxId !== null && lib.feeTxId !== '') consumedChildTxIds.add(String(lib.feeTxId));

                if (destAcc?.category === 'credit_card') {
                    addPaymentBucket(cardMap, destAcc, debtId, libCap, libFees, { isLibranza: true, originName: 'Nómina' });
                } else {
                    addPaymentBucket(loanMap, destAcc, debtId, libCap, libFees, { isLibranza: true, originName: 'Nómina', accId: debtId });
                }
            });
        });

        // 2. Pagos cerrados por transferencia hacia TC, prestamos, cupos y Le debo
        closedInMonth.forEach(t => {
            if (t.type !== 'transfer' || isBuyoutOrRefinance(t)) return;
            if (String(t.toAccount || '').startsWith('CxC_') || String(t.account || '').startsWith('CxC_')) return;

            const fromIsAsset = isLiquidOrigin(t.account);
            const fromIsPayroll = String(t.account || '') === '__PAYROLL_DEDUCTION__';
            const toAcc = getAcc(t.toAccount);

            if ((fromIsAsset || fromIsPayroll) && isDebtOrCard(toAcc)) {
                if (fromIsPayroll && consumedLibranzaTransferIds.has(String(t.id))) return;
                const principal = r2(t.amount || 0);
                const childInfo = childrenByTransfer.get(String(t.id));
                let fees = 0;
                if (childInfo && childInfo.total > 0) {
                    fees = childInfo.total;
                    childInfo.ids.forEach(cid => consumedChildTxIds.add(cid));
                } else if (r2(t.extraCharges || 0) > 0) {
                    fees = r2(t.extraCharges);
                }
                if (principal <= 0 && fees <= 0) return;

                const fromAccObj = fromIsAsset ? getAcc(t.account) : null;
                const originName = fromIsPayroll ? 'Nómina' : cleanName(fromAccObj?.name || t.account || 'Cuenta');
                const destId = String(toAcc.id);
                const isExtraordinary = t.paymentMode === 'extraordinary';
                const isFullPayoff = t.paymentMode === 'full_payoff';

                if (toAcc.category === 'credit_card') {
                    // Pagar el total de una tarjeta al corte es el pago normal del ciclo
                    if (isExtraordinary) {
                        addPaymentBucket(extraMap, toAcc, destId, principal, fees, { isExtra: true, isLibranza: fromIsPayroll, originName });
                    } else {
                        addPaymentBucket(cardMap, toAcc, destId, principal, fees, { isFullPayoff, isLibranza: fromIsPayroll, originName });
                    }
                } else {
                    if (isExtraordinary || isFullPayoff) {
                        addPaymentBucket(extraMap, toAcc, destId, principal, fees, { isExtra: true, isFullPayoff, isLibranza: fromIsPayroll, originName });
                    } else {
                        addPaymentBucket(loanMap, toAcc, destId, principal, fees, { isLibranza: fromIsPayroll, originName });
                    }
                }
                return;
            }

            if (typeof isTransferCountedAsFlowExpense === 'function' && isTransferCountedAsFlowExpense(t)) {
                const trVal = r2(t.amount || 0);
                if (trVal > 0) {
                    const fromObj = getAcc(t.account);
                    addDirectAccountAmount(t.account, fromObj, trVal, 'Traslado como gasto');
                }
            }
        });

        // 3. Gastos directos por cuenta (sin compras TC/rotativo ni hijos ya sumados)
        let skippedCardSpend = 0;
        let consumptionRaw = 0;
        closedInMonth.forEach(t => {
            if (t.type !== 'expense') return;
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return;
            const amt = r2(t.amount || 0);
            if (amt <= 0) return;
            consumptionRaw = r2(consumptionRaw + amt);

            if (consumedChildTxIds.has(String(t.id))) return;
            const origAcc = getAcc(t.account);
            if (origAcc && (origAcc.category === 'credit_card' || origAcc.debtType === 'revolving')) {
                skippedCardSpend = r2(skippedCardSpend + amt);
                const ck = String(origAcc.id);
                const curC = cardSpendMap.get(ck) || {
                    accId: ck,
                    accCategory: String(origAcc.category),
                    name: cleanName(origAcc.name || origAcc.id),
                    amount: 0,
                    count: 0
                };
                curC.amount = r2(curC.amount + amt);
                curC.count += 1;
                cardSpendMap.set(ck, curC);
                return;
            }
            const fbName = String(t.account || '') ? cleanName(t.account) : 'Otra cuenta';
            addDirectAccountAmount(t.account, origAcc, amt, fbName);
        });

        // 4. Reembolsos recibidos (en cuentas liquidas bajan directo; en TC bajan el consumo informativo de esa TC)
        let unassignedCashRefund = 0;
        let consumptionRefunds = 0;
        closedInMonth.forEach(t => {
            if (t.type !== 'income') return;
            if (typeof isTxRefundAdjustment !== 'function' || !isTxRefundAdjustment(t)) return;
            const rAmt = r2(t.amount || 0);
            if (rAmt <= 0) return;
            consumptionRefunds = r2(consumptionRefunds + rAmt);

            const refAcc = getAcc(t.account);
            if (refAcc && (refAcc.category === 'credit_card' || refAcc.debtType === 'revolving')) {
                const ck = String(refAcc.id);
                const curC = cardSpendMap.get(ck);
                if (curC) {
                    const applied = Math.min(curC.amount, rAmt);
                    curC.amount = Math.max(0, r2(curC.amount - applied));
                    skippedCardSpend = Math.max(0, r2(skippedCardSpend - applied));
                    if (curC.amount <= 0) cardSpendMap.delete(ck);
                } else {
                    skippedCardSpend = Math.max(0, r2(skippedCardSpend - rAmt));
                }
                return;
            }

            if (!isLiquidOrigin(t.account)) return;
            const k = String(t.account);
            const cur = directAccMap.get(k);
            if (cur) {
                if (rAmt >= cur.amount) {
                    unassignedCashRefund = r2(unassignedCashRefund + r2(rAmt - cur.amount));
                    directAccMap.delete(k);
                } else {
                    cur.amount = r2(cur.amount - rAmt);
                }
            } else {
                unassignedCashRefund = r2(unassignedCashRefund + rAmt);
            }
        });
        if (unassignedCashRefund > 0) {
            let rem = unassignedCashRefund;
            const sortedAccs = Array.from(directAccMap.entries()).sort((a, b) => b[1].amount - a[1].amount);
            for (const [k, v] of sortedAccs) {
                if (rem <= 0) break;
                if (v.amount <= rem) { rem = r2(rem - v.amount); directAccMap.delete(k); }
                else { v.amount = r2(v.amount - rem); rem = 0; }
            }
        }

        // 5. Pagos pendientes programados dentro del mes (separados del total pagado)
        let pendingTotal = 0;
        pendingInMonth.forEach(t => {
            if (t.type !== 'transfer' || isBuyoutOrRefinance(t)) return;
            const fromIsAsset = isLiquidOrigin(t.account);
            const fromIsPayroll = String(t.account || '') === '__PAYROLL_DEDUCTION__';
            const toAcc = getAcc(t.toAccount);
            if ((fromIsAsset || fromIsPayroll) && isDebtOrCard(toAcc)) {
                const base = getTxAmt(t);
                const extra = r2(t.extraCharges || 0);
                const tot = r2(base + extra);
                if (tot <= 0) return;
                pendingTotal = r2(pendingTotal + tot);
                const originLabel = fromIsPayroll ? 'Nómina' : cleanName(getAcc(t.account)?.name || '');
                pendingPayments.push({
                    accId: String(toAcc.id),
                    accCategory: String(toAcc.category || 'debt'),
                    name: cleanName(toAcc.name || toAcc.id),
                    originName: originLabel,
                    principal: base,
                    fees: extra,
                    total: tot,
                    dateLabel: String(t.date || '').split(',')[0] || ''
                });
            }
        });

        // 6. Vencimientos del mes actual sin pago registrado (y proximo ciclo para tarjetas)
        const upcomingUnscheduled = [];
        const currRealM = (typeof currentDate !== 'undefined' && typeof getMonthId === 'function') ? getMonthId(currentDate) : '';
        if (viewMonthId === currRealM && typeof getNextUnpaidLiabilityCycle === 'function' && typeof currentBalances === 'object') {
            (financeData.customAccounts || []).forEach(acc => {
                if (!acc || acc.isArchived || !isDebtOrCard(acc)) return;
                const bal = r2(currentBalances[acc.id] || 0);
                if (bal <= 0.01) return;
                const nextDue = getNextUnpaidLiabilityCycle(acc, bal, currentDate, acc.category === 'credit_card' ? 3 : 5);
                if (!nextDue || !nextDue.dueDate || !(nextDue.amount > 0)) return;
                const dueM = getMonthId(nextDue.dueDate);
                const alreadyHandled = cardMap.has(String(acc.id)) || loanMap.has(String(acc.id)) || pendingPayments.some(p => p.accId === String(acc.id));
                if (dueM === viewMonthId && !alreadyHandled) {
                    upcomingUnscheduled.push({
                        accId: String(acc.id),
                        accCategory: String(acc.category),
                        name: cleanName(acc.name || acc.id),
                        amount: r2(nextDue.amount),
                        day: nextDue.dueDate.getDate(),
                        dueMonthId: dueM,
                        inMonth: true
                    });
                } else if (dueM > viewMonthId && acc.category === 'credit_card' && nextDue.diffDays >= 0 && nextDue.diffDays <= 45) {
                    upcomingUnscheduled.push({
                        accId: String(acc.id),
                        accCategory: 'credit_card',
                        name: cleanName(acc.name || acc.id),
                        amount: r2(nextDue.amount),
                        day: nextDue.dueDate.getDate(),
                        dueMonthId: dueM,
                        inMonth: false
                    });
                }
            });
        }

        const finalizeList = (map) => Array.from(map.values()).map(it => {
            const origins = Array.from(it.originsSet || []);
            return { ...it, origins, originsSet: undefined };
        }).sort((a, b) => b.total - a.total);

        const directAccounts = Array.from(directAccMap.values()).filter(x => x.amount > 0).sort((a, b) => b.amount - a.amount);
        const cardPayments = finalizeList(cardMap);
        const loanPayments = finalizeList(loanMap);
        const extraPayments = finalizeList(extraMap);
        const cardSpendList = Array.from(cardSpendMap.values()).filter(x => x.amount > 0).sort((a, b) => b.amount - a.amount);

        const directTotal = r2(directAccounts.reduce((s, x) => s + x.amount, 0));
        const cardQuotaTotal = r2(cardPayments.reduce((s, x) => s + x.total, 0));
        const loanQuotaTotal = r2(loanPayments.reduce((s, x) => s + x.total, 0));
        const extraTotal = r2(extraPayments.reduce((s, x) => s + x.total, 0));
        const totalInstallmentsAndExtra = r2(cardQuotaTotal + loanQuotaTotal + extraTotal);
        const totalInstallmentFees = r2(
            [...cardPayments, ...loanPayments, ...extraPayments].reduce((s, x) => s + r2(x.fees || 0), 0)
        );
        const totalCashOut = r2(directTotal + totalInstallmentsAndExtra);
        const consumptionTotal = Math.max(0, r2(consumptionRaw - consumptionRefunds));

        return {
            locked: false,
            totalCashOut,
            directTotal,
            cardQuotaTotal,
            loanQuotaTotal,
            extraTotal,
            totalInstallmentsAndExtra,
            totalInstallmentFees,
            pendingTotal,
            directAccounts,
            cardPayments,
            loanPayments,
            extraPayments,
            pendingPayments,
            upcomingUnscheduled,
            cardSpendList,
            consumptionTotal,
            skippedCardSpend
        };
    };

    const syncViewSwitchButtons = (activeMode) => {
        const sw = document.getElementById('expenses-view-mode-switch');
        if (!sw) return;
        sw.querySelectorAll('[data-exp-view]').forEach(btn => {
            const act = btn.getAttribute('data-exp-view') === activeMode;
            btn.classList.toggle('active', act);
            btn.setAttribute('aria-selected', act ? 'true' : 'false');
        });
    };

    const hideConsumptionTipSiblings = () => {
        const sw = document.getElementById('expenses-view-mode-switch');
        const list = document.getElementById('expenses-category-list');
        if (!sw || !list) return;
        let cur = sw.nextElementSibling;
        while (cur && cur !== list) {
            if (cur.id !== 'expenses-paymethod-tip' && !cur.classList.contains('hidden')) {
                cur.setAttribute('data-exp-pm-hid', '1');
                cur.classList.add('hidden');
            }
            cur = cur.nextElementSibling;
        }
    };

    const resetExpensesHeroForConsumption = (targetMode = 'category') => {
        const kicker = document.getElementById('expenses-total-kicker');
        if (kicker) kicker.textContent = 'Total gastado';
        const subEl = document.getElementById('expenses-modal-subtitle');
        if (subEl) subEl.textContent = targetMode === 'merchant' ? 'Desglose por comercio' : 'Desglose por categoría';
        syncViewSwitchButtons(targetMode);

        const modal = document.getElementById('expenses-modal');
        if (modal) {
            modal.querySelectorAll('[data-exp-pm-hid="1"]').forEach(el => {
                el.classList.remove('hidden');
                el.removeAttribute('data-exp-pm-hid');
            });
        }
        const pmTip = document.getElementById('expenses-paymethod-tip');
        if (pmTip) pmTip.classList.add('hidden');
    };

    const renderPayMethodLumiTip = (data) => {
        const sw = document.getElementById('expenses-view-mode-switch');
        const list = document.getElementById('expenses-category-list');
        if (!sw || !list) return;

        let tip = document.getElementById('expenses-paymethod-tip');
        if (!tip) {
            tip = document.createElement('div');
            tip.id = 'expenses-paymethod-tip';
            tip.className = 'exp-pm-lumi-tip hidden';
            sw.insertAdjacentElement('afterend', tip);
        }

        const sparkIcon = typeof renderIcon === 'function' ? renderIcon('sparkles', 14) : '';
        const quotasAll = r2(data.cardQuotaTotal + data.loanQuotaTotal + data.extraTotal);
        const pct = data.totalCashOut > 0 ? Math.round((quotasAll / data.totalCashOut) * 100) : 0;

        let bodyHtml = '';
        let badgeTxt = 'Flujo de caja';
        if (data.totalCashOut <= 0) {
            bodyHtml = 'Aún no registras salidas de dinero ni pagos de cuotas en este mes.';
        } else if (quotasAll <= 0) {
            bodyHtml = 'Todos tus pagos cerrados del mes fueron gastos directos, sin cuotas de tarjetas ni préstamos.';
        } else {
            badgeTxt = `Cuotas: ${pct}%`;
            const feesPart = data.totalInstallmentFees > 0
                ? `, de los cuales <b class="privacy-sensitive">${esc(fmtM(data.totalInstallmentFees))}</b> corresponden a intereses y cargos.`
                : ' (todo aplicado a capital en tus registros).';
            bodyHtml = `Las cuotas y pagos de deudas representan el <b>${pct}%</b> de tu salida de caja (<b class="privacy-sensitive">${esc(fmtM(quotasAll))}</b>)${feesPart}`;
        }

        tip.innerHTML = `
            <div class="exp-pm-tip-head">
                <span class="exp-pm-tip-title">${sparkIcon} <span>Tip de Lumi</span></span>
                <span class="exp-pm-tip-badge">${esc(badgeTxt)}</span>
            </div>
            <p class="exp-pm-tip-body">${bodyHtml}</p>
        `;
        tip.classList.remove('hidden');
    };

    const buildPaymentRowHtml = (item, totalCash, badgeText, color) => {
        const pct = totalCash > 0 ? ((item.total / totalCash) * 100) : 0;
        const iconSvg = typeof renderIcon === 'function'
            ? renderIcon(item.accCategory === 'credit_card' ? 'card' : 'scale', 16)
            : '';
        const originsStr = Array.isArray(item.origins) && item.origins.length > 0 ? item.origins.join(', ') : '';
        const origSuffix = originsStr ? ` · desde ${originsStr}` : '';
        const breakdown = item.fees > 0
            ? `Cap: ${fmtM(item.principal)} · Int. y cargos: ${fmtM(item.fees)}${origSuffix}`
            : `Capital: ${fmtM(item.principal)}${origSuffix}`;
        const extraBadges = [
            badgeText ? `<span class="exp-cash-badge">${esc(badgeText)}</span>` : '',
            item.isFullPayoff && item.accCategory === 'credit_card' ? '<span class="exp-cash-badge is-soft">Pago total</span>' : '',
            item.hasLibranza ? '<span class="exp-cash-badge is-soft">Libranza</span>' : ''
        ].filter(Boolean).join('');

        return `
            <button type="button" class="acc-list-item exp-cash-row-btn" data-exp-pm-acc="${escA(item.accId)}" data-exp-pm-cat="${escA(item.accCategory)}">
                <div class="acc-list-name" style="gap:10px; min-width:0; flex:1;">
                    <span class="drawer-icon-box" style="width:32px; height:32px; border-radius:10px; background:color-mix(in srgb, ${color} 14%, transparent); color:${color}; flex-shrink:0;">
                        ${iconSvg}
                    </span>
                    <div style="min-width:0; flex:1; text-align:left;">
                        <span class="exp-cash-title-line">
                            <span class="exp-cash-name">${esc(item.name)}</span>
                            ${extraBadges}
                        </span>
                        <small class="exp-cash-sub privacy-sensitive">${esc(breakdown)}</small>
                    </div>
                </div>
                <div class="exp-cash-right">
                    <span class="acc-list-balance privacy-sensitive">${esc(fmtM(item.total))}</span>
                    <small class="exp-cash-pct">${pct.toFixed(1)}%</small>
                </div>
            </button>
        `;
    };

    const renderExpensesPayMethodView = (viewMonthId) => {
        const combinedBar = document.getElementById('expenses-combined-bar');
        const combinedLegend = document.getElementById('expenses-combined-legend');
        const list = document.getElementById('expenses-category-list');
        const totalEl = document.getElementById('expenses-total-amount');
        const kicker = document.getElementById('expenses-total-kicker');
        const subEl = document.getElementById('expenses-modal-subtitle');
        if (!combinedBar || !combinedLegend || !list) return;

        syncViewSwitchButtons('paymethod');
        if (kicker) kicker.textContent = 'Total salido de caja';
        if (subEl) subEl.textContent = 'Salidas reales del mes (con cuotas)';

        hideConsumptionTipSiblings();
        const lumiChipsBox = document.getElementById('expenses-lumi-chips-box');
        if (lumiChipsBox) lumiChipsBox.classList.add('hidden');

        combinedBar.innerHTML = '';
        combinedLegend.innerHTML = '';
        list.innerHTML = '';

        const data = computeMonthlyPayMethodBreakdown(viewMonthId);
        if (data.locked) return;

        if (totalEl) totalEl.textContent = fmtM(data.totalCashOut);
        renderPayMethodLumiTip(data);
        queueMicrotask(() => {
            if (window._lumenExpensesViewMode === 'paymethod') {
                hideConsumptionTipSiblings();
                document.getElementById('expenses-lumi-chips-box')?.classList.add('hidden');
            }
        });

        const segDefs = [
            { label: 'Directos', val: data.directTotal, color: '#0ea5e9' },
            { label: 'Cuotas TC', val: data.cardQuotaTotal, color: '#f59e0b' },
            { label: 'Préstamos', val: data.loanQuotaTotal, color: '#8b5cf6' },
            { label: 'Abonos extra', val: data.extraTotal, color: '#10b981' }
        ].filter(s => s.val > 0);

        if (data.totalCashOut > 0) {
            segDefs.forEach(seg => {
                const pct = (seg.val / data.totalCashOut) * 100;
                combinedBar.innerHTML += `<div class="segment" style="width:${pct}%; background-color:${seg.color};"></div>`;
                combinedLegend.innerHTML += `
                    <span class="accounts-legend-pill">
                        <span class="accounts-legend-dot" style="background-color:${seg.color};"></span>
                        <span>${esc(seg.label)}</span>
                        <span class="accounts-legend-pct">${pct.toFixed(0)}%</span>
                    </span>
                `;
            });
        }

        const parts = [];

        if (data.cardPayments.length > 0) {
            parts.push(`<div class="exp-cash-sec-head"><span>Cuotas Tarjetas de Crédito</span><strong class="privacy-sensitive">${esc(fmtM(data.cardQuotaTotal))}</strong></div>`);
            parts.push(data.cardPayments.map(it => buildPaymentRowHtml(it, data.totalCashOut, 'Tarjeta', '#f59e0b')).join(''));
        }

        if (data.loanPayments.length > 0) {
            parts.push(`<div class="exp-cash-sec-head"><span>Préstamos, Cupos y Libranzas</span><strong class="privacy-sensitive">${esc(fmtM(data.loanQuotaTotal))}</strong></div>`);
            parts.push(data.loanPayments.map(it => {
                const b = it.isQuickLoan ? 'Le debo' : (it.debtType === 'revolving' ? 'Cupo' : 'Préstamo');
                return buildPaymentRowHtml(it, data.totalCashOut, b, '#8b5cf6');
            }).join(''));
        }

        if (data.extraPayments.length > 0) {
            parts.push(`<div class="exp-cash-sec-head"><span>Abonos extra y pagos totales</span><strong class="privacy-sensitive">${esc(fmtM(data.extraTotal))}</strong></div>`);
            parts.push(data.extraPayments.map(it => {
                const b = it.isFullPayoff ? 'Pago total' : 'Abono extra';
                return buildPaymentRowHtml(it, data.totalCashOut, b, '#10b981');
            }).join(''));
        }

        if (data.directAccounts.length > 0) {
            parts.push(`<div class="exp-cash-sec-head"><span>Gastos directos por cuenta</span><strong class="privacy-sensitive">${esc(fmtM(data.directTotal))}</strong></div>`);
            const bankIcon = typeof renderIcon === 'function' ? renderIcon('bank', 16) : '';
            parts.push(data.directAccounts.map(it => {
                const pct = data.totalCashOut > 0 ? ((it.amount / data.totalCashOut) * 100) : 0;
                const movLbl = it.count === 1 ? '1 movimiento' : `${it.count} movimientos`;
                const rowAttrs = it.isRealAccount && it.accId
                    ? `data-exp-pm-acc="${escA(it.accId)}" data-exp-pm-cat="asset"`
                    : '';
                const tag = it.isRealAccount && it.accId ? 'button' : 'div';
                const extraCls = it.isRealAccount && it.accId ? 'exp-cash-row-btn' : '';
                return `
                    <${tag}${tag === 'button' ? ' type="button"' : ''} class="acc-list-item ${extraCls}" ${rowAttrs}>
                        <div class="acc-list-name" style="gap:10px; min-width:0; flex:1;">
                            <span class="drawer-icon-box" style="width:32px; height:32px; border-radius:10px; background:color-mix(in srgb, #0ea5e9 14%, transparent); color:#0ea5e9; flex-shrink:0;">
                                ${bankIcon}
                            </span>
                            <div style="min-width:0; flex:1; text-align:left;">
                                <span class="exp-cash-name" style="display:block;">${esc(it.name)}</span>
                                <small class="exp-cash-sub">${esc(movLbl)} · ${pct.toFixed(1)}% de caja</small>
                            </div>
                        </div>
                        <div class="exp-cash-right">
                            <span class="acc-list-balance privacy-sensitive">${esc(fmtM(it.amount))}</span>
                            <small class="exp-cash-pct">${pct.toFixed(1)}%</small>
                        </div>
                    </${tag}>
                `;
            }).join(''));
        }

        if (parts.length === 0) {
            parts.push('<p style="color:var(--text-muted); font-size:0.8125rem; padding:10px 0;">No hay pagos ni salidas de caja registrados en este mes.</p>');
        }

        // Pendientes programados del mes
        if (data.pendingPayments.length > 0) {
            parts.push(`<div class="exp-cash-sec-head is-pending"><span>Pendientes del mes</span><strong class="privacy-sensitive">${esc(fmtM(data.pendingTotal))}</strong></div>`);
            parts.push(data.pendingPayments.map(p => {
                const origTxt = p.originName ? ` · desde ${p.originName}` : '';
                return `
                    <div class="acc-list-item exp-cash-pending-row">
                        <div style="min-width:0; flex:1;">
                            <strong style="font-size:0.7812rem; color:var(--text-main);">${esc(p.name)}</strong>
                            <small class="exp-cash-sub">${p.dateLabel ? esc(p.dateLabel) + ' · ' : ''}Programado (no suma aún al pagado)${esc(origTxt)}</small>
                        </div>
                        <span class="acc-list-balance privacy-sensitive" style="font-size:0.8125rem; color:var(--text-muted);">${esc(fmtM(p.total))}</span>
                    </div>
                `;
            }).join(''));
        }

        // Cuotas del mes sin registrar pago
        const unschedInMonth = data.upcomingUnscheduled.filter(x => x.inMonth);
        if (unschedInMonth.length > 0) {
            parts.push('<div class="exp-cash-sec-head is-pending"><span>Cuotas de este mes sin pagar aún</span></div>');
            parts.push(unschedInMonth.map(u => `
                <button type="button" class="acc-list-item exp-cash-row-btn exp-cash-pending-row" data-exp-pm-acc="${escA(u.accId)}" data-exp-pm-cat="${escA(u.accCategory)}">
                    <div style="min-width:0; flex:1; text-align:left;">
                        <strong style="font-size:0.7812rem; color:var(--text-main);">${esc(u.name)}</strong>
                        <small class="exp-cash-sub">Vence el día ${u.day} · estimado aún no pagado</small>
                    </div>
                    <span class="acc-list-balance privacy-sensitive" style="font-size:0.8125rem; color:var(--text-muted);">${esc(fmtM(u.amount))}</span>
                </button>
            `).join(''));
        }

        // Acordeon compacto: Nuevos consumos con TC y cupos del mes (informativo)
        if (data.cardSpendList.length > 0) {
            const rowsHtml = data.cardSpendList.map(c => {
                const cntLbl = c.count === 1 ? '1 compra' : `${c.count} compras`;
                return `
                    <button type="button" class="exp-pm-cardspend-row" data-exp-pm-acc="${escA(c.accId)}" data-exp-pm-cat="${escA(c.accCategory)}">
                        <span><strong>${esc(c.name)}</strong> <small>${esc(cntLbl)}</small></span>
                        <b class="privacy-sensitive">${esc(fmtM(c.amount))}</b>
                    </button>
                `;
            }).join('');
            parts.push(`
                <details class="exp-pm-cardspend-acc">
                    <summary>
                        <span>Nuevos consumos con TC y cupos</span>
                        <span class="exp-pm-acc-right"><b class="privacy-sensitive">${esc(fmtM(data.skippedCardSpend))}</b> ▾</span>
                    </summary>
                    <div class="exp-pm-cardspend-body">
                        <small class="exp-cash-sub" style="margin:0 0 6px 0;">No se suma al total salido de caja para evitar doble conteo: contará el mes en que pagues cada cuota.</small>
                        ${rowsHtml}
                    </div>
                </details>
            `);
        }

        const nextCycleCards = data.upcomingUnscheduled.filter(x => !x.inMonth);
        if (nextCycleCards.length > 0) {
            const fmtMShort = (mId) => { const p = String(mId || "").split("-"); const ms = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"]; return p.length === 2 ? `${ms[Math.max(0, Math.min(11, (parseInt(p[1], 10) || 1) - 1))]} ${p[0]}` : String(mId || ""); }; const noteItems = nextCycleCards.map(n => `<b>${esc(n.name)}</b> (vence el ${n.day} ${esc(fmtMShort(n.dueMonthId))}: <span class="privacy-sensitive">${esc(fmtM(n.amount))}</span>)`).join(', ');
            parts.push(`<div class="exp-cash-note">Próximo ciclo (no suma en este mes): ${noteItems}.</div>`);
        }

        parts.push(`
            <div class="exp-cash-note">
                <strong>Comparativa con Consumo:</strong> tu gasto por fecha de compra del mes fue <b class="privacy-sensitive">${esc(fmtM(data.consumptionTotal))}</b>.
                ${data.skippedCardSpend > 0 ? `Se omitieron <b class="privacy-sensitive">${esc(fmtM(data.skippedCardSpend))}</b> en compras con TC o cupo rotativo para no duplicar al pagar tus cuotas.` : 'Aquí cada pago cuenta en el mes en que salió de tus cuentas o nómina.'}
            </div>
        `);

        list.innerHTML = parts.join('');
    };

    const bindExpensesPayMethodEvents = () => {
        const swEl = document.getElementById('expenses-view-mode-switch');
        if (swEl && swEl.dataset.pmSwBound !== '1') {
            swEl.dataset.pmSwBound = '1';
            swEl.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-exp-view]');
                if (!btn) return;
                const raw = btn.getAttribute('data-exp-view') || 'category';
                const nextMode = raw === 'paymethod' ? 'paymethod' : (raw === 'merchant' ? 'merchant' : 'category');
                ev.stopPropagation();
                if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
                window._lumenExpensesViewMode = nextMode;
                syncViewSwitchButtons(nextMode);
                const mId = window._lastExpensesBreakdownMonthId || (typeof viewDate !== 'undefined' && typeof getMonthId === 'function' ? getMonthId(viewDate) : '');
                if (nextMode === 'paymethod') {
                    renderExpensesPayMethodView(mId);
                } else {
                    resetExpensesHeroForConsumption(nextMode);
                    if (typeof renderExpensesBreakdown === 'function') renderExpensesBreakdown(mId);
                }
            }, true);
        }

        const modal = document.getElementById('expenses-modal');
        if (modal && modal.dataset.pmRowBound !== '1') {
            modal.dataset.pmRowBound = '1';
            modal.addEventListener('click', (ev) => {
                const row = ev.target.closest('[data-exp-pm-acc]');
                if (!row) return;
                const accId = row.getAttribute('data-exp-pm-acc') || '';
                const accCat = row.getAttribute('data-exp-pm-cat') || 'debt';
                if (!accId) return;
                modal.classList.add('hidden');
                const origin = accCat === 'credit_card' ? 'card' : (accCat === 'asset' ? 'home' : 'debt');
                window.openAccountDetail?.(accId, origin);
            });
        }
    };

    window._renderExpensesPayMethodView = renderExpensesPayMethodView;
    window._resetExpensesHeroForConsumption = resetExpensesHeroForConsumption;

    window.addEventListener?.('lumen:vault-locked', () => {
        window._lumenExpensesViewMode = 'category';
        resetExpensesHeroForConsumption('category');
        const list = document.getElementById('expenses-category-list');
        if (list) list.innerHTML = '';
        const bar = document.getElementById('expenses-combined-bar');
        if (bar) bar.innerHTML = '';
        const leg = document.getElementById('expenses-combined-legend');
        if (leg) leg.innerHTML = '';
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindExpensesPayMethodEvents, { once: true });
        else bindExpensesPayMethodEvents();
    }

    globalThis.LumenExpensesPayMethod = Object.freeze({
        computeMonthlyPayMethodBreakdown,
        renderExpensesPayMethodView
    });
})();

/* === BLOQUE 3: ACCION RAPIDA PASO AL SIGUIENTE CORTE EN TARJETAS === */
(() => {
    'use strict';
    window.toggleCardTxNextCycle = (cardId, txId) => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return;
        const tx = (financeData.transactions || []).find((t) => !t.isDeleted && String(t.id) === String(txId));
        const card = typeof getAccountObj === 'function' ? getAccountObj(cardId) : null;
        if (!tx || !card) return;

        if (tx.postingDate) {
            delete tx.postingDate;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            window.showLumenToast?.('Fecha contable restablecida a fecha real de compra', 'info');
        } else {
            const nextIso = typeof computeNextCyclePostingDateIso === 'function'
                ? computeNextCyclePostingDateIso(card, tx)
                : '';
            if (!nextIso) return;
            tx.postingDate = nextIso;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            const lbl = typeof window.formatTxPostingShortLabel === 'function' ? window.formatTxPostingShortLabel(nextIso) : nextIso;
            window.showLumenToast?.(`Pasada al siguiente corte (contable: ${lbl})`, 'success');
        }

        if (typeof updateDashboard === 'function') updateDashboard();
        if (typeof openAccountDetail === 'function') openAccountDetail(card.id);
    };

    document.addEventListener('click', (ev) => {
        const btn = ev.target.closest('[data-cc-shift-card][data-cc-shift-tx]');
        if (!btn) return;
        ev.preventDefault();
        ev.stopPropagation();
        window.toggleCardTxNextCycle(
            btn.getAttribute('data-cc-shift-card') || '',
            btn.getAttribute('data-cc-shift-tx') || ''
        );
    });
})();