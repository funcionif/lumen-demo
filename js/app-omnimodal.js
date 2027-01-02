// ============================================================
// JS/APP-OMNIMODAL.JS — OMNI-MODAL, CALCULADORA, SPLIT, REDONDEO, PLANTILLAS Y GMF
// Propósito único: controlador de botones del modal transaccional, soporte
// multimoneda y #tags, Omni-Modal 15D/15E, calculadora, división de gastos
// (Split), redondeo de ahorro, plantillas en 1 toque, borrador RAM y GMF 4x1000.
// ============================================================

// --- ORGANIZADOR VISUAL Y LÓGICA DE BOTONES (GUARDAR / DUPLICAR / ELIMINAR) ---
window.syncTxModalActionButtons = (isEditMode = false) => {
    const txForm = document.getElementById('transaction-form');
    if (!txForm) return;
    if (!isEditMode) {
        document.getElementById('tx-edit-split-group-bar')?.classList.add('hidden');
    }

    const submitBtn = txForm.querySelector('button[type="submit"]');
    const delBtn = document.getElementById('delete-btn');
    let dupBtn = document.getElementById('duplicate-tx-btn');

    if (!submitBtn) return;

    if (!dupBtn) {
        dupBtn = document.createElement('button');
        dupBtn.type = 'button';
        dupBtn.id = 'duplicate-tx-btn';
    }

    let actionsStack = document.getElementById('tx-modal-actions-stack');
    if (!actionsStack) {
        actionsStack = document.createElement('div');
        actionsStack.id = 'tx-modal-actions-stack';
        actionsStack.style.cssText = 'display:flex; flex-direction:column; gap:10px; margin-top:16px; width:100%;';

        const secondaryRow = document.createElement('div');
        secondaryRow.id = 'tx-edit-secondary-actions';
        secondaryRow.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:10px; width:100%;';

        const oldWrapper = submitBtn.parentElement;
        txForm.appendChild(actionsStack);
        actionsStack.appendChild(submitBtn);
        actionsStack.appendChild(secondaryRow);
        secondaryRow.appendChild(dupBtn);
        if (delBtn) secondaryRow.appendChild(delBtn);

        if (oldWrapper && oldWrapper !== txForm && oldWrapper.children.length === 0) {
            oldWrapper.style.display = 'none';
        }
    }

    submitBtn.style.width = '100%';
    submitBtn.style.margin = '0';
    submitBtn.style.minHeight = '46px';
    submitBtn.style.borderRadius = '14px';
    submitBtn.style.fontSize = '14.5px';
    submitBtn.style.fontWeight = '700';

    dupBtn.className = 'btn btn-secondary';
    dupBtn.style.cssText = 'display:inline-flex; align-items:center; justify-content:center; gap:6px; width:100%; min-height:42px; margin:0; padding:0 12px; border-radius:13px; font-size:0.8125rem; font-weight:700; background:var(--hover-bg); color:var(--text-main); border:1px solid var(--border-color);';
    dupBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>Duplicar</span>`;

    if (delBtn) {
        delBtn.className = 'btn';
        delBtn.style.cssText = 'display:inline-flex; align-items:center; justify-content:center; gap:6px; width:100%; min-height:42px; margin:0; padding:0 12px; border-radius:13px; font-size:0.8125rem; font-weight:700; background:rgba(239, 68, 68, 0.12); color:var(--negative); border:1px solid rgba(239, 68, 68, 0.28);';
        delBtn.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg><span>Eliminar</span>`;
    }

    const secondaryRow = document.getElementById('tx-edit-secondary-actions');
    if (secondaryRow) {
        secondaryRow.classList.toggle('hidden', !isEditMode);
        secondaryRow.style.display = isEditMode ? 'grid' : 'none';
    }
    dupBtn.classList.toggle('hidden', !isEditMode);
    if (delBtn) delBtn.classList.toggle('hidden', !isEditMode);

    if (!dupBtn.dataset.boundDup) {
        dupBtn.dataset.boundDup = '1';
        dupBtn.addEventListener('click', () => {
            const editInput = document.getElementById('edit-id');
            if (!editInput || !editInput.value) return;

            editInput.value = '';
            syncTxModalActionButtons(false);

            const titleEl = document.getElementById('modal-title');
            if (titleEl) titleEl.innerText = 'Duplicar Movimiento';

            const now = new Date();
            const dateInput = document.getElementById('trans-date');
            const timeInput = document.getElementById('trans-time');
            if (dateInput) dateInput.value = now.toLocaleDateString('en-CA');
            if (timeInput) timeInput.value = now.toTimeString().slice(0, 5);

            const statusInput = document.getElementById('trans-status');
            if (statusInput) statusInput.value = 'closed';
            const pendChkDup = document.getElementById('tx-status-pending-check');
            if (pendChkDup && pendChkDup.checked) {
                pendChkDup.checked = false;
                pendChkDup.dispatchEvent(new Event('change', { bubbles: true }));
            }

            window.LumenReceipts?.resetDraft?.();
            document.getElementById('tx-adjustment-convert-banner')?.remove();
            document.getElementById('tx-edit-split-group-bar')?.classList.add('hidden');
            document.getElementById('group-recurrence')?.classList.remove('hidden');
            window.syncEditRestructureLockBanner?.(null);
            window.syncEditLibranzaLockBanner?.(null);

            if (typeSelect?.value === 'transfer' && typeof updateTransferAllocationUI === 'function') {
                updateTransferAllocationUI({ preserveSelection: false, keepProvidedAmount: true });
            }
            if (typeof renderTransactionGmfPreview === 'function') renderTransactionGmfPreview();
            if (typeof window.syncTxRedesignUI === 'function') window.syncTxRedesignUI();

            hasUnsavedChanges = true;
            document.getElementById('amount')?.focus();
        });
    }
};

const txModalEl = document.getElementById('transaction-modal');
if (txModalEl) {
    const txModalObserver = new MutationObserver(() => {
        if (!txModalEl.classList.contains('hidden')) {
            const editId = document.getElementById('edit-id')?.value;
            syncTxModalActionButtons(!!editId);

            const tagsInput = document.getElementById('trans-tags');
            if (tagsInput) {
                if (editId) {
                    const tx = financeData.transactions.find(t => String(t.id) === String(editId));
                    tagsInput.value = (tx && Array.isArray(tx.tags) && tx.tags.length > 0)
                        ? tx.tags.map(tg => `#${tg}`).join(' ')
                        : '';
                } else {
                    tagsInput.value = '';
                }
                renderTxModalTagSuggestions();
            }
        }
    });
    txModalObserver.observe(txModalEl, { attributes: true, attributeFilter: ['class'] });
}

const getActivePayrollAlertData = () => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem('lumenPayrollQuincenaAlert') || 'null'); } catch {}
    if (!saved || !Array.isArray(saved.items) || saved.items.length === 0) return null;
    if ((Date.now() - (saved.createdAt || 0)) > 4 * 24 * 60 * 60 * 1000) return null;
    return saved;
};

window.syncNotificationBellBadge = (prefsOverride = null) => {
    const prefs = prefsOverride || (typeof getNotificationPrefs === 'function' ? getNotificationPrefs() : { pushEnabled: true });
    const isLocked = Boolean(window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked'));
    const activeAlerts = (!isLocked && Array.isArray(window._lumenActiveSmartAlerts)) ? window._lumenActiveSmartAlerts : [];
    const pulseBellSignals = (!isLocked && Array.isArray(window._lumenPulseBellSignals)) ? window._lumenPulseBellSignals : [];
    const payrollSaved = isLocked ? null : getActivePayrollAlertData();
    const urgentCount = activeAlerts.filter(a => a.isUrgent).length + pulseBellSignals.filter(s => s.tone === 'critical').length;
    const totalCount = activeAlerts.length + pulseBellSignals.length + (payrollSaved ? 1 : 0);

    const bellBtn = document.getElementById('btn-open-notifications');
    const badgeEl = document.getElementById('notif-bell-badge');
    if (bellBtn) bellBtn.classList.toggle('has-alerts', totalCount > 0);
    if (badgeEl) {
        badgeEl.classList.toggle('hidden', totalCount === 0);
        badgeEl.classList.toggle('is-urgent', urgentCount > 0);
        badgeEl.textContent = totalCount > 9 ? '9+' : String(totalCount);
    }

    const osBadgeCount = prefs.pushEnabled === false ? 0 : totalCount;
    if (typeof navigator !== 'undefined' && typeof navigator.setAppBadge === 'function') {
        if (osBadgeCount > 0) {
            navigator.setAppBadge(osBadgeCount).catch(() => {});
        } else if (typeof navigator.clearAppBadge === 'function') {
            navigator.clearAppBadge().catch(() => {});
        }
    }
};

window.renderNotificationsCenter = () => {
    const body = document.getElementById('notifications-center-body');
    const subEl = document.getElementById('notif-center-subtitle');
    const toolbar = document.getElementById('notif-center-toolbar');
    const dismissAllBtn = document.getElementById('notif-center-dismiss-all-btn');
    const restoreBtn = document.getElementById('notif-center-restore-btn');
    if (!body) return;

    if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
        body.innerHTML = '';
        return;
    }

    const activeAlerts = Array.isArray(window._lumenActiveSmartAlerts) ? window._lumenActiveSmartAlerts : [];
    const pulseBellSignals = Array.isArray(window._lumenPulseBellSignals) ? window._lumenPulseBellSignals : [];
    const payrollSaved = getActivePayrollAlertData();
    const urgentAlerts = activeAlerts.filter(a => a.isUrgent);
    const otherAlerts = activeAlerts.filter(a => !a.isUrgent);
    const dismissedCount = Array.isArray(financeData?.dismissedAlerts)
        ? financeData.dismissedAlerts.filter(k => !String(k || '').startsWith('bell:')).length
        : 0;
    const totalCount = activeAlerts.length + pulseBellSignals.length + (payrollSaved ? 1 : 0);
    const totalUrgent = urgentAlerts.length + pulseBellSignals.filter(s => s.tone === 'critical').length;

    if (subEl) {
        if (totalCount === 0) {
            subEl.textContent = 'Todo al día';
        } else if (urgentCountText(totalUrgent, totalCount - totalUrgent)) {
            subEl.textContent = urgentCountText(totalUrgent, totalCount - totalUrgent);
        }
    }

    function urgentCountText(u, o) {
        const parts = [];
        if (u > 0) parts.push(`${u} urgente${u === 1 ? '' : 's'} (≤ 3d)`);
        if (o > 0) parts.push(`${o} aviso${o === 1 ? '' : 's'}`);
        return parts.join(' - ');
    }

    if (dismissAllBtn) dismissAllBtn.classList.toggle('hidden', totalCount === 0);
    if (restoreBtn) {
        restoreBtn.classList.toggle('hidden', dismissedCount === 0);
        if (dismissedCount > 0) restoreBtn.textContent = `Restaurar (${dismissedCount})`;
    }
    if (toolbar) toolbar.classList.toggle('hidden', totalCount === 0 && dismissedCount === 0);

    body.innerHTML = '';
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const closeNotifCenter = () => document.getElementById('notifications-center-modal')?.classList.add('hidden');

    const renderSafeParts = (parts) => {
        if (typeof window.renderLumiPartsHtml === 'function') return window.renderLumiPartsHtml(parts);
        return (Array.isArray(parts) ? parts : []).map(p => {
            if (!p) return '';
            if (p.t === 'money') {
                const rawM = p.compact ? formatCompact(p.v) : formatMoney(p.v);
                return `<span class="privacy-sensitive">${esc(rawM)}</span>`;
            }
            if (p.t === 'strong') return `<strong>${esc(p.v)}</strong>`;
            return esc(p.v);
        }).join('');
    };

    const buildAlertCard = (al) => {
        const card = document.createElement('div');
        const isOverdue = typeof al.dueDays === 'number' && al.dueDays <= 0;
        card.className = `notif-item-card ${al.isUrgent ? (isOverdue ? 'is-urgent' : 'is-warn') : ''}`;
        card.innerHTML = `
            <div class="notif-item-top">
                <strong class="notif-item-title">${al.title}</strong>
                <button type="button" class="btn-dismiss-alert" title="Marcar como leída" aria-label="Marcar como leída">${renderIcon('check', 13)}</button>
            </div>
            <div class="notif-item-desc">${al.desc}</div>
            <div class="notif-item-footer">
                <span></span>
                <button type="button" class="btn-download-ics" style="display:inline-flex; align-items:center; gap:4px;">${al.actionLabel}</button>
            </div>
        `;
        card.querySelector('.btn-dismiss-alert')?.addEventListener('click', (e) => {
            e.stopPropagation();
            dismissSmartAlert(al.id);
            updateDashboard();
            window.renderNotificationsCenter();
        });
        card.querySelector('.btn-download-ics')?.addEventListener('click', (e) => {
            e.stopPropagation();
            closeNotifCenter();
            al.onAction?.();
            if (String(al.id || '').startsWith('pending_')) {
                setTimeout(() => document.getElementById('history-section-title')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
            }
        });
        return card;
    };

    const buildPulseBellCard = (sig) => {
        const card = document.createElement('div');
        const toneCls = sig.tone === 'critical' ? 'is-urgent' : (sig.tone === 'warn' ? 'is-warn' : '');
        card.className = `notif-item-card ${toneCls}`;

        const safeActions = (Array.isArray(sig.actions) ? sig.actions : [])
            .filter(act => act && act.cmd && act.label && (!window.LumenSecurity?.isAllowedCommand || window.LumenSecurity.isAllowedCommand(act.cmd)))
            .slice(0, 2);

        const actionsHtml = safeActions.map(act => `
            <button type="button" class="lumi-action-btn ${act.variant === 'primary' ? 'is-primary' : 'is-secondary'}" data-lumen-cmd="${escA(act.cmd)}" data-lumen-args="${escA(JSON.stringify(act.args || []))}" data-lumen-close="1">
                ${renderIcon(act.icon || 'layers', 12)}
                <span>${esc(act.label)}</span>
            </button>
        `).join('');

        card.innerHTML = `
            <div class="notif-item-top">
                <strong class="notif-item-title">${renderIcon(sig.icon || 'bell', 14)}<span>${renderSafeParts(sig.titleParts)}</span></strong>
                <button type="button" class="btn-dismiss-alert" title="Marcar como leída" aria-label="Marcar como leída">${renderIcon('check', 13)}</button>
            </div>
            <div class="notif-item-desc">${renderSafeParts(sig.bodyParts)}</div>
            ${actionsHtml ? `<div class="notif-item-footer" style="justify-content:flex-start; flex-wrap:wrap; gap:6px;">${actionsHtml}</div>` : ''}
        `;

        card.querySelector('.btn-dismiss-alert')?.addEventListener('click', (e) => {
            e.stopPropagation();
            const key = String(sig.dismissKey || '');
            if (key) {
                if (!Array.isArray(financeData.dismissedAlerts)) financeData.dismissedAlerts = [];
                financeData.dismissedAlerts = financeData.dismissedAlerts.filter(k => k !== `bell:${key}`);
                if (!financeData.dismissedAlerts.includes(key)) {
                    financeData.dismissedAlerts.push(key);
                    if (financeData.dismissedAlerts.length > 80) {
                        financeData.dismissedAlerts = financeData.dismissedAlerts.slice(-80);
                    }
                }
                localStorage.setItem('myFinances', JSON.stringify(financeData));
            }
            syncDismissedAlertsButton();
            updateDashboard();
            window.renderNotificationsCenter();
        });
        return card;
    };

    if (totalCount === 0) {
        body.innerHTML = `
            <div class="notif-empty-state">
                <span class="drawer-icon-box positive-box" style="width:46px; height:46px; border-radius:15px;">
                    ${renderIcon('check', 22)}
                </span>
                <strong style="font-size:0.9062rem; color:var(--text-main);">¡Todo al día!</strong>
                <small style="font-size:0.75rem; max-width:250px; line-height:1.45;">No tienes vencimientos próximos ni avisos pendientes por gestionar.</small>
            </div>
        `;
        return;
    }

    if (urgentAlerts.length > 0) {
        const sec = document.createElement('div');
        sec.innerHTML = `<div class="notif-section-head is-urgent"><span>Urgentes (≤ 3 días)</span><span>${urgentAlerts.length}</span></div>`;
        const stack = document.createElement('div');
        stack.style.cssText = 'display:flex; flex-direction:column; gap:8px;';
        urgentAlerts.forEach(al => stack.appendChild(buildAlertCard(al)));
        sec.appendChild(stack);
        body.appendChild(sec);
    }

    if (pulseBellSignals.length > 0) {
        const hasCritPulse = pulseBellSignals.some(s => s.tone === 'critical');
        const secPulse = document.createElement('div');
        secPulse.innerHTML = `<div class="notif-section-head ${hasCritPulse ? 'is-urgent' : ''}"><span>Pulso de hoy</span><span>${pulseBellSignals.length}</span></div>`;
        const stackPulse = document.createElement('div');
        stackPulse.style.cssText = 'display:flex; flex-direction:column; gap:8px;';
        pulseBellSignals.forEach(sig => stackPulse.appendChild(buildPulseBellCard(sig)));
        secPulse.appendChild(stackPulse);
        body.appendChild(secPulse);
    }

    if (payrollSaved) {
        const countItems = payrollSaved.items.length;
        const totalLabelHtml = `${countItems} pago${countItems === 1 ? '' : 's'} · Total <span class="privacy-sensitive">${formatMoneyHtml(payrollSaved.totalDue || 0)}</span>`;
        const showCollapse = countItems > 4;

        const buildPayrollRow = (item) => {
            if (typeof item === 'string') {
                const cleanStr = item.replace(/^TC\s+TC\b/i, 'TC');
                return `<div style="font-size:0.7188rem; color:var(--text-main); font-weight:600;">- ${esc(cleanStr)}</div>`;
            }
            const cleanName = String(item.name || '').replace(/^TC\s+TC\b/i, 'TC');
            const dateBadge = item.dateStr
                ? `<span style="font-size:0.6562rem; color:var(--text-muted); font-weight:600; white-space:nowrap;">· Vence ${esc(item.dateStr)}</span>`
                : '';
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; font-size:0.7188rem; line-height:1.3;">
                    <div style="min-width:0; flex:1; display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                        <span style="font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${esc(cleanName)}</span>
                        ${dateBadge}
                    </div>
                    <strong class="privacy-sensitive" style="font-size:0.75rem; font-weight:800; color:var(--text-main); white-space:nowrap; flex-shrink:0;">${formatMoneyHtml(item.amount || 0)}</strong>
                </div>
            `;
        };

        const secPay = document.createElement('div');
        secPay.innerHTML = `<div class="notif-section-head"><span>Plan de pagos del periodo</span></div>`;
        const pCard = document.createElement('div');
        pCard.className = 'notif-payroll-card';
        pCard.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
                <div style="min-width:0; flex:1;">
                    <div style="font-size:0.8125rem; font-weight:800; color:var(--text-main); display:flex; align-items:center; gap:6px;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>
                        <span>${esc(payrollSaved.title || 'Pagos de esta quincena')}</span>
                    </div>
                    <div style="font-size:0.6875rem; color:var(--text-muted); font-weight:700; margin-top:1px;">${totalLabelHtml}</div>
                </div>
                <button type="button" id="notif-dismiss-payroll-btn" class="btn-dismiss-alert" title="Entendido" aria-label="Descartar resumen de pagos">${renderIcon('check', 13)}</button>
            </div>
            <div id="notif-payroll-rows" style="display:flex; flex-direction:column; gap:6px; padding-top:8px; border-top:1px dashed var(--border-color);">
                ${(showCollapse ? payrollSaved.items.slice(0, 4) : payrollSaved.items).map(buildPayrollRow).join('')}
            </div>
            ${showCollapse ? `<button type="button" id="notif-payroll-toggle-btn" class="mini-action-btn" style="width:100%; font-size:0.6875rem; padding:6px;">Ver los ${payrollSaved.items.length} pagos ▾</button>` : ''}
        `;

        pCard.querySelector('#notif-dismiss-payroll-btn')?.addEventListener('click', (e) => {
            e.stopPropagation();
            localStorage.removeItem('lumenPayrollQuincenaAlert');
            window.syncNotificationBellBadge();
            window.renderNotificationsCenter();
        });

        const toggleBtn = pCard.querySelector('#notif-payroll-toggle-btn');
        if (toggleBtn) {
            let expanded = false;
            toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                expanded = !expanded;
                const rowsEl = pCard.querySelector('#notif-payroll-rows');
                if (rowsEl) {
                    rowsEl.innerHTML = (expanded ? payrollSaved.items : payrollSaved.items.slice(0, 4)).map(buildPayrollRow).join('');
                }
                toggleBtn.textContent = expanded ? 'Mostrar menos ▴' : `Ver los ${payrollSaved.items.length} pagos ▾`;
            });
        }

        secPay.appendChild(pCard);
        body.appendChild(secPay);
    }

    if (otherAlerts.length > 0) {
        const secOther = document.createElement('div');
        secOther.innerHTML = `<div class="notif-section-head"><span>Avisos del mes</span><span>${otherAlerts.length}</span></div>`;
        const stack = document.createElement('div');
        stack.style.cssText = 'display:flex; flex-direction:column; gap:8px;';
        otherAlerts.forEach(al => stack.appendChild(buildAlertCard(al)));
        secOther.appendChild(stack);
        body.appendChild(secOther);
    }
};

window.openNotificationsCenter = () => {
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    const modal = document.getElementById('notifications-center-modal');
    if (!modal) return;
    window.renderNotificationsCenter();
    modal.classList.remove('hidden');
};

// Mantener compatibilidad: ya no inyecta tarjeta gigante en Inicio, solo actualiza campana y centro
window.renderPayrollQuincenaBanner = () => {
    document.getElementById('payroll-quincena-inapp-banner')?.remove();
    window.syncNotificationBellBadge?.();
    if (!document.getElementById('notifications-center-modal')?.classList.contains('hidden')) {
        window.renderNotificationsCenter?.();
    }
};

document.getElementById('btn-open-notifications')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.openNotificationsCenter();
});

document.getElementById('close-notifications-center-btn')?.addEventListener('click', () => {
    document.getElementById('notifications-center-modal')?.classList.add('hidden');
});

document.getElementById('btn-notif-center-settings')?.addEventListener('click', () => {
    document.getElementById('notifications-center-modal')?.classList.add('hidden');
    if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
    document.getElementById('profile-modal')?.classList.remove('hidden');
    document.getElementById('profile-main-view')?.classList.add('hidden');
    document.querySelectorAll('.profile-body').forEach(v => v.classList.add('hidden'));
    const notifView = document.getElementById('profile-notifications-view');
    if (notifView) {
        notifView.classList.remove('hidden');
        notifView.scrollTop = 0;
    }
    if (typeof renderNotificationsPrefsUI === 'function') renderNotificationsPrefsUI();
});

document.getElementById('notif-center-dismiss-all-btn')?.addEventListener('click', () => {
    if (!Array.isArray(financeData.dismissedAlerts)) financeData.dismissedAlerts = [];
    const activeAlerts = Array.isArray(window._lumenActiveSmartAlerts) ? window._lumenActiveSmartAlerts : [];
    activeAlerts.forEach(al => {
        if (!financeData.dismissedAlerts.includes(al.id)) financeData.dismissedAlerts.push(al.id);
    });
    const pulseBellSignals = Array.isArray(window._lumenPulseBellSignals) ? window._lumenPulseBellSignals : [];
    pulseBellSignals.forEach(sig => {
        const key = String(sig?.dismissKey || '');
        if (!key) return;
        financeData.dismissedAlerts = financeData.dismissedAlerts.filter(k => k !== `bell:${key}`);
        if (!financeData.dismissedAlerts.includes(key)) financeData.dismissedAlerts.push(key);
    });
    if (financeData.dismissedAlerts.length > 80) {
        financeData.dismissedAlerts = financeData.dismissedAlerts.slice(-80);
    }
    localStorage.removeItem('lumenPayrollQuincenaAlert');
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    syncDismissedAlertsButton();
    updateDashboard();
    window.renderNotificationsCenter();
});

document.getElementById('notif-center-restore-btn')?.addEventListener('click', () => {
    financeData.dismissedAlerts = [];
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    syncDismissedAlertsButton();
    updateDashboard();
    window.renderNotificationsCenter();
});

window.triggerPayrollQuincenaAlert = async (refDateStr) => {
    try {
        let salCfg = {};
        try { salCfg = JSON.parse(localStorage.getItem('myFinancesSalary') || '{}'); } catch {}
        const cfgValues = Object.values(salCfg).map(v => String(v || '').toLowerCase().trim());
        const rawDays = String(salCfg.payDays || salCfg.paymentDays || '');
        const nums = (rawDays.match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= 31);
        const isMonthly = cfgValues.some(v => v === 'monthly' || v === 'mensual')
            || salCfg.isBiweekly === false
            || (!cfgValues.some(v => v === 'biweekly' || v === 'quincenal') && salCfg.isBiweekly !== true && nums.length === 1);

        const periodTitle = isMonthly ? 'Pagos de este mes' : 'Pagos de esta quincena';
        const periodPhrase = isMonthly ? 'este mes' : 'esta quincena';

        const rawBase = refDateStr ? new Date(`${refDateStr}T12:00:00`) : new Date();
        const baseDate = new Date(rawBase.getFullYear(), rawBase.getMonth(), rawBase.getDate(), 0, 0, 0);

        let horizon = new Date(rawBase.getFullYear(), rawBase.getMonth(), rawBase.getDate() + (isMonthly ? 30 : 15), 23, 59, 59);
        if (typeof window.getResolvedSalaryPayDays === 'function') {
            const y = baseDate.getFullYear();
            const m = baseDate.getMonth();
            const nextM = new Date(y, m + 1, 1);
            const candidates = [
                ...window.getResolvedSalaryPayDays(salCfg, y, m).map(d => new Date(y, m, d, 23, 59, 59)),
                ...window.getResolvedSalaryPayDays(salCfg, nextM.getFullYear(), nextM.getMonth()).map(d => new Date(nextM.getFullYear(), nextM.getMonth(), d, 23, 59, 59))
            ];
            const minAhead = new Date(baseDate.getTime() + 3 * 86400000);
            const nextPay = candidates.find(dt => dt >= minAhead);
            if (nextPay) {
                horizon = new Date(nextPay.getFullYear(), nextPay.getMonth(), nextPay.getDate() - 1, 23, 59, 59);
            }
        }

        const formatShortDue = (d) => d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
        const hideAmounts = localStorage.getItem('myFinancesPrivacyMode') === 'true';
        const items = [];
        let totalDue = 0;

        // 1. Pagos recurrentes de gasto activos en el horizonte (15 o 30 días)
        (financeData.subscriptions || []).filter(s => s.status === 'active' && s.type !== 'income' && !s.isPatrimonialOnly && s.nextBillingDate).forEach(sub => {
            if (typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(sub, sub.nextBillingDate)) return;
            const d = new Date(`${sub.nextBillingDate}T12:00:00`);
            const dueMId = getMonthId(d);
            if (sub.cycle !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && isRecurringPaidInMonth(sub, dueMId)) return;
            const amt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(Number(sub.amount) || 0);
            if (d >= baseDate && d <= horizon && amt > 0) {
                items.push({ name: stripLeadingEmoji(sub.name), amount: amt, dateStr: formatShortDue(d), ts: d.getTime() });
                totalDue = round2(totalDue + amt);
            }
        });

        // 2. Gastos pendientes en el horizonte
        (financeData.transactions || []).filter(t => !t.isDeleted && t.type === 'expense' && t.status === 'pending').forEach(tx => {
            const d = new Date(tx.id);
            const amt = round2(tx.budgetedAmount || tx.amount || 0);
            if (d >= baseDate && d <= horizon && amt > 0) {
                items.push({ name: stripLeadingEmoji(tx.description || tx.category || 'Pago programado'), amount: amt, dateStr: formatShortDue(d), ts: d.getTime() });
                totalDue = round2(totalDue + amt);
            }
        });

        // 3. Tarjetas de crédito con ciclo impago real en el horizonte
        const currSnap = computeBalancesUpTo(getMonthId(baseDate));
        const maxDaysBase = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, 0).getDate();
        const maxDaysNext = new Date(baseDate.getFullYear(), baseDate.getMonth() + 2, 0).getDate();

        (financeData.customAccounts || []).filter(a => a.category === 'credit_card' && a.paymentDay).forEach(c => {
            const bal = round2(currSnap.bals[c.id] || 0);
            if (bal > 0) {
                let payDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), Math.min(c.paymentDay, maxDaysBase), 12, 0, 0);
                if (payDate < baseDate) {
                    payDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, Math.min(c.paymentDay, maxDaysNext), 12, 0, 0);
                }
                if (payDate <= horizon) {
                    const st = typeof getLiabilityDueCycleState === 'function'
                        ? getLiabilityDueCycleState(c, bal, payDate, baseDate)
                        : { isPaid: false, remainingQuota: calculateCardMinPaymentEstimate(c, bal).totalMinPayment };
                    const amt = st.isPaid ? 0 : round2(st.remainingQuota || 0);
                    if (amt > 0) {
                        const cleanCard = stripLeadingEmoji(c.name);
                        const cardTitle = /^(tc\b|tarjeta\b)/i.test(cleanCard) ? cleanCard : `TC ${cleanCard}`;
                        items.push({ name: cardTitle, amount: amt, dateStr: formatShortDue(payDate), ts: payDate.getTime() });
                        totalDue = round2(totalDue + amt);
                    }
                }
            }
        });

        // 4. Préstamos activos (no libranza) con cuota impaga real en el horizonte
        (financeData.customAccounts || []).filter(a => a.category === 'debt' && !a.payrollDeduction).forEach(d => {
            const bal = round2(currSnap.bals[d.id] || 0);
            if (bal > 0) {
                const payDay = Number(d.paymentDay) || 30;
                let payDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), Math.min(payDay, maxDaysBase), 12, 0, 0);
                if (payDate < baseDate) {
                    payDate = new Date(baseDate.getFullYear(), baseDate.getMonth() + 1, Math.min(payDay, maxDaysNext), 12, 0, 0);
                }
                if (payDate <= horizon) {
                    const st = (d.paymentDay && typeof getLiabilityDueCycleState === 'function')
                        ? getLiabilityDueCycleState(d, bal, payDate, baseDate)
                        : null;
                    if (st && st.isPaid) return;
                    const qInfo = typeof getDebtMonthlyQuotaBreakdown === 'function'
                        ? getDebtMonthlyQuotaBreakdown(d, bal)
                        : { totalQuota: round2(d.debtMonthlyPayment || 0) };
                    const amt = st ? round2(st.remainingQuota || 0) : round2(qInfo.totalQuota || 0);
                    if (amt > 0) {
                        items.push({ name: stripLeadingEmoji(d.name), amount: amt, dateStr: formatShortDue(payDate), ts: payDate.getTime() });
                        totalDue = round2(totalDue + amt);
                    }
                }
            }
        });

        if (items.length === 0) return;

        // Ordenar cronológicamente del vencimiento más cercano al más lejano
        items.sort((a, b) => a.ts - b.ts);

        // A. Guardar y mostrar la tarjeta inteligente dentro de la app
        localStorage.setItem('lumenPayrollQuincenaAlert', JSON.stringify({
            title: periodTitle,
            items,
            totalDue,
            createdAt: Date.now()
        }));
        window.renderPayrollQuincenaBanner();

        // B. Disparar notificación nativa de Android
        if (!window.Capacitor?.isNativePlatform?.()) return;
        const LocalNotifications = window.Capacitor?.Plugins?.LocalNotifications;
        if (!LocalNotifications) return;

        let perm = await LocalNotifications.checkPermissions();
        if (perm.display === 'prompt') perm = await LocalNotifications.requestPermissions();
        if (perm.display !== 'granted') return;

        const previewList = items.slice(0, 3).map(it =>
            hideAmounts ? `${it.name} (${it.dateStr})` : `${it.name} (${it.dateStr}: ${formatMoney(it.amount)})`
        ).join(', ') + (items.length > 3 ? ` y ${items.length - 3} más` : '');

        const bodyText = hideAmounts
            ? `Tienes ${items.length} pago(s) ${periodPhrase}: ${previewList}.`
            : `Cubre ${items.length} pago(s) (${formatMoney(totalDue)}) ${periodPhrase}: ${previewList}.`;

        await window.ensureLumenNativeNotifChannel?.(LocalNotifications);
        await LocalNotifications.schedule({
            notifications: [{
                id: 8888,
                title: `Nómina registrada | ${periodTitle}`,
                body: bodyText,
                channelId: 'lumen_alerts_v4',
                sound: 'lumen_notify.wav',
                iconColor: '#00C49F',
                isExactNotification: false,
                schedule: { at: new Date(Date.now() + 2500), allowWhileIdle: true },
                smallIcon: 'ic_stat_lumen'
            }]
        });
    } catch (err) {
        console.warn('Error en alerta de nómina:', err);
    }
};

// Renderizar el banner si ya había una alerta activa al abrir la app
document.addEventListener('DOMContentLoaded', () => setTimeout(() => window.renderPayrollQuincenaBanner(), 300));

// --- SOPORTE MULTIMONEDA OFFLINE Y CAPTURA TRANSACCIONAL DE #TAGS EN MODAL ---
let activeTxCurrency = 'COP';
let pendingTxTagsPayload = null;
let txCustomFxRateOverride = 0;
let txCustomFxCurrency = '';

const resolveBaseTxCurrencyRate = (currCode = activeTxCurrency) => {
    const code = String(currCode || 'COP').trim().toUpperCase() || 'COP';
    if (code === 'COP') return 1;
    const roundFx = typeof round4 === 'function' ? round4 : round2;

    const forcedLegRate = Number(window._activeTxTripLegRate);
    const forcedLegCurr = String(window._activeTxTripLegCurrency || '').trim().toUpperCase();
    if (forcedLegCurr === code && Number.isFinite(forcedLegRate) && forcedLegRate > 0) {
        return roundFx(forcedLegRate);
    }

    if (typeof normalizeTripConfig === 'function' && financeData?.tripMode?.active) {
        const cfg = normalizeTripConfig(financeData.tripMode);
        const legId = String(window._activeTxTripLegId || cfg.activeLegId || '');
        const legMatch = cfg.legs.find((l) => l.id === legId && l.currency === code)
            || cfg.legs.find((l) => l.currency === code);
        if (legMatch && Number.isFinite(legMatch.rateToCop) && legMatch.rateToCop > 0) {
            return roundFx(legMatch.rateToCop);
        }
    }

    if (typeof resolveTripCurrencyRateToCop === 'function') {
        return resolveTripCurrencyRateToCop(code, 0, financeData?.tripMode || null);
    }

    return (financeData.exchangeRates && Number(financeData.exchangeRates[code]))
        || (code === 'USD' ? 4150 : (code === 'EUR' ? 4420 : 1));
};

const resolveActiveTxCurrencyRate = (currCode = activeTxCurrency) => {
    const code = String(currCode || 'COP').trim().toUpperCase() || 'COP';
    if (code === 'COP') return 1;
    const roundFx = typeof round4 === 'function' ? round4 : round2;
    if (txCustomFxCurrency === code && Number.isFinite(txCustomFxRateOverride) && txCustomFxRateOverride > 0) {
        return roundFx(txCustomFxRateOverride);
    }
    return resolveBaseTxCurrencyRate(code);
};

const syncTxCurrencyHeroSymbol = (currCode = activeTxCurrency) => {
    const symEl = document.getElementById('tx-hero-curr-symbol');
    if (!symEl) return;
    const code = String(currCode || 'COP').trim().toUpperCase() || 'COP';
    const cat = (typeof TRIP_CURRENCY_CATALOG === 'object' && TRIP_CURRENCY_CATALOG) ? TRIP_CURRENCY_CATALOG[code] : null;
    symEl.textContent = cat?.symbol || (code === 'USD' ? 'US$' : (code === 'EUR' ? '€' : '$'));
};

const updateTxCurrencyPreview = () => {
    const previewEl = document.getElementById('tx-currency-preview');
    const inputEl = document.getElementById('amount');
    const customWrap = document.getElementById('tx-custom-fx-rate-wrap');
    const customLbl = document.getElementById('tx-custom-fx-rate-label');
    const customInp = document.getElementById('tx-custom-fx-rate');
    syncTxCurrencyHeroSymbol(activeTxCurrency);
    if (!previewEl || !inputEl) return;

    const rawVal = parseMoneyInput(inputEl.value);
    if (activeTxCurrency === 'COP') {
        if (customWrap) customWrap.classList.add('hidden');
        const editId = document.getElementById('edit-id')?.value || '';
        const editTx = editId ? (financeData.transactions || []).find((t) => String(t.id) === String(editId)) : null;
        if (editTx && editTx.originalCurrency && editTx.originalCurrency !== 'COP' && Number(editTx.exchangeRateApplied) > 0) {
            const escH = window.escapeHtml || ((s) => String(s ?? ''));
            const origAmtTxt = Number(editTx.originalAmount) > 0 ? `${formatNumberInput(editTx.originalAmount, 2)} ${escH(editTx.originalCurrency)}` : escH(editTx.originalCurrency);
            previewEl.classList.remove('hidden');
            previewEl.innerHTML = `Tasa histórica congelada: <b style="color:var(--text-main);">${origAmtTxt}</b> × ${formatMoney(editTx.exchangeRateApplied)} COP`;
        } else {
            previewEl.classList.add('hidden');
        }
        document.dispatchEvent(new CustomEvent('lumen:tx-currency-preview-updated', {
            detail: { currency: 'COP', rate: 1, foreignAmount: rawVal, amountCop: rawVal }
        }));
        return;
    }

    const baseRate = resolveBaseTxCurrencyRate(activeTxCurrency);
    const rate = resolveActiveTxCurrencyRate(activeTxCurrency);
    const convertedCop = rawVal > 0 ? round2(rawVal * rate) : 0;
    const escC = window.escapeHtml || ((s) => String(s ?? ''));

    if (customWrap) {
        customWrap.classList.remove('hidden');
        if (customLbl) customLbl.textContent = `Tasa (1 ${activeTxCurrency} =)`;
        if (customInp) {
            customInp.placeholder = `${formatNumberInput(baseRate)} COP`;
            if (txCustomFxCurrency !== activeTxCurrency && document.activeElement !== customInp) {
                customInp.value = '';
            }
        }
    }

    previewEl.classList.remove('hidden');
    const customTag = (txCustomFxCurrency === activeTxCurrency && txCustomFxRateOverride > 0) ? ' · tasa propia' : '';
    if (rawVal <= 0) {
        previewEl.innerHTML = `Moneda activa: <b style="color:var(--text-main);">${escC(activeTxCurrency)}</b> · 1 ${escC(activeTxCurrency)} = ${formatMoney(rate)} COP${customTag}`;
    } else {
        previewEl.innerHTML = `Conversión: <b style="color:var(--text-main);">${formatMoney(convertedCop)} COP</b> (1 ${escC(activeTxCurrency)} = ${formatMoney(rate)}${customTag})`;
    }

    document.dispatchEvent(new CustomEvent('lumen:tx-currency-preview-updated', {
        detail: { currency: activeTxCurrency, rate, foreignAmount: rawVal, amountCop: convertedCop }
    }));
};

document.getElementById('tx-custom-fx-rate')?.addEventListener('input', (ev) => {
    const parsed = parseMoneyInput(ev.target.value);
    if (parsed > 0 && activeTxCurrency !== 'COP') {
        txCustomFxCurrency = activeTxCurrency;
        txCustomFxRateOverride = parsed;
    } else {
        txCustomFxCurrency = '';
        txCustomFxRateOverride = 0;
    }
    updateTxCurrencyPreview();
});

document.getElementById('btn-tx-reset-fx-rate')?.addEventListener('click', () => {
    txCustomFxCurrency = '';
    txCustomFxRateOverride = 0;
    const inp = document.getElementById('tx-custom-fx-rate');
    if (inp) inp.value = '';
    updateTxCurrencyPreview();
});

window.getActiveTxCurrency = () => activeTxCurrency;
window.resolveActiveTxCurrencyRate = resolveActiveTxCurrencyRate;
window.getActiveTxAmountCop = () => {
    const rawVal = parseMoneyInput(document.getElementById('amount')?.value || '0');
    if (rawVal <= 0) return 0;
    return activeTxCurrency === 'COP'
        ? round2(rawVal)
        : round2(rawVal * resolveActiveTxCurrencyRate(activeTxCurrency));
};

window.setActiveTxCurrency = (currCode = 'COP', options = {}) => {
    const rawCode = String(currCode || 'COP').trim().toUpperCase() || 'COP';
    const allowMulticurrency = typeof window.isTxModalFeatureEnabled === 'function'
        ? (window.isTxModalFeatureEnabled('multicurrency') || Boolean(document.getElementById('edit-id')?.value && rawCode !== 'COP'))
        : (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tx_multicurrency'));
    const code = allowMulticurrency ? rawCode : 'COP';
    const pillsWrap = document.getElementById('tx-currency-pills');
    if (pillsWrap) {
        let targetBtn = pillsWrap.querySelector(`.pill-btn[data-curr="${code}"]`);
        if (!targetBtn && code !== 'COP') {
            pillsWrap.querySelectorAll('.pill-btn[data-trip-dyn-curr="1"]').forEach((b) => b.remove());
            targetBtn = document.createElement('button');
            targetBtn.type = 'button';
            targetBtn.className = 'pill-btn';
            targetBtn.setAttribute('data-curr', code);
            targetBtn.setAttribute('data-trip-dyn-curr', '1');
            targetBtn.style.cssText = 'padding:2px 8px; font-size:0.625rem;';
            targetBtn.textContent = code;
            pillsWrap.appendChild(targetBtn);
        }
        pillsWrap.querySelectorAll('.pill-btn').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-curr') === code);
        });
    }

    const changed = activeTxCurrency !== code;
    activeTxCurrency = code;
    syncTxCurrencyHeroSymbol(code);

    const amtInput = document.getElementById('amount');
    if (amtInput && !options.preserveAmount && changed && options.clearOnSwitch !== false) {
        amtInput.value = '';
    }
    updateTxCurrencyPreview();
    if (options.focusInput && amtInput) amtInput.focus();

    if (typeof _txGmfInverseState !== 'undefined') _txGmfInverseState = null;
    setTimeout(() => {
        if (typeof updateCoinRoundingUI === 'function') updateCoinRoundingUI();
        if (typeof renderDuplicateTransactionAlert === 'function') renderDuplicateTransactionAlert();
        if (typeof renderTransactionGmfPreview === 'function') renderTransactionGmfPreview();
    }, 20);
};

document.getElementById('amount')?.addEventListener('input', updateTxCurrencyPreview);

document.getElementById('tx-currency-pills')?.addEventListener('click', (e) => {
    const btn = e.target.closest('.pill-btn[data-curr]');
    if (!btn) return;
    const nextCurr = btn.getAttribute('data-curr') || 'COP';
    window.setActiveTxCurrency(nextCurr, { preserveAmount: false, clearOnSwitch: true, focusInput: true });
});

const syncCurrencyFromSelectedAccount = () => {
    if (document.getElementById('edit-id')?.value) return;
    const accId = document.getElementById('account')?.value || '';
    const toAccId = document.getElementById('to-account')?.value || '';
    const accObj = accId && typeof getAccountObj === 'function' ? getAccountObj(accId) : null;
    const toObj = toAccId && typeof getAccountObj === 'function' ? getAccountObj(toAccId) : null;
    const targetCurr = (accObj?.currency && accObj.currency !== 'COP')
        ? accObj.currency
        : ((document.getElementById('type')?.value === 'transfer' && toObj?.currency && toObj.currency !== 'COP') ? toObj.currency : '');
    if (targetCurr && targetCurr !== activeTxCurrency) {
        window.setActiveTxCurrency(targetCurr, { preserveAmount: true, clearOnSwitch: false });
    }
};
document.getElementById('account')?.addEventListener('change', syncCurrencyFromSelectedAccount);
document.getElementById('to-account')?.addEventListener('change', syncCurrencyFromSelectedAccount);
document.addEventListener('lumen:tx-modal-open', () => setTimeout(syncCurrencyFromSelectedAccount, 35));

if (txModalEl) {
    let _wasTxModalHiddenCurr = txModalEl.classList.contains('hidden');
    const currObserver = new MutationObserver(() => {
        const isNowHidden = txModalEl.classList.contains('hidden');
        if (_wasTxModalHiddenCurr && !isNowHidden) {
            document.querySelectorAll('#tx-currency-pills .pill-btn[data-trip-dyn-curr="1"]').forEach((b) => b.remove());
            const defCurr = typeof window.resolveDefaultTripModalCurrency === 'function'
                ? window.resolveDefaultTripModalCurrency()
                : 'COP';
            window.setActiveTxCurrency(defCurr || 'COP', { preserveAmount: true, clearOnSwitch: false });
        }
        _wasTxModalHiddenCurr = isNowHidden;
    });
    currObserver.observe(txModalEl, { attributes: true, attributeFilter: ['class'] });
}

window.addEventListener('lumen:vault-locked', () => {
    window._activeTxTripLegId = '';
    window._activeTxTripLegCurrency = '';
    window._activeTxTripLegRate = 0;
    document.querySelectorAll('#tx-currency-pills .pill-btn[data-trip-dyn-curr="1"]').forEach((b) => b.remove());
    activeTxCurrency = 'COP';
    syncTxCurrencyHeroSymbol('COP');
});

let _omniSubmitLockUntil = 0;
            document.addEventListener('submit', (e) => {
                if (e.target && e.target.id === 'transaction-form') {
                    const txModalLockEl = document.getElementById('transaction-modal');
                    if ((txModalLockEl && txModalLockEl.classList.contains('hidden')) || Date.now() < _omniSubmitLockUntil) {
                        e.preventDefault();
                        e.stopImmediatePropagation();
                        return;
                    }
                    _omniSubmitLockUntil = Date.now() + 260;
                    let fxRollback = null;
                    if (activeTxCurrency !== 'COP') {
            const inputEl = document.getElementById('amount');
            const owedEl = document.getElementById('shared-owed-amount');
            const isSharedChk = !!document.getElementById('is-shared-expense')?.checked;
            const descEl = document.getElementById('description');
            const tagsInput = document.getElementById('trans-tags');

            if (inputEl && descEl && tagsInput) {
                const rawForeign = parseMoneyInput(inputEl.value);
                if (rawForeign > 0) {
                    const extraAmtEls = isSharedChk
                    ? Array.from(document.querySelectorAll('#shared-extra-debtors-list .shared-extra-amount'))
                    : [];
                fxRollback = {
                    amountVal: inputEl.value,
                    owedVal: owedEl ? owedEl.value : '',
                    extraOwedVals: extraAmtEls.map(el => el.value),
                    descVal: descEl.value,
                    tagsVal: tagsInput.value
                };
                const rate = resolveActiveTxCurrencyRate(activeTxCurrency);
                const convertedCop = round2(rawForeign * rate);

                inputEl.value = formatNumberInput(convertedCop);
                if (isSharedChk && owedEl) {
                    const rawOwedForeign = parseMoneyInput(owedEl.value);
                    if (rawOwedForeign > 0) {
                        owedEl.value = formatNumberInput(round2(rawOwedForeign * rate));
                    }
                }
                extraAmtEls.forEach(el => {
                    const rawExtra = parseMoneyInput(el.value);
                    if (rawExtra > 0) el.value = formatNumberInput(round2(rawExtra * rate));
                });
                const surBoxFx = document.getElementById('tx-expense-surcharge-box');
                const surInpFx = document.getElementById('tx-expense-surcharge-amount');
                if (surBoxFx && !surBoxFx.classList.contains('hidden') && surInpFx) {
                    const rawSurForeign = parseMoneyInput(surInpFx.value);
                    if (rawSurForeign > 0) {
                        fxRollback.surchargeVal = surInpFx.value;
                        surInpFx.value = formatNumberInput(round2(rawSurForeign * rate));
                    }
                }
                descEl.value = `${descEl.value.trim()} [${formatNumberInput(rawForeign, 2)} ${activeTxCurrency}]`;

                    const currencyTag = `#${activeTxCurrency.toLowerCase()}`;
                    if (!tagsInput.value.toLowerCase().includes(currencyTag)) {
                        tagsInput.value = `${tagsInput.value} ${currencyTag}`.trim();
                    }
                }
            }
        }

        const editId = document.getElementById('edit-id')?.value || '';
        const rawTags = document.getElementById('trans-tags')?.value || '';
        const desc = document.getElementById('description')?.value || '';
        const rawMerchant = document.getElementById('trans-merchant')?.value || '';
        const cleanMerchant = typeof sanitizeMerchantName === 'function'
            ? sanitizeMerchantName(rawMerchant)
            : rawMerchant.trim().slice(0, 60);
        const txTypeNow = document.getElementById('type')?.value || '';
        const isRefundNow = txTypeNow === 'income' && !!document.getElementById('tx-is-refund-check')?.checked;
        const deferNextCycle = txTypeNow === 'income' && !isRefundNow && !!document.getElementById('tx-defer-next-cycle-check')?.checked;
        const fxMeta = (fxRollback && activeTxCurrency !== 'COP')
            ? {
                originalCurrency: activeTxCurrency,
                originalAmount: parseMoneyInput(fxRollback.amountVal),
                exchangeRateApplied: resolveActiveTxCurrencyRate(activeTxCurrency)
            }
            : null;
        pendingTxTagsPayload = {
            editId,
            tags: extractTransactionTags(rawTags, desc),
            merchant: cleanMerchant,
            deferToNextCycle: deferNextCycle,
            fxMeta,
            existingIds: new Set(financeData.transactions.map(t => String(t.id))),
            type: txTypeNow,
            cat: (document.getElementById('trans-category')?.value || '').toLowerCase(),
            desc: desc.toLowerCase(),
            date: document.getElementById('trans-date')?.value || '',
            fxRollback
        };
        if (financeData.preferences?.rememberAccount) {
            financeData.preferences.lastAccount = document.getElementById('account')?.value;
        }
        if (financeData.preferences?.rememberCategory && document.getElementById('type')?.value === 'expense') {
            financeData.preferences.lastCategory = document.getElementById('trans-category')?.value;
        }
    }
}, true);

document.addEventListener('submit', (e) => {
                if (e.target && e.target.id === 'transaction-form' && pendingTxTagsPayload) {
                    const txModalPostEl = document.getElementById('transaction-modal');
                    if (!txModalPostEl?.classList.contains('hidden') || txModalPostEl?.classList.contains('tx-burst-reopen')) {
                        _omniSubmitLockUntil = 0;
                    }
                    const payload = pendingTxTagsPayload;
                    pendingTxTagsPayload = null;

        // Si el modal sigue abierto, la validacion aborto el envio: restaurar montos en divisa original
        if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) {
            if (payload.fxRollback) {
                const inputEl = document.getElementById('amount');
                const owedEl = document.getElementById('shared-owed-amount');
                const descEl = document.getElementById('description');
                const tagsInput = document.getElementById('trans-tags');
                if (inputEl) inputEl.value = payload.fxRollback.amountVal;
                if (owedEl) owedEl.value = payload.fxRollback.owedVal;
                if (Array.isArray(payload.fxRollback.extraOwedVals)) {
                    document.querySelectorAll('#shared-extra-debtors-list .shared-extra-amount').forEach((el, i) => {
                        if (payload.fxRollback.extraOwedVals[i] !== undefined) el.value = payload.fxRollback.extraOwedVals[i];
                    });
                }
                if (payload.fxRollback.surchargeVal !== undefined) {
                    const surInpFx = document.getElementById('tx-expense-surcharge-amount');
                    if (surInpFx) surInpFx.value = payload.fxRollback.surchargeVal;
                }
                if (descEl) descEl.value = payload.fxRollback.descVal;
                if (tagsInput) tagsInput.value = payload.fxRollback.tagsVal;
                updateTxCurrencyPreview();
            }
            return;
        }

        let tagsMutated = false;
        if (payload.editId) {
            const tx = financeData.transactions.find(t => String(t.id) === String(payload.editId));
            if (tx) {
                const merged = tx.isRefund && !payload.tags.includes('reembolso')
                    ? [...payload.tags, 'reembolso']
                    : payload.tags;
                const nextTags = merged.length > 0 ? Array.from(new Set(merged)) : undefined;
                if (JSON.stringify(tx.tags || []) !== JSON.stringify(nextTags || [])) {
                    if (nextTags) tx.tags = nextTags;
                    else delete tx.tags;
                    tagsMutated = true;
                }
                const nextMerch = tx.type === 'transfer' ? '' : (payload.merchant || '');
                const prevMerch = String(tx.merchant || '');
                if (nextMerch !== prevMerch) {
                    if (nextMerch) tx.merchant = nextMerch;
                    else delete tx.merchant;
                    tagsMutated = true;
                }
                if (payload.fxMeta && payload.fxMeta.originalAmount > 0 && payload.fxMeta.exchangeRateApplied > 0) {
                    tx.originalCurrency = payload.fxMeta.originalCurrency;
                    tx.originalAmount = payload.fxMeta.originalAmount;
                    tx.exchangeRateApplied = payload.fxMeta.exchangeRateApplied;
                    tagsMutated = true;
                }
                if (tx.type === 'income' && !tx.isRefund) {
                    if (payload.deferToNextCycle && typeof getNextMonthId === 'function') {
                        const nextMId = getNextMonthId(getTxMonthId(tx));
                        if (!tx.deferToNextCycle || tx.budgetMonthId !== nextMId) {
                            tx.deferToNextCycle = true;
                            tx.budgetMonthId = nextMId;
                            tagsMutated = true;
                        }
                    } else if (tx.deferToNextCycle || tx.budgetMonthId) {
                        delete tx.deferToNextCycle;
                        delete tx.budgetMonthId;
                        tagsMutated = true;
                    }
                }
            }
        } else if (payload.tags.length > 0 || payload.merchant || payload.fxMeta || payload.deferToNextCycle) {
            const isAuxGeneratedTx = (t) => Boolean(
                t.isAdjustment ||
                t.isGmfTax ||
                t.isInterestCharge ||
                t.isExtraFeeCharge ||
                t.isAdvanceFeeCharge ||
                t.isSurchargeChild ||
                t.isUnifiedSettlementChild ||
                t.isPayrollLibranzaChild ||
                t.linkedToTransfer
            );
            financeData.transactions.forEach((newTx) => {
                if (newTx && !isAuxGeneratedTx(newTx) && !payload.existingIds.has(String(newTx.id))) {
                    if (payload.tags.length > 0 && !newTx.parentId) {
                        const nextTags = Array.from(new Set([...(Array.isArray(newTx.tags) ? newTx.tags : []), ...payload.tags]));
                        if (JSON.stringify(newTx.tags || []) !== JSON.stringify(nextTags)) {
                            newTx.tags = nextTags;
                            tagsMutated = true;
                        }
                    }
                    if (payload.merchant && newTx.type !== 'transfer' && !newTx.parentId) {
                        if (String(newTx.merchant || '') !== payload.merchant) {
                            newTx.merchant = payload.merchant;
                            tagsMutated = true;
                        }
                    }
                    if (payload.fxMeta && !newTx.isGmfTax && !newTx.parentId && payload.fxMeta.originalAmount > 0 && payload.fxMeta.exchangeRateApplied > 0) {
                        newTx.originalCurrency = payload.fxMeta.originalCurrency;
                        newTx.originalAmount = payload.fxMeta.originalAmount;
                        newTx.exchangeRateApplied = payload.fxMeta.exchangeRateApplied;
                        tagsMutated = true;
                    }
                    if (payload.deferToNextCycle && newTx.type === 'income' && !newTx.isRefund && !newTx.parentId && typeof getNextMonthId === 'function') {
                        newTx.deferToNextCycle = true;
                        newTx.budgetMonthId = getNextMonthId(getTxMonthId(newTx));
                        tagsMutated = true;
                    }
                }
            });
        }
        if (typeof window.LumenReceipts?.commitForSubmit === 'function') {
            const receiptChanged = window.LumenReceipts.commitForSubmit(payload);
            if (receiptChanged) tagsMutated = true;
        }
        if (!payload.editId && payload.type === 'income' && (/salario|n[oó]mina|quincena/.test(payload.cat) || /salario|n[oó]mina|quincena/.test(payload.desc))) {
            window.triggerPayrollQuincenaAlert(payload.date);
        }
        if (tagsMutated) {
            if (window._lumenGmfCommitQueued) {
                window._lumenPendingTxDirty = true;
                queueMicrotask(() => {
                    if (window._lumenPendingTxDirty) {
                        window._lumenPendingTxDirty = false;
                        localStorage.setItem('myFinances', JSON.stringify(financeData));
                        updateDashboard();
                    }
                });
            } else {
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                updateDashboard();
            }
        }
    }
}, false);

// ============================================================
// MOTOR DE COMPROBANTES FOTOGRÁFICOS LOCALES (AES-256-GCM / IDB)
// ============================================================
(() => {
    const MAX_RAW_IMG_BYTES = 15 * 1024 * 1024;
    const MAX_EDGE_PX = 1280;

    let draft = {
        mode: 'none', // 'none' | 'keep' | 'new' | 'delete'
        existingId: '',
        blob: null,
        name: '',
        previewUrl: ''
    };
    let activeViewerUrl = '';
    let loadSeq = 0;

    const revokeDraftUrl = () => {
        if (draft.previewUrl) {
            try { URL.revokeObjectURL(draft.previewUrl); } catch (_) {}
            draft.previewUrl = '';
        }
    };

    const revokeViewerUrl = () => {
        if (activeViewerUrl) {
            try { URL.revokeObjectURL(activeViewerUrl); } catch (_) {}
            activeViewerUrl = '';
        }
    };

    const formatKb = (bytes) => {
        const kb = Math.max(1, Math.round((Number(bytes) || 0) / 1024));
        return kb >= 1024 ? `${(kb / 1024).toFixed(2).replace('.', ',')} MB` : `${kb} KB`;
    };

    const syncReceiptDrawerUI = () => {
        const prevWrap = document.getElementById('tx-receipt-preview-wrap');
        const thumbEl = document.getElementById('tx-receipt-thumb');
        const nameEl = document.getElementById('tx-receipt-filename');
        const subEl = document.getElementById('tx-receipt-status-sub');
        const sizeBadge = document.getElementById('tx-receipt-size-badge');
        const inlineBtn = document.getElementById('btn-tx-inline-receipt-pill');
        const inlineLbl = document.getElementById('tx-inline-receipt-label');
        const receiptDrawer = document.getElementById('tx-drawer-receipt');
        const hasVisible = draft.mode === 'keep' || draft.mode === 'new';

        if (inlineBtn) {
            inlineBtn.classList.toggle('hidden', Boolean(window.LUMEN_IS_WEB_DEMO));
            inlineBtn.classList.toggle('has-receipt', hasVisible);
            if (inlineLbl) inlineLbl.textContent = hasVisible ? 'Recibo ✓' : 'Recibo';
            if (hasVisible && receiptDrawer) {
                receiptDrawer.classList.add('is-open');
                inlineBtn.classList.add('is-open');
                inlineBtn.setAttribute('aria-expanded', 'true');
            }
        }

        if (prevWrap) prevWrap.classList.toggle('hidden', !hasVisible);
        if (hasVisible) {
            if (thumbEl && draft.previewUrl) thumbEl.src = draft.previewUrl;
            if (nameEl) nameEl.textContent = draft.name || 'Comprobante';
            if (subEl) {
                subEl.textContent = draft.mode === 'new'
                    ? 'Optimizado · se guardará cifrado con el movimiento'
                    : 'Guardado en tu dispositivo';
            }
            if (sizeBadge) sizeBadge.textContent = draft.blob ? formatKb(draft.blob.size) : '';
        } else {
            if (thumbEl) thumbEl.removeAttribute('src');
            if (sizeBadge) sizeBadge.textContent = '';
        }
        window.syncTxRedesignUI?.();
    };

    const resetDraft = () => {
        loadSeq += 1;
        revokeDraftUrl();
        draft = { mode: 'none', existingId: '', blob: null, name: '', previewUrl: '' };
        const camInp = document.getElementById('tx-receipt-cam-input');
        const fileInp = document.getElementById('tx-receipt-file-input');
        if (camInp) camInp.value = '';
        if (fileInp) fileInp.value = '';
        syncReceiptDrawerUI();
    };

    const compressReceiptImageToBlob = (file) => new Promise((resolve, reject) => {
        if (!file || !String(file.type || '').startsWith('image/')) {
            reject(new Error('Selecciona una imagen válida (JPG, PNG o WebP).'));
            return;
        }
        if (file.size > MAX_RAW_IMG_BYTES) {
            reject(new Error('La imagen seleccionada supera el límite de 15 MB.'));
            return;
        }
        const objUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                let w = img.naturalWidth || img.width || 1;
                let h = img.naturalHeight || img.height || 1;
                const maxDim = Math.max(w, h);
                if (maxDim > MAX_EDGE_PX) {
                    const scale = MAX_EDGE_PX / maxDim;
                    w = Math.max(1, Math.round(w * scale));
                    h = Math.max(1, Math.round(h * scale));
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, w, h);
                ctx.drawImage(img, 0, 0, w, h);

                const finalizeBlob = (outBlob) => {
                    try { URL.revokeObjectURL(objUrl); } catch (_) {}
                    if (!outBlob) {
                        reject(new Error('No se pudo optimizar la imagen.'));
                        return;
                    }
                    const baseName = String(file.name || 'comprobante').replace(/\.[^.]+$/, '').slice(0, 50) || 'comprobante';
                    const ext = outBlob.type === 'image/webp' ? 'webp' : 'jpg';
                    resolve({ blob: outBlob, name: `${baseName}.${ext}` });
                };

                canvas.toBlob((webpBlob) => {
                    if (webpBlob && webpBlob.type === 'image/webp' && webpBlob.size > 0) {
                        finalizeBlob(webpBlob);
                    } else {
                        canvas.toBlob(finalizeBlob, 'image/jpeg', 0.78);
                    }
                }, 'image/webp', 0.78);
            } catch (err) {
                try { URL.revokeObjectURL(objUrl); } catch (_) {}
                reject(err);
            }
        };
        img.onerror = () => {
            try { URL.revokeObjectURL(objUrl); } catch (_) {}
            reject(new Error('No se pudo leer la imagen seleccionada.'));
        };
        img.src = objUrl;
    });

    const handleReceiptFileSelected = async (file) => {
        if (!file) return;
        if (window.LUMEN_IS_WEB_DEMO) {
            window.showLumenToast?.('Los comprobantes fotográficos están disponibles en Lumen instalada', 'info');
            return;
        }
        try {
            const { blob, name } = await compressReceiptImageToBlob(file);
            revokeDraftUrl();
            const keepExisting = draft.existingId || '';
            draft = {
                mode: 'new',
                existingId: keepExisting,
                blob,
                name,
                previewUrl: URL.createObjectURL(blob)
            };
            if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
            syncReceiptDrawerUI();
            window.showLumenToast?.(`Comprobante listo (${formatKb(blob.size)})`, 'success');
        } catch (err) {
            window.showLumenToast?.(err?.message || 'Error al cargar comprobante', 'warning');
        }
    };

    const parseReceiptOcrMoneyToken = (rawToken) => {
        const clean = String(rawToken || '').replace(/[^\d.,]/g, '').trim();
        if (!clean || clean.length < 3 || clean.length > 15) return 0;
        let normalized = clean;
        if (/^\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?$/.test(clean)) {
            normalized = clean.replace(/\./g, '').replace(',', '.');
        } else if (/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(clean)) {
            normalized = clean.replace(/,/g, '');
        } else if (/^\d+,\d{2}$/.test(clean)) {
            normalized = clean.replace(',', '.');
        } else if (/^\d+\.\d{3}$/.test(clean)) {
            normalized = clean.replace(/\./g, '');
        } else {
            normalized = clean.replace(/[.,](?=\d{3}(?:$|[.,]))/g, '').replace(',', '.');
        }
        const val = parseFloat(normalized);
        return (Number.isFinite(val) && val >= 500 && val <= 500000000) ? round2(val) : 0;
    };

    const parseReceiptOcrText = (rawText, rawLines = []) => {
        const lines = (Array.isArray(rawLines) && rawLines.length > 0
            ? rawLines
            : String(rawText || '').split(/\r?\n/)
        ).map((l) => String(l || '').trim()).filter(Boolean);
        const fullText = lines.join('\n');

        // 1. Monto total priorizando líneas de TOTAL (excluyendo subtotal, IVA, cambio, vuelto o NIT)
        const totalKeyRe = /\b(total\s+a\s+pagar|total\s+pagar|gran\s+total|valor\s+total|neto\s+a\s+pagar|total\s+factura|vr\.?\s*total|total\s+venta|total)\b/i;
        const excludeLineRe = /\b(subtotal|sub\s*total|iva|impoconsumo|propina|cambio|vuelto|devuelta|recibido|efectivo\s+entregado|ahorro|descuento|nit|tel[eé]fono|c[eé]dula|autorizaci[oó]n|aprobaci[oó]n|factura\s*(?:n|no|#)|puntos)\b/i;
        const numRe = /(?:(?:\$|COP|USD)\s*)?(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d{4,9}(?:[.,]\d{1,2})?)/g;

        let bestTotal = 0;
        let bestScore = -1;
        lines.forEach((line, idx) => {
            if (excludeLineRe.test(line) && !/total\s+a\s+pagar|gran\s+total|neto\s+a\s+pagar/i.test(line)) return;
            const isTotalLine = totalKeyRe.test(line);
            const matches = [];
            let m;
            while ((m = numRe.exec(line)) !== null) {
                const parsed = parseReceiptOcrMoneyToken(m[1]);
                if (parsed > 0) matches.push(parsed);
            }
            if (isTotalLine && matches.length === 0 && lines[idx + 1]) {
                let mNext;
                while ((mNext = numRe.exec(lines[idx + 1])) !== null) {
                    const parsed = parseReceiptOcrMoneyToken(mNext[1]);
                    if (parsed > 0) matches.push(parsed);
                }
            }
            matches.forEach((val) => {
                const score = (isTotalLine ? 100 : 10) + (line.includes('$') ? 15 : 0) + (idx / Math.max(1, lines.length)) * 8;
                if (score > bestScore || (Math.abs(score - bestScore) < 5 && val > bestTotal)) {
                    bestScore = score;
                    bestTotal = val;
                }
            });
        });

        // 2. Comercio conocido o primera línea limpia del encabezado
        const knownBrands = [
            [/\b[eé]xito\b/i, 'Éxito'], [/\bd1\b|koba\s+colombia/i, 'D1'], [/\btiendas?\s+ara\b|jer[oó]nimo\s+martins/i, 'Ara'],
            [/\bcarulla\b/i, 'Carulla'], [/\bjumbo\b|cencosud/i, 'Jumbo'], [/\bol[ií]mpica\b/i, 'Olímpica'],
            [/\bmakro\b/i, 'Makro'], [/\balkosto\b|\bktronix\b/i, 'Alkosto'], [/\bhomecenter\b|sodimac/i, 'Homecenter'],
            [/\bfarmatodo\b/i, 'Farmatodo'], [/\bcruz\s+verde\b/i, 'Cruz Verde'], [/\bcrepes\s*&?\s*waffles\b/i, 'Crepes & Waffles'],
            [/\bjuan\s+valdez\b/i, 'Juan Valdez'], [/\btostao\b/i, 'Tostao'], [/\bstarbucks\b/i, 'Starbucks'],
            [/\boxxo\b/i, 'Oxxo'], [/\bterpel\b/i, 'Terpel'], [/\bprimax\b/i, 'Primax'], [/\bmcdonald/i, 'McDonald\'s'],
            [/\bfalabella\b/i, 'Falabella'], [/\bepm\b/i, 'EPM'], [/\benel\b/i, 'Enel'], [/\bvanti\b/i, 'Vanti']
        ];
        let merchant = '';
        for (const [re, label] of knownBrands) {
            if (re.test(fullText)) { merchant = label; break; }
        }
        if (!merchant) {
            const noiseHeaderRe = /\b(factura|electr[oó]nica|representaci[oó]n|gr[aá]fica|nit|r[eé]gimen|responsable|direcci[oó]n|tel[eé]fono|colombia|bogot[aá]|medell[ií]n|cali|fecha|hora|caja|pos|ticket|recibo|cliente|cufe)\b/i;
            for (const line of lines.slice(0, 6)) {
                const clean = line.replace(/[^a-zA-ZáéíóúñÁÉÍÓÚÑ0-9 &.-]/g, '').trim();
                if (clean.length >= 3 && clean.length <= 42 && !/^\d[\d\s.,/-]+$/.test(clean) && !noiseHeaderRe.test(clean)) {
                    merchant = clean;
                    break;
                }
            }
        }

        // 3. Fecha (YYYY-MM-DD o DD/MM/YYYY)
        let isoDate = '';
        const ymdM = /\b(202\d)[\/-](\d{1,2})[\/-](\d{1,2})\b/.exec(fullText);
        const dmyM = /\b(\d{1,2})[\/-](\d{1,2})[\/-](202\d|\d{2})\b/.exec(fullText);
        if (ymdM) {
            const y = Number(ymdM[1]), mo = Number(ymdM[2]), d = Number(ymdM[3]);
            if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) isoDate = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        } else if (dmyM) {
            const d = Number(dmyM[1]), mo = Number(dmyM[2]), rawY = Number(dmyM[3]);
            const y = rawY < 100 ? (2000 + rawY) : rawY;
            if (y >= 2020 && y <= 2035 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
                isoDate = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            }
        }

        return { amount: bestTotal, merchant, isoDate, rawText: fullText };
    };
    window.parseReceiptOcrText = parseReceiptOcrText;

    const blobToBase64Raw = (blob) => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
        reader.readAsDataURL(blob);
    });

    document.getElementById('btn-tx-scan-receipt-ocr')?.addEventListener('click', async () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const ocrPlugin = window.Capacitor?.Plugins?.LumenReceiptOcr;
        if (!ocrPlugin || typeof ocrPlugin.recognizeText !== 'function') {
            window.showLumenToast?.('El escaneo OCR 100% offline funciona en la app Android. La foto ya quedó lista como comprobante.', 'info');
            return;
        }
        let targetBlob = draft.blob || null;
        if (!targetBlob && draft.existingId && typeof window.LumenDB?.getAttachment === 'function') {
            const rec = await window.LumenDB.getAttachment(draft.existingId).catch(() => null);
            targetBlob = rec?.blob || null;
        }
        if (!targetBlob) {
            window.showLumenToast?.('Primero toma o elige la foto de la factura.', 'info');
            return;
        }

        const btn = document.getElementById('btn-tx-scan-receipt-ocr');
        if (btn) { btn.disabled = true; btn.textContent = 'Leyendo...'; }
        try {
            const b64 = await blobToBase64Raw(targetBlob);
            const res = await ocrPlugin.recognizeText({ imageBase64: b64 });
            const parsed = parseReceiptOcrText(res?.text || '', res?.lines || []);
            const foundParts = [];

            if (parsed.amount > 0) {
                const amtEl = document.getElementById('amount');
                if (amtEl) {
                    amtEl.value = formatNumberInput(parsed.amount);
                    amtEl.dispatchEvent(new Event('input', { bubbles: true }));
                    foundParts.push(formatMoney(parsed.amount));
                }
            }
            if (parsed.merchant) {
                const cleanM = typeof sanitizeMerchantName === 'function' ? sanitizeMerchantName(parsed.merchant) : parsed.merchant;
                const merchEl = document.getElementById('trans-merchant');
                if (merchEl && cleanM) {
                    merchEl.value = cleanM;
                    merchEl.dispatchEvent(new Event('input', { bubbles: true }));
                }
                const descEl = document.getElementById('description');
                if (descEl && !descEl.value.trim() && cleanM) {
                    descEl.value = `Compra en ${cleanM}`;
                    descEl.dispatchEvent(new Event('input', { bubbles: true }));
                }
                if (cleanM) foundParts.push(cleanM);
            }
            if (parsed.isoDate) {
                const dtEl = document.getElementById('trans-date');
                if (dtEl) {
                    dtEl.value = parsed.isoDate;
                    dtEl.dispatchEvent(new Event('change', { bubbles: true }));
                    foundParts.push(parsed.isoDate);
                }
            }
            if (typeof inferCategoryFromName === 'function' && (parsed.merchant || parsed.rawText)) {
                const txTypeNow = document.getElementById('type')?.value || 'expense';
                const inferredCat = inferCategoryFromName(`${parsed.merchant} ${parsed.rawText.slice(0, 180)}`, txTypeNow);
                const catSel = document.getElementById('trans-category');
                if (inferredCat && catSel && !catSel.value) {
                    const optMatch = Array.from(catSel.options).find((o) => String(o.value).startsWith(`${inferredCat}::`));
                    if (optMatch) {
                        catSel.value = optMatch.value;
                        catSel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }
            }

            if (foundParts.length > 0) {
                window.showLumenToast?.(`OCR offline: ${foundParts.join(' · ')}`, 'success');
            } else {
                window.showLumenToast?.('No se detectó un total legible en la foto; puedes digitarlo manualmente.', 'info');
            }
        } catch (err) {
            window.showLumenToast?.(err?.message || 'No se pudo leer el texto de la factura.', 'warning');
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = 'Leer datos'; }
        }
    });

    const loadDraftForEditModal = async () => {
        const editId = document.getElementById('edit-id')?.value || '';
        resetDraft();
        if (!editId || window.LUMEN_IS_WEB_DEMO) return;
        const tx = (financeData.transactions || []).find((t) => String(t.id) === String(editId));
        if (!tx || !tx.attachmentId || typeof window.LumenDB?.getAttachment !== 'function') return;

        const seq = ++loadSeq;
        draft = {
            mode: 'keep',
            existingId: String(tx.attachmentId),
            blob: null,
            name: 'Cargando comprobante...',
            previewUrl: ''
        };
        syncReceiptDrawerUI();

        try {
            const rec = await window.LumenDB.getAttachment(tx.attachmentId);
            if (seq !== loadSeq) return;
            if (!rec || !rec.blob) {
                resetDraft();
                return;
            }
            revokeDraftUrl();
            draft = {
                mode: 'keep',
                existingId: String(tx.attachmentId),
                blob: rec.blob,
                name: rec.name || 'Comprobante',
                previewUrl: URL.createObjectURL(rec.blob)
            };
            syncReceiptDrawerUI();
        } catch (_) {
            if (seq === loadSeq) resetDraft();
        }
    };

    const closeViewerModal = () => {
        const vm = document.getElementById('tx-receipt-viewer-modal');
        if (vm) {
            const img = vm.querySelector('#tx-receipt-viewer-img');
            if (img) img.removeAttribute('src');
            vm.classList.add('hidden');
        }
        revokeViewerUrl();
    };

    const openViewer = async (attId, txId = '', directBlob = null, directName = '') => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        let blobToShow = directBlob || null;
        let fileName = directName || 'Comprobante_Lumen.jpg';
        let subtitle = '';

        if (!blobToShow && attId && typeof window.LumenDB?.getAttachment === 'function') {
            try {
                const rec = await window.LumenDB.getAttachment(attId);
                if (!rec || !rec.blob) {
                    window.showLumenToast?.('No se encontró la imagen del comprobante en este dispositivo', 'warning');
                    return;
                }
                blobToShow = rec.blob;
                fileName = rec.name || fileName;
                subtitle = formatKb(rec.blob.size);
            } catch (err) {
                window.showLumenToast?.(err?.message || 'No se pudo abrir el comprobante', 'warning');
                return;
            }
        }
        if (!blobToShow) return;

        if (txId) {
            const txRef = (financeData.transactions || []).find((t) => String(t.id) === String(txId));
            if (txRef) {
                const cleanTitle = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(txRef.description || '') : (txRef.description || '');
                subtitle = `${cleanTitle}${subtitle ? ` · ${subtitle}` : ''}`;
            }
        }

        let vm = document.getElementById('tx-receipt-viewer-modal');
        if (!vm) {
            vm = document.createElement('div');
            vm.id = 'tx-receipt-viewer-modal';
            vm.className = 'modal hidden';
            vm.setAttribute('role', 'dialog');
            vm.setAttribute('aria-modal', 'true');
            vm.style.cssText = 'z-index: 2680;';
            vm.innerHTML = `
                <div class="modal-content sim-modal-shell" style="max-width:460px;">
                    <div class="sim-sheet-head">
                        <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                        <div class="sim-sheet-head-copy">
                            <h3>Comprobante</h3>
                            <small id="tx-receipt-viewer-sub"></small>
                        </div>
                        <button type="button" id="close-tx-receipt-viewer-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                    <div class="sim-sheet-body" style="text-align:center;">
                        <img id="tx-receipt-viewer-img" alt="Comprobante adjunto" style="max-width:100%; max-height:62dvh; border-radius:14px; border:1px solid var(--border-color); object-fit:contain; background:var(--surface-subtle);">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px;">
                            <button type="button" id="btn-tx-receipt-viewer-dl" class="btn btn-secondary" style="min-height:40px; font-size:0.75rem;">Descargar</button>
                            <button type="button" id="btn-tx-receipt-viewer-done" class="btn btn-primary" style="min-height:40px; font-size:0.75rem;">Cerrar</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(vm);
            vm.querySelector('#close-tx-receipt-viewer-btn')?.addEventListener('click', closeViewerModal);
            vm.querySelector('#btn-tx-receipt-viewer-done')?.addEventListener('click', closeViewerModal);
            vm.addEventListener('click', (ev) => { if (ev.target === vm) closeViewerModal(); });
        }

        revokeViewerUrl();
        activeViewerUrl = URL.createObjectURL(blobToShow);
        const imgEl = vm.querySelector('#tx-receipt-viewer-img');
        const subEl = vm.querySelector('#tx-receipt-viewer-sub');
        const dlBtn = vm.querySelector('#btn-tx-receipt-viewer-dl');
        if (imgEl) imgEl.src = activeViewerUrl;
        if (subEl) subEl.textContent = subtitle || fileName;
        if (dlBtn) {
            dlBtn.onclick = () => {
                if (typeof window.downloadLumenFile === 'function') {
                    window.downloadLumenFile({
                        blob: blobToShow,
                        fileName,
                        mimeType: blobToShow.type || 'image/jpeg',
                        fallbackName: 'Comprobante_Lumen.jpg'
                    });
                }
            };
        }
        vm.classList.remove('hidden');
    };

    const commitForSubmit = (payload) => {
        if (draft.mode === 'none') return false;
        let targetTx = null;
        if (payload.editId) {
            targetTx = (financeData.transactions || []).find((t) => String(t.id) === String(payload.editId));
        } else {
            const newlyCreated = (financeData.transactions || []).filter((t) =>
                t &&
                !t.isAdjustment &&
                !t.isGmfTax &&
                !t.isInterestCharge &&
                !t.isExtraFeeCharge &&
                !t.isAdvanceFeeCharge &&
                !t.isSurchargeChild &&
                !t.isUnifiedSettlementChild &&
                !t.isPayrollLibranzaChild &&
                !t.linkedToTransfer &&
                !t.parentId &&
                !payload.existingIds.has(String(t.id))
            );
            targetTx = newlyCreated[0] || null;
        }
        if (!targetTx) {
            resetDraft();
            return false;
        }

        if (draft.mode === 'keep' && draft.existingId) {
            const changed = String(targetTx.attachmentId || '') !== draft.existingId;
            targetTx.attachmentId = draft.existingId;
            resetDraft();
            return changed;
        }

        if (draft.mode === 'delete') {
            const oldId = draft.existingId || targetTx.attachmentId || '';
            const changed = Boolean(targetTx.attachmentId);
            delete targetTx.attachmentId;
            resetDraft();
            if (oldId) window.LumenDB?.deleteAttachment?.(oldId)?.catch?.(() => {});
            return changed;
        }

        if (draft.mode === 'new' && draft.blob) {
            const newAttId = `att_${targetTx.id}_${Date.now()}`;
            const oldId = draft.existingId || '';
            const blobToSave = draft.blob;
            const fileName = draft.name || 'comprobante.jpg';
            const txIdSnapshot = targetTx.id;
            targetTx.attachmentId = newAttId;
            resetDraft();

            if (typeof window.LumenDB?.putAttachment === 'function') {
                window.LumenDB.putAttachment(newAttId, blobToSave, {
                    txId: String(txIdSnapshot),
                    name: fileName,
                    mimeType: blobToSave.type || 'image/jpeg'
                }).then(() => {
                    if (oldId && oldId !== newAttId) {
                        window.LumenDB?.deleteAttachment?.(oldId)?.catch?.(() => {});
                    }
                }).catch((err) => {
                    const liveTx = (financeData.transactions || []).find((t) => String(t.id) === String(txIdSnapshot));
                    if (liveTx && liveTx.attachmentId === newAttId) {
                        if (oldId) liveTx.attachmentId = oldId;
                        else delete liveTx.attachmentId;
                        localStorage.setItem('myFinances', JSON.stringify(financeData));
                        updateDashboard();
                    }
                    window.showLumenToast?.(err?.message || 'No se pudo guardar el comprobante adjunto', 'warning');
                });
            }
            return true;
        }
        return false;
    };

    document.getElementById('btn-tx-cam-receipt')?.addEventListener('click', () => {
        document.getElementById('tx-receipt-cam-input')?.click();
    });
    document.getElementById('btn-tx-pick-receipt')?.addEventListener('click', () => {
        document.getElementById('tx-receipt-file-input')?.click();
    });
    document.getElementById('tx-receipt-cam-input')?.addEventListener('change', (ev) => {
        const f = ev.target.files?.[0];
        if (f) handleReceiptFileSelected(f);
        ev.target.value = '';
    });
    document.getElementById('tx-receipt-file-input')?.addEventListener('change', (ev) => {
        const f = ev.target.files?.[0];
        if (f) handleReceiptFileSelected(f);
        ev.target.value = '';
    });
    document.getElementById('btn-tx-remove-receipt')?.addEventListener('click', () => {
        revokeDraftUrl();
        const prevExisting = draft.existingId || '';
        draft = prevExisting
            ? { mode: 'delete', existingId: prevExisting, blob: null, name: '', previewUrl: '' }
            : { mode: 'none', existingId: '', blob: null, name: '', previewUrl: '' };
        if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
        syncReceiptDrawerUI();
    });
    const openDraftPreview = () => {
        if (draft.blob) openViewer(draft.existingId, document.getElementById('edit-id')?.value || '', draft.blob, draft.name);
        else if (draft.existingId) openViewer(draft.existingId, document.getElementById('edit-id')?.value || '');
    };
    document.getElementById('btn-tx-view-receipt')?.addEventListener('click', openDraftPreview);
    document.getElementById('tx-receipt-thumb')?.addEventListener('click', openDraftPreview);

    const txModalNode = document.getElementById('transaction-modal');
    if (txModalNode && !txModalNode.dataset.receiptObsBound) {
        txModalNode.dataset.receiptObsBound = '1';
        let wasHidden = txModalNode.classList.contains('hidden');
        new MutationObserver(() => {
            const isHidden = txModalNode.classList.contains('hidden');
            if (wasHidden && !isHidden) {
                loadDraftForEditModal();
            } else if (!wasHidden && isHidden) {
                resetDraft();
            }
            wasHidden = isHidden;
        }).observe(txModalNode, { attributes: true, attributeFilter: ['class'] });
    }

    window.addEventListener('lumen:vault-locked', () => {
        resetDraft();
        closeViewerModal();
    });

    document.getElementById('btn-tx-inline-receipt-pill')?.addEventListener('click', (ev) => {
        const drawer = document.getElementById('tx-drawer-receipt');
        if (!drawer) return;
        const willOpen = !drawer.classList.contains('is-open');
        drawer.classList.toggle('is-open', willOpen);
        ev.currentTarget.classList.toggle('is-open', willOpen);
        ev.currentTarget.setAttribute('aria-expanded', String(willOpen));
    });

    window.LumenReceipts = Object.freeze({
        hasPendingReceipt: () => draft.mode === 'keep' || draft.mode === 'new',
        attachFile: handleReceiptFileSelected,
        commitForSubmit,
        openViewer,
        resetDraft
    });
    window.openTxReceiptViewer = (attId, txId = '') => openViewer(attId, txId);
})();

// ============================================================
// SINCRONIZACIÓN DE INGRESO DIFERIBLE Y LIMPIEZA DE TASA PROPIA
// ============================================================
(() => {
    const formatMonthShortLabel = (mId) => {
        const [y, m] = String(mId || '').split('-').map(Number);
        if (!y || !m) return 'próximo mes';
        const d = new Date(y, m - 1, 1);
        return `${d.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')} ${y}`;
    };

    const syncDeferIncomeUI = () => {
        const wrap = document.getElementById('tx-defer-income-wrap');
        const chk = document.getElementById('tx-defer-next-cycle-check');
        const sub = document.getElementById('tx-defer-income-sub');
        if (!wrap) return;
        const txType = document.getElementById('type')?.value || 'expense';
        const isRefund = !!document.getElementById('tx-is-refund-check')?.checked;
        const showWrap = txType === 'income' && !isRefund;
        wrap.classList.toggle('hidden', !showWrap);
        if (!showWrap && chk) chk.checked = false;

        if (showWrap && sub && typeof getNextMonthId === 'function') {
            const rawDt = document.getElementById('trans-date')?.value || '';
            const refDt = /^\d{4}-\d{2}-\d{2}$/.test(rawDt) ? new Date(`${rawDt}T12:00:00`) : new Date();
            const curM = typeof getMonthId === 'function' ? getMonthId(refDt) : '';
            const nextM = getNextMonthId(curM);
            sub.textContent = `Suma hoy a tu cuenta bancaria, pero cuenta en el flujo de ${formatMonthShortLabel(nextM)}`;
        }
    };

    const hydrateEditExtras = () => {
        txCustomFxCurrency = '';
        txCustomFxRateOverride = 0;
        const fxInp = document.getElementById('tx-custom-fx-rate');
        if (fxInp) fxInp.value = '';

        const editId = document.getElementById('edit-id')?.value || '';
        const chk = document.getElementById('tx-defer-next-cycle-check');
        if (chk) {
            const tx = editId ? (financeData.transactions || []).find((t) => String(t.id) === String(editId)) : null;
            chk.checked = Boolean(tx && tx.type === 'income' && !tx.isRefund && tx.deferToNextCycle);
        }
        syncDeferIncomeUI();
        updateTxCurrencyPreview();
    };

    ['type', 'trans-date', 'tx-is-refund-check'].forEach((id) => {
        document.getElementById(id)?.addEventListener('change', syncDeferIncomeUI);
    });
    document.addEventListener('change', (ev) => {
        if (ev.target && ev.target.id === 'tx-is-refund-check') syncDeferIncomeUI();
    });

    const modalNode = document.getElementById('transaction-modal');
    if (modalNode && !modalNode.dataset.deferFxObsBound) {
        modalNode.dataset.deferFxObsBound = '1';
        let wasHidden = modalNode.classList.contains('hidden');
        new MutationObserver(() => {
            const isHidden = modalNode.classList.contains('hidden');
            if (wasHidden && !isHidden) {
                setTimeout(hydrateEditExtras, 15);
            }
            wasHidden = isHidden;
        }).observe(modalNode, { attributes: true, attributeFilter: ['class'] });
    }

    window.addEventListener('lumen:vault-locked', () => {
        txCustomFxCurrency = '';
        txCustomFxRateOverride = 0;
        const fxInp = document.getElementById('tx-custom-fx-rate');
        if (fxInp) fxInp.value = '';
        const chk = document.getElementById('tx-defer-next-cycle-check');
        if (chk) chk.checked = false;
    });
})();

// --- MEMORIA PREDICTIVA DE ÚLTIMA CUENTA / CATEGORÍA ---
document.addEventListener('click', (e) => {
    const clickedFabOpt = e.target.closest('.fab-option');
    if (clickedFabOpt) {
        setTimeout(() => {
            const prefs = financeData.preferences || {};
            if (prefs.rememberAccount && prefs.lastAccount) {
                const accSelect = document.getElementById('account');
                if (accSelect && Array.from(accSelect.options).some(o => o.value === prefs.lastAccount)) {
                    accSelect.value = prefs.lastAccount;
                }
            }
            if (prefs.rememberCategory && prefs.lastCategory && clickedFabOpt.getAttribute('data-type') === 'expense') {
                const catSelect = document.getElementById('trans-category');
                if (catSelect && Array.from(catSelect.options).some(o => o.value === prefs.lastCategory)) {
                    catSelect.value = prefs.lastCategory;
                    catSelect.dispatchEvent(new Event('change'));
                }
            }
        }, 60);
    }
}, true);

// ==========================================
// 15D. OMNI-MODAL: CENTRALIZACIÓN DE REGISTROS
// ==========================================
let pendingOmniPayrollLibranza = null;
let pendingOmniSubscriptionId = null;
let userEditedBudgetField = false;

window.openOmniModal = (config = {}) => {
                const {
                    mode = 'create', txId = null, type = 'expense', title = null,
                    lockType = false, amount = '', account = '', toAccount = '',
                    category = '', description = '', merchant = '', status = 'closed',
                    dateMs = null, hideRecurrence = false, installments = 1,
                    autoSelectBilled = false, payrollPeriod = '', defaultMonth = ''
                } = config;

    if (typeof forceCloseAllModals === 'function') forceCloseAllModals();
    const tModal = document.getElementById('transaction-modal');
    if (!tModal) return;

    form?.reset();
    document.getElementById('edit-id').value = mode === 'edit' ? txId : '';
    const defaultTitles = mode === 'edit'
        ? { expense: 'Editar Gasto', income: 'Editar Ingreso', transfer: 'Editar Transferencia' }
        : { expense: 'Nuevo Gasto', income: 'Nuevo Ingreso', transfer: 'Nueva Transferencia' };
    document.getElementById('modal-title').innerText = title || defaultTitles[type];

    if (typeSelect) {
        typeSelect.disabled = false;
        typeSelect.value = type;
        typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
        typeSelect.disabled = Boolean(lockType);
    }
    if (typeof window.syncTxTypeSegmentedUI === 'function') {
        window.syncTxTypeSegmentedUI();
    }
    window._pendingCustomOmniTitle = title || null;
    if (typeof window.enforceOmniTypeGroupsLayout === 'function') {
        window.enforceOmniTypeGroupsLayout(type, title);
    } else if (title && document.getElementById('modal-title')) {
        document.getElementById('modal-title').innerText = title;
    }

    if (lockType) {
        document.getElementById('quick-payroll-shortcut')?.classList.add('hidden');
    }

    const statusEl = document.getElementById('trans-status');
    if (statusEl) statusEl.value = status;

    if (amount !== '') {
        document.getElementById('amount').value = formatNumberInput(amount);
        document.getElementById('amount').dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (type === 'transfer' && typeof window.ensureVirtualPayrollOriginOption === 'function') {
        window.ensureVirtualPayrollOriginOption(toAccount, account);
    }
    if (toAccount && type === 'transfer') {
        const toAccEl = document.getElementById('to-account');
        if (toAccEl) {
            if (toAccEl.options.length === 0 && typeof renderAccountSelects === 'function') {
                renderAccountSelects(false);
            }
            toAccEl.value = toAccount;
            toAccEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }
    if (account) {
        const fromAccEl = document.getElementById('account');
        if (fromAccEl) {
            if (type === 'transfer' && typeof window.ensureVirtualPayrollOriginOption === 'function') {
                window.ensureVirtualPayrollOriginOption(toAccount, account);
            }
            fromAccEl.value = account;
            fromAccEl.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (type === 'expense' || type === 'transfer') {
            if (installments > 1 && document.getElementById('trans-installments')) {
                document.getElementById('trans-installments').value = installments;
            }
            if (typeof updateCCInstallmentsPreview === 'function') updateCCInstallmentsPreview(true);
        }
    }
    if (typeof window.syncOmniRichAccountTriggers === 'function') {
        window.syncOmniRichAccountTriggers(type, title);
        requestAnimationFrame(() => window.syncOmniRichAccountTriggers(type, title));
    }
    if (category && type !== 'transfer') {
        const catSelEl = document.getElementById('trans-category');
        if (catSelEl) {
            const fallbackCatOpt = `${String(category).split('::')[0]}::General`;
            if (Array.from(catSelEl.options).some(o => o.value === category)) {
                catSelEl.value = category;
            } else if (Array.from(catSelEl.options).some(o => o.value === fallbackCatOpt)) {
                catSelEl.value = fallbackCatOpt;
            } else {
                catSelEl.value = category;
            }
        }
        userEditedBudgetField = false; 
        if (typeof autoFillBudgetedAmountForTransaction === 'function') autoFillBudgetedAmountForTransaction(true);
    }
    if (description) document.getElementById('description').value = description;
    const merchEl = document.getElementById('trans-merchant');
    if (merchEl) merchEl.value = merchant ? (typeof sanitizeMerchantName === 'function' ? sanitizeMerchantName(merchant) : String(merchant).trim()) : '';
    const tagsEl = document.getElementById('trans-tags');
    if (tagsEl && Array.isArray(config.tags) && config.tags.length > 0) {
        tagsEl.value = config.tags
            .map(tg => `#${String(tg || '').replace(/^#+/, '').trim()}`)
            .filter(x => x.length > 1)
            .join(' ');
    }

    const targetDate = dateMs ? new Date(dateMs) : new Date();
            let resolvedDateIso = targetDate.toLocaleDateString('en-CA');
            /* === FIX R92: CUSTOM PAYDAYS & LIBRANZA COLILLA === */
            if (mode === 'create') {
                const hasExplicitMonth = !dateMs && /^\d{4}-\d{2}$/.test(String(defaultMonth || ''));
                const linkedSubObj = (!dateMs && config.subscriptionId && Array.isArray(financeData?.subscriptions))
                    ? financeData.subscriptions.find(s => String(s?.id) === String(config.subscriptionId))
                    : null;
                if (!dateMs && typeof selectedCalendarDay !== 'undefined' && selectedCalendarDay && (!hasExplicitMonth || String(selectedCalendarDay).startsWith(String(defaultMonth)))) {
                    resolvedDateIso = selectedCalendarDay;
                } else if (linkedSubObj && /^\d{4}-\d{2}-\d{2}$/.test(String(linkedSubObj.nextBillingDate || '')) && (status === 'pending' || String(linkedSubObj.nextBillingDate) <= resolvedDateIso)) {
                    resolvedDateIso = String(linkedSubObj.nextBillingDate);
                } else if (hasExplicitMonth && !resolvedDateIso.startsWith(String(defaultMonth))) {
                    const [dmY, dmM] = String(defaultMonth).split('-').map(Number);
                    const maxDmDay = new Date(dmY, dmM, 0).getDate();
                    let prefDay = Math.min(targetDate.getDate(), maxDmDay);
                    const salCfgTmp = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null) : null) || {};
                    if (payrollPeriod === '1Q' || payrollPeriod === '2Q' || payrollPeriod === 'M') {
                        const effFreq = (payrollPeriod === '1Q' || payrollPeriod === '2Q') ? 'biweekly' : 'monthly';
                        const rDays = typeof window.getResolvedSalaryPayDays === 'function'
                            ? window.getResolvedSalaryPayDays({ ...salCfgTmp, frequency: effFreq }, dmY, dmM - 1)
                            : (effFreq === 'biweekly' ? [Math.min(15, maxDmDay), Math.min(30, maxDmDay)] : [Math.min(parseInt(salCfgTmp?.payDay, 10) || 30, maxDmDay)]);
                        prefDay = payrollPeriod === '2Q' ? (rDays[1] || rDays[0] || Math.min(30, maxDmDay)) : (rDays[0] || Math.min(payrollPeriod === '1Q' ? 15 : 30, maxDmDay));
                    }
                    resolvedDateIso = `${dmY}-${String(dmM).padStart(2, '0')}-${String(Math.min(prefDay, maxDmDay)).padStart(2, '0')}`;
                }
            }
            document.getElementById('trans-date').value = resolvedDateIso;
            document.getElementById('trans-time').value = targetDate.toTimeString().slice(0, 5);
            if (typeof window.syncOmniPostingDateUI === 'function') {
                window.syncOmniPostingDateUI(config?.postingDate || '');
            }

    const recGroup = document.getElementById('group-recurrence');
    if (recGroup) {
        if (hideRecurrence || mode === 'edit') recGroup.classList.add('hidden');
        else recGroup.classList.remove('hidden');
    }
    document.getElementById('group-recurrence-count')?.classList.add('hidden');

    if (typeof syncTxModalActionButtons === 'function') {
        syncTxModalActionButtons(mode === 'edit');
    }

    document.getElementById('shared-expense-fields')?.classList.add('hidden');
    document.getElementById('coin-round-fields')?.classList.add('hidden');
    document.getElementById('omni-sub-suggest-box')?.classList.add('hidden');
    if (typeof window.resetOmniSurchargeAndPayrollUI === 'function') window.resetOmniSurchargeAndPayrollUI();
    if (typeof resetTransferAllocationBox === 'function') resetTransferAllocationBox();
    if (typeof updateTransferAllocationUI === 'function') {
        updateTransferAllocationUI({ autoSelectBilled, keepProvidedAmount: amount !== '' });
    }
    pendingOmniPayrollLibranza = null;
            pendingOmniSubscriptionId = config.subscriptionId || null;
            window.pendingOmniAssetObligation = config.assetObligationContext || null;
            window.returnToSubscriptionsModal = Boolean(config.returnToSubscriptions);
            window._pendingOmniPayrollPrefill = (mode === 'create' && (payrollPeriod || amount !== ''))
                ? {
                    payrollPeriod: String(payrollPeriod || ''),
                    explicitNetAmount: amount !== '' ? round2(parseMoneyInput(String(amount))) : 0
                }
                : null;
            if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = false;
            tModal.classList.remove('hidden');
            if (account) {
                requestAnimationFrame(() => {
                    const accElLock = document.getElementById('account');
                    if (accElLock && Array.from(accElLock.options).some(o => String(o.value) === String(account))) {
                        accElLock.dataset.userTouched = '1';
                        if (String(accElLock.value) !== String(account)) {
                            accElLock.value = account;
                            accElLock.dispatchEvent(new Event('change', { bubbles: true }));
                            window.syncOmniRichAccountTriggers?.(type, title);
                        }
                    }
                });
            }
            if (pendingOmniSubscriptionId) {
                requestAnimationFrame(() => {
                    document.getElementById('omni-recurring-prefill-box')?.classList.add('hidden');
                });
            }

    if (
        mode === 'create'
        && amount === ''
        && financeData?.preferences?.quickEntryFocus === 'amount'
        && (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tx_entry_prefs'))
    ) {
        setTimeout(() => {
            if (tModal.classList.contains('hidden')) return;
            const calcPanel = document.getElementById('tx-calculator-panel');
            const calcBtn = document.getElementById('toggle-tx-calc-btn');
            if (calcPanel && calcPanel.classList.contains('hidden') && calcBtn) {
                calcBtn.click();
            } else {
                document.getElementById('amount')?.focus();
            }
        }, 70);
    }
};

window.syncEditRestructureLockBanner = (tx = null) => {
    const amtEl = document.getElementById('amount');
    const accEl = document.getElementById('account');
    const dupBtn = document.getElementById('duplicate-tx-btn');
    const calcBtn = document.getElementById('toggle-tx-calc-btn');
    let banner = document.getElementById('tx-restructure-lock-banner');

    const isProtected = Boolean(tx && (tx.isDebtRestructure || tx.isInternalNovation));
    if (amtEl) amtEl.readOnly = isProtected;
    if (accEl) accEl.disabled = isProtected;
    if (calcBtn && isProtected) calcBtn.classList.add('hidden');
    if (dupBtn && isProtected) dupBtn.classList.add('hidden');

    if (!isProtected) {
        if (banner) banner.classList.add('hidden');
        return;
    }

    const typeSel = document.getElementById('type');
    if (typeSel) typeSel.disabled = true;

    const txForm = document.getElementById('transaction-form');
    if (!banner && txForm) {
        banner = document.createElement('div');
        banner.id = 'tx-restructure-lock-banner';
        banner.style.cssText = 'margin:0 0 10px 0; padding:9px 11px; border-radius:12px; background:var(--accent-soft, rgba(14,165,233,0.09)); border:1px solid var(--accent-border, var(--border-color)); font-size:0.7188rem; line-height:1.4; color:var(--text-muted);';
        txForm.insertBefore(banner, txForm.firstChild);
    }
    if (banner) {
        const kindLabel = tx.restructureKind === 'buyout' ? 'Compra de Cartera' : 'Refinanciación / Rediferido';
        banner.classList.remove('hidden');
        banner.innerHTML = `<strong style="display:block; color:var(--text-main); margin-bottom:2px;">Acuerdo protegido (${kindLabel})</strong>Puedes editar nombre, fecha o etiquetas. El monto y la cuenta están protegidos para mantener cuadrado el cruce; si deseas deshacer toda la operación y restaurar las cuotas anteriores, usa <b>Eliminar</b> (Papelera).`;
    }
};

window.resolveAutoTransferDescription = () => {
    const toAccId = document.getElementById('to-account')?.value || '';
    if (!toAccId) return 'Transferencia';
    const payMode = document.getElementById('transfer-payment-mode')?.value || 'installments';
    const cleanTxt = (s) => (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(String(s || '')) : String(s || '')).trim();
    const customAcc = (financeData?.customAccounts || []).find(a => String(a.id) === String(toAccId));
    if (customAcc) {
        const cleanName = cleanTxt(customAcc.name) || 'Cuenta';
        if (customAcc.category === 'credit_card') {
            return payMode === 'full_payoff' ? `Pago total ${cleanName}` : (payMode === 'extraordinary' ? `Abono capital ${cleanName}` : `Pago tarjeta ${cleanName}`);
        }
        if (customAcc.category === 'debt') {
            return payMode === 'full_payoff' ? `Pago total ${cleanName}` : (payMode === 'extraordinary' ? `Abono capital ${cleanName}` : `Pago cuota ${cleanName}`);
        }
        return `Transferencia a ${cleanName}`;
    }
    const pocket = (financeData?.pockets || []).find(p => String(p.id) === String(toAccId));
    if (pocket || String(toAccId).startsWith('Pocket_')) {
        const pName = pocket ? cleanTxt(pocket.name) : cleanTxt(String(toAccId).replace(/^Pocket_/, '').replace(/_/g, ' '));
        return pName ? `Ahorro ${pName}` : 'Ahorro a bolsillo';
    }
    const selOpt = document.getElementById('to-account')?.selectedOptions?.[0];
    const optName = selOpt ? cleanTxt(selOpt.textContent.replace(/\s*\([^)]*\)\s*$/, '')) : '';
    return optName ? `Transferencia a ${optName}` : 'Transferencia';
};
(() => {
    const ensureDesc = () => {
        const descEl = document.getElementById('description');
        if ((document.getElementById('type')?.value || '') === 'transfer' && descEl && !descEl.value.trim()) {
            descEl.value = window.resolveAutoTransferDescription();
            descEl.setCustomValidity?.('');
            descEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
    };
    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#transaction-form button[type="submit"], #submit-btn, button[form="transaction-form"]')) ensureDesc();
    }, true);
    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && ev.target?.tagName === 'INPUT' && ev.target.closest?.('#transaction-form')) ensureDesc();
    }, true);
    document.addEventListener('invalid', (ev) => {
        const t = ev.target;
        if (!t || !t.closest?.('#transaction-form')) return;
        const det = t.closest('details'); if (det) det.open = true;
        const drw = t.closest('.tx-opt-drawer'); if (drw) drw.classList.add('is-open');
        try { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (_) {}
    }, true);
    document.addEventListener('lumen:tx-modal-close', () => {
        const m = document.getElementById('transaction-modal');
        if (m) delete m.dataset.lockedCustomTitle;
    });
})();
if (typeof window.openOmniModal === 'function' && !window.openOmniModal._restructureLockWrapped) {
    const _origOpenOmni = window.openOmniModal;
    let _titleLockObs = null;
    const _enforceTitle = () => {
        const m = document.getElementById('transaction-modal');
        const locked = m?.dataset?.lockedCustomTitle || '';
        if (!locked || m.classList.contains('hidden')) return;
        const el = document.getElementById('modal-title');
        if (el && el.textContent !== locked) el.textContent = locked;
    };
    const _wrappedOpenOmni = function (config = {}) {
        const m = document.getElementById('transaction-modal');
        const customTitle = (config && typeof config.title === 'string' && config.title.trim()) ? config.title.trim() : '';
        if (m) { if (customTitle) m.dataset.lockedCustomTitle = customTitle; else delete m.dataset.lockedCustomTitle; }
        window.syncEditRestructureLockBanner(null);
        const res = _origOpenOmni.call(this, config);
        const el = document.getElementById('modal-title');
        if (el && !_titleLockObs) {
            _titleLockObs = new MutationObserver(() => _enforceTitle());
            _titleLockObs.observe(el, { childList: true, characterData: true, subtree: true });
        }
        _enforceTitle();
        return res;
    };
    _wrappedOpenOmni._restructureLockWrapped = true;
    window.openOmniModal = _wrappedOpenOmni;
}

window.openEditModal = (id) => {
    const tx = financeData.transactions.find(t => String(t.id) === String(id));
    if (!tx) return;

    if (tx.isInternalNovation && tx.parentId) {
        const parentTx = financeData.transactions.find(p => !p.isDeleted && String(p.id) === String(tx.parentId));
        if (parentTx) {
            window.showLumenToast?.('Abriendo el acuerdo principal vinculado', 'info');
            return window.openEditModal(parentTx.id);
        }
    }

    let catFull = '';
    if (tx.type !== 'transfer' && tx.category) catFull = `${tx.category}::${tx.subcategory || 'General'}`;

    openOmniModal({
        mode: 'edit', txId: tx.id, type: tx.type, 
        amount: tx.amount, account: tx.account, toAccount: tx.toAccount,
        category: catFull, description: tx.description, merchant: tx.merchant || '',
        status: tx.status === 'pending' ? 'pending' : 'closed', dateMs: tx.id,
        postingDate: tx.postingDate || ''
    });

    if (tx.account === 'CxC_Gastos_Acompanante') {
        const accSel = document.getElementById('account');
        if (accSel) {
            const compName = financeData.tripMode?.companionName || 'Acompañante';
            const opt = document.createElement('option');
            opt.value = 'CxC_Gastos_Acompanante';
            opt.textContent = `Pagó ${compName} (No descuenta saldo)`;
            accSel.insertBefore(opt, accSel.firstChild);
            accSel.value = 'CxC_Gastos_Acompanante';
        }
    } else if (tx.account === '__PAYROLL_DEDUCTION__' && tx.type !== 'transfer') {
        const accSel = document.getElementById('account');
        if (accSel) {
            if (!accSel.querySelector('option[value="__PAYROLL_DEDUCTION__"]')) {
                const opt = document.createElement('option');
                opt.value = '__PAYROLL_DEDUCTION__';
                opt.textContent = 'Descuento de N\u00F3mina (Colilla \u00B7 sin mover bancos)';
                accSel.insertBefore(opt, accSel.firstChild);
            }
            accSel.value = '__PAYROLL_DEDUCTION__';
            window.syncOmniRichAccountTriggers?.();
        }
    }

    const budgetInput = document.getElementById('trans-budgeted-amount');
    if(budgetInput) budgetInput.value = tx.budgetedAmount ? formatNumberInput(tx.budgetedAmount) : '';
    userEditedBudgetField = !!tx.budgetedAmount;
    if (typeof autoFillBudgetedAmountForTransaction === 'function') autoFillBudgetedAmountForTransaction(false);

    if (typeof window.syncEditSplitGroupBanner === 'function') {
        window.syncEditSplitGroupBanner(tx);
    }
    if (typeof window.syncEditRestructureLockBanner === 'function') {
        window.syncEditRestructureLockBanner(tx);
    }
    if (typeof window.syncEditLibranzaLockBanner === 'function') {
        window.syncEditLibranzaLockBanner(tx);
    }

const fmtRateVal = (r) => (r ? (typeof formatRateDisplay === 'function' ? formatRateDisplay(r) : formatNumberInput(r)) : '0');
if (tx.type === 'expense') {
        if (tx.basePurchaseAmount > 0 && tx.fianzaAmount > 0) {
            document.getElementById('amount').value = formatNumberInput(tx.basePurchaseAmount);
            document.getElementById('description').value = tx.description.replace(/\s*\(\+Fianza [^)]+\)$/, '');
        }
        const instInput = document.getElementById('trans-installments');
        if (instInput) instInput.value = tx.installments || 1;
        const rateInput = document.getElementById('trans-rate');
        if (rateInput) rateInput.value = fmtRateVal(tx.rate);
        const rateTypeInput = document.getElementById('trans-rate-type');
        if (rateTypeInput) rateTypeInput.value = tx.rateType || 'monthly';
        const zeroCheck = document.getElementById('trans-zero-interest');
        if (zeroCheck) zeroCheck.checked = !!tx.zeroInterest;
        const fianzaInput = document.getElementById('trans-fianza');
        if (fianzaInput) fianzaInput.value = tx.fianzaRate ? fmtRateVal(tx.fianzaRate) : '';
        const fianzaTypeSel = document.getElementById('trans-fianza-type');
        if (fianzaTypeSel) fianzaTypeSel.value = tx.fianzaType || 'pct';
        const fianzaIvaCheck = document.getElementById('trans-fianza-iva');
        if (fianzaIvaCheck) fianzaIvaCheck.checked = !!tx.fianzaHasIva;
        if (typeof updateCCInstallmentsPreview === 'function') updateCCInstallmentsPreview(false);
        const linkedSurchargeChild = (financeData.transactions || []).find(c =>
            c && !c.isDeleted && String(c.linkedToTransfer) === String(tx.id) && c.type === 'expense' &&
            (c.isSurchargeChild || (c.isUnifiedSettlementChild && !c.isInterestCharge && !c.isExtraFeeCharge))
        );
        if (linkedSurchargeChild && typeof window.restoreOmniExpenseSurcharge === 'function') {
            const grossExpAmt = round2(round2(tx.amount || 0) + round2(linkedSurchargeChild.amount || 0));
            const amtEl = document.getElementById('amount');
            if (amtEl) {
                amtEl.value = formatNumberInput(grossExpAmt);
                amtEl.dispatchEvent(new Event('input', { bubbles: true }));
            }
            window.restoreOmniExpenseSurcharge(linkedSurchargeChild);
        } else if (tx.status === 'pending' && round2(tx.surchargeAmount || 0) > 0 && typeof window.restoreOmniExpenseSurcharge === 'function') {
            const grossPendExpAmt = round2(round2(tx.amount || 0) + round2(tx.surchargeAmount || 0));
            const amtEl = document.getElementById('amount');
            if (amtEl) {
                amtEl.value = formatNumberInput(grossPendExpAmt);
                amtEl.dispatchEvent(new Event('input', { bubbles: true }));
            }
            window.restoreOmniExpenseSurcharge({ amount: tx.surchargeAmount, description: tx.surchargeDesc || 'Mora / Comisi\u00F3n' });
        }
    } else if (tx.type === 'transfer') {
        const payModeSel = document.getElementById('transfer-payment-mode');
        const stratSel = document.getElementById('transfer-extra-strategy');
        if (payModeSel) {
            payModeSel.value = tx.paymentMode || 'installments';
            payModeSel.dispatchEvent(new Event('change'));
        }
        if (stratSel && tx.extraStrategy) {
            stratSel.value = tx.extraStrategy;
            stratSel.dispatchEvent(new Event('change'));
        }
        const isAdvanceFeeChild = (c) => Boolean(c.isAdvanceFeeCharge || /^Comisi[oó]n avance TC\b/i.test(stripLeadingEmoji(c.description || '')));
        const linkedBankExtraTxs = (financeData.transactions || [])
            .filter(c => !c.isDeleted && String(c.linkedToTransfer) === String(tx.id) && c.type === 'expense' && !isAdvanceFeeChild(c) && (c.isUnifiedSettlementChild || (!c.isInterestCharge && String(c.account) === String(tx.account))));
        const activeLinkedExtra = linkedBankExtraTxs.reduce((s, c) => round2(s + round2(c.amount || 0)), 0);
        const effectiveExtraCharges = tx.status === 'pending' ? round2(tx.extraCharges || 0) : (activeLinkedExtra > 0 ? activeLinkedExtra : 0);
        const txPreviewForAlloc = tx.status === 'pending' ? tx : (() => {
            const clone = { ...tx };
            if (effectiveExtraCharges > 0) clone.extraCharges = effectiveExtraCharges; else delete clone.extraCharges;
            return clone;
        })();
        const grossEditTotal = round2(round2(tx.amount || 0) + effectiveExtraCharges);
        let restoredBucketsForEdit = null;
        if (tx.status !== 'pending' && linkedBankExtraTxs.length > 0) {
            const linkedInt = round2(linkedBankExtraTxs.filter(c => c.isInterestCharge).reduce((s, c) => s + round2(c.amount || 0), 0));
            const linkedFeeRows = linkedBankExtraTxs.filter(c => !c.isInterestCharge);
            const linkedFees = round2(linkedFeeRows.reduce((s, c) => s + round2(c.amount || 0), 0));
            const rawMot = linkedFeeRows[0]?.description ? stripLeadingEmoji(linkedFeeRows[0].description).replace(/\s*\([^)]*\)\s*$/, '').trim() : '';
            restoredBucketsForEdit = { principal: round2(tx.amount || 0), interest: linkedInt, fees: linkedFees, feesDesc: rawMot === 'Cargos / Fianza / Intereses' ? '' : rawMot, totalAmount: grossEditTotal };
        } else if (tx.settlementBuckets && typeof tx.settlementBuckets === 'object') {
            restoredBucketsForEdit = { principal: round2(tx.amount || 0), interest: tx.status === 'pending' ? round2(tx.settlementBuckets.interest || 0) : 0, fees: tx.status === 'pending' ? round2(tx.settlementBuckets.fees || 0) : 0, feesDesc: tx.settlementBuckets.feesDesc || '', totalAmount: grossEditTotal };
        } else if (effectiveExtraCharges === 0) {
            restoredBucketsForEdit = { principal: round2(tx.amount || 0), interest: 0, fees: 0, feesDesc: '', totalAmount: grossEditTotal };
        }
        const extraChargesInput = document.getElementById('transfer-extra-charges');
        if (extraChargesInput) extraChargesInput.value = effectiveExtraCharges > 0 ? formatNumberInput(effectiveExtraCharges) : '';
        if (effectiveExtraCharges > 0) {
            const amtEl = document.getElementById('amount');
            if (amtEl) amtEl.value = formatNumberInput(grossEditTotal);
        }
        if (typeof updateTransferAllocationUI === 'function') {
            updateTransferAllocationUI({ restoreFromTx: txPreviewForAlloc, keepProvidedAmount: true, restoredBuckets: restoredBucketsForEdit });
        }
        if (effectiveExtraCharges > 0) {
            const amtEl = document.getElementById('amount');
            if (amtEl) {
                amtEl.value = formatNumberInput(grossEditTotal);
                amtEl.dispatchEvent(new Event('input', { bubbles: true }));
            }
        }
        if (String(tx.toAccount || '').startsWith('CxC_')) {
            if (tx.basePurchaseAmount > 0 && tx.fianzaAmount > 0) {
                document.getElementById('amount').value = formatNumberInput(tx.basePurchaseAmount);
                document.getElementById('description').value = tx.description.replace(/\s*\(\+Fianza [^)]+\)$/, '');
            }
            const fianzaInput = document.getElementById('trans-fianza');
            if (fianzaInput) fianzaInput.value = tx.fianzaRate ? fmtRateVal(tx.fianzaRate) : '';
            const fianzaTypeSel = document.getElementById('trans-fianza-type');
            if (fianzaTypeSel) fianzaTypeSel.value = tx.fianzaType || 'pct';
            const fianzaIvaCheck = document.getElementById('trans-fianza-iva');
            if (fianzaIvaCheck) fianzaIvaCheck.checked = !!tx.fianzaHasIva;
            const bridgeModeSel = document.getElementById('tx-cxc-repay-mode');
            if (bridgeModeSel) {
                bridgeModeSel.value = tx.cxcRepaymentMode || (tx.isBridgeCredit ? 'direct_to_lender' : 'via_me');
                bridgeModeSel.dispatchEvent(new Event('change'));
            }
            const waiveChk = document.getElementById('tx-cxc-waive-interest');
            if (waiveChk) waiveChk.checked = !!tx.cxcWaiveInterest;
        }
        if (tx.installments !== undefined || String(tx.toAccount || '').startsWith('CxC_')) {
            const instInput = document.getElementById('trans-installments');
            if (instInput) instInput.value = tx.installments || 1;
            const rateInput = document.getElementById('trans-rate');
            if (rateInput) rateInput.value = fmtRateVal(tx.rate);
            const rateTypeInput = document.getElementById('trans-rate-type');
            if (rateTypeInput) rateTypeInput.value = tx.rateType || 'monthly';
            const zeroCheck = document.getElementById('trans-zero-interest');
            if (zeroCheck) zeroCheck.checked = tx.zeroInterest !== undefined ? !!tx.zeroInterest : ((parseInt(tx.installments, 10) || 1) === 1 && !(parseFloat(tx.rate) > 0));
            if (typeof updateCCInstallmentsPreview === 'function') updateCCInstallmentsPreview(false);
        }
    } else if (tx.type === 'income') {
        if (typeof syncRefundIncomeUI === 'function') syncRefundIncomeUI();
        const refChk = document.getElementById('tx-is-refund-check');
        const refFields = document.getElementById('tx-refund-fields');
        const refSel = document.getElementById('tx-refund-category-select');
        if (refChk) refChk.checked = !!tx.isRefund;
        if (refFields) refFields.classList.toggle('hidden', !tx.isRefund);
        if (refSel && tx.isRefund && tx.refundCategory) {
            const targetVal = `${tx.refundCategory}::${tx.refundSubcategory || 'General'}`;
            if (Array.from(refSel.options).some(o => o.value === targetVal)) refSel.value = targetVal;
        }
        if (!tx.isRefund && typeof window.restoreOmniPayrollFromTx === 'function') {
            window.restoreOmniPayrollFromTx(tx);
        }
    }

    document.getElementById('tx-adjustment-convert-banner')?.remove();
    const isLockedPayrollChild = Boolean(
        (typeof window.isPayrollLibranzaPaymentTx === 'function' && window.isPayrollLibranzaPaymentTx(tx)) ||
        (typeof window.isPayrollSavingsDepositTx === 'function' && window.isPayrollSavingsDepositTx(tx))
    );
    if (!isLockedPayrollChild && tx.isAdjustment && (tx.type === 'expense' || tx.type === 'income') && typeof convertAdjustmentTransactionToReal === 'function') {
        const txFormEl = document.getElementById('transaction-form');
        const txScrollEl = txFormEl?.querySelector('.tx-form-scroll') || txFormEl;
        if (txScrollEl) {
            const isExpAdj = tx.type === 'expense';
            const convBanner = document.createElement('div');
            convBanner.id = 'tx-adjustment-convert-banner';
            convBanner.className = 'glass-sub-box';
            convBanner.style.cssText = 'margin-top:0; margin-bottom:12px; padding:10px 12px; border-color:var(--accent-border); background:color-mix(in srgb, var(--accent) 8%, var(--card-inner-bg)); display:flex; flex-direction:column; gap:8px;';
            convBanner.innerHTML = `
              <div style="font-size:0.7188rem; line-height:1.38; color:var(--text-muted);">
                  <strong style="display:block; color:var(--text-main); font-size:0.75rem; margin-bottom:2px;">Ajuste contable silencioso</strong>
                  Este movimiento cuadró tu saldo sin sumar a tu presupuesto. Elige una categoría abajo y conviértelo si fue un ${isExpAdj ? 'gasto' : 'ingreso'} real.
              </div>
              <button type="button" id="btn-convert-adj-to-real" class="mini-action-btn" style="align-self:flex-start; background:var(--accent-soft); color:var(--accent); border-color:var(--accent-border); font-weight:800; font-size:0.6875rem; padding:6px 11px;">
                  Convertir en ${isExpAdj ? 'gasto' : 'ingreso'} real
              </button>
            `;
            txScrollEl.prepend(convBanner);

            convBanner.querySelector('#btn-convert-adj-to-real')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const chosenCat = document.getElementById('trans-category')?.value || '';
                const chosenDesc = document.getElementById('description')?.value || '';
                const res = convertAdjustmentTransactionToReal(tx.id, {
                    category: chosenCat,
                    description: chosenDesc
                });
                if (!res.ok) {
                    alert(res.reason || 'No se pudo convertir el ajuste.');
                    return;
                }
                hasUnsavedChanges = false;
                document.getElementById('transaction-modal')?.classList.add('hidden');
                updateDashboard();
                window.showLumenToast?.(`Convertido en ${isExpAdj ? 'gasto' : 'ingreso'} real`, 'success');
            });
        }
    }
};

document.querySelectorAll('.fab-option').forEach(opt => {
    opt.addEventListener('click', () => {
        const selectedType = opt.getAttribute('data-type');
        if (!selectedType) return;
        fabMenu?.classList.add('hidden'); fabBtn?.classList.remove('active');
        openOmniModal({ type: selectedType });
    });
});

// Borrado seguro delegado en el controlador de Papelera (#delete-btn en fase de captura)

form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const editId = document.getElementById('edit-id').value;
    let type = typeSelect ? typeSelect.value : 'expense';
    const status = document.getElementById('trans-status').value;
    const recurrence = !editId ? (document.getElementById('trans-recurrence')?.value || 'none') : 'none';
    const recCount = recurrence !== 'none' ? Math.max(2, Math.min(60, parseInt(document.getElementById('trans-recurrence-count')?.value, 10) || 12)) : 1;
    const account = document.getElementById('account').value;
    let toAccount = document.getElementById('to-account').value;
    if (!account) {
        alert('Selecciona una cuenta v\u00E1lida.');
        return;
    }
    if (type === 'transfer' && (!toAccount || String(account) === String(toAccount))) {
        alert('Selecciona una cuenta destino diferente a la cuenta de origen.');
        return;
    }
    let description = document.getElementById('description').value.trim();
    if (type === 'transfer' && !description && typeof window.resolveAutoTransferDescription === 'function') {
        description = window.resolveAutoTransferDescription();
        const descFallback = document.getElementById('description');
        if (descFallback) descFallback.value = description;
    }
    const amount = parseMoneyInput(document.getElementById('amount').value);
    const budgetedVal = parseMoneyInput(document.getElementById('trans-budgeted-amount')?.value);
    const rawDateVal = (document.getElementById('trans-date')?.value || '').trim();
    const rawTimeVal = (document.getElementById('trans-time')?.value || '').trim() || '12:00';
    const baseDateObj = /^\d{4}-\d{2}-\d{2}$/.test(rawDateVal) ? new Date(`${rawDateVal}T${rawTimeVal}`) : new Date(NaN);
    if (Number.isNaN(baseDateObj.getTime())) { alert('Selecciona una fecha v\u00E1lida para el movimiento.'); return; }
    if (amount <= 0) { alert("El monto debe ser mayor a $0."); return; }
    if (type === 'transfer') {
        const preBox = document.getElementById('transfer-debt-allocation-box');
        const preExtra = (preBox && !preBox.classList.contains('hidden'))
            ? round2(Math.max(0, round2(parseMoneyInput(document.getElementById('transfer-settle-interest')?.value))) + Math.max(0, round2(parseMoneyInput(document.getElementById('transfer-settle-fees')?.value))))
            : round2(parseMoneyInput(document.getElementById('transfer-extra-charges')?.value));
        if (preExtra > 0 && preExtra >= amount) { alert('Los intereses o cargos extra deben ser menores al monto total transferido.'); return; }
    } else if (type === 'expense') {
        const preSurBox = document.getElementById('tx-expense-surcharge-box');
        if (preSurBox && !preSurBox.classList.contains('hidden')) {
            const preSurAmt = Math.max(0, round2(parseMoneyInput(document.getElementById('tx-expense-surcharge-amount')?.value)));
            if (preSurAmt > 0 && preSurAmt >= amount) {
                alert('El valor de mora o comisi\u00F3n debe ser menor al monto total del gasto.');
                return;
            }
        }
    }

    // --- LÓGICA DE GASTO COMPARTIDO (1 O VARIAS PERSONAS) ---
    let finalAmount = amount;
    const isShared = document.getElementById('is-shared-expense')?.checked;
    const extraDebtors = [];
    if (type === 'expense' && isShared) {
        const firstOwed = parseMoneyInput(document.getElementById('shared-owed-amount')?.value);
        const firstName = (document.getElementById('shared-debtor-name')?.value || '').trim();
        if (firstOwed > 0) {
            extraDebtors.push({ name: firstName || 'Persona 1', amount: firstOwed });
        }
        document.querySelectorAll('#shared-extra-debtors-list .shared-extra-debtor-row').forEach((row, idx) => {
            const pAmt = parseMoneyInput(row.querySelector('.shared-extra-amount')?.value);
            const pName = (row.querySelector('.shared-extra-name')?.value || '').trim();
            if (pAmt > 0) {
                extraDebtors.push({ name: pName || `Persona ${idx + 2}`, amount: pAmt });
            }
        });
    }

    const totalOwedAmount = round2(extraDebtors.reduce((s, d) => round2(s + d.amount), 0));
    const createdSharedChildTxs = [];
    let convertedFullThirdParty = false;

    if (type === 'expense' && isShared && totalOwedAmount > 0) {
        if (totalOwedAmount > round2(amount + 0.01)) {
            alert('La suma de lo que te deben no puede superar el monto total pagado.');
            return;
        }
        const preSurBoxSh = document.getElementById('tx-expense-surcharge-box');
        const preSurAmtSh = (preSurBoxSh && !preSurBoxSh.classList.contains('hidden'))
            ? Math.max(0, round2(parseMoneyInput(document.getElementById('tx-expense-surcharge-amount')?.value)))
            : 0;
        if (Math.abs(totalOwedAmount - amount) > 0.01 && preSurAmtSh > 0 && preSurAmtSh >= round2(amount - totalOwedAmount)) {
            alert('El valor de mora o comisi\u00F3n debe ser menor a tu parte neta del gasto compartido.');
            return;
        }

        const ensureCxcDebtorAcc = (name) => {
            const pAccId = 'CxC_' + name.replace(/\s+/g, '_');
            if (!financeData.customAccounts.some(a => a.id === pAccId)) {
                financeData.customAccounts.push({
                    id: pAccId,
                    name: `Me debe: ${name}`,
                    category: 'asset',
                    isDefault: false,
                    showWhenZero: false,
                    isLiquid: false,
                    excludeFromLiquidity: true
                });
            }
            return pAccId;
        };

        const dateFmtShared = `${baseDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${baseDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
        const mIdShared = (typeof getMonthId === 'function') ? getMonthId(baseDateObj) : '0000-00';
        const originalAmountFormatted = formatMoney(amount);
        const usedIdsNow = new Set((financeData.transactions || []).map(t => Number(t.id)));
        const allocChildId = (offset) => {
            let cid = baseDateObj.getTime() + 999 + offset;
            while (usedIdsNow.has(cid)) cid += 1;
            usedIdsNow.add(cid);
            return cid;
        };

        const isFullThirdParty = Math.abs(totalOwedAmount - amount) <= 0.01;

        if (isFullThirdParty) {
            // 100% cubierto por 1 o varias personas: la primera es la transferencia maestra y las demás quedan vinculadas como hijas (cero gasto $0)
            const firstPerson = extraDebtors[0];
            const firstAccId = ensureCxcDebtorAcc(firstPerson.name);
            type = 'transfer';
            toAccount = firstAccId;
            finalAmount = firstPerson.amount;
            convertedFullThirdParty = true;
            const baseConcept = description || 'Compra compartida';
            description = baseConcept.toLowerCase().includes(firstPerson.name.toLowerCase())
                ? baseConcept
                : `${baseConcept} (${firstPerson.name})`;

            extraDebtors.slice(1).forEach((person, idx) => {
                const pAccId = ensureCxcDebtorAcc(person.name);
                const childTx = {
                    id: allocChildId(idx),
                    monthId: mIdShared,
                    type: 'transfer',
                    status: status,
                    account: account,
                    toAccount: pAccId,
                    description: `${baseConcept} (${person.name} · Compra total: ${originalAmountFormatted})`,
                    amount: person.amount,
                    date: dateFmtShared,
                    isAdjustment: false
                };
                createdSharedChildTxs.push(childTx);
                financeData.transactions.push(childTx);
            });
        } else {
            finalAmount = round2(amount - totalOwedAmount);
            const namesSummary = extraDebtors.map(d => `${d.name} ${formatMoney(d.amount)}`).join(', ');
            description = `${description} (Mi parte de ${originalAmountFormatted} · Cobros: ${namesSummary})`;

            extraDebtors.forEach((person, idx) => {
                const pAccId = ensureCxcDebtorAcc(person.name);
                const childTx = {
                    id: allocChildId(idx),
                    monthId: mIdShared,
                    type: 'transfer',
                    status: status,
                    account: account,
                    toAccount: pAccId,
                    description: `Préstamo a ${person.name} (Compra total: ${originalAmountFormatted})`,
                    amount: person.amount,
                    date: dateFmtShared,
                    isAdjustment: false
                };
                createdSharedChildTxs.push(childTx);
                financeData.transactions.push(childTx);
            });
        }
    }

    // --- LÓGICA DE REEMBOLSO / DEVOLUCIÓN / CASHBACK ---
    const isRefundChecked = type === 'income' && !!document.getElementById('tx-is-refund-check')?.checked;
    const refundTargetRaw = isRefundChecked ? (document.getElementById('tx-refund-category-select')?.value || '') : '';
    const [refundCatName, refundSubName = 'General'] = refundTargetRaw ? refundTargetRaw.split('::') : ['', 'General'];
    if (isRefundChecked && refundCatName) {
        const cleanRefundBaseDesc = description.replace(/\s*\(Reembolso(?:\s+[^)]+)?\)\s*$/i, '').trim();
        description = `${cleanRefundBaseDesc} (Reembolso ${cleanCatName(refundCatName)})`;
    }

    // --- LÓGICA DE REDONDEO DE AHORRO (SOLO EFECTIVO Y CUENTAS LÍQUIDAS / DIGITALES) ---
    const isCoinRound = !editId && !!document.getElementById('is-coin-round')?.checked;
    const coinSavedAmt = parseMoneyInput(document.getElementById('coin-round-amount')?.value);
    const originAccObj = getAccountObj(account);
    const canRoundAccount = account && !String(account).startsWith('CxC_') && originAccObj.category === 'asset';
    let createdRoundUpTx = null;

    if (type === 'expense' && canRoundAccount && isCoinRound && coinSavedAmt > 0) {
        const isCashOrigin = account === 'Efectivo' || originAccObj.accountSubType === 'cash';
        const chosenPocketVal = document.getElementById('coin-round-target-pocket')?.value || (isCashOrigin ? 'Pocket_Monedas' : 'Pocket_Redondeo');
        let targetPocket = (financeData.pockets || []).find(p => String(p.id) === String(chosenPocketVal));

        if (!targetPocket) {
            targetPocket = isCashOrigin
                ? { id: 'Pocket_Monedas', name: 'Alcancía Monedas', entity: 'Efectivo físico', goal: 0, startDate: baseDateObj.toLocaleDateString('en-CA'), targetDate: '', customQuota: 0, principal: 0, yields: 0, excludeFromBalance: true }
                : { id: 'Pocket_Redondeo', name: 'Redondeo Digital', entity: 'Ahorro automático', goal: 0, startDate: baseDateObj.toLocaleDateString('en-CA'), targetDate: '', customQuota: 0, principal: 0, yields: 0, excludeFromBalance: false };
            financeData.pockets.push(targetPocket);
        }

        if (status === 'closed' && typeof adjustPocketBalance === 'function') {
            adjustPocketBalance(targetPocket.id, coinSavedAmt);
        } else if (status === 'closed') {
            targetPocket.principal = round2((targetPocket.principal || 0) + coinSavedAmt);
        }

        createdRoundUpTx = {
            id: typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(baseDateObj.getTime() + 998) : (baseDateObj.getTime() + 998),
            monthId: (typeof getMonthId === 'function') ? getMonthId(baseDateObj) : '0000-00',
            type: 'transfer',
            status: status,
            account: account,
            toAccount: targetPocket.id,
            description: `${isCashOrigin ? 'Ahorro de monedas' : 'Redondeo de ahorro'} (de: ${description})`,
            amount: coinSavedAmt,
            date: `${baseDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${baseDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
            isAdjustment: false
        };
        financeData.transactions.push(createdRoundUpTx);
    }

    let preservedEditMeta = null;
    if (editId) {
        const oldT = financeData.transactions.find(t => String(t.id) === String(editId));
        if (oldT) {
            preservedEditMeta = {
                id: oldT.id,
                isCleared: !!oldT.isCleared,
                isAdjustment: !!oldT.isAdjustment,
                isCreditSale: !!oldT.isCreditSale,
                cxcDueDate: oldT.cxcDueDate || '',
                isCxcWriteOff: !!oldT.isCxcWriteOff,
                prevCxcDueDate: oldT.prevCxcDueDate || '',
                tags: Array.isArray(oldT.tags) ? [...oldT.tags] : undefined,
                linkedLibranzas: Array.isArray(oldT.linkedLibranzas) ? [...oldT.linkedLibranzas] : undefined,
                splitGroupId: oldT.splitGroupId,
                tripName: oldT.tripName,
                isTripIsolated: oldT.isTripIsolated,
                isSharedTrip: oldT.isSharedTrip,
                paidBy: oldT.paidBy,
                paidInstallments: parseInt(oldT.paidInstallments, 10) || 0,
                extraPrincipalPaid: round2(oldT.extraPrincipalPaid || 0),
                wasClosedByExtra: !!oldT.wasClosedByExtra,
                origFinancedAmount: round2(oldT.amount || 0),
                origInstallments: parseInt(oldT.installments, 10) || 1,
                origRate: parseFloat(oldT.rate) || 0,
                origMonthlyQuota: round2(oldT.monthlyQuota || 0),
                wasRefund: !!oldT.isRefund,
                linkedSubscriptionId: oldT.linkedSubscriptionId || null,
                prevSubscriptionBillingDate: oldT.prevSubscriptionBillingDate || '',
                linkedAssetId: oldT.linkedAssetId || null,
                linkedObligationId: oldT.linkedObligationId || null,
                assetExpenseApplied: round2(oldT.assetExpenseApplied || 0),
                assetObligationPaidYear: oldT.assetObligationPaidYear || null,
                isCardAdvance: !!oldT.isCardAdvance,
                isGmfTax: !!oldT.isGmfTax,
                isAccountMgmtFee: !!oldT.isAccountMgmtFee,
                mgmtFeeAccountId: oldT.mgmtFeeAccountId || null,
                mgmtFeeMonthId: oldT.mgmtFeeMonthId || '',
                isDebtRestructure: !!oldT.isDebtRestructure,
                restructureKind: oldT.restructureKind || '',
                restructureGroupId: oldT.restructureGroupId || '',
                isInternalNovation: !!oldT.isInternalNovation,
                isNovationDischarge: !!oldT.isNovationDischarge,
                parentId: oldT.parentId || null,
                createdAccountId: oldT.createdAccountId || null,
                amortMethodOverride: oldT.amortMethodOverride || '',
                graceCycles: parseInt(oldT.graceCycles, 10) || 0,
                isPreferentialBuyout: !!oldT.isPreferentialBuyout,
                novationAllocations: Array.isArray(oldT.novationAllocations) ? oldT.novationAllocations : undefined,
                accountStateSnapshots: Array.isArray(oldT.accountStateSnapshots) ? oldT.accountStateSnapshots : undefined,
                restructureMeta: oldT.restructureMeta ? { ...oldT.restructureMeta } : undefined,
                restructuredIntoId: oldT.restructuredIntoId || null,
                attachmentId: oldT.attachmentId || '',
                merchant: oldT.merchant || '',
                originalCurrency: oldT.originalCurrency || '',
                originalAmount: Number(oldT.originalAmount) || 0,
                exchangeRateApplied: Number(oldT.exchangeRateApplied) || 0,
                deferToNextCycle: !!oldT.deferToNextCycle,
                budgetMonthId: oldT.budgetMonthId || '',
                tripId: oldT.tripId || '',
                tripLegId: oldT.tripLegId || '',
                tripPayerId: oldT.tripPayerId || '',
                tripParticipants: Array.isArray(oldT.tripParticipants) ? [...oldT.tripParticipants] : undefined,
                tripSplitShares: (oldT.tripSplitShares && typeof oldT.tripSplitShares === 'object') ? { ...oldT.tripSplitShares } : undefined,
                tripCurrency: oldT.tripCurrency || '',
                tripForeignAmount: Number(oldT.tripForeignAmount) || 0,
                tripExchangeRate: Number(oldT.tripExchangeRate) || 0,
                gmfOptOut: !!oldT.gmfOptOut,
                isSameBankTransfer: !!oldT.isSameBankTransfer,
                isPayrollLibranzaPayment: !!oldT.isPayrollLibranzaPayment,
                isPayrollLibranzaChild: !!oldT.isPayrollLibranzaChild,
                isPayrollSavingsDeposit: !!oldT.isPayrollSavingsDeposit,
                convertedFromAdjustment: !!oldT.convertedFromAdjustment,
                surplusSourceMonth: oldT.surplusSourceMonth || '',
                isCesantiasFundDeposit: !!oldT.isCesantiasFundDeposit
            };
        }
        if (oldT && Array.isArray(oldT.linkedLibranzas) && oldT.linkedLibranzas.length > 0 && typeof window.revertOmniPayrollLinkedLibranzas === 'function') {
            window.revertOmniPayrollLinkedLibranzas(oldT);
        }
        if (oldT && oldT.type === 'transfer' && typeof revertTransferAllocation === 'function') revertTransferAllocation(oldT);
        if (oldT && typeof isTxClosed === 'function' && isTxClosed(oldT) && typeof getAccountObj === 'function' && getAccountObj(oldT.account).category === 'pocket') {
            if (oldT.type === 'income') {
                const isOldPaySav = Boolean(oldT.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(oldT.description || '')));
                if (isOldPaySav && (typeof revertPocketPrincipalDeposit === 'function' || typeof adjustPocketBalance === 'function')) {
                    if (typeof revertPocketPrincipalDeposit === 'function') revertPocketPrincipalDeposit(oldT.account, round2(oldT.amount));
                    else adjustPocketBalance(oldT.account, -round2(oldT.amount));
                } else {
                    const oldPocket = financeData.pockets.find(x => String(x.id) === String(oldT.account));
                    if (oldPocket) oldPocket.yields = Math.max(0, round2((oldPocket.yields || 0) - round2(oldT.amount)));
                }
            } else if (oldT.type === 'expense' && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(oldT.account, round2(oldT.amount));
            }
        }
        (financeData.transactions || []).forEach(ch => {
            if (!ch || ch.isDeleted || String(ch.linkedToTransfer) !== String(editId)) return;
            if (ch.type === 'expense' && typeof isTxClosed === 'function' && isTxClosed(ch) && typeof getAccountObj === 'function' && getAccountObj(ch.account).category === 'pocket' && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(ch.account, round2(ch.amount || 0));
            }
        });
        const replacePriorSharedChildren = Boolean(isShared && totalOwedAmount > 0);
        if (replacePriorSharedChildren) {
            (financeData.transactions || []).forEach(ch => {
                if (!ch || ch.isDeleted || String(ch.parentId) !== String(editId) || ch.type !== 'transfer' || !String(ch.toAccount || '').startsWith('CxC_')) return;
                if (typeof isTxClosed === 'function' && isTxClosed(ch) && typeof getAccountObj === 'function' && getAccountObj(ch.account).category === 'pocket' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(ch.account, round2(ch.amount || 0));
                }
            });
        }
        financeData.transactions = financeData.transactions.filter(t =>
            String(t.id) !== String(editId) &&
            String(t.linkedToTransfer) !== String(editId) &&
            !(replacePriorSharedChildren && String(t.parentId) === String(editId) && t.type === 'transfer' && String(t.toAccount || '').startsWith('CxC_'))
        );
    }

    let savedCategory = null, savedSubcategory = null;
    if (type !== 'transfer') {
        const parts = (document.getElementById('trans-category')?.value || '').split('::');
        savedCategory = parts[0]; savedSubcategory = parts[1] || 'General';
    }

    for (let step = 0; step < recCount; step++) {
        const txDate = (typeof advanceDateByRecurrence === 'function') ? advanceDateByRecurrence(baseDateObj, recurrence, step) : baseDateObj;
        const instStatus = step === 0 ? status : 'pending';
        let resolvedTxId = typeof window.allocUniqueTxId === 'function'
            ? window.allocUniqueTxId(txDate.getTime() + step)
            : (txDate.getTime() + step + Math.floor(Math.random() * 500));
        if (preservedEditMeta && step === 0) {
            const origDt = new Date(Number(preservedEditMeta.id));
            const sameDate = !Number.isNaN(origDt.getTime())
                && origDt.toLocaleDateString('en-CA') === txDate.toLocaleDateString('en-CA')
                && origDt.toTimeString().slice(0, 5) === txDate.toTimeString().slice(0, 5);
            resolvedTxId = sameDate ? preservedEditMeta.id : resolvedTxId;

            if (String(resolvedTxId) !== String(preservedEditMeta.id)) {
                const oldIdStr = String(preservedEditMeta.id);
                if (pendingTxTagsPayload && String(pendingTxTagsPayload.editId) === oldIdStr) {
                    pendingTxTagsPayload.editId = String(resolvedTxId);
                }
                if (typeof _pendingPostSaveCtx !== 'undefined' && _pendingPostSaveCtx && String(_pendingPostSaveCtx.editId) === oldIdStr) {
                    _pendingPostSaveCtx.editId = String(resolvedTxId);
                }
                if (typeof pendingTxGmfPayload !== 'undefined' && pendingTxGmfPayload && String(pendingTxGmfPayload.editId) === oldIdStr) {
                    pendingTxGmfPayload.editId = String(resolvedTxId);
                }
                window._lumenLastEditedTxIdMap = { oldId: oldIdStr, newId: String(resolvedTxId), at: Date.now() };
                (financeData.transactions || []).forEach(other => {
                    if (String(other.parentId) === oldIdStr) other.parentId = resolvedTxId;
                    if (String(other.linkedToTransfer) === oldIdStr) other.linkedToTransfer = resolvedTxId;
                    if (String(other.linkedLibranza) === oldIdStr) other.linkedLibranza = resolvedTxId;
                    if (String(other.deletedWithParent) === oldIdStr) other.deletedWithParent = resolvedTxId;
                    if (Array.isArray(other.allocatedItems)) {
                        other.allocatedItems.forEach(al => {
                            if (al.kind === 'cc_tx' && String(al.txId) === oldIdStr) al.txId = resolvedTxId;
                        });
                    }
                    if (Array.isArray(other.linkedLibranzas)) {
                        other.linkedLibranzas.forEach(lb => {
                            if (String(lb.targetTxId) === oldIdStr) lb.targetTxId = resolvedTxId;
                        });
                    }
                });
                (financeData.pockets || []).forEach(pk => {
                    if (Array.isArray(pk.yieldHistory)) {
                        pk.yieldHistory.forEach(yh => {
                            if (String(yh.txId) === oldIdStr) yh.txId = resolvedTxId;
                        });
                    }
                });
            }
        }
        const inheritedAdj = Boolean(preservedEditMeta && step === 0 && preservedEditMeta.isAdjustment);
        const isCxcCreditIncome = type === 'income'
            && String(account || '').startsWith('CxC_')
            && account !== 'CxC_Gastos_Acompanante'
            && !inheritedAdj
            && !(isRefundChecked && refundCatName);
        const rawPostingIso = step === 0 ? String(document.getElementById('trans-posting-date')?.value || '').trim() : '';
        const opDateIso = txDate.toLocaleDateString('en-CA');
        const validPostingDate = (/^\d{4}-\d{2}-\d{2}$/.test(rawPostingIso) && rawPostingIso !== opDateIso) ? rawPostingIso : '';
        const txData = {
            id: resolvedTxId,
            monthId: (typeof getMonthId === 'function') ? getMonthId(txDate) : '0000-00', type, status: instStatus,
            account, category: savedCategory, subcategory: savedSubcategory,
            description: recCount > 1 ? `${description} (${step + 1}/${recCount})` : description,
            amount: finalAmount, budgetedAmount: budgetedVal > 0 ? budgetedVal : (instStatus === 'pending' ? finalAmount : 0),
            date: `${txDate.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
            ...(validPostingDate ? { postingDate: validPostingDate } : {}),
            isAdjustment: inheritedAdj,
            ...(isCxcCreditIncome ? { isCreditSale: true } : {})
        };
        if (preservedEditMeta && step === 0) {
            if (preservedEditMeta.isCleared) txData.isCleared = true;
            if (preservedEditMeta.cxcDueDate) txData.cxcDueDate = preservedEditMeta.cxcDueDate;
            if (preservedEditMeta.isCxcWriteOff) txData.isCxcWriteOff = true;
            if (preservedEditMeta.prevCxcDueDate) txData.prevCxcDueDate = preservedEditMeta.prevCxcDueDate;
            if (preservedEditMeta.isCardAdvance) txData.isCardAdvance = true;
            if (preservedEditMeta.isGmfTax) txData.isGmfTax = true;
            if (preservedEditMeta.isAccountMgmtFee) {
                txData.isAccountMgmtFee = true;
                txData.mgmtFeeAccountId = preservedEditMeta.mgmtFeeAccountId;
                txData.mgmtFeeMonthId = preservedEditMeta.mgmtFeeMonthId || txData.monthId;
            }
            if (preservedEditMeta.isDebtRestructure) {
                txData.isDebtRestructure = true;
                txData.isAdjustment = true;
                if (preservedEditMeta.restructureKind) txData.restructureKind = preservedEditMeta.restructureKind;
                if (preservedEditMeta.restructureGroupId) txData.restructureGroupId = preservedEditMeta.restructureGroupId;
                if (preservedEditMeta.createdAccountId) txData.createdAccountId = preservedEditMeta.createdAccountId;
                if (preservedEditMeta.amortMethodOverride) txData.amortMethodOverride = preservedEditMeta.amortMethodOverride;
                if (preservedEditMeta.graceCycles > 0) txData.graceCycles = preservedEditMeta.graceCycles;
                if (preservedEditMeta.isPreferentialBuyout) txData.isPreferentialBuyout = true;
                if (preservedEditMeta.novationAllocations) txData.novationAllocations = preservedEditMeta.novationAllocations;
                if (preservedEditMeta.accountStateSnapshots) txData.accountStateSnapshots = preservedEditMeta.accountStateSnapshots;
                if (preservedEditMeta.restructureMeta) txData.restructureMeta = preservedEditMeta.restructureMeta;

                if (String(txData.id) !== String(preservedEditMeta.id)) {
                    const prevRootIdStr = String(preservedEditMeta.id);
                    (financeData.transactions || []).forEach(sib => {
                        if (!sib) return;
                        if (preservedEditMeta.restructureGroupId && String(sib.restructureGroupId || '') === String(preservedEditMeta.restructureGroupId) && String(sib.parentId || '') === prevRootIdStr) {
                            sib.parentId = txData.id;
                            sib.monthId = txData.monthId;
                            sib.date = txData.date;
                        }
                        if (String(sib.restructuredIntoId || '') === prevRootIdStr) {
                            sib.restructuredIntoId = txData.id;
                        }
                    });
                }
            }
            if (preservedEditMeta.isInternalNovation) {
                txData.isInternalNovation = true;
                txData.isAdjustment = true;
                if (preservedEditMeta.isNovationDischarge) txData.isNovationDischarge = true;
                if (preservedEditMeta.restructureGroupId) txData.restructureGroupId = preservedEditMeta.restructureGroupId;
                if (preservedEditMeta.parentId) txData.parentId = preservedEditMeta.parentId;
            }
            if (preservedEditMeta.restructuredIntoId) {
                txData.restructuredIntoId = preservedEditMeta.restructuredIntoId;
            }
            if (preservedEditMeta.tags) txData.tags = preservedEditMeta.tags;
            if (preservedEditMeta.splitGroupId) txData.splitGroupId = preservedEditMeta.splitGroupId;
            if (preservedEditMeta.tripName) txData.tripName = preservedEditMeta.tripName;
            if (preservedEditMeta.tripId) txData.tripId = preservedEditMeta.tripId;
            if (preservedEditMeta.tripLegId) txData.tripLegId = preservedEditMeta.tripLegId;
            if (preservedEditMeta.isTripIsolated) txData.isTripIsolated = preservedEditMeta.isTripIsolated;
            if (preservedEditMeta.isSharedTrip) txData.isSharedTrip = preservedEditMeta.isSharedTrip;
            if (preservedEditMeta.paidBy) txData.paidBy = preservedEditMeta.paidBy;
            if (preservedEditMeta.tripPayerId) txData.tripPayerId = preservedEditMeta.tripPayerId;
            if (preservedEditMeta.tripParticipants) txData.tripParticipants = preservedEditMeta.tripParticipants;
            if (preservedEditMeta.tripSplitShares) txData.tripSplitShares = preservedEditMeta.tripSplitShares;
            if (preservedEditMeta.tripCurrency) txData.tripCurrency = preservedEditMeta.tripCurrency;
            if (preservedEditMeta.tripForeignAmount > 0) txData.tripForeignAmount = preservedEditMeta.tripForeignAmount;
            if (preservedEditMeta.tripExchangeRate > 0) txData.tripExchangeRate = preservedEditMeta.tripExchangeRate;
            if (preservedEditMeta.attachmentId) txData.attachmentId = preservedEditMeta.attachmentId;
            if (preservedEditMeta.merchant && type !== 'transfer') txData.merchant = preservedEditMeta.merchant;
            if (preservedEditMeta.originalCurrency && preservedEditMeta.originalAmount > 0 && preservedEditMeta.exchangeRateApplied > 0) {
                txData.originalCurrency = preservedEditMeta.originalCurrency;
                txData.originalAmount = preservedEditMeta.originalAmount;
                txData.exchangeRateApplied = preservedEditMeta.exchangeRateApplied;
            }
            if (type === 'income' && !isRefundChecked && preservedEditMeta.deferToNextCycle && preservedEditMeta.budgetMonthId) {
                txData.deferToNextCycle = true;
                txData.budgetMonthId = preservedEditMeta.budgetMonthId;
            }
            if (preservedEditMeta.gmfOptOut) txData.gmfOptOut = true;
            if (type === 'transfer' && preservedEditMeta.isSameBankTransfer) txData.isSameBankTransfer = true;
            if (preservedEditMeta.isPayrollLibranzaPayment) txData.isPayrollLibranzaPayment = true;
            if (preservedEditMeta.isPayrollLibranzaChild) txData.isPayrollLibranzaChild = true;
            if (preservedEditMeta.isPayrollSavingsDeposit) txData.isPayrollSavingsDeposit = true;
            if (preservedEditMeta.convertedFromAdjustment) txData.convertedFromAdjustment = true;
            if (preservedEditMeta.surplusSourceMonth) txData.surplusSourceMonth = preservedEditMeta.surplusSourceMonth;
            if (preservedEditMeta.isCesantiasFundDeposit) txData.isCesantiasFundDeposit = true;
            if (preservedEditMeta.wasRefund && !(isRefundChecked && refundCatName)) {
                txData.description = txData.description.replace(/\s*\(Reembolso(?:\s+[^)]+)?\)\s*$/i, '');
                if (Array.isArray(txData.tags)) txData.tags = txData.tags.filter(tg => tg !== 'reembolso');
            }
            if (preservedEditMeta.linkedSubscriptionId) {
                txData.linkedSubscriptionId = preservedEditMeta.linkedSubscriptionId;
                if (preservedEditMeta.prevSubscriptionBillingDate) txData.prevSubscriptionBillingDate = preservedEditMeta.prevSubscriptionBillingDate;
            }
            if (preservedEditMeta.linkedAssetId && preservedEditMeta.linkedObligationId) {
                txData.linkedAssetId = preservedEditMeta.linkedAssetId;
                txData.linkedObligationId = preservedEditMeta.linkedObligationId;
                txData.assetExpenseApplied = finalAmount;
                txData.assetObligationPaidYear = preservedEditMeta.assetObligationPaidYear;
                const diffExp = round2(finalAmount - round2(preservedEditMeta.assetExpenseApplied || 0));
                if (diffExp !== 0 && Array.isArray(financeData.fixedAssets)) {
                    const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(preservedEditMeta.linkedAssetId));
                    if (refAsset) refAsset.linkedExpenses = Math.max(0, round2((refAsset.linkedExpenses || 0) + diffExp));
                }
            }
        }

        if (step === 0 && type === 'expense' && typeof window.prepareOmniExpenseSurchargeOnSubmit === 'function') {
            if (!window.prepareOmniExpenseSurchargeOnSubmit(txData, finalAmount, instStatus, txDate)) {
                return;
            }
        }

        const accObj = (typeof getAccountObj === 'function') ? getAccountObj(account) : { category: 'asset' };

        const resolveAccAmortMethod = (accRef) => (
            (accRef?.category === 'credit_card' && window.LumenCalc?.resolveCardAmortMethod)
                ? window.LumenCalc.resolveCardAmortMethod(accRef)
                : 'french'
        );
        const parseRateSafe = (raw) => (typeof parseRateInput === 'function' ? parseRateInput(raw) : parseMoneyInput(raw));

        if (type === 'expense' && (accObj.category === 'credit_card' || accObj.debtType === 'revolving')) {
            const inst = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
            const isZeroChecked = !!document.getElementById('trans-zero-interest')?.checked;
            const rate = isZeroChecked ? 0 : parseRateSafe(document.getElementById('trans-rate')?.value);
            const rateType = document.getElementById('trans-rate-type')?.value || 'monthly';
            const fianzaType = document.getElementById('trans-fianza-type')?.value || 'pct';
            const fianzaVal = fianzaType === 'pct'
                ? parseRateSafe(document.getElementById('trans-fianza')?.value)
                : parseMoneyInput(document.getElementById('trans-fianza')?.value);
            const fianzaIva = !!document.getElementById('trans-fianza-iva')?.checked;
            const fianzaAmt = typeof calculateFianzaAmount === 'function'
                ? calculateFianzaAmount(finalAmount, fianzaVal, fianzaType, fianzaIva)
                : 0;
            const isRevPerInstFianza = accObj.category === 'debt'
                && accObj.debtType === 'revolving'
                && (window.LumenCalc?.resolveRevolvingFianzaMode ? window.LumenCalc.resolveRevolvingFianzaMode(accObj) === 'per_installment' : true);
            const periodicFianza = (isRevPerInstFianza && fianzaAmt > 0 && inst > 0) ? round2(fianzaAmt / inst) : 0;
            const financedPrincipal = isRevPerInstFianza ? round2(finalAmount) : round2(finalAmount + fianzaAmt);

            if (fianzaAmt > 0) {
                txData.basePurchaseAmount = finalAmount;
                txData.fianzaAmount = fianzaAmt;
                txData.fianzaRate = fianzaVal;
                txData.fianzaType = fianzaType;
                txData.fianzaHasIva = fianzaIva;
                txData.amount = financedPrincipal;
                if (isRevPerInstFianza) {
                    txData.fianzaMode = 'per_installment';
                    txData.fianzaPerQuota = periodicFianza;
                } else {
                    txData.fianzaMode = 'capitalized';
                    delete txData.fianzaPerQuota;
                }
                if (!txData.description.includes('(+Fianza')) {
                    txData.description = isRevPerInstFianza
                        ? `${txData.description} (+Fianza ${formatCompact(periodicFianza)}/mes)`
                        : `${txData.description} (+Fianza ${formatCompact(fianzaAmt)})`;
                }
            } else {
                delete txData.fianzaPerQuota;
                delete txData.fianzaMode;
            }

            if (typeof calculateAmortization === 'function') {
                const effEditAmortMethod = (preservedEditMeta && step === 0 && (preservedEditMeta.amortMethodOverride === 'german' || preservedEditMeta.amortMethodOverride === 'french'))
                    ? preservedEditMeta.amortMethodOverride
                    : resolveAccAmortMethod(accObj);
                const amort = calculateAmortization(financedPrincipal, inst, rate, rateType, effEditAmortMethod);
                const keptPaid = (preservedEditMeta && step === 0) ? Math.min(inst, Math.max(0, preservedEditMeta.paidInstallments || 0)) : 0;
                const keptExtra = (preservedEditMeta && step === 0) ? Math.max(0, round2(preservedEditMeta.extraPrincipalPaid || 0)) : 0;
                txData.installments = inst; txData.rate = rate; txData.rateType = rateType;
                txData.zeroInterest = document.getElementById('trans-zero-interest')?.checked || rate === 0;
                txData.paidInstallments = keptPaid;
                if (keptExtra > 0) txData.extraPrincipalPaid = keptExtra;
                if (preservedEditMeta && step === 0 && preservedEditMeta.wasClosedByExtra && keptPaid >= inst) {
                    txData.wasClosedByExtra = true;
                }
                const sameCreditTerms = preservedEditMeta && step === 0
                    && keptExtra > 0
                    && Math.abs(financedPrincipal - preservedEditMeta.origFinancedAmount) < 0.01
                    && inst === preservedEditMeta.origInstallments
                    && Math.abs(rate - preservedEditMeta.origRate) < 0.0001
                    && preservedEditMeta.origMonthlyQuota > 0;
                txData.monthlyQuota = sameCreditTerms ? preservedEditMeta.origMonthlyQuota : amort.payment;
                txData.totalWithInterest = round2(amort.totalWithInterest + (isRevPerInstFianza ? fianzaAmt : 0));
            }
        }

        let extraChargesAmt = 0, hasUnifiedBuckets = false, settledInterestAmt = 0, settledFeesAmt = 0, settledFeesDesc = '';
        if (type === 'transfer') {
            txData.toAccount = toAccount;
            const payMode = document.getElementById('transfer-payment-mode')?.value || 'installments';
            const extraStrategy = document.getElementById('transfer-extra-strategy')?.value || 'reduce_term';
            txData.paymentMode = payMode;
            if (payMode === 'extraordinary') txData.extraStrategy = extraStrategy;
            const allocBoxSub = document.getElementById('transfer-debt-allocation-box');
            if (allocBoxSub && !allocBoxSub.classList.contains('hidden')) {
                settledInterestAmt = Math.max(0, round2(parseMoneyInput(document.getElementById('transfer-settle-interest')?.value)));
                settledFeesAmt = Math.max(0, round2(parseMoneyInput(document.getElementById('transfer-settle-fees')?.value)));
                settledFeesDesc = String(document.getElementById('transfer-settle-fees-desc')?.value || '').trim();
                hasUnifiedBuckets = Boolean(settledInterestAmt > 0 || settledFeesAmt > 0 || document.getElementById('transfer-settle-principal'));
                extraChargesAmt = round2(settledInterestAmt + settledFeesAmt);
            } else {
                extraChargesAmt = round2(parseMoneyInput(document.getElementById('transfer-extra-charges')?.value));
            }
            if (extraChargesAmt > 0) {
                if (extraChargesAmt >= finalAmount) { alert('Los intereses o cargos extra deben ser menores al monto total transferido.'); return; }
                txData.extraCharges = extraChargesAmt;
                txData.amount = round2(finalAmount - extraChargesAmt);
                if (instStatus === 'pending' && !(budgetedVal > 0)) {
                    txData.budgetedAmount = txData.amount;
                }
            }
            if (hasUnifiedBuckets) {
                txData.settlementBuckets = { principal: txData.amount, interest: settledInterestAmt, fees: settledFeesAmt, ...(settledFeesDesc ? { feesDesc: settledFeesDesc } : {}) };
            }

            const isToCxcTarget = Boolean(toAccount && String(toAccount).startsWith('CxC_'));

            // Diferido en cuotas para avances o préstamos de cupo/tarjeta hacia CxC_
            if ((accObj.category === 'credit_card' || accObj.debtType === 'revolving') && toAccount && String(toAccount) !== String(account)) {
                const inst = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
                const isZeroChecked = !!document.getElementById('trans-zero-interest')?.checked;
                const rate = isZeroChecked ? 0 : parseRateSafe(document.getElementById('trans-rate')?.value);
                const rateType = document.getElementById('trans-rate-type')?.value || 'monthly';

                if (isToCxcTarget) {
                    const fianzaType = document.getElementById('trans-fianza-type')?.value || 'pct';
                    const fianzaVal = fianzaType === 'pct'
                        ? parseRateSafe(document.getElementById('trans-fianza')?.value)
                        : parseMoneyInput(document.getElementById('trans-fianza')?.value);
                    const fianzaIva = !!document.getElementById('trans-fianza-iva')?.checked;
                    const fianzaAmt = typeof calculateFianzaAmount === 'function'
                        ? calculateFianzaAmount(txData.amount, fianzaVal, fianzaType, fianzaIva)
                        : 0;
                    if (fianzaAmt > 0) {
                        txData.basePurchaseAmount = txData.amount;
                        txData.fianzaAmount = fianzaAmt;
                        txData.fianzaRate = fianzaVal;
                        txData.fianzaType = fianzaType;
                        txData.fianzaHasIva = fianzaIva;
                        txData.amount = round2(txData.amount + fianzaAmt);
                        if (!txData.description.includes('(+Fianza')) {
                            txData.description = `${txData.description} (+Fianza ${formatCompact(fianzaAmt)})`;
                        }
                    }
                    txData.isBridgeCredit = true;
                    txData.cxcRepaymentMode = document.getElementById('tx-cxc-repay-mode')?.value || (convertedFullThirdParty ? 'direct_to_lender' : 'direct_to_lender');
                    txData.cxcWaiveInterest = Boolean(accObj.category === 'credit_card' && inst > 1 && !(isZeroChecked || rate === 0) && document.getElementById('tx-cxc-waive-interest')?.checked);
                    delete txData.isCardAdvance;
                } else {
                    txData.isCardAdvance = true;
                }

                if (typeof calculateAmortization === 'function') {
                    const amort = calculateAmortization(txData.amount, inst, rate, rateType, resolveAccAmortMethod(accObj));
                    const keptPaid = (preservedEditMeta && step === 0) ? Math.min(inst, Math.max(0, preservedEditMeta.paidInstallments || 0)) : 0;
                    const keptExtra = (preservedEditMeta && step === 0) ? Math.max(0, round2(preservedEditMeta.extraPrincipalPaid || 0)) : 0;
                    txData.installments = inst;
                    txData.rate = rate;
                    txData.rateType = rateType;
                    txData.zeroInterest = isZeroChecked || rate === 0;
                    txData.paidInstallments = keptPaid;
                    if (keptExtra > 0) txData.extraPrincipalPaid = keptExtra;
                    if (preservedEditMeta && step === 0 && preservedEditMeta.wasClosedByExtra && keptPaid >= inst) {
                        txData.wasClosedByExtra = true;
                    }
                    txData.monthlyQuota = amort.payment;
                    txData.totalWithInterest = amort.totalWithInterest;
                }
            } else if (isToCxcTarget && accObj.category === 'debt' && accObj.debtType !== 'revolving') {
                txData.isBridgeCredit = true;
                txData.cxcRepaymentMode = document.getElementById('tx-cxc-repay-mode')?.value || 'direct_to_lender';
            }

            if (isToCxcTarget && isLiabilityCategory(accObj.category) && !txData.cxcDueDate) {
                const cyc = typeof getCardActivePayCycle === 'function' ? getCardActivePayCycle(accObj, txDate) : null;
                let autoDueStr = cyc?.activePayDate ? toLocalIsoDateStr(cyc.activePayDate) : '';
                if (!autoDueStr && accObj.paymentDay) {
                    const pDay = Math.max(1, Math.min(31, parseInt(accObj.paymentDay, 10) || 30));
                    const maxD = new Date(txDate.getFullYear(), txDate.getMonth() + 1, 0).getDate();
                    let cand = new Date(txDate.getFullYear(), txDate.getMonth(), Math.min(pDay, maxD), 12, 0, 0);
                    if (cand < txDate) {
                        const maxN = new Date(txDate.getFullYear(), txDate.getMonth() + 2, 0).getDate();
                        cand = new Date(txDate.getFullYear(), txDate.getMonth() + 1, Math.min(pDay, maxN), 12, 0, 0);
                    }
                    autoDueStr = toLocalIsoDateStr(cand);
                }
                if (autoDueStr) {
                    txData.cxcDueDate = autoDueStr;
                    const cxcTargetAcc = financeData.customAccounts.find(a => String(a.id) === String(toAccount));
                    if (cxcTargetAcc && !cxcTargetAcc.cxcDueDate) cxcTargetAcc.cxcDueDate = autoDueStr;
                }
            }

            const netDebtPayment = txData.amount;
            const toAccObj = (typeof getAccountObj === 'function') ? getAccountObj(toAccount) : null;
            if (toAccObj && (toAccObj.category === 'credit_card' || toAccObj.debtType === 'revolving' || (toAccObj.category === 'debt' && getPendingRevolvingPurchases(toAccount).length > 0))) {
                const selectedChecks = Array.from(document.querySelectorAll('.transfer-alloc-check:checked'));
                const allPendBefore = toAccObj.category === 'credit_card'
                    ? (typeof getPendingCardPurchases === 'function' ? getPendingCardPurchases(toAccount, txDate) : [])
                    : (typeof getPendingRevolvingPurchases === 'function' ? getPendingRevolvingPurchases(toAccount, null, txDate) : []);
                const curMIdSub = typeof getMonthId === 'function' ? getMonthId(currentDate) : txData.monthId;
                const snapTargetM = txData.monthId > curMIdSub ? txData.monthId : curMIdSub;
                const preSnap = typeof computeBalancesUpTo === 'function'
                    ? computeBalancesUpTo(snapTargetM)
                    : { bals: (typeof currentBalances !== 'undefined' && currentBalances) ? currentBalances : {} };
                const preTransferBal = Math.max(0, round2(preSnap.bals?.[toAccount] || 0));
                const checkedQuotasSum = round2(selectedChecks.reduce((s, cb) => s + (parseFloat(cb.getAttribute('data-quota')) || 0), 0));
                const leavesZeroDebt = step === 0 && instStatus === 'closed' && allPendBefore.length > 0 && preTransferBal > 0.01 && netDebtPayment >= round2(preTransferBal - 0.5);
                const isRegularFinalInstallment = payMode === 'installments'
                    && selectedChecks.length === allPendBefore.length
                    && allPendBefore.every(p => p.remainingInstallments <= 1)
                    && netDebtPayment <= round2(checkedQuotasSum + 1);

                const unassignedRule = window.LumenCalc?.resolveCardUnassignedPaymentRule
                    ? window.LumenCalc.resolveCardUnassignedPaymentRule(toAccObj)
                    : (toAccObj?.unassignedPaymentRule === 'single_first' ? 'single_first' : 'fifo');
                const sortPendPriority = (arr) => [...arr].sort((a, b) => {
                    if (Boolean(a.isBridgeCredit) !== Boolean(b.isBridgeCredit)) return a.isBridgeCredit ? 1 : -1;
                    if (unassignedRule === 'single_first') {
                        const aSingle = (a.installments || 1) <= 1 ? 0 : 1;
                        const bSingle = (b.installments || 1) <= 1 ? 0 : 1;
                        if (aSingle !== bSingle) return aSingle - bSingle;
                    }
                    const aDue = a.isDueInActiveCycle !== false ? 0 : 1;
                    const bDue = b.isDueInActiveCycle !== false ? 0 : 1;
                    if (aDue !== bDue) return aDue - bDue;
                    return a.tx.id - b.tx.id;
                });

                if ((payMode === 'full_payoff' && allPendBefore.length > 0) || (leavesZeroDebt && !isRegularFinalInstallment)) {
                    txData.paymentMode = payMode === 'full_payoff' ? 'full_payoff' : 'extraordinary';
                    txData.extraStrategy = 'reduce_term';
                    const fullAllocs = allPendBefore.map(p => ({
                        kind: 'cc_tx',
                        txId: p.tx.id,
                        mode: 'extraordinary',
                        strategy: 'reduce_term',
                        amountApplied: round2(p.remCapital),
                        closeFullItem: true
                    }));
                    if (toAccObj.category === 'debt' && toAccObj.debtType !== 'revolving') {
                        const subCapSum = round2(allPendBefore.reduce((s, p) => s + round2(p.remCapital || 0), 0));
                        const remFixedCap = Math.max(0, round2(netDebtPayment - subCapSum));
                        if (remFixedCap > 0.01) {
                            fullAllocs.unshift({ kind: 'debt_quota', debtId: toAccObj.id, mode: 'extraordinary', strategy: 'reduce_term', amountApplied: remFixedCap });
                        }
                    }
                    txData.allocatedItems = fullAllocs;
                } else if (selectedChecks.length > 0) {
                    if (payMode === 'extraordinary') {
                        let pool = netDebtPayment;
                        const allocs = [];
                        const usedTxIds = new Set();
                        selectedChecks.forEach((cb) => {
                            if (pool <= 0) return;
                            const capMax = parseFloat(cb.getAttribute('data-cap')) || pool;
                            const applied = Math.min(capMax, pool);
                            if (applied > 0) {
                                allocs.push({ kind: 'cc_tx', txId: cb.value, mode: payMode, strategy: extraStrategy, amountApplied: round2(applied) });
                                usedTxIds.add(String(cb.value));
                                pool = round2(pool - applied);
                            }
                        });
                        if (pool > 0.01 && allPendBefore.length > usedTxIds.size) {
                            sortPendPriority(allPendBefore.filter(p => !usedTxIds.has(String(p.tx.id)))).forEach(p => {
                                if (pool <= 0.01) return;
                                const applied = Math.min(round2(p.remCapital || 0), pool);
                                if (applied > 0) {
                                    allocs.push({ kind: 'cc_tx', txId: p.tx.id, mode: payMode, strategy: extraStrategy, amountApplied: round2(applied) });
                                    pool = round2(pool - applied);
                                }
                            });
                        }
                        txData.allocatedItems = allocs;
                    } else {
                        const skipCardSideInt = Boolean(hasUnifiedBuckets && !String(account || '').startsWith('CxC_'));
                        const qStepTr = (String(account || '') === '__PAYROLL_DEDUCTION__' && parseFloat(document.getElementById('transfer-debt-allocation-box')?.dataset?.payrollQuoteStep || '1') === 0.5) ? 0.5 : 1;
                        txData.allocatedItems = selectedChecks
                            .filter(cb => {
                                if (step === 0) return true;
                                const refT = financeData.transactions.find(t => String(t.id) === String(cb.value));
                                if (!refT) return false;
                                const step0Applied = status === 'closed' ? 1 : 0;
                                const remBeforeSubmit = Math.max(1, parseInt(refT.installments, 10) || 1) - Math.max(0, (parseInt(refT.paidInstallments, 10) || 0) - step0Applied);
                                return remBeforeSubmit > step;
                            })
                            .map(cb => ({
                                kind: 'cc_tx', txId: cb.value, mode: payMode,
                                ...(qStepTr !== 1 ? { quoteStep: qStepTr } : {}),
                                amountApplied: parseFloat(cb.getAttribute(skipCardSideInt ? 'data-prin' : 'data-quota')) || 0,
                                ...(skipCardSideInt ? { skipInterestExpense: true } : {})
                            }));
                    }
                } else if (payMode === 'extraordinary' && allPendBefore.length > 0) {
                    let pool = netDebtPayment;
                    const allocs = [];
                    sortPendPriority(allPendBefore).forEach(p => {
                        if (pool <= 0.01) return;
                        const applied = Math.min(round2(p.remCapital || 0), pool);
                        if (applied > 0) { allocs.push({ kind: 'cc_tx', txId: p.tx.id, mode: 'extraordinary', strategy: extraStrategy, amountApplied: round2(applied) }); pool = round2(pool - applied); }
                    });
                    txData.allocatedItems = allocs;
                } else if (toAccObj.category === 'debt' && toAccObj.debtType !== 'revolving') {
                    const effDebtMode = payMode === 'full_payoff' ? 'extraordinary' : payMode;
                    const qStepDebt = (effDebtMode === 'installments' && String(account || '') === '__PAYROLL_DEDUCTION__' && parseFloat(document.getElementById('transfer-debt-allocation-box')?.dataset?.payrollQuoteStep || '1') === 0.5) ? 0.5 : 1;
                    txData.allocatedItems = [{ kind: 'debt_quota', debtId: toAccObj.id, mode: effDebtMode, strategy: extraStrategy, amountApplied: netDebtPayment, ...(qStepDebt !== 1 ? { quoteStep: qStepDebt } : {}) }];
                }
            } else if (toAccObj && toAccObj.category === 'debt') {
                const effDebtMode = payMode === 'full_payoff' ? 'extraordinary' : payMode;
                const qStepDebt = (effDebtMode === 'installments' && String(account || '') === '__PAYROLL_DEDUCTION__' && parseFloat(document.getElementById('transfer-debt-allocation-box')?.dataset?.payrollQuoteStep || '1') === 0.5) ? 0.5 : 1;
                txData.allocatedItems = [{ kind: 'debt_quota', debtId: toAccObj.id, mode: effDebtMode, strategy: extraStrategy, amountApplied: netDebtPayment, ...(qStepDebt !== 1 ? { quoteStep: qStepDebt } : {}) }];
            }
        }

        if (instStatus === 'closed') {
            if (type === 'transfer') {
                const netTransferAmt = txData.amount;
                if (accObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(accObj.id, -netTransferAmt);
                const toObj = (typeof getAccountObj === 'function') ? getAccountObj(toAccount) : null;
                if (toObj && toObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(toObj.id, netTransferAmt);

                const applyAdvanceFee = !!document.getElementById('tx-apply-tc-advance-fee')?.checked;
                const tcAdvanceFeeAmt = (accObj.category === 'credit_card' && accObj.hasAdvanceFee && toAccount && toAccount !== account && !String(toAccount).startsWith('CxC_') && applyAdvanceFee)
                    ? round2(accObj.advanceFee || 0)
                    : 0;

                if (tcAdvanceFeeAmt > 0) {
                    const feeCat = (financeData.categories?.expense || []).find(c => /cuotas|intereses|bancari|financiero/i.test(c.name));
                    const catName = feeCat ? feeCat.name : 'Cuotas / Intereses';
                    const destLabel = toObj ? stripLeadingEmoji(toObj.name) : 'otra cuenta';
                    financeData.transactions.push({
                        id: typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(txData.id + 333) : (txData.id + 333),
                        monthId: txData.monthId,
                        type: 'expense',
                        status: 'closed',
                        account: account,
                        category: catName,
                        subcategory: 'General',
                        description: `Comisión avance TC → ${destLabel}`,
                        amount: tcAdvanceFeeAmt,
                        date: txData.date,
                        isAdjustment: false,
                        isAdvanceFeeCharge: true,
                        installments: 1,
                        paidInstallments: 0,
                        zeroInterest: true,
                        linkedToTransfer: txData.id
                    });
                }

                if (extraChargesAmt > 0) {
                    const intCat = financeData.categories.expense.find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
                    const catNameFin = intCat ? intCat.name : 'Cuotas / Intereses';
                    const targetLabel = toObj ? stripLeadingEmoji(toObj.name) : 'Cr\u00E9dito';
                    const allocChildId = (off) => (typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(baseDateObj.getTime() + off) : (baseDateObj.getTime() + off + Math.floor(Math.random() * 400)));

                    if (hasUnifiedBuckets) {
                        if (settledInterestAmt > 0) {
                            financeData.transactions.push({
                                id: allocChildId(740),
                                monthId: txData.monthId,
                                type: 'expense',
                                status: 'closed',
                                account: account,
                                ...(toAccount ? { targetDebtId: toAccount } : {}),
                                category: catNameFin,
                                subcategory: 'General',
                                description: `Intereses (${targetLabel})`,
                                amount: settledInterestAmt,
                                date: txData.date,
                                isAdjustment: false,
                                isInterestCharge: true,
                                isUnifiedSettlementChild: true,
                                linkedToTransfer: txData.id
                            });
                        }
                        if (settledFeesAmt > 0) {
                            const cleanFeeMotivo = settledFeesDesc || 'Cargos / Fianza / Seguros';
                            financeData.transactions.push({
                                id: allocChildId(760),
                                monthId: txData.monthId,
                                type: 'expense',
                                status: 'closed',
                                account: account,
                                ...(toAccount ? { targetDebtId: toAccount } : {}),
                                category: catNameFin,
                                subcategory: 'General',
                                description: `${cleanFeeMotivo} (${targetLabel})`,
                                amount: settledFeesAmt,
                                date: txData.date,
                                isAdjustment: false,
                                isExtraFeeCharge: true,
                                isUnifiedSettlementChild: true,
                                linkedToTransfer: txData.id
                            });
                        }
                    } else {
                        financeData.transactions.push({
                            id: allocChildId(750),
                            monthId: txData.monthId,
                            type: 'expense',
                            status: 'closed',
                            account: account,
                            category: catNameFin,
                            subcategory: 'General',
                            description: `Cargos / Fianza / Intereses (${targetLabel})`,
                            amount: extraChargesAmt,
                            date: txData.date,
                            isAdjustment: false,
                            linkedToTransfer: txData.id
                        });
                    }
                }

                if (typeof window.applyTransferAllocatedItems === 'function') {
                    window.applyTransferAllocatedItems(txData, baseDateObj);
                }
            } else if (type === 'income' && accObj.category === 'pocket' && typeof adjustPocketBalance === 'function') {
                const isNewPaySav = Boolean(txData.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(txData.description || '')));
                if (isNewPaySav) {
                    adjustPocketBalance(accObj.id, finalAmount);
                } else {
                    const p = financeData.pockets.find(x => x.id === accObj.id);
                    if (p) p.yields = round2((p.yields || 0) + finalAmount);
                }
            } else if (type === 'expense' && accObj.category === 'pocket' && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(accObj.id, -finalAmount);
                if (step === 0 && typeof window.commitOmniExpenseSurchargeChild === 'function') {
                    window.commitOmniExpenseSurchargeChild(txData);
                }
            } else if (step === 0 && type === 'expense' && typeof window.commitOmniExpenseSurchargeChild === 'function') {
                window.commitOmniExpenseSurchargeChild(txData);
            } else if (step === 0 && type === 'income' && !txData.linkedLibranzas) {
                if (typeof window.applyOmniPayrollColillaOnSubmit === 'function' && !document.getElementById('tx-payroll-settlement-box')?.classList.contains('hidden')) {
                    window.applyOmniPayrollColillaOnSubmit(txData, txDate);
                    pendingOmniPayrollLibranza = null;
                } else {
                    if (!txData.payrollPeriod) {
                        if (/\(1Q\)|\b1ra?\s*quincena\b/i.test(txData.description || '')) txData.payrollPeriod = '1Q';
                        else if (/\(2Q\)|\b2da?\s*quincena\b/i.test(txData.description || '')) txData.payrollPeriod = '2Q';
                        else if (window._pendingOmniPayrollPrefill?.payrollPeriod) txData.payrollPeriod = window._pendingOmniPayrollPrefill.payrollPeriod;
                    }
                    if (pendingOmniPayrollLibranza && typeof applyPayrollLibranzas === 'function') {
                        txData.payrollPeriod = pendingOmniPayrollLibranza.periodVal || txData.payrollPeriod || 'M';
                        const appliedLib = applyPayrollLibranzas(txData.monthId, pendingOmniPayrollLibranza.periodVal, txDate, pendingOmniPayrollLibranza.isBiweekly);
                        if (appliedLib.length > 0) {
                            txData.linkedLibranzas = appliedLib.map(l => ({ txId: l.txId, intTxId: l.intTxId, feeTxId: l.feeTxId || null, debtId: l.debtId, targetTxId: l.targetTxId, pocketId: l.pocketId, pocketAmt: l.pocketAmt, quoteStep: l.quoteStep, principal: l.principal, interest: l.interest, extraFees: l.extraFees }));
                        }
                        pendingOmniPayrollLibranza = null;
                    }
                }
            }
        } else if (step === 0 && type === 'income') {
            if (typeof window.captureOmniPendingPayrollColilla === 'function' && !document.getElementById('tx-payroll-settlement-box')?.classList.contains('hidden')) {
                window.captureOmniPendingPayrollColilla(txData);
                pendingOmniPayrollLibranza = null;
            } else if (pendingOmniPayrollLibranza) {
                txData.pendingLibranzas = true;
                txData.payrollPeriod = pendingOmniPayrollLibranza.periodVal || 'M';
                txData.isBiweeklyPayroll = Boolean(pendingOmniPayrollLibranza.isBiweekly);
                pendingOmniPayrollLibranza = null;
            }
        }
        if (step === 0 && createdRoundUpTx) {
            createdRoundUpTx.parentId = txData.id;
        }
        if (step > 0 && createdSharedChildTxs.length > 0) {
            createdSharedChildTxs.forEach((tplChild, cIdx) => {
                financeData.transactions.push({
                    ...tplChild,
                    id: typeof window.allocUniqueTxId === 'function'
                        ? window.allocUniqueTxId(txDate.getTime() + 999 + step * 20 + cIdx)
                        : (txDate.getTime() + 999 + step * 20 + cIdx),
                    monthId: txData.monthId,
                    status: 'pending',
                    date: txData.date,
                    parentId: txData.id
                });
            });
        }
        if (step === 0 && createdSharedChildTxs.length > 0) {
            const cInst = txData.installments || 1;
            const cRate = txData.rate || 0;
            const cRateType = txData.rateType || 'monthly';
            const sharedRepayMode = document.getElementById('tx-cxc-repay-mode')?.value || (convertedFullThirdParty ? 'direct_to_lender' : 'via_me');
            const sharedWaiveInt = Boolean(accObj.category === 'credit_card' && cInst > 1 && cRate > 0 && document.getElementById('tx-cxc-waive-interest')?.checked);

            createdSharedChildTxs.forEach(childTx => {
                childTx.parentId = txData.id;
                if (instStatus === 'closed' && accObj.category === 'pocket' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(accObj.id, -round2(childTx.amount));
                }
                if (accObj.category === 'credit_card' || accObj.debtType === 'revolving') {
                    const cAmort = typeof calculateAmortization === 'function'
                        ? calculateAmortization(childTx.amount, cInst, cRate, cRateType, resolveAccAmortMethod(accObj))
                        : { payment: childTx.amount, totalWithInterest: childTx.amount };
                    childTx.isBridgeCredit = true;
                    childTx.cxcRepaymentMode = sharedRepayMode;
                    childTx.cxcWaiveInterest = sharedWaiveInt;
                    childTx.installments = cInst;
                    childTx.paidInstallments = 0;
                    childTx.rate = cRate;
                    childTx.rateType = cRateType;
                    childTx.zeroInterest = !!txData.zeroInterest;
                    childTx.monthlyQuota = cAmort.payment;
                    childTx.totalWithInterest = cAmort.totalWithInterest;
                    if (txData.cxcDueDate) {
                        childTx.cxcDueDate = txData.cxcDueDate;
                        const cxcAccRef = financeData.customAccounts.find(a => String(a.id) === String(childTx.toAccount));
                        if (cxcAccRef && !cxcAccRef.cxcDueDate) cxcAccRef.cxcDueDate = txData.cxcDueDate;
                    }
                }
            });
        }
        if (isRefundChecked && refundCatName) {
            txData.isRefund = true;
            txData.refundCategory = refundCatName;
            txData.refundSubcategory = refundSubName;
            const refTag = 'reembolso';
            if (!Array.isArray(txData.tags)) txData.tags = [];
            if (!txData.tags.includes(refTag)) txData.tags.push(refTag);
        }
        financeData.transactions.push(txData);
    }

    // --- AUTO-VINCULACIÓN BIDIRECCIONAL CON RECURRENTES Y PRESUPUESTO (GASTOS, INGRESOS Y 100% COMPARTIDOS) ---
    let tariffSyncPromptPayload = null;
    if (!editId && status === 'closed' && recCount === 1 && (type === 'expense' || type === 'income' || convertedFullThirdParty) && !(isRefundChecked && refundCatName)) {
        const effRecType = convertedFullThirdParty ? 'expense' : type;
        const rawSelParts = (document.getElementById('trans-category')?.value || '').split('::');
        const lookupCat = savedCategory || rawSelParts[0] || '';
        const lookupSub = savedSubcategory || rawSelParts[1] || 'General';
        const txMonthStr = typeof getMonthId === 'function' ? getMonthId(baseDateObj) : '';
        let matchedSub = null;

        if (pendingOmniSubscriptionId) {
            matchedSub = (financeData.subscriptions || []).find(s => String(s.id) === String(pendingOmniSubscriptionId) && s.status === 'active' && !s.isPatrimonialOnly) || null;
        }
        if (!matchedSub && lookupCat && lookupSub && lookupSub !== 'General' && typeof getRecurringLinkedToSubcat === 'function') {
            const candidates = getRecurringLinkedToSubcat(lookupCat, lookupSub, true, effRecType).filter(s => !s.isPatrimonialOnly);
            matchedSub = candidates.find(s => !isRecurringPaidInMonth(s, txMonthStr)) || candidates[0] || null;
        }
        if (!matchedSub && effRecType === 'expense' && typeof findMatchingSubscriptionForExpense === 'function') {
            matchedSub = findMatchingSubscriptionForExpense(description, null);
        }
        if (!matchedSub && effRecType === 'income') {
            const normDesc = typeof normalizeCategoryName === 'function' ? normalizeCategoryName(stripLeadingEmoji(description || '')) : String(description || '').toLowerCase();
            matchedSub = (financeData.subscriptions || []).find(s => {
                if (!s || s.status !== 'active' || s.type !== 'income' || s.isPatrimonialOnly) return false;
                if (isRecurringPaidInMonth(s, txMonthStr)) return false;
                const normName = typeof normalizeCategoryName === 'function' ? normalizeCategoryName(stripLeadingEmoji(s.name || '')) : String(s.name || '').toLowerCase();
                return normName.length >= 3 && normDesc.includes(normName);
            }) || null;
        }

        if (matchedSub) {
            const paidDateStr = document.getElementById('trans-date')?.value || baseDateObj.toLocaleDateString('en-CA');
            const prevBilling = matchedSub.nextBillingDate || paidDateStr;
            const createdTx = financeData.transactions[financeData.transactions.length - 1];
            if (createdTx) {
                createdTx.linkedSubscriptionId = matchedSub.id;
                createdTx.prevSubscriptionBillingDate = prevBilling;
                if (effRecType === 'expense') {
                    // Los pagos recurrentes fijos del hogar nunca contaminan un presupuesto aislado de Modo Viaje
                    createdTx.isTripIsolated = false;
                    delete createdTx.tripName;
                }
            }

            matchedSub.lastPaidMonthId = /^\d{4}-\d{2}/.test(prevBilling) ? prevBilling.slice(0, 7) : txMonthStr;
            if (typeof advanceSubscriptionNextDate === 'function') {
                advanceSubscriptionNextDate(matchedSub, paidDateStr);
            }

            const expectedCop = typeof getRecurringAmountInCOP === 'function'
                ? getRecurringAmountInCOP(matchedSub)
                : round2(matchedSub.amount || 0);
            const comparedAmt = convertedFullThirdParty ? amount : finalAmount;

            if (!matchedSub.isPayrollAuto && expectedCop > 0 && Math.abs(comparedAmt - expectedCop) >= 1 && (!matchedSub.currency || matchedSub.currency === 'COP')) {
                tariffSyncPromptPayload = {
                    subRef: matchedSub,
                    newAmt: comparedAmt,
                    oldAmt: expectedCop
                };
            }
        }
    }
    // --- VINCULACIÓN CON OBLIGACIONES ANUALES DE ACTIVOS FIJOS ---
    if (!editId && type === 'expense' && status === 'closed' && recCount === 1) {
        const savedTx = financeData.transactions[financeData.transactions.length - 1];
        let obCtx = window.pendingOmniAssetObligation || null;

        if (!obCtx && savedTx?.linkedSubscriptionId && Array.isArray(financeData.subscriptions)) {
            const subRef = financeData.subscriptions.find(s => String(s.id) === String(savedTx.linkedSubscriptionId));
            if (subRef?.linkedAssetId && subRef?.linkedObligationId) {
                obCtx = { assetId: subRef.linkedAssetId, obId: subRef.linkedObligationId, dueYear: baseDateObj.getFullYear() };
            }
        }

        if (obCtx && savedTx && Array.isArray(financeData.fixedAssets)) {
            const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(obCtx.assetId));
            const refOb = refAsset?.annualObligations?.find(o => String(o.id) === String(obCtx.obId));
            if (refAsset && refOb) {
                const paidYear = obCtx.dueYear || (/^\d{4}/.test(refOb.dueDate || '') ? parseInt(refOb.dueDate.slice(0, 4), 10) : baseDateObj.getFullYear());
                refOb.lastPaidYear = paidYear;
                refAsset.linkedExpenses = round2((refAsset.linkedExpenses || 0) + finalAmount);
                savedTx.linkedAssetId = refAsset.id;
                savedTx.linkedObligationId = refOb.id;
                savedTx.assetExpenseApplied = finalAmount;
                savedTx.assetObligationPaidYear = paidYear;
            }
        }
    }
    window.pendingOmniAssetObligation = null;
    pendingOmniSubscriptionId = null;
    document.getElementById('omni-recurring-prefill-box')?.classList.add('hidden');

    const prevPocketId = window.returnToPocketHistoryId;
    const prevExpCat = window.returnToExpenseCategoryDetail;
    const prevReturnSubs = Boolean(window.returnToSubscriptionsModal);
    window.returnToSubscriptionsModal = false;
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    if (typeof window.playLumenTxSound === 'function') window.playLumenTxSound(type);
    if (typeof viewDate !== 'undefined') viewDate = typeof toCycleViewDate === 'function' ? toCycleViewDate(baseDateObj, 0) : new Date(baseDateObj.getFullYear(), baseDateObj.getMonth(), 1);

    if (typeof forceCloseAllModals === 'function') forceCloseAllModals(); 
    if (typeof updateDashboard === 'function') updateDashboard();
    if (prevPocketId) {
        document.getElementById('pockets-modal')?.classList.remove('hidden');
        if (typeof openPocketHistoryModal === 'function') openPocketHistoryModal(prevPocketId);
    } else if (prevExpCat) {
        document.getElementById('expenses-modal')?.classList.remove('hidden');
        if (typeof renderExpensesBreakdown === 'function') renderExpensesBreakdown(getMonthId(viewDate));
        if (typeof window.openExpenseCategoryDetail === 'function') {
            window.openExpenseCategoryDetail(prevExpCat.catKey, getMonthId(viewDate), prevExpCat.accentColor);
        }
    } else if (prevReturnSubs) {
        document.getElementById('subscriptions-modal')?.classList.remove('hidden');
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
    }

    if (tariffSyncPromptPayload && typeof window.openBentoConfirmModal === 'function') {
        const { subRef, newAmt, oldAmt } = tariffSyncPromptPayload;
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const cleanName = esc(stripLeadingEmoji(subRef.name));
        const isIncSub = subRef.type === 'income';
        const hasLinkedSubcat = subRef.subcategory && subRef.subcategory !== 'General';
        setTimeout(() => {
            window.openBentoConfirmModal({
                title: isIncSub ? 'Cambio en ingreso recurrente' : 'Cambio en tarifa recurrente',
                subtitle: stripLeadingEmoji(subRef.name),
                message: `Registraste <b>${formatMoney(newAmt)}</b> para <b>${cleanName}</b> (valor anterior: ${formatMoney(oldAmt)}). ¿Deseas actualizar el recurrente${hasLinkedSubcat ? ` y sincronizar ${isIncSub ? 'la meta' : 'el límite'} de <b>${esc(subRef.subcategory)}</b> en Presupuesto` : ''}?`,
                confirmText: 'Sí, actualizar',
                cancelText: 'Fue solo este mes',
                danger: false,
                onConfirm: () => {
                    subRef.amount = newAmt;
                    if (hasLinkedSubcat && typeof syncRecurringToBudgetSubcat === 'function') {
                        subRef.reserveInBudget = true;
                        syncRecurringToBudgetSubcat(subRef, { createSubcatIfMissing: false });
                    }
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    updateDashboard();
                    if (typeof renderSubscriptionsView === 'function' && !document.getElementById('subscriptions-modal')?.classList.contains('hidden')) {
                        renderSubscriptionsView();
                    }
                }
            });
        }, 220);
    }
});

// --- PRE-LLENADO INTELIGENTE EN OMNIMODAL Y REVERSIÓN EN PAPELERA ---
const renderOmniRecurringPrefillSuggestion = () => {
    const catSelectEl = document.getElementById('trans-category');
    if (!catSelectEl) return;

    const rowAnchor = catSelectEl.closest('.form-row') || catSelectEl.closest('.form-group') || catSelectEl.parentElement;
    let box = document.getElementById('omni-recurring-prefill-box');
    if (!box) {
        box = document.createElement('div');
        box.id = 'omni-recurring-prefill-box';
        box.className = 'hidden';
        box.style.cssText = 'grid-column:1 / -1; width:100%; box-sizing:border-box; margin:2px 0 10px 0; padding:10px 12px; border-radius:12px; background:var(--accent-soft); border:1px solid color-mix(in srgb, var(--accent) 30%, transparent); display:flex; align-items:center; justify-content:space-between; gap:10px; font-size:0.7188rem;';
        if (rowAnchor) rowAnchor.insertAdjacentElement('afterend', box);

        box.addEventListener('click', (ev) => {
            const btn = ev.target.closest('[data-apply-rec-id]');
            if (!btn) return;
            const recId = btn.getAttribute('data-apply-rec-id');
            const rec = (financeData.subscriptions || []).find(s => String(s.id) === String(recId));
            if (!rec) return;
            pendingOmniSubscriptionId = rec.id;
            const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(rec) : round2(rec.amount);
            const amtInp = document.getElementById('amount');
            if (amtInp) {
                amtInp.value = formatNumberInput(amtCop);
                amtInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
            const descInp = document.getElementById('description');
            if (descInp && !descInp.value.trim()) {
                const prefix = rec.isPayrollAuto ? '' : (rec.type === 'income' ? 'Ingreso recurrente: ' : 'Recurrente: ');
                descInp.value = `${prefix}${stripLeadingEmoji(rec.name)}`;
                descInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
            const merchInp = document.getElementById('trans-merchant');
            if (merchInp && rec.merchant && !merchInp.value.trim()) {
                merchInp.value = typeof sanitizeMerchantName === 'function' ? sanitizeMerchantName(rec.merchant) : String(rec.merchant).trim();
                merchInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
            const tagsInp = document.getElementById('trans-tags');
            if (tagsInp && Array.isArray(rec.tags) && rec.tags.length > 0) {
                const curTags = typeof extractTransactionTags === 'function' ? extractTransactionTags(tagsInp.value, '') : [];
                const mergedTags = Array.from(new Set([...curTags, ...rec.tags.map(t => String(t).replace(/^#+/, '').trim().toLowerCase()).filter(Boolean)]));
                tagsInp.value = mergedTags.map(t => `#${t}`).join(' ');
                tagsInp.dispatchEvent(new Event('input', { bubbles: true }));
            }
            const accSel = document.getElementById('account');
            if (accSel && rec.accountId && Array.from(accSel.options).some(o => o.value === rec.accountId)) {
                accSel.value = rec.accountId;
                accSel.dispatchEvent(new Event('change', { bubbles: true }));
            }
            box.classList.add('hidden');
        });
    } else if (rowAnchor && box.previousElementSibling !== rowAnchor) {
        rowAnchor.insertAdjacentElement('afterend', box);
    }

    box.setAttribute('data-min-mode', 'intermediate');
    const allowRecPrefill = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('recurring');
    const editVal = document.getElementById('edit-id')?.value || '';
    const txType = document.getElementById('type')?.value || 'expense';
    if (!allowRecPrefill || editVal || (txType !== 'expense' && txType !== 'income') || typeof getRecurringLinkedToSubcat !== 'function') {
        box.classList.add('hidden');
        return;
    }

    const [selCat, selSub] = String(catSelectEl.value || '').split('::');
    if (!selCat || !selSub) {
        box.classList.add('hidden');
        return;
    }

    const dateVal = document.getElementById('trans-date')?.value;
    const refMonth = dateVal ? getMonthId(new Date(dateVal + 'T12:00:00')) : getMonthId(currentDate);
    let pendingRec = null;

    const normRecProbe = (str) => (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(String(str || '')) : String(str || ''))
        .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const typedDescNorm = normRecProbe(document.getElementById('description')?.value || '');
    const isAutoPredictedCat = Boolean(window._txCatWasAutoPredicted && !window._txUserLockedCategory);
    const matchesRecText = (recObj) => {
        if (!recObj || !typedDescNorm) return false;
        const rName = normRecProbe(recObj.name || '');
        const rMerch = normRecProbe(recObj.merchant || '');
        return Boolean((rName && (rName.includes(typedDescNorm) || typedDescNorm.includes(rName))) || (rMerch && (rMerch.includes(typedDescNorm) || typedDescNorm.includes(rMerch))));
    };

    if (selSub !== 'General') {
        const cand = getRecurringLinkedToSubcat(selCat, selSub, true, txType)
            .filter(s => !s.isPatrimonialOnly)
            .find(s => !isRecurringPaidInMonth(s, refMonth)) || null;
        if (cand && !(typedDescNorm.length >= 3 && isAutoPredictedCat && !matchesRecText(cand))) {
            pendingRec = cand;
        }
    } else {
        const genCandidates = (financeData.subscriptions || []).filter(s =>
            s && s.status === 'active' && !s.isPatrimonialOnly &&
            (s.type === 'income' ? 'income' : 'expense') === txType &&
            String(s.category || '').split('::')[0] === selCat &&
            (s.subcategory || 'General') === 'General' &&
            !isRecurringPaidInMonth(s, refMonth)
        );
        if (genCandidates.length === 1) {
            const onlyGen = genCandidates[0];
            if ((!isAutoPredictedCat && (!typedDescNorm || matchesRecText(onlyGen))) || (typedDescNorm.length >= 3 && matchesRecText(onlyGen))) {
                pendingRec = onlyGen;
            }
        }
    }

    if (!pendingRec) {
        box.classList.add('hidden');
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const isIncRec = txType === 'income';
    const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(pendingRec) : round2(pendingRec.amount);
    box.innerHTML = `
        <div style="min-width:0; flex:1; color:var(--text-main); line-height:1.35;">
            <strong style="display:block; color:${isIncRec ? 'var(--positive)' : 'var(--accent)'}; font-size:0.7188rem;">${isIncRec ? 'Ingreso recurrente pendiente' : 'Pago recurrente pendiente'}</strong>
            <span style="display:block; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(stripLeadingEmoji(pendingRec.name))} - <b class="privacy-sensitive">${formatMoney(amtCop)}</b></span>
        </div>
        <button type="button" data-apply-rec-id="${escA(pendingRec.id)}" class="mini-action-btn" style="color:var(--accent); background:var(--card-bg); border:1px solid color-mix(in srgb, var(--accent) 32%, var(--border-color)); padding:6px 11px; border-radius:9px; font-weight:800; flex-shrink:0;">Autocompletar</button>
    `;
    box.classList.remove('hidden');
};

['trans-category', 'type', 'trans-date'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', renderOmniRecurringPrefillSuggestion);
});
document.addEventListener('lumen:tx-modal-open', renderOmniRecurringPrefillSuggestion);

// Reconciliacion automatica si el usuario envia un pago recurrente a la Papelera o lo restaura (idempotente con Splits)
const reconcileRecurringTrashState = () => {
    if (!Array.isArray(financeData?.transactions)) return;
    let changed = false;
    /* === FIX R91: BIWEEKLY PAYROLL COLILLA & POCKET PRINCIPAL === */
    financeData.transactions.forEach(tx => {
        if (tx && !tx.isDeleted && tx.type === 'income' && !tx.isPayrollSavingsDeposit && typeof stripLeadingEmoji === 'function') {
            if (/^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(tx.description || '').trim()) && typeof getAccountObj === 'function' && getAccountObj(tx.account)?.category === 'pocket') {
                tx.isPayrollSavingsDeposit = true;
                changed = true;
            }
        }
    });
    financeData.transactions.forEach(tx => {
        if (tx && !tx.isAdjustment && !tx.convertedFromAdjustment && typeof stripLeadingEmoji === 'function') {
            const cleanD = stripLeadingEmoji(tx.description || '').trim();
            if (/^Saldo Consolidado Cierre \d{4}$/.test(cleanD) || (cleanD === 'Ajuste / Reconciliación' && !tx.category)) {
                tx.isAdjustment = true;
                changed = true;
            }
        }
        if (!Array.isArray(financeData?.subscriptions) || !tx?.linkedSubscriptionId) return;
        const sub = financeData.subscriptions.find(s => String(s.id) === String(tx.linkedSubscriptionId));
        if (!sub) return;

        const txMId = typeof getTxMonthId === 'function' ? getTxMonthId(tx) : tx.monthId;

        if (tx.isDeleted && !tx._recReverted) {
            const stillCoveredBySibling = financeData.transactions.some(other =>
                !other.isDeleted && other.id !== tx.id &&
                String(other.linkedSubscriptionId || '') === String(sub.id) &&
                (typeof getTxMonthId === 'function' ? getTxMonthId(other) : other.monthId) === txMId
            );
            if (!stillCoveredBySibling) {
                if (tx.prevSubscriptionBillingDate) {
                    sub.nextBillingDate = tx.prevSubscriptionBillingDate;
                } else if (typeof revertRecurringNextDate === 'function') {
                    revertRecurringNextDate(sub);
                }
                if (sub.lastPaidMonthId === txMId) sub.lastPaidMonthId = '';
            }
            if (tx.isCesantiasFundDeposit && tx.toAccount && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(tx.toAccount, -round2(tx.amount || 0));
            }
            tx._recReverted = true;
            changed = true;
        } else if (!tx.isDeleted && tx._recReverted) {
            const needsAdvance = sub.lastPaidMonthId !== txMId && (!tx.prevSubscriptionBillingDate || sub.nextBillingDate === tx.prevSubscriptionBillingDate);
            if (needsAdvance && typeof advanceSubscriptionNextDate === 'function') {
                advanceSubscriptionNextDate(sub, tx.prevSubscriptionBillingDate || sub.nextBillingDate);
                sub.lastPaidMonthId = txMId || '';
            }
            if (tx.isCesantiasFundDeposit && tx.toAccount && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(tx.toAccount, round2(tx.amount || 0));
            }
            tx._recReverted = false;
            changed = true;
        }
    });

if (Array.isArray(financeData?.fixedAssets)) {
        financeData.transactions.forEach(tx => {
            if (!tx.linkedAssetId || !tx.linkedObligationId) return;
            const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(tx.linkedAssetId));
            const refOb = refAsset?.annualObligations?.find(o => String(o.id) === String(tx.linkedObligationId));
            if (!refAsset || !refOb) return;
            const appliedAmt = round2(tx.assetExpenseApplied || tx.amount || 0);

            if (tx.isDeleted && !tx._assetObReverted) {
                refAsset.linkedExpenses = Math.max(0, round2((refAsset.linkedExpenses || 0) - appliedAmt));
                if (Number(refOb.lastPaidYear) === Number(tx.assetObligationPaidYear)) {
                    refOb.lastPaidYear = null;
                }
                tx._assetObReverted = true;
                changed = true;
            } else if (!tx.isDeleted && tx._assetObReverted) {
                refAsset.linkedExpenses = round2((refAsset.linkedExpenses || 0) + appliedAmt);
                if (tx.assetObligationPaidYear) refOb.lastPaidYear = tx.assetObligationPaidYear;
                tx._assetObReverted = false;
                changed = true;
            }
        });
    }

    if (Array.isArray(financeData?.customAccounts)) {
        financeData.customAccounts.forEach(acc => {
            if (acc && String(acc.id).startsWith('CxC_') && (acc.excludeFromLiquidity !== true || acc.isLiquid !== false)) {
                acc.excludeFromLiquidity = true;
                acc.isLiquid = false;
                changed = true;
            }
        });

        financeData.transactions.forEach(tx => {
            if (!tx?.prevCxcDueDate) return;
            const cxcId = String(tx.account || '').startsWith('CxC_')
                ? tx.account
                : (String(tx.toAccount || '').startsWith('CxC_') ? tx.toAccount : '');
            if (!cxcId) return;
            const cxcAcc = financeData.customAccounts.find(a => String(a.id) === String(cxcId));
            if (!cxcAcc) return;

            if (tx.isDeleted && !tx._cxcDueReverted) {
                if (!cxcAcc.cxcDueDate) cxcAcc.cxcDueDate = tx.prevCxcDueDate;
                tx._cxcDueReverted = true;
                changed = true;
            } else if (!tx.isDeleted && tx._cxcDueReverted) {
                if (cxcAcc.cxcDueDate === tx.prevCxcDueDate) cxcAcc.cxcDueDate = '';
                tx._cxcDueReverted = false;
                changed = true;
            }
        });

        // Si un cobro manual por transferencia dejó en $0 una cuenta CxC_ que tenía fecha acordada, archivarla con reversibilidad
        const cxcWithDue = financeData.customAccounts.filter(a => a && String(a.id).startsWith('CxC_') && a.cxcDueDate);
        if (cxcWithDue.length > 0 && typeof computeBalancesUpTo === 'function') {
            const fullSnap = computeBalancesUpTo('9999-12');
            cxcWithDue.forEach(acc => {
                if (round2(fullSnap.bals[acc.id] || 0) > 0.01) return;
                const reductions = financeData.transactions
                    .filter(t => !t.isDeleted && isTxClosed(t) && String(t.account) === String(acc.id) && (t.type === 'transfer' || t.type === 'expense'))
                    .sort((a, b) => Number(b.id) - Number(a.id));
                if (reductions.length > 0) {
                    if (!reductions[0].prevCxcDueDate) reductions[0].prevCxcDueDate = acc.cxcDueDate;
                    reductions[0]._cxcDueReverted = false;
                    acc.cxcDueDate = '';
                    changed = true;
                }
            });
        }
    }

    if (typeof syncCxcRealizedIncomes === 'function' && syncCxcRealizedIncomes()) {
        changed = true;
    }

    if (changed) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
};

const syncAgileBudgetDashboardPreview = () => {
    if (window.LumenSecurity?.isVaultLocked?.() || typeof computeGlobalExpenseBudgetSummary !== 'function') return;
    const summary = computeGlobalExpenseBudgetSummary(getMonthId(viewDate));
    if (!summary || summary.status !== 'ready' || (!summary.isGlobalMode && !summary.deductPending)) return;

    const previewCard = document.querySelector('[data-widget-id="budget-preview"]');
    if (!previewCard) return;

    const barFill = previewCard.querySelector('.pace-bar-fill, .tc-mini-bar-fill');
    if (barFill) {
        barFill.style.width = `${summary.pct}%`;
        barFill.style.backgroundColor = summary.pct > 90 ? 'var(--negative)' : (summary.pct > 75 ? '#f59e0b' : 'var(--positive)');
    }

    const badgeEl = previewCard.querySelector('.widget-badge');
    if (badgeEl && summary.effectiveLimit > 0) {
        const roundedPct = Math.round(summary.rawPct);
        badgeEl.textContent = summary.isGlobalMode ? `Global · ${roundedPct}%` : `${roundedPct}%`;
        badgeEl.classList.remove('good', 'warn', 'danger', 'neutral');
        badgeEl.classList.add(roundedPct > 95 ? 'danger' : (roundedPct > 78 ? 'warn' : 'good'));
    }
};

const applyMacroGroupingToTxCategorySelect = () => {
    if (window.LumenSecurity?.isVaultLocked?.() || typeof getBudgetAgilePrefs !== 'function' || typeof resolveCategoryMacroGroup !== 'function') return;
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('budget_subcategories')) return;
    const prefs = getBudgetAgilePrefs();
    if (!prefs.groupBudgetByMacro) return;

    const catSelect = document.getElementById('trans-category');
    const curType = document.getElementById('type')?.value || 'expense';
    if (!catSelect || curType === 'transfer') return;

    const prevVal = catSelect.value;
    const list = [...(financeData?.categories?.[curType] || [])]
        .filter(c => c && !c.isArchived)
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
    if (list.length === 0) return;

    const buckets = new Map();
    list.forEach(cat => {
        const grp = resolveCategoryMacroGroup(cat, curType);
        if (!buckets.has(grp.id)) buckets.set(grp.id, { grp, cats: [] });
        buckets.get(grp.id).cats.push(cat);
    });

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const sortedGroups = Array.from(buckets.values()).sort((a, b) => a.grp.order - b.grp.order);

    let html = `<option value="">Seleccionar categoría...</option>`;
    sortedGroups.forEach(({ grp, cats }) => {
        html += `<optgroup label="${escA(grp.label)}">`;
        cats.forEach(cat => {
            const labelCat = esc(cleanCatName(cat.name));
            const rawCatAttr = escA(cat.name);
            const activeSubs = Array.isArray(cat.subcategories)
                ? [...cat.subcategories].filter(s => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
                : [];
            html += `<option value="${rawCatAttr}::General">${labelCat}${activeSubs.length > 0 ? ' (General)' : ''}</option>`;
            activeSubs.forEach(sub => {
                html += `<option value="${rawCatAttr}::${escA(sub.name)}">${labelCat} › ${esc(cleanCatName(sub.name))}</option>`;
            });
        });
        html += `</optgroup>`;
    });

    catSelect.innerHTML = html;
    if (prevVal && Array.from(catSelect.options).some(o => o.value === prevVal)) {
        catSelect.value = prevVal;
    }
};

document.addEventListener('lumen:tx-modal-open', () => {
    if (!document.getElementById('edit-id')?.value) {
        document.getElementById('tx-adjustment-convert-banner')?.remove();
    }
    setTimeout(applyMacroGroupingToTxCategorySelect, 0);
});
document.getElementById('type')?.addEventListener('change', () => {
    setTimeout(applyMacroGroupingToTxCategorySelect, 0);
});

let _postSaveToastTimer = null;
let _pendingPostSaveCtx = null;
let _txWaveSettleTimer = null;
let _txWaveAutoTimer = null;
let _txWaveCloseTimer = null;
let _lastTxSubmitCoords = null;

const clearPostSaveBalanceToast = () => {
    if (_postSaveToastTimer) {
        clearTimeout(_postSaveToastTimer);
        _postSaveToastTimer = null;
    }
    document.getElementById('post-save-balance-toast')?.remove();
};

const showPostSaveBalanceToast = (snapInfo) => {
    if (!snapInfo || !snapInfo.ok || window.LumenSecurity?.isVaultLocked?.()) return;
    clearPostSaveBalanceToast();
};

const syncTxModalSemanticMode = () => {
    const txModal = document.getElementById('transaction-modal');
    if (!txModal) return;
    const rawType = document.getElementById('type')?.value || 'expense';
    const cleanType = (rawType === 'income' || rawType === 'transfer') ? rawType : 'expense';
    txModal.setAttribute('data-tx-mode', cleanType);
};

document.addEventListener('lumen:tx-modal-open', syncTxModalSemanticMode);
document.getElementById('type')?.addEventListener('change', syncTxModalSemanticMode);
document.addEventListener('click', (ev) => {
    if (ev.target?.closest?.('.tx-type-btn')) {
        requestAnimationFrame(syncTxModalSemanticMode);
    }
});

// Capturar coordenadas exactas del toque en Guardar y activar micro-pulso en calculadora
document.addEventListener('pointerdown', (ev) => {
    const subBtn = ev.target?.closest?.('#transaction-form button[type="submit"]');
    if (subBtn) {
        const r = subBtn.getBoundingClientRect();
        _lastTxSubmitCoords = {
            x: Math.round(ev.clientX || (r.left + r.width / 2)),
            y: Math.round(ev.clientY || (r.top + r.height / 2)),
            at: Date.now()
        };
    }
}, true);

document.addEventListener('click', (ev) => {
    const calcBtn = ev.target?.closest?.('#tx-calculator-panel [data-calc], .tx-calc-quick-pill');
    if (!calcBtn) return;
    if (
        document.body?.classList.contains('no-animations') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    ) {
        return;
    }
    const key = calcBtn.getAttribute('data-calc') || 'OK';
    const targetEl = (key === 'OK' || calcBtn.classList.contains('tx-calc-quick-pill'))
        ? (document.getElementById('amount') || document.getElementById('calc-result'))
        : document.getElementById('calc-result');
    if (!targetEl) return;
    targetEl.classList.remove('is-calc-pulse');
    void targetEl.offsetWidth;
    targetEl.classList.add('is-calc-pulse');
});

const clearTxWaveTimers = () => {
    if (_txWaveSettleTimer) { clearTimeout(_txWaveSettleTimer); _txWaveSettleTimer = null; }
    if (_txWaveAutoTimer) { clearTimeout(_txWaveAutoTimer); _txWaveAutoTimer = null; }
    if (_txWaveCloseTimer) { clearTimeout(_txWaveCloseTimer); _txWaveCloseTimer = null; }
};

const dismissTxConfirmWave = (immediate = false) => {
    clearTxWaveTimers();
    const waveEl = document.getElementById('tx-confirm-wave');
    if (!waveEl) return;

    const finalizeHide = () => {
        waveEl.classList.add('hidden');
        waveEl.classList.remove('is-active', 'is-settled', 'is-closing');
        waveEl.setAttribute('aria-hidden', 'true');
        const amtEl = waveEl.querySelector('#tx-wave-amount');
        const subEl = waveEl.querySelector('#tx-wave-sub');
        const pillEl = waveEl.querySelector('#tx-wave-balance-pill');
        if (amtEl) amtEl.textContent = '';
        if (subEl) subEl.textContent = '';
        if (pillEl) {
            pillEl.textContent = '';
            pillEl.classList.add('hidden');
        }
    };

    const reducedMotion = Boolean(
        immediate ||
        document.body?.classList.contains('no-animations') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );

    if (reducedMotion || waveEl.classList.contains('hidden')) {
        finalizeHide();
        return;
    }

    const animScale = typeof window.getLumenAnimScale === 'function' ? window.getLumenAnimScale() : 1;
    const closeDelayMs = Math.max(80, Math.round(185 * (animScale || 1)));
    waveEl.classList.add('is-closing');
    _txWaveCloseTimer = setTimeout(finalizeHide, closeDelayMs);
};
window.dismissTxConfirmWave = dismissTxConfirmWave;

const ensureTxConfirmWaveDom = () => {
    let waveEl = document.getElementById('tx-confirm-wave');
    if (waveEl && waveEl.dataset.semanticV2 === '1') return waveEl;
    if (waveEl) waveEl.remove();

    waveEl = document.createElement('div');
    waveEl.id = 'tx-confirm-wave';
    waveEl.dataset.semanticV2 = '1';
    waveEl.className = 'tx-confirm-wave hidden';
    waveEl.setAttribute('role', 'status');
    waveEl.setAttribute('aria-live', 'polite');
    waveEl.setAttribute('aria-hidden', 'true');

    const loopPath = 'M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z';
    waveEl.innerHTML = `
        <span id="tx-wave-circle" class="tx-wave-circle" aria-hidden="true"></span>
        <svg class="tx-wave-watermark" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="${loopPath}" stroke="currentColor" stroke-width="11.5" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <div class="tx-wave-top-brand" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="${loopPath}" stroke="#FFFFFF" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
        </div>
        <div class="tx-wave-center">
            <div id="tx-wave-badge" class="tx-wave-badge" aria-hidden="true"></div>
            <strong id="tx-wave-amount" class="tx-wave-amount privacy-sensitive"></strong>
            <span id="tx-wave-sub" class="tx-wave-sub"></span>
            <div id="tx-wave-balance-pill" class="tx-wave-balance-pill privacy-sensitive hidden"></div>
        </div>
        <span class="tx-wave-dismiss-hint">Toca en cualquier lugar para volver</span>
    `;

    waveEl.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        dismissTxConfirmWave(false);
    });

    document.body.appendChild(waveEl);
    return waveEl;
};

document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
        const waveEl = document.getElementById('tx-confirm-wave');
        if (waveEl && !waveEl.classList.contains('hidden')) {
            dismissTxConfirmWave(false);
        }
    }
});

window.addEventListener('lumen:vault-locked', () => {
    _pendingPostSaveCtx = null;
    _lastTxSubmitCoords = null;
    dismissTxConfirmWave(true);
});

const resolveCleanEntityName = (entityId) => {
    if (!entityId) return '';
    const cleanFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
    if (String(entityId) === '__PAYROLL_DEDUCTION__') {
        return 'Descuento de N\u00F3mina';
    }
    if (String(entityId) === 'CxC_Gastos_Acompanante') {
        return cleanFn(financeData?.tripMode?.companionName || 'Acompañante').trim();
    }
    const pck = (financeData?.pockets || []).find((p) => p && String(p.id) === String(entityId));
    if (pck) return cleanFn(pck.name || 'Bolsillo').trim();
    const acc = (financeData?.customAccounts || []).find((a) => a && String(a.id) === String(entityId));
    if (acc) return cleanFn(acc.name || 'Cuenta').trim();
    if (typeof getAccountObj === 'function') {
        const obj = getAccountObj(entityId);
        if (obj?.name) return cleanFn(obj.name).trim();
    }
    return cleanFn(String(entityId)).trim();
};

const triggerTxConfirmWave = (opts = {}) => {
    if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList.contains('app-locked')) return;
    clearPostSaveBalanceToast();
    clearTxWaveTimers();

    const configuredDurationMs = typeof window.getTxConfirmWaveDurationMs === 'function'
        ? window.getTxConfirmWaveDurationMs()
        : 1850;
    if (configuredDurationMs === 0 && !opts.isPreview) {
        const subTxt = String(opts.subtitle || 'Movimiento guardado').trim();
        const balTxt = String(opts.balanceText || '').trim();
        window.showLumenToast?.(balTxt ? `${subTxt} · ${balTxt}` : subTxt, 'success', 2000);
        return;
    }

    // Evitar que el clon fantasma de cierre de iOS parpadee debajo de la onda
    document.getElementById('tx-morph-close-ghost')?.remove();
    requestAnimationFrame(() => document.getElementById('tx-morph-close-ghost')?.remove());

    const waveType = (opts.txType === 'income' || opts.txType === 'transfer') ? opts.txType : 'expense';
    const privOn = Boolean(isPrivacyMode || localStorage.getItem('myFinancesPrivacyMode') === 'true');
    const cleanAmount = Math.max(0, typeof round2 === 'function' ? round2(Number(opts.amount) || 0) : (Number(opts.amount) || 0));
    const formattedMoney = privOn ? '$ ****' : formatMoney(cleanAmount);
    const signPrefix = waveType === 'expense' ? '-' : (waveType === 'income' ? '+' : '');
    const amountDisplay = `${signPrefix}${formattedMoney}`;

    const waveEl = ensureTxConfirmWaveDom();
    const badgeEl = waveEl.querySelector('#tx-wave-badge');
    const amountEl = waveEl.querySelector('#tx-wave-amount');
    const subEl = waveEl.querySelector('#tx-wave-sub');
    const pillEl = waveEl.querySelector('#tx-wave-balance-pill');

    if (badgeEl) {
        badgeEl.innerHTML = waveType === 'transfer'
            ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9h14l-3.5-3.5"/><path d="M19 15H5l3.5 3.5"/></svg>'
            : '<svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    }
    if (amountEl) amountEl.textContent = amountDisplay;
    if (subEl) subEl.textContent = String(opts.subtitle || 'Movimiento guardado');

    if (pillEl) {
        const balanceLine = String(opts.balanceText || '').trim();
        pillEl.textContent = '';
        if (balanceLine) {
            const sepIdx = balanceLine.indexOf(' · ');
            const labelPart = sepIdx > 0 ? balanceLine.slice(0, sepIdx).trim() : '';
            const valPart = sepIdx > 0 ? balanceLine.slice(sepIdx + 3).trim() : '';
            if (labelPart && valPart && /[$*]|\d/.test(valPart)) {
                const lblSpan = document.createElement('span');
                lblSpan.className = 'tx-wave-balance-label';
                lblSpan.textContent = labelPart;
                const valSpan = document.createElement('span');
                valSpan.className = 'tx-wave-balance-val';
                valSpan.textContent = valPart;
                pillEl.appendChild(lblSpan);
                pillEl.appendChild(valSpan);
            } else {
                pillEl.textContent = balanceLine;
            }
            pillEl.classList.remove('hidden');
        } else {
            pillEl.classList.add('hidden');
        }
    }

    const waveTopColors = {
        expense: '#9F1239',
        income: '#065F46',
        transfer: '#012474'
    };
    const restoreWaveStatusBar = () => {
        document.documentElement.style.backgroundColor = '';
        document.body.style.backgroundColor = '';
        if (typeof window.syncSystemStatusBarColor === 'function') {
            window.syncSystemStatusBarColor();
        } else {
            document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#F1F5F9');
        }
    };
    if (!waveEl.dataset.statusBarSyncBound) {
        waveEl.dataset.statusBarSyncBound = '1';
        new MutationObserver(() => {
            if (waveEl.classList.contains('hidden') || waveEl.classList.contains('is-closing')) {
                restoreWaveStatusBar();
            }
        }).observe(waveEl, { attributes: true, attributeFilter: ['class'] });
    }

    const topHex = waveTopColors[waveType] || '#065F46';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', topHex);
    document.documentElement.style.backgroundColor = topHex;
    document.body.style.backgroundColor = topHex;

    const originX = Number.isFinite(opts.originX) ? opts.originX : Math.round(window.innerWidth / 2);
    const originY = Number.isFinite(opts.originY) ? opts.originY : Math.round(window.innerHeight * 0.86);
    waveEl.style.setProperty('--tx-wave-x', `${originX}px`);
    waveEl.style.setProperty('--tx-wave-y', `${originY}px`);
    waveEl.setAttribute('data-wave-type', waveType);
    waveEl.setAttribute('aria-hidden', 'false');

    const reducedMotion = Boolean(
        document.body?.classList.contains('no-animations') ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );

    const animScale = typeof window.getLumenAnimScale === 'function' ? window.getLumenAnimScale() : 1;
    const settleDelayMs = Math.max(120, Math.min(Math.round(320 * (animScale || 1)), Math.max(220, configuredDurationMs - 250)));

    waveEl.classList.remove('hidden', 'is-active', 'is-settled', 'is-closing');
    if (reducedMotion) {
        waveEl.classList.add('is-settled', 'is-active');
    } else {
        void waveEl.offsetWidth;
        waveEl.classList.add('is-active');
        _txWaveSettleTimer = setTimeout(() => {
            waveEl.classList.add('is-settled');
        }, settleDelayMs);
    }

    try {
        if (window.Capacitor?.Plugins?.Haptics?.impact) {
            window.Capacitor.Plugins.Haptics.impact({ style: 'LIGHT' }).catch(() => {});
        } else if (typeof navigator.vibrate === 'function') {
            navigator.vibrate(12);
        }
    } catch (_) {}

    _txWaveAutoTimer = setTimeout(() => {
        dismissTxConfirmWave(false);
    }, configuredDurationMs);
};
window.triggerTxConfirmWave = triggerTxConfirmWave;

document.addEventListener('submit', (e) => {
    if (!e.target || e.target.id !== 'transaction-form') return;
    const editId = document.getElementById('edit-id')?.value || '';
    const oldTx = editId ? (financeData.transactions || []).find((t) => String(t.id) === String(editId)) : null;

    let originX = Math.round(window.innerWidth / 2);
    let originY = Math.round(window.innerHeight * 0.86);
    const submitBtn = e.submitter || document.querySelector('#transaction-form button[type="submit"]');
    if (_lastTxSubmitCoords && (Date.now() - _lastTxSubmitCoords.at) < 1800) {
        originX = _lastTxSubmitCoords.x;
        originY = _lastTxSubmitCoords.y;
    } else if (submitBtn && typeof submitBtn.getBoundingClientRect === 'function') {
        const r = submitBtn.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
            originX = Math.round(r.left + r.width / 2);
            originY = Math.round(r.top + r.height / 2);
        }
    }

    const rawAmt = typeof parseMoneyInput === 'function'
        ? parseMoneyInput(document.getElementById('amount')?.value)
        : 0;
    const curCode = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency) ? activeTxCurrency : 'COP';
    const alreadyConvertedToCop = Boolean(pendingTxTagsPayload && pendingTxTagsPayload.fxRollback);
    const fxRate = (curCode !== 'COP' && !alreadyConvertedToCop)
        ? resolveActiveTxCurrencyRate(curCode)
        : 1;

    const isPendingChecked = Boolean(document.getElementById('tx-status-pending-check')?.checked);
    const rawStatus = isPendingChecked ? 'pending' : (document.getElementById('trans-status')?.value || 'closed');

    _pendingPostSaveCtx = {
        editId,
        wasAdjustment: Boolean(oldTx?.isAdjustment),
        txType: document.getElementById('type')?.value || 'expense',
        accountId: document.getElementById('account')?.value || '',
        toAccountId: document.getElementById('to-account')?.value || '',
        categoryRaw: document.getElementById('trans-category')?.value || '',
        descriptionRaw: (document.getElementById('description')?.value || '').trim(),
        fallbackAmountCop: typeof round2 === 'function' ? round2(rawAmt * fxRate) : (rawAmt * fxRate),
        status: rawStatus,
        originX,
        originY,
        beforeIds: new Set((financeData?.transactions || []).filter((t) => t && !t.isDeleted).map((t) => String(t.id)))
    };
}, true);

document.addEventListener('submit', (e) => {
    if (!e.target || e.target.id !== 'transaction-form' || !_pendingPostSaveCtx) return;
    const ctx = _pendingPostSaveCtx;
    _pendingPostSaveCtx = null;

    const txModalEl = document.getElementById('transaction-modal');
    if (!txModalEl || !txModalEl.classList.contains('hidden')) return;

    // Si el usuario editó manualmente un ajuste previo y lo guardó con categoría, blindarlo para que siga siendo real
    if (ctx.wasAdjustment && ctx.editId) {
        const updated = (financeData.transactions || []).find((t) =>
            !t.isDeleted && (String(t.id) === String(ctx.editId) || (t.category && t.account === ctx.accountId))
        );
        if (updated && !updated.isAdjustment) {
            updated.convertedFromAdjustment = true;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
        }
    }

    if (txModalEl.classList.contains('tx-burst-reopen')) return;

    // Resolver monto exacto guardado en COP
    const computeMainSplashAmt = (t) => round2(
        round2(t.amount || t.budgetedAmount || 0) +
        round2(t.extraCharges || 0) +
        round2(t.surchargeAmount || 0)
    );
    let savedAmt = ctx.fallbackAmountCop;
    if (ctx.editId) {
        const editedTx = (financeData.transactions || []).find((t) => !t.isDeleted && String(t.id) === String(ctx.editId));
        if (editedTx) savedAmt = computeMainSplashAmt(editedTx);
    } else if (ctx.beforeIds) {
        const createdMain = (financeData.transactions || []).filter((t) =>
            t &&
            !t.isDeleted &&
            !t.isAdjustment &&
            !t.isGmfCharge &&
            !t.isGmfTax &&
            !t.isInterestCharge &&
            !t.isExtraFeeCharge &&
            !t.isAdvanceFeeCharge &&
            !t.isSurchargeChild &&
            !t.isPayrollLibranzaChild &&
            !t.isUnifiedSettlementChild &&
            !t.linkedToTransfer &&
            !t.parentId &&
            t.type === ctx.txType &&
            !ctx.beforeIds.has(String(t.id))
        );
        if (createdMain.length > 0) {
            const activeRows = (ctx.status !== 'pending' && createdMain.some((t) => t.status !== 'pending'))
                ? createdMain.filter((t) => t.status !== 'pending')
                : [createdMain[0]];
            savedAmt = activeRows.reduce((sum, t) => round2(sum + computeMainSplashAmt(t)), 0);
        }
    }

    // Construir subtítulo limpio según tipo de operación
    const cleanFn = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
    let subtitle = '';
    if (ctx.txType === 'transfer') {
        const fromName = resolveCleanEntityName(ctx.accountId) || 'Origen';
        const toName = resolveCleanEntityName(ctx.toAccountId) || 'Destino';
        subtitle = `${fromName} → ${toName}`;
    } else {
        const [catPart, subPart] = String(ctx.categoryRaw || '').split('::');
        const cleanCat = cleanFn(catPart || '').trim();
        const cleanSub = cleanFn(subPart || '').trim();
        const catLabel = (cleanSub && cleanSub !== 'General') ? cleanSub : (cleanCat || cleanFn(ctx.descriptionRaw) || 'Movimientos');
        const verb = ctx.status === 'pending' ? 'Programado en' : (ctx.editId ? 'Actualizado en' : 'Guardado en');
        subtitle = `${verb} ${catLabel}`;
    }

    // Construir cápsula inferior de saldo tras ejecutar todos los listeners síncronos (incluido GMF 4x1000)
    queueMicrotask(() => {
        let balanceText = '';
        const prefs = typeof getBudgetAgilePrefs === 'function' ? getBudgetAgilePrefs() : { showBalanceAfterSave: true };
        if (ctx.status !== 'pending' && prefs.showBalanceAfterSave !== false && typeof getPostSaveBalanceSnapshot === 'function') {
            const snapInfo = getPostSaveBalanceSnapshot(ctx.accountId, ctx.toAccountId, ctx.txType);
            if (snapInfo && snapInfo.ok) {
                const target = ctx.txType === 'transfer'
                    ? (snapInfo.secondary || snapInfo.primary)
                    : (snapInfo.primary || snapInfo.secondary);
                if (target) {
                    const privOn = Boolean(isPrivacyMode || localStorage.getItem('myFinancesPrivacyMode') === 'true');
                    const valStr = privOn ? '$ ****' : formatMoney(target.balance);
                    const prefix = target.isLiability ? `Deuda ${target.name}` : `Nuevo saldo ${target.name}`;
                    balanceText = `${prefix} · ${valStr}`;
                }
            }
        } else if (ctx.status === 'pending') {
            balanceText = 'Queda programado · No descuenta saldo hoy';
        }

        triggerTxConfirmWave({
            txType: ctx.txType,
            amount: savedAmt,
            subtitle,
            balanceText,
            originX: ctx.originX,
            originY: ctx.originY
        });
    });
});

window.addEventListener('lumen:vault-locked', clearPostSaveBalanceToast);

if (typeof updateDashboard === 'function') {
    const _origUpdateDashboard = updateDashboard;
    updateDashboard = function (...args) {
        reconcileRecurringTrashState();
        const out = _origUpdateDashboard.apply(this, args);
        syncAgileBudgetDashboardPreview();
        return out;
    };
}
// ==========================================
// 15E. LÓGICA DE INTERFAZ DEL OMNI-MODAL Y CALCULADORA
// ==========================================
let calcExpression = '';
let activeCalcInput = null;

const updateCalculatorDisplay = () => {
    if (document.getElementById('calc-expression')) document.getElementById('calc-expression').innerText = calcExpression || '0';
    const evalRes = evaluateCalculatorExpression(calcExpression);
    if (document.getElementById('calc-result')) document.getElementById('calc-result').innerText = evalRes.valid ? (formatNumberInput(evalRes.value) || '0,00') : 'Error';
};

const openCalculatorFor = (inputId, btnEl) => {
    const panel = document.getElementById('tx-calculator-panel');
    if (!panel) return;

    if (activeCalcInput && activeCalcInput.id === inputId && !panel.classList.contains('hidden')) {
        panel.classList.add('hidden');
        btnEl.classList.remove('active');
        activeCalcInput = null;
        return;
    }

    document.querySelectorAll('.btn-calc-toggle').forEach(b => b.classList.remove('active'));

    activeCalcInput = document.getElementById(inputId);
    const curAmt = parseMoneyInput(activeCalcInput?.value);
    calcExpression = curAmt > 0 ? formatNumberInput(curAmt).replace(/\./g, '') : '';
    updateCalculatorDisplay();

    // Ubicar la calculadora justo debajo del bloque que la invocó (Monto principal o Gasto compartido)
    const targetAnchor = inputId === 'shared-owed-amount'
        ? document.getElementById('shared-expense-fields')
        : document.getElementById('tx-hero-amount-card');
    if (targetAnchor && panel.previousElementSibling !== targetAnchor) {
        targetAnchor.insertAdjacentElement('afterend', panel);
    }

    panel.classList.remove('hidden'); 
    btnEl.classList.add('active');
};

document.getElementById('toggle-tx-calc-btn')?.addEventListener('click', (e) => openCalculatorFor('amount', e.currentTarget));
document.getElementById('toggle-shared-calc-btn')?.addEventListener('click', (e) => openCalculatorFor('shared-owed-amount', e.currentTarget));

document.querySelectorAll('#tx-calculator-panel [data-calc]').forEach(btn => {
    btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-calc'), ops = ['+', '-', '×', '÷'];
        if (key === 'C') { calcExpression = ''; updateCalculatorDisplay(); return; }
        if (key === 'BACK') { calcExpression = calcExpression.slice(0, -1); updateCalculatorDisplay(); return; }
        if (key === 'OK') {
            const evalRes = evaluateCalculatorExpression(calcExpression);
            if (!evalRes.valid) { alert('Operación inválida.'); return; }
            if (activeCalcInput) { 
                activeCalcInput.value = evalRes.value > 0 ? formatNumberInput(evalRes.value) : ''; 
                activeCalcInput.dispatchEvent(new Event('input', { bubbles: true })); 
            }
            document.getElementById('tx-calculator-panel')?.classList.add('hidden');
            document.querySelectorAll('.btn-calc-toggle').forEach(b => b.classList.remove('active'));
            activeCalcInput = null;
            return;
        }
        if (ops.includes(key)) {
            if (!calcExpression) {
                const curAmt = parseMoneyInput(activeCalcInput?.value);
                if (curAmt > 0) calcExpression = formatNumberInput(curAmt).replace(/\./g, '');
                else if (key === '-') { calcExpression = '-'; updateCalculatorDisplay(); return; }
                else return;
            }
            const lastCh = calcExpression.slice(-1);
            calcExpression = ops.includes(lastCh) ? calcExpression.slice(0, -1) + key : calcExpression + key;
            updateCalculatorDisplay(); return;
        }
        calcExpression += key; updateCalculatorDisplay();
    });
});

const renderUnusualExpenseHint = () => {
    const alertBox = document.getElementById('tx-unusual-expense-alert');
    if (alertBox) {
        alertBox.classList.add('hidden');
        alertBox.innerHTML = '';
    }
};

const renderTxBudgetVariancePreview = () => {
    const box = document.getElementById('tx-budget-variance-box');
    if (!box) return;
    renderUnusualExpenseHint();
    if (!typeSelect || typeSelect.value === 'transfer') { box.classList.add('hidden'); return; }
    const realVal = parseMoneyInput(document.getElementById('amount')?.value);
    const budgetVal = parseMoneyInput(document.getElementById('trans-budgeted-amount')?.value);
    const v = calculateBudgetVariance(typeSelect.value, realVal, budgetVal);
    if (!v.hasBudget) { box.classList.add('hidden'); return; }
    const colorClass = v.isFavorable ? 'positive' : 'negative';
    box.classList.remove('hidden');
    box.innerHTML = `<span>Diferencia: <b class="${colorClass}">${v.diff > 0 ? '+' : ''}${formatMoney(v.diff)}</b></span><span>Variación: <b class="${colorClass}">${v.pct > 0 ? '+' : ''}${String(v.pct).replace('.', ',')}%</b></span>`;
};

const autoFillBudgetedAmountForTransaction = (force = false) => {
    const budgetInput = document.getElementById('trans-budgeted-amount');
    const bannerEl = document.getElementById('tx-budget-info-banner');
    if (!budgetInput || !typeSelect) return;

    if (typeSelect.value === 'transfer') {
        budgetInput.value = '';
        if (bannerEl) bannerEl.innerHTML = '';
        renderTxBudgetVariancePreview();
        return;
    }

    const [catName, subName] = (document.getElementById('trans-category')?.value || '').split('::');
    if (!catName) {
        budgetInput.value = '';
        if (bannerEl) {
            bannerEl.style.borderColor = 'var(--border-color)';
            bannerEl.innerHTML = `
                <div style="display:flex; align-items:center; gap:7px; font-size:0.7188rem; color:var(--text-muted); line-height:1.35;">
                    <span style="display:inline-flex; flex-shrink:0;">${renderIcon('info', 14)}</span>
                    <span>Selecciona una categoría para consultar su presupuesto.</span>
                </div>
            `;
        }
        renderTxBudgetVariancePreview();
        return;
    }

    const dateVal = document.getElementById('trans-date')?.value;
    const targetMonthId = (dateVal && /^\d{4}-\d{2}-\d{2}$/.test(dateVal))
        ? getMonthId(new Date(`${dateVal}T12:00:00`))
        : ((dateVal && dateVal.length >= 7) ? dateVal.slice(0, 7) : getMonthId(viewDate));
    const excludeTxId = document.getElementById('edit-id')?.value || null;

    const info = getRemainingBudgetForSelection(typeSelect.value, catName, subName || 'General', targetMonthId, excludeTxId);

    if (force || !userEditedBudgetField) {
        budgetInput.value = info.remaining > 0 ? formatNumberInput(info.remaining) : '';
    }

    const savedBudgetVal = parseMoneyInput(budgetInput.value);
    const budgetWrapEl = document.getElementById('group-budgeted-amount');

    if (bannerEl) {
        if (info.hasBudget) {
            const isIncome = typeSelect.value === 'income';
            const titleLabel = isIncome ? 'Meta restante' : 'Presupuesto';
            const limLabel = isIncome ? 'Meta' : 'Tope';
            const execLabel = isIncome ? 'Recibido' : 'Gastado';
            const remColor = isIncome
                ? (info.remaining <= 0 ? 'var(--positive)' : 'var(--accent)')
                : (info.remaining > 0 ? 'var(--positive)' : 'var(--negative)');
            const fmtShort = typeof formatCompact === 'function' ? formatCompact : formatMoney;

            let breakdownText = `${limLabel} ${fmtShort(info.totalLimit)} \u00B7 ${execLabel} ${fmtShort(info.spent)}`;
            if (info.rolloverAmt !== 0) {
                const rollSign = info.rolloverAmt > 0 ? '+' : '-';
                breakdownText = `Base ${fmtShort(info.baseLimit)} ${rollSign} Arr. ${fmtShort(Math.abs(info.rolloverAmt))} \u00B7 ${execLabel} ${fmtShort(info.spent)}`;
            }

            budgetWrapEl?.classList.remove('tx-budget-no-limit');
            bannerEl.style.borderColor = '';
            bannerEl.innerHTML = `
                <div class="tx-budget-strip-row">
                    <span class="tx-budget-strip-main">
                        <span class="tx-budget-strip-ico">${renderIcon('target', 12)}</span>
                        <span class="tx-budget-strip-lbl">${titleLabel}:</span>
                        <strong class="tx-budget-strip-val privacy-sensitive" style="color:${remColor};">${formatMoney(info.remaining)}</strong>
                    </span>
                    <span class="tx-budget-strip-meta privacy-sensitive">${breakdownText}</span>
                </div>
            `;
        } else if (savedBudgetVal > 0) {
            budgetWrapEl?.classList.remove('tx-budget-no-limit');
            bannerEl.style.borderColor = '';
            bannerEl.innerHTML = `
                <div class="tx-budget-strip-row">
                    <span class="tx-budget-strip-main">
                        <span class="tx-budget-strip-ico">${renderIcon('target', 12)}</span>
                        <span class="tx-budget-strip-lbl">Presupuesto:</span>
                        <strong class="tx-budget-strip-val privacy-sensitive" style="color:var(--text-main);">${formatMoney(savedBudgetVal)}</strong>
                    </span>
                </div>
            `;
        } else {
            budgetWrapEl?.classList.add('tx-budget-no-limit');
            bannerEl.innerHTML = '';
        }
    }

    renderTxBudgetVariancePreview();
};
window.refreshTxBudgetPreview = () => autoFillBudgetedAmountForTransaction(false);

document.getElementById('trans-category')?.addEventListener('change', () => { userEditedBudgetField = false; autoFillBudgetedAmountForTransaction(true); });
document.getElementById('trans-date')?.addEventListener('change', () => autoFillBudgetedAmountForTransaction(false));

const updateCCInstallmentsPreview = (syncMode = false) => {
    if (!ccInstallmentsBox) return;
    const acc = getAccountObj(document.getElementById('account')?.value);
    const toAccVal = document.getElementById('to-account')?.value || '';
    const isCardOrRev = acc.category === 'credit_card' || acc.debtType === 'revolving';
    const isCxcBridgeTransfer = typeSelect.value === 'transfer' && isCardOrRev && String(toAccVal).startsWith('CxC_');
    const isSharedExpenseOn = typeSelect.value === 'expense' && isCardOrRev && !!document.getElementById('is-shared-expense')?.checked;
    const isCardAdvance = typeSelect.value === 'transfer' && isCardOrRev && toAccVal && String(toAccVal) !== String(acc.id) && !isCxcBridgeTransfer;
    if ((typeSelect.value !== 'expense' && !isCardAdvance && !isCxcBridgeTransfer) || !isCardOrRev) { ccInstallmentsBox.classList.add('hidden'); return; }
    ccInstallmentsBox.classList.remove('hidden');

    // En avances en efectivo no aplica Fianza/Aval; en compras y préstamos de cupo (CxC_) sí aplica
    const fianzaRow = document.getElementById('trans-fianza')?.closest('.form-row');
    const fianzaIvaRow = document.getElementById('trans-fianza-iva')?.closest('div');
    if (fianzaRow) fianzaRow.classList.toggle('hidden', isCardAdvance);
    if (fianzaIvaRow) fianzaIvaRow.classList.toggle('hidden', isCardAdvance);

    const amount = parseMoneyInput(document.getElementById('amount').value);
    const installments = Math.max(1, parseInt(document.getElementById('trans-installments').value, 10) || 1);
    const rateInput = document.getElementById('trans-rate'), rateTypeSelect = document.getElementById('trans-rate-type'), zeroCheck = document.getElementById('trans-zero-interest');
    const isRevDebt = acc.category === 'debt' && acc.debtType === 'revolving';
    const defRate = isRevDebt ? (parseFloat(acc.debtRate) || 0) : (parseFloat(acc.rate) || 0);
    const oneQuotaZero = (!isRevDebt && window.LumenCalc?.isOneInstallmentZeroInterest)
        ? window.LumenCalc.isOneInstallmentZeroInterest(acc)
        : !isRevDebt;
    const rawZeroMax = parseInt(acc.zeroInterestMax, 10) || 0;
    const cardZeroMax = isRevDebt ? 0 : (rawZeroMax > 0 ? rawZeroMax : (oneQuotaZero ? 1 : 0));

    if (syncMode) {
        rateTypeSelect.value = isRevDebt ? (acc.debtRateType || 'annual') : (acc.rateType || 'monthly');
        if (syncMode === true || syncMode === 'account' || syncMode === 'installments') {
            if (zeroCheck) {
                zeroCheck.checked = (isRevDebt || isCardAdvance) ? (defRate <= 0) : (installments <= cardZeroMax || defRate <= 0);
            }
        }
        const fmtR = typeof formatRateDisplay === 'function' ? formatRateDisplay : formatNumberInput;
        rateInput.value = zeroCheck?.checked ? '0' : (defRate > 0 ? fmtR(defRate) : '0');
    }

    const zeroHintEl = document.getElementById('zero-interest-hint');
    if (zeroHintEl) {
        if (isCardAdvance) {
            zeroHintEl.innerText = zeroCheck?.checked
                ? 'Avance marcado al 0% de interés.'
                : 'Avance en efectivo: genera intereses desde el día 1 (incluso a 1 cuota).';
        } else if (isCxcBridgeTransfer) {
            zeroHintEl.innerText = zeroCheck?.checked
                ? 'Cupo/tarjeta prestado al 0% de interés.'
                : 'Diferido con interés sobre el saldo prestado.';
        } else if (!isRevDebt && parseInt(acc.zeroInterestMax, 10) > 1 && installments <= parseInt(acc.zeroInterestMax, 10) && zeroCheck?.checked) {
            zeroHintEl.innerText = `Beneficio activo: hasta ${acc.zeroInterestMax} cuotas al 0% en esta tarjeta.`;
        } else if (isRevDebt && zeroCheck?.checked) {
            zeroHintEl.innerText = 'Compra marcada al 0% de interés en este cupo.';
        } else {
            zeroHintEl.innerText = '';
        }
    }

    const parseR = typeof parseRateInput === 'function' ? parseRateInput : parseMoneyInput;
    const fianzaType = document.getElementById('trans-fianza-type')?.value || 'pct';
    const fianzaVal = isCardAdvance
        ? 0
        : (fianzaType === 'pct' ? parseR(document.getElementById('trans-fianza')?.value) : parseMoneyInput(document.getElementById('trans-fianza')?.value));
    const fianzaIva = !isCardAdvance && !!document.getElementById('trans-fianza-iva')?.checked;
    const fianzaAmt = (!isCardAdvance && typeof calculateFianzaAmount === 'function')
        ? calculateFianzaAmount(amount, fianzaVal, fianzaType, fianzaIva)
        : 0;
        const usePerInstPreview = isRevDebt
        && !isCardAdvance
        && (window.LumenCalc?.resolveRevolvingFianzaMode ? window.LumenCalc.resolveRevolvingFianzaMode(acc) === 'per_installment' : true);
    const periodicFianzaPreview = (usePerInstPreview && fianzaAmt > 0 && installments > 0) ? round2(fianzaAmt / installments) : 0;
    const financedPrincipal = usePerInstPreview ? round2(amount) : round2(amount + fianzaAmt);

    const fianzaNoteEl = document.getElementById('cc-fianza-preview-note');
    if (fianzaNoteEl) {
        fianzaNoteEl.innerText = fianzaAmt > 0
            ? (usePerInstPreview
                ? `+${formatMoney(periodicFianzaPreview)}/mes sin int. (Tot: ${formatCompact(fianzaAmt)})`
                : `+${formatMoney(fianzaAmt)} (Cap: ${formatCompact(financedPrincipal)})`)
            : '';
    }

    const effectiveRate = zeroCheck?.checked ? 0 : parseR(rateInput.value);
    const previewAmortMethod = (!isRevDebt && window.LumenCalc?.resolveCardAmortMethod)
        ? window.LumenCalc.resolveCardAmortMethod(acc)
        : 'french';
    const amortRaw = calculateAmortization(financedPrincipal, installments, effectiveRate, rateTypeSelect.value, previewAmortMethod);
    const amort = usePerInstPreview && periodicFianzaPreview > 0
        ? {
            ...amortRaw,
            payment: round2(amortRaw.payment + periodicFianzaPreview),
            totalWithInterest: round2(amortRaw.totalWithInterest + fianzaAmt)
        }
        : amortRaw;

const bridgeOptsBox = document.getElementById('tx-cxc-bridge-options');
    const waiveRowEl = document.getElementById('tx-cxc-waive-interest-row');
    const waiveChkEl = document.getElementById('tx-cxc-waive-interest');
    const showBridgeOpts = isCxcBridgeTransfer || isSharedExpenseOn;
    if (bridgeOptsBox) {
        bridgeOptsBox.classList.toggle('hidden', !showBridgeOpts);
        if (syncMode === 'account' && isCxcBridgeTransfer) {
            const modeSel = document.getElementById('tx-cxc-repay-mode');
            if (modeSel && !document.getElementById('edit-id')?.value) {
                modeSel.value = 'direct_to_lender';
                modeSel.dispatchEvent(new Event('change'));
            }
        }
    }
    const canWaiveTcInt = showBridgeOpts && acc.category === 'credit_card' && installments > 1 && effectiveRate > 0;
    if (waiveRowEl) waiveRowEl.classList.toggle('hidden', !canWaiveTcInt);
    if (!canWaiveTcInt && waiveChkEl) waiveChkEl.checked = false;

    const shownQuota = (canWaiveTcInt && waiveChkEl?.checked && installments > 0)
        ? round2(financedPrincipal / installments)
        : amort.payment;
    document.getElementById('cc-preview-quota').innerText = formatMoney(shownQuota);
    document.getElementById('cc-preview-interest').innerText = formatMoney(amort.totalInterest);
    document.getElementById('cc-preview-total').innerText = formatMoney(amort.totalWithInterest);

    const txDateInput = document.getElementById('trans-date')?.value;
    let baseDate;
    if (txDateInput && txDateInput.includes('-')) {
        const [y, m] = txDateInput.split('-').map(Number);
        baseDate = new Date(y, m - 1, 1);
    } else {
        const now = new Date();
        baseDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    document.getElementById('tx-amortization-body').innerHTML = amort.schedule.map(r => {
        baseDate.setMonth(baseDate.getMonth() + 1);
        const mLabel = `${getShortMonthLabel(baseDate)} ${String(baseDate.getFullYear()).slice(-2)}`;
        return `<tr><td>${mLabel}</td><td>${formatMoney(r.payment)}</td><td class="positive">${formatMoney(r.principal)}</td><td class="negative">${formatMoney(r.interest)}</td><td>${formatMoney(r.balance)}</td></tr>`;
    }).join('');
};

['change', 'input'].forEach(evt => {
    document.getElementById('trans-date')?.addEventListener(evt, () => updateCCInstallmentsPreview(false));
    document.getElementById('trans-fianza')?.addEventListener(evt, () => updateCCInstallmentsPreview(false));
    document.getElementById('trans-fianza-type')?.addEventListener(evt, () => updateCCInstallmentsPreview(false));
    document.getElementById('trans-fianza-iva')?.addEventListener(evt, () => updateCCInstallmentsPreview(false));
});
document.getElementById('toggle-tx-amort-btn')?.addEventListener('click', () => document.getElementById('tx-amortization-box')?.classList.toggle('hidden'));
document.getElementById('trans-installments')?.addEventListener('input', () => updateCCInstallmentsPreview('installments'));
document.getElementById('trans-rate')?.addEventListener('input', (e) => {
    const zChk = document.getElementById('trans-zero-interest');
    const typedR = typeof parseRateInput === 'function' ? parseRateInput(e.target.value) : parseMoneyInput(e.target.value);
    if (zChk && typedR > 0) zChk.checked = false;
    updateCCInstallmentsPreview(false);
});
document.getElementById('trans-rate-type')?.addEventListener('change', () => updateCCInstallmentsPreview(false));
document.getElementById('trans-zero-interest')?.addEventListener('change', () => updateCCInstallmentsPreview('zeroToggle'));
document.getElementById('account')?.addEventListener('change', () => updateCCInstallmentsPreview('account'));
document.getElementById('to-account')?.addEventListener('change', () => updateCCInstallmentsPreview('account'));
document.getElementById('trans-recurrence')?.addEventListener('change', (e) => { document.getElementById('group-recurrence-count')?.classList.toggle('hidden', e.target.value === 'none'); });

let _isSyncingSettlementUI = false;

const syncPaymentModeBentoTriggerAndLayout = () => {
    const payModeSel = document.getElementById('transfer-payment-mode');
    const stratGroup = document.getElementById('extraordinary-strategy-group');
    if (!payModeSel) return;
    const modeVal = payModeSel.value || 'installments';
    const isPureExtra = modeVal === 'extraordinary';
    if (stratGroup) stratGroup.classList.toggle('hidden', !isPureExtra);

    const modeGroup = payModeSel.closest('.form-group');
    if (modeGroup) {
        modeGroup.style.gridColumn = isPureExtra ? '' : '1 / -1';
        modeGroup.style.flex = isPureExtra ? '' : '1 1 100%';
        modeGroup.style.maxWidth = isPureExtra ? '' : '100%';
    }

    const trigTxt = document.querySelector('[data-target-select="transfer-payment-mode"] .bento-trigger-text, #bento-trigger-transfer-payment-mode .bento-trigger-text');
    if (trigTxt && payModeSel.selectedIndex >= 0) {
        trigTxt.textContent = payModeSel.options[payModeSel.selectedIndex].textContent;
    }

    const allocBox = document.getElementById('transfer-debt-allocation-box');
    const accSub = allocBox?.closest('details')?.querySelector('summary small');
    if (accSub) {
        accSub.textContent = modeVal === 'full_payoff'
            ? 'Pago total \u00B7 Liquidar 100% de la deuda'
            : (isPureExtra ? 'Abono extra a capital \u00B7 Plazo o cuota' : 'Cuotas del mes \u00B7 Capital, intereses y cargos');
    }
};

const expandTransferAllocDisclosureIfWrapped = () => {
    const box = document.getElementById('transfer-debt-allocation-box');
    if (!box) return;
    const det = box.closest('details');
    if (det) det.open = true;
    let cur = box.parentElement;
    for (let d = 0; d < 4 && cur; d++) {
        if (cur.classList?.contains('hidden') && cur.id !== 'transaction-modal') {
            cur.classList.remove('hidden');
        }
        cur = cur.parentElement;
    }
};

const syncTransferAllocationSummary = (source = 'summary') => {
    const box = document.getElementById('transfer-debt-allocation-box');
    const sumEl = document.getElementById('transfer-allocation-summary');
    const extraInput = document.getElementById('transfer-extra-charges');
    const prinInp = document.getElementById('transfer-settle-principal');
    const intInp = document.getElementById('transfer-settle-interest');
    const feesInp = document.getElementById('transfer-settle-fees');
    const diffBar = document.getElementById('transfer-bidir-diff-bar');
    const amountInput = document.getElementById('amount');
    if (!box || box.classList.contains('hidden') || !sumEl) return;

    const payMode = document.getElementById('transfer-payment-mode')?.value || 'installments';
    const isPureExtraMode = payMode === 'extraordinary';
    const isFullPayoffMode = payMode === 'full_payoff';
    let pVal = Math.max(0, round2(parseMoneyInput(prinInp?.value)));
    let iVal = Math.max(0, round2(parseMoneyInput(intInp?.value)));
    let fVal = Math.max(0, round2(parseMoneyInput(feesInp?.value)));

    if (source === 'buckets') {
        _isSyncingSettlementUI = true;
        const nextExtra = round2(iVal + fVal);
        const nextTotal = round2(pVal + nextExtra);
        if (extraInput) extraInput.value = nextExtra > 0 ? formatNumberInput(nextExtra) : '';
        if (amountInput) {
            amountInput.value = nextTotal > 0 ? formatNumberInput(nextTotal) : '';
            amountInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (diffBar) { diffBar.innerHTML = ''; diffBar.classList.add('hidden'); }
        _isSyncingSettlementUI = false;
    } else if (source === 'amount' && !_isSyncingSettlementUI) {
        const typedTotal = Math.max(0, round2(parseMoneyInput(amountInput?.value)));
        if (isPureExtraMode) {
            _isSyncingSettlementUI = true;
            pVal = Math.max(0, round2(typedTotal - iVal - fVal));
            if (prinInp) prinInp.value = pVal > 0 ? formatNumberInput(pVal) : '';
            if (extraInput) extraInput.value = round2(iVal + fVal) > 0 ? formatNumberInput(round2(iVal + fVal)) : '';
            if (diffBar) { diffBar.innerHTML = ''; diffBar.classList.add('hidden'); }
            _isSyncingSettlementUI = false;
        } else {
            const sumBuckets = round2(pVal + iVal + fVal);
            const diff = round2(typedTotal - sumBuckets);
            if (diffBar) {
                if (typedTotal > 0 && Math.abs(diff) >= 0.01) {
                    const signStr = diff > 0 ? '+' : '-';
                    diffBar.classList.remove('hidden');
                    diffBar.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span>Diferencia frente al desglose:</span>
                            <strong class="${diff > 0 ? 'negative' : 'positive'}">${signStr}${formatMoney(Math.abs(diff))}</strong>
                        </div>
                        <div class="tx-settle-diff-actions">
                            <button type="button" class="tx-settle-pill-btn is-primary" data-route-diff="interest">Ajustar Intereses</button>
                            <button type="button" class="tx-settle-pill-btn" data-route-diff="extraFees">Ajustar Fianza/Seguros</button>
                            <button type="button" class="tx-settle-pill-btn" data-route-diff="principal">Ajustar Capital</button>
                        </div>
                    `;
                    diffBar.querySelectorAll('[data-route-diff]').forEach((btn) => {
                        btn.addEventListener('click', () => {
                            const route = btn.getAttribute('data-route-diff') || 'interest';
                            box.dataset.diffRoute = route;
                            const rec = window.LumenSettlement.reconcileTotalToBuckets({
                                typedTotal,
                                principal: pVal,
                                interest: iVal,
                                extraFees: fVal,
                                routeDiffTo: route
                            });
                            _isSyncingSettlementUI = true;
                            if (prinInp) prinInp.value = rec.principal > 0 ? formatNumberInput(rec.principal) : '';
                            if (intInp) intInp.value = rec.interest > 0 ? formatNumberInput(rec.interest) : '';
                            if (feesInp) feesInp.value = rec.extraFees > 0 ? formatNumberInput(rec.extraFees) : '';
                            const totEx = round2(rec.interest + rec.extraFees);
                            if (extraInput) extraInput.value = totEx > 0 ? formatNumberInput(totEx) : '';
                            diffBar.innerHTML = '';
                            diffBar.classList.add('hidden');
                            _isSyncingSettlementUI = false;
                            syncTransferAllocationSummary('summary');
                        });
                    });
                } else {
                    diffBar.innerHTML = '';
                    diffBar.classList.add('hidden');
                }
            }
        }
    }

    const theoPrin = parseFloat(box.dataset.theoPrincipal || '0') || 0;
    const deltaPrin = (!isPureExtraMode && !isFullPayoffMode && theoPrin > 0) ? round2(pVal - theoPrin) : 0;
    const isPayrollSrc = String(document.getElementById('account')?.value || '') === '__PAYROLL_DEDUCTION__';
    const parts = [];
    if (isFullPayoffMode) {
        parts.push(`Liquida deuda: <b class="positive">${formatMoney(pVal)} (queda en $ 0,00)</b>`);
    } else {
        parts.push(`Baja tu deuda: <b class="positive">${formatMoney(pVal)}</b>`);
    }
    if (round2(iVal + fVal) > 0) {
        parts.push(`Costo financiero: <b class="negative">${formatMoney(round2(iVal + fVal))}</b>`);
    }
    if (Math.abs(deltaPrin) >= 1) {
        parts.push(`Ajuste real vs. tabla: <b>${deltaPrin > 0 ? '+' : '-'}${formatCompact(Math.abs(deltaPrin))}</b>`);
    }
    if (isPayrollSrc) {
        parts.push(`<b style="color:var(--accent);">Colilla ($0 salida de bancos)</b>`);
    }
    let zeroCostBtnHtml = '';
    if (isFullPayoffMode && round2(iVal + fVal) > 0) {
        zeroCostBtnHtml = `<div style="margin-top:6px;"><button type="button" id="btn-full-payoff-zero-fees" class="tx-settle-pill-btn" style="width:100%;">Sin intereses ni cargos hoy (dejar solo capital ${formatMoney(pVal)})</button></div>`;
    }
    sumEl.innerHTML = parts.join(' \u00B7 ') + zeroCostBtnHtml;
    sumEl.querySelector('#btn-full-payoff-zero-fees')?.addEventListener('click', () => {
        if (intInp) intInp.value = '';
        if (feesInp) feesInp.value = '';
        syncTransferAllocationSummary('buckets');
    });
};

window.allocUniqueTxId = (seedMs = Date.now()) => {
    const used = new Set((financeData?.transactions || []).map(t => Number(t.id)));
    let candidate = Number(seedMs);
    if (!Number.isFinite(candidate) || candidate <= 0) candidate = Date.now();
    while (used.has(candidate)) candidate += 1;
    return candidate;
};

window.applyTransferAllocatedItems = (txData, baseDateObj = new Date()) => {
    if (txData && txData.toAccount && txData.paymentMode !== 'extraordinary' && txData.paymentMode !== 'full_payoff' && typeof getAccountObj === 'function') {
        const destAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(txData.toAccount));
        if (destAcc && Array.isArray(destAcc.settledCycles) && destAcc.settledCycles.length > 0 && typeof toggleLiabilityCycleSettled === 'function') {
            const cyc = typeof getCardActivePayCycle === 'function' ? getCardActivePayCycle(destAcc, baseDateObj) : null;
            const targetDt = cyc?.activePayDate || baseDateObj;
            toggleLiabilityCycleSettled(destAcc.id, targetDt, false);
        }
    }
    if (!txData || !Array.isArray(txData.allocatedItems)) return;
    const strategy = txData.extraStrategy || 'reduce_term';

    txData.allocatedItems.forEach(item => {
        if (item.kind === 'cc_tx') {
            const targetTx = financeData.transactions.find(t => String(t.id) === String(item.txId));
            if (!targetTx) return;

            const targetAccObj = typeof getAccountObj === 'function' ? getAccountObj(targetTx.account) : null;
            const targetAmortMethod = (targetAccObj?.category === 'credit_card' && window.LumenCalc?.resolveCardAmortMethod)
                ? window.LumenCalc.resolveCardAmortMethod(targetAccObj)
                : 'french';
            const oneZero = (targetAccObj?.category === 'credit_card' && window.LumenCalc?.isOneInstallmentZeroInterest)
                ? window.LumenCalc.isOneInstallmentZeroInterest(targetAccObj)
                : true;
            const inst = Math.max(1, parseInt(targetTx.installments, 10) || 1);
            const paid = Math.max(0, parseInt(targetTx.paidInstallments, 10) || 0);
            const isZero = targetTx.zeroInterest !== undefined ? !!targetTx.zeroInterest : (inst === 1 && oneZero);
            const rate = isZero ? 0 : (parseFloat(targetTx.rate) || 0);
            const rateType = targetTx.rateType || 'monthly';
            const amort = typeof calculateAmortization === 'function'
                ? calculateAmortization(round2(targetTx.amount), inst, rate, rateType, targetAmortMethod)
                : { schedule: [], monthlyRate: 0, payment: 0 };

            if (item.mode === 'extraordinary') {
                const prevExtra = round2(targetTx.extraPrincipalPaid || 0);
                const rawRemCap = round2(amort.schedule.slice(paid).reduce((s, r) => s + r.principal, 0));
                const appliedExtra = item.closeFullItem
                    ? Math.max(0, round2(rawRemCap - prevExtra))
                    : round2(item.amountApplied || 0);
                item.amountApplied = appliedExtra;
                targetTx.extraPrincipalPaid = round2(prevExtra + appliedExtra);
                const newRemCap = Math.max(0, round2(rawRemCap - targetTx.extraPrincipalPaid));

                if (newRemCap <= 0.01) {
                    item.prevPaidInstallments = paid;
                    targetTx.paidInstallments = inst;
                    targetTx.wasClosedByExtra = true;
                } else if ((item.strategy || strategy) === 'reduce_quota') {
                    const remInst = Math.max(1, inst - paid);
                    item.prevMonthlyQuota = targetTx.monthlyQuota;
                    targetTx.monthlyQuota = calculateAmortization(newRemCap, remInst, rate, rateType, targetAmortMethod).payment;
                }
            } else {
                const qStep = (Number.isFinite(Number(item.quoteStep)) && Number(item.quoteStep) >= 0) ? Number(item.quoteStep) : 1;
                const rawPaidNum = Math.max(0, parseFloat(targetTx.paidInstallments) || 0);
                const remSchedule = amort.schedule.slice(Math.floor(rawPaidNum));
                const effRemCap = Math.max(0, round2(round2(remSchedule.reduce((s, r) => s + r.principal, 0)) - round2(targetTx.extraPrincipalPaid || 0)));
                const interestAmt = remSchedule.length > 0 ? round2(effRemCap * amort.monthlyRate) : 0;
                const isDirectFromCxc = String(txData.account || '').startsWith('CxC_');
                const shouldSkipInterest = Boolean(item.skipInterestExpense || (isDirectFromCxc && !targetTx.cxcWaiveInterest));

                if (interestAmt > 0 && shouldSkipInterest && isDirectFromCxc) {
                    txData.thirdPartyInterestAssumed = round2((txData.thirdPartyInterestAssumed || 0) + interestAmt);
                } else if (interestAmt > 0 && !shouldSkipInterest) {
                    const intCat = financeData.categories.expense.find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
                    financeData.transactions.push({
                        id: window.allocUniqueTxId(baseDateObj.getTime() + 800),
                        monthId: txData.monthId,
                        type: 'expense',
                        status: 'closed',
                        account: txData.toAccount,
                        category: intCat ? intCat.name : 'Cuotas / Intereses',
                        subcategory: 'General',
                        description: `Intereses (${targetTx.description})`,
                        amount: interestAmt,
                        date: txData.date,
                        isAdjustment: false,
                        isInterestCharge: true,
                        installments: 1,
                        paidInstallments: 1,
                        linkedToTransfer: txData.id
                    });
                }

                if (Number.isFinite(Number(item.principalDelta)) && Number(item.principalDelta) !== 0) {
                    const nextEx = round2((targetTx.extraPrincipalPaid || 0) + round2(item.principalDelta));
                    targetTx.extraPrincipalPaid = Math.abs(nextEx) < 0.005 ? 0 : nextEx;
                }
                const nextPaidVal = Math.min(inst, round2(rawPaidNum + qStep));
                const afterRemRaw = round2(amort.schedule.slice(Math.floor(nextPaidVal)).reduce((s, r) => s + r.principal, 0));
                const afterRemEff = Math.max(0, round2(afterRemRaw - round2(targetTx.extraPrincipalPaid || 0)));

                if (item.closesPurchase || (afterRemEff <= 0.01 && qStep > 0)) {
                    item.prevPaidInstallments = rawPaidNum;
                    targetTx.paidInstallments = inst;
                    targetTx.wasClosedByDelta = true;
                } else {
                    targetTx.paidInstallments = nextPaidVal;
                }
            }
        } else if (item.kind === 'debt_quota') {
            const debtAcc = financeData.customAccounts.find(a => a.id === item.debtId);
            if (!debtAcc) return;

            if (item.mode === 'extraordinary') {
                item.prevDebtState = {
                    debtTotalQuotes: debtAcc.debtTotalQuotes,
                    debtMonthlyPayment: debtAcc.debtMonthlyPayment
                };
                const snapNow = computeBalancesUpTo(txData.monthId || getMonthId(baseDateObj));
                const alreadyInLedger = financeData.transactions.some(
                    t => String(t.id) === String(txData.id) && !t.isDeleted && isTxClosed(t)
                );
                const rawSnapBal = round2(snapNow.bals[debtAcc.id] || 0);
                const curBal = Math.max(0, alreadyInLedger ? rawSnapBal : round2(rawSnapBal - (item.amountApplied || 0)));
                const remQ = Math.max(1, (debtAcc.debtTotalQuotes || 1) - (debtAcc.debtPaidQuotes || 0));
                const dRate = debtAcc.debtRate || 0;
                const dRateType = debtAcc.debtRateType || 'monthly';

                if (curBal <= 0.01) {
                    debtAcc.debtTotalQuotes = debtAcc.debtPaidQuotes || 1;
                } else if ((item.strategy || strategy) === 'reduce_quota') {
                    debtAcc.debtMonthlyPayment = calculateAmortization(curBal, remQ, dRate, dRateType).payment;
                } else {
                    const curQuota = round2(debtAcc.debtMonthlyPayment || 0) || calculateAmortization(debtAcc.debtOriginal || curBal, debtAcc.debtTotalQuotes || 1, dRate, dRateType).payment;
                    const mRate = dRateType === 'annual' ? (Math.pow(1 + dRate / 100, 1 / 12) - 1) : (dRate / 100);
                    let simB = curBal, newRemM = 0;
                    while (simB > 0.01 && newRemM < 360) {
                        newRemM++;
                        const intM = round2(simB * mRate);
                        const capM = Math.max(0, round2(curQuota - intM));
                        if (capM <= 0) { newRemM = remQ; break; }
                        simB = Math.max(0, round2(simB - capM));
                    }
                    debtAcc.debtTotalQuotes = (debtAcc.debtPaidQuotes || 0) + Math.max(1, newRemM);
                }
            } else {
                const qStep = (Number.isFinite(Number(item.quoteStep)) && Number(item.quoteStep) >= 0) ? Number(item.quoteStep) : 1;
                debtAcc.debtPaidQuotes = round2((debtAcc.debtPaidQuotes || 0) + qStep);
                if (Number(item.extraPrincipalOverQuota) > 0.5) {
                    item.prevDebtState = {
                        debtTotalQuotes: debtAcc.debtTotalQuotes,
                        debtMonthlyPayment: debtAcc.debtMonthlyPayment
                    };
                    const snapNow = computeBalancesUpTo(txData.monthId || getMonthId(baseDateObj));
                    const alreadyInLedger = financeData.transactions.some(
                        t => String(t.id) === String(txData.id) && !t.isDeleted && isTxClosed(t)
                    );
                    const rawSnapBal = round2(snapNow.bals[debtAcc.id] || 0);
                    const curBal = Math.max(0, alreadyInLedger ? rawSnapBal : round2(rawSnapBal - (item.amountApplied || 0)));
                    const remQ = Math.max(1, Math.ceil((debtAcc.debtTotalQuotes || 1) - (debtAcc.debtPaidQuotes || 0)));
                    const dRate = debtAcc.debtRate || 0;
                    const dRateType = debtAcc.debtRateType || 'monthly';
                    if (curBal <= 0.01) {
                        debtAcc.debtTotalQuotes = Math.max(1, Math.ceil(debtAcc.debtPaidQuotes || 1));
                    } else if ((item.strategy || strategy) === 'reduce_quota') {
                        debtAcc.debtMonthlyPayment = calculateAmortization(curBal, remQ, dRate, dRateType).payment;
                    } else {
                        const curQuota = round2(debtAcc.debtMonthlyPayment || 0) || calculateAmortization(debtAcc.debtOriginal || curBal, debtAcc.debtTotalQuotes || 1, dRate, dRateType).payment;
                        const mRate = dRateType === 'annual' ? (Math.pow(1 + dRate / 100, 1 / 12) - 1) : (dRate / 100);
                        let simB = curBal, newRemM = 0;
                        while (simB > 0.01 && newRemM < 360) {
                            newRemM++;
                            const intM = round2(simB * mRate);
                            const capM = Math.max(0, round2(curQuota - intM));
                            if (capM <= 0) { newRemM = remQ; break; }
                            simB = Math.max(0, round2(simB - capM));
                        }
                        debtAcc.debtTotalQuotes = Math.ceil(debtAcc.debtPaidQuotes || 0) + Math.max(1, newRemM);
                    }
                }
            }
        }
    });
};

const resetTransferAllocationBox = () => {
    const box = document.getElementById('transfer-debt-allocation-box');
    const list = document.getElementById('transfer-pending-items-list');
    const sumEl = document.getElementById('transfer-allocation-summary');
    const badge = document.getElementById('transfer-alloc-badge');
    const extraInput = document.getElementById('transfer-extra-charges');
    const prinInp = document.getElementById('transfer-settle-principal');
    const intInp = document.getElementById('transfer-settle-interest');
    const feesInp = document.getElementById('transfer-settle-fees');
    const feesDescInp = document.getElementById('transfer-settle-fees-desc');
    const diffBar = document.getElementById('transfer-bidir-diff-bar');
    const payModeSel = document.getElementById('transfer-payment-mode');
    const stratSel = document.getElementById('transfer-extra-strategy');
    const stratGroup = document.getElementById('extraordinary-strategy-group');
    if (box) {
        box.classList.add('hidden');
        delete box.dataset.allocToAcc;
        delete box.dataset.diffRoute;
        delete box.dataset.theoPrincipal;
    }
    if (list) list.innerHTML = '';
    if (sumEl) sumEl.innerHTML = '';
    if (badge) badge.innerText = '0 selec.';
    if (extraInput) extraInput.value = '';
    if (prinInp) prinInp.value = '';
    if (intInp) intInp.value = '';
    if (feesInp) feesInp.value = '';
    if (feesDescInp) feesDescInp.value = '';
    if (diffBar) { diffBar.innerHTML = ''; diffBar.classList.add('hidden'); }
    if (payModeSel) payModeSel.value = 'installments';
    if (stratSel) stratSel.value = 'reduce_term';
    if (stratGroup) stratGroup.classList.add('hidden');
    syncPaymentModeBentoTriggerAndLayout();
};

const resolveAllocationCycleMeta = (item, toAcc, refDate) => {
    const txDate = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(item.tx, refDate) : new Date(refDate);
    const fmtDayMon = (dt, includeYear = false) => {
        const base = `${dt.getDate()} ${getShortMonthLabel(dt).toLowerCase()}`;
        return includeYear ? `${base} ${dt.getFullYear()}` : base;
    };

    const refStart = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 0, 0, 0);
    const refEnd = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate(), 23, 59, 59);
    const purchLabel = fmtDayMon(txDate, txDate.getFullYear() !== refDate.getFullYear());
    const paidCount = Math.max(0, parseInt(item.paidInstallments, 10) || 0);

    if (toAcc.category === 'credit_card' || toAcc.cutoffDay) {
        const cycleWin = typeof getCardActivePayCycle === 'function' ? getCardActivePayCycle(toAcc, refDate) : null;
        const cutDateObj = item.nextCutDate || (cycleWin ? cycleWin.activeCutDate : refEnd);
        const payDateObj = item.nextPayDate || (cycleWin ? cycleWin.activePayDate : refEnd);
        const inBilledPaymentWindow = !!cycleWin?.isBilledStatementOpen;

        const payShort = fmtDayMon(payDateObj, payDateObj.getFullYear() !== refDate.getFullYear());
        const cutShort = fmtDayMon(cutDateObj, false);
        const cycleKey = payDateObj.toLocaleDateString('en-CA');

        let status = 'current';
        let groupTitle = `Ciclo en curso | Pago ${payShort}`;
        let groupSub = `Corte ${cutShort}`;
        let tone = 'accent';

        if (payDateObj < refStart) {
            status = 'overdue';
            groupTitle = `Ciclo vencido | Pago ${payShort}`;
            tone = 'danger';
        } else if (cutDateObj <= refEnd) {
            status = 'billed';
            groupTitle = `Extracto al cobro | Pago ${payShort}`;
            tone = 'good';
        } else if (inBilledPaymentWindow || (cycleWin && payDateObj.getTime() > cycleWin.activePayDate.getTime())) {
            status = 'next';
            groupTitle = `Próximo ciclo | Pago ${payShort}`;
            groupSub = `Post-corte (corta ${cutShort})`;
            tone = 'neutral';
        }

        const settledArr = Array.isArray(toAcc.settledCycles) ? toAcc.settledCycles.map(String).filter(Boolean) : [];
        let isPreSettled = false;
        if (settledArr.length > 0 && (status === 'overdue' || status === 'billed')) {
            const payYm = `${payDateObj.getFullYear()}-${String(payDateObj.getMonth() + 1).padStart(2, '0')}`;
            const isoSettled = settledArr.filter(s => /^\d{4}-\d{2}-\d{2}$/.test(s)).sort();
            const maxIso = isoSettled.length ? isoSettled[isoSettled.length - 1] : '';
            if (settledArr.includes(cycleKey) || settledArr.includes(payYm) || (maxIso && cycleKey <= maxIso)) {
                isPreSettled = true; groupTitle = `Extracto marcado pagado | Pago ${payShort}`; tone = 'neutral';
            }
        }
        return { cycleKey, sortTs: payDateObj.getTime(), purchLabel, payShort, cutShort, status, tone, groupTitle, groupSub, isPreSettled };
    }

    const dueProbe = new Date(txDate.getFullYear(), txDate.getMonth() + paidCount + 1, 1);
    const dueY = dueProbe.getFullYear(), dueM = dueProbe.getMonth();
    const daysInDueM = new Date(dueY, dueM + 1, 0).getDate();
    const targetDay = toAcc.paymentDay ? Math.max(1, Math.min(31, parseInt(toAcc.paymentDay, 10))) : txDate.getDate();
    const dueDateObj = new Date(dueY, dueM, Math.min(targetDay, daysInDueM), 12, 0, 0);
    const payShort = fmtDayMon(dueDateObj, dueDateObj.getFullYear() !== refDate.getFullYear());
    const cycleKey = `${dueY}-${String(dueM + 1).padStart(2, '0')}`;
    const isOverdue = dueDateObj < refStart;
    const isCurrentMonth = dueY === refDate.getFullYear() && dueM === refDate.getMonth();

    return {
        cycleKey,
        sortTs: new Date(dueY, dueM, 1).getTime(),
        purchLabel,
        payShort,
        cutShort: '',
        status: isOverdue ? 'overdue' : (isCurrentMonth ? 'billed' : 'next'),
        tone: isOverdue ? 'danger' : (isCurrentMonth ? 'good' : 'neutral'),
        groupTitle: isOverdue ? `Cuotas vencidas | ${getShortMonthLabel(dueDateObj)} ${dueY}` : `Ciclo de pago | ${getShortMonthLabel(dueDateObj)} ${dueY}`,
        groupSub: toAcc.paymentDay ? `Día pago ${toAcc.paymentDay}` : 'Según fecha de compra'
    };
};

const updateTransferAllocationUI = (opts = false) => {
    const options = typeof opts === 'boolean' ? { preserveSelection: opts } : (opts || {});
    const box = document.getElementById('transfer-debt-allocation-box');
    const list = document.getElementById('transfer-pending-items-list');
    const sumEl = document.getElementById('transfer-allocation-summary');
    const extraInput = document.getElementById('transfer-extra-charges');
    const prinInp = document.getElementById('transfer-settle-principal');
    const intInp = document.getElementById('transfer-settle-interest');
    const feesInp = document.getElementById('transfer-settle-fees');
    const feesDescInp = document.getElementById('transfer-settle-fees-desc');
    const badge = document.getElementById('transfer-alloc-badge');
    if (!box || !list) return;

    const currentType = typeSelect?.value || document.getElementById('type')?.value;
    if (currentType !== 'transfer') {
        resetTransferAllocationBox();
        return;
    }

    const toAccId = document.getElementById('to-account')?.value || '';
    if (typeof window.ensureVirtualPayrollOriginOption === 'function') {
        window.ensureVirtualPayrollOriginOption(toAccId);
    }
    const isPocketTarget = String(toAccId).startsWith('Pocket_') || (financeData.pockets || []).some(p => String(p.id) === String(toAccId));
    if (isPocketTarget) {
        resetTransferAllocationBox();
        return;
    }

    const toAcc = financeData.customAccounts.find(a => String(a.id) === String(toAccId));
    if (!toAcc || (toAcc.category !== 'credit_card' && toAcc.category !== 'debt')) {
        resetTransferAllocationBox();
        return;
    }

    const editIdVal = document.getElementById('edit-id')?.value || '';
    const editingTx = options.restoreFromTx || (editIdVal ? financeData.transactions.find(t => String(t.id) === String(editIdVal)) : null);
    const payMode = document.getElementById('transfer-payment-mode')?.value || 'installments';
    const isPureExtraMode = payMode === 'extraordinary';
    const isFullPayoffMode = payMode === 'full_payoff';
    const isCapitalMode = isPureExtraMode || isFullPayoffMode;
    syncPaymentModeBentoTriggerAndLayout();

    const explicitClear = Boolean(opts && typeof opts === 'object' && !(typeof Event !== 'undefined' && opts instanceof Event) && opts.preserveSelection === false && !opts.restoreFromTx);
    const sameTargetAcc = box.dataset.allocToAcc === String(toAccId);
    const prevCheckedIds = new Set();
    if (options.restoreFromTx && Array.isArray(options.restoreFromTx.allocatedItems)) {
        options.restoreFromTx.allocatedItems.forEach(al => { if (al.kind === 'cc_tx') prevCheckedIds.add(String(al.txId)); });
    } else if (!isFullPayoffMode && (options.preserveSelection || (!explicitClear && !options.autoSelectBilled && sameTargetAcc))) {
        Array.from(list.querySelectorAll('.transfer-alloc-check:checked')).forEach(c => prevCheckedIds.add(String(c.value)));
    }
    box.dataset.allocToAcc = String(toAccId);

    const dateVal = document.getElementById('trans-date')?.value || '';
    const refDate = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : new Date(currentDate);

    const pendingItems = toAcc.category === 'credit_card'
        ? getPendingCardPurchases(toAccId, refDate, editingTx)
        : getPendingRevolvingPurchases(toAccId, editingTx, refDate);

    box.classList.remove('hidden');
    if (options.autoExpandAlloc || !sameTargetAcc || isFullPayoffMode) {
        expandTransferAllocDisclosureIfWrapped();
    }
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const curLiabBal = Math.max(0, round2(currentBalances[toAcc.id] || 0));
    const isPayrollSrcNow = String(document.getElementById('account')?.value || '') === '__PAYROLL_DEDUCTION__';
    const salCfgAlloc = (isPayrollSrcNow && typeof safeJsonParse === 'function') ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null) : null;
    const isBiPayrollTransfer = Boolean(isPayrollSrcNow && salCfgAlloc?.frequency === 'biweekly' && !isCapitalMode);
    const is2QPayrollTransfer = (() => {
        if (!isBiPayrollTransfer) return false;
        const rD = typeof window.getResolvedSalaryPayDays === 'function' ? window.getResolvedSalaryPayDays(salCfgAlloc, refDate.getFullYear(), refDate.getMonth()) : [15, 30];
        const bound = Math.floor(((rD[0] || 15) + (rD[1] || 30)) / 2);
        return refDate.getDate() > bound;
    })();
    const splitPayrollAllocHalf = (v) => {
        const clean = Math.max(0, round2(v || 0));
        if (!isBiPayrollTransfer) return clean;
        const h1 = round2(clean * 0.5);
        return is2QPayrollTransfer ? round2(clean - h1) : h1;
    };
    box.dataset.payrollQuoteStep = isBiPayrollTransfer ? '0.5' : '1';

    if (toAcc.category === 'debt' && toAcc.debtType !== 'revolving' && pendingItems.length === 0) {
        const qInfo = getDebtMonthlyQuotaBreakdown(toAcc, curLiabBal, { monthId: getMonthId(refDate), refDate });
        if (badge) {
            badge.innerText = isFullPayoffMode
                ? '100% deuda'
                : (isPureExtraMode ? 'Capital directo' : `Cuota ${Math.floor(toAcc.debtPaidQuotes || 0) + 1}/${toAcc.debtTotalQuotes || 1}`);
        }
        const dispProjQuota = isBiPayrollTransfer
            ? round2(Math.min(curLiabBal, splitPayrollAllocHalf(qInfo.basePrincipal)) + splitPayrollAllocHalf(qInfo.baseInterest) + splitPayrollAllocHalf(qInfo.baseFixedFees))
            : qInfo.totalQuota;
        list.innerHTML = `
            <div style="padding:9px 11px; border-radius:10px; background:var(--card-inner-bg); border:1px solid var(--border-color); font-size:0.6875rem; color:var(--text-muted); display:flex; justify-content:space-between; align-items:center;">
                <span>${isFullPayoffMode ? 'Capital total para saldar deuda:' : (isPureExtraMode ? 'Saldo actual de capital:' : (isBiPayrollTransfer ? 'Cuota quincenal proyectada (50% colilla):' : 'Cuota mensual proyectada:'))}</span>
                <strong style="color:var(--text-main); font-size:0.75rem;">${formatMoney(isCapitalMode ? curLiabBal : dispProjQuota)}</strong>
            </div>
        `;
        const pSuggested = options.restoredBuckets
            ? options.restoredBuckets.principal
            : (isFullPayoffMode ? curLiabBal : (isPureExtraMode ? (parseMoneyInput(document.getElementById('amount')?.value) || curLiabBal) : Math.min(curLiabBal, splitPayrollAllocHalf(qInfo.basePrincipal))));
        const iSuggested = options.restoredBuckets
            ? options.restoredBuckets.interest
            : (isPureExtraMode ? 0 : splitPayrollAllocHalf(qInfo.baseInterest));
        const fSuggested = options.restoredBuckets
            ? options.restoredBuckets.fees
            : (isPureExtraMode ? 0 : splitPayrollAllocHalf(qInfo.baseFixedFees));
        box.dataset.theoPrincipal = String(isCapitalMode ? 0 : round2(pSuggested || 0));
        _isSyncingSettlementUI = true;
        if (prinInp) prinInp.value = pSuggested > 0 ? formatNumberInput(pSuggested) : '';
        if (intInp) intInp.value = iSuggested > 0 ? formatNumberInput(iSuggested) : '';
        if (feesInp) feesInp.value = fSuggested > 0 ? formatNumberInput(fSuggested) : '';
        if (feesDescInp) {
            feesDescInp.value = options.restoredBuckets?.feesDesc || (fSuggested > 0 ? (toAcc.debtType === 'education' ? 'Fondo garant\u00EDas / Seguros' : 'Seguro / Cargos cr\u00E9dito') : '');
        }
        const totEx = round2(iSuggested + fSuggested);
        if (extraInput) extraInput.value = totEx > 0 ? formatNumberInput(totEx) : '';
        if (!options.keepProvidedAmount || isFullPayoffMode || (options.restoredBuckets && options.restoredBuckets.totalAmount > 0)) {
            const totOut = (options.restoredBuckets && options.restoredBuckets.totalAmount > 0) ? round2(options.restoredBuckets.totalAmount) : round2(pSuggested + totEx);
            const amtEl = document.getElementById('amount');
            if (amtEl) { amtEl.value = totOut > 0 ? formatNumberInput(totOut) : ''; amtEl.dispatchEvent(new Event('input', { bubbles: true })); }
        }
        _isSyncingSettlementUI = false;
        syncTransferAllocationSummary('summary');
        return;
    }

    const cardEst = toAcc.category === 'credit_card' && typeof calculateCardMinPaymentEstimate === 'function'
        ? calculateCardMinPaymentEstimate(toAcc, curLiabBal, refDate)
        : null;
    const cardAutoFees = cardEst ? round2((cardEst.mgmtFeeAmt || 0) + (cardEst.insuranceAmt || 0)) : 0;

    if (pendingItems.length > 0) {
        const enriched = pendingItems.map(item => ({
            item,
            meta: resolveAllocationCycleMeta(item, toAcc, refDate)
        }));

        const fromAccVal = document.getElementById('account')?.value || '';
        const isDirectFromCxc = String(fromAccVal).startsWith('CxC_');

        if (isFullPayoffMode) {
            enriched.forEach(e => prevCheckedIds.add(String(e.item.tx.id)));
        } else if (isDirectFromCxc && !options.preserveSelection && !options.restoreFromTx && prevCheckedIds.size === 0) {
            const debtorMatches = enriched.filter(e => String(e.item.cxcAccountId || '') === String(fromAccVal));
            const dueDebtorMatches = debtorMatches.filter(e => e.item.isDueInActiveCycle !== false);
            (dueDebtorMatches.length > 0 ? dueDebtorMatches : debtorMatches).forEach(e => {
                prevCheckedIds.add(String(e.item.tx.id));
            });
        } else if ((options.autoSelectBilled || (!editingTx && !sameTargetAcc && !isPureExtraMode)) && prevCheckedIds.size === 0) {
            const unpaidPool = enriched.filter(e => !e.meta.isPreSettled);
            const pool = unpaidPool.length > 0 ? unpaidPool : enriched;
            if (pool.some(e => e.meta.status === 'overdue' || e.meta.status === 'billed')) {
                pool.forEach(e => { if (e.meta.status === 'overdue' || e.meta.status === 'billed') prevCheckedIds.add(String(e.item.tx.id)); });
            } else {
                const curM = pool.filter(e => e.meta.status === 'current');
                if (curM.length > 0) curM.forEach(e => prevCheckedIds.add(String(e.item.tx.id)));
                else if (pool.length > 0) {
                    const minTs = Math.min(...pool.map(e => Number(e.meta.sortTs) || Infinity));
                    const minKey = pool.find(e => (Number(e.meta.sortTs) || Infinity) === minTs)?.meta.cycleKey;
                    pool.forEach(e => { if (!minKey || e.meta.cycleKey === minKey) prevCheckedIds.add(String(e.item.tx.id)); });
                }
            }
        }

        const groupsMap = new Map();
        enriched.forEach(entry => {
            const key = entry.meta.cycleKey;
            if (!groupsMap.has(key)) {
                groupsMap.set(key, {
                    cycleKey: key,
                    sortTs: entry.meta.sortTs,
                    tone: entry.meta.tone,
                    groupTitle: entry.meta.groupTitle,
                    groupSub: entry.meta.groupSub,
                    entries: []
                });
            }
            groupsMap.get(key).entries.push(entry);
        });

        const sortedGroups = Array.from(groupsMap.values()).sort((a, b) => a.sortTs - b.sortTs);
        const toneStyles = {
            good: { dot: 'var(--positive)', pillBg: 'var(--positive-bg)', pillColor: 'var(--positive)', headBorder: 'color-mix(in srgb, var(--positive) 30%, var(--border-color))', headBg: 'color-mix(in srgb, var(--positive) 7%, var(--card-bg))' },
            danger: { dot: 'var(--negative)', pillBg: 'var(--negative-bg)', pillColor: 'var(--negative)', headBorder: 'color-mix(in srgb, var(--negative) 30%, var(--border-color))', headBg: 'color-mix(in srgb, var(--negative) 7%, var(--card-bg))' },
            accent: { dot: 'var(--accent)', pillBg: 'var(--accent-soft)', pillColor: 'var(--accent)', headBorder: 'var(--accent-border)', headBg: 'color-mix(in srgb, var(--accent) 7%, var(--card-bg))' },
            neutral: { dot: 'var(--text-muted)', pillBg: 'var(--hover-bg)', pillColor: 'var(--text-muted)', headBorder: 'var(--border-color)', headBg: 'var(--card-bg)' }
        };

        const fromAccIdNow = document.getElementById('account')?.value || '';
        const isFromCxcNow = String(fromAccIdNow).startsWith('CxC_');

        list.innerHTML = sortedGroups.map(group => {
            const st = toneStyles[group.tone] || toneStyles.neutral;
            const safeKey = escA(group.cycleKey);

            const itemsHtml = group.entries.map(({ item, meta }) => {
                const isChecked = prevCheckedIds.has(String(item.tx.id)) ? 'checked' : '';
                const cleanDesc = esc(stripLeadingEmoji(item.tx.description || 'Compra'));
                const rowPrin = isCapitalMode ? round2(item.remCapital) : (toAcc.category === 'debt' && isBiPayrollTransfer ? Math.min(round2(item.remCapital), splitPayrollAllocHalf(item.nextPrincipal)) : round2(item.nextPrincipal));
            const rowInt = (isPureExtraMode || isFromCxcNow) ? 0 : (toAcc.category === 'debt' && isBiPayrollTransfer ? splitPayrollAllocHalf(item.nextInterest || 0) : round2(item.nextInterest || 0));
            const rowFia = (isPureExtraMode || isFromCxcNow) ? 0 : (toAcc.category === 'debt' && isBiPayrollTransfer ? splitPayrollAllocHalf(item.nextFianza || 0) : round2(item.nextFianza || 0));
                const targetVal = round2(rowPrin + rowInt + rowFia);
                const valLabel = isCapitalMode
                    ? `Saldo cap.: <b style="color:var(--text-main);">${formatMoney(item.remCapital)}</b>${isFullPayoffMode && rowInt > 0 ? ` + Int. <span class="negative">${formatCompact(rowInt)}</span>` : ''}`
                    : `Cap. <b style="color:var(--text-main);">${formatCompact(rowPrin)}</b>${rowInt > 0 ? ` + Int. <span class="negative">${formatCompact(rowInt)}</span>` : ''}${rowFia > 0 ? ` + Fia. <span>${formatCompact(rowFia)}</span>` : ''}`;

                return `
                    <label style="display:flex; justify-content:space-between; align-items:center; gap:10px; padding:9px 10px; background:var(--card-inner-bg); border:1px solid var(--border-color); border-radius:10px; margin-bottom:6px; cursor:pointer;">
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.7188rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--text-main); margin-bottom:2px;">${cleanDesc}</strong>
                            <div style="display:flex; align-items:center; flex-wrap:wrap; gap:4px 6px; font-size:0.6562rem; color:var(--text-muted); line-height:1.3;">
                                <span>Compra ${esc(meta.purchLabel)}</span>
                                <span>\u00B7</span>
                                <span>Cuota ${Math.floor(item.paidInstallments || 0) + 1}/${item.installments}</span>
                                <span>\u00B7</span>
                                <span>${valLabel}</span>
                                <span style="font-size:0.5938rem; font-weight:700; padding:0.125rem 0.4375rem 0.125rem 0.375rem; border-radius:0.1875rem 0.375rem 0.375rem 0.1875rem; border:none; border-left:2.5px solid ${st.pillColor}; background:${st.pillBg}; color:${st.pillColor}; white-space:nowrap;">Pago ${esc(meta.payShort)}</span>
                            </div>
                        </div>
                        <input type="checkbox" class="transfer-alloc-check" data-cycle-key="${safeKey}" value="${escA(item.tx.id)}" data-prin="${rowPrin}" data-int="${rowInt}" data-fianza="${rowFia}" data-quota="${targetVal}" data-cap="${item.remCapital}" ${isChecked} style="width:17px; height:17px; accent-color:var(--accent); flex-shrink:0;">
                    </label>
                `;
            }).join('');

            return `
                <div style="margin-bottom:10px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 9px; margin-bottom:6px; border-radius:9px; background:${st.headBg}; border:1px solid ${st.headBorder};">
                        <div style="min-width:0; flex:1;">
                            <span style="display:flex; align-items:center; gap:6px; font-size:0.6562rem; font-weight:800; color:var(--text-main);">
                                <span style="width:7px; height:7px; border-radius:50%; background:${st.dot}; flex-shrink:0;"></span>
                                <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(group.groupTitle)}</span>
                            </span>
                            <small style="display:block; font-size:0.5938rem; color:var(--text-muted); padding-left:13px; margin-top:1px;">${esc(group.groupSub)} \u00B7 ${group.entries.length} compra${group.entries.length !== 1 ? 's' : ''}</small>
                        </div>
                        <button type="button" class="mini-action-btn" data-toggle-cycle="${safeKey}" style="font-size:0.625rem; padding:3px 8px; flex-shrink:0;">Marcar ciclo</button>
                    </div>
                    ${itemsHtml}
                </div>
            `;
        }).join('');
    } else {
        list.innerHTML = `<small style="color:var(--text-muted); font-size:0.6875rem;">${curLiabBal > 0 ? `Saldo pendiente por cubrir: <b>${formatMoney(curLiabBal)}</b>` : 'No hay compras con cuotas pendientes.'}</small>`;
    }

    const checkBoxes = Array.from(list.querySelectorAll('.transfer-alloc-check'));

    const refreshSelectionState = (syncBuckets = true, useRestored = null) => {
        let selPrin = 0, selInt = 0, selFia = 0, selCount = 0;
        checkBoxes.forEach(c => {
            if (c.checked) {
                selCount++;
                selPrin = round2(selPrin + (parseFloat(c.getAttribute('data-prin')) || 0));
                selInt = round2(selInt + (parseFloat(c.getAttribute('data-int')) || 0));
                selFia = round2(selFia + (parseFloat(c.getAttribute('data-fianza')) || 0));
            }
        });

        if (isFullPayoffMode && (selCount === checkBoxes.length || pendingItems.length === 0) && curLiabBal > 0) {
            selPrin = curLiabBal;
            if (toAcc.category === 'credit_card' && cardEst && cardEst.unallocatedInterest > 0) {
                selInt = round2(selInt + round2(cardEst.unallocatedInterest || 0));
            }
        } else if (pendingItems.length === 0 && curLiabBal > 0) {
            selPrin = isCapitalMode ? curLiabBal : (cardEst && cardEst.totalMinPayment > 0 ? Math.max(0, round2(cardEst.totalMinPayment - cardAutoFees)) : curLiabBal);
        } else if (toAcc.category === 'credit_card' && !isCapitalMode && cardEst && cardEst.unallocatedQuota > 0 && selCount > 0) {
            selPrin = round2(selPrin + round2(cardEst.unallocatedPrincipal || cardEst.unallocatedQuota || 0));
            selInt = round2(selInt + round2(cardEst.unallocatedInterest || 0));
        }

        const fromCxcNow = String(document.getElementById('account')?.value || '').startsWith('CxC_');
        if (!isPureExtraMode && !fromCxcNow && toAcc.category === 'credit_card' && cardAutoFees > 0 && (selCount > 0 || pendingItems.length === 0)) {
            selFia = round2(selFia + cardAutoFees);
        }

        box.dataset.theoPrincipal = String(isCapitalMode ? 0 : selPrin);

        list.querySelectorAll('[data-toggle-cycle]').forEach(btn => {
            const cKey = btn.getAttribute('data-toggle-cycle');
            const groupChecks = checkBoxes.filter(c => c.getAttribute('data-cycle-key') === cKey);
            const allChecked = groupChecks.length > 0 && groupChecks.every(c => c.checked);
            btn.textContent = allChecked ? 'Quitar' : 'Marcar ciclo';
        });

        if (badge) {
            badge.innerText = isFullPayoffMode
                ? (pendingItems.length > 0 ? `100% (${selCount}/${pendingItems.length})` : '100% deuda')
                : (selCount > 0
                    ? `${selCount}/${pendingItems.length} selec.`
                    : (pendingItems.length > 0 ? `${pendingItems.length} pend.` : 'Saldo directo'));
        }

        if (useRestored) {
            _isSyncingSettlementUI = true;
            if (prinInp) prinInp.value = useRestored.principal > 0 ? formatNumberInput(useRestored.principal) : '';
            if (intInp) intInp.value = useRestored.interest > 0 ? formatNumberInput(useRestored.interest) : '';
            if (feesInp) feesInp.value = useRestored.fees > 0 ? formatNumberInput(useRestored.fees) : '';
            if (feesDescInp) feesDescInp.value = useRestored.feesDesc || '';
            const exTot = round2((useRestored.interest || 0) + (useRestored.fees || 0));
            if (extraInput) extraInput.value = exTot > 0 ? formatNumberInput(exTot) : '';
            const amtRestEl = document.getElementById('amount');
            if (amtRestEl && useRestored.totalAmount > 0) { amtRestEl.value = formatNumberInput(useRestored.totalAmount); amtRestEl.dispatchEvent(new Event('input', { bubbles: true })); }
            _isSyncingSettlementUI = false;
            syncTransferAllocationSummary('summary');
            return;
        }

        if (syncBuckets) {
            if (selCount > 0 && typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP') {
                activeTxCurrency = 'COP';
                document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(b => {
                    b.classList.toggle('active', b.getAttribute('data-curr') === 'COP');
                });
                document.getElementById('tx-currency-preview')?.classList.add('hidden');
            }

            _isSyncingSettlementUI = true;
            let nextP = selPrin;
            let nextI = isPureExtraMode ? 0 : selInt;
            let nextF = isPureExtraMode ? 0 : selFia;

            const amountInput = document.getElementById('amount');
            if (isPureExtraMode && options.keepProvidedAmount && parseMoneyInput(amountInput?.value) > 0) {
                nextP = parseMoneyInput(amountInput.value);
            }

            if (prinInp) prinInp.value = nextP > 0 ? formatNumberInput(nextP) : '';
            if (intInp) intInp.value = nextI > 0 ? formatNumberInput(nextI) : '';
            if (feesInp) feesInp.value = nextF > 0 ? formatNumberInput(nextF) : '';
            if (feesDescInp && !feesDescInp.value.trim() && nextF > 0) {
                feesDescInp.value = toAcc.debtType === 'revolving' ? 'Servicio de Fianza' : 'Cuota de manejo / Seguro';
            }

            const totEx = round2(nextI + nextF);
            if (extraInput) extraInput.value = totEx > 0 ? formatNumberInput(totEx) : '';
            const totAmt = round2(nextP + totEx);
            if (amountInput && (!options.keepProvidedAmount || !isPureExtraMode)) {
                amountInput.value = totAmt > 0 ? formatNumberInput(totAmt) : '';
                amountInput.dispatchEvent(new Event('input', { bubbles: true }));
            }
            _isSyncingSettlementUI = false;
        }
        syncTransferAllocationSummary('summary');
    };

    checkBoxes.forEach(cb => {
        cb.addEventListener('change', () => refreshSelectionState(true, null));
    });

    list.querySelectorAll('[data-toggle-cycle]').forEach(btn => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const cKey = btn.getAttribute('data-toggle-cycle');
            const groupChecks = checkBoxes.filter(c => c.getAttribute('data-cycle-key') === cKey);
            const shouldCheck = !groupChecks.every(c => c.checked);
            groupChecks.forEach(c => { c.checked = shouldCheck; });
            refreshSelectionState(true, null);
        });
    });

    if (sumEl && !options.preserveSelection && !options.restoreFromTx) sumEl.innerHTML = '';
    if (options.restoredBuckets) {
        refreshSelectionState(false, options.restoredBuckets);
    } else {
        refreshSelectionState(!options.keepProvidedAmount || prevCheckedIds.size > 0 || isFullPayoffMode, null);
    }
};

['transfer-settle-principal', 'transfer-settle-interest', 'transfer-settle-fees'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', () => syncTransferAllocationSummary('buckets'));
});
document.getElementById('amount')?.addEventListener('input', () => {
    if (typeSelect?.value === 'transfer') syncTransferAllocationSummary('amount');
});
document.getElementById('account')?.addEventListener('change', () => {
    if (typeSelect?.value === 'transfer') updateTransferAllocationUI({ preserveSelection: true });
});
document.getElementById('to-account')?.addEventListener('change', () => {
    updateTransferAllocationUI({ preserveSelection: false, autoExpandAlloc: true });
});
document.getElementById('transfer-payment-mode')?.addEventListener('change', () => {
    const modeNow = document.getElementById('transfer-payment-mode')?.value || 'installments';
    updateTransferAllocationUI({ preserveSelection: modeNow !== 'full_payoff', keepProvidedAmount: false });
});
document.getElementById('tx-cxc-waive-interest')?.addEventListener('change', () => updateCCInstallmentsPreview(false));
document.getElementById('trans-date')?.addEventListener('change', () => {
    if (typeSelect?.value === 'transfer') updateTransferAllocationUI({ preserveSelection: true, keepProvidedAmount: true });
});

document.getElementById('is-shared-expense')?.addEventListener('change', (e) => {
    const sharedFields = document.getElementById('shared-expense-fields');
    const owedInput = document.getElementById('shared-owed-amount');
    const debtorInput = document.getElementById('shared-debtor-name');
    if (e.target.checked) {
        sharedFields?.classList.remove('hidden');
        const mainAmount = document.getElementById('amount')?.value || '';
        if (mainAmount && owedInput && (!owedInput.value || owedInput.value === '0,00' || owedInput.value === '0')) {
            owedInput.value = mainAmount;
            owedInput.dataset.autoSynced = '1';
            owedInput.dispatchEvent(new Event('input', { bubbles: true }));
            owedInput.style.transition = 'box-shadow 0.3s ease';
            owedInput.style.boxShadow = '0 0 0 2px var(--positive)';
            setTimeout(() => owedInput.style.boxShadow = 'none', 1500);
        }
    } else {
        sharedFields?.classList.add('hidden');
        if (owedInput) {
            owedInput.value = '';
            delete owedInput.dataset.autoSynced;
            owedInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (debtorInput) debtorInput.value = '';
    }
    updateCCInstallmentsPreview(false);
});

(() => {
    const MAX_SHARED_DEBTORS = 19; // Hasta 20 participantes incluyéndote
    const fieldsBoxEl = () => document.getElementById('shared-expense-fields');
    const extraListEl = () => document.getElementById('shared-extra-debtors-list');
    const summaryEl = () => document.getElementById('shared-split-summary');
    const firstOwedEl = () => document.getElementById('shared-owed-amount');
    const firstNameEl = () => document.getElementById('shared-debtor-name');
    const getExtraRows = () => Array.from(extraListEl()?.querySelectorAll('.shared-extra-debtor-row') || []);

    // Modos: 'auto_single' (100% inicial en 1 persona), 'equal_with_me' (÷N incluyéndote), 'equal_100' (100% ÷N solo ellos), 'custom'
    let splitMode = 'auto_single';
    let isApplyingSplit = false;
    let isNotifyingTray = false;

    const notifySharedTraySync = () => {
        if (isNotifyingTray) return;
        const nameInp = firstNameEl();
        if (!nameInp) return;
        isNotifyingTray = true;
        try {
            nameInp.dispatchEvent(new Event('input', { bubbles: true }));
        } finally {
            isNotifyingTray = false;
        }
    };

    const ensureEqualStepperBar = () => {
        const fieldsBox = fieldsBoxEl();
        if (!fieldsBox) return null;
        let bar = document.getElementById('shared-equal-stepper-bar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'shared-equal-stepper-bar';
            bar.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:12px; background:var(--card-inner-bg, var(--card-bg)); border:1px solid var(--border-color);';
            bar.innerHTML = `
                <div style="min-width:0; flex:1;">
                    <span style="display:block; font-size:0.6875rem; font-weight:800; color:var(--text-main);">Dividir en partes iguales</span>
                    <small id="shared-stepper-hint" style="display:block; font-size:0.6562rem; color:var(--text-muted); font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></small>
                </div>
                <div style="display:inline-flex; align-items:center; gap:6px; flex-shrink:0;">
                    <button type="button" id="btn-shared-people-minus" class="mini-action-btn" aria-label="Menos personas" style="width:30px; height:30px; min-height:30px; padding:0; justify-content:center; border-radius:9px; font-size:max(16px, 1rem); font-weight:800;">−</button>
                    <span id="shared-people-count" style="min-width:22px; text-align:center; font-size:0.875rem; font-weight:900; color:var(--accent);">1</span>
                    <button type="button" id="btn-shared-people-plus" class="mini-action-btn" aria-label="Más personas" style="width:30px; height:30px; min-height:30px; padding:0; justify-content:center; border-radius:9px; font-size:max(16px, 1rem); font-weight:800;">+</button>
                </div>
            `;
            fieldsBox.insertBefore(bar, fieldsBox.firstChild);
        }
        return bar;
    };

    const styleModePill = (btn, isActive) => {
        if (!btn) return;
        btn.style.borderColor = isActive ? 'var(--accent)' : '';
        btn.style.background = isActive ? 'var(--accent-soft)' : '';
        btn.style.color = isActive ? 'var(--accent)' : '';
    };

    const syncQuickSplitButtons = () => {
        ensureEqualStepperBar();
        const extraCount = getExtraRows().length;
        const debtorCount = extraCount + 1;
        const totalParticipants = debtorCount + 1;
        const totalAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
        const halfBtn = document.getElementById('btn-shared-half-quick');
        const fullBtn = document.getElementById('btn-shared-full-quick');
        const fieldsBox = fieldsBoxEl();
        const countEl = document.getElementById('shared-people-count');
        const hintEl = document.getElementById('shared-stepper-hint');
        const minusBtn = document.getElementById('btn-shared-people-minus');
        const plusBtn = document.getElementById('btn-shared-people-plus');

        if (halfBtn) {
            halfBtn.textContent = debtorCount === 1 ? '50%' : `÷${totalParticipants}`;
            halfBtn.title = `Dividir en ${totalParticipants} partes iguales (tú + ${debtorCount} ${debtorCount === 1 ? 'persona' : 'personas'})`;
            styleModePill(halfBtn, splitMode === 'equal_with_me');
        }
        if (fullBtn) {
            fullBtn.textContent = debtorCount === 1 ? '100%' : `100% (÷${debtorCount})`;
            fullBtn.title = debtorCount === 1
                ? 'Te deben el 100% del total'
                : `Te deben el 100% repartido entre ${debtorCount} personas`;
            styleModePill(fullBtn, splitMode === 'equal_100' || splitMode === 'auto_single');
        }

        if (countEl && hintEl) {
            if (splitMode === 'equal_with_me') {
                const perPerson = totalAmt > 0 ? round2(totalAmt / totalParticipants) : 0;
                countEl.textContent = String(totalParticipants);
                hintEl.textContent = `Tú + ${debtorCount} ${debtorCount === 1 ? 'persona' : 'personas'}${perPerson > 0 ? ` · ${formatMoney(perPerson)} c/u` : ''}`;
            } else if (splitMode === 'equal_100' || splitMode === 'auto_single') {
                const perPerson = totalAmt > 0 ? round2(totalAmt / debtorCount) : 0;
                countEl.textContent = String(debtorCount);
                hintEl.textContent = debtorCount === 1
                    ? `100% para 1 persona${perPerson > 0 ? ` · ${formatMoney(perPerson)}` : ''}`
                    : `100% entre ${debtorCount} personas${perPerson > 0 ? ` · ${formatMoney(perPerson)} c/u` : ''}`;
            } else {
                countEl.textContent = String(totalParticipants);
                hintEl.textContent = `Manual · toca +/− o ${debtorCount === 1 ? '50%' : `÷${totalParticipants}`} para igualar`;
            }
        }

        if (minusBtn) {
            const atMin = (splitMode === 'equal_100' || splitMode === 'auto_single') && debtorCount <= 1;
            minusBtn.disabled = atMin;
            minusBtn.style.opacity = atMin ? '0.42' : '1';
        }
        if (plusBtn) {
            const atMax = debtorCount >= MAX_SHARED_DEBTORS;
            plusBtn.disabled = atMax;
            plusBtn.style.opacity = atMax ? '0.42' : '1';
        }
        if (fieldsBox) {
            fieldsBox.style.paddingBottom = extraCount > 0 ? '34px' : '18px';
        }
    };

    const syncSharedDebtorsSummary = () => {
        const list = extraListEl();
        const sumLabel = summaryEl();
        const mainOwedInp = firstOwedEl();
        if (!list || !sumLabel) return;

        syncQuickSplitButtons();

        const extraRows = getExtraRows();
        const totalAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
        const firstOwed = parseMoneyInput(mainOwedInp?.value || '0');

        if (extraRows.length === 0) {
            if (totalAmt > 0 && firstOwed > 0) {
                const myShare = round2(totalAmt - firstOwed);
                sumLabel.innerHTML = myShare >= 0
                    ? `Tu gasto: <b>${formatMoney(myShare)}</b> · Por cobrar: <b>${formatMoney(firstOwed)}</b>`
                    : `<span style="color:var(--negative);">Supera el monto real</span>`;
            } else {
                sumLabel.textContent = '';
            }
            return;
        }

        let extraSum = 0;
        extraRows.forEach(row => {
            const val = parseMoneyInput(row.querySelector('.shared-extra-amount')?.value || '0');
            extraSum = round2(extraSum + val);
        });

        const combinedOwed = round2(firstOwed + extraSum);
        const myShare = round2(totalAmt - combinedOwed);

        if (combinedOwed > round2(totalAmt + 0.01) && totalAmt > 0) {
            sumLabel.innerHTML = `<span style="color:var(--negative);">Total por cobrar (${formatMoney(combinedOwed)}) supera el gasto (${formatMoney(totalAmt)})</span>`;
        } else {
            sumLabel.innerHTML = `Total por cobrar (${extraRows.length + 1} personas): <b>${formatMoney(combinedOwed)}</b>${totalAmt > 0 ? ` · Tu gasto: <b>${formatMoney(Math.max(0, myShare))}</b>` : ''}`;
        }
    };

    const applyEqualSplitAcrossDebtors = (includeMe = true) => {
        const owedInp = firstOwedEl();
        if (!owedInp) return;

        splitMode = includeMe ? 'equal_with_me' : 'equal_100';
        delete owedInp.dataset.autoSynced;

        const totalAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
        const extraRows = getExtraRows();
        const allInputs = [owedInp, ...extraRows.map(r => r.querySelector('.shared-extra-amount')).filter(Boolean)];
        const debtorCount = allInputs.length;

        if (totalAmt > 0) {
            const divisor = includeMe ? (debtorCount + 1) : debtorCount;
            const baseShare = round2(totalAmt / divisor);

            isApplyingSplit = true;
            try {
                allInputs.forEach((inp, idx) => {
                    let shareVal = baseShare;
                    if (!includeMe && idx === debtorCount - 1) {
                        shareVal = Math.max(0, round2(totalAmt - round2(baseShare * (debtorCount - 1))));
                    }
                    inp.value = formatNumberInput(shareVal);
                });
            } finally {
                isApplyingSplit = false;
            }
        }

        syncSharedDebtorsSummary();
        notifySharedTraySync();
    };

    const renumberExtraDebtorRows = () => {
        getExtraRows().forEach((row, idx) => {
            const titleEl = row.querySelector('.shared-extra-row-title');
            if (titleEl) titleEl.textContent = `Persona ${idx + 2}`;
        });
    };

    const createExtraDebtorRow = (nameVal = '', amtVal = '', { scrollIntoView = false, silent = false } = {}) => {
        const list = extraListEl();
        if (!list) return null;

        const row = document.createElement('div');
        row.className = 'shared-extra-debtor-row';
        row.style.cssText = 'padding:11px 12px; border-radius:14px; background:var(--card-bg); border:1px solid var(--border-color); display:flex; flex-direction:column; gap:10px;';

        const topBar = document.createElement('div');
        topBar.style.cssText = 'display:flex; justify-content:space-between; align-items:center; gap:8px; padding-bottom:6px; border-bottom:1px dashed var(--border-color);';

        const rowTitle = document.createElement('span');
        rowTitle.className = 'shared-extra-row-title';
        rowTitle.style.cssText = 'font-size:0.6875rem; font-weight:800; color:var(--accent); text-transform:uppercase; letter-spacing:0.35px;';
        rowTitle.textContent = `Persona ${getExtraRows().length + 2}`;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'mini-action-btn';
        removeBtn.style.cssText = 'padding:3px 9px; min-height:26px; font-size:0.6875rem; font-weight:700; color:var(--negative); border-color:rgba(239,68,68,0.24); border-radius:9px;';
        removeBtn.textContent = 'Quitar';
        removeBtn.addEventListener('click', () => {
            row.remove();
            renumberExtraDebtorRows();
            if (splitMode === 'equal_with_me') {
                applyEqualSplitAcrossDebtors(true);
            } else if (splitMode === 'equal_100') {
                applyEqualSplitAcrossDebtors(false);
            } else {
                syncSharedDebtorsSummary();
                notifySharedTraySync();
            }
        });

        topBar.appendChild(rowTitle);
        topBar.appendChild(removeBtn);

        const amtGroup = document.createElement('div');
        amtGroup.className = 'form-group';
        amtGroup.style.marginBottom = '0';

        const amtLabel = document.createElement('label');
        amtLabel.textContent = 'Monto que te debe ($)';

        const amtInp = document.createElement('input');
        amtInp.type = 'text';
        amtInp.className = 'modal-input money-input shared-extra-amount';
        amtInp.inputMode = 'decimal';
        amtInp.placeholder = '0,00';
        amtInp.style.cssText = 'width:100%; font-size:max(16px, 1rem) !important;';
        amtInp.value = amtVal !== '' && amtVal !== null && amtVal !== undefined ? formatNumberInput(amtVal) : '';
        amtInp.addEventListener('input', () => {
            if (!isApplyingSplit) splitMode = 'custom';
            syncSharedDebtorsSummary();
            notifySharedTraySync();
        });

        amtGroup.appendChild(amtLabel);
        amtGroup.appendChild(amtInp);

        const nameGroup = document.createElement('div');
        nameGroup.className = 'form-group';
        nameGroup.style.marginBottom = '0';

        const nameLabel = document.createElement('label');
        nameLabel.textContent = '¿Quién te debe?';

        const nameInp = document.createElement('input');
        nameInp.type = 'text';
        nameInp.className = 'modal-input shared-extra-name';
        nameInp.placeholder = 'Ej. María';
        nameInp.style.cssText = 'width:100%; font-size:max(16px, 1rem) !important;';
        nameInp.value = nameVal;
        nameInp.addEventListener('input', () => {
            notifySharedTraySync();
        });

        nameGroup.appendChild(nameLabel);
        nameGroup.appendChild(nameInp);

        row.appendChild(topBar);
        row.appendChild(amtGroup);
        row.appendChild(nameGroup);
        list.appendChild(row);

        if (!silent) {
            syncSharedDebtorsSummary();
            notifySharedTraySync();
        }
        if (scrollIntoView) {
            requestAnimationFrame(() => {
                row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            });
        }
        return row;
    };

    const handleStepperDelta = (delta) => {
        const extraRows = getExtraRows();
        const debtorCount = extraRows.length + 1;

        if (delta > 0) {
            if (debtorCount >= MAX_SHARED_DEBTORS) return;
            // De 1 (100% para 1 persona) -> 2 (50/50 tú + 1 persona) sin abrir tarjeta extra todavía
            if (debtorCount === 1 && (splitMode === 'auto_single' || splitMode === 'equal_100')) {
                applyEqualSplitAcrossDebtors(true);
                return;
            }
            const use100 = splitMode === 'equal_100';
            createExtraDebtorRow('', '', { scrollIntoView: true, silent: true });
            applyEqualSplitAcrossDebtors(!use100);
        } else {
            if (splitMode === 'equal_100') {
                if (debtorCount <= 1) return;
                extraRows[extraRows.length - 1]?.remove();
                renumberExtraDebtorRows();
                applyEqualSplitAcrossDebtors(false);
            } else {
                if (debtorCount > 1) {
                    extraRows[extraRows.length - 1]?.remove();
                    renumberExtraDebtorRows();
                    applyEqualSplitAcrossDebtors(true);
                } else if (splitMode === 'equal_with_me' || splitMode === 'custom') {
                    // De 2 (50/50) -> 1 (100% para esa persona)
                    applyEqualSplitAcrossDebtors(false);
                }
            }
        }
    };

    const handleAddDebtorClick = () => {
        const owedInp = firstOwedEl();
        if (!owedInp) return;

        const existingExtras = getExtraRows();
        const prevDebtorCount = existingExtras.length + 1;
        if (prevDebtorCount >= MAX_SHARED_DEBTORS) return;

        if (splitMode === 'auto_single' || splitMode === 'equal_with_me') {
            createExtraDebtorRow('', '', { scrollIntoView: true, silent: true });
            applyEqualSplitAcrossDebtors(true);
            return;
        }
        if (splitMode === 'equal_100') {
            createExtraDebtorRow('', '', { scrollIntoView: true, silent: true });
            applyEqualSplitAcrossDebtors(false);
            return;
        }

        // Modo custom: si ya escribieron una fracción exacta (ej. total ÷ 4 en Persona 1), replica esa misma porción
        const totalAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
        const firstOwed = parseMoneyInput(owedInp.value || '0');
        const newDebtorCount = prevDebtorCount + 1;
        const currentAmounts = [
            firstOwed,
            ...existingExtras.map(r => parseMoneyInput(r.querySelector('.shared-extra-amount')?.value || '0'))
        ];

        const allUniformPositive = firstOwed > 0 && currentAmounts.every(a => Math.abs(a - firstOwed) <= 1);
        if (totalAmt > 0 && allUniformPositive && round2(firstOwed * newDebtorCount) <= round2(totalAmt + 0.05)) {
            const impliedDivisor = Math.round(totalAmt / firstOwed);
            const matchesCleanFraction = impliedDivisor >= newDebtorCount
                && impliedDivisor <= (MAX_SHARED_DEBTORS + 1)
                && Math.abs(round2(totalAmt / impliedDivisor) - firstOwed) <= 1;

            if (matchesCleanFraction) {
                createExtraDebtorRow('', firstOwed, { scrollIntoView: true, silent: true });
                if (newDebtorCount === impliedDivisor - 1) splitMode = 'equal_with_me';
                else if (newDebtorCount === impliedDivisor) splitMode = 'equal_100';
                syncSharedDebtorsSummary();
                notifySharedTraySync();
                return;
            }
        }

        createExtraDebtorRow('', '', { scrollIntoView: true });
    };

    document.addEventListener('lumen:tx-modal-open', () => {
        splitMode = 'auto_single';
        const list = extraListEl();
        if (list) list.innerHTML = '';
        const sumEl = summaryEl();
        if (sumEl) sumEl.textContent = '';
        syncQuickSplitButtons();
    });

    document.addEventListener('click', (e) => {
        if (e.target.closest('#btn-add-shared-debtor')) {
            e.preventDefault();
            handleAddDebtorClick();
        } else if (e.target.closest('#btn-shared-people-plus')) {
            e.preventDefault();
            handleStepperDelta(1);
        } else if (e.target.closest('#btn-shared-people-minus')) {
            e.preventDefault();
            handleStepperDelta(-1);
        } else if (e.target.closest('#btn-shared-half-quick')) {
            e.preventDefault();
            applyEqualSplitAcrossDebtors(true);
        } else if (e.target.closest('#btn-shared-full-quick')) {
            e.preventDefault();
            applyEqualSplitAcrossDebtors(false);
        }
    });

    document.addEventListener('input', (e) => {
        if (!e.target) return;
        if (e.target.id === 'shared-owed-amount') {
            if (!isApplyingSplit) {
                const totalAmt = parseMoneyInput(document.getElementById('amount')?.value || '0');
                const curVal = parseMoneyInput(e.target.value || '0');
                const isInitialAutoFill = e.target.dataset.autoSynced === '1'
                    && !e.isTrusted
                    && getExtraRows().length === 0
                    && totalAmt > 0
                    && Math.abs(curVal - totalAmt) <= 0.01;
                if (isInitialAutoFill) {
                    splitMode = 'auto_single';
                } else {
                    delete e.target.dataset.autoSynced;
                    splitMode = 'custom';
                }
            }
            syncSharedDebtorsSummary();
        } else if (e.target.id === 'amount') {
            const sharedOn = !!document.getElementById('is-shared-expense')?.checked;
            const owedInp = firstOwedEl();
            if (sharedOn && owedInp) {
                if (splitMode === 'equal_with_me') {
                    applyEqualSplitAcrossDebtors(true);
                    return;
                }
                if (splitMode === 'equal_100') {
                    applyEqualSplitAcrossDebtors(false);
                    return;
                }
                if (splitMode === 'auto_single' && owedInp.dataset.autoSynced === '1' && getExtraRows().length === 0) {
                    isApplyingSplit = true;
                    try {
                        owedInp.value = e.target.value || '';
                    } finally {
                        isApplyingSplit = false;
                    }
                    syncSharedDebtorsSummary();
                    notifySharedTraySync();
                    return;
                }
            }
            syncSharedDebtorsSummary();
        }
    });

    document.getElementById('is-shared-expense')?.addEventListener('change', (e) => {
        if (!e.target.checked) {
            splitMode = 'auto_single';
            const list = extraListEl();
            if (list) list.innerHTML = '';
            const sumEl = summaryEl();
            if (sumEl) sumEl.textContent = '';
            syncQuickSplitButtons();
            notifySharedTraySync();
        } else {
            const owedInp = firstOwedEl();
            splitMode = owedInp?.dataset.autoSynced === '1' ? 'auto_single' : 'custom';
            syncSharedDebtorsSummary();
            notifySharedTraySync();
        }
    });
})();

// --- EL CONTROLADOR MAESTRO DEL MODAL (AQUÍ ESTABA EL ERROR VISUAL) ---
typeSelect?.addEventListener('change', () => {
                const accEl = document.getElementById('account'), budgetGroup = document.getElementById('group-budgeted-amount'), payrollShortcut = document.getElementById('quick-payroll-shortcut');
                const splitBtn = document.getElementById('btn-open-split-modal');
                const sharedWrap = document.getElementById('shared-expense-wrapper');
                if (typeSelect.value === 'expense') {
                    sharedWrap?.classList.remove('hidden');
                } else {
                    sharedWrap?.classList.add('hidden');
                    const sharedSwitch = document.getElementById('is-shared-expense');
                    if (sharedSwitch) { sharedSwitch.checked = false; sharedSwitch.dispatchEvent(new Event('change')); }
                    const surAmtEl = document.getElementById('tx-expense-surcharge-amount');
                    const surDescEl = document.getElementById('tx-expense-surcharge-desc');
                    if (surAmtEl) surAmtEl.value = '';
                    if (surDescEl) surDescEl.value = '';
                    document.getElementById('tx-expense-surcharge-box')?.classList.add('hidden');
                    document.getElementById('tx-expense-surcharge-fields')?.classList.add('hidden');
                    document.getElementById('tx-expense-surcharge-badge')?.classList.add('hidden');
                    const coinChkEl = document.getElementById('is-coin-round');
                    if (coinChkEl && coinChkEl.checked) { coinChkEl.checked = false; }
                    document.getElementById('coin-round-fields')?.classList.add('hidden');
                }
                if (typeSelect.value !== 'income') {
                    const refChkEl = document.getElementById('tx-is-refund-check');
                    if (refChkEl && refChkEl.checked) { refChkEl.checked = false; }
                    document.getElementById('tx-refund-fields')?.classList.add('hidden');
                    const defChkEl = document.getElementById('tx-defer-next-cycle-check');
                    if (defChkEl && defChkEl.checked) { defChkEl.checked = false; }
                    document.getElementById('tx-payroll-settlement-box')?.classList.add('hidden');
                }
                if (typeSelect.value !== 'transfer') {
                    const trExEl = document.getElementById('transfer-extra-charges');
                    if (trExEl) trExEl.value = '';
                    const sameBEl = document.getElementById('tx-same-bank-transfer');
                    if (sameBEl && sameBEl.checked) { sameBEl.checked = false; }
                }

    const submitBtn = document.querySelector('#transaction-modal button[type="submit"]');
    const modalContent = document.querySelector('#transaction-modal .modal-content');

    const catEl = document.getElementById('trans-category');
    if (typeSelect.value === 'transfer') {
        if (submitBtn) { submitBtn.style.backgroundColor = 'var(--accent)'; submitBtn.innerText = 'Guardar Transferencia'; }
        if (splitBtn) splitBtn.classList.add('hidden');
        if (catEl) { catEl.required = false; catEl.value = ''; }
        renderAccountSelects(false); if (accEl) accEl.value = getDefaultAccountId(true);
        toAccountGroup?.classList.remove('hidden'); categoryGroup?.classList.add('hidden'); budgetGroup?.classList.add('hidden'); payrollShortcut?.classList.add('hidden');
        document.getElementById('label-account').innerText = 'Cuenta Origen';
        updateTransferAllocationUI();
        updateCCInstallmentsPreview(true);
    } else if (typeSelect.value === 'income') {
        if (submitBtn) { submitBtn.style.backgroundColor = 'var(--positive)'; submitBtn.innerText = 'Guardar Ingreso'; }
        if (splitBtn) splitBtn.classList.remove('hidden');
        if (catEl) catEl.required = false;
        renderAccountSelects(true); if (accEl) accEl.value = getDefaultAccountId(true);
        toAccountGroup?.classList.add('hidden'); categoryGroup?.classList.remove('hidden'); budgetGroup?.classList.remove('hidden'); payrollShortcut?.classList.remove('hidden'); ccInstallmentsBox?.classList.add('hidden');
        document.getElementById('label-account').innerText = 'Cuenta Destino'; renderCategoryOptions('income');
    } else {
        if (submitBtn) { submitBtn.style.backgroundColor = 'var(--negative)'; submitBtn.innerText = 'Guardar Gasto'; }
        if (splitBtn) splitBtn.classList.remove('hidden');
        if (catEl) catEl.required = false;
        renderAccountSelects(false); if (accEl) accEl.value = getDefaultAccountId(false);
        toAccountGroup?.classList.add('hidden'); categoryGroup?.classList.remove('hidden'); budgetGroup?.classList.remove('hidden'); payrollShortcut?.classList.add('hidden');
        document.getElementById('label-account').innerText = 'Cuenta / Tarjeta'; renderCategoryOptions('expense'); updateCCInstallmentsPreview(true);
    }
    if (typeof updateTransferAllocationUI === 'function') updateTransferAllocationUI();
    userEditedBudgetField = false;
    autoFillBudgetedAmountForTransaction(true);
});

['input', 'change', 'blur'].forEach(evt => {
    document.getElementById('amount')?.addEventListener(evt, () => {
        updateCCInstallmentsPreview(false);
        renderTxBudgetVariancePreview();
        requestAnimationFrame(renderTxBudgetVariancePreview);
    });
});

const renderOmniSubscriptionSuggestions = (rawText) => {
    const descInput = document.getElementById('description');
    if (!descInput) return;

    let suggestBox = document.getElementById('omni-sub-suggest-box');
    if (!suggestBox) {
        suggestBox = document.createElement('div');
        suggestBox.id = 'omni-sub-suggest-box';
        suggestBox.className = 'hidden';
        suggestBox.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;';
        const parentGroup = descInput.closest('.form-group') || descInput.parentElement;
        parentGroup?.appendChild(suggestBox);
    }

    const currentType = typeSelect ? typeSelect.value : document.getElementById('type')?.value;
    const editId = document.getElementById('edit-id')?.value;
    const query = (rawText || '').trim().toLowerCase();

    if (editId || (currentType !== 'expense' && currentType !== 'income') || query.length < 2) {
        suggestBox.classList.add('hidden');
        suggestBox.innerHTML = '';
        return;
    }

    const activeSubs = (financeData.subscriptions || []).filter(s =>
        s && s.status === 'active' && !s.isPatrimonialOnly &&
        (s.type === 'income' ? 'income' : 'expense') === currentType
    );
    const matches = activeSubs.filter(s => {
        const cleanName = stripLeadingEmoji(s.name || '').trim().toLowerCase();
        return cleanName.includes(query) || (query.length >= 3 && query.includes(cleanName));
    });

    if (matches.length === 0) {
        suggestBox.classList.add('hidden');
        suggestBox.innerHTML = '';
        return;
    }

    const escS = window.escapeHtml || ((s) => String(s ?? ''));
    const escSA = window.escapeAttr || escS;
    suggestBox.classList.remove('hidden');
    suggestBox.innerHTML = matches.slice(0, 3).map(sub => {
        const cleanName = escS(stripLeadingEmoji(sub.name));
        const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
        let dateTag = '';
        if (sub.nextBillingDate) {
            const [y, m, d] = sub.nextBillingDate.split('-').map(Number);
            const dt = new Date(y, m - 1, d);
            dateTag = ` - ${d} ${dt.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')}.`;
        }
        return `
            <button type="button" data-omni-sub-id="${escSA(sub.id)}" style="display:inline-flex; align-items:center; gap:5px; padding:5px 10px; border-radius:999px; border:1px solid var(--accent); background:color-mix(in srgb, var(--accent) 12%, var(--card-inner-bg)); color:var(--text-main); font-size:0.7188rem; font-weight:700; cursor:pointer;">
                <span style="color:var(--accent);">↻</span>
                <span>${cleanName} - ${formatMoney(amtCop)}${dateTag}</span>
            </button>
        `;
    }).join('');

    suggestBox.querySelectorAll('[data-omni-sub-id]').forEach(btn => {
        btn.addEventListener('click', () => {
            const subId = btn.getAttribute('data-omni-sub-id');
            const sub = (financeData.subscriptions || []).find(s => String(s.id) === String(subId));
            if (!sub) return;

            pendingOmniSubscriptionId = sub.id;
            descInput.value = stripLeadingEmoji(sub.name);

            const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
            const amtEl = document.getElementById('amount');
            if (amtEl) {
                if (activeTxCurrency !== 'COP') {
                    activeTxCurrency = 'COP';
                    document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(b => b.classList.toggle('active', b.getAttribute('data-curr') === 'COP'));
                    updateTxCurrencyPreview();
                }
                amtEl.value = formatNumberInput(amtCop);
                amtEl.dispatchEvent(new Event('input'));
            }

            const accEl = document.getElementById('account');
            if (accEl && sub.accountId && Array.from(accEl.options).some(o => o.value === sub.accountId)) {
                accEl.value = sub.accountId;
                accEl.dispatchEvent(new Event('change'));
            }

            const catEl = document.getElementById('trans-category');
            if (catEl && sub.category) {
                const baseCat = String(sub.category).split('::')[0];
                const baseSub = sub.subcategory || (String(sub.category).includes('::') ? String(sub.category).split('::')[1] : 'General');
                const targetCat = `${baseCat}::${baseSub}`;
                if (Array.from(catEl.options).some(o => o.value === targetCat)) {
                    catEl.value = targetCat;
                    catEl.dispatchEvent(new Event('change'));
                } else if (Array.from(catEl.options).some(o => o.value === `${baseCat}::General`)) {
                    catEl.value = `${baseCat}::General`;
                    catEl.dispatchEvent(new Event('change'));
                }
            }

            suggestBox.classList.add('hidden');
            suggestBox.innerHTML = '';
        });
    });
};

let _isApplyingTxAutoPred = false;
let _autoPredBaselineCat = '';
let _humanPickerTapTs = 0;
window._txUserLockedCategory = false;
window._txUserLockedAccount = false;
window._txCatWasAutoPredicted = false;

(() => {
    const markPickerTap = (ev) => {
        if (ev.isTrusted && ev.target?.closest?.('#bento-picker-modal')) _humanPickerTapTs = Date.now();
    };
    document.addEventListener('pointerdown', markPickerTap, true);
    document.addEventListener('click', markPickerTap, true);

    document.getElementById('trans-category')?.addEventListener('change', (ev) => {
        if (_isApplyingTxAutoPred) return;
        if (ev.isTrusted || (Date.now() - _humanPickerTapTs < 700)) {
            window._txUserLockedCategory = true;
            window._txCatWasAutoPredicted = false;
        } else if (!window._txUserLockedCategory && !window._txCatWasAutoPredicted) {
            _autoPredBaselineCat = ev.target?.value || '';
        }
    });
    document.getElementById('account')?.addEventListener('change', (ev) => {
        if (_isApplyingTxAutoPred) return;
        if (ev.isTrusted || (Date.now() - _humanPickerTapTs < 700)) {
            window._txUserLockedAccount = true;
        }
    });
    const resetAutoPredLocks = (lockIfPrefilled = false) => {
        const catVal = document.getElementById('trans-category')?.value || '';
        const editVal = document.getElementById('edit-id')?.value || '';
        window._txCatWasAutoPredicted = false;
        window._txUserLockedCategory = Boolean(editVal || (lockIfPrefilled && catVal));
        window._txUserLockedAccount = Boolean(editVal);
        _autoPredBaselineCat = catVal;
    };
    document.addEventListener('lumen:tx-modal-open', () => resetAutoPredLocks(true));
    document.getElementById('type')?.addEventListener('change', () => setTimeout(() => resetAutoPredLocks(false), 0));

    const isIOSWebKit = /iPad|iPhone|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let iosKbBlurTimer = null;
    const isNativeKbField = (el) => Boolean(
        el && (el.tagName === 'TEXTAREA' || (
            el.tagName === 'INPUT' && !el.readOnly && !el.disabled && el.id !== 'amount' &&
            !['checkbox', 'radio', 'button', 'submit', 'hidden', 'range', 'file', 'date', 'time', 'month'].includes(String(el.type || 'text').toLowerCase())
        ))
    );
    document.addEventListener('focusin', (ev) => {
        if (!isIOSWebKit) return;
        const m = document.getElementById('transaction-modal');
        if (!m || m.classList.contains('hidden') || !ev.target?.closest?.('#transaction-modal')) return;
        if (!isNativeKbField(ev.target)) return;
        if (iosKbBlurTimer) { clearTimeout(iosKbBlurTimer); iosKbBlurTimer = null; }
        m.setAttribute('data-ios-kb', '1');
        const target = ev.target;
        setTimeout(() => {
            if (document.activeElement !== target) return;
            const scroller = m.querySelector('.tx-form-scroll');
            if (!scroller) return;
            const sRect = scroller.getBoundingClientRect();
            const tRect = target.getBoundingClientRect();
            if (tRect.bottom > sRect.bottom - 14 || tRect.top < sRect.top + 10) {
                const delta = (tRect.top - sRect.top) - Math.max(20, (sRect.height - tRect.height) * 0.3);
                scroller.scrollTo({ top: Math.max(0, scroller.scrollTop + delta), behavior: 'smooth' });
            }
        }, 130);
    }, true);
    document.addEventListener('focusout', (ev) => {
        if (!isIOSWebKit || !ev.target?.closest?.('#transaction-modal')) return;
        if (iosKbBlurTimer) clearTimeout(iosKbBlurTimer);
        iosKbBlurTimer = setTimeout(() => {
            const m = document.getElementById('transaction-modal');
            if (!m) return;
            const act = document.activeElement;
            if (!act || !act.closest?.('#transaction-modal') || !isNativeKbField(act)) {
                m.removeAttribute('data-ios-kb');
                if (window.scrollY !== 0) window.scrollTo(0, 0);
            }
        }, 90);
    }, true);
    document.addEventListener('lumen:tx-modal-close', () => {
        document.getElementById('transaction-modal')?.removeAttribute('data-ios-kb');
    });
})();

const normAutoPredText = (s) => (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(String(s || '')) : String(s || ''))
    .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

const AUTO_PRED_STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'por', 'para', 'con', 'sin', 'en', 'al', 'y', 'o', 'a']);

const resolveInferredCategoryOption = (inferredCatName, rawProbeText, catSelect) => {
    if (!inferredCatName || !catSelect) return null;
    const targetCatNorm = normAutoPredText(inferredCatName);
    const probeNorm = normAutoPredText(rawProbeText);
    const catOpts = Array.from(catSelect.options).filter(o => {
        if (!o.value || !o.value.includes('::')) return false;
        return normAutoPredText(o.value.split('::')[0]) === targetCatNorm;
    });
    if (catOpts.length === 0) return null;
    const pickSub = (re) => catOpts.find(o => re.test(normAutoPredText(o.value.split('::')[1] || '')))?.value || null;
    if (targetCatNorm === 'alimentacion') {
        if (/\b(d1|ara|olimpica|jumbo|exito|carulla|makro|alkosto|mercado|supermercado|minimercado|fruver|carniceria|verdur\w*)\b/.test(probeNorm)) {
            const mOpt = pickSub(/mercado|super/); if (mOpt) return mOpt;
        } else if (/\b(tienda|gaseosa\w*|mecato)\b/.test(probeNorm)) {
            const tOpt = pickSub(/tienda/); if (tOpt) return tOpt;
        } else if (/\b(crepes|mcdonalds|burger|kfc|pizza\w*|restaurante\w*|cafe\w*|cafeteria|starbucks|juan\s+valdez|tostao|oma|panaderia|pasteleri\w*|reposteri\w*|desayuno\w*|almuerzo\w*|cena\w*|corrientazo\w*|onces|merienda|tamal\w*|empanad\w*|arepa\w*|bunuelo\w*|pandebono\w*|lechona|bandeja|asadero|pollo\w*|hamburgues\w*|perro\s+caliente|salchipap\w*|sanduche|sandwich|sushi|taco\w*|burrito\w*|helad\w*|postre\w*|domicilio\w*|rappi|didifood)\b/.test(probeNorm)) {
            const rOpt = pickSub(/restaurante|cafe|comida|domicilio|salida/); if (rOpt) return rOpt;
        }
    } else if (targetCatNorm === 'vivienda y servicios') {
        if (/\b(arriendo|alquiler|hipoteca)\b/.test(probeNorm)) {
            const aOpt = pickSub(/arriendo|alquiler|hipoteca/); if (aOpt) return aOpt;
        } else if (/\b(agua|acueducto|luz|energia|gas|vanti|internet|claro|tigo|movistar|wom|etb)\b/.test(probeNorm)) {
            const sOpt = pickSub(/servicio|publico|internet/); if (sOpt) return sOpt;
        }
    } else if (targetCatNorm === 'transporte') {
        if (/\b(gasolina|combustible|eds|terpel|primax|biomax|texaco)\b/.test(probeNorm)) {
            const gOpt = pickSub(/gasolina|combustible/); if (gOpt) return gOpt;
        }
    }
    return (catOpts.find(o => o.value.endsWith('::General')) || catOpts[0])?.value || null;
};

const applyPredictedAccountAndCategory = (sourceEl, bestAcc, bestCat, opts = {}) => {
    const catSelect = document.getElementById('trans-category');
    const accSelect = document.getElementById('account');
    let aiActed = false;
    _isApplyingTxAutoPred = true;
    try {
        if (!window._txUserLockedAccount && bestAcc && accSelect && accSelect.value !== bestAcc && Array.from(accSelect.options).some(o => o.value === bestAcc)) {
            accSelect.value = bestAcc;
            accSelect.dispatchEvent(new Event('change'));
            aiActed = true;
        }
        if (!window._txUserLockedCategory && catSelect) {
            if (bestCat && Array.from(catSelect.options).some(o => o.value === bestCat)) {
                if (catSelect.value !== bestCat) {
                    window._txCatWasAutoPredicted = true;
                    catSelect.value = bestCat;
                    catSelect.dispatchEvent(new Event('change'));
                    aiActed = true;
                }
            } else if (!bestCat && opts.allowRevert && window._txCatWasAutoPredicted) {
                const fallbackCat = (_autoPredBaselineCat && Array.from(catSelect.options).some(o => o.value === _autoPredBaselineCat)) ? _autoPredBaselineCat : '';
                window._txCatWasAutoPredicted = false;
                if (catSelect.value !== fallbackCat) {
                    catSelect.value = fallbackCat;
                    catSelect.dispatchEvent(new Event('change'));
                }
            }
        }
    } finally {
        _isApplyingTxAutoPred = false;
    }
    if (aiActed && sourceEl) {
        sourceEl.style.transition = 'box-shadow 0.25s ease';
        sourceEl.style.boxShadow = '0 0 0 2px var(--positive)';
        setTimeout(() => { sourceEl.style.boxShadow = 'none'; }, 1800);
    }
};

const runUnifiedTxAutoPredict = (sourceEl) => {
    if (financeData.preferences?.autocompleteEnabled === false) return;
    const currentType = document.getElementById('type')?.value;
    const editId = document.getElementById('edit-id')?.value;
    if (editId || currentType === 'transfer') return;
    const catSelect = document.getElementById('trans-category');
    const descRaw = (document.getElementById('description')?.value || '').trim();
    const merchRaw = (document.getElementById('trans-merchant')?.value || '').trim();
    let bestCat = null, bestAcc = null;

    if (typeof globalThis.LumenRules?.evaluateRulesForDraft === 'function' && (merchRaw.length >= 2 || descRaw.length >= 2)) {
        const ruleHit = globalThis.LumenRules.evaluateRulesForDraft({
            type: currentType,
            merchant: merchRaw,
            description: descRaw
        });
        if (ruleHit && ruleHit.matched) {
            if (ruleHit.category) bestCat = `${ruleHit.category}::${ruleHit.subcategory || 'General'}`;
            if (ruleHit.accountId) bestAcc = ruleHit.accountId;
            if (ruleHit.tag) {
                const tagInp = document.getElementById('trans-tags');
                if (tagInp) {
                    const curTags = String(tagInp.value || '').trim();
                    const tagToken = `#${ruleHit.tag}`;
                    if (!curTags.toLowerCase().includes(tagToken.toLowerCase())) {
                        tagInp.value = curTags ? `${curTags} ${tagToken}` : tagToken;
                        tagInp.dispatchEvent(new Event('input', { bubbles: true }));
                    }
                }
            }
        }
    }

    if ((!bestCat || !bestAcc) && merchRaw.length >= 2 && typeof predictTxDefaultsFromMerchant === 'function') {
        const pred = predictTxDefaultsFromMerchant(merchRaw, currentType);
        if (pred) {
            if (!bestCat && pred.category) bestCat = `${pred.category}::${pred.subcategory || 'General'}`;
            if (!bestAcc && pred.account) bestAcc = pred.account;
        }
    }

    const qNorm = normAutoPredText(descRaw);
    const qTokens = qNorm.split(' ').filter(w => w.length >= 3 && !AUTO_PRED_STOPWORDS.has(w));
    if (!bestCat && descRaw.length >= 3 && qTokens.length > 0) {
        const clearedAt = Number(financeData.preferences?.autocompleteClearedAt || 0);
        const catScores = {}, accScores = {};
        let hitCount = 0;
        (financeData.transactions || []).forEach(t => {
            if (!t || t.isDeleted || t.acMuted || t.isAdjustment || t.isGmfTax || t.isAccountMgmtFee || t.isInterestCharge || t.isAdvanceFeeCharge || t.linkedToTransfer || t.isInternalNovation || t.isDebtRestructure || t.type !== currentType) return;
            if (clearedAt && Number(t.id || 0) < clearedAt) return;
            if (!t.category) return;
            const dNorm = normAutoPredText(t.description || '');
            const mNorm = normAutoPredText(t.merchant || '');
            if (!dNorm && !mNorm) return;
            let weight = 0;
            if ((dNorm && dNorm === qNorm) || (mNorm && mNorm === qNorm)) {
                weight = 8;
            } else if (qNorm.length >= 4 && ((dNorm && dNorm.startsWith(qNorm)) || (mNorm && mNorm.startsWith(qNorm)))) {
                weight = 5;
            } else {
                const words = `${dNorm} ${mNorm}`.trim().split(' ').filter(Boolean);
                const allTokensMatch = qTokens.every(qt => words.some(w => qt.length === 3 ? w === qt : w.startsWith(qt)));
                if (allTokensMatch) weight = 2;
            }
            if (weight > 0) {
                hitCount += 1;
                const catStr = (t.subcategory && t.subcategory !== 'General') ? `${t.category}::${t.subcategory}` : `${t.category}::General`;
                catScores[catStr] = (catScores[catStr] || 0) + weight;
                if (t.account && !String(t.account).startsWith('CxC_')) accScores[t.account] = (accScores[t.account] || 0) + weight;
            }
        });
        if (hitCount > 0) {
            bestCat = Object.keys(catScores).sort((a, b) => catScores[b] - catScores[a])[0] || null;
            if (!bestAcc) bestAcc = Object.keys(accScores).sort((a, b) => accScores[b] - accScores[a])[0] || null;
        }
    }

    if (!bestCat && typeof inferCategoryFromName === 'function') {
        const probeForRegex = descRaw.length >= 3 ? descRaw : (merchRaw.length >= 3 ? merchRaw : '');
        if (probeForRegex) {
            const inferred = inferCategoryFromName(probeForRegex, currentType);
            if (inferred) bestCat = resolveInferredCategoryOption(inferred, probeForRegex, catSelect);
        }
    }

    applyPredictedAccountAndCategory(sourceEl, bestAcc, bestCat, { allowRevert: true });
};

document.getElementById('description')?.addEventListener('input', (e) => {
    const text = e.target.value.trim();
    renderOmniSubscriptionSuggestions(text);
    runUnifiedTxAutoPredict(e.target);
});

const syncTxMerchantFieldUI = () => {
    const grp = document.getElementById('group-tx-merchant');
    const chipsBox = document.getElementById('tx-recent-merchants-chips');
    const inp = document.getElementById('trans-merchant');
    if (!grp) return;
    const txType = document.getElementById('type')?.value || 'expense';
    const isTransfer = txType === 'transfer';
    grp.classList.toggle('hidden', isTransfer);

    if (!chipsBox || isTransfer || financeData.preferences?.autocompleteEnabled === false || typeof getRecentMerchantsCatalog !== 'function') {
        if (chipsBox) {
            chipsBox.classList.add('hidden');
            chipsBox.innerHTML = '';
        }
        return;
    }

    const q = String(inp?.value || '').trim().toLocaleLowerCase('es-CO');
    const list = getRecentMerchantsCatalog(18).filter(m =>
        !q || (m.key.includes(q) && m.key !== q)
    ).slice(0, 6);

    if (list.length === 0) {
        chipsBox.classList.add('hidden');
        chipsBox.innerHTML = '';
        return;
    }

    const escM = window.escapeHtml || ((s) => String(s ?? ''));
    const escMA = window.escapeAttr || escM;
    chipsBox.innerHTML = list.map(m =>
        `<button type="button" class="tx-freq-desc-chip" data-merchant-chip="${escMA(m.name)}">${escM(m.name)}</button>`
    ).join('');
    chipsBox.classList.remove('hidden');
};

document.getElementById('trans-merchant')?.addEventListener('input', (e) => {
    syncTxMerchantFieldUI();
    runUnifiedTxAutoPredict(e.target);
});

document.getElementById('tx-recent-merchants-chips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-merchant-chip]');
    if (!chip) return;
    const inp = document.getElementById('trans-merchant');
    if (!inp) return;
    inp.value = chip.getAttribute('data-merchant-chip') || '';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
});

document.getElementById('type')?.addEventListener('change', syncTxMerchantFieldUI);
document.addEventListener('lumen:tx-modal-open', syncTxMerchantFieldUI);
window.addEventListener('lumen:vault-locked', () => {
    const chipsBox = document.getElementById('tx-recent-merchants-chips');
    if (chipsBox) {
        chipsBox.innerHTML = '';
        chipsBox.classList.add('hidden');
    }
    const inp = document.getElementById('trans-merchant');
    if (inp) inp.value = '';
});

document.getElementById('btn-tx-quick-payroll')?.addEventListener('click', () => {
    const salaryStr = localStorage.getItem('myFinancesSalary');
    if (!salaryStr) { alert("Configura tu Salario en 'Mi Perfil' primero."); return; }
    let config = null;
    try { config = JSON.parse(salaryStr); } catch { config = null; }
    if (!config) { alert("No se pudo leer tu configuración salarial. Guárdala de nuevo en 'Mi Perfil'."); return; }

    const dateVal = document.getElementById('trans-date')?.value || '';
    const refDateObj = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : currentDate;
    const metrics = calculateLaborMetrics(config, refDateObj), isBiweekly = config.frequency === 'biweekly';
    const mId = getMonthId(refDateObj);
    const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(mId, config, metrics) : null;

    const periodVal = !isBiweekly
        ? 'M'
        : ((pSt?.hasSalary && pSt.paid1Q && !pSt.paid2Q)
            ? '2Q'
            : ((pSt?.hasSalary && !pSt.paid1Q && pSt.paid2Q)
                ? '1Q'
                : (refDateObj.getDate() <= (pSt?.splitBoundary || 16) ? '1Q' : '2Q')));
    const baseSlotAmt = isBiweekly ? (periodVal === '1Q' ? metrics.net1Q : metrics.net2Q) : metrics.net;
    const afterAdvAmt = pSt
        ? (isBiweekly ? (periodVal === '1Q' ? pSt.effNet1Q : pSt.effNet2Q) : pSt.netAfterAdvances)
        : baseSlotAmt;
    const applicableAdv = Math.max(0, round2(baseSlotAmt - afterAdvAmt));

    const applyPayrollFill = (finalAmt) => {
        const salCat = financeData.categories.income.find(c => stripLeadingEmoji(c.name) === 'Salario / Nómina');
        if (salCat) {
            const catSel = document.getElementById('trans-category');
            catSel.value = `${salCat.name}::General`;
            catSel.dispatchEvent(new Event('change'));
        }
        const descEl = document.getElementById('description');
        if (descEl) {
            descEl.value = isBiweekly ? `Pago Nómina (${periodVal})` : 'Pago Nómina Mensual';
            descEl.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const perSelEl = document.getElementById('tx-payroll-period-select');
                if (perSelEl && periodVal && perSelEl.value !== periodVal) {
                    perSelEl.value = periodVal;
                    perSelEl.dispatchEvent(new Event('change'));
                }
                const amtEl = document.getElementById('amount');
                if (amtEl) {
                    amtEl.value = formatNumberInput(finalAmt);
                    amtEl.dispatchEvent(new Event('input', { bubbles: true }));
                }
                pendingOmniPayrollLibranza = (metrics.payrollDebtDeductions > 0 || metrics.payrollSavingsDeductions > 0) ? { periodVal, isBiweekly } : null;
    };

    if (applicableAdv > 0 && typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Descontar anticipos',
            subtitle: isBiweekly ? `Nómina ${periodVal}` : 'Nómina mensual',
            message: `Tienes anticipos aplicables por <b>${formatMoney(applicableAdv)}</b> en este periodo.<br><br>¿Deseas descontarlos y registrar <b>${formatMoney(afterAdvAmt)}</b> en lugar de <b>${formatMoney(baseSlotAmt)}</b>?`,
            confirmText: 'Sí, descontar',
            cancelText: 'No descontar',
            danger: false,
            onConfirm: () => applyPayrollFill(afterAdvAmt),
            onCancel: () => applyPayrollFill(baseSlotAmt)
        });
        return;
    }

    applyPayrollFill(baseSlotAmt);
});

document.getElementById('btn-tx-advance-payroll')?.addEventListener('click', () => {
    const catObj = financeData.categories.income.find(c => stripLeadingEmoji(c.name) === 'Salario / Nómina');
    if (catObj) {
        if (!catObj.subcategories.some(s => s.name === 'Anticipo')) {
            catObj.subcategories.push({ name: 'Anticipo', limit: 0, isFixed: false });
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            renderCategoryOptions('income');
        }
        document.getElementById('trans-category').value = `${catObj.name}::Anticipo`;
    }
    document.getElementById('description').value = 'Anticipo de Nómina';
    document.getElementById('amount').focus();
    document.getElementById('trans-category').dispatchEvent(new Event('change'));
});

// --- LÓGICA DE SPLIT (DIVISIÓN DE TRANSACCIONES) ---
let splitState = { baseAmount: 0, type: 'expense', items: [] };

const renderSplitItems = () => {
    const container = document.getElementById('split-items-container');
    if (!container) return;
    container.innerHTML = '';

    let assigned = 0;
    const assetsAcc = sortAlphabeticallyWithDefault(
        financeData.customAccounts.filter(a =>
            (a.category === 'asset' && !a.id.startsWith('CxC_')) ||
            (splitState.type === 'expense' && (a.category === 'credit_card' || a.debtType === 'revolving'))
        )
    );
    const escSp = window.escapeHtml || ((s) => String(s ?? ''));
    const escSpA = window.escapeAttr || escSp;
    const accOptionsHtml = assetsAcc.map(a => `<option value="${escSpA(a.id)}">${escSp(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`).join('');

    let catOptionsHtml = '';
    [...(financeData.categories[splitState.type] || [])].filter(c => !c.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es')).forEach(cat => {
        const cleanCat = escSp(cleanCatName(cat.name));
        const cleanCatAttr = escSpA(cleanCatName(cat.name));
        const rawCatAttr = escSpA(cat.name);
        const activeSubs = Array.isArray(cat.subcategories) ? [...cat.subcategories].filter(s => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es')) : [];
        if (activeSubs.length > 0) {
            catOptionsHtml += `<optgroup label="${cleanCatAttr}">`;
            catOptionsHtml += `<option value="${rawCatAttr}::General">${cleanCat} (General)</option>`;
            activeSubs.forEach(sub => { catOptionsHtml += `<option value="${rawCatAttr}::${escSpA(sub.name)}">↳ ${escSp(cleanCatName(sub.name))}</option>`; });
            catOptionsHtml += `</optgroup>`;
        } else { catOptionsHtml += `<option value="${rawCatAttr}::General">${cleanCat}</option>`; }
    });

    splitState.items.forEach((item, index) => {
        assigned += round2(item.amount);
        container.innerHTML += `
            <div class="glass-sub-box" style="padding:12px; margin-bottom:0;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <strong style="font-size:0.7812rem;">Parte ${index + 1}</strong>
                    <button type="button" class="mini-action-btn" data-lumen-cmd="removeSplitItem" data-lumen-args='[${index}]' style="background:rgba(255,59,48,0.15); color:var(--negative); border:none; padding:3px 8px;">✕ Eliminar</button>
                </div>
                <div class="form-row" style="margin-bottom:8px;">
                    <div class="form-group" style="margin-bottom:0;">
                        <input type="text" class="money-input split-amt-input" data-index="${index}" inputmode="decimal" value="${item.amount > 0 ? formatNumberInput(item.amount) : ''}" placeholder="Monto ($)" style="font-weight:700;">
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <select id="split-cat-${index}" class="split-cat-select" data-index="${index}" aria-label="Categoría | Parte ${index + 1}">${catOptionsHtml}</select>
                    </div>
                </div>
                <div class="form-row">
                    <div class="form-group" style="margin-bottom:0;">
                        <select id="split-acc-${index}" class="split-acc-select" data-index="${index}" aria-label="Cuenta | Parte ${index + 1}">${accOptionsHtml}</select>
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <input type="text" class="split-desc-input" data-index="${index}" value="${escSpA(item.description || '')}" placeholder="Nota (Ej. Aseo)">
                    </div>
                </div>
            </div>`;
    });

    setTimeout(() => {
        document.querySelectorAll('.split-cat-select').forEach(el => { el.value = splitState.items[el.getAttribute('data-index')].category; });
        document.querySelectorAll('.split-acc-select').forEach(el => { el.value = splitState.items[el.getAttribute('data-index')].account; });
        document.querySelectorAll('.split-amt-input').forEach(el => {
            el.addEventListener('input', (e) => {
                applyLiveDecimalFormatting(e.target);
                splitState.items[el.getAttribute('data-index')].amount = parseMoneyInput(e.target.value);
                updateSplitTotals();
            });
        });
        document.querySelectorAll('.split-cat-select').forEach(el => { el.addEventListener('change', (e) => splitState.items[el.getAttribute('data-index')].category = e.target.value); });
        document.querySelectorAll('.split-acc-select').forEach(el => { el.addEventListener('change', (e) => splitState.items[el.getAttribute('data-index')].account = e.target.value); });
        document.querySelectorAll('.split-desc-input').forEach(el => { el.addEventListener('input', (e) => splitState.items[el.getAttribute('data-index')].description = e.target.value); });
    }, 50);

    const modalContent = document.querySelector('#split-tx-modal .modal-content');
    const confirmBtnEl = document.getElementById('btn-confirm-splits');
    if (modalContent && confirmBtnEl && splitState.type === 'expense') {
        let sharedBridge = document.getElementById('split-shared-expense-bridge');
        if (!sharedBridge) {
            sharedBridge = document.createElement('div');
            sharedBridge.id = 'split-shared-expense-bridge';
            sharedBridge.className = 'glass-sub-box';
            sharedBridge.style.cssText = 'margin-top:10px; padding:11px 12px; border-color:color-mix(in srgb, var(--positive) 32%, var(--border-color));';
            sharedBridge.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <div>
                        <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Gasto Compartido en esta división</strong>
                        <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">Crea el gasto (tu parte) y el cobro a tu deudor por cada medio de pago</small>
                    </div>
                    <label class="switch" style="transform:scale(0.85); transform-origin:right center; margin:0;">
                        <input type="checkbox" id="split-shared-enable-check">
                        <span class="slider"></span>
                    </label>
                </div>
                <div id="split-shared-fields-box" class="hidden" style="margin-top:10px; padding-top:10px; border-top:1px dashed var(--border-color);">
                    <div class="form-row" style="margin-bottom:6px;">
                        <div class="form-group" style="margin-bottom:0;">
                            <label style="font-size:0.625rem;">Monto que te deben ($)</label>
                            <input type="text" id="split-shared-owed-input" class="money-input" inputmode="decimal" placeholder="0,00">
                        </div>
                        <div class="form-group" style="margin-bottom:0;">
                            <label style="font-size:0.625rem;">¿Quién te debe?</label>
                            <input type="text" id="split-shared-debtor-input" placeholder="Ej. Lumi">
                        </div>
                    </div>
                    <small id="split-shared-preview-line" style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35;"></small>
                </div>
            `;
            const addSplitBtnEl = document.getElementById('btn-add-split-item');
            if (addSplitBtnEl && addSplitBtnEl.parentElement) {
                addSplitBtnEl.insertAdjacentElement('afterend', sharedBridge);
            } else {
                confirmBtnEl.parentElement?.insertBefore(sharedBridge, confirmBtnEl);
            }

            const enCheck = sharedBridge.querySelector('#split-shared-enable-check');
            const fieldsBox = sharedBridge.querySelector('#split-shared-fields-box');
            const owedInp = sharedBridge.querySelector('#split-shared-owed-input');
            const debtInp = sharedBridge.querySelector('#split-shared-debtor-input');
            const prevLine = sharedBridge.querySelector('#split-shared-preview-line');

            const refreshBridgePreview = () => {
                const active = !!enCheck?.checked;
                fieldsBox?.classList.toggle('hidden', !active);
                if (!active || !prevLine) return;
                const owed = parseMoneyInput(owedInp?.value);
                const total = round2(splitState.baseAmount || 0);
                if (owed <= 0) {
                    prevLine.textContent = 'Ingresa cuánto te debe esa persona para prorratear cada parte.';
                    return;
                }
                if (owed >= total) {
                    prevLine.innerHTML = `<span class="negative">El cobro debe ser menor al total (${formatMoney(total)}).</span>`;
                    return;
                }
                const myNet = round2(total - owed);
                prevLine.innerHTML = `Tu gasto neto será <b>${formatMoney(myNet)}</b> y se registrarán <b>${formatMoney(owed)}</b> por cobrar prorrateados en cada medio de pago.`;
            };

            enCheck?.addEventListener('change', () => {
                const mainSharedOn = !!document.getElementById('is-shared-expense')?.checked;
                const mainOwed = parseMoneyInput(document.getElementById('shared-owed-amount')?.value);
                const mainDebtor = (document.getElementById('shared-debtor-name')?.value || '').trim();
                if (enCheck.checked) {
                    if (mainSharedOn && mainOwed > 0 && !parseMoneyInput(owedInp?.value)) {
                        owedInp.value = formatNumberInput(mainOwed);
                    }
                    if (mainSharedOn && mainDebtor && !debtInp?.value.trim()) {
                        debtInp.value = mainDebtor;
                    }
                }
                refreshBridgePreview();
            });
            owedInp?.addEventListener('input', () => { applyLiveDecimalFormatting(owedInp); refreshBridgePreview(); });
            debtInp?.addEventListener('input', refreshBridgePreview);
            sharedBridge._refreshPreview = refreshBridgePreview;
        }

        sharedBridge.classList.remove('hidden');
        const mainSharedOn = !!document.getElementById('is-shared-expense')?.checked;
        const mainOwed = parseMoneyInput(document.getElementById('shared-owed-amount')?.value);
        const mainDebtor = (document.getElementById('shared-debtor-name')?.value || '').trim();
        const enCheck = document.getElementById('split-shared-enable-check');
        const owedInp = document.getElementById('split-shared-owed-input');
        const debtInp = document.getElementById('split-shared-debtor-input');

        if (!sharedBridge.dataset.syncedOnce) {
            sharedBridge.dataset.syncedOnce = '1';
            if (enCheck) enCheck.checked = mainSharedOn;
            if (owedInp && mainOwed > 0) owedInp.value = formatNumberInput(mainOwed);
            if (debtInp && mainDebtor) debtInp.value = mainDebtor;
        } else if (mainSharedOn && enCheck && !enCheck.checked) {
            enCheck.checked = true;
            if (owedInp && mainOwed > 0) owedInp.value = formatNumberInput(mainOwed);
            if (debtInp && mainDebtor) debtInp.value = mainDebtor;
        }
        sharedBridge._refreshPreview?.();
    } else {
        const sb = document.getElementById('split-shared-expense-bridge');
        if (sb) {
            sb.classList.add('hidden');
            delete sb.dataset.syncedOnce;
        }
    }

    updateSplitTotals();
};

const updateSplitTotals = () => {
    let assigned = splitState.items.reduce((sum, item) => round2(sum + (parseFloat(item.amount) || 0)), 0);
    const rem = round2(splitState.baseAmount - assigned);
    document.getElementById('split-base-total').innerText = formatMoney(splitState.baseAmount);
    document.getElementById('split-assigned-total').innerText = formatMoney(assigned);
    document.getElementById('split-remaining-total').innerText = formatMoney(rem);

    const remEl = document.getElementById('split-remaining-total');
    const confirmBtn = document.getElementById('btn-confirm-splits');
    if (Math.abs(rem) < 0.01) { 
        remEl.className = 'positive';
        if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.style.opacity = '1'; }
    } else {
        remEl.className = rem < 0 ? 'negative' : 'neutral';
        if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.style.opacity = '0.5'; }
    }
};

window.removeSplitItem = (index) => { splitState.items.splice(index, 1); renderSplitItems(); };

document.getElementById('btn-add-split-item')?.addEventListener('click', () => {
    let currentAssigned = splitState.items.reduce((sum, item) => sum + round2(item.amount), 0);
    let rem = Math.max(0, round2(splitState.baseAmount - currentAssigned));
    const baseCat = document.getElementById('trans-category')?.value || '';
    const baseAcc = document.getElementById('account')?.value || getDefaultAccountId(splitState.type === 'income');
    const baseDesc = document.getElementById('description')?.value || '';
    splitState.items.push({ amount: rem, category: baseCat, account: baseAcc, description: baseDesc });
    renderSplitItems();
});

document.getElementById('btn-open-split-modal')?.addEventListener('click', () => {
    const baseAmt = typeof window.getActiveTxAmountCop === 'function'
        ? window.getActiveTxAmountCop()
        : parseMoneyInput(document.getElementById('amount')?.value);
    if (baseAmt <= 0) { alert('Ingresa primero el Monto Total en el formulario principal.'); return; }
    splitState.type = typeSelect.value;
    splitState.baseAmount = baseAmt;

    const badge = document.getElementById('split-tx-type-badge');
    if (badge) {
        badge.innerText = splitState.type === 'expense' ? 'Gasto' : 'Ingreso';
        badge.className = splitState.type === 'expense' ? 'widget-badge danger' : 'widget-badge good';
        badge.style.color = '';
    }
    const baseCat = document.getElementById('trans-category')?.value || '';
    const baseAcc = document.getElementById('account')?.value || getDefaultAccountId(splitState.type === 'income');
    const baseDesc = document.getElementById('description')?.value || '';

    // Auto-reparto inteligente si es un gasto que supera el saldo disponible de la cuenta origen
    let splitPreset = null;
    if (splitState.type === 'expense') {
        const dVal = document.getElementById('trans-date')?.value || '';
        const refDt = /^\d{4}-\d{2}-\d{2}$/.test(dVal) ? new Date(`${dVal}T12:00:00`) : new Date(currentDate);
        const mId = typeof getMonthId === 'function' ? getMonthId(refDt) : getMonthId(currentDate);
        const snap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(mId) : { bals: currentBalances || {} };
        const originObj = (financeData.customAccounts || []).find(a => String(a.id) === String(baseAcc));
        const originBal = originObj && originObj.category === 'asset' ? round2(snap.bals[originObj.id] || 0) : 0;

        if (originObj && originObj.category === 'asset' && originBal > 0 && baseAmt > originBal) {
            const missing = round2(baseAmt - originBal);
            const fallbackAcc = (financeData.customAccounts || [])
                .filter(a => a.category === 'asset' && String(a.id) !== String(baseAcc) && !String(a.id).startsWith('CxC_') && round2(snap.bals[a.id] || 0) >= missing)
                .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || round2(snap.bals[b.id] || 0) - round2(snap.bals[a.id] || 0))[0];
            splitPreset = [
                { amount: originBal, category: baseCat, account: baseAcc, description: baseDesc },
                { amount: missing, category: baseCat, account: fallbackAcc ? fallbackAcc.id : baseAcc, description: baseDesc }
            ];
        }
    }

    splitState.items = splitPreset || [
        { amount: baseAmt, category: baseCat, account: baseAcc, description: baseDesc },
        { amount: 0, category: baseCat, account: baseAcc, description: baseDesc }
    ];
    document.getElementById('split-tx-modal')?.classList.remove('hidden');
    renderSplitItems();
});

const stripSplitItemSuffix = (rawDesc) => String(rawDesc || '')
    .replace(/\s*\(Mi parte de [^)]+\)\s*$/i, '')
    .replace(/\s*\[\d+\/\d+\]\s*$/i, '')
    .trim();

const syncSplitBaseTotalSyncBtn = () => {
    const confirmBtn = document.getElementById('btn-confirm-splits');
    if (!confirmBtn || !confirmBtn.parentElement) return;
    let syncBtn = document.getElementById('btn-sync-split-base-to-sum');
    if (!syncBtn) {
        syncBtn = document.createElement('button');
        syncBtn.type = 'button';
        syncBtn.id = 'btn-sync-split-base-to-sum';
        syncBtn.className = 'btn btn-secondary hidden';
        syncBtn.style.cssText = 'width:100%; margin-bottom:8px; font-size:0.7812rem; color:var(--accent); border-color:var(--accent-border);';
        syncBtn.addEventListener('click', () => {
            const sumNow = splitState.items.reduce((s, it) => round2(s + (parseFloat(it.amount) || 0)), 0);
            if (sumNow <= 0) return;
            splitState.baseAmount = sumNow;
            const mainAmtEl = document.getElementById('amount');
            if (mainAmtEl) mainAmtEl.value = formatNumberInput(sumNow);
            if (typeof updateSplitTotals === 'function') updateSplitTotals();
            syncSplitBaseTotalSyncBtn();
        });
        confirmBtn.parentElement.insertBefore(syncBtn, confirmBtn);
    }
    const sumNow = splitState.items.reduce((s, it) => round2(s + (parseFloat(it.amount) || 0)), 0);
    const diff = round2(splitState.baseAmount - sumNow);
    const shouldShow = Boolean(splitState.editSplitGroupId) && sumNow > 0 && Math.abs(diff) >= 0.01;
    syncBtn.classList.toggle('hidden', !shouldShow);
    if (shouldShow) {
        syncBtn.textContent = `Actualizar total de la división a ${formatMoney(sumNow)}`;
    }
};

document.getElementById('split-items-container')?.addEventListener('input', () => {
    if (splitState.editSplitGroupId) setTimeout(syncSplitBaseTotalSyncBtn, 15);
});
document.getElementById('btn-add-split-item')?.addEventListener('click', () => {
    if (splitState.editSplitGroupId) setTimeout(syncSplitBaseTotalSyncBtn, 15);
});

window.syncEditSplitGroupBanner = (tx) => {
    const formEl = document.getElementById('transaction-form');
    if (!formEl) return;
    let bar = document.getElementById('tx-edit-split-group-bar');
    const gid = tx?.splitGroupId ? String(tx.splitGroupId) : '';
    const primaries = gid
        ? (financeData.transactions || []).filter((t) =>
            t && !t.isDeleted && String(t.splitGroupId || '') === gid && t.type === tx.type && !t.isGmfTax && !t.parentId
          )
        : [];

    if (!gid || primaries.length < 2) {
        bar?.classList.add('hidden');
        return;
    }

    if (!bar) {
        bar = document.createElement('div');
        bar.id = 'tx-edit-split-group-bar';
        bar.className = 'glass-sub-box';
        bar.style.cssText = 'margin-bottom:10px; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px; border-color:var(--accent-border); background:var(--accent-soft);';
        formEl.prepend(bar);
    }

    const children = (financeData.transactions || []).filter((t) =>
        t && !t.isDeleted && String(t.splitGroupId || '') === gid && t.type === 'transfer' && t.parentId && String(t.toAccount || '').startsWith('CxC_')
    );
    const grossSum = round2(
        primaries.reduce((s, p) => s + round2(p.amount), 0)
        + children.reduce((s, c) => s + round2(c.amount), 0)
    );
    const escS = window.escapeHtml || ((s) => String(s ?? ''));
    bar.innerHTML = `
        <div style="min-width:0; flex:1;">
            <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Movimiento dividido (${primaries.length} partes)</strong>
            <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">Total del grupo: <b class="privacy-sensitive">${escS(formatMoney(grossSum))}</b></small>
        </div>
        <button type="button" id="btn-edit-full-split-group" class="mini-action-btn" style="color:var(--accent); font-weight:800; flex-shrink:0;">Editar grupo</button>
    `;
    bar.classList.remove('hidden');
    bar.querySelector('#btn-edit-full-split-group')?.addEventListener('click', () => {
        window.openEditSplitGroupModal(gid, tx.type);
    });
};

window.openEditSplitGroupModal = (groupId, txType = 'expense') => {
    const gid = String(groupId || '').trim();
    if (!gid) return;
    const allGroup = (financeData.transactions || []).filter((t) => t && !t.isDeleted && String(t.splitGroupId || '') === gid);
    const primaries = allGroup.filter((t) => t.type === txType && !t.isGmfTax && !t.parentId);
    if (primaries.length < 2) {
        window.showLumenToast?.('Este grupo ya no tiene múltiples partes editables.', 'info');
        return;
    }

    const hasLockedAmort = allGroup.some((t) => (parseInt(t.paidInstallments, 10) || 0) > 0 || round2(t.extraPrincipalPaid || 0) > 0);
    if (hasLockedAmort) {
        const msg = 'Una o más partes de esta división ya tienen cuotas o abonos liquidados en tu tarjeta o cupo rotativo.\n\nPara proteger tu historial de amortización, edita cada parte por separado.';
        if (typeof window.openBentoAlertModal === 'function') {
            window.openBentoAlertModal(msg, { title: 'División con cuotas pagadas', subtitle: 'Protección contable', buttonText: 'Entendido' });
        } else {
            alert(msg);
        }
        return;
    }

    const cxcChildren = allGroup.filter((t) => t.type === 'transfer' && t.parentId && String(t.toAccount || '').startsWith('CxC_'));
    const childSumByParent = new Map();
    cxcChildren.forEach((c) => {
        const k = String(c.parentId);
        childSumByParent.set(k, round2((childSumByParent.get(k) || 0) + round2(c.amount)));
    });

    const items = primaries.map((p) => {
        const owedForRow = childSumByParent.get(String(p.id)) || 0;
        const grossAmt = round2(round2(p.amount) + owedForRow);
        const catFull = p.category ? `${p.category}::${p.subcategory || 'General'}` : '';
        return {
            amount: grossAmt,
            category: catFull,
            account: p.account,
            description: stripSplitItemSuffix(p.description)
        };
    });
    const totalGross = round2(items.reduce((s, it) => s + round2(it.amount), 0));

    splitState.type = txType;
    splitState.baseAmount = totalGross;
    splitState.editSplitGroupId = gid;
    splitState.items = items;

    const badge = document.getElementById('split-tx-type-badge');
    if (badge) {
        badge.innerText = txType === 'expense' ? 'Editar Gasto Dividido' : 'Editar Ingreso Dividido';
        badge.className = txType === 'expense' ? 'widget-badge danger' : 'widget-badge good';
        badge.style.color = '';
    }

    document.getElementById('split-tx-modal')?.classList.remove('hidden');
    renderSplitItems();

    // Pre-cargar gasto compartido si existía en la división original
    const totalOwed = round2(cxcChildren.reduce((s, c) => s + round2(c.amount), 0));
    const firstCxcAcc = cxcChildren[0]?.toAccount ? getAccountObj(cxcChildren[0].toAccount) : null;
    const debtorName = firstCxcAcc?.name ? stripLeadingEmoji(firstCxcAcc.name).replace(/^Me debe:\s*/i, '').trim() : '';
    const enChk = document.getElementById('split-shared-enable-check');
    const owedInp = document.getElementById('split-shared-owed-input');
    const debtInp = document.getElementById('split-shared-debtor-input');
    if (enChk) {
        enChk.checked = totalOwed > 0;
        if (owedInp) owedInp.value = totalOwed > 0 ? formatNumberInput(totalOwed) : '';
        if (debtInp) debtInp.value = totalOwed > 0 ? debtorName : '';
        enChk.dispatchEvent(new Event('change'));
    }
    syncSplitBaseTotalSyncBtn();
};

document.getElementById('close-split-modal-btn')?.addEventListener('click', () => {
    splitState.editSplitGroupId = null;
    document.getElementById('btn-sync-split-base-to-sum')?.classList.add('hidden');
    document.getElementById('split-tx-modal')?.classList.add('hidden');
});

document.getElementById('btn-confirm-splits')?.addEventListener('click', () => {
    const showSplitToast = (text, isError = false) => {
        document.querySelectorAll('.sw-toast').forEach(t => t.remove());
        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.style.gap = '7px';
        toast.style.whiteSpace = 'normal';
        toast.style.lineHeight = '1.3';
        toast.style.borderRadius = '16px';
        if (isError) {
            toast.style.background = 'var(--negative)';
            toast.style.boxShadow = '0 8px 24px rgba(239, 68, 68, 0.35)';
        }
        const iconSvg = isError
            ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
            : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
        toast.innerHTML = `${iconSvg}<span>${text}</span>`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2600);
    };

    const currentAssigned = splitState.items.reduce((sum, item) => round2(sum + (parseFloat(item.amount) || 0)), 0);
    const rem = round2(splitState.baseAmount - currentAssigned);
    if (Math.abs(rem) >= 0.01) { showSplitToast(`La división no es exacta. Descuadre de ${formatMoney(rem)}.`, true); return; }

    const validItems = splitState.items.filter(i => round2(i.amount) > 0);
    if (validItems.length < 2) { showSplitToast('Debes tener al menos 2 divisiones mayores a $0.', true); return; }

    const status = document.getElementById('trans-status')?.value || 'closed';
    const rawDateStr = document.getElementById('trans-date')?.value || '';
    const rawTimeStr = document.getElementById('trans-time')?.value || '12:00';
    const parsedSplitDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDateStr) ? new Date(`${rawDateStr}T${rawTimeStr}`) : new Date();
    const baseDateObj = Number.isNaN(parsedSplitDate.getTime()) ? new Date() : parsedSplitDate;
    const useSharedInSplit = splitState.type === 'expense' && !!document.getElementById('split-shared-enable-check')?.checked;
    const splitOwedTotal = useSharedInSplit ? parseMoneyInput(document.getElementById('split-shared-owed-input')?.value) : 0;
    const splitDebtor = useSharedInSplit ? ((document.getElementById('split-shared-debtor-input')?.value || '').trim() || 'Alguien') : '';

    if (useSharedInSplit) {
        if (splitOwedTotal <= 0) {
            showSplitToast('Ingresa el monto que te deben para el gasto compartido.', true);
            return;
        }
        if (splitOwedTotal >= splitState.baseAmount) {
            showSplitToast('El monto que te deben debe ser menor al monto total.', true);
            return;
        }
    }

    const editingSplitGroupId = splitState.editSplitGroupId ? String(splitState.editSplitGroupId) : '';
    const splitGroupId = editingSplitGroupId || ('Split_' + Date.now());
    const commonDesc = stripSplitItemSuffix(document.getElementById('description')?.value || '');

    // Rollback atómico del grupo previo cuando se re-edita una división ya guardada (solo tras superar todas las validaciones)
    let preservedSplitAttId = '';
    if (editingSplitGroupId) {
        const oldPrimaryIds = new Set(
            (financeData.transactions || [])
                .filter((t) => t && !t.isDeleted && String(t.splitGroupId || '') === editingSplitGroupId)
                .map((t) => String(t.id))
        );
        const oldRows = (financeData.transactions || []).filter((t) =>
            t && !t.isDeleted && (
                String(t.splitGroupId || '') === editingSplitGroupId
                || (t.parentId && oldPrimaryIds.has(String(t.parentId)))
            )
        );
        const withAtt = oldRows.find((t) => t.attachmentId);
        if (withAtt) preservedSplitAttId = String(withAtt.attachmentId);

        const revertedSubs = new Set();
        oldRows.forEach((oldTx) => {
            if (oldTx.linkedSubscriptionId && oldTx.prevSubscriptionBillingDate && !revertedSubs.has(String(oldTx.linkedSubscriptionId))) {
                const sub = (financeData.subscriptions || []).find((s) => String(s.id) === String(oldTx.linkedSubscriptionId));
                if (sub) {
                    sub.nextBillingDate = oldTx.prevSubscriptionBillingDate;
                    delete sub.lastPaidMonthId;
                    revertedSubs.add(String(oldTx.linkedSubscriptionId));
                }
            }
            if (isTxClosed(oldTx)) {
                const accObj = getAccountObj(oldTx.account);
                if (accObj?.category === 'pocket') {
                    const pk = (financeData.pockets || []).find((p) => String(p.id) === String(oldTx.account));
                    if (pk) {
                        if ((oldTx.type === 'expense' || oldTx.type === 'transfer') && typeof adjustPocketBalance === 'function') {
                            adjustPocketBalance(oldTx.account, round2(oldTx.amount));
                        } else if (oldTx.type === 'income') {
                            const amtRev = round2(oldTx.amount);
                            if ((pk.yields || 0) >= amtRev) pk.yields = round2((pk.yields || 0) - amtRev);
                            else pk.principal = Math.max(0, round2((pk.principal || 0) - amtRev));
                        }
                    }
                }
            }
        });

        const removeIds = new Set(oldRows.map((r) => String(r.id)));
        financeData.transactions = (financeData.transactions || []).filter((t) => !removeIds.has(String(t.id)));
        splitState.editSplitGroupId = null;
        document.getElementById('btn-sync-split-base-to-sum')?.classList.add('hidden');
    }

    let cxcAccId = '';
    if (useSharedInSplit && splitOwedTotal > 0) {
        cxcAccId = 'CxC_' + splitDebtor.replace(/\s+/g, '_');
        if (!financeData.customAccounts.some(a => a.id === cxcAccId)) {
            financeData.customAccounts.push({
                id: cxcAccId,
                name: `Me debe: ${splitDebtor}`,
                category: 'asset',
                isDefault: false,
                showWhenZero: true,
                isLiquid: false,
                excludeFromLiquidity: true
            });
        }
    }

    const usedTxIds = new Set((financeData.transactions || []).map(t => t.id));
    const allocUniqueTxId = (seed) => {
        let candidate = Number(seed) || Date.now();
        while (usedTxIds.has(candidate)) candidate += 1;
        usedTxIds.add(candidate);
        return candidate;
    };

    const dateFormatted = `${baseDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${baseDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
    const mIdSplit = getMonthId(baseDateObj);
    const totalPaidBase = round2(splitState.baseAmount);
    const totalMyNet = useSharedInSplit ? round2(totalPaidBase - splitOwedTotal) : totalPaidBase;
    let allocatedOwedSoFar = 0;

    validItems.forEach((item, idx) => {
        let catName = '', subName = 'General';
        if (item.category) { const parts = item.category.split('::'); catName = parts[0]; subName = parts[1] || 'General'; }

        const partGross = round2(item.amount);
        let partMyExpense = partGross;
        let partOwedChild = 0;

        if (useSharedInSplit && splitOwedTotal > 0) {
            if (idx === validItems.length - 1) {
                partOwedChild = Math.max(0, round2(splitOwedTotal - allocatedOwedSoFar));
                partMyExpense = Math.max(0, round2(partGross - partOwedChild));
            } else {
                const ratio = totalPaidBase > 0 ? (partGross / totalPaidBase) : 0;
                partOwedChild = Math.min(partGross, round2(splitOwedTotal * ratio));
                partMyExpense = Math.max(0, round2(partGross - partOwedChild));
                allocatedOwedSoFar = round2(allocatedOwedSoFar + partOwedChild);
            }
        }

        const baseLabel = `${item.description || commonDesc || catName || 'Movimiento'} [${idx + 1}/${validItems.length}]`;
        const parentTxId = allocUniqueTxId(baseDateObj.getTime() + idx * 10);
        const splitAccObj = getAccountObj(item.account);
        const isCreditSplit = splitState.type === 'expense' && (splitAccObj.category === 'credit_card' || splitAccObj.debtType === 'revolving');

        const activeTripCfg = (splitState.type === 'expense' && financeData?.tripMode?.active && typeof normalizeTripConfig === 'function')
            ? normalizeTripConfig(financeData.tripMode)
            : null;
        const rawSplitTags = document.getElementById('trans-tags')?.value || '';
        const rawSplitMerch = document.getElementById('trans-merchant')?.value || '';
        const splitMerchant = typeof sanitizeMerchantName === 'function'
            ? sanitizeMerchantName(rawSplitMerch)
            : rawSplitMerch.trim().slice(0, 60);
        const splitTags = typeof extractTransactionTags === 'function'
            ? extractTransactionTags(rawSplitTags, `${commonDesc} ${item.description || ''}`)
            : [];
        if (activeTripCfg && activeTripCfg.active && activeTripCfg.tag && !splitTags.includes(activeTripCfg.tag)) {
            splitTags.push(activeTripCfg.tag);
        }
        const activeSplitLegId = (activeTripCfg && activeTripCfg.active && activeTripCfg.hasMultiLegs)
            ? (window._activeTxTripLegId || (activeTripCfg.activeLegId !== 'all' ? activeTripCfg.activeLegId : ''))
            : '';

        const splitTx = {
            id: parentTxId,
            monthId: mIdSplit,
            type: splitState.type,
            status: status,
            account: item.account,
            category: catName,
            subcategory: subName,
            ...(splitMerchant ? { merchant: splitMerchant } : {}),
            description: useSharedInSplit && partOwedChild > 0
                ? `${baseLabel} (Mi parte de ${formatMoney(partGross)})`
                : baseLabel,
            amount: partMyExpense,
            budgetedAmount: status === 'pending' ? partMyExpense : 0,
            date: dateFormatted,
            isAdjustment: false,
            splitGroupId: splitGroupId,
            ...(splitTags.length > 0 ? { tags: splitTags } : {}),
            ...(activeTripCfg && activeTripCfg.active ? {
                isTripIsolated: activeTripCfg.isolateBudget !== false,
                tripName: activeTripCfg.name,
                ...(activeTripCfg.tripId ? { tripId: activeTripCfg.tripId } : {}),
                ...(activeSplitLegId ? { tripLegId: activeSplitLegId } : {})
            } : {})
        };

        if (isCreditSplit) {
            splitTx.installments = 1;
            splitTx.paidInstallments = 0;
            splitTx.rate = 0;
            splitTx.rateType = 'monthly';
            splitTx.zeroInterest = true;
            splitTx.monthlyQuota = partMyExpense;
            splitTx.totalWithInterest = partMyExpense;
        }

        financeData.transactions.push(splitTx);
        if (status === 'closed' && splitAccObj?.category === 'pocket') {
            if (splitState.type === 'expense' && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(item.account, -partGross);
            } else if (splitState.type === 'income') {
                const pk = (financeData.pockets || []).find((p) => String(p.id) === String(item.account));
                if (pk) pk.yields = round2((pk.yields || 0) + partMyExpense);
            }
        }

        if (status === 'closed' && splitState.type === 'expense' && typeof window.ensureGmfTaxForClosedTx === 'function') {
            window.ensureGmfTaxForClosedTx(splitTx, {
                grossAmountOverride: partGross,
                descOverride: baseLabel,
                dateObj: baseDateObj,
                dateLabel: dateFormatted
            });
        }

        if (useSharedInSplit && partOwedChild > 0 && cxcAccId) {
            const childTx = {
                id: allocUniqueTxId(parentTxId + 5),
                monthId: mIdSplit,
                type: 'transfer',
                status: status,
                account: item.account,
                toAccount: cxcAccId,
                description: `Préstamo a ${splitDebtor} [${idx + 1}/${validItems.length}] (Parte: ${formatMoney(partGross)})`,
                amount: partOwedChild,
                date: dateFormatted,
                isAdjustment: false,
                parentId: parentTxId,
                splitGroupId: splitGroupId
            };
            if (isCreditSplit) {
                childTx.installments = 1;
                childTx.paidInstallments = 0;
                childTx.rate = 0;
                childTx.rateType = 'monthly';
                childTx.zeroInterest = true;
                childTx.monthlyQuota = partOwedChild;
                childTx.totalWithInterest = partOwedChild;
            }
            financeData.transactions.push(childTx);
        }
    });

    // Conciliar automáticamente cada tramo de la división con Recurrentes (avanza una sola vez aunque 2 partes cubran el mismo arriendo)
    if (status === 'closed') {
        const createdSplitTxs = (financeData.transactions || []).filter(t => t && t.splitGroupId === splitGroupId && t.type === splitState.type);
        const paidDateIso = /^\d{4}-\d{2}-\d{2}$/.test(rawDateStr) ? rawDateStr : baseDateObj.toLocaleDateString('en-CA');
        const advancedSubsPrevDate = new Map();

        const linkSplitTxToSub = (sTx, sub) => {
            if (!sTx || !sub || sub.isPatrimonialOnly) return;
            const subKey = String(sub.id);
            let prevBilling = advancedSubsPrevDate.get(subKey);
            if (!prevBilling) {
                prevBilling = sub.nextBillingDate || paidDateIso;
                advancedSubsPrevDate.set(subKey, prevBilling);
                sub.lastPaidMonthId = /^\d{4}-\d{2}/.test(prevBilling) ? prevBilling.slice(0, 7) : mIdSplit;
                if (typeof advanceSubscriptionNextDate === 'function') {
                    advanceSubscriptionNextDate(sub, paidDateIso);
                }
            }
            sTx.linkedSubscriptionId = sub.id;
            sTx.prevSubscriptionBillingDate = prevBilling;
            if (splitState.type === 'expense') {
                sTx.isTripIsolated = false;
                delete sTx.tripName;
            }
        };

        const explicitSub = pendingOmniSubscriptionId
            ? (financeData.subscriptions || []).find(s =>
                String(s.id) === String(pendingOmniSubscriptionId) &&
                s.status === 'active' && !s.isPatrimonialOnly &&
                (s.type === 'income' ? 'income' : 'expense') === splitState.type
              )
            : null;

        createdSplitTxs.forEach(sTx => {
            let matchedSub = null;
            if (explicitSub && (!sTx.category || String(explicitSub.category || '').split('::')[0] === sTx.category)) {
                matchedSub = explicitSub;
            }
            if (!matchedSub && sTx.category && sTx.subcategory && sTx.subcategory !== 'General' && typeof getRecurringLinkedToSubcat === 'function') {
                const candidates = getRecurringLinkedToSubcat(sTx.category, sTx.subcategory, true, splitState.type).filter(s => !s.isPatrimonialOnly);
                matchedSub = candidates.find(s => advancedSubsPrevDate.has(String(s.id)))
                    || candidates.find(s => !isRecurringPaidInMonth(s, mIdSplit))
                    || candidates[0] || null;
            }
            if (!matchedSub && splitState.type === 'expense' && typeof findMatchingSubscriptionForExpense === 'function') {
                matchedSub = findMatchingSubscriptionForExpense(sTx.description || commonDesc, null);
            }
            if (!matchedSub && splitState.type === 'income') {
                const normText = typeof normalizeCategoryName === 'function'
                    ? normalizeCategoryName(stripLeadingEmoji(`${sTx.description || ''} ${commonDesc}`))
                    : `${sTx.description || ''} ${commonDesc}`.toLowerCase();
                matchedSub = (financeData.subscriptions || []).find(s => {
                    if (!s || s.status !== 'active' || s.type !== 'income' || s.isPatrimonialOnly) return false;
                    const normName = typeof normalizeCategoryName === 'function' ? normalizeCategoryName(stripLeadingEmoji(s.name || '')) : String(s.name || '').toLowerCase();
                    return normName.length >= 3 && normText.includes(normName);
                }) || null;
            }
            if (matchedSub) linkSplitTxToSub(sTx, matchedSub);
        });
    }
    if (preservedSplitAttId) {
        const firstNewRow = (financeData.transactions || []).find((t) => t && String(t.splitGroupId || '') === splitGroupId && t.type === splitState.type && !t.isGmfTax && !t.parentId);
        if (firstNewRow) firstNewRow.attachmentId = preservedSplitAttId;
    }
    pendingOmniSubscriptionId = null;

    const sbEl = document.getElementById('split-shared-expense-bridge');
    if (sbEl) delete sbEl.dataset.syncedOnce;
    if (document.getElementById('split-shared-enable-check')) document.getElementById('split-shared-enable-check').checked = false;
    if (document.getElementById('split-shared-owed-input')) document.getElementById('split-shared-owed-input').value = '';
    if (document.getElementById('split-shared-debtor-input')) document.getElementById('split-shared-debtor-input').value = '';
    document.getElementById('split-shared-fields-box')?.classList.add('hidden');

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    viewDate = typeof toCycleViewDate === 'function' ? toCycleViewDate(baseDateObj, 0) : new Date(baseDateObj.getFullYear(), baseDateObj.getMonth(), 1);
    document.getElementById('split-tx-modal')?.classList.add('hidden');
    forceCloseAllModals(); updateDashboard();
    showSplitToast(
        useSharedInSplit
            ? `Dividido en ${validItems.length} partes (Tu parte: ${formatMoney(totalMyNet)} - Por cobrar: ${formatMoney(splitOwedTotal)})`
            : `Transacción dividida y guardada en ${validItems.length} partes`
    );
});

// --- LÓGICA DE REDONDEO DE AHORRO (EFECTIVO Y COMPRAS DIGITALES) ---
let userEditedCoinAmount = false;
const updateCoinRoundingUI = () => {
    const wrap = document.getElementById('coin-round-wrapper');
    const fields = document.getElementById('coin-round-fields');
    const pillsWrap = document.getElementById('coin-round-pills');
    const coinInput = document.getElementById('coin-round-amount');
    if (!wrap) return;

    const editId = document.getElementById('edit-id')?.value || '';
    const type = document.getElementById('type')?.value;
    const acc = document.getElementById('account')?.value || '';
    const accObj = getAccountObj(acc);
    const fxRate = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP')
        ? resolveActiveTxCurrencyRate(activeTxCurrency)
        : 1;
    const amount = Math.round(parseMoneyInput(document.getElementById('amount')?.value) * fxRate);
    // Solo cuentas de activo/liquidez reales (nunca tarjetas de crédito, deudas ni CxC)
    const isEligibleAcc = acc && !acc.startsWith('CxC_') && accObj.category === 'asset';

    if (!editId && type === 'expense' && isEligibleAcc && amount > 0) {
        const isCash = acc === 'Efectivo' || accObj.accountSubType === 'cash';

        // Actualizar título, ícono y etiqueta del campo numérico según sea Efectivo vs. Cuenta Bancaria/Digital
        const titleStrong = wrap.querySelector('.switch-row strong, .zero-interest-text strong');
        if (titleStrong) {
            titleStrong.textContent = isCash ? 'Ahorro de Monedas (Vueltos)' : 'Redondeo de Ahorro Digital';
        }
        const amtLabelEl = coinInput?.closest('.form-group')?.querySelector('label');
        if (amtLabelEl) {
            amtLabelEl.textContent = isCash ? 'Monedas a guardar en alcancía ($)' : 'Monto a redondear y ahorrar ($)';
        }

        if (fields) {
            let pocketGroup = document.getElementById('coin-round-pocket-group');
            if (!pocketGroup) {
                pocketGroup = document.createElement('div');
                pocketGroup.id = 'coin-round-pocket-group';
                pocketGroup.className = 'form-group';
                pocketGroup.style.cssText = 'margin-top:8px; margin-bottom:4px;';
                pocketGroup.innerHTML = `
                    <label style="font-size:0.625rem; margin-bottom:4px;">Bolsillo destino del ahorro</label>
                    <select id="coin-round-target-pocket" aria-label="Bolsillo destino del ahorro"></select>
                    <small id="coin-round-source-note" style="display:block; font-size:0.625rem; color:var(--text-muted); margin-top:4px;"></small>
                `;
                fields.appendChild(pocketGroup);
            }

            const pocketSel = document.getElementById('coin-round-target-pocket');
            const sourceNote = document.getElementById('coin-round-source-note');
            if (pocketSel) {
                const esc = window.escapeHtml || ((s) => String(s ?? ''));
                const escA = window.escapeAttr || esc;
                const prevMode = pocketSel.dataset.roundMode || '';
                const currentMode = isCash ? 'cash' : 'digital';
                const prevVal = prevMode === currentMode ? pocketSel.value : '';
                pocketSel.dataset.roundMode = currentMode;

                const defaultVirtualId = isCash ? 'Pocket_Monedas' : 'Pocket_Redondeo';
                const defaultVirtualName = isCash ? 'Alcancía Monedas (Automático)' : 'Redondeo Digital (Automático)';

                // En cuentas bancarias/digitales ocultar "Alcancía Monedas" para no mezclar efectivo físico con saldos bancarios
                const eligiblePockets = (financeData.pockets || []).filter(p =>
                    isCash ? true : (p.id !== 'Pocket_Monedas' && !/^alcanc[ií]a\s+monedas$/i.test(stripLeadingEmoji(p.name || '')))
                );

                let opts = '';
                if (!eligiblePockets.some(p => p.id === defaultVirtualId)) {
                    opts += `<option value="${defaultVirtualId}">${defaultVirtualName}</option>`;
                }
                eligiblePockets.forEach(p => {
                    const bal = round2((p.principal || 0) + (p.yields || 0));
                    opts += `<option value="${escA(p.id)}">${esc(stripLeadingEmoji(p.name))} (${formatCompact(bal)})</option>`;
                });
                pocketSel.innerHTML = opts;

                if (prevVal && Array.from(pocketSel.options).some(o => o.value === prevVal)) {
                    pocketSel.value = prevVal;
                } else if (isCash) {
                    pocketSel.value = 'Pocket_Monedas';
                } else {
                    const preferredDigital = eligiblePockets.find(p => p.id === 'Pocket_Redondeo') || eligiblePockets[0];
                    pocketSel.value = preferredDigital ? preferredDigital.id : 'Pocket_Redondeo';
                }
                pocketSel.dispatchEvent(new Event('change'));
            }

            if (sourceNote) {
                sourceNote.textContent = isCash
                    ? 'Se descontará de tu Efectivo y sumará a tu alcancía.'
                    : `Se trasladará como transferencia vinculada desde "${stripLeadingEmoji(accObj.name)}".`;
            }
        }

        const options = [];
        let suggested = 1000;

        if (isCash) {
            const rem5k = amount % 5000;
            const diff5k = rem5k !== 0 ? (5000 - rem5k) : 0;
            const exactCoins = diff5k % 2000;
            const rem2k = amount % 2000;
            const diff2k = rem2k !== 0 ? (2000 - rem2k) : 0;
            const rem1k = amount % 1000;
            const diff1k = rem1k !== 0 ? (1000 - rem1k) : 0;

            suggested = exactCoins > 0 ? exactCoins : (diff2k > 0 ? diff2k : (diff1k > 0 ? diff1k : 1000));
            const completesBill5k = (amount + suggested) % 5000 === 0;
            const descEl = document.getElementById('coin-round-desc');
            if (descEl) {
                descEl.innerText = exactCoins > 0
                    ? (completesBill5k ? `Sugerido: guardar ${formatMoney(suggested)} (completar ${formatMoney(amount + suggested)})` : `Sugerido: guardar ${formatMoney(suggested)} (vuelto en monedas)`)
                    : 'Guardar vuelto en monedas en tu alcancía';
            }
            if (exactCoins > 0) options.push({ val: exactCoins, label: `${formatMoney(exactCoins)} (Billete $5k/$10k)` });
            if (diff2k > 0 && !options.some(o => o.val === diff2k)) options.push({ val: diff2k, label: `${formatMoney(diff2k)} (Billete $2k)` });
            if (diff1k > 0 && !options.some(o => o.val === diff1k)) options.push({ val: diff1k, label: `${formatMoney(diff1k)} (Múltiplo $1k)` });
            if (options.length === 0) options.push({ val: 1000, label: `${formatMoney(1000)} (+$1k)` });
        } else {
            const diff1k = amount % 1000 !== 0 ? (1000 - (amount % 1000)) : 1000;
            const diff5k = amount % 5000 !== 0 ? (5000 - (amount % 5000)) : 5000;
            const diff10k = amount % 10000 !== 0 ? (10000 - (amount % 10000)) : 10000;

            suggested = diff5k <= 3500 ? diff5k : diff1k;
            const descEl = document.getElementById('coin-round-desc');
            if (descEl) {
                descEl.innerText = `Sugerido: apartar ${formatMoney(suggested)} (redondear a ${formatCompact(amount + suggested)})`;
            }
            options.push({ val: diff1k, label: `+${formatMoney(diff1k)} (a ${formatCompact(amount + diff1k)})` });
            if (!options.some(o => o.val === diff5k)) options.push({ val: diff5k, label: `+${formatMoney(diff5k)} (a ${formatCompact(amount + diff5k)})` });
            if (!options.some(o => o.val === diff10k)) options.push({ val: diff10k, label: `+${formatMoney(diff10k)} (a ${formatCompact(amount + diff10k)})` });
        }

        if (pillsWrap) {
            pillsWrap.innerHTML = options.map(o => `<button type="button" class="pill-btn" data-coin-val="${o.val}">${o.label}</button>`).join('');
            pillsWrap.querySelectorAll('.pill-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const val = parseFloat(btn.getAttribute('data-coin-val')) || 0;
                    if (coinInput) { coinInput.value = formatNumberInput(val); userEditedCoinAmount = true; }
                });
            });
        }

        if (coinInput && !userEditedCoinAmount) coinInput.value = formatNumberInput(suggested);
        wrap.classList.remove('hidden');
        const isChecked = !!document.getElementById('is-coin-round')?.checked;
        fields?.classList.toggle('hidden', !isChecked);
    } else {
        wrap.classList.add('hidden');
        fields?.classList.add('hidden');
        if (document.getElementById('is-coin-round')) document.getElementById('is-coin-round').checked = false;
        userEditedCoinAmount = false;
    }
};

document.getElementById('is-coin-round')?.addEventListener('change', (e) => {
    const fields = document.getElementById('coin-round-fields');
    if (e.target.checked) { fields?.classList.remove('hidden'); updateCoinRoundingUI(); } 
    else { fields?.classList.add('hidden'); }
});
document.getElementById('coin-round-amount')?.addEventListener('input', () => { userEditedCoinAmount = true; });
document.getElementById('account')?.addEventListener('change', () => { userEditedCoinAmount = false; updateCoinRoundingUI(); });
document.getElementById('amount')?.addEventListener('input', updateCoinRoundingUI);
document.getElementById('type')?.addEventListener('change', updateCoinRoundingUI);
document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => setTimeout(updateCoinRoundingUI, 25));
});

// ============================================================
// FASE 2: PLANTILLAS 1 TOQUE, WIDGET 7 DÍAS Y SOBRANTE MENSUAL
// ============================================================
let pendingSurplusSourceMonth = null;

// El sobrante mensual vive exclusivamente en la campana de notificaciones (cero tarjetas extra en Resumen)
    window.renderUnassignedSurplusBanner = () => {
        document.getElementById('unassigned-surplus-banner')?.remove();
    };

document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'transaction-form' && pendingSurplusSourceMonth) {
        if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) return;
        const srcM = pendingSurplusSourceMonth;
        pendingSurplusSourceMonth = null;
        const lastTx = [...(financeData.transactions || [])].reverse().find(t => t && t.type === 'transfer' && !t.isDeleted);
        if (lastTx) {
            lastTx.surplusSourceMonth = srcM;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            updateDashboard();
        }
    }
}, false);

(() => {
    const modal = document.getElementById('transaction-modal');
    if (!modal || modal.dataset.lifecycleInit === '1') return;
    modal.dataset.lifecycleInit = '1';
    let prevHidden = modal.classList.contains('hidden');
    new MutationObserver(() => {
        const nowHidden = modal.classList.contains('hidden');
        if (nowHidden === prevHidden) return;
        prevHidden = nowHidden;
        document.dispatchEvent(new CustomEvent(nowHidden ? 'lumen:tx-modal-close' : 'lumen:tx-modal-open', { detail: { modal } }));
    }).observe(modal, { attributes: true, attributeFilter: ['class'] });
})();

// --- BORRADOR EFÍMERO EN RAM DEL OMNI-MODAL (0 BYTES EN DISCO, PURGA EN LOCK/SUBMIT) ---
(() => {
    const DRAFT_TTL_MS = 120000;
    let omniRamDraft = null;
    let liveDraftSnapshot = null;
    let skipNextDraftCapture = false;

    const removeDraftBanner = () => {
        document.getElementById('tx-ram-draft-banner')?.remove();
    };

    const purgeOmniRamDraft = () => {
        omniRamDraft = null;
        liveDraftSnapshot = null;
        removeDraftBanner();
    };

    const readCurrentFormSnapshot = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            purgeOmniRamDraft();
            return null;
        }
        const editId = document.getElementById('edit-id')?.value || '';
        if (editId) return null;

        const amountVal = String(document.getElementById('amount')?.value || '').trim();
        const descVal = String(document.getElementById('description')?.value || '').trim();
        const merchantVal = String(document.getElementById('trans-merchant')?.value || '').trim();
        const tagsVal = String(document.getElementById('trans-tags')?.value || '').trim();
        const isShared = Boolean(document.getElementById('is-shared-expense')?.checked);
        const sharedOwedVal = String(document.getElementById('shared-owed-amount')?.value || '').trim();
        const sharedDebtorVal = String(document.getElementById('shared-debtor-name')?.value || '').trim();
        const extraDebtors = isShared
            ? Array.from(document.querySelectorAll('#shared-extra-debtors-list .shared-extra-debtor-row')).map(row => ({
                name: String(row.querySelector('.shared-extra-name')?.value || '').trim(),
                amount: String(row.querySelector('.shared-extra-amount')?.value || '').trim()
            })).filter(r => r.name || r.amount)
            : [];
        const instVal = Math.max(1, parseInt(document.getElementById('trans-installments')?.value, 10) || 1);
        const parsedAmt = typeof parseMoneyInput === 'function' ? parseMoneyInput(amountVal) : 0;

        const hasMeaningfulInput = parsedAmt > 0 || descVal.length >= 2 || merchantVal.length >= 2 || tagsVal.length >= 2 || isShared || instVal > 1;
        if (!hasMeaningfulInput) return null;

        const txTypeNow = document.getElementById('type')?.value || 'expense';
        const allocBoxSnap = document.getElementById('transfer-debt-allocation-box');
        const allocChecksSnap = allocBoxSnap ? Array.from(allocBoxSnap.querySelectorAll('.transfer-alloc-check')) : [];
        const transferAlloc = (txTypeNow === 'transfer' && allocBoxSnap && !allocBoxSnap.classList.contains('hidden'))
            ? {
                boxActive: true,
                paymentMode: document.getElementById('transfer-payment-mode')?.value || 'installments',
                extraStrategy: document.getElementById('transfer-extra-strategy')?.value || 'reduce_term',
                principalVal: document.getElementById('transfer-settle-principal')?.value || '',
                interestVal: document.getElementById('transfer-settle-interest')?.value || '',
                feesVal: document.getElementById('transfer-settle-fees')?.value || '',
                feesDescVal: document.getElementById('transfer-settle-fees-desc')?.value || '',
                hasCheckboxes: allocChecksSnap.length > 0,
                checkedIds: allocChecksSnap.filter(c => c.checked).map(c => String(c.value)),
                sameBank: Boolean(document.getElementById('tx-same-bank-transfer')?.checked)
            }
            : (txTypeNow === 'transfer' ? { boxActive: false, sameBank: Boolean(document.getElementById('tx-same-bank-transfer')?.checked) } : null);

        const surBox = document.getElementById('tx-expense-surcharge-box');
        const surAmtVal = (txTypeNow === 'expense' && surBox && !surBox.classList.contains('hidden'))
            ? String(document.getElementById('tx-expense-surcharge-amount')?.value || '').trim()
            : '';
        const surDescVal = surAmtVal ? String(document.getElementById('tx-expense-surcharge-desc')?.value || '').trim() : '';

        return {
            savedAt: Date.now(), type: txTypeNow, amountVal, parsedAmt, descVal, merchantVal,
            account: document.getElementById('account')?.value || '',
            toAccount: document.getElementById('to-account')?.value || '',
            category: document.getElementById('trans-category')?.value || '',
            tagsVal,
            date: document.getElementById('trans-date')?.value || '',
            time: document.getElementById('trans-time')?.value || '',
            status: document.getElementById('trans-status')?.value || 'closed',
            currency: typeof activeTxCurrency !== 'undefined' ? activeTxCurrency : 'COP',
            customFxRateVal: String(document.getElementById('tx-custom-fx-rate')?.value || '').trim(),
            recurrence: document.getElementById('trans-recurrence')?.value || 'none',
            recurrenceCount: document.getElementById('trans-recurrence-count')?.value || '',
            installments: instVal,
            rateVal: document.getElementById('trans-rate')?.value || '',
            rateTypeVal: document.getElementById('trans-rate-type')?.value || 'monthly',
            zeroInterest: Boolean(document.getElementById('trans-zero-interest')?.checked),
            fianzaVal: document.getElementById('trans-fianza')?.value || '',
            fianzaTypeVal: document.getElementById('trans-fianza-type')?.value || 'pct',
            fianzaIva: Boolean(document.getElementById('trans-fianza-iva')?.checked),
            cxcRepayMode: document.getElementById('tx-cxc-repay-mode')?.value || '',
            cxcWaiveInt: Boolean(document.getElementById('tx-cxc-waive-interest')?.checked),
            isRefund: txTypeNow === 'income' && Boolean(document.getElementById('tx-is-refund-check')?.checked),
            refundCat: document.getElementById('tx-refund-category-select')?.value || '',
            deferNextCycle: txTypeNow === 'income' && Boolean(document.getElementById('tx-defer-next-cycle-check')?.checked),
            isCoinRound: txTypeNow === 'expense' && Boolean(document.getElementById('is-coin-round')?.checked),
            coinRoundAmtVal: String(document.getElementById('coin-round-amount')?.value || '').trim(),
            coinRoundPocket: document.getElementById('coin-round-target-pocket')?.value || '',
            surAmtVal, surDescVal,
            isShared, sharedOwedVal, sharedDebtorVal, extraDebtors, transferAlloc
        };
    };
    const syncLiveSnapshot = (e) => {
        const modal = document.getElementById('transaction-modal');
        if (!modal || modal.classList.contains('hidden') || !e?.target?.closest?.('#transaction-form')) return;
        liveDraftSnapshot = readCurrentFormSnapshot();
    };
    document.addEventListener('input', syncLiveSnapshot, false);
    document.addEventListener('change', syncLiveSnapshot, false);
    const applyDraftToForm = (draft) => {
        if (!draft) return;
        const typeEl = document.getElementById('type');
        if (typeEl && draft.type && typeEl.value !== draft.type && !typeEl.disabled) { typeEl.value = draft.type; typeEl.dispatchEvent(new Event('change')); }
        const setVal = (id, val, fireInput = false) => {
            const el = document.getElementById(id);
            if (!el || val === undefined || val === null || val === '') return;
            if (el.tagName === 'SELECT' && !Array.from(el.options).some(o => String(o.value) === String(val))) return;
            el.value = val; el.dispatchEvent(new Event(fireInput ? 'input' : 'change', { bubbles: true }));
        };
        if (draft.currency && draft.currency !== 'COP' && typeof window.setActiveTxCurrency === 'function') {
            window.setActiveTxCurrency(draft.currency, { preserveAmount: true, clearOnSwitch: false });
            if (draft.customFxRateVal) setVal('tx-custom-fx-rate', draft.customFxRateVal, true);
        }
        if (draft.type === 'transfer' && typeof window.ensureVirtualPayrollOriginOption === 'function') {
            window.ensureVirtualPayrollOriginOption(draft.toAccount, draft.account);
        }
        setVal('account', draft.account, false);
        setVal('trans-date', draft.date, false);
        if (draft.time) setVal('trans-time', draft.time, false);
        setVal('trans-status', draft.status, false);
        const pendChk = document.getElementById('tx-status-pending-check');
        if (pendChk && pendChk.checked !== (draft.status === 'pending')) {
            pendChk.checked = (draft.status === 'pending');
            pendChk.dispatchEvent(new Event('change', { bubbles: true }));
        }
        if (draft.type === 'transfer') {
            setVal('to-account', draft.toAccount, false);
            if (draft.amountVal) setVal('amount', draft.amountVal, true);
            if (draft.transferAlloc?.boxActive && typeof updateTransferAllocationUI === 'function') {
                const pm = document.getElementById('transfer-payment-mode'), st = document.getElementById('transfer-extra-strategy');
                if (pm && draft.transferAlloc.paymentMode) pm.value = draft.transferAlloc.paymentMode;
                if (st && draft.transferAlloc.extraStrategy) st.value = draft.transferAlloc.extraStrategy;
                const restoredBuckets = {
                    principal: Math.max(0, round2(parseMoneyInput(draft.transferAlloc.principalVal))),
                    interest: Math.max(0, round2(parseMoneyInput(draft.transferAlloc.interestVal))),
                    fees: Math.max(0, round2(parseMoneyInput(draft.transferAlloc.feesVal))),
                    feesDesc: draft.transferAlloc.feesDescVal || '',
                    totalAmount: draft.parsedAmt || Math.max(0, round2(parseMoneyInput(draft.amountVal)))
                };
                const mockTx = draft.transferAlloc.hasCheckboxes ? { allocatedItems: (draft.transferAlloc.checkedIds || []).map(txId => ({ kind: 'cc_tx', txId })) } : null;
                updateTransferAllocationUI({ restoreFromTx: mockTx, restoredBuckets, keepProvidedAmount: true, autoExpandAlloc: true });
                if (draft.amountVal) setVal('amount', draft.amountVal, true);
            }
            if (draft.transferAlloc?.sameBank) { const sb = document.getElementById('tx-same-bank-transfer'); if (sb && !sb.checked) { sb.checked = true; sb.dispatchEvent(new Event('change', { bubbles: true })); } }
        } else {
            setVal('trans-category', draft.category, false);
            setVal('amount', draft.amountVal, true);
        }
        setVal('description', draft.descVal, true);
        if (draft.merchantVal) setVal('trans-merchant', draft.merchantVal, true);
        setVal('trans-tags', draft.tagsVal, true);
        if (draft.recurrence && draft.recurrence !== 'none') {
            setVal('trans-recurrence', draft.recurrence, false);
            if (draft.recurrenceCount) setVal('trans-recurrence-count', draft.recurrenceCount, true);
        }
        if (draft.installments > 1 || draft.fianzaVal) {
            if (draft.installments > 1) setVal('trans-installments', String(draft.installments), true);
            if (draft.rateTypeVal) setVal('trans-rate-type', draft.rateTypeVal, false);
            const zChk = document.getElementById('trans-zero-interest');
            if (zChk && draft.zeroInterest !== undefined) { zChk.checked = Boolean(draft.zeroInterest); }
            if (draft.rateVal !== undefined && draft.rateVal !== '') setVal('trans-rate', draft.rateVal, true);
            if (draft.fianzaTypeVal) setVal('trans-fianza-type', draft.fianzaTypeVal, false);
            if (draft.fianzaVal) setVal('trans-fianza', draft.fianzaVal, true);
            const fIva = document.getElementById('trans-fianza-iva');
            if (fIva) fIva.checked = Boolean(draft.fianzaIva);
            if (typeof updateCCInstallmentsPreview === 'function') updateCCInstallmentsPreview(false);
        }
        if (draft.cxcRepayMode) setVal('tx-cxc-repay-mode', draft.cxcRepayMode, false);
        const wChk = document.getElementById('tx-cxc-waive-interest');
        if (wChk && draft.cxcWaiveInt) wChk.checked = true;
        if (draft.type === 'income') {
            if (draft.isRefund) {
                const rChk = document.getElementById('tx-is-refund-check');
                if (rChk) { rChk.checked = true; rChk.dispatchEvent(new Event('change', { bubbles: true })); }
                if (draft.refundCat) setVal('tx-refund-category-select', draft.refundCat, false);
            } else if (draft.deferNextCycle) {
                const dChk = document.getElementById('tx-defer-next-cycle-check');
                if (dChk) { dChk.checked = true; dChk.dispatchEvent(new Event('change', { bubbles: true })); }
            }
        }
        if (draft.type === 'expense') {
            if (draft.isCoinRound) {
                const cChk = document.getElementById('is-coin-round');
                if (cChk) { cChk.checked = true; cChk.dispatchEvent(new Event('change', { bubbles: true })); }
                if (draft.coinRoundPocket) setVal('coin-round-target-pocket', draft.coinRoundPocket, false);
                if (draft.coinRoundAmtVal) setVal('coin-round-amount', draft.coinRoundAmtVal, true);
            }
            if (draft.surAmtVal && typeof parseMoneyInput === 'function' && parseMoneyInput(draft.surAmtVal) > 0 && typeof window.restoreOmniExpenseSurcharge === 'function') {
                window.restoreOmniExpenseSurcharge({ amount: parseMoneyInput(draft.surAmtVal), description: draft.surDescVal || 'Mora / Comisi\u00F3n' });
            }
            if (draft.isShared) {
                const sh = document.getElementById('is-shared-expense');
                if (sh) { sh.checked = true; sh.dispatchEvent(new Event('change', { bubbles: true })); }
                setVal('shared-owed-amount', draft.sharedOwedVal, true);
                setVal('shared-debtor-name', draft.sharedDebtorVal, true);
                if (Array.isArray(draft.extraDebtors) && draft.extraDebtors.length > 0) {
                    const addBtn = document.getElementById('btn-add-shared-debtor');
                    draft.extraDebtors.forEach((ed) => {
                        addBtn?.click();
                        const rows = document.querySelectorAll('#shared-extra-debtors-list .shared-extra-debtor-row');
                        const lastRow = rows[rows.length - 1];
                        if (lastRow) {
                            const nEl = lastRow.querySelector('.shared-extra-name');
                            const aEl = lastRow.querySelector('.shared-extra-amount');
                            if (nEl && ed.name) { nEl.value = ed.name; nEl.dispatchEvent(new Event('input', { bubbles: true })); }
                            if (aEl && ed.amount) { aEl.value = ed.amount; aEl.dispatchEvent(new Event('input', { bubbles: true })); }
                        }
                    });
                }
            }
        }
        omniRamDraft = null; removeDraftBanner(); liveDraftSnapshot = readCurrentFormSnapshot(); hasUnsavedChanges = true;
    };

    const renderDraftBannerIfEligible = () => {
        removeDraftBanner();
        if (!omniRamDraft) return;
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            purgeOmniRamDraft();
            return;
        }
        if (Date.now() - omniRamDraft.savedAt > DRAFT_TTL_MS) {
            purgeOmniRamDraft();
            return;
        }
        const editId = document.getElementById('edit-id')?.value || '';
        const curAmt = typeof parseMoneyInput === 'function' ? parseMoneyInput(document.getElementById('amount')?.value || '') : 0;
        const curDesc = String(document.getElementById('description')?.value || '').trim();
        if (editId || curAmt > 0 || curDesc.length > 0) return;

        const txForm = document.getElementById('transaction-form');
        if (!txForm) return;

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const summaryParts = [];
        if (omniRamDraft.parsedAmt > 0 && typeof formatCompact === 'function') {
            summaryParts.push(`<b class="privacy-sensitive">${esc(formatCompact(omniRamDraft.parsedAmt))}</b>`);
        }
        if (omniRamDraft.descVal) {
            summaryParts.push(esc(omniRamDraft.descVal.slice(0, 26)));
        }

        const banner = document.createElement('div');
        banner.id = 'tx-ram-draft-banner';
        banner.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 11px; margin-bottom:10px; border-radius:12px; background:color-mix(in srgb, var(--accent) 9%, var(--card-inner-bg)); border:1px dashed color-mix(in srgb, var(--accent) 38%, var(--border-color)); font-size:0.7188rem; color:var(--text-main);';
        banner.innerHTML = `
            <div style="min-width:0; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                <strong style="color:var(--accent);">Borrador reciente</strong>${summaryParts.length ? ` · ${summaryParts.join(' · ')}` : ''}
            </div>
            <div style="display:inline-flex; align-items:center; gap:5px; flex-shrink:0;">
                <button type="button" id="btn-restore-tx-draft" class="mini-action-btn" style="padding:4px 9px; font-size:0.6875rem; font-weight:800; color:var(--accent); border-color:var(--accent-border);">Restaurar</button>
                <button type="button" id="btn-discard-tx-draft" class="mini-action-btn" style="padding:4px 7px; font-size:0.6875rem;">✕</button>
            </div>
        `;
        txForm.insertAdjacentElement('afterbegin', banner);

        banner.querySelector('#btn-restore-tx-draft')?.addEventListener('click', () => applyDraftToForm(omniRamDraft));
        banner.querySelector('#btn-discard-tx-draft')?.addEventListener('click', purgeOmniRamDraft);
    };

    document.addEventListener('submit', (e) => {
        if (!e.target || e.target.id !== 'transaction-form') return;
        const modal = document.getElementById('transaction-modal');
        if (modal && modal.classList.contains('hidden')) {
            skipNextDraftCapture = true;
            purgeOmniRamDraft();
            setTimeout(() => { skipNextDraftCapture = false; }, 60);
        }
    }, false);

    document.addEventListener('lumen:tx-modal-close', () => {
        removeDraftBanner();
        if (skipNextDraftCapture) {
            skipNextDraftCapture = false;
            liveDraftSnapshot = null;
            return;
        }
        const snap = liveDraftSnapshot || readCurrentFormSnapshot();
        liveDraftSnapshot = null;
        if (snap) {
            snap.savedAt = Date.now();
            omniRamDraft = snap;
        }
    });

    document.addEventListener('lumen:tx-modal-open', () => {
        liveDraftSnapshot = null;
        setTimeout(renderDraftBannerIfEligible, 30);
    });

    window.addEventListener('lumen:vault-locked', purgeOmniRamDraft);
    window._lumenTxDraftApi = Object.freeze({
        hasDraft: () => Boolean(omniRamDraft && (Date.now() - omniRamDraft.savedAt <= DRAFT_TTL_MS)),
        purge: purgeOmniRamDraft
    });
})();

document.addEventListener('lumen:tx-modal-close', () => {
    pendingSurplusSourceMonth = null;
});

window.renderUpcoming7DaysWidget = (viewMonthId) => {
    const dashContainer = document.getElementById('dashboard-widgets-container');
    if (!dashContainer || typeof computeUpcoming7DaysCommitments !== 'function') return;

    let widget = document.getElementById('widget-upcoming-7d');
    if (!widget) {
        widget = document.createElement('section');
        widget.id = 'widget-upcoming-7d';
        widget.className = 'card bento-card dashboard-widget-card hidden';
        widget.setAttribute('data-widget-id', 'upcoming-7d');
        widget.setAttribute('data-widget-size', 'wide');
        widget.setAttribute('data-widget-archetype', 'temporal');
        widget.style.cursor = 'default';
        const cashFlowWidget = dashContainer.querySelector('[data-widget-id="cash-flow"]');
        if (cashFlowWidget && cashFlowWidget.nextSibling) {
            dashContainer.insertBefore(widget, cashFlowWidget.nextSibling);
        } else {
            dashContainer.prepend(widget);
        }
        applyWidgetOrder();

        widget.addEventListener('click', (ev) => {
            if (isDashboardEditMode) return;
            const btn = ev.target.closest('[data-up7d-kind]');
            if (!btn) return;
            ev.stopPropagation();
            const kind = btn.getAttribute('data-up7d-kind');
            const refId = btn.getAttribute('data-up7d-id');
            if (!refId) return;

            if (kind === 'subscription' && typeof processSubscriptionPayment === 'function') {
                const sub = (financeData.subscriptions || []).find(s => String(s.id) === String(refId));
                if (!sub) return;
                processSubscriptionPayment(sub.id);
            } else if (kind === 'card' || kind === 'debt') {
                if (attemptCloseModals()) {
                    openAccountDetail(refId, 'home');
                    if (kind === 'debt') document.getElementById('open-pay-installment-btn')?.click();
                }
            } else if (kind === 'acc_mgmt_fee' && typeof chargeAccountMgmtFee === 'function') {
                const acc = (financeData.customAccounts || []).find(a => String(a.id) === String(refId));
                if (!acc) return;
                const cleanAcc = stripLeadingEmoji(acc.name);
                const escA2 = window.escapeHtml || ((s) => String(s ?? ''));
                const mTarget = btn.getAttribute('data-up7d-month') || getMonthId(currentDate);
                window.openBentoConfirmModal?.({
                    title: 'Descontar cuota de manejo',
                    subtitle: cleanAcc,
                    message: `¿Descontar <b>${formatMoney(round2(acc.mgmtFee || 0))}</b> de <b>${escA2(cleanAcc)}</b>?`,
                    confirmText: 'Descontar ahora',
                    cancelText: 'Cancelar',
                    danger: false,
                    onConfirm: () => {
                        const res = chargeAccountMgmtFee(acc.id, mTarget, { allowManualOverride: true });
                        if (res.ok) updateDashboard();
                    }
                });
            } else if (kind === 'pending_tx') {
                confirmPendingTx(refId, ev);
            }
        });
    }

    if (!isDashboardEditMode && typeof isDashboardWidgetEnabled === 'function' && !isDashboardWidgetEnabled('upcoming-7d')) {
        widget.classList.add('hidden');
        return;
    }

    const currMonthId = getMonthId(currentDate);
    if (viewMonthId !== currMonthId) {
        widget.classList.add('hidden');
        if (typeof syncDashboardBentoLayout === 'function') syncDashboardBentoLayout();
        return;
    }

    const data = computeUpcoming7DaysCommitments(currentDate);
    if (data.count === 0 && !isDashboardEditMode) {
        widget.classList.add('hidden');
        if (typeof syncDashboardBentoLayout === 'function') syncDashboardBentoLayout();
        return;
    }

    widget.classList.remove('hidden');
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const existingEditBar = widget.querySelector('.widget-edit-controls');
    const rowsHtml = data.count === 0
        ? `<div class="extra-widget-empty">Sin vencimientos en los próximos 7 días.</div>`
        : data.items.slice(0, 5).map(it => {
            const toneCls = it.diffDays < 0 ? 'is-danger' : (it.diffDays <= 1 ? 'is-warn' : '');
            const dayTag = it.diffDays < 0
                ? `Hace ${Math.abs(it.diffDays)}d`
                : (it.diffDays === 0 ? 'Hoy' : (it.diffDays === 1 ? 'Mañana' : `En ${it.diffDays}d`));
            const balAfterHtml = it.affectsLiquidity && Number.isFinite(it.projectedBalanceAfter)
                ? ` · <span class="${it.projectedBalanceAfter < 0 ? 'negative' : ''} privacy-sensitive">Queda ${formatCompact(it.projectedBalanceAfter)}</span>`
                : '';
            return `
                <div class="lw-tl-row">
                    <span class="lw-tl-dot ${toneCls}" aria-hidden="true"></span>
                    <div class="lw-tl-copy">
                        <strong class="lw-tl-title">${esc(it.title)}</strong>
                        <span class="lw-tl-meta">
                            <span class="lw-tl-when ${toneCls}">${dayTag}</span>
                            <span>· ${esc(it.subtitle)}${balAfterHtml}</span>
                        </span>
                    </div>
                    <div class="lw-tl-right">
                        <strong class="lw-tl-amt negative privacy-sensitive">${formatMoneyHtml(it.amount)}</strong>
                        <button type="button" class="lw-tl-act-btn" data-up7d-kind="${escA(it.kind)}" data-up7d-id="${escA(it.refId)}" data-up7d-month="${escA(it.monthId || '')}">
                            ${esc(it.actionLabel)}
                        </button>
                    </div>
                </div>
            `;
        }).join('');

    const moreNote = data.count > 5
        ? `<small style="display:block; text-align:center; font-size:0.6562rem; color:var(--text-muted); padding-top:4px;">+${data.count - 5} compromiso(s) adicional(es) esta semana</small>`
        : '';

    widget.innerHTML = `
        <div class="lw-head">
            <div class="lw-head-left">
                <span class="lw-head-icon" aria-hidden="true">${renderIcon('clock', 14)}</span>
                <h3 class="lw-head-title">Próximos 7 días</h3>
            </div>
            <div class="lw-head-right">
                <span class="widget-badge ${data.items.some(i => i.diffDays <= 1) ? 'warn' : 'neutral'}">
                    ${data.count} · <span class="privacy-sensitive">${formatCompact(data.totalAmount)}</span>
                </span>
            </div>
        </div>
        <div class="lw-tl-list">${rowsHtml}</div>
        ${moreNote}
    `;
    if (existingEditBar) widget.prepend(existingEditBar);
    if (typeof syncDashboardBentoLayout === 'function') syncDashboardBentoLayout();
};

// --- PLANTILLAS EN 1 TOQUE DENTRO DEL OMNI-MODAL ---
const renderTxTemplatesStrip = () => {
    const txForm = document.getElementById('transaction-form');
    if (!txForm) return;

    let wrap = document.getElementById('tx-templates-strip');
    if (!wrap) {
        wrap = document.createElement('div');
        wrap.id = 'tx-templates-strip';
        wrap.className = 'tx-templates-bar';
        const segEl = document.getElementById('tx-type-segmented');
        const segGroup = segEl?.closest('.form-row') || segEl?.closest('.form-group') || txForm.firstElementChild;
        if (segGroup) segGroup.insertAdjacentElement('afterend', wrap);
        else txForm.prepend(wrap);

        wrap.addEventListener('click', (ev) => {
            const delBtn = ev.target.closest('[data-del-tpl]');
            if (delBtn) {
                ev.preventDefault();
                ev.stopPropagation();
                const tplId = delBtn.getAttribute('data-del-tpl');
                financeData.templates = (financeData.templates || []).filter(t => String(t.id) !== String(tplId));
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                renderTxTemplatesStrip();
                return;
            }

            const applyBtn = ev.target.closest('[data-apply-tpl]');
            if (applyBtn) {
                ev.preventDefault();
                const tplId = applyBtn.getAttribute('data-apply-tpl');
                const tpl = (financeData.templates || []).find(t => String(t.id) === String(tplId));
                if (!tpl) return;

                if (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP') {
                    activeTxCurrency = 'COP';
                    document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(b => {
                        b.classList.toggle('active', b.getAttribute('data-curr') === 'COP');
                    });
                    document.getElementById('tx-currency-preview')?.classList.add('hidden');
                }

                const accSel = document.getElementById('account');
                if (accSel && tpl.account && Array.from(accSel.options).some(o => o.value === tpl.account)) {
                    accSel.value = tpl.account;
                    accSel.dispatchEvent(new Event('change', { bubbles: true }));
                }

                if (tpl.type === 'transfer') {
                    const toSel = document.getElementById('to-account');
                    if (toSel && tpl.toAccount && Array.from(toSel.options).some(o => o.value === tpl.toAccount)) {
                        toSel.value = tpl.toAccount;
                        toSel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                } else {
                    const catSel = document.getElementById('trans-category');
                    const catVal = tpl.category ? `${tpl.category}::${tpl.subcategory || 'General'}` : '';
                    if (catSel && catVal && Array.from(catSel.options).some(o => o.value === catVal)) {
                        if (typeof txManualCategory !== 'undefined') txManualCategory = catVal;
                        catSel.value = catVal;
                        catSel.dispatchEvent(new Event('change', { bubbles: true }));
                    }
                }

                const descInp = document.getElementById('description');
                if (descInp && tpl.description) descInp.value = tpl.description;

                const tagsInp = document.getElementById('trans-tags');
                if (tagsInp) {
                    tagsInp.value = Array.isArray(tpl.tags) && tpl.tags.length > 0 ? tpl.tags.map(tg => `#${tg}`).join(' ') : '';
                    renderTxModalTagSuggestions();
                }

                const amtInp = document.getElementById('amount');
                if (amtInp) {
                    amtInp.value = tpl.amount > 0 ? formatNumberInput(tpl.amount) : '';
                    amtInp.dispatchEvent(new Event('input', { bubbles: true }));
                }

                hasUnsavedChanges = true;
                return;
            }

            if (ev.target.closest('#btn-save-tx-template')) {
                ev.preventDefault();
                const curType = typeSelect?.value || 'expense';
                const desc = (document.getElementById('description')?.value || '').trim();
                const rawAmt = parseMoneyInput(document.getElementById('amount')?.value);
                const fxRate = (typeof activeTxCurrency !== 'undefined' && activeTxCurrency !== 'COP')
                    ? resolveActiveTxCurrencyRate(activeTxCurrency)
                    : 1;
                const amtCop = round2(rawAmt * fxRate);
                const acc = document.getElementById('account')?.value || '';
                const toAcc = curType === 'transfer' ? (document.getElementById('to-account')?.value || '') : '';
                const [catPart, subPart] = curType !== 'transfer'
                    ? String(document.getElementById('trans-category')?.value || '').split('::')
                    : ['', ''];
                const rawTags = document.getElementById('trans-tags')?.value || '';
                const tags = extractTransactionTags(rawTags, desc);

                const tplLabel = desc || cleanCatName(subPart && subPart !== 'General' ? subPart : catPart) || 'Movimiento rápido';
                if (!desc && amtCop <= 0) {
                    alert('Escribe al menos una descripción o un monto antes de guardar la plantilla.');
                    return;
                }

                if (!Array.isArray(financeData.templates)) financeData.templates = [];
                const dupIdx = financeData.templates.findIndex(t =>
                    t.type === curType && String(t.label || t.name || '').toLowerCase() === tplLabel.toLowerCase()
                );

                const tplObj = {
                    id: dupIdx !== -1 ? financeData.templates[dupIdx].id : ('Tpl_' + Date.now()),
                    type: curType,
                    label: stripLeadingEmoji(tplLabel).slice(0, 40),
                    description: stripLeadingEmoji(desc || tplLabel).slice(0, 120),
                    amount: amtCop,
                    account: acc,
                    toAccount: toAcc,
                    category: catPart || '',
                    subcategory: subPart || 'General',
                    tags
                };

                if (dupIdx !== -1) financeData.templates[dupIdx] = tplObj;
                else {
                    financeData.templates.unshift(tplObj);
                    if (financeData.templates.length > 20) financeData.templates = financeData.templates.slice(0, 20);
                }

                localStorage.setItem('myFinances', JSON.stringify(financeData));
                renderTxTemplatesStrip();

                const toast = document.createElement('div');
                toast.className = 'sw-toast';
                toast.style.gap = '7px';
                const escT = window.escapeHtml || ((s) => String(s ?? ''));
                toast.innerHTML = `${renderIcon('check', 15)}<span>Plantilla "${escT(tplObj.label)}" guardada</span>`;
                document.body.appendChild(toast);
                setTimeout(() => toast.remove(), 2200);
                return;
            }

            const smsTopBtn = ev.target.closest('#btn-toggle-sms-importer');
            if (smsTopBtn) {
                ev.preventDefault();
                if (typeof renderSmsImporterUI === 'function') renderSmsImporterUI();
                const panel = document.getElementById('tx-sms-importer-panel');
                if (panel) {
                    const willOpen = panel.classList.contains('hidden');
                    panel.classList.toggle('hidden', !willOpen);
                    smsTopBtn.classList.toggle('is-open', willOpen);
                    if (willOpen) {
                        setTimeout(() => document.getElementById('tx-sms-raw-input')?.focus(), 30);
                    }
                }
            }
        });
    }

    const isEdit = !!(document.getElementById('edit-id')?.value);
    if (isEdit) {
        wrap.classList.add('hidden');
        return;
    }

    wrap.classList.remove('hidden');
    const curType = typeSelect?.value || 'expense';
    const list = (financeData.templates || []).filter(t => t.type === curType);
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const isSmsOpen = Boolean(document.getElementById('tx-sms-importer-panel') && !document.getElementById('tx-sms-importer-panel').classList.contains('hidden'));

    const fmtTplAmt = (val) => String(formatCompact(val)).replace(/,00(?=\b|$)/, '');

    const chipsHtml = list.map(t => `
        <div class="tx-template-chip">
            <button type="button" class="tx-template-apply" data-apply-tpl="${escA(t.id)}">
                <span>${esc(t.label || t.name || t.description || 'Plantilla')}</span>
                ${t.amount > 0 ? `<small>${fmtTplAmt(t.amount)}</small>` : ''}
            </button>
            <button type="button" class="tx-template-del" data-del-tpl="${escA(t.id)}" aria-label="Eliminar plantilla">×</button>
        </div>
    `).join('');

    wrap.setAttribute('data-min-mode', 'intermediate');
    const saveBtnLabel = list.length > 0 ? '+ Plantilla' : '+ Guardar plantilla';

    const smsChipHtml = curType !== 'transfer' ? `
        <button type="button" id="btn-toggle-sms-importer" class="tx-sms-top-btn ${isSmsOpen ? 'is-open' : ''}" data-min-mode="expert">
            ${renderIcon('receipt', 12)}
            <span>Pegar SMS</span>
        </button>
    ` : '';

    wrap.innerHTML = `
        <div class="tx-templates-scroll">
            ${chipsHtml}
            <button type="button" id="btn-save-tx-template" class="tx-template-save-btn">
                ${saveBtnLabel}
            </button>
        </div>
        ${smsChipHtml}
    `;
};

typeSelect?.addEventListener('change', () => renderTxTemplatesStrip());
document.addEventListener('lumen:tx-modal-open', () => {
    renderTxTemplatesStrip();
});

let isClearModeActive = false;
document.getElementById('btn-toggle-clear-mode')?.addEventListener('click', (e) => {
    isClearModeActive = !isClearModeActive;
    if (isClearModeActive && isBatchSelectMode) {
        isBatchSelectMode = false;
        selectedBatchIds.clear();
    }
    e.target.closest('button').classList.toggle('active', isClearModeActive);
    const clearBanner = document.getElementById('clear-mode-banner');
    if (clearBanner) clearBanner.classList.toggle('hidden', !isClearModeActive);
    updateDashboard(); 
});

// Mantener pulsado un movimiento (450ms) activa la selección múltiple al instante
let txLongPressTimer = null;
let txLongPressTriggered = false;

document.getElementById('transaction-list')?.addEventListener('touchstart', (e) => {
    const item = e.target.closest('.history-item[data-action="edit-tx"]');
    if (!item || isBatchSelectMode || isClearModeActive) return;
    const txId = item.getAttribute('data-id');
    if (!txId) return;

    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('history_pending_batch')) return;
    txLongPressTriggered = false;
    txLongPressTimer = setTimeout(() => {
        txLongPressTriggered = true;
        setBatchSelectMode(true, txId);
    }, 450);
}, { passive: true });

['touchmove', 'touchend', 'touchcancel'].forEach(evt => {
    document.getElementById('transaction-list')?.addEventListener(evt, () => {
        if (txLongPressTimer) {
            clearTimeout(txLongPressTimer);
            txLongPressTimer = null;
        }
    }, { passive: true });
});

document.getElementById('transaction-list')?.addEventListener('click', (e) => {
    if (txLongPressTriggered) {
        txLongPressTriggered = false;
        return;
    }

    const isCheckbox = e.target.closest('.tx-batch-check');
    if (isCheckbox) {
        const id = String(isCheckbox.value);
        if (isCheckbox.checked) selectedBatchIds.add(id);
        else selectedBatchIds.delete(id);
        updateDashboard();
        return;
    }

    const confirmBtn = e.target.closest('.btn-confirm-pending[data-action="confirm-tx"]');
    if (confirmBtn && !isBatchSelectMode) {
        e.stopPropagation();
        const txId = confirmBtn.getAttribute('data-id');

        if (String(txId).startsWith('v_sub_')) {
            if (typeof processSubscriptionPayment === 'function') processSubscriptionPayment(txId.replace('v_sub_', ''));
            return;
        }
        if (String(txId).startsWith('v_debt_')) {
            if (typeof openAccountDetail === 'function') openAccountDetail(txId.replace('v_debt_', ''), 'home');
            document.getElementById('open-pay-installment-btn')?.click();
            return;
        }
        if (String(txId).startsWith('v_card_')) {
            if (typeof openAccountDetail === 'function') openAccountDetail(txId.replace('v_card_', ''), 'home');
            return;
        }
        if (String(txId).startsWith('v_accmgmt_') && typeof chargeAccountMgmtFee === 'function') {
            const accId = String(txId).replace('v_accmgmt_', '');
            const acc = (financeData.customAccounts || []).find(a => String(a.id) === accId);
            if (!acc) return;
            const cleanAcc = stripLeadingEmoji(acc.name);
            const escA3 = window.escapeHtml || ((s) => String(s ?? ''));
            const mTarget = getMonthId(viewDate);
            window.openBentoConfirmModal?.({
                title: 'Descontar cuota de manejo',
                subtitle: cleanAcc,
                message: `¿Descontar <b>${formatMoney(round2(acc.mgmtFee || 0))}</b> de <b>${escA3(cleanAcc)}</b>?`,
                confirmText: 'Descontar ahora',
                cancelText: 'Cancelar',
                danger: false,
                onConfirm: () => {
                    const res = chargeAccountMgmtFee(acc.id, mTarget, { allowManualOverride: true });
                    if (res.ok) updateDashboard();
                }
            });
            return;
        }
        if (String(txId).startsWith('v_budget_')) {
            const rawKey = String(txId).replace('v_budget_', '');
            const [catPart, subPart = ''] = rawKey.includes('::') ? rawKey.split('::') : [rawKey, ''];
            const vMonthId = getMonthId(viewDate);
            const [vYear, vMNum] = vMonthId.split('-').map(Number);
            const mIdx = vMNum - 1;
            const catObj = (financeData.categories.expense || []).find(c => c.name === catPart);
            let prefillAmt = '';
            let prefillDesc = cleanCatName(subPart || catPart || '');
            if (catObj) {
                const subObj = subPart ? (catObj.subcategories || []).find(s => s.name === subPart) : null;
                const hasActiveSubs = Array.isArray(catObj.subcategories) && catObj.subcategories.some(s => !s.isArchived);
                const st = getCategoryBudgetStatus(catObj, subObj, mIdx, vYear);
                const lim = (!subObj && hasActiveSubs) ? st.ownCurrentLimit : st.currentLimit;
                const spent = financeData.transactions
                    .filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === vMonthId && t.type === 'expense' && t.category === catObj.name && (subObj ? t.subcategory === subObj.name : (!hasActiveSubs || !t.subcategory || t.subcategory === 'General')) && !t.isAdjustment && isTxClosed(t))
                    .reduce((s, t) => round2(s + round2(t.amount)), 0);
                const refOff = financeData.transactions
                    .filter(t => !t.isDeleted && !t.isTripIsolated && getTxMonthId(t) === vMonthId && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name && (subObj ? t.refundSubcategory === subObj.name : (!hasActiveSubs || !t.refundSubcategory || t.refundSubcategory === 'General')) && !t.isAdjustment && isTxClosed(t))
                    .reduce((s, t) => round2(s + round2(t.amount)), 0);
                const rem = Math.max(0, round2(lim - Math.max(0, round2(spent - refOff))));
                if (rem > 0) prefillAmt = rem;
            }
            if (typeof openOmniModal === 'function') {
                openOmniModal({
                    type: 'expense',
                    title: 'Pagar Gasto Fijo',
                    category: `${catPart}::${subPart || 'General'}`,
                    description: prefillDesc,
                    amount: prefillAmt
                });
            }
            return;
        }

        confirmPendingTx(txId, e);
        return;
    }

    const historyItem = e.target.closest('.history-item[data-action="edit-tx"]');
    if (historyItem) {
        const txId = String(historyItem.getAttribute('data-id'));

        if (isBatchSelectMode) {
            if (selectedBatchIds.has(txId)) selectedBatchIds.delete(txId);
            else selectedBatchIds.add(txId);
            updateDashboard();
            return;
        }

        if (txId.startsWith('v_')) {
            historyItem.querySelector('.btn-confirm-pending')?.click();
            return;
        }

        if (isClearModeActive) {
            const tx = financeData.transactions.find(t => String(t.id) === txId);
            if (tx) {
                tx.isCleared = !tx.isCleared;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                updateDashboard(); 
            }
        } else {
            if (typeof attemptCloseModals === 'function' && attemptCloseModals()) openEditModal(txId);
        }
    }
});

let _historySearchDebounce = null;
document.getElementById('history-search-input')?.addEventListener('input', (e) => {
    historySearchQuery = e.target.value.trim();
    if (_historySearchDebounce) clearTimeout(_historySearchDebounce);
    if (!historySearchQuery) {
        updateDashboard();
        return;
    }
    _historySearchDebounce = setTimeout(() => {
        _historySearchDebounce = null;
        updateDashboard();
    }, 120);
});

document.querySelectorAll('.pill-btn[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.pill-btn[data-filter]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeHistoryFilter = btn.getAttribute('data-filter');
        updateDashboard();
    });
});
// ==========================================
// MÓDULO GMF (4x1000): ALERTA EN GASTOS/TRANSFERENCIAS, AJUSTE INVERSO Y ONBOARDING
// ==========================================
let _txGmfInverseState = null;

const _formatGmfCopLabel = (rawAmount, forceDecimals = null) => {
    if (localStorage.getItem('myFinancesPrivacyMode') === 'true') {
        return Number(rawAmount) < 0 ? '- **' : '** ';
    }
    const clean = round2(rawAmount || 0);
    const absVal = Math.abs(clean);
    const hasCents = Math.round((absVal % 1) * 100) !== 0;
    const dec = forceDecimals !== null ? forceDecimals : (hasCents ? 2 : 0);
    const showSym = financeData?.preferences?.showCurrencySymbol !== false;
    const numTxt = new Intl.NumberFormat('es-CO', {
        style: 'decimal',
        minimumFractionDigits: dec,
        maximumFractionDigits: dec
    }).format(absVal);
    return `${clean < 0 ? '-' : ''}${showSym ? '$\u00A0' : ''}${numTxt}`;
};

const _formatGmfInputString = (numVal) => {
    const clean = Math.max(0, round2(numVal || 0));
    const hasCents = Math.round((clean % 1) * 100) !== 0;
    return hasCents
        ? formatNumberInput(clean.toFixed(2).replace('.', ','))
        : formatNumberInput(Math.round(clean));
};

const _applyTxGmfAmountToInput = (newAmountCop, nextState = null) => {
    const amtInput = document.getElementById('amount');
    if (!amtInput) return;
    const applyChk = document.getElementById('tx-apply-gmf-check');
    if (applyChk) applyChk.checked = true;
    _txGmfInverseState = nextState;
    amtInput.value = _formatGmfInputString(newAmountCop);
    amtInput.dispatchEvent(new Event('input', { bubbles: true }));
};

const renderTransactionGmfPreview = () => {
    const box = document.getElementById('tx-gmf-impact-box');
    if (!box) return;
    box.removeAttribute('data-min-mode');
    const allowGmf = typeof window.isTxModalFeatureEnabled === 'function'
        ? window.isTxModalFeatureEnabled('gmfImpact')
        : (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('gmf_tax'));
    if (!allowGmf || document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) {
        _txGmfInverseState = null;
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    const editId = document.getElementById('edit-id')?.value;
    const type = document.getElementById('type')?.value || 'expense';
    const accountId = document.getElementById('account')?.value || '';
    const toAccountId = document.getElementById('to-account')?.value || '';
    const statusVal = document.getElementById('trans-status')?.value || 'closed';
    const isPendingTx = statusVal === 'pending' || !!document.getElementById('tx-status-pending-check')?.checked;
    const rawAmt = parseMoneyInput(document.getElementById('amount')?.value);
    const isCopCurrency = typeof activeTxCurrency === 'undefined' || activeTxCurrency === 'COP';

    // Convertir moneda activa (soporta las 34 divisas configuradas)
    const rate = !isCopCurrency
        ? resolveActiveTxCurrencyRate(activeTxCurrency)
        : 1;
    const amountCop = round2(rawAmt * rate);

    const editTxObj = editId ? (financeData.transactions || []).find((t) => String(t.id) === String(editId)) : null;
    const hideGmfForSpecialEdit = Boolean(editTxObj && (
        editTxObj.isAdjustment ||
        editTxObj.isGmfTax ||
        editTxObj.isAccountMgmtFee ||
        editTxObj.isDebtRestructure ||
        editTxObj.isInternalNovation ||
        editTxObj.isPayrollLibranzaChild ||
        editTxObj.isUnifiedSettlementChild ||
        editTxObj.linkedToTransfer
    ));
    if (!editId) delete box.dataset.hydratedEditId;
    if (hideGmfForSpecialEdit || (type !== 'expense' && type !== 'transfer') || typeof calculateTransactionGmf !== 'function') {
        _txGmfInverseState = null;
        delete box.dataset.hydratedEditId;
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    const needHydrateGmfEdit = Boolean(editId && editTxObj && box.dataset.hydratedEditId !== String(editId));
    const sameBankCheck = document.getElementById('tx-same-bank-transfer');
    const isSameBank = type === 'transfer' && (needHydrateGmfEdit ? Boolean(editTxObj.isSameBankTransfer) : Boolean(sameBankCheck?.checked));
    const dateVal = document.getElementById('trans-date')?.value || '';
    const dateObj = dateVal ? new Date(`${dateVal}T12:00:00`) : new Date();
    const toAcc = type === 'transfer' ? getAccountObj(toAccountId) : null;
    const showSameBankOption = type === 'transfer' && toAcc && toAcc.category === 'asset' && toAcc.id !== 'Efectivo' && !String(toAcc.id).startsWith('CxC_');

    // Atajo discreto en Transferencias con monto vacío: permite vaciar cuenta descontando 4x1000 en 1 toque
    if (amountCop <= 0) {
        _txGmfInverseState = null;
        if (type === 'transfer' && isCopCurrency && !isPendingTx && typeof evaluateAccountGmfMaxOutflow === 'function') {
            const emptyMax = evaluateAccountGmfMaxOutflow({
                accountId,
                attemptedAmount: 0,
                type,
                toAccountId,
                isSameBank,
                dateObj
            });
            if (emptyMax.ok && emptyMax.availableBalance > 0 && emptyMax.maxPlan?.applies && emptyMax.maxPlan?.needsAdjustment && emptyMax.maxPlan.integerAmount > 0) {
                const mp = emptyMax.maxPlan;
                box.classList.remove('hidden');
                box.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                        <div style="min-width:0; flex:1;">
                            <span style="display:block; font-size:0.6875rem; font-weight:800; color:#d97706;">Máximo transferible hoy (con 4x1000)</span>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.3;">Saldo: <b>${formatMoney(emptyMax.availableBalance)}</b> · Impuesto est.: <b>${_formatGmfCopLabel(mp.gmfInteger, 2)}</b></small>
                        </div>
                        <button type="button" id="btn-tx-gmf-fill-max-empty" style="border:1px solid rgba(217, 119, 6, 0.42); background:color-mix(in srgb, #f59e0b 14%, var(--card-bg)); color:var(--text-main); font-size:0.6875rem; font-weight:800; padding:6px 10px; border-radius:10px; cursor:pointer; white-space:nowrap;">
                            Enviar ${_formatGmfCopLabel(mp.integerAmount, 0)}
                        </button>
                    </div>
                    ${showSameBankOption ? `
                        <label style="display:flex; align-items:center; gap:7px; font-size:0.6875rem; font-weight:600; color:var(--text-muted); cursor:pointer; margin-top:7px; padding-top:7px; border-top:1px dashed rgba(245, 158, 11, 0.25);">
                            <input type="checkbox" id="tx-same-bank-transfer" ${isSameBank ? 'checked' : ''} style="width:15px; height:15px; accent-color:var(--accent);">
                            <span>Mismo banco y mismo titular (Exenta de 4x1000)</span>
                        </label>
                    ` : ''}
                `;
                box.querySelector('#btn-tx-gmf-fill-max-empty')?.addEventListener('click', () => {
                    _applyTxGmfAmountToInput(mp.integerAmount, {
                        targetTotal: emptyMax.availableBalance,
                        mode: 'integer',
                        appliedAmount: mp.integerAmount,
                        accountId,
                        type,
                        isSameBank,
                        dateVal
                    });
                });
                box.querySelector('#tx-same-bank-transfer')?.addEventListener('change', renderTransactionGmfPreview);
                return;
            }
        }
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    // Validar vigencia de memoria anti-bucle si el usuario editó manualmente el monto o cambió contexto
    if (
        _txGmfInverseState &&
        (
            _txGmfInverseState.accountId !== accountId ||
            _txGmfInverseState.type !== type ||
            _txGmfInverseState.isSameBank !== isSameBank ||
            _txGmfInverseState.dateVal !== dateVal ||
            Math.abs(amountCop - round2(_txGmfInverseState.appliedAmount || 0)) > 0.005
        )
    ) {
        _txGmfInverseState = null;
    }

    const gmf = calculateTransactionGmf({
        accountId,
        amount: amountCop,
        type,
        toAccountId,
        isSameBank,
        dateObj,
        excludeTxId: editId || null
    });

    if (!gmf.applies) {
        _txGmfInverseState = null;
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    if (gmf.gmfAmount <= 0 && !showSameBankOption) {
        _txGmfInverseState = null;
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    const totalDebit = round2(amountCop + gmf.gmfAmount);
const roundRuleLabel = gmf.roundToPeso === false ? 'con centavos' : 'redondeo al peso';
const reasonText = gmf.isExempt
    ? `Excede tu tope mensual exento de ${gmf.capUvt} UVT (${formatMoney(gmf.monthlyCapCop)}). Se grava el excedente de ${formatMoney(gmf.taxableAmount)} (${roundRuleLabel}).`
    : `Esta cuenta no está marcada como exenta del 4x1000 (0,4% · ${roundRuleLabel}).`;

    const prevChecked = needHydrateGmfEdit
    ? !Boolean(editTxObj?.gmfOptOut)
    : (document.getElementById('tx-apply-gmf-check')?.checked !== false);

    // Evaluar cálculo inverso sobre el monto escrito (o sobre el objetivo original si ya fue ajustado) y saldo real
    let inverseControlsHtml = '';
    let activePlanForEvents = null;
    let balanceGuardPlan = null;

    if (isCopCurrency && gmf.gmfAmount > 0 && typeof calculateInverseGmfAmount === 'function') {
        const balEval = (!editId && !isPendingTx && typeof evaluateAccountGmfMaxOutflow === 'function')
            ? evaluateAccountGmfMaxOutflow({
                accountId,
                attemptedAmount: amountCop,
                type,
                toAccountId,
                isSameBank,
                dateObj
            })
            : { ok: false };

        if (_txGmfInverseState && _txGmfInverseState.targetTotal > 0) {
            const activePlan = calculateInverseGmfAmount({
                accountId,
                targetTotalDebit: _txGmfInverseState.targetTotal,
                type,
                toAccountId,
                isSameBank,
                dateObj
            });
            if (activePlan.applies && activePlan.needsAdjustment) {
                activePlanForEvents = activePlan;
                const isIntMode = _txGmfInverseState.mode !== 'exact';
                const hasDistinctCents = Math.abs(activePlan.exactAmount - activePlan.integerAmount) >= 0.01;
                inverseControlsHtml = `
                    <div style="margin:6px 0 8px; padding:8px 10px; border-radius:10px; background:color-mix(in srgb, var(--positive) 9%, var(--card-bg)); border:1px solid color-mix(in srgb, var(--positive) 30%, transparent);">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:${hasDistinctCents ? '6px' : '2px'};">
                            <span style="font-size:0.6875rem; font-weight:800; color:var(--positive);">✓ Ajustado para descontar máx. ${_formatGmfCopLabel(activePlan.targetTotalDebit)}</span>
                            <button type="button" id="btn-tx-gmf-restore-orig" style="border:1px solid var(--border-color); background:var(--card-bg); color:var(--text-muted); font-size:0.625rem; font-weight:700; padding:2px 7px; border-radius:99px; cursor:pointer;">
                                ↺ ${_formatGmfCopLabel(activePlan.targetTotalDebit, 0)}
                            </button>
                        </div>
                        ${hasDistinctCents ? `
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <button type="button" data-gmf-inv-mode="integer" style="flex:1; min-width:125px; padding:5px 8px; border-radius:8px; font-size:0.6562rem; font-weight:800; cursor:pointer; border:1px solid ${isIntMode ? 'var(--accent)' : 'var(--border-color)'}; background:${isIntMode ? 'color-mix(in srgb, var(--accent) 14%, var(--card-bg))' : 'var(--card-bg)'}; color:${isIntMode ? 'var(--accent)' : 'var(--text-muted)'};">
                                    Sin centavos: ${_formatGmfCopLabel(activePlan.integerAmount, 0)}
                                </button>
                                <button type="button" data-gmf-inv-mode="exact" style="flex:1; min-width:125px; padding:5px 8px; border-radius:8px; font-size:0.6562rem; font-weight:800; cursor:pointer; border:1px solid ${!isIntMode ? 'var(--accent)' : 'var(--border-color)'}; background:${!isIntMode ? 'color-mix(in srgb, var(--accent) 14%, var(--card-bg))' : 'var(--card-bg)'}; color:${!isIntMode ? 'var(--accent)' : 'var(--text-muted)'};">
                                    Con centavos: ${_formatGmfCopLabel(activePlan.exactAmount, 2)}
                                </button>
                            </div>
                        ` : ''}
                        <small style="display:block; font-size:0.625rem; color:var(--text-muted); margin-top:5px; line-height:1.3;">
                            ${isIntMode
                                ? `Ideal para apps bancarias en pesos enteros (con redondeo bancario salen ${_formatGmfCopLabel(activePlan.totalDebitBankRounded, 0)}).`
                                : `Usa este valor solo si tu banco permite digitar centavos al transferir.`}
                        </small>
                    </div>
                `;
            }
        } else {
            const invFromTyped = calculateInverseGmfAmount({
                accountId,
                targetTotalDebit: amountCop,
                type,
                toAccountId,
                isSameBank,
                dateObj
            });

            if (balEval.ok && balEval.exceedsBalance && balEval.availableBalance > 0 && balEval.maxPlan?.needsAdjustment && balEval.maxPlan.integerAmount > 0) {
                balanceGuardPlan = balEval;
                const mp = balEval.maxPlan;
                const guardCopy = balEval.exceedsOnlyByGmf
                    ? `Al sumar el 4x1000 saldrían <b>${formatMoney(totalDebit)}</b> y supera tu saldo disponible (<b>${formatMoney(balEval.availableBalance)}</b>).`
                    : `El débito total (<b>${formatMoney(totalDebit)}</b>) supera tu saldo disponible hoy en esta cuenta (<b>${formatMoney(balEval.availableBalance)}</b>).`;

                inverseControlsHtml += `
                    <div style="margin:6px 0 8px; padding:8px 10px; border-radius:10px; background:color-mix(in srgb, var(--negative) 9%, var(--card-bg)); border:1px solid color-mix(in srgb, var(--negative) 32%, transparent);">
                        <small style="display:block; font-size:0.6562rem; color:var(--text-main); line-height:1.35; margin-bottom:6px;">${guardCopy}</small>
                        <button type="button" id="btn-tx-gmf-fit-balance" style="width:100%; padding:7px 10px; border-radius:9px; border:1px solid color-mix(in srgb, var(--negative) 38%, transparent); background:var(--card-bg); color:var(--text-main); font-size:0.6875rem; font-weight:800; cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:6px;">
                            <span>Ajustar al saldo máximo disponible</span>
                            <strong style="color:var(--accent);">${type === 'transfer' ? 'Enviar' : 'Usar'} ${_formatGmfCopLabel(mp.integerAmount, 0)} →</strong>
                        </button>
                    </div>
                `;
            }

            // Si no es exactamente el mismo tope del saldo (para no duplicar dos botones idénticos), ofrecer incluir el 4x1000 dentro del monto digitado
            const sameAsBalanceTarget = balanceGuardPlan && Math.abs(balanceGuardPlan.availableBalance - amountCop) < 1;
            if (!sameAsBalanceTarget && invFromTyped.applies && invFromTyped.needsAdjustment && invFromTyped.integerAmount > 0) {
                activePlanForEvents = invFromTyped;
                const actionVerb = type === 'transfer' ? 'Enviar' : 'Registrar';
                inverseControlsHtml += `
                    <button type="button" id="btn-tx-gmf-include-in-amount" style="width:100%; margin:4px 0 8px; padding:7px 10px; border-radius:10px; border:1px solid rgba(217, 119, 6, 0.36); background:color-mix(in srgb, #f59e0b 11%, var(--card-bg)); color:var(--text-main); font-size:0.6875rem; font-weight:700; cursor:pointer; display:flex; align-items:center; justify-content:space-between; gap:8px; text-align:left;">
                        <span>Incluir 4x1000 dentro de estos <b>${_formatGmfCopLabel(amountCop)}</b></span>
                        <strong style="color:#d97706; white-space:nowrap;">${actionVerb} ${_formatGmfCopLabel(invFromTyped.integerAmount, 0)} →</strong>
                    </button>
                `;
            }
        }
    }

    box.classList.remove('hidden');
    box.innerHTML = `
        ${gmf.gmfAmount > 0 ? `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:6px;">
                <span style="display:inline-flex; align-items:center; gap:6px; font-weight:800; color:#d97706; font-size:0.75rem;">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                    <span>Impuesto 4x1000 (GMF):</span>
                </span>
                <strong class="negative" style="font-size:0.8125rem; white-space:nowrap;">+ ${_formatGmfCopLabel(gmf.gmfAmount)}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7188rem; margin-bottom:6px; padding-bottom:6px; border-bottom:1px dashed rgba(245, 158, 11, 0.3);">
                <span style="color:var(--text-muted);">Total real a debitar de la cuenta:</span>
                <strong style="color:var(--text-main);">${_formatGmfCopLabel(totalDebit)}</strong>
            </div>
            ${inverseControlsHtml}
            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35; margin-bottom:7px;">${reasonText}</small>
            <label style="display:flex; align-items:center; gap:7px; font-size:0.6875rem; font-weight:700; color:var(--text-main); cursor:pointer;">
                <input type="checkbox" id="tx-apply-gmf-check" ${prevChecked ? 'checked' : ''} style="width:15px; height:15px; accent-color:#d97706;">
                <span>Debitar y registrar el 4x1000 automáticamente</span>
            </label>
        ` : ''}
        ${showSameBankOption ? `
            <label style="display:flex; align-items:center; gap:7px; font-size:0.6875rem; font-weight:600; color:var(--text-muted); cursor:pointer; ${gmf.gmfAmount > 0 ? 'margin-top:7px; padding-top:7px; border-top:1px dashed rgba(245, 158, 11, 0.25);' : ''}">
                <input type="checkbox" id="tx-same-bank-transfer" ${isSameBank ? 'checked' : ''} style="width:15px; height:15px; accent-color:var(--accent);">
                <span>Mismo banco y mismo titular (Exenta de 4x1000)</span>
            </label>
        ` : ''}
    `;

    if (editId) box.dataset.hydratedEditId = String(editId);
    box.querySelector('#tx-same-bank-transfer')?.addEventListener('change', renderTransactionGmfPreview);

    box.querySelector('#btn-tx-gmf-include-in-amount')?.addEventListener('click', () => {
        if (!activePlanForEvents) return;
        _applyTxGmfAmountToInput(activePlanForEvents.integerAmount, {
            targetTotal: activePlanForEvents.targetTotalDebit,
            mode: 'integer',
            appliedAmount: activePlanForEvents.integerAmount,
            accountId,
            type,
            isSameBank,
            dateVal
        });
    });

    box.querySelector('#btn-tx-gmf-fit-balance')?.addEventListener('click', () => {
        if (!balanceGuardPlan?.maxPlan) return;
        const mp = balanceGuardPlan.maxPlan;
        _applyTxGmfAmountToInput(mp.integerAmount, {
            targetTotal: balanceGuardPlan.availableBalance,
            mode: 'integer',
            appliedAmount: mp.integerAmount,
            accountId,
            type,
            isSameBank,
            dateVal
        });
    });

    box.querySelector('#btn-tx-gmf-restore-orig')?.addEventListener('click', () => {
        if (!_txGmfInverseState?.targetTotal) return;
        const orig = _txGmfInverseState.targetTotal;
        _applyTxGmfAmountToInput(orig, null);
    });

    box.querySelectorAll('[data-gmf-inv-mode]').forEach(btn => {
        btn.addEventListener('click', () => {
            if (!activePlanForEvents || !_txGmfInverseState) return;
            const nextMode = btn.getAttribute('data-gmf-inv-mode') === 'exact' ? 'exact' : 'integer';
            const nextVal = nextMode === 'exact' ? activePlanForEvents.exactAmount : activePlanForEvents.integerAmount;
            _applyTxGmfAmountToInput(nextVal, {
                ..._txGmfInverseState,
                mode: nextMode,
                appliedAmount: nextVal
            });
        });
    });
};

window.openQuickGmfTxFlow = (rawAccountId = '', rawTargetDebit = 0, useExactCents = false) => {
    if (document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return;
    if (typeof window.openOmniModal !== 'function') return;

    const accObj = (financeData?.customAccounts || []).find(
        a => a.category === 'asset' && !String(a.id).startsWith('CxC_') && String(a.id) === String(rawAccountId || '')
    ) || (financeData?.customAccounts || []).find(
        a => a.category === 'asset' && a.id !== 'Efectivo' && !String(a.id).startsWith('CxC_') && typeof getGmfAccountInfo === 'function' && !getGmfAccountInfo(a).isExempt
    ) || null;

    const chosenAccId = accObj ? String(accObj.id) : '';
    const cleanTarget = Math.max(0, round2(Number(rawTargetDebit) || 0));
    const plan = (chosenAccId && cleanTarget > 0 && typeof calculateInverseGmfAmount === 'function')
        ? calculateInverseGmfAmount({ accountId: chosenAccId, targetTotalDebit: cleanTarget, type: 'transfer' })
        : null;

    const mode = useExactCents ? 'exact' : 'integer';
    const prefillAmt = plan?.needsAdjustment
        ? (mode === 'exact' ? plan.exactAmount : plan.integerAmount)
        : cleanTarget;

    const destCandidate = (financeData?.customAccounts || []).find(
        a => a.category === 'asset' && !String(a.id).startsWith('CxC_') && String(a.id) !== chosenAccId
    );

    window.openOmniModal({
        type: 'transfer',
        account: chosenAccId,
        toAccount: destCandidate ? String(destCandidate.id) : '',
        amount: prefillAmt > 0 ? _formatGmfInputString(prefillAmt) : ''
    });

    if (plan?.needsAdjustment && prefillAmt > 0) {
        const dateVal = document.getElementById('trans-date')?.value || '';
        _txGmfInverseState = {
            targetTotal: cleanTarget,
            mode,
            appliedAmount: prefillAmt,
            accountId: chosenAccId,
            type: 'transfer',
            isSameBank: false,
            dateVal
        };
    } else {
        _txGmfInverseState = null;
    }
    setTimeout(renderTransactionGmfPreview, 45);
};

['amount', 'account', 'to-account', 'type', 'trans-date', 'trans-status', 'tx-status-pending-check'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
        el.addEventListener('input', renderTransactionGmfPreview);
        el.addEventListener('change', renderTransactionGmfPreview);
    }
});
document.querySelectorAll('#tx-currency-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        _txGmfInverseState = null;
        setTimeout(renderTransactionGmfPreview, 20);
    });
});
window.refreshTxGmfPreview = renderTransactionGmfPreview;
document.addEventListener('lumen:tx-modal-open', () => {
    setTimeout(renderTransactionGmfPreview, 40);
});
window.addEventListener('lumen:vault-locked', () => {
    _txGmfInverseState = null;
    const gmfBox = document.getElementById('tx-gmf-impact-box');
    if (gmfBox) {
        gmfBox.innerHTML = '';
        gmfBox.classList.add('hidden');
    }
});

// Registro automático e idempotente del débito 4x1000 (GMF) y marca de transferencia mismo banco
window.ensureGmfTaxForClosedTx = (parentTx, opts = {}) => {
    if (!parentTx || parentTx.isDeleted || typeof calculateTransactionGmf !== 'function') return null;
    const allowTxGmfSwitch = typeof window.isTxModalFeatureEnabled === 'function' && window.isTxModalFeatureEnabled('gmfImpact', parentTx.type || 'expense');
    if (!allowTxGmfSwitch && typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('gmf_tax')) {
        const hasPriorGmf = (financeData?.transactions || []).some(
            (t) => t && !t.isDeleted && t.isGmfTax && String(t.parentId) === String(parentTx.id)
        );
        if (!hasPriorGmf) return null;
    }
    const isClosedFn = typeof isTxClosed === 'function' ? isTxClosed : ((t) => t.status !== 'pending');
    if (!isClosedFn(parentTx)) return null;
    if (parentTx.isAdjustment || parentTx.isGmfTax || parentTx.isAccountMgmtFee) return null;
    if (parentTx.type !== 'expense' && parentTx.type !== 'transfer') return null;
    if (parentTx.gmfOptOut === true || opts.optOut === true) return null;
    if (parentTx.isSharedTrip && parentTx.paidBy === 'companion') return null;
    if (String(parentTx.account || '') === 'CxC_Gastos_Acompanante' || String(parentTx.account || '') === '__PAYROLL_DEDUCTION__') return null;

    const isSameBank = Boolean(opts.isSameBank ?? parentTx.isSameBankTransfer);
    if (parentTx.type === 'transfer' && isSameBank) return null;

    const targetParentId = opts.parentIdOverride || parentTx.id;
    const alreadyExists = (financeData.transactions || []).some(
        (t) => t && !t.isDeleted && t.isGmfTax && String(t.parentId) === String(targetParentId)
    );
    if (alreadyExists) return null;

    const evalAmount = opts.grossAmountOverride !== undefined
        ? round2(opts.grossAmountOverride)
        : round2(parentTx.amount || 0);
    if (evalAmount <= 0) return null;

    const dObj = (opts.dateObj instanceof Date && !Number.isNaN(opts.dateObj.getTime()))
        ? opts.dateObj
        : (typeof getTxEffectiveDateObj === 'function'
            ? getTxEffectiveDateObj(parentTx, new Date())
            : new Date(Number(parentTx.id) || Date.now()));

    const gmfEval = calculateTransactionGmf({
        accountId: parentTx.account,
        amount: evalAmount,
        type: parentTx.type,
        toAccountId: parentTx.toAccount || '',
        isSameBank,
        dateObj: dObj,
        excludeTxId: parentTx.id
    });
    const gmfAmt = round2(gmfEval?.gmfAmount || 0);
    if (gmfAmt <= 0) return null;

    const taxCat = (financeData.categories?.expense || []).find((c) => /impuesto|bancari|financiero/i.test(c.name || ''));
    const catName = taxCat ? taxCat.name : 'Impuestos / 4x1000';
    const cleanDesc = (typeof stripLeadingEmoji === 'function'
        ? stripLeadingEmoji(opts.descOverride || parentTx.description || 'Movimiento')
        : String(opts.descOverride || parentTx.description || 'Movimiento')).trim() || 'Movimiento';

    const allocSafeGmfId = (seedMs) => {
        if (typeof window.allocUniqueTxId === 'function') return window.allocUniqueTxId(seedMs);
        const used = new Set((financeData.transactions || []).map((t) => Number(t?.id)));
        let cand = Number(seedMs) || (Date.now() + 777);
        while (used.has(cand)) cand += 1;
        return cand;
    };

    const gmfTx = {
        id: allocSafeGmfId(dObj.getTime() + 777),
        monthId: parentTx.monthId || getMonthId(dObj),
        type: 'expense',
        status: 'closed',
        account: parentTx.account,
        category: catName,
        subcategory: '4x1000 (GMF)',
        description: `4x1000 (GMF): ${cleanDesc}`,
        amount: gmfAmt,
        date: opts.dateLabel || parentTx.date || `${dObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${dObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
        isAdjustment: false,
        isGmfTax: true,
        ...(targetParentId ? { parentId: targetParentId } : {})
    };
    financeData.transactions.push(gmfTx);
    return gmfTx;
};

let pendingTxGmfPayload = null;

document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'transaction-form') {
        pendingTxGmfPayload = null;
        window._lumenGmfCommitQueued = false;

        const editId = document.getElementById('edit-id')?.value || '';
        const prevTx = editId ? (financeData.transactions || []).find((t) => String(t.id) === String(editId)) : null;
        const existingGmfRef = editId
            ? (financeData.transactions || []).find((t) => t && !t.isDeleted && t.isGmfTax && String(t.parentId) === String(editId)) || null
            : null;
        if (!(typeof window.isTxModalFeatureEnabled === 'function' && window.isTxModalFeatureEnabled('gmfImpact', document.getElementById('type')?.value || 'expense')) && typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('gmf_tax') && !existingGmfRef) {
            return;
        }
        const wasPending = Boolean(prevTx && prevTx.status === 'pending');
        const isPendingChecked = Boolean(document.getElementById('tx-status-pending-check')?.checked);
        const status = isPendingChecked ? 'pending' : (document.getElementById('trans-status')?.value || 'closed');
        const type = document.getElementById('type')?.value || 'expense';
        window._lumenPendingTxDirty = false;
        const gmfBoxVisible = !document.getElementById('tx-gmf-impact-box')?.classList.contains('hidden');
        const applyCheck = document.getElementById('tx-apply-gmf-check');
        const sameBankEl = document.getElementById('tx-same-bank-transfer');
        const userOptedOut = (gmfBoxVisible && applyCheck)
            ? !applyCheck.checked
            : Boolean(editId && prevTx?.gmfOptOut);
        const isSameBank = type === 'transfer' && (
            (gmfBoxVisible && sameBankEl)
                ? Boolean(sameBankEl.checked)
                : (!gmfBoxVisible && Boolean(editId && prevTx?.isSameBankTransfer))
        );

        const accountId = document.getElementById('account')?.value || '';
        const toAccountId = document.getElementById('to-account')?.value || '';
        const amountCop = parseMoneyInput(document.getElementById('amount')?.value);
        const dateVal = document.getElementById('trans-date')?.value;
        const timeVal = document.getElementById('trans-time')?.value || '12:00';
        const parsedDt = dateVal ? new Date(`${dateVal}T${timeVal}`) : new Date();
        const dateObj = Number.isNaN(parsedDt.getTime()) ? new Date() : parsedDt;

        if ((!editId || wasPending) && (type === 'expense' || type === 'transfer')) {
            const gmf = (status === 'closed' && !userOptedOut && typeof calculateTransactionGmf === 'function')
                ? calculateTransactionGmf({
                    accountId,
                    amount: amountCop,
                    type,
                    toAccountId,
                    isSameBank,
                    dateObj,
                    excludeTxId: editId || null
                })
                : { gmfAmount: 0 };

            if (gmf.gmfAmount > 0 || isSameBank || (status === 'pending' && userOptedOut)) {
                pendingTxGmfPayload = {
                    editId,
                    wasPending,
                    isClosedEdit: false,
                    existingGmfRef,
                    status,
                    accountId,
                    type,
                    isSameBank,
                    userOptedOut,
                    amountCop,
                    gmfAmount: round2(gmf.gmfAmount || 0),
                    desc: stripLeadingEmoji(document.getElementById('description')?.value || 'Movimiento').trim(),
                    dateObj,
                    beforeCount: financeData.transactions.length,
                    beforeIds: new Set((financeData.transactions || []).map((t) => String(t?.id)))
                };
                window._lumenGmfCommitQueued = true;
            }
        } else if (editId && !wasPending && (existingGmfRef || type === 'expense' || type === 'transfer')) {
            pendingTxGmfPayload = {
                editId,
                wasPending: false,
                isClosedEdit: true,
                existingGmfRef,
                status,
                accountId,
                toAccountId,
                type,
                isSameBank,
                userOptedOut,
                amountCop,
                desc: stripLeadingEmoji(document.getElementById('description')?.value || 'Movimiento').trim(),
                dateObj,
                beforeIds: new Set((financeData.transactions || []).filter((t) => String(t?.id) !== String(editId)).map((t) => String(t?.id)))
            };
            window._lumenGmfCommitQueued = true;
        }
    }
}, true);

document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'transaction-form' && pendingTxGmfPayload) {
        const payload = pendingTxGmfPayload;
        pendingTxGmfPayload = null;
        window._lumenGmfCommitQueued = false;
        if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) return;

        let mutated = false;
        if (!payload.editId && financeData.transactions.length > payload.beforeCount) {
            const createdSlice = financeData.transactions.slice(payload.beforeCount);
            const mainParent = createdSlice.find((t) => !t.isAdjustment && !t.parentId && !t.linkedToTransfer) || createdSlice[createdSlice.length - 1];

            if (payload.isSameBank) {
                createdSlice.forEach((t) => {
                    if (t.type === 'transfer' && t.account === payload.accountId) {
                        t.isSameBankTransfer = true;
                        mutated = true;
                    }
                });
            }
            if (payload.status === 'pending' && payload.userOptedOut && mainParent) {
                mainParent.gmfOptOut = true;
                mutated = true;
            }
            if (payload.status === 'closed' && payload.gmfAmount > 0 && mainParent) {
                const createdGmf = window.ensureGmfTaxForClosedTx(mainParent, {
                    grossAmountOverride: payload.amountCop,
                    descOverride: payload.desc,
                    isSameBank: payload.isSameBank,
                    dateObj: payload.dateObj
                });
                if (createdGmf) mutated = true;
            }
        } else if (payload.editId && payload.wasPending) {
            const editedTx = (financeData.transactions || []).find((t) => !t.isDeleted && String(t.id) === String(payload.editId))
                || (financeData.transactions || []).find((t) => t && !t.isDeleted && !t.isGmfTax && !t.linkedToTransfer && !payload.beforeIds?.has(String(t.id)));
            if (editedTx) {
                if (editedTx.type === 'transfer') {
                    if (payload.isSameBank && !editedTx.isSameBankTransfer) { editedTx.isSameBankTransfer = true; mutated = true; }
                    else if (!payload.isSameBank && editedTx.isSameBankTransfer) { delete editedTx.isSameBankTransfer; mutated = true; }
                }
                if (payload.userOptedOut && !editedTx.gmfOptOut) { editedTx.gmfOptOut = true; mutated = true; }
                else if (!payload.userOptedOut && editedTx.gmfOptOut) { delete editedTx.gmfOptOut; mutated = true; }
                if (payload.status === 'closed' && !payload.userOptedOut) {
                    const extraPend = editedTx.type === 'transfer' ? round2(editedTx.extraCharges || 0) : (editedTx.type === 'expense' ? round2(editedTx.surchargeAmount || 0) : 0);
                    const createdGmf = window.ensureGmfTaxForClosedTx(editedTx, {
                        grossAmountOverride: round2(round2(editedTx.amount || 0) + extraPend),
                        descOverride: payload.desc || editedTx.description,
                        isSameBank: payload.isSameBank,
                        dateObj: payload.dateObj
                    });
                    if (createdGmf) mutated = true;
                }
            }
        } else if (payload.editId && payload.isClosedEdit) {
            const targetIdStr = payload.existingGmfRef?.parentId ? String(payload.existingGmfRef.parentId) : String(payload.editId);
            const editedTx = (financeData.transactions || []).find((t) => t && !t.isDeleted && String(t.id) === targetIdStr)
                || (financeData.transactions || []).find((t) => t && !t.isDeleted && !t.isGmfTax && !t.linkedToTransfer && !payload.beforeIds?.has(String(t.id)));
            if (editedTx) {
                if (editedTx.type === 'transfer') {
                    if (payload.isSameBank && !editedTx.isSameBankTransfer) { editedTx.isSameBankTransfer = true; mutated = true; }
                    else if (!payload.isSameBank && editedTx.isSameBankTransfer) { delete editedTx.isSameBankTransfer; mutated = true; }
                } else if (editedTx.isSameBankTransfer) {
                    delete editedTx.isSameBankTransfer;
                    mutated = true;
                }
                if (payload.userOptedOut && !editedTx.gmfOptOut) { editedTx.gmfOptOut = true; mutated = true; }
                else if (!payload.userOptedOut && editedTx.gmfOptOut) { delete editedTx.gmfOptOut; mutated = true; }

                const gmfIdx = (financeData.transactions || []).findIndex((t) => t && !t.isDeleted && t.isGmfTax && String(t.parentId) === String(editedTx.id));
                const shouldHaveGmf = editedTx.status !== 'pending'
                    && !editedTx.isAdjustment
                    && !editedTx.isGmfTax
                    && !editedTx.gmfOptOut
                    && !payload.userOptedOut
                    && (editedTx.type === 'expense' || editedTx.type === 'transfer');

                if (!shouldHaveGmf) {
                    if (gmfIdx !== -1) {
                        financeData.transactions.splice(gmfIdx, 1);
                        mutated = true;
                    }
                } else if (typeof calculateTransactionGmf === 'function') {
                    const extraLinked = editedTx.type === 'transfer'
                        ? round2(editedTx.extraCharges || 0)
                        : (editedTx.type === 'expense' ? round2(editedTx.surchargeAmount || 0) : 0);
                    const grossEvalAmt = round2(round2(editedTx.amount || 0) + extraLinked);
                    const gmfEval = calculateTransactionGmf({
                        accountId: editedTx.account,
                        amount: grossEvalAmt,
                        type: editedTx.type,
                        toAccountId: editedTx.toAccount || '',
                        isSameBank: Boolean(editedTx.isSameBankTransfer),
                        dateObj: payload.dateObj,
                        excludeTxId: editedTx.id
                    });
                    const nextGmfAmt = round2(gmfEval?.gmfAmount || 0);
                    if (nextGmfAmt > 0) {
                        if (gmfIdx !== -1) {
                            const gmfChild = financeData.transactions[gmfIdx];
                            gmfChild.amount = nextGmfAmt;
                            gmfChild.account = editedTx.account;
                            gmfChild.monthId = editedTx.monthId;
                            gmfChild.date = editedTx.date;
                            gmfChild.description = `4x1000 (GMF): ${stripLeadingEmoji(editedTx.description || 'Movimiento').trim() || 'Movimiento'}`;
                            mutated = true;
                        } else {
                            const createdGmf = window.ensureGmfTaxForClosedTx(editedTx, {
                                grossAmountOverride: grossEvalAmt,
                                descOverride: editedTx.description,
                                isSameBank: Boolean(editedTx.isSameBankTransfer),
                                dateObj: payload.dateObj
                            });
                            if (createdGmf) mutated = true;
                        }
                    } else if (gmfIdx !== -1) {
                        financeData.transactions.splice(gmfIdx, 1);
                        mutated = true;
                    }
                }
            }
        }

        if (mutated || window._lumenPendingTxDirty) {
            window._lumenPendingTxDirty = false;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            updateDashboard();
        }
    }
}, false);

// ==========================================
// MODAL DE BIENVENIDA: CONFIGURACIÓN INICIAL 4x1000
// ==========================================
window.openGmfWelcomeModal = () => {
    if (document.body?.classList.contains('app-locked') || window.LumenSecurity?.isVaultLocked?.()) return;
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('gmf_tax')) return;
    if (window.LUMEN_IS_WEB_DEMO === true || financeData?.isDemoMode) return;
    if (typeof hasAnyGmfConfiguredAccount === 'function' && hasAnyGmfConfiguredAccount()) return;

    const bankAssets = (financeData.customAccounts || []).filter(
        a => a.category === 'asset' && a.id !== 'Efectivo' && !String(a.id).startsWith('CxC_') && a.accountSubType !== 'cash'
    );
    if (bankAssets.length === 0) return;

    let modalEl = document.getElementById('gmf-welcome-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'gmf-welcome-modal';
        modalEl.className = 'modal hidden';
        modalEl.style.zIndex = '1450';
        document.body.appendChild(modalEl);
    }

    const uvt = round2((typeof getTaxParams === 'function' ? getTaxParams().uvt : 52374) || 52374);
    const cap350 = formatMoney(round2(350 * uvt));
    const cap65 = formatMoney(round2(65 * uvt));

    const escG = window.escapeHtml || ((s) => String(s ?? ''));
    const escGA = window.escapeAttr || escG;
    const rowsHtml = bankAssets.map((acc, idx) => {
        const defaultSub = acc.accountSubType || (/nequi|daviplata|dale|movii|rappipay|uala/i.test(acc.name) ? 'wallet' : 'savings');
        const safeName = escG(stripLeadingEmoji(acc.name));
        const safeId = escGA(acc.id);
        return `
            <div class="glass-sub-box" style="padding:10px 12px; margin-bottom:8px; border-color:var(--border-color);">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <strong style="font-size:0.8125rem; color:var(--text-main); min-width:0; flex:1;">${safeName}</strong>
                    <div style="flex-shrink:0; width:175px;">
                        <select class="gmf-welcome-subtype" data-acc-id="${safeId}" data-bento-compact="1" aria-label="Tipo | ${escGA(stripLeadingEmoji(acc.name))}">
                            <option value="savings" ${defaultSub === 'savings' ? 'selected' : ''}>Cuenta de Ahorros</option>
                            <option value="wallet" ${defaultSub === 'wallet' ? 'selected' : ''}>Billetera (65 UVT)</option>
                            <option value="checking" ${defaultSub === 'checking' ? 'selected' : ''}>Cuenta Corriente</option>
                            <option value="cash" ${defaultSub === 'cash' ? 'selected' : ''}>Efectivo</option>
                        </select>
                    </div>
                </div>
                <label class="gmf-welcome-radio-row" data-acc-id="${safeId}" style="display:flex; align-items:center; gap:8px; font-size:0.7188rem; color:var(--text-muted); cursor:pointer; margin-top:8px;">
                    <input type="radio" name="gmf-welcome-exempt-choice" value="${safeId}" ${idx === 0 && defaultSub === 'savings' ? 'checked' : ''} style="width:16px; height:16px; accent-color:var(--positive);">
                    <span>Marcar como mi cuenta exenta (350 UVT / mes)</span>
                </label>
                <div class="gmf-welcome-wallet-badge hidden" data-acc-id="${safeId}" style="margin-top:7px; font-size:0.6875rem; color:var(--positive); font-weight:600; display:flex; align-items:center; gap:5px;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    <span>Exenta por ley hasta 65 UVT/mes sin gastar tu marca</span>
                </div>
            </div>
        `;
    }).join('');

    modalEl.innerHTML = `
        <div class="modal-content" style="max-width:450px; max-height:88dvh; display:flex; flex-direction:column; overflow:hidden; padding:0;">
            <div style="padding:18px 18px 12px 18px; border-bottom:1px solid var(--border-color); flex-shrink:0;">
                <span class="widget-badge" style="font-size:0.625rem; margin-bottom:6px; display:inline-block;">Novedad en Lumen</span>
                <h2 style="margin:0; font-size:1.125rem; font-weight:800;">Configura tu exención del 4x1000</h2>
                <small style="color:var(--text-muted); font-size:0.7188rem; display:block; margin-top:3px; line-height:1.35;">
                    Ahora calculamos automáticamente el impuesto GMF (0,4%) cuando pagas desde cuentas no exentas.
                </small>
            </div>

            <div style="flex:1; overflow-y:auto; padding:14px 18px 18px 18px; -webkit-overflow-scrolling:touch;">
                <details class="changelog-accordion" open style="width:100%; display:block; box-sizing:border-box; margin-bottom:14px; background:rgba(245, 158, 11, 0.07); border:1px solid rgba(245, 158, 11, 0.28); border-radius:14px; padding:11px 12px; box-shadow:none;">
                    <summary style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; font-weight:800; color:#d97706; cursor:pointer;">
                        <span style="display:inline-flex; align-items:center; gap:7px;">
                            <span style="width:22px; height:22px; border-radius:7px; background:rgba(245, 158, 11, 0.16); display:inline-flex; align-items:center; justify-content:center; flex-shrink:0;">
                                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                            </span>
                            <span>Reglas y cálculo del 4x1000 (GMF)</span>
                        </span>
                        <span style="font-size:0.6875rem; opacity:0.85;">▾</span>
                    </summary>

                    <div style="margin-top:10px; padding-top:10px; border-top:1px dashed rgba(245, 158, 11, 0.3); display:flex; flex-direction:column; gap:8px;">
                        <!-- Tarjeta de reglas legales -->
                        <div style="background:var(--card-inner-bg); border:1px solid var(--border-color); border-radius:11px; padding:10px 11px; display:flex; flex-direction:column; gap:9px; font-size:0.7188rem; color:var(--text-muted); line-height:1.4;">
                            <div style="display:flex; align-items:flex-start; gap:8px;">
                                <span style="width:18px; height:18px; border-radius:50%; background:rgba(245, 158, 11, 0.16); color:#d97706; font-size:0.625rem; font-weight:800; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:1px;">1</span>
                                <div><strong style="color:var(--text-main);">Cuenta de Ahorros Exenta (350 UVT/mes):</strong> Puedes marcar <b>1 única cuenta</b> exenta hasta <b style="color:var(--text-main); white-space:nowrap;">${cap350}/mes</b>. Solo pagas 4x1000 sobre el dinero que supere ese tope.</div>
                            </div>
                            <div style="display:flex; align-items:flex-start; gap:8px; padding-top:8px; border-top:1px dashed var(--border-color);">
                                <span style="width:18px; height:18px; border-radius:50%; background:rgba(245, 158, 11, 0.16); color:#d97706; font-size:0.625rem; font-weight:800; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:1px;">2</span>
                                <div><strong style="color:var(--text-main);">Billeteras Bajo Monto (65 UVT/mes):</strong> Billeteras digitales de bajo monto tienen <b style="color:var(--text-main); white-space:nowrap;">${cap65}/mes</b> exentos por ley sin gastar tu marca de 350 UVT.</div>
                            </div>
                            <div style="display:flex; align-items:flex-start; gap:8px; padding-top:8px; border-top:1px dashed var(--border-color);">
                                <span style="width:18px; height:18px; border-radius:50%; background:rgba(245, 158, 11, 0.16); color:#d97706; font-size:0.625rem; font-weight:800; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:1px;">3</span>
                                <div><strong style="color:var(--text-main);">Operaciones sin impuesto:</strong> Recibir dinero, usar <b>Efectivo</b> o transferir entre tus propias cuentas del <b>mismo banco</b> no genera 4x1000.</div>
                            </div>
                        </div>

                        <!-- Tarjeta de explicación de cálculo -->
                        <div style="background:var(--card-inner-bg); border:1px solid color-mix(in srgb, var(--accent) 28%, var(--border-color)); border-radius:11px; padding:10px 11px;">
                            <div style="margin-bottom:8px;">
                                <strong style="font-size:0.7188rem; color:var(--text-main); display:inline-flex; align-items:center; gap:6px;">
                                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="16" y1="14" x2="16" y2="18"/><path d="M16 10h.01"/><path d="M12 10h.01"/><path d="M8 10h.01"/><path d="M12 14h.01"/><path d="M8 14h.01"/><path d="M12 18h.01"/><path d="M8 18h.01"/></svg>
                                    <span>¿Cómo se calcula? <span style="white-space:nowrap;">(0,4% = $4 por cada $1.000)</span></span>
                                </strong>
                            </div>

                            <div style="display:flex; flex-direction:column; gap:5px; font-size:0.6875rem; color:var(--text-muted); margin-bottom:9px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <span>Fórmula legal:</span>
                                    <b style="color:var(--text-main); white-space:nowrap;">Valor gravado × 0,004</b>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <span>Ejemplo pago (cuenta no exenta):</span>
                                    <b style="color:var(--text-main); white-space:nowrap;">$ 1.000.000</b>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <span>Impuesto 4x1000 (0,4%):</span>
                                    <b class="negative" style="white-space:nowrap;">+$ 4.000</b>
                                </div>
                            </div>

                            <div style="background:rgba(16, 185, 129, 0.1); border:1px dashed rgba(16, 185, 129, 0.35); border-radius:8px; padding:7px 10px; display:flex; flex-direction:column; gap:3px; font-size:0.7188rem;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                    <span style="color:var(--text-main); font-weight:600;">Total debitado de tu cuenta:</span>
                                    <strong style="color:var(--text-main); font-size:0.7812rem; white-space:nowrap;">$ 1.004.000</strong>
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.6562rem; color:var(--text-muted);">
                                    <span>En cuenta exenta (dentro del tope UVT):</span>
                                    <b class="positive" style="white-space:nowrap;">$ 0 de impuesto</b>
                                </div>
                            </div>
                        </div>
                    </div>
                </details>

                ${rowsHtml}

                <div style="display:flex; flex-direction:column; gap:8px; margin-top:14px;">
                    <button type="button" id="btn-save-gmf-welcome" class="btn btn-primary" style="width:100%;">Guardar mi cuenta exenta</button>
                    <button type="button" id="btn-none-gmf-welcome" class="btn btn-secondary" style="width:100%; font-size:0.75rem;">Ninguna está exenta (todas pagan 4x1000)</button>
                    <button type="button" id="btn-later-gmf-welcome" style="background:none; border:none; color:var(--text-muted); font-size:0.7188rem; padding:6px; cursor:pointer;">Recordármelo después</button>
                </div>
            </div>
        </div>
    `;

    modalEl.querySelectorAll('.gmf-welcome-subtype').forEach(sel => {
        sel.addEventListener('change', () => {
            const cardBox = sel.closest('.glass-sub-box');
            const row = cardBox?.querySelector('.gmf-welcome-radio-row');
            const walletBadge = cardBox?.querySelector('.gmf-welcome-wallet-badge');
            const radio = row?.querySelector('input[type="radio"]');
            const isSavings = sel.value === 'savings';
            const isWallet = sel.value === 'wallet';

            if (row) row.classList.toggle('hidden', !isSavings);
            if (walletBadge) {
                walletBadge.classList.toggle('hidden', !isWallet);
                walletBadge.style.display = isWallet ? 'flex' : 'none';
            }
            if (!isSavings && radio) radio.checked = false;
        });
        sel.dispatchEvent(new Event('change'));
    });

    modalEl.querySelector('#btn-save-gmf-welcome')?.addEventListener('click', () => {
        const selectedExemptId = modalEl.querySelector('input[name="gmf-welcome-exempt-choice"]:checked')?.value || '';
        modalEl.querySelectorAll('.gmf-welcome-subtype').forEach(sel => {
            const accId = sel.getAttribute('data-acc-id');
            const acc = financeData.customAccounts.find(a => a.id === accId);
            if (acc) {
                acc.accountSubType = sel.value;
                acc.gmfExempt = (acc.id === selectedExemptId) && (sel.value === 'savings' || sel.value === 'wallet');
                acc.gmfReviewed = true;
            }
        });
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        modalEl.classList.add('hidden');
        if (typeof updateDashboard === 'function') updateDashboard();
    });

    modalEl.querySelector('#btn-none-gmf-welcome')?.addEventListener('click', () => {
        modalEl.querySelectorAll('.gmf-welcome-subtype').forEach(sel => {
            const accId = sel.getAttribute('data-acc-id');
            const acc = financeData.customAccounts.find(a => a.id === accId);
            if (acc) {
                acc.accountSubType = sel.value;
                acc.gmfExempt = false;
                acc.gmfReviewed = true;
            }
        });
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        modalEl.classList.add('hidden');
        if (typeof updateDashboard === 'function') updateDashboard();
    });

    modalEl.querySelector('#btn-later-gmf-welcome')?.addEventListener('click', () => {
        modalEl.classList.add('hidden');
    });

    modalEl.classList.remove('hidden');
};

// Verificar al iniciar la app (cuando ya esté desbloqueada / en sesión)
setTimeout(() => {
    const authOverlay = document.getElementById('auth-overlay') || document.getElementById('pin-overlay');
    const isLocked = authOverlay && !authOverlay.classList.contains('hidden');
    if (!isLocked) {
        window.openGmfWelcomeModal();
    } else if (authOverlay) {
        const unlockObs = new MutationObserver(() => {
            if (authOverlay.classList.contains('hidden')) {
                unlockObs.disconnect();
                setTimeout(() => window.openGmfWelcomeModal(), 300);
            }
        });
        unlockObs.observe(authOverlay, { attributes: true, attributeFilter: ['class'] });
    }
}, 500);

// --- SINCRONIZACION GOOGLE DRIVE (DESHABILITADA HONESTAMENTE EN MODO LOCAL-FIRST) ---
document.getElementById('pref-link-gdrive')?.addEventListener('change', (e) => {
    e.target.checked = false;
    const controls = document.getElementById('cloud-sync-controls');
    const nameEl = document.getElementById('cloud-account-name');
    const emailEl = document.getElementById('cloud-account-email');
    if (nameEl) {
        nameEl.innerText = 'Vincular Google Drive';
        nameEl.style.color = 'var(--text-main)';
    }
    if (emailEl) {
        emailEl.innerText = 'Disponible en una futura actualizacion';
    }
    controls?.classList.add('hidden');
    alert('La sincronizacion en la nube aun no esta disponible. Usa "Exportar Respaldo" para guardar una copia cifrada (.lumen) en tu dispositivo.');
});

document.getElementById('btn-cloud-backup')?.addEventListener('click', () => {
    alert('[Próximamente] Se subirá un archivo cifrado con todas tus finanzas a tu Google Drive personal.');
});

document.getElementById('btn-cloud-restore')?.addEventListener('click', () => {
    alert('[Próximamente] La app descargará y aplicará tu último respaldo desde Google Drive.');
});

// ==========================================
// FUNCIÓN DE MANTENIMIENTO Y RECÁLCULO
// ==========================================
document.getElementById('btn-recalculate-all')?.addEventListener('click', () => {
    if (typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Sincronizar y Recalcular',
            subtitle: 'Mantenimiento preventivo',
            message: 'Esta acción validará el historial de todas tus cuentas, corregirá decimales huérfanos y recalculará las proyecciones usando los parámetros actuales. ¿Continuar?',
            confirmText: 'Sí, recalcular',
            cancelText: 'Cancelar',
            danger: false,
            onConfirm: executeMasterRecalculation
        });
    } else if (confirm('Esto validará todas las cuentas y corregirá decimales. ¿Continuar?')) {
        executeMasterRecalculation();
    }
});

function executeMasterRecalculation() {
    try {
        if (!financeData || !financeData.transactions) {
            if (typeof window.openBentoAlertModal === 'function') {
                window.openBentoAlertModal('No hay datos para recalcular.', { title: 'Aviso' });
            }
            return;
        }

        let repairedCount = 0;

        // 1. LIMPIEZA DE DECIMALES EN TRANSACCIONES
            financeData.transactions.forEach(tx => {
                const oldAmount = tx.amount;
                tx.amount = round2(tx.amount || 0);
                if (tx.budgetedAmount) tx.budgetedAmount = round2(tx.budgetedAmount);
                if (tx.extraCharges) tx.extraCharges = round2(tx.extraCharges);
                if (tx.surchargeAmount) tx.surchargeAmount = round2(tx.surchargeAmount);
                if (tx.monthlyQuota) tx.monthlyQuota = round2(tx.monthlyQuota);
                if (tx.totalWithInterest) tx.totalWithInterest = round2(tx.totalWithInterest);
                if (tx.extraPrincipalPaid) tx.extraPrincipalPaid = round2(tx.extraPrincipalPaid);
                if (tx.amount !== oldAmount) repairedCount++;
            });

            // 2. PURGAR ÚNICAMENTE REGISTROS CORRUPTOS SIN PERDER HISTORIAL DE BOLSILLOS ELIMINADOS NI COLILLA
            const validAccountIds = new Set([
                ...(financeData.customAccounts || []).map(a => String(a.id)),
                ...(financeData.pockets || []).map(p => String(p.id)),
                'CxC_Gastos_Acompanante',
                '__PAYROLL_DEDUCTION__'
            ]);
        const isPreservedHistoricalPocket = (accId, label) =>
            Boolean(label) || String(accId || '').startsWith('Pocket_');

        const originalLength = financeData.transactions.length;
        financeData.transactions = financeData.transactions.filter(tx => {
            if (!tx || !tx.account || tx.account === 'undefined' || tx.account === 'null') return false;
            const hasOrigin = validAccountIds.has(String(tx.account)) || isPreservedHistoricalPocket(tx.account, tx._accLabel);
            if (tx.type === 'transfer') {
                const hasDest = Boolean(
                    tx.toAccount && (validAccountIds.has(String(tx.toAccount)) || isPreservedHistoricalPocket(tx.toAccount, tx._toAccLabel))
                );
                return hasOrigin && hasDest;
            }
            return hasOrigin;
        });
        repairedCount += (originalLength - financeData.transactions.length);

        // 3. ACTUALIZAR SALDOS DE CUENTAS / DEUDAS (BARRIDO DESDE EL DÍA 0)
        const cleanRateNum = typeof round4 === 'function' ? round4 : round2;
        financeData.customAccounts.forEach(acc => {
            if (acc.category === 'debt' || acc.category === 'credit_card') {
                if (acc.debtOriginal) acc.debtOriginal = round2(acc.debtOriginal);
                if (acc.debtMonthlyPayment) acc.debtMonthlyPayment = round2(acc.debtMonthlyPayment);
                if (acc.debtMonthlyFixedFees !== undefined) acc.debtMonthlyFixedFees = round2(acc.debtMonthlyFixedFees);
                if (acc.rate) acc.rate = cleanRateNum(acc.rate);
                if (acc.debtRate) acc.debtRate = cleanRateNum(acc.debtRate);
                if (acc.creditLimit) acc.creditLimit = round2(acc.creditLimit);
            }
        });

        if (typeof syncCxcRealizedIncomes === 'function') syncCxcRealizedIncomes();

        // 4. GUARDAR EN BÓVEDA + INDEXEDDB Y REINICIAR DE FORMA TRANSACCIONAL
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        if (typeof window.openBentoAlertModal === 'function') {
            window.openBentoAlertModal(`¡Mantenimiento exitoso!\nSe revisó el historial y se ajustaron ${repairedCount} anomalías.`, { title: 'Sincronización Completa', buttonText: 'Entendido' });
        }

        setTimeout(async () => {
            await window.LumenSecurity?.flushVault?.();
            await window.LumenDB?.flush?.();
            window.location.reload();
        }, 2200);

    } catch (error) {
        console.error('Error en recálculo:', error);
        if (typeof window.openBentoAlertModal === 'function') {
            window.openBentoAlertModal('Ocurrió un error al ejecutar el mantenimiento.', { title: 'Error' });
        }
    }
}

// --- WRAPPERS SEGUROS DE NAVEGACIÓN DE 1 TOQUE (DESPACHADOS POR data-lumen-cmd) ---
const LUMI_PULSE_TOPIC_QUERIES = Object.freeze({
    briefing: 'Dame mi pulso financiero de hoy',
    liquidity: 'Analiza mi pulso de hoy y mi riesgo de caja',
    receivables: '¿Quién me debe plata?',
    cdt: '¿Cómo van los rendimientos de mis CDTs?',
    budget: '¿Cómo voy con mi presupuesto?',
    debts: '¿Cómo hago mi plan de salida de deudas?',
    nba: '¿Cuál es mi siguiente mejor acción financiera?',
    calibrate: '¿Qué topes debería calibrar según mi historial?'
});

const prepareSafeFlowTransition = () => {
    if (isLumiVaultBlocked()) return false;
    cancelPendingLumiReply(false);
    document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return false;
    return true;
};

window.openCashProjectionFlow = (horizon = '15d') => {
    if (!prepareSafeFlowTransition()) return;
    const validHorizons = new Set(['eom', '15d', '30d', '60d']);
    const safeH = validHorizons.has(String(horizon)) ? String(horizon) : '15d';
    if (typeof window.openCashProjectionModal === 'function') {
        window.openCashProjectionModal();
        const sel = document.getElementById('cash-proj-horizon-select');
        if (sel && sel.value !== safeH) {
            sel.value = safeH;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }
};

window.openQuickTxFlow = (mode = 'income') => {
    if (!prepareSafeFlowTransition()) return;
    if (typeof window.openOmniModal !== 'function') return;

    if (mode === 'payroll') {
        const curMId = getMonthId(currentDate);
        const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(curMId) : null;
        let amount = '';
        let description = 'Pago de nómina';
        if (pSt && pSt.hasSalary) {
            const dNum = currentDate.getDate();
            let quickPeriod = '';
            if (pSt.isBiweekly) {
                const prefer2Q = (pSt.paid1Q && !pSt.paid2Q) || (dNum > (pSt.splitBoundary || 16) && !pSt.paid2Q);
                if (prefer2Q && pSt.remNet2Q > 0) {
                    amount = pSt.remNet2Q;
                    description = 'Pago n\u00f3mina (2Q)';
                    quickPeriod = '2Q';
                } else if (!pSt.paid1Q && pSt.remNet1Q > 0) {
                    amount = pSt.remNet1Q;
                    description = 'Pago n\u00f3mina (1Q)';
                    quickPeriod = '1Q';
                } else {
                    quickPeriod = dNum <= (pSt.splitBoundary || 16) ? '1Q' : '2Q';
                }
            } else if (!pSt.paidMonthly && pSt.remNetMonthly > 0) {
                amount = pSt.remNetMonthly;
                description = 'Pago de n\u00f3mina';
                quickPeriod = 'M';
            }
        }
        window.openOmniModal({
            type: 'income',
            category: 'Salario / N\u00f3mina::General',
            description,
            amount,
            payrollPeriod: quickPeriod
        });
        return;
    }

    const safeType = (mode === 'expense' || mode === 'transfer') ? mode : 'income';
    window.openOmniModal({ type: safeType });
};

window.confirmLumiAliasFlow = (tokenId) => {
    if (typeof window.LumenSecurity?.isVaultLocked === 'function' && window.LumenSecurity.isVaultLocked()) return;
    const action = typeof window.LumiPlannerCore?.consumePendingAliasAction === 'function'
        ? window.LumiPlannerCore.consumePendingAliasAction(tokenId)
        : null;
    if (!action) {
        if (typeof showToast === 'function') {
            showToast('Esta confirmación de alias ya fue usada o expiró.');
        }
        return;
    }
    if (typeof financeData === 'undefined' || !financeData) return;
    if (!financeData.lumiAliases || typeof financeData.lumiAliases !== 'object' || Array.isArray(financeData.lumiAliases)) {
        financeData.lumiAliases = {};
    }
    const safeKey = String(action.aliasKey || '').trim().toLowerCase();
    const unsafeKeys = new Set(['__proto__', 'proto', 'prototype', 'constructor', 'tostring', 'valueof', 'hasownproperty', 'isprototypeof', 'propertyisenumerable', 'tolocalestring', '__definegetter__', '__definesetter__', '__lookupgetter__', '__lookupsetter__']);
    if (!safeKey || safeKey.length < 2 || safeKey.length > 32 || /__/.test(safeKey) || unsafeKeys.has(safeKey)) return;
    if (action.op === 'delete') {
        if (Object.prototype.hasOwnProperty.call(financeData.lumiAliases, safeKey)) {
            delete financeData.lumiAliases[safeKey];
        }
    } else if (action.op === 'set') {
        Object.defineProperty(financeData.lumiAliases, safeKey, {
            value: {
                alias: String(action.alias || safeKey).slice(0, 40),
                targetName: String(action.targetName || '').slice(0, 80),
                targetKind: String(action.targetKind || 'entity').slice(0, 32)
            },
            enumerable: true,
            writable: true,
            configurable: true
        });
    }
    if (typeof saveData === 'function') {
        saveData();
    } else if (typeof localStorage !== 'undefined') {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    }
    if (typeof showToast === 'function') {
        showToast(action.op === 'delete'
            ? `Alias "${action.alias}" eliminado de tu bóveda.`
            : `Alias "${action.alias}" → ${action.targetName} guardado en bóveda.`);
    }
};

window.openLumiDraftTxFlow = (draftId) => {
    if (!prepareSafeFlowTransition()) return;
    const draft = window.LumiDraftCore?.consumeDraft?.(draftId) || null;
    if (!draft) { if (typeof showToast === "function") showToast("Este borrador ya fue usado o expir\u00f3."); return; }
    if (draft.draftKind && !["tx", "tx_shared", "tx_split", "tx_fx"].includes(draft.draftKind)) {
        if (window.LumiEvolution?.executeSpecialDraftFlow?.(draft)) return;
    }
    if (typeof window.openOmniModal !== "function") return;
    const safeType = (draft.type === "income" || draft.type === "transfer") ? draft.type : "expense";
    const isFx = Boolean(draft.currency && draft.currency !== "COP");
    window.openOmniModal({ mode: "create", type: safeType, title: draft.modalTitle || null, amount: (!isFx && draft.amount > 0) ? draft.amount : "", account: draft.account || "", toAccount: safeType === "transfer" ? (draft.toAccount || "") : "", category: safeType !== "transfer" ? (draft.category || "") : "", description: draft.description || "", merchant: draft.merchant || "", status: "closed", dateMs: draft.dateMs || null, installments: draft.installments > 1 ? draft.installments : 1 });
    if (safeType !== "transfer" && draft.category) { const cEl = document.getElementById("trans-category"); if (cEl && cEl.value === draft.category) cEl.dispatchEvent(new Event("change", { bubbles: true })); }
    if (isFx) {
        if (typeof window.setActiveTxCurrency === "function") window.setActiveTxCurrency(draft.currency, { preserveAmount: false, clearOnSwitch: false });
        const aEl = document.getElementById("amount"); if (aEl && draft.amount > 0) { aEl.value = typeof formatNumberInput === "function" ? formatNumberInput(draft.amount, 2) : String(draft.amount); aEl.dispatchEvent(new Event("input", { bubbles: true })); }
    }
    if (draft.sharedExpense && safeType === "expense") {
        const chk = document.getElementById("is-shared-expense");
        if (chk) {
            const det = chk.closest("details"); if (det) det.open = true;
            chk.checked = true; chk.dispatchEvent(new Event("change", { bubbles: true }));
            const ow = document.getElementById("shared-owed-amount"), db = document.getElementById("shared-debtor-name");
            if (ow && draft.sharedExpense.owedAmount > 0) { delete ow.dataset.autoSynced; ow.value = typeof formatNumberInput === "function" ? formatNumberInput(draft.sharedExpense.owedAmount) : String(draft.sharedExpense.owedAmount); ow.dispatchEvent(new Event("input", { bubbles: true })); }
            if (db && draft.sharedExpense.debtorName) { db.value = draft.sharedExpense.debtorName; db.dispatchEvent(new Event("input", { bubbles: true })); }
        }
    }
    if (Array.isArray(draft.splitItems) && draft.splitItems.length >= 2 && typeof renderSplitItems === "function") {
        const bAcc = draft.account || document.getElementById("account")?.value || "";
        splitState.type = safeType; splitState.baseAmount = round2(draft.amount); splitState.editSplitGroupId = null;
        splitState.items = draft.splitItems.map((it) => ({ amount: round2(it.amount), category: it.category || "", account: it.account || bAcc, description: it.description || "" }));
        document.getElementById("split-tx-modal")?.classList.remove("hidden"); renderSplitItems(); if (typeof updateSplitTotals === "function") updateSplitTotals();
    }
    if (draft.smsQueueMeta) window.LumiEvolution?.mountSmsQueueBannerInTxModal?.(draft.smsQueueMeta);
    else document.getElementById("lumi-sms-queue-banner")?.remove();
};
window.openAccountsOverviewFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    const accountsModal = document.getElementById('accounts-modal');
    if (accountsModal) {
        document.getElementById('account-detail-view')?.classList.add('hidden');
        document.getElementById('accounts-list-view')?.classList.remove('hidden');
        if (typeof renderAccountsBreakdown === 'function') {
            renderAccountsBreakdown(currentBalances);
        }
        accountsModal.classList.remove('hidden');
    } else {
        document.getElementById('drawer-accounts')?.click();
    }
};

window.openCardsOverviewFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    const cardsModal = document.getElementById('cards-modal');
    if (cardsModal && typeof renderCardsBreakdown === 'function') {
        renderCardsBreakdown(currentBalances);
        cardsModal.classList.remove('hidden');
    } else {
        document.getElementById('drawer-cards')?.click();
    }
};

window.openDebtsOverviewFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    const debtsModal = document.getElementById('debts-modal');
    if (debtsModal && typeof renderDebtsBreakdown === 'function') {
        let totalLoansDebt = 0;
        (financeData.customAccounts || []).forEach((acc) => {
            if (acc.category === 'debt' && round2(currentBalances[acc.id] || 0) > 0) {
                totalLoansDebt = round2(totalLoansDebt + round2(currentBalances[acc.id] || 0));
            }
        });
        renderDebtsBreakdown(currentBalances, totalLoansDebt);
        debtsModal.classList.remove('hidden');
    } else {
        document.getElementById('drawer-debts')?.click();
    }
};

window.openDebtPlannerFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    const drawerBtn = document.getElementById('drawer-debt-planner');
    if (drawerBtn) {
        drawerBtn.click();
        return;
    }
    document.getElementById('open-debt-planner-btn')?.click();
};

window.openPortfolioBuyoutFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    if (typeof window.openPortfolioBuyoutModal === 'function') {
        window.openPortfolioBuyoutModal();
    }
};

window.openBudgetFlow = (mode = 'overview') => {
    if (!prepareSafeFlowTransition()) return;
    window.switchMainTab?.('budget');
    if (mode === 'rebalance') {
        requestAnimationFrame(() => {
            if (typeof openBudgetRebalanceModal === 'function') {
                openBudgetRebalanceModal();
            } else {
                document.getElementById('btn-open-budget-rebalance')?.click();
            }
        });
    } else if (mode === 'calibrate') {
        requestAnimationFrame(() => {
            if (typeof currentBudgetType !== 'undefined' && currentBudgetType !== 'expense') {
                document.getElementById('tab-budget-expense')?.click();
            }
            if (typeof window.openBudgetCalibratorModal === 'function') {
                window.openBudgetCalibratorModal();
            } else {
                document.getElementById('btn-open-budget-calibrator')?.click();
            }
        });
    }
};

window.openCdtPortfolioFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    document.getElementById('drawer-cdt')?.click();
};

window.openPocketsFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    if (typeof openSavingsSection === 'function') {
        openSavingsSection('pockets');
    } else {
        document.getElementById('pockets-modal')?.classList.remove('hidden');
        if (typeof renderPocketsView === 'function') renderPocketsView();
    }
};

window.openSubscriptionsFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    const subBtn = document.getElementById('drawer-subscriptions');
    if (subBtn) {
        subBtn.click();
    } else {
        document.getElementById('subscriptions-modal')?.classList.remove('hidden');
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
    }
};

window.openHealthFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    document.getElementById('widget-financial-health')?.click();
};

window.openAssetsFlow = () => {
    if (!prepareSafeFlowTransition()) return;
    const assetsModal = document.getElementById('assets-modal');
    if (assetsModal && typeof renderAssetsBreakdown === 'function') {
        assetsModal.classList.remove('hidden');
        renderAssetsBreakdown();
    } else {
        document.getElementById('drawer-assets')?.click();
    }
};

window.openHistoryFilterFlow = (filterKey = 'all') => {
    if (!prepareSafeFlowTransition()) return;
    const allowedFilters = new Set(['all', 'pending', 'income', 'expense', 'transfer']);
    const safeFilter = allowedFilters.has(String(filterKey)) ? String(filterKey) : 'all';
    window.switchMainTab?.('movements');
    if (typeof activeHistoryFilter !== 'undefined') {
        activeHistoryFilter = safeFilter;
    }
    document.querySelectorAll('.pill-btn[data-filter]').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-filter') === safeFilter);
    });
    if (typeof updateDashboard === 'function') updateDashboard();
};

window.openLumiPulseTopic = (topicKey = 'briefing') => {
    if (isLumiVaultBlocked()) return;
    const safeKey = Object.prototype.hasOwnProperty.call(LUMI_PULSE_TOPIC_QUERIES, topicKey)
        ? topicKey
        : 'briefing';
    const prompt = LUMI_PULSE_TOPIC_QUERIES[safeKey];
    if (typeof window.openLumenAssistant === 'function') {
        window.openLumenAssistant();
    }
    if (typeof scheduleLumiQuestion === 'function') {
        scheduleLumiQuestion(prompt, 160);
    }
};

window.dismissDailyPulseSignal = (dismissKey) => {
    if (isLumiVaultBlocked()) return;
    const key = String(dismissKey || '').trim();
    const keyRe = /^(?:pulse_|surplus_assign_)[a-zA-Z0-9_.:-]+$/;
    if (!key || key.length > 100 || !keyRe.test(key)) return;

    const todayIso = typeof toLocalIsoDateStr === 'function'
        ? toLocalIsoDateStr(currentDate)
        : currentDate.toLocaleDateString('en-CA');

    if (typeof dismissSmartAlert === 'function') {
        if (key.startsWith('pulse_calm_')) {
            dismissSmartAlert(`bell:${key}`);
        } else {
            if (typeof evaluateDailyPulse === 'function') {
                const urgentStripActive = Boolean(document.querySelector('#ios-alerts-container .urgent-alerts-strip'));
                const curPulse = evaluateDailyPulse({
                    monthId: getMonthId(currentDate),
                    urgentStripActive
                });
                (curPulse?.signals || []).forEach(sig => {
                    const sKey = String(sig?.dismissKey || '').trim();
                    if (sig?.kind !== 'calm_margin' && sKey && keyRe.test(sKey)) {
                        dismissSmartAlert(`bell:${sKey}`);
                    }
                });
            }
            dismissSmartAlert(`bell:${key}`);
            dismissSmartAlert(`pulse_calm_${todayIso}`);
        }
    }
    if (typeof syncDismissedAlertsButton === 'function') {
        syncDismissedAlertsButton();
    }
    if (typeof updateDashboard === 'function') {
        updateDashboard();
    }
    window.showLumenToast?.('Pulso movido a la campana de notificaciones', 'info');
};

// (#btn-open-lumi gestionado centralmente en el Enrutador Global Unico)

// --- GUARDADO DE COLOR MODO VIAJE (BENTO GRID) ---
document.addEventListener('click', (e) => {
    const tripBtn = e.target.closest('.trip-color-btn');
    if (tripBtn) {
        e.stopPropagation();

        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.tripTheme = tripBtn.getAttribute('data-trip-color');
        localStorage.setItem('myFinances', JSON.stringify(financeData));

        if (typeof applyThemeUI === 'function') {
            applyThemeUI();
        }
        if (financeData.tripMode && financeData.tripMode.active && typeof renderTripModeBanner === 'function') {
            renderTripModeBanner();
        }
    }
});
// --- SINCRONIZACIÓN AL PÍXEL DE LA ALTURA REAL DEL ENCABEZADO (.top-bar) ---
window.syncLumenTopBarHeight = () => {
    const topBar = document.querySelector('.top-bar');
    if (!topBar) return;
    const rect = topBar.getBoundingClientRect();
    if (rect.height <= 0) return;
    const h = Math.round(rect.bottom > 0 ? rect.bottom : rect.height);
    if (h >= 40 && h <= 160) {
        document.documentElement.style.setProperty('--lumen-top-bar-h', `${h}px`);
    }
};

if (!window._lumenTopBarSyncInit) {
    window._lumenTopBarSyncInit = true;
    const scheduleTopBarSync = () => requestAnimationFrame(() => window.syncLumenTopBarHeight?.());
    const bindTopBarObserver = () => {
        window.syncLumenTopBarHeight?.();
        const topBar = document.querySelector('.top-bar');
        if (topBar && typeof ResizeObserver === 'function' && !topBar.dataset.heightObs) {
            topBar.dataset.heightObs = '1';
            new ResizeObserver(scheduleTopBarSync).observe(topBar);
        }
    };
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bindTopBarObserver, { once: true });
    } else {
        bindTopBarObserver();
    }
    window.addEventListener('load', scheduleTopBarSync, { once: true });
    window.addEventListener('resize', scheduleTopBarSync, { passive: true });
    window.addEventListener('orientationchange', scheduleTopBarSync, { passive: true });
    window.visualViewport?.addEventListener?.('resize', scheduleTopBarSync, { passive: true });
}

// --- RESET AUTOMÁTICO DE SCROLL AL ABRIR CUALQUIER MODAL O SUBVISTA ---
const resetModalScrollPosition = (rootEl) => {
    if (!rootEl) return;
    window.syncLumenTopBarHeight?.();
    rootEl.scrollTop = 0;
    rootEl.querySelectorAll('.modal-content, .budget-scroll-body, .profile-body, .profile-menu-list, .bento-picker-scroll, [style*="overflow-y"]').forEach(sc => {
        sc.scrollTop = 0;
    });
};

const modalScrollObserver = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
        const target = m.target;
        if (target && target.nodeType === 1 && !target.classList.contains('hidden')) {
            if (target.classList.contains('modal') || target.classList.contains('profile-body')) {
                resetModalScrollPosition(target);
                requestAnimationFrame(() => resetModalScrollPosition(target));
            }
        }
    });
});

document.querySelectorAll('.modal, .profile-body').forEach(el => {
    modalScrollObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
});

// ============================================================================
// REVELADO SUAVE AL TERMINAR CARGA INICIAL (EVITA PARPADEO FOUC)
// ============================================================================
(() => {
    const revealLumen = () => {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                document.body?.classList.add('lumen-ready');
            });
        });
    };
    if (document.readyState === 'complete') revealLumen();
    else window.addEventListener('load', revealLumen, { once: true });
})();


window.addEventListener('lumen:mode-changed', () => {
    const allowMultiNow = typeof window.isTxModalFeatureEnabled === 'function'
        ? window.isTxModalFeatureEnabled('multicurrency')
        : (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tx_multicurrency'));
    if (!allowMultiNow && activeTxCurrency !== 'COP') {
        window.setActiveTxCurrency('COP', { preserveAmount: true, clearOnSwitch: false });
    }
    const allowGmfNow = typeof window.isTxModalFeatureEnabled === 'function'
        ? window.isTxModalFeatureEnabled('gmfImpact')
        : (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('gmf_tax'));
    if (!allowGmfNow) {
        document.getElementById('gmf-welcome-modal')?.classList.add('hidden');
    }
    renderTransactionGmfPreview();
});

globalThis.LumenAppOmnimodal = Object.freeze({
    syncTxModalActionButtons: window.syncTxModalActionButtons,
    getActiveTxCurrency: window.getActiveTxCurrency,
    resolveActiveTxCurrencyRate,
    getActiveTxAmountCop: window.getActiveTxAmountCop,
    setActiveTxCurrency: window.setActiveTxCurrency,
    openOmniModal: window.openOmniModal,
    openEditModal: window.openEditModal,
    updateCalculatorDisplay,
    updateCCInstallmentsPreview,
    syncTransferAllocationSummary,
    updateTransferAllocationUI,
    removeSplitItem: window.removeSplitItem,
    updateCoinRoundingUI,
    renderUnassignedSurplusBanner: window.renderUnassignedSurplusBanner,
    renderUpcoming7DaysWidget: window.renderUpcoming7DaysWidget,
    renderTransactionGmfPreview,
    openQuickGmfTxFlow: window.openQuickGmfTxFlow,
    openGmfWelcomeModal: window.openGmfWelcomeModal,
    executeMasterRecalculation,
    syncLumenTopBarHeight: window.syncLumenTopBarHeight
});

// ============================================================
// FIX V2.3.1.1-r5: SINCRONIZACION DETERMINISTICA DE CUENTA DESTINO VS CATEGORIA
// ============================================================
(() => {
    window.__LUMEN_BUILD__ = '2.3.2-r16';

    const formatAccountTriggerMeta = (accId) => {
        if (!accId) return '';
        if (String(accId) === '__PAYROLL_DEDUCTION__') {
            return 'Colilla \u00B7 $0 salida bancos';
        }
        const pck = (financeData?.pockets || []).find(p => String(p.id) === String(accId));
        if (pck) {
            const pBal = round2((pck.principal || 0) + (pck.yields || 0));
            return `Ahorro: ${formatMoney(pBal)}`;
        }
        const acc = (financeData?.customAccounts || []).find(a => String(a.id) === String(accId));
        if (!acc) return '';
        const bal = round2(currentBalances?.[acc.id] || 0);
        if (acc.category === 'credit_card' || acc.category === 'debt') {
            return `Saldo: ${formatMoney(Math.max(0, bal))}`;
        }
        if (String(acc.id).startsWith('CxC_')) {
            return `Por cobrar: ${formatMoney(Math.max(0, bal))}`;
        }
        return `Disp: ${formatMoney(bal)}`;
    };

    window.enforceOmniTypeGroupsLayout = (forcedType = '', customTitle = null) => {
        const tSel = document.getElementById('type');
        const effType = forcedType || tSel?.value || 'expense';
        const isTr = effType === 'transfer';
        const isInc = effType === 'income';

        const modalEl = document.getElementById('transaction-modal');
        if (modalEl) modalEl.setAttribute('data-tx-mode', effType);

        const toGrp = document.getElementById('group-to-account');
        const catGrp = document.getElementById('group-category');
        if (toGrp) {
            toGrp.classList.toggle('hidden', !isTr);
            if (isTr) toGrp.style.removeProperty('display');
        }
        if (catGrp) {
            catGrp.classList.toggle('hidden', isTr);
            if (!isTr) catGrp.style.removeProperty('display');
        }
        document.getElementById('group-budgeted-amount')?.classList.toggle('hidden', isTr);
        document.getElementById('btn-swap-transfer-accounts')?.classList.toggle('hidden', !isTr);

        const lblAcc = document.getElementById('label-account');
        if (lblAcc) {
            lblAcc.innerText = isTr ? 'Cuenta Origen' : (isInc ? 'Cuenta Destino' : 'Cuenta / Tarjeta');
        }
        if (customTitle && document.getElementById('modal-title')) {
            document.getElementById('modal-title').innerText = customTitle;
        }
    };

    window.syncOmniRichAccountTriggers = (forcedType = '', customTitle = null) => {
        window.enforceOmniTypeGroupsLayout(forcedType, customTitle);
        const tSel = document.getElementById('type');
        const effType = forcedType || tSel?.value || 'expense';
        const toSelCheck = document.getElementById('to-account');
        if (effType === 'transfer' && toSelCheck && toSelCheck.options.length === 0 && typeof renderAccountSelects === 'function') {
            renderAccountSelects(false);
        }

        const syncOneSelect = (selId, trigId, metaId) => {
            const sel = document.getElementById(selId);
            const trig = document.getElementById(trigId) || document.querySelector(`[data-target-select="${selId}"]`);
            if (!sel || !trig) return;
            const opt = sel.options[sel.selectedIndex];
            const txtEl = trig.querySelector('.bento-trigger-text');
            if (txtEl) {
                txtEl.textContent = (opt && opt.value) ? opt.textContent : 'Seleccionar...';
            }
            const metaEl = metaId ? document.getElementById(metaId) : trig.querySelector('.tx-trigger-meta');
            if (metaEl) {
                if (opt && opt.value) {
                    const privOn = (typeof isPrivacyMode !== 'undefined' && isPrivacyMode)
                        || localStorage.getItem('myFinancesPrivacyMode') === 'true';
                    const rawMeta = formatAccountTriggerMeta(opt.value);
                    metaEl.textContent = privOn && typeof window.maskInlineCurrency === 'function'
                        ? window.maskInlineCurrency(rawMeta)
                        : rawMeta;
                } else {
                    metaEl.textContent = '';
                }
            }
        };

        syncOneSelect('account', 'bento-trigger-account', 'tx-account-meta');
        syncOneSelect('to-account', 'bento-trigger-to-account', 'tx-to-account-meta');
    };

    document.getElementById('type')?.addEventListener('change', () => {
        window.syncOmniRichAccountTriggers();
        requestAnimationFrame(() => window.syncOmniRichAccountTriggers());
    });
    document.getElementById('account')?.addEventListener('change', () => window.syncOmniRichAccountTriggers());
    document.getElementById('to-account')?.addEventListener('change', () => window.syncOmniRichAccountTriggers());

    document.addEventListener('lumen:tx-modal-open', () => {
        const customT = window._pendingCustomOmniTitle || null;
        window.syncOmniRichAccountTriggers('', customT);
        requestAnimationFrame(() => window.syncOmniRichAccountTriggers('', customT));
        setTimeout(() => {
            window.syncOmniRichAccountTriggers('', customT);
            window._pendingCustomOmniTitle = null;
        }, 45);
    });
})();

// ============================================================
// EXTENSION V2.3.1.1: COLILLA BIDIRECCIONAL, RECARGO EN GASTOS Y RETORNO A FICHA
// ============================================================
(() => {
    let _syncingPayrollBox = false;
    let _pendingSurchargeChild = null;

    window.ensureVirtualPayrollOriginOption = (toAccId = '', forcedOriginId = '') => {
        const accSel = document.getElementById('account');
        const curType = document.getElementById('type')?.value || '';
        if (!accSel) return;
        const targetId = toAccId || document.getElementById('to-account')?.value || '';
        const toAcc = (financeData?.customAccounts || []).find(a => String(a.id) === String(targetId));
        const shouldExist = curType === 'transfer' && ((toAcc?.category === 'debt' || (financeData?.pockets || []).some(p => String(p.id) === String(document.getElementById('to-account')?.value || ''))) || String(forcedOriginId) === '__PAYROLL_DEDUCTION__');
        let opt = accSel.querySelector('option[value="__PAYROLL_DEDUCTION__"]');

        if (shouldExist) {
            if (!opt) {
                opt = document.createElement('option');
                opt.value = '__PAYROLL_DEDUCTION__';
                opt.textContent = 'Descuento de N\u00F3mina (Colilla \u00B7 sin mover bancos)';
                accSel.appendChild(opt);
            }
            if (String(forcedOriginId) === '__PAYROLL_DEDUCTION__') {
                accSel.value = '__PAYROLL_DEDUCTION__';
            }
        } else if (opt) {
            const wasSelected = accSel.value === '__PAYROLL_DEDUCTION__';
            opt.remove();
            if (wasSelected && typeof getDefaultAccountId === 'function') {
                accSel.value = getDefaultAccountId(true);
            }
        }

        const bentoTrigTxt = document.querySelector('#bento-trigger-account .bento-trigger-text');
        if (bentoTrigTxt && accSel.selectedIndex >= 0) {
            bentoTrigTxt.textContent = accSel.options[accSel.selectedIndex].textContent;
        }
    };

    let _manualPayrollPeriodTouched = false;
    window.resetOmniSurchargeAndPayrollUI = () => {
        _manualPayrollPeriodTouched = false;
        _pendingSurchargeChild = null;
        document.getElementById('tx-expense-surcharge-box')?.classList.add('hidden');
        document.getElementById('tx-expense-surcharge-fields')?.classList.add('hidden');
        const surAmt = document.getElementById('tx-expense-surcharge-amount');
        const surDesc = document.getElementById('tx-expense-surcharge-desc');
        if (surAmt) surAmt.value = '';
        if (surDesc) surDesc.value = '';
        document.getElementById('tx-expense-surcharge-badge')?.classList.add('hidden');

        const payBox = document.getElementById('tx-payroll-settlement-box');
        const payList = document.getElementById('tx-payroll-items-list');
        const payBase = document.getElementById('tx-payroll-base-net');
        const paySum = document.getElementById('tx-payroll-settlement-summary');
        if (payBox) payBox.classList.add('hidden');
        if (payList) payList.innerHTML = '';
        if (payBase) payBase.value = '';
        if (paySum) paySum.innerHTML = '';
    };

    const updateSurchargeHint = () => {
        const surAmt = Math.max(0, round2(parseMoneyInput(document.getElementById('tx-expense-surcharge-amount')?.value)));
        const totAmt = Math.max(0, round2(parseMoneyInput(document.getElementById('amount')?.value)));
        document.getElementById('tx-expense-surcharge-badge')?.classList.toggle('hidden', surAmt <= 0);
        const hint = document.getElementById('tx-expense-surcharge-hint');
        if (hint) {
            hint.innerHTML = (surAmt > 0 && totAmt > surAmt)
                ? `Base en categor\u00EDa: <b class="positive">${formatMoney(round2(totAmt - surAmt))}</b> \u00B7 Recargo en Cuotas / Intereses: <b class="negative">${formatMoney(surAmt)}</b>`
                : 'El gasto base va a su categor\u00EDa real y el recargo se registra aparte en <b>Cuotas / Intereses</b> sin alterar el total pagado.';
        }
    };

    window.restoreOmniExpenseSurcharge = (surchargeChild) => {
        const surBox = document.getElementById('tx-expense-surcharge-box');
        if (!surBox || !surchargeChild) return;
        surBox.classList.remove('hidden');
        document.getElementById('tx-expense-surcharge-fields')?.classList.remove('hidden');
        const surAmtInp = document.getElementById('tx-expense-surcharge-amount');
        const surDescInp = document.getElementById('tx-expense-surcharge-desc');
        if (surAmtInp) surAmtInp.value = formatNumberInput(round2(surchargeChild.amount || 0));
        if (surDescInp) surDescInp.value = stripLeadingEmoji(surchargeChild.description || '').split(':')[0].trim() || 'Inter\u00E9s de mora';
        updateSurchargeHint();
    };

    window.prepareOmniExpenseSurchargeOnSubmit = (txData, finalAmount, instStatus, baseDateObj) => {
        _pendingSurchargeChild = null;
        const surBox = document.getElementById('tx-expense-surcharge-box');
        if (!surBox || surBox.classList.contains('hidden')) return true;
        const surAmt = Math.max(0, round2(parseMoneyInput(document.getElementById('tx-expense-surcharge-amount')?.value)));
        if (surAmt <= 0) {
            delete txData.surchargeAmount;
            delete txData.surchargeDesc;
            return true;
        }
        if (surAmt >= finalAmount) {
            alert('El valor de mora o comisi\u00F3n debe ser menor al monto total del gasto.');
            return false;
        }
        const surDesc = (document.getElementById('tx-expense-surcharge-desc')?.value || '').trim() || 'Mora / Comisi\u00F3n';
        txData.amount = round2(finalAmount - surAmt);
        txData.surchargeAmount = surAmt;
        txData.surchargeDesc = surDesc;
        if (instStatus === 'pending' && !(parseMoneyInput(document.getElementById('trans-budgeted-amount')?.value) > 0)) {
            txData.budgetedAmount = txData.amount;
        }
        if (instStatus === 'closed') {
            const intCat = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
            _pendingSurchargeChild = {
                id: typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(baseDateObj.getTime() + 620) : (baseDateObj.getTime() + 620),
                monthId: txData.monthId,
                type: 'expense',
                status: 'closed',
                account: txData.account,
                category: intCat ? intCat.name : 'Cuotas / Intereses',
                subcategory: 'General',
                description: `${surDesc}: ${stripLeadingEmoji(txData.description || 'Gasto')}`,
                amount: surAmt,
                date: txData.date,
                isAdjustment: false,
                isSurchargeChild: true,
                isUnifiedSettlementChild: true
            };
        }
        return true;
    };

    window.commitOmniExpenseSurchargeChild = (parentTx) => {
        if (!_pendingSurchargeChild || !parentTx) return;
        _pendingSurchargeChild.linkedToTransfer = parentTx.id;
        financeData.transactions.push(_pendingSurchargeChild);
        _pendingSurchargeChild = null;
    };

    const isPayrollCategorySelected = () => {
        if ((document.getElementById('type')?.value || '') !== 'income') return false;
        if (document.getElementById('tx-is-refund-check')?.checked) return false;
        const [catPart, subPart] = String(document.getElementById('trans-category')?.value || '').split('::');
        const cleanC = stripLeadingEmoji(catPart || '').trim().toLowerCase();
        const cleanS = stripLeadingEmoji(subPart || '').trim().toLowerCase();
        return (cleanC.includes('salario') || cleanC.includes('n\u00F3mina') || cleanC.includes('nomina')) && cleanS !== 'anticipo';
    };

    const recalcPayrollBoxTotals = (source = 'items') => {
        const payBox = document.getElementById('tx-payroll-settlement-box');
        if (!payBox || payBox.classList.contains('hidden')) return;
        const baseInp = document.getElementById('tx-payroll-base-net');
        const amtInp = document.getElementById('amount');
        const sumEl = document.getElementById('tx-payroll-settlement-summary');
        const listEl = document.getElementById('tx-payroll-items-list');
        if (!baseInp || !amtInp || !listEl) return;

        let totalLib = 0, totalPock = 0;
        listEl.querySelectorAll('.tx-payroll-lib-card[data-lib-kind="debt"]').forEach(card => {
            if (!card.querySelector('.tx-pay-lib-chk')?.checked) return;
            totalLib = round2(totalLib
                + Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-cap')?.value)))
                + Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-int')?.value)))
                + Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-fee')?.value))));
        });
        listEl.querySelectorAll('.tx-payroll-lib-card[data-lib-kind="pocket"]').forEach(card => {
            if (!card.querySelector('.tx-pay-pock-chk')?.checked) return;
            totalPock = round2(totalPock + Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-pock-amt')?.value))));
        });

        const totalDed = round2(totalLib + totalPock);
        if (source === 'amount' && !_syncingPayrollBox) {
            _syncingPayrollBox = true;
            const impliedBase = round2(Math.max(0, round2(parseMoneyInput(amtInp.value))) + totalDed);
            baseInp.value = impliedBase > 0 ? formatNumberInput(impliedBase) : '';
            _syncingPayrollBox = false;
        } else if (!_syncingPayrollBox) {
            _syncingPayrollBox = true;
            const bankNet = Math.max(0, round2(Math.max(0, round2(parseMoneyInput(baseInp.value))) - totalDed));
            amtInp.value = bankNet > 0 ? formatNumberInput(bankNet) : '';
            amtInp.dispatchEvent(new Event('input', { bubbles: true }));
            _syncingPayrollBox = false;
        }
        if (sumEl) {
            sumEl.innerHTML = `Libranzas: <b class="negative">-${formatMoney(totalLib)}</b> \u00B7 Ahorro n\u00F3mina: <b style="color:var(--accent);">-${formatMoney(totalPock)}</b> \u00B7 Entra al banco: <b class="positive">${formatMoney(Math.max(0, round2(parseMoneyInput(amtInp.value))))}</b>`;
        }
    };

    const buildPayrollItemsDOM = (forcedPeriod = '', restoredLibs = null, preservePrefilledNet = false) => {
        const payBox = document.getElementById('tx-payroll-settlement-box');
        const listEl = document.getElementById('tx-payroll-items-list');
        const perSel = document.getElementById('tx-payroll-period-select');
        const baseInp = document.getElementById('tx-payroll-base-net');
        if (!payBox || !listEl || !perSel || !baseInp) return;

        const salCfg = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null) : null) || {};
        const dateVal = document.getElementById('trans-date')?.value || '';
        const refDt = /^\d{4}-\d{2}-\d{2}$/.test(dateVal) ? new Date(`${dateVal}T12:00:00`) : new Date(currentDate);
        const mId = getMonthId(refDt);

        const restoredDebtIds = new Set(Array.isArray(restoredLibs) ? restoredLibs.map(r => r?.debtId ? String(r.debtId) : '').filter(Boolean) : []);
        const restoredPocketIds = new Set(Array.isArray(restoredLibs) ? restoredLibs.map(r => r?.pocketId ? String(r.pocketId) : '').filter(Boolean) : []);
        const colillaSnap = typeof computeBalancesUpTo === 'function' ? computeBalancesUpTo(mId) : { bals: currentBalances || {} };
        const getLiveDebtBal = (accId) => Math.max(0, round2(colillaSnap?.bals?.[accId] ?? currentBalances?.[accId] ?? 0));
        const libDebts = (financeData.customAccounts || []).filter(a => a.category === 'debt' && ((a.payrollDeduction && getLiveDebtBal(a.id) > 0.01) || restoredDebtIds.has(String(a.id))));
        const libPockets = (financeData.pockets || []).filter(p => {
            if (restoredPocketIds.has(String(p.id))) return true;
            if (!p.payrollDeduction) return false;
            const pGoal = round2(p.goal || 0);
            const pBal = round2((p.principal || 0) + (p.yields || 0));
            if (pGoal > 0 && round2(pGoal - pBal) <= 0.005) return false;
            return typeof getPocketPayrollMonthlyQuota === 'function' ? getPocketPayrollMonthlyQuota(p, refDt) > 0 : round2(p.customQuota || 0) > 0;
        });
        if (libDebts.length === 0 && libPockets.length === 0 && !restoredLibs) {
            payBox.classList.add('hidden');
            return;
        }

        payBox.classList.remove('hidden');
        const _inferSmartPeriod = () => {
            const descNow = String(document.getElementById('description')?.value || '');
            if (/\(1Q\)|\b1ra?\s*quincena\b|\bquincena\s*1\b/i.test(descNow)) return '1Q';
            if (/\(2Q\)|\b2da?\s*quincena\b|\bquincena\s*2\b/i.test(descNow)) return '2Q';
            const isBi = salCfg.frequency === 'biweekly' || /\bquincena\b/i.test(descNow);
            if (!isBi) return 'M';
            const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(mId, { ...salCfg, frequency: 'biweekly' }) : null;
            if (pSt && pSt.hasSalary) {
                if (pSt.paid1Q && !pSt.paid2Q) return '2Q';
                if (!pSt.paid1Q && pSt.paid2Q) return '1Q';
                return refDt.getDate() <= (pSt.splitBoundary || 16) ? '1Q' : '2Q';
            }
            const fbDays = typeof window.getResolvedSalaryPayDays === 'function' ? window.getResolvedSalaryPayDays({ ...salCfg, frequency: 'biweekly' }, refDt.getFullYear(), refDt.getMonth()) : [15, 30];
            const fbBound = Math.floor(((fbDays[0] || 15) + (fbDays[1] || 30)) / 2);
            return refDt.getDate() <= fbBound ? '1Q' : '2Q';
        };
        if (forcedPeriod) perSel.value = forcedPeriod;
        else if (!restoredLibs) perSel.value = _inferSmartPeriod();
        const periodVal = perSel.value || 'M';
        const ratio = (periodVal === '1Q' || periodVal === '2Q') ? 0.5 : 1;
        const metrics = (Number(salCfg.basicSalary) > 0 && typeof calculateLaborMetrics === 'function') ? calculateLaborMetrics(salCfg, refDt) : null;
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const restoredMap = new Map();
        if (Array.isArray(restoredLibs)) {
            restoredLibs.forEach(rl => {
                if (rl.debtId) restoredMap.set(`debt:${rl.debtId}`, rl);
                if (rl.pocketId) restoredMap.set(`pock:${rl.pocketId}`, rl);
            });
        }

        let cardsHtml = '';
        let sumDefaultDed = 0;
        libDebts.forEach(d => {
            const debtBalNow = getLiveDebtBal(d.id);
            const qInfo = getDebtMonthlyQuotaBreakdown(d, debtBalNow, { monthId: mId, refDate: refDt });
            const rest = restoredMap.get(`debt:${d.id}`);
            const splitBoundForManual = (() => {
                const rD = typeof window.getResolvedSalaryPayDays === 'function' ? window.getResolvedSalaryPayDays({ ...salCfg, frequency: 'biweekly' }, refDt.getFullYear(), refDt.getMonth()) : [15, 30];
                return Math.floor(((rD[0] || 15) + (rD[1] || 30)) / 2);
            })();
            const alreadyManual = !rest && (financeData.transactions || []).some(t => {
                if (t.isDeleted || !isTxClosed(t) || t.type !== 'transfer' || t.account !== '__PAYROLL_DEDUCTION__' || String(t.toAccount) !== String(d.id) || getTxMonthId(t) !== mId) return false;
                if (periodVal !== '1Q' && periodVal !== '2Q') return true;
                const tDay = (typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, refDt) : new Date(Number(t.id) || refDt.getTime())).getDate();
                return periodVal === '1Q' ? (tDay <= splitBoundForManual) : (tDay > splitBoundForManual);
            });
            const checked = rest ? true : (!restoredLibs && !alreadyManual);
            const firstCapH = round2((qInfo.totalPrincipal || 0) * 0.5);
            const rawCapPer = periodVal === '2Q' ? round2((qInfo.totalPrincipal || 0) - firstCapH) : (periodVal === '1Q' ? firstCapH : round2(qInfo.totalPrincipal || 0));
            const capDef = rest ? round2(rest.principal || 0) : Math.min(debtBalNow, Math.max(0, rawCapPer));
            const firstIntH = round2((qInfo.totalInterest || 0) * 0.5);
            const intDef = rest ? round2(rest.interest || 0) : (periodVal === '2Q' ? round2((qInfo.totalInterest || 0) - firstIntH) : (periodVal === '1Q' ? firstIntH : round2(qInfo.totalInterest || 0)));
            const firstFeeH = round2((qInfo.totalFixedFees || 0) * 0.5);
            const feeDef = rest ? round2(rest.extraFees || 0) : (periodVal === '2Q' ? round2((qInfo.totalFixedFees || 0) - firstFeeH) : (periodVal === '1Q' ? firstFeeH : round2(qInfo.totalFixedFees || 0)));
            if (checked) sumDefaultDed = round2(sumDefaultDed + capDef + intDef + feeDef);
            cardsHtml += `
                <div class="tx-payroll-lib-card" data-lib-kind="debt" data-debt-id="${escA(d.id)}">
                    <div class="tx-payroll-lib-head">
                        <strong style="font-size:0.75rem; color:var(--text-main);">Libranza: ${esc(stripLeadingEmoji(d.name))}</strong>
                        <input type="checkbox" class="tx-pay-lib-chk" ${checked ? 'checked' : ''} style="width:16px; height:16px; accent-color:var(--sem-income);">
                    </div>
                    <div class="tx-settle-grid" style="grid-template-columns:repeat(3, minmax(0, 1fr));">
                        <div class="form-group"><label>Capital ($)</label><input type="text" class="money-input tx-pay-lib-cap" inputmode="decimal" value="${capDef > 0 ? formatNumberInput(capDef) : ''}" placeholder="0"></div>
                        <div class="form-group"><label>Inter\u00E9s ($)</label><input type="text" class="money-input tx-pay-lib-int" inputmode="decimal" value="${intDef > 0 ? formatNumberInput(intDef) : ''}" placeholder="0"></div>
                        <div class="form-group"><label>Seguros ($)</label><input type="text" class="money-input tx-pay-lib-fee" inputmode="decimal" value="${feeDef > 0 ? formatNumberInput(feeDef) : ''}" placeholder="0"></div>
                    </div>
                </div>`;
        });
        libPockets.forEach(p => {
            const rest = restoredMap.get(`pock:${p.id}`);
            const qMonth = typeof getPocketPayrollMonthlyQuota === 'function' ? getPocketPayrollMonthlyQuota(p, refDt) : round2(p.customQuota || 0);
            const firstHalfQ = round2(qMonth * 0.5);
            const rawPeriodPocket = periodVal === '2Q' ? round2(qMonth - firstHalfQ) : (periodVal === '1Q' ? firstHalfQ : qMonth);
            const pGoalVal = round2(p.goal || 0);
            const remGoalCap = pGoalVal > 0 ? Math.max(0, round2(pGoalVal - round2((p.principal || 0) + (p.yields || 0)))) : rawPeriodPocket;
            const pDef = rest ? round2(rest.pocketAmt || 0) : Math.min(remGoalCap, rawPeriodPocket);
            const splitBoundForPocket = (() => {
                const rD = typeof window.getResolvedSalaryPayDays === 'function' ? window.getResolvedSalaryPayDays({ ...salCfg, frequency: 'biweekly' }, refDt.getFullYear(), refDt.getMonth()) : [15, 30];
                return Math.floor(((rD[0] || 15) + (rD[1] || 30)) / 2);
            })();
            const alreadyManualPocket = !rest && (financeData.transactions || []).some(t => {
                if (t.isDeleted || !isTxClosed(t) || t.type !== 'transfer' || t.account !== '__PAYROLL_DEDUCTION__' || String(t.toAccount) !== String(p.id) || getTxMonthId(t) !== mId) return false;
                if (periodVal !== '1Q' && periodVal !== '2Q') return true;
                const tDay = (typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, refDt) : new Date(Number(t.id) || refDt.getTime())).getDate();
                return periodVal === '1Q' ? (tDay <= splitBoundForPocket) : (tDay > splitBoundForPocket);
            });
            const checked = rest ? true : (!restoredLibs && !alreadyManualPocket);
            if (checked) sumDefaultDed = round2(sumDefaultDed + pDef);
            cardsHtml += `
                <div class="tx-payroll-lib-card" data-lib-kind="pocket" data-pocket-id="${escA(p.id)}">
                    <div class="tx-payroll-lib-head">
                        <strong style="font-size:0.75rem; color:var(--text-main);">Ahorro: ${esc(stripLeadingEmoji(p.name))}</strong>
                        <input type="checkbox" class="tx-pay-pock-chk" ${checked ? 'checked' : ''} style="width:16px; height:16px; accent-color:var(--accent);">
                    </div>
                    <div class="tx-settle-grid" style="grid-template-columns:1fr;">
                        <div class="form-group"><label>Aporte en colilla ($)</label><input type="text" class="money-input tx-pay-pock-amt" inputmode="decimal" value="${pDef > 0 ? formatNumberInput(pDef) : ''}" placeholder="0"></div>
                    </div>
                </div>`;
        });
        listEl.innerHTML = cardsHtml;
        listEl.querySelectorAll('input').forEach(inp => {
            inp.addEventListener('input', () => recalcPayrollBoxTotals('items'));
            inp.addEventListener('change', () => recalcPayrollBoxTotals('items'));
        });
        const curAmt = Math.max(0, round2(parseMoneyInput(document.getElementById('amount')?.value)));
        const keepExplicitNet = Boolean((restoredLibs || preservePrefilledNet) && curAmt > 0);
        let baseLaborNet = 0;
        if (keepExplicitNet) baseLaborNet = round2(curAmt + sumDefaultDed);
        else if (metrics) {
            const slotNet = periodVal === '1Q' ? metrics.net1Q : (periodVal === '2Q' ? metrics.net2Q : metrics.net);
            baseLaborNet = round2(slotNet + round2(((metrics.payrollDebtDeductions || 0) + (metrics.payrollSavingsDeductions || 0)) * ratio));
        } else if (curAmt > 0) baseLaborNet = round2(curAmt + sumDefaultDed);
        _syncingPayrollBox = true;
        baseInp.value = baseLaborNet > 0 ? formatNumberInput(baseLaborNet) : '';
        _syncingPayrollBox = false;
        recalcPayrollBoxTotals(keepExplicitNet ? 'amount' : 'items');
    };

    window.syncOmniAuxSettlementPanels = (opts = {}) => {
        const curType = document.getElementById('type')?.value || 'expense';
        const accObj = typeof getAccountObj === 'function' ? getAccountObj(document.getElementById('account')?.value || '') : { category: 'asset' };
        const surBox = document.getElementById('tx-expense-surcharge-box');
        if (surBox) {
            const isCreditPurchase = curType === 'expense' && (accObj.category === 'credit_card' || accObj.debtType === 'revolving');
            surBox.classList.toggle('hidden', curType !== 'expense' || isCreditPurchase);
            if (!surBox.classList.contains('hidden')) updateSurchargeHint();
        }
        const payBox = document.getElementById('tx-payroll-settlement-box');
        if (payBox) {
            const editIdNow = document.getElementById('edit-id')?.value || '';
            const editTxNow = editIdNow ? (financeData.transactions || []).find(t => String(t.id) === String(editIdNow)) : null;
            if (editTxNow && ((typeof window.isPayrollLibranzaPaymentTx === 'function' && window.isPayrollLibranzaPaymentTx(editTxNow)) || (typeof window.isPayrollSavingsDepositTx === 'function' && window.isPayrollSavingsDepositTx(editTxNow)))) {
                payBox.classList.add('hidden');
                return;
            }
            if (isPayrollCategorySelected()) {
                if (editTxNow) {
                    if (opts.fromOpen || payBox.classList.contains('hidden')) {
                        window.restoreOmniPayrollFromTx(editTxNow);
                    }
                } else if (opts.fromOpen || payBox.classList.contains('hidden')) {
                    const hadUserTypedAmt = !opts.fromOpen && payBox.classList.contains('hidden') && round2(parseMoneyInput(document.getElementById('amount')?.value)) > 0;
                    buildPayrollItemsDOM(opts.payrollPeriod || '', null, Boolean(opts.preservePrefilledNet || hadUserTypedAmt));
                }
            } else {
                payBox.classList.add('hidden');
            }
        }
    };

    window.restoreOmniPayrollFromTx = (tx) => {
        if (!tx || tx.type !== 'income') return;
        const savedLibs = Array.isArray(tx.linkedLibranzas) && tx.linkedLibranzas.length > 0
            ? tx.linkedLibranzas
            : (Array.isArray(tx.pendingLibranzaItems) && tx.pendingLibranzaItems.length > 0 ? tx.pendingLibranzaItems : []);
        const guessPer = /\(1Q\)/i.test(tx.description || '') ? '1Q' : (/\(2Q\)/i.test(tx.description || '') ? '2Q' : (tx.payrollPeriod || 'M'));
        buildPayrollItemsDOM(guessPer, savedLibs);
    };

    window.revertOmniPayrollLinkedLibranzas = (oldTx) => {
        if (!oldTx || !Array.isArray(oldTx.linkedLibranzas)) return;
        const childIds = new Set();
        oldTx.linkedLibranzas.forEach(l => {
            if (l.txId) childIds.add(String(l.txId));
            if (l.intTxId) childIds.add(String(l.intTxId));
            if (l.feeTxId) childIds.add(String(l.feeTxId));
            if (l.pocketId && l.pocketAmt > 0 && (typeof revertPocketPrincipalDeposit === 'function' || typeof adjustPocketBalance === 'function')) { if (typeof revertPocketPrincipalDeposit === 'function') revertPocketPrincipalDeposit(l.pocketId, round2(l.pocketAmt)); else adjustPocketBalance(l.pocketId, -round2(l.pocketAmt)); }
            else if (l.targetTxId) {
                const tTx = financeData.transactions.find(t => String(t.id) === String(l.targetTxId));
                if (tTx) {
                    tTx.paidInstallments = Math.max(0, round2((parseFloat(tTx.paidInstallments) || 0) - (Number(l.quoteStep) || 0)));
                    if (Number(l.principalDelta)) {
                        const nx = round2((tTx.extraPrincipalPaid || 0) - round2(l.principalDelta));
                        tTx.extraPrincipalPaid = Math.abs(nx) < 0.005 ? 0 : nx;
                    }
                }
            } else if (l.debtId && l.quoteStep > 0) {
                if (Array.isArray(l.subTargets) && l.subTargets.length > 0) {
                    l.subTargets.forEach(st => {
                        const subTx = financeData.transactions.find(t => String(t.id) === String(st.txId));
                        if (subTx) subTx.paidInstallments = Math.max(0, round2((Number(subTx.paidInstallments) || 0) - (Number(st.quoteStep) || 0)));
                    });
                }
                const dAcc = financeData.customAccounts.find(a => String(a.id) === String(l.debtId));
                if (dAcc && dAcc.debtType !== 'revolving') dAcc.debtPaidQuotes = Math.max(0, round2((dAcc.debtPaidQuotes || 0) - Number(l.quoteStep)));
            }
        });
        if (childIds.size > 0) financeData.transactions = financeData.transactions.filter(t => !childIds.has(String(t.id)));
    };

    window.applyOmniPayrollColillaOnSubmit = (txData, txDateObj) => {
        const payBox = document.getElementById('tx-payroll-settlement-box');
        const listEl = document.getElementById('tx-payroll-items-list');
        if (!payBox || payBox.classList.contains('hidden') || !listEl) return;
        const periodVal = document.getElementById('tx-payroll-period-select')?.value || 'M';
        const qStep = (periodVal === '1Q' || periodVal === '2Q') ? 0.5 : 1;
        const intCat = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
        const finCatName = intCat ? intCat.name : 'Cuotas / Intereses';
        const allocId = (off) => (typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(txDateObj.getTime() + off) : (txDateObj.getTime() + off));
        const linkedOut = [];
        let seq = 110;

        listEl.querySelectorAll('.tx-payroll-lib-card[data-lib-kind="debt"]').forEach(card => {
            if (!card.querySelector('.tx-pay-lib-chk')?.checked) return;
            const dAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(card.getAttribute('data-debt-id') || ''));
            if (!dAcc) return;
            const capAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-cap')?.value)));
            const intAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-int')?.value)));
            const feeAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-fee')?.value)));
            const totQuota = round2(capAmt + intAmt + feeAmt);
            if (totQuota <= 0) return;
            const cleanName = stripLeadingEmoji(dAcc.name);
            let intTxId = null, feeTxId = null;
            if (intAmt > 0) {
                intTxId = allocId(seq++);
                financeData.transactions.push({ id: intTxId, monthId: txData.monthId, type: 'expense', status: 'closed', account: dAcc.id, category: finCatName, subcategory: 'General', description: `Intereses Libranza (${cleanName})`, amount: intAmt, date: txData.date, isAdjustment: false, isInterestCharge: true, isPayrollLibranzaChild: true, parentId: txData.id });
            }
            if (feeAmt > 0) {
                feeTxId = allocId(seq++);
                financeData.transactions.push({ id: feeTxId, monthId: txData.monthId, type: 'expense', status: 'closed', account: dAcc.id, category: finCatName, subcategory: 'General', description: `Seguros / Cargos Libranza (${cleanName})`, amount: feeAmt, date: txData.date, isAdjustment: false, isExtraFeeCharge: true, isPayrollLibranzaChild: true, parentId: txData.id });
            }
            const payAdjId = allocId(seq++);
            financeData.transactions.push({ id: payAdjId, monthId: txData.monthId, type: 'income', status: 'closed', account: dAcc.id, description: `Pago Cuota Libranza (${cleanName})`, amount: totQuota, date: txData.date, isAdjustment: true, isPayrollLibranzaPayment: true, isPayrollLibranzaChild: true, parentId: txData.id });
            let subTargets = null;
            if (typeof getPendingRevolvingPurchases === 'function') {
                const pendSubs = getPendingRevolvingPurchases(dAcc.id) || [];
                if (pendSubs.length > 0) {
                    subTargets = [];
                    pendSubs.forEach(ps => {
                        if (ps?.tx) {
                            ps.tx.paidInstallments = Math.min(ps.installments || 999, round2((Number(ps.tx.paidInstallments) || 0) + qStep));
                            subTargets.push({ txId: ps.tx.id, quoteStep: qStep });
                        }
                    });
                }
            }
            if (dAcc.debtType !== 'revolving') {
                dAcc.debtPaidQuotes = Math.min(dAcc.debtTotalQuotes || 999, round2((dAcc.debtPaidQuotes || 0) + qStep));
            }
            linkedOut.push({ txId: payAdjId, intTxId, feeTxId, debtId: dAcc.id, quoteStep: qStep, principal: capAmt, interest: intAmt, extraFees: feeAmt, ...(subTargets ? { subTargets } : {}) });
        });

        listEl.querySelectorAll('.tx-payroll-lib-card[data-lib-kind="pocket"]').forEach(card => {
            if (!card.querySelector('.tx-pay-pock-chk')?.checked) return;
            const pObj = (financeData.pockets || []).find(p => String(p.id) === String(card.getAttribute('data-pocket-id') || ''));
            const pAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-pock-amt')?.value)));
            if (!pObj || pAmt <= 0) return;
            if (typeof adjustPocketBalance === 'function') adjustPocketBalance(pObj.id, pAmt);
            const pTxId = allocId(seq++);
            financeData.transactions.push({ id: pTxId, monthId: txData.monthId, type: 'income', status: 'closed', account: pObj.id, description: `Ahorro N\u00F3mina: ${stripLeadingEmoji(pObj.name)}`, amount: pAmt, date: txData.date, isAdjustment: true, isPayrollSavingsDeposit: true, isPayrollLibranzaChild: true, parentId: txData.id });
            linkedOut.push({ txId: pTxId, pocketId: pObj.id, pocketAmt: pAmt, quoteStep: 0 });
        });

        txData.payrollPeriod = periodVal;
        if (linkedOut.length > 0) {
            txData.linkedLibranzas = linkedOut;
            delete txData.pendingLibranzas;
            delete txData.pendingLibranzaItems;
        }
    };

    window.captureOmniPendingPayrollColilla = (txData) => {
        const payBox = document.getElementById('tx-payroll-settlement-box');
        const listEl = document.getElementById('tx-payroll-items-list');
        if (!payBox || payBox.classList.contains('hidden') || !listEl || !txData) return;
        const periodVal = document.getElementById('tx-payroll-period-select')?.value || 'M';
        const qStep = (periodVal === '1Q' || periodVal === '2Q') ? 0.5 : 1;
        const pendingItems = [];

        listEl.querySelectorAll('.tx-payroll-lib-card[data-lib-kind="debt"]').forEach(card => {
            if (!card.querySelector('.tx-pay-lib-chk')?.checked) return;
            const debtId = card.getAttribute('data-debt-id') || '';
            const capAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-cap')?.value)));
            const intAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-int')?.value)));
            const feeAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-lib-fee')?.value)));
            if (debtId && round2(capAmt + intAmt + feeAmt) > 0) {
                pendingItems.push({ debtId, quoteStep: qStep, principal: capAmt, interest: intAmt, extraFees: feeAmt });
            }
        });
        listEl.querySelectorAll('.tx-payroll-lib-card[data-lib-kind="pocket"]').forEach(card => {
            if (!card.querySelector('.tx-pay-pock-chk')?.checked) return;
            const pocketId = card.getAttribute('data-pocket-id') || '';
            const pAmt = Math.max(0, round2(parseMoneyInput(card.querySelector('.tx-pay-pock-amt')?.value)));
            if (pocketId && pAmt > 0) {
                pendingItems.push({ pocketId, pocketAmt: pAmt, quoteStep: 0 });
            }
        });

        delete txData.linkedLibranzas;
        if (pendingItems.length > 0) {
            txData.pendingLibranzas = true;
            txData.pendingLibranzaItems = pendingItems;
            txData.payrollPeriod = periodVal;
            txData.isBiweeklyPayroll = (periodVal === '1Q' || periodVal === '2Q');
        } else {
            delete txData.pendingLibranzas;
            delete txData.pendingLibranzaItems;
        }
    };

    document.getElementById('btn-toggle-expense-surcharge')?.addEventListener('click', () => {
        document.getElementById('tx-expense-surcharge-fields')?.classList.toggle('hidden');
    });
    document.getElementById('tx-expense-surcharge-amount')?.addEventListener('input', updateSurchargeHint);
    document.getElementById('amount')?.addEventListener('input', () => {
        updateSurchargeHint();
        if (isPayrollCategorySelected()) recalcPayrollBoxTotals('amount');
    });
    document.getElementById('tx-payroll-base-net')?.addEventListener('input', () => recalcPayrollBoxTotals('base'));
    document.getElementById('tx-payroll-period-select')?.addEventListener('change', (e) => {
        _manualPayrollPeriodTouched = true;
        buildPayrollItemsDOM(e.target.value);
    });
    document.getElementById('trans-date')?.addEventListener('change', () => {
        if (document.getElementById('edit-id')?.value || !isPayrollCategorySelected()) return;
        const perSel = document.getElementById('tx-payroll-period-select');
        const curAmtNow = round2(parseMoneyInput(document.getElementById('amount')?.value));
        buildPayrollItemsDOM(_manualPayrollPeriodTouched ? (perSel?.value || '') : '', null, curAmtNow > 0 && _manualPayrollPeriodTouched);
    });
    document.getElementById('description')?.addEventListener('change', () => {
        if (document.getElementById('edit-id')?.value || _manualPayrollPeriodTouched || !isPayrollCategorySelected()) return;
        const dTxt = String(document.getElementById('description')?.value || '');
        const explicitP = /\(1Q\)|\b1ra?\s*quincena\b|\bquincena\s*1\b/i.test(dTxt) ? '1Q' : (/\(2Q\)|\b2da?\s*quincena\b|\bquincena\s*2\b/i.test(dTxt) ? '2Q' : '');
        const perSel = document.getElementById('tx-payroll-period-select');
        if (explicitP && perSel && perSel.value !== explicitP) {
            buildPayrollItemsDOM(explicitP, null, false);
        }
    });
    ['type', 'account', 'trans-category', 'tx-is-refund-check'].forEach(id => {
        document.getElementById(id)?.addEventListener('change', () => window.syncOmniAuxSettlementPanels({ fromOpen: false }));
    });
    document.addEventListener('lumen:tx-modal-open', () => {
                if (!document.getElementById('edit-id')?.value) {
                    window.resetOmniSurchargeAndPayrollUI();
                }
                const prefill = window._pendingOmniPayrollPrefill || null;
                window._pendingOmniPayrollPrefill = null;
                window.syncOmniAuxSettlementPanels({
                    fromOpen: true,
                    payrollPeriod: prefill?.payrollPeriod || '',
                    preservePrefilledNet: Boolean(prefill && prefill.explicitNetAmount > 0)
                });
            });

    const restoreOriginDetailIfPending = () => {
        const txModalEl = document.getElementById('transaction-modal');
        if (!txModalEl || !txModalEl.classList.contains('hidden') || txModalEl.classList.contains('tx-burst-reopen')) return;
        const ret = window.returnToAccountDetail;
        if (ret && ret.accountId && typeof window.openAccountDetail === 'function') {
            window.returnToAccountDetail = null;
            setTimeout(() => {
                if (document.getElementById('transaction-modal')?.classList.contains('hidden')) {
                    window.openAccountDetail(ret.accountId, ret.originType || 'home');
                }
            }, 40);
        }
    };

    document.addEventListener('submit', (e) => {
        if (e.target && e.target.id === 'transaction-form') setTimeout(restoreOriginDetailIfPending, 25);
    }, false);
    document.addEventListener('lumen:tx-modal-close', () => setTimeout(restoreOriginDetailIfPending, 25));

    // ============================================================
    // OPCION A: IDENTIFICACION Y PROTECCION DE ABONOS DE LIBRANZA
    // ============================================================
    window.findPayrollParentForChildTx = (tx) => {
        if (!tx) return null;
        const txs = financeData?.transactions || [];
        if (tx.parentId) {
            const byParent = txs.find(p => p && !p.isDeleted && String(p.id) === String(tx.parentId));
            if (byParent) return byParent;
        }
        const tid = String(tx.id);
        return txs.find(p =>
            p && !p.isDeleted && Array.isArray(p.linkedLibranzas) &&
            p.linkedLibranzas.some(l =>
                String(l.txId || '') === tid ||
                String(l.intTxId || '') === tid ||
                String(l.feeTxId || '') === tid
            )
        ) || null;
    };

    window.isPayrollLibranzaPaymentTx = (tx) => {
        if (!tx || tx.type !== 'income' || !tx.isAdjustment) return false;
        if (tx.isPayrollLibranzaPayment) return true;
        const cleanDesc = (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(tx.description || '') : String(tx.description || '')).trim();
        if (/^Pago\s+(Cuota\s+)?Libranza\b/i.test(cleanDesc)) return true;
        const accObj = typeof getAccountObj === 'function' ? getAccountObj(tx.account) : null;
        if (accObj && accObj.category === 'debt') {
            const parent = window.findPayrollParentForChildTx(tx);
            if (parent) return true;
        }
        return false;
    };

    window.isPayrollSavingsDepositTx = (tx) => {
        if (!tx || tx.type !== 'income' || !tx.isAdjustment) return false;
        if (tx.isPayrollSavingsDeposit) return true;
        const cleanDesc = (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(tx.description || '') : String(tx.description || '')).trim();
        if (/^Ahorro\s+N[\u00F3o]mina:/i.test(cleanDesc)) return true;
        const accObj = typeof getAccountObj === 'function' ? getAccountObj(tx.account) : null;
        if (accObj && accObj.category === 'pocket') {
            const parent = window.findPayrollParentForChildTx(tx);
            if (parent) return true;
        }
        return false;
    };

    const findTxTypeTabsBar = () => {
        const modal = document.getElementById('transaction-modal');
        if (!modal) return null;
        const expBtn = modal.querySelector('[data-type="expense"], [data-tx-type="expense"]');
        const incBtn = modal.querySelector('[data-type="income"], [data-tx-type="income"]');
        if (expBtn && incBtn && expBtn.parentElement === incBtn.parentElement) return expBtn.parentElement;
        return modal.querySelector('.tx-type-tabs, .tx-type-segmented, .type-tabs');
    };

    window.syncEditLibranzaLockBanner = (tx = null) => {
        const modal = document.getElementById('transaction-modal');
        const amtEl = document.getElementById('amount');
        const accEl = document.getElementById('account');
        const typeEl = document.getElementById('type');
        const dateEl = document.getElementById('trans-date');
        const timeEl = document.getElementById('trans-time');
        const trigAcc = document.getElementById('bento-trigger-account') || document.querySelector('[data-target-select="account"]');
        const catGrp = document.getElementById('group-category');
        const payShortcut = document.getElementById('quick-payroll-shortcut');
        const dupBtn = document.getElementById('duplicate-tx-btn');
        const calcBtn = document.getElementById('toggle-tx-calc-btn');
        const tabsBar = findTxTypeTabsBar();

        document.getElementById('tx-libranza-lock-banner')?.remove();

        const isLibPay = Boolean(tx && window.isPayrollLibranzaPaymentTx(tx));
        const isSavDep = Boolean(tx && window.isPayrollSavingsDepositTx(tx));
        const isProtected = isLibPay || isSavDep;

        if (!isProtected) {
            if (modal && modal.dataset.libranzaLocked === '1') {
                delete modal.dataset.libranzaLocked;
                accEl?.querySelectorAll('option[data-temp-libranza-acc="1"]').forEach(o => o.remove());
                if (amtEl) amtEl.readOnly = false;
                if (accEl) accEl.disabled = false;
                if (dateEl) dateEl.disabled = false;
                if (timeEl) timeEl.disabled = false;
                if (trigAcc) {
                    trigAcc.style.pointerEvents = '';
                    trigAcc.style.opacity = '';
                }
                if (tabsBar && tabsBar.dataset.hiddenByLibranza === '1') {
                    tabsBar.classList.remove('hidden');
                    delete tabsBar.dataset.hiddenByLibranza;
                }
                if (dupBtn && dupBtn.dataset.hiddenByLibranza === '1') {
                    dupBtn.classList.remove('hidden');
                    delete dupBtn.dataset.hiddenByLibranza;
                }
                if (calcBtn && calcBtn.dataset.hiddenByLibranza === '1') {
                    calcBtn.classList.remove('hidden');
                    delete calcBtn.dataset.hiddenByLibranza;
                }
            }
            return;
        }

        if (modal) modal.dataset.libranzaLocked = '1';
        const targetAccId = String(tx.account || '');
        const accObj = typeof getAccountObj === 'function' ? getAccountObj(targetAccId) : { name: targetAccId };
        const cleanAccName = (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(accObj?.name || targetAccId) : String(accObj?.name || targetAccId)).trim() || 'Cuenta vinculada';

        if (accEl && targetAccId) {
            accEl.querySelectorAll('option[data-temp-libranza-acc="1"]').forEach(o => o.remove());
            if (!Array.from(accEl.options).some(o => String(o.value) === targetAccId)) {
                const opt = document.createElement('option');
                opt.value = targetAccId;
                opt.textContent = cleanAccName;
                opt.setAttribute('data-temp-libranza-acc', '1');
                accEl.insertBefore(opt, accEl.firstChild);
            }
            accEl.value = targetAccId;
            accEl.disabled = true;
        }

        if (typeEl) typeEl.disabled = true;
        if (amtEl) amtEl.readOnly = true;
        if (dateEl) dateEl.disabled = true;
        if (timeEl) timeEl.disabled = true;
        if (trigAcc) {
            trigAcc.style.pointerEvents = 'none';
            trigAcc.style.opacity = '0.84';
        }
        if (tabsBar && !tabsBar.classList.contains('hidden')) {
            tabsBar.classList.add('hidden');
            tabsBar.dataset.hiddenByLibranza = '1';
        }
        if (dupBtn && !dupBtn.classList.contains('hidden')) {
            dupBtn.classList.add('hidden');
            dupBtn.dataset.hiddenByLibranza = '1';
        }
        if (calcBtn && !calcBtn.classList.contains('hidden')) {
            calcBtn.classList.add('hidden');
            calcBtn.dataset.hiddenByLibranza = '1';
        }

        const customTitle = isLibPay ? 'Abono por Libranza' : 'Ahorro por N\u00F3mina';
        const customAccLbl = isLibPay ? 'Cr\u00E9dito / Libranza' : 'Bolsillo destino';
        window._pendingCustomOmniTitle = customTitle;

        const applyVisualLock = () => {
            if (!modal || modal.dataset.libranzaLocked !== '1') return;
            if (accEl && targetAccId) accEl.value = targetAccId;
            if (typeof window.syncOmniRichAccountTriggers === 'function') {
                window.syncOmniRichAccountTriggers('income', customTitle);
            }
            const titleEl = document.getElementById('modal-title');
            if (titleEl) titleEl.innerText = customTitle;
            const lblAcc = document.getElementById('label-account');
            if (lblAcc) lblAcc.innerText = customAccLbl;
            catGrp?.classList.add('hidden');
            payShortcut?.classList.add('hidden');
            document.getElementById('tx-adjustment-convert-banner')?.remove();
        };

        applyVisualLock();
        requestAnimationFrame(applyVisualLock);
        setTimeout(applyVisualLock, 75);

        const txFormEl = document.getElementById('transaction-form');
        const txScrollEl = txFormEl?.querySelector('.tx-form-scroll') || txFormEl;
        if (txScrollEl) {
            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            const parentTx = window.findPayrollParentForChildTx(tx);
            const banner = document.createElement('div');
            banner.id = 'tx-libranza-lock-banner';
            banner.className = 'glass-sub-box';
            banner.style.cssText = 'margin-top:0; margin-bottom:12px; padding:10px 12px; border-color:var(--accent-border); background:color-mix(in srgb, var(--accent) 8%, var(--card-inner-bg)); display:flex; flex-direction:column; gap:8px;';
            const kindCopy = isLibPay
                ? `Descontado directamente de tu colilla para abonar a <b>${esc(cleanAccName)}</b> ($ 0 salida de bancos y excluido de ingresos).`
                : `Descontado directamente de tu colilla hacia el bolsillo <b>${esc(cleanAccName)}</b> ($ 0 salida de bancos y excluido de ingresos).`;
            const parentHint = parentTx
                ? ' Para ajustar capital, intereses, seguros o eliminar todo el paquete, edita la n\u00F3mina vinculada.'
                : ' El monto y la cuenta est\u00E1n protegidos para mantener cuadrado el saldo.';
            banner.innerHTML = `
                <div style="font-size:0.7188rem; line-height:1.4; color:var(--text-muted);">
                    <strong style="display:block; color:var(--text-main); font-size:0.75rem; margin-bottom:2px;">${isLibPay ? 'Abono autom\u00E1tico por libranza' : 'Ahorro autom\u00E1tico por n\u00F3mina'}</strong>
                    ${kindCopy}${parentHint}
                </div>
                ${parentTx ? `<button type="button" id="btn-open-linked-payroll-parent" class="mini-action-btn" style="align-self:flex-start; background:var(--accent-soft); color:var(--accent); border-color:var(--accent-border); font-weight:800; font-size:0.6875rem; padding:6px 11px;">Abrir n\u00F3mina vinculada</button>` : ''}
            `;
            txScrollEl.prepend(banner);

            if (parentTx) {
                banner.querySelector('#btn-open-linked-payroll-parent')?.addEventListener('click', (ev) => {
                    ev.preventDefault();
                    ev.stopPropagation();
                    window.openEditModal?.(parentTx.id);
                });
            }
        }
    };

    window.materializePendingTxChildrenOnConfirm = (tx, effDateObj = new Date()) => {
        if (!tx || tx.isDeleted) return;
        const safeDt = (effDateObj instanceof Date && !Number.isNaN(effDateObj.getTime())) ? effDateObj : new Date();
        const allocId = (off) => (typeof window.allocUniqueTxId === 'function'
            ? window.allocUniqueTxId(safeDt.getTime() + off)
            : (safeDt.getTime() + off + Math.floor(Math.random() * 400)));
        const intCat = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
        const finCatName = intCat ? intCat.name : 'Cuotas / Intereses';
        const txMId = tx.monthId || (typeof getTxMonthId === 'function' ? getTxMonthId(tx) : getMonthId(safeDt));
        const txDateLbl = tx.date || `${safeDt.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${safeDt.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;

        // 1. Nómina pendiente con colilla personalizada o libranzas automáticas
        if (tx.type === 'income' && (Array.isArray(tx.pendingLibranzaItems) || tx.pendingLibranzas)) {
            if (Array.isArray(tx.pendingLibranzaItems) && tx.pendingLibranzaItems.length > 0) {
                const linkedOut = [];
                let seq = 130;
                tx.pendingLibranzaItems.forEach(item => {
                    if (item.debtId) {
                        const dAcc = (financeData.customAccounts || []).find(a => String(a.id) === String(item.debtId));
                        if (!dAcc) return;
                        const capAmt = Math.max(0, round2(item.principal || 0));
                        const intAmt = Math.max(0, round2(item.interest || 0));
                        const feeAmt = Math.max(0, round2(item.extraFees || 0));
                        const totQuota = round2(capAmt + intAmt + feeAmt);
                        if (totQuota <= 0) return;
                        const qStep = Number(item.quoteStep) > 0 ? Number(item.quoteStep) : 1;
                        const cleanName = stripLeadingEmoji(dAcc.name);
                        let intTxId = null, feeTxId = null;
                        if (intAmt > 0) {
                            intTxId = allocId(seq++);
                            financeData.transactions.push({ id: intTxId, monthId: txMId, type: 'expense', status: 'closed', account: dAcc.id, category: finCatName, subcategory: 'General', description: `Intereses Libranza (${cleanName})`, amount: intAmt, date: txDateLbl, isAdjustment: false, isInterestCharge: true, isPayrollLibranzaChild: true, parentId: tx.id });
                        }
                        if (feeAmt > 0) {
                            feeTxId = allocId(seq++);
                            financeData.transactions.push({ id: feeTxId, monthId: txMId, type: 'expense', status: 'closed', account: dAcc.id, category: finCatName, subcategory: 'General', description: `Seguros / Cargos Libranza (${cleanName})`, amount: feeAmt, date: txDateLbl, isAdjustment: false, isExtraFeeCharge: true, isPayrollLibranzaChild: true, parentId: tx.id });
                        }
                        const payAdjId = allocId(seq++);
                        financeData.transactions.push({ id: payAdjId, monthId: txMId, type: 'income', status: 'closed', account: dAcc.id, description: `Pago Cuota Libranza (${cleanName})`, amount: totQuota, date: txDateLbl, isAdjustment: true, isPayrollLibranzaPayment: true, isPayrollLibranzaChild: true, parentId: tx.id });
                        let subTargets = null;
                        if (typeof getPendingRevolvingPurchases === 'function') {
                            const pendSubs = getPendingRevolvingPurchases(dAcc.id) || [];
                            if (pendSubs.length > 0) {
                                subTargets = [];
                                pendSubs.forEach(ps => {
                                    if (ps?.tx) {
                                        ps.tx.paidInstallments = Math.min(ps.installments || 999, round2((Number(ps.tx.paidInstallments) || 0) + qStep));
                                        subTargets.push({ txId: ps.tx.id, quoteStep: qStep });
                                    }
                                });
                            }
                        }
                        if (dAcc.debtType !== 'revolving') {
                            dAcc.debtPaidQuotes = Math.min(dAcc.debtTotalQuotes || 999, round2((dAcc.debtPaidQuotes || 0) + qStep));
                        }
                        linkedOut.push({ txId: payAdjId, intTxId, feeTxId, debtId: dAcc.id, quoteStep: qStep, principal: capAmt, interest: intAmt, extraFees: feeAmt, ...(subTargets ? { subTargets } : {}) });
                    } else if (item.pocketId && round2(item.pocketAmt || 0) > 0) {
                        const pObj = (financeData.pockets || []).find(p => String(p.id) === String(item.pocketId));
                        if (!pObj) return;
                        const pAmt = round2(item.pocketAmt);
                        if (typeof adjustPocketBalance === 'function') adjustPocketBalance(pObj.id, pAmt);
                        const pTxId = allocId(seq++);
                        financeData.transactions.push({ id: pTxId, monthId: txMId, type: 'income', status: 'closed', account: pObj.id, description: `Ahorro N\u00F3mina: ${stripLeadingEmoji(pObj.name)}`, amount: pAmt, date: txDateLbl, isAdjustment: true, isPayrollSavingsDeposit: true, isPayrollLibranzaChild: true, parentId: tx.id });
                        linkedOut.push({ txId: pTxId, pocketId: pObj.id, pocketAmt: pAmt, quoteStep: 0 });
                    }
                });
                if (linkedOut.length > 0) tx.linkedLibranzas = linkedOut;
            } else if (tx.pendingLibranzas && typeof applyPayrollLibranzas === 'function') {
                const appliedLib = applyPayrollLibranzas(txMId, tx.payrollPeriod || 'M', safeDt, !!tx.isBiweeklyPayroll);
                if (appliedLib.length > 0) {
                    tx.linkedLibranzas = appliedLib.map(l => ({
                        txId: l.txId, intTxId: l.intTxId, feeTxId: l.feeTxId || null, debtId: l.debtId,
                        targetTxId: l.targetTxId, pocketId: l.pocketId,
                        pocketAmt: l.pocketAmt, quoteStep: l.quoteStep,
                        principal: l.principal, interest: l.interest, extraFees: l.extraFees
                    }));
                }
            }
            delete tx.pendingLibranzas;
            delete tx.pendingLibranzaItems;
        }

        // 2. Gasto pendiente con recargo o mora separada
        if (tx.type === 'expense' && round2(tx.surchargeAmount || 0) > 0) {
            const hasSurChild = (financeData.transactions || []).some(c =>
                c && !c.isDeleted && String(c.linkedToTransfer) === String(tx.id) && (c.isSurchargeChild || c.isUnifiedSettlementChild)
            );
            if (!hasSurChild) {
                const surAmt = round2(tx.surchargeAmount);
                const surDesc = String(tx.surchargeDesc || 'Mora / Comisi\u00F3n').trim();
                financeData.transactions.push({
                    id: allocId(640),
                    monthId: txMId,
                    type: 'expense',
                    status: 'closed',
                    account: tx.account,
                    category: finCatName,
                    subcategory: 'General',
                    description: `${surDesc}: ${stripLeadingEmoji(tx.description || 'Gasto')}`,
                    amount: surAmt,
                    date: txDateLbl,
                    isAdjustment: false,
                    isSurchargeChild: true,
                    isUnifiedSettlementChild: true,
                    linkedToTransfer: tx.id
                });
                const accObj = typeof getAccountObj === 'function' ? getAccountObj(tx.account) : null;
                if (accObj?.category === 'pocket' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(tx.account, -surAmt);
                }
            }
        }

        // 3. Transferencia pendiente con intereses y/o seguros de deuda/tarjeta
        if (tx.type === 'transfer' && round2(tx.extraCharges || 0) > 0) {
            const hasExtraChild = (financeData.transactions || []).some(c =>
                c && !c.isDeleted && String(c.linkedToTransfer) === String(tx.id) && c.type === 'expense' && !c.isAdvanceFeeCharge
            );
            if (!hasExtraChild) {
                const toObj = tx.toAccount && typeof getAccountObj === 'function' ? getAccountObj(tx.toAccount) : null;
                const targetLabel = toObj ? stripLeadingEmoji(toObj.name) : 'Cr\u00E9dito';
                const b = (tx.settlementBuckets && typeof tx.settlementBuckets === 'object') ? tx.settlementBuckets : null;
                const intAmt = b ? Math.max(0, round2(b.interest || 0)) : 0;
                const feeAmt = b ? Math.max(0, round2(b.fees || 0)) : 0;
                const debtRefMeta = tx.toAccount ? { targetDebtId: tx.toAccount } : {};
                if (b && round2(intAmt + feeAmt) > 0) {
                    if (intAmt > 0) {
                        financeData.transactions.push({ id: allocId(740), monthId: txMId, type: 'expense', status: 'closed', account: tx.account, ...debtRefMeta, category: finCatName, subcategory: 'General', description: `Intereses (${targetLabel})`, amount: intAmt, date: txDateLbl, isAdjustment: false, isInterestCharge: true, isUnifiedSettlementChild: true, linkedToTransfer: tx.id });
                    }
                    if (feeAmt > 0) {
                        const feeLbl = String(b.feesDesc || 'Cargos / Fianza / Seguros').trim();
                        financeData.transactions.push({ id: allocId(760), monthId: txMId, type: 'expense', status: 'closed', account: tx.account, ...debtRefMeta, category: finCatName, subcategory: 'General', description: `${feeLbl} (${targetLabel})`, amount: feeAmt, date: txDateLbl, isAdjustment: false, isExtraFeeCharge: true, isUnifiedSettlementChild: true, linkedToTransfer: tx.id });
                    }
                } else {
                    financeData.transactions.push({ id: allocId(750), monthId: txMId, type: 'expense', status: 'closed', account: tx.account, ...debtRefMeta, category: finCatName, subcategory: 'General', description: `Cargos / Intereses (${targetLabel})`, amount: round2(tx.extraCharges), date: txDateLbl, isAdjustment: false, isExtraFeeCharge: true, isUnifiedSettlementChild: true, linkedToTransfer: tx.id });
                }
                const fromObj = typeof getAccountObj === 'function' ? getAccountObj(tx.account) : null;
                if (fromObj?.category === 'pocket' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(tx.account, -round2(tx.extraCharges));
                }
            }
        }
    };

    if (typeof window.openOmniModal === 'function' && !window.openOmniModal._libranzaLockWrapped) {
        const _origOpenOmniLib = window.openOmniModal;
        const _wrappedOpenOmniLib = function (config = {}) {
            window.syncEditLibranzaLockBanner(null);
            return _origOpenOmniLib.call(this, config);
        };
        _wrappedOpenOmniLib._libranzaLockWrapped = true;
        window.openOmniModal = _wrappedOpenOmniLib;
    }
})();
