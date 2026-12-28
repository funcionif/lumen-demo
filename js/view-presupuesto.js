// ============================================================
// JS/VIEW-PRESUPUESTO.JS — PRESUPUESTO, CATEGORÍAS, REBALANCEO Y CALIBRADOR
// Propósito único: interfaz del Módulo 3 (categorías, subcategorías,
// rollover, topes por mes y edición de orden), rebalanceo de sobregiros
// en 1 toque y calibrador estadístico de topes por medianas.
// ============================================================

window.openBudgetCalibratorModal = () => {
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('budget_calibrator')) return;
    if (window.LumenSecurity?.isVaultLocked?.() || typeof evaluateBudgetMedianCalibration !== 'function') return;

    const evalMId = getMonthId(viewDate);
    const cal = evaluateBudgetMedianCalibration({ monthId: evalMId });
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const fmtPriv = (v, compact = false) => `<span class="privacy-sensitive">${esc(compact ? formatCompact(v) : formatMoney(v))}</span>`;

    let modalEl = document.getElementById('budget-calibrator-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'budget-calibrator-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2645; align-items: center; justify-content: center; padding: 16px;';
        document.body.appendChild(modalEl);
        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl) {
                hasUnsavedChanges = false;
                modalEl.classList.add('hidden');
            }
        });
    }

    const closeModal = () => {
        hasUnsavedChanges = false;
        modalEl.classList.add('hidden');
    };

    if (cal.status === 'insufficient_history') {
        const curClosed = cal.closedMonthsEvaluated || 0;
        modalEl.innerHTML = `
            <div class="modal-content" style="width:100%; max-width:420px; margin:auto; border-radius:24px; padding:20px 18px; background:var(--modal-bg); border:1px solid var(--border-color);">
                <div class="modal-header" style="margin-bottom:10px;">
                    <div>
                        <h3 style="margin:0; font-size:1.0312rem; font-weight:800;">Calibrador por Medianas</h3>
                        <small style="color:var(--text-muted); font-size:0.6875rem;">Ajuste estadístico libre de picos atípicos</small>
                    </div>
                    <button type="button" id="close-budget-calibrator-btn" class="mini-action-btn">Cerrar</button>
                </div>
                <div id="budget-calibrator-body">
                    <div class="notif-empty-state" style="padding:22px 12px;">
                        <span class="drawer-icon-box subtle-box" style="width:44px; height:44px; border-radius:14px; color:var(--accent);">
                            ${typeof renderIcon === 'function' ? renderIcon('sliders', 20) : ''}
                        </span>
                        <strong style="font-size:0.875rem; color:var(--text-main);">Construyendo tu base histórica (${curClosed}/2 meses)</strong>
                        <small style="font-size:0.75rem; max-width:300px; line-height:1.45;">
                            Lumen necesita al menos <b>2 ciclos mensuales cerrados</b> con gastos para calcular medianas reales por categoría sin sugerirte topes sesgados por un mes incompleto.
                        </small>
                    </div>
                    <button type="button" id="btn-calibrator-ok-empty" class="btn btn-primary" style="width:100%;">Entendido</button>
                </div>
            </div>
        `;
        modalEl.querySelector('#close-budget-calibrator-btn')?.addEventListener('click', closeModal);
        modalEl.querySelector('#btn-calibrator-ok-empty')?.addEventListener('click', closeModal);
        modalEl.classList.remove('hidden');
        return;
    }

    if (cal.status === 'aligned' || !Array.isArray(cal.actionableCategories) || cal.actionableCategories.length === 0) {
        modalEl.innerHTML = `
            <div class="modal-content" style="width:100%; max-width:420px; margin:auto; border-radius:24px; padding:20px 18px; background:var(--modal-bg); border:1px solid var(--border-color);">
                <div class="modal-header" style="margin-bottom:10px;">
                    <div>
                        <h3 style="margin:0; font-size:1.0312rem; font-weight:800;">Calibrador por Medianas</h3>
                        <small style="color:var(--text-muted); font-size:0.6875rem;">Basado en ${cal.closedMonthsEvaluated} ${cal.closedMonthsEvaluated === 1 ? 'mes cerrado' : 'meses cerrados'}</small>
                    </div>
                    <button type="button" id="close-budget-calibrator-btn" class="mini-action-btn">Cerrar</button>
                </div>
                <div id="budget-calibrator-body">
                    <div class="notif-empty-state" style="padding:22px 12px;">
                        <span class="drawer-icon-box positive-box" style="width:44px; height:44px; border-radius:14px;">
                            ${typeof renderIcon === 'function' ? renderIcon('check', 20) : ''}
                        </span>
                        <strong style="font-size:0.875rem; color:var(--text-main);">¡Tus topes están bien calibrados!</strong>
                        <small style="font-size:0.75rem; max-width:300px; line-height:1.45;">
                            Tus presupuestos actuales guardan coherencia con tu mediana de gasto neto (descontando reembolsos y respetando gastos fijos).
                        </small>
                    </div>
                    <button type="button" id="btn-calibrator-ok-aligned" class="btn btn-primary" style="width:100%;">Cerrar</button>
                </div>
            </div>
        `;
        modalEl.querySelector('#close-budget-calibrator-btn')?.addEventListener('click', closeModal);
        modalEl.querySelector('#btn-calibrator-ok-aligned')?.addEventListener('click', closeModal);
        modalEl.classList.remove('hidden');
        return;
    }

    let activeScope = 'general_year';
    const items = cal.actionableCategories;

    const tagMeta = {
        overbudgeted: { cls: 'is-over', label: 'Libera caja' },
        underbudgeted: { cls: 'is-under', label: 'Tope corto' },
        unbudgeted: { cls: 'is-unbudgeted', label: 'Sin tope' }
    };

    const rowsHtml = items.map((c, idx) => {
        const tMeta = tagMeta[c.diagnosis] || tagMeta.unbudgeted;
        return `
            <label class="calibrator-row" data-cal-idx="${idx}">
                <div class="calibrator-row-top">
                    <span class="calibrator-row-left">
                        <input type="checkbox" class="calibrator-item-check" value="${escA(c.name)}" data-idx="${idx}" checked style="width:17px; height:17px; accent-color:var(--accent); flex-shrink:0;">
                        <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${esc(c.label)}</span>
                    </span>
                    <span class="calibrator-tag ${tMeta.cls}">${tMeta.label}</span>
                </div>
                <div class="calibrator-metrics">
                    <div class="calibrator-metric-col">
                        <span>Tope actual</span>
                        <strong>${fmtPriv(c.currentBaseLimit, true)}</strong>
                    </div>
                    <div class="calibrator-metric-col">
                        <span>Mediana (${c.sampleMonths}m)</span>
                        <strong>${fmtPriv(c.median, true)}</strong>
                    </div>
                    <div class="calibrator-metric-col">
                        <span>Sugerido</span>
                        <strong style="color:var(--accent);">${fmtPriv(c.suggestedLimit, true)}</strong>
                    </div>
                </div>
                <div class="calibrator-reason">${esc(c.reasonText)}</div>
            </label>
        `;
    }).join('');

    modalEl.innerHTML = `
        <div class="modal-content" style="width:100%; max-width:440px; max-height:88dvh; display:flex; flex-direction:column; margin:auto; border-radius:26px; padding:20px 18px; background:var(--modal-bg); border:1px solid var(--border-color);">
            <div class="modal-header" style="margin-bottom:10px; flex-shrink:0;">
                <div>
                    <h3 style="margin:0; font-size:1.0312rem; font-weight:800;">Calibrar Topes por Mediana</h3>
                    <small style="color:var(--text-muted); font-size:0.6875rem;">Historial analizado: ${cal.closedMonthsEvaluated} meses cerrados (sin picos ni viajes)</small>
                </div>
                <button type="button" id="close-budget-calibrator-btn" class="mini-action-btn">Cerrar</button>
            </div>

            <div id="budget-calibrator-body" style="display:flex; flex-direction:column; min-height:0; flex:1;">
                <div class="segmented-control" id="calibrator-scope-switch" style="margin-bottom:10px; flex-shrink:0;">
                    <button type="button" class="segmented-btn active" data-cal-scope="general_year" style="font-size:0.7188rem; padding:7px;">Base del año (${cal.year})</button>
                    <button type="button" class="segmented-btn" data-cal-scope="month_only" style="font-size:0.7188rem; padding:7px;">Solo ${esc(formatMonthName(viewDate))}</button>
                </div>

                <div class="calibrator-summary-box" id="calibrator-live-summary" style="flex-shrink:0;"></div>

                <div class="calibrator-list" style="flex:1; min-height:0;">
                    ${rowsHtml}
                </div>

                <button type="button" id="btn-apply-median-calibration" class="btn btn-primary" style="width:100%; flex-shrink:0;">
                    Aplicar calibración
                </button>
            </div>
        </div>
    `;

    modalEl.querySelector('#close-budget-calibrator-btn')?.addEventListener('click', closeModal);

    const checks = Array.from(modalEl.querySelectorAll('.calibrator-item-check'));
    const summaryBox = modalEl.querySelector('#calibrator-live-summary');
    const applyBtn = modalEl.querySelector('#btn-apply-median-calibration');

    const refreshSummaryUI = () => {
        let selectedDeltaSum = 0;
        let selectedFreedRes = 0;
        let selectedCount = 0;

        checks.forEach(chk => {
            const idx = parseInt(chk.getAttribute('data-idx'), 10);
            const item = items[idx];
            const rowEl = chk.closest('.calibrator-row');
            if (rowEl) rowEl.classList.toggle('is-unchecked', !chk.checked);
            if (chk.checked && item) {
                selectedCount++;
                selectedDeltaSum = round2(selectedDeltaSum + item.delta);
                selectedFreedRes = round2(selectedFreedRes + (item.freedBudgetReservation || 0));
            }
        });

        const baseTotal = cal.summary?.totalCurrentBudget || 0;
        const nextTotal = Math.max(0, round2(baseTotal + selectedDeltaSum));
        const availInc = cal.summary?.availableIncomeForExpenses || 0;
        const overIncome = availInc > 0 && nextTotal > availInc + 1000;

        if (summaryBox) {
            const impactValHtml = selectedFreedRes > 0
                ? `<strong style="color:var(--positive);">+${fmtPriv(selectedFreedRes, true)} libres</strong>`
                : `<strong style="color:var(--text-main);">${selectedDeltaSum >= 0 ? '+' : '−'}${fmtPriv(Math.abs(selectedDeltaSum), true)}</strong>`;
            const impactLabel = selectedFreedRes > 0 ? 'Impacto Libre Seguro' : 'Ajuste neto mensual';

            summaryBox.innerHTML = `
                <div class="calibrator-summary-grid">
                    <div class="calibrator-stat-cell">
                        <small>Presupuesto total</small>
                        <strong>${fmtPriv(baseTotal, true)} → ${fmtPriv(nextTotal, true)}</strong>
                    </div>
                    <div class="calibrator-stat-cell">
                        <small>${impactLabel}</small>
                        ${impactValHtml}
                    </div>
                </div>
                ${overIncome ? `<small style="font-size:0.6562rem; color:#d97706; font-weight:700;">Atención: el total sugerido supera tu ingreso libre tras cuotas (${fmtPriv(availInc, true)}).</small>` : ''}
            `;
        }

        if (applyBtn) {
            applyBtn.disabled = selectedCount === 0;
            applyBtn.style.opacity = selectedCount === 0 ? '0.5' : '1';
            applyBtn.textContent = selectedCount > 0
                ? `Aplicar en ${selectedCount} ${selectedCount === 1 ? 'categoría' : 'categorías'}`
                : 'Selecciona al menos 1 categoría';
        }
    };

    checks.forEach(chk => chk.addEventListener('change', refreshSummaryUI));

    modalEl.querySelectorAll('#calibrator-scope-switch [data-cal-scope]').forEach(btn => {
        btn.addEventListener('click', () => {
            activeScope = btn.getAttribute('data-cal-scope') === 'month_only' ? 'month_only' : 'general_year';
            modalEl.querySelectorAll('#calibrator-scope-switch [data-cal-scope]').forEach(b => {
                b.classList.toggle('active', b === btn);
            });
        });
    });

    applyBtn?.addEventListener('click', () => {
        if (typeof applyBudgetMedianCalibration !== 'function') return;
        const adjustments = [];
        checks.forEach(chk => {
            if (!chk.checked) return;
            const idx = parseInt(chk.getAttribute('data-idx'), 10);
            const item = items[idx];
            if (item) adjustments.push({ categoryName: item.name, newLimit: item.suggestedLimit });
        });
        if (adjustments.length === 0) return;

        const res = applyBudgetMedianCalibration({
            adjustments,
            year: cal.year,
            monthIndex: cal.monthIndex,
            scope: activeScope
        });

        if (!res.success) {
            alert(res.reason || 'No se pudo aplicar la calibración.');
            return;
        }

        closeModal();
        renderBudgetView();
        updateDashboard();
        window.showLumenToast?.(`Presupuesto calibrado en ${res.appliedCount} ${res.appliedCount === 1 ? 'categoría' : 'categorías'}`, 'success');
    });

    refreshSummaryUI();
    modalEl.classList.remove('hidden');
};

// ============================================================
// FASE 5: REBALANCEO DE SOBREGIROS Y BUSCADOR ARCHIVO INDEXEDDB
// ============================================================

// 1. REBALANCEO EN 1 TOQUE ("CUBRIR SOBREGIRO") EN PRESUPUESTO
const openBudgetRebalanceModal = (preselectedToCat = '') => {
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('budget_rebalance')) return;
    const monthId = getMonthId(viewDate);
    if (typeof getMonthlyBudgetRebalanceCandidates !== 'function') return;
    const { year, mIdx, overBudgetCats, donorCats } = getMonthlyBudgetRebalanceCandidates(monthId);

    if (overBudgetCats.length === 0 || donorCats.length === 0) {
        alert('No hay categorías sobregiradas o con saldo libre suficiente para rebalancear este mes.');
        return;
    }

    let modalEl = document.getElementById('budget-rebalance-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'budget-rebalance-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2640; align-items: center; justify-content: center; padding: 16px;';
        document.body.appendChild(modalEl);
        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl) {
                hasUnsavedChanges = false;
                modalEl.classList.add('hidden');
            }
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const targetCat = overBudgetCats.find(c => c.name === preselectedToCat) || overBudgetCats[0];
    const defaultDonor = donorCats[0];
    const suggestedAmt = Math.min(targetCat.overrun, defaultDonor.surplus);

    modalEl.innerHTML = `
        <div class="modal-content" style="width:100%; max-width:400px; margin:auto; border-radius:24px; padding:20px 18px; box-shadow:0 20px 45px rgba(0,0,0,0.22); border:1px solid var(--border-color); background:var(--modal-bg);">
            <div class="modal-header" style="margin-bottom:10px;">
                <div>
                    <h3 style="margin:0; font-size:1.0312rem; font-weight:800;">Cubrir sobregiro</h3>
                    <small style="color:var(--text-muted); font-size:0.6875rem;">Ajuste puntual solo para ${esc(formatMonthName(viewDate))}</small>
                </div>
                <button type="button" id="close-budget-rebalance-btn" class="mini-action-btn">Cerrar</button>
            </div>

            <form id="budget-rebalance-form">
                <div class="form-group">
                    <label>Categoría excedida (Recibe cupo)</label>
                    <select id="reb-to-cat">
                        ${overBudgetCats.map(c => `<option value="${escA(c.name)}" ${c.name === targetCat.name ? 'selected' : ''}>${esc(c.label)} (Excedido: ${formatCompact(c.overrun)})</option>`).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label>Tomar saldo libre de (Cede cupo)</label>
                    <select id="reb-from-cat">
                        ${donorCats.map(c => `<option value="${escA(c.name)}" ${c.name === defaultDonor.name ? 'selected' : ''}>${esc(c.label)} (Libre: ${formatCompact(c.surplus)})</option>`).join('')}
                    </select>
                </div>

                <div class="form-group">
                    <label>Monto a trasladar ($)</label>
                    <input type="text" id="reb-amount-input" class="money-input" inputmode="decimal" value="${formatNumberInput(suggestedAmt)}" required>
                    <small id="reb-preview-hint" style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:5px;">Tu presupuesto global del mes se mantiene exactamente igual.</small>
                </div>

                <button type="submit" class="btn btn-primary" style="width:100%;">Aplicar rebalanceo del mes</button>
            </form>
        </div>
    `;

    modalEl.querySelector('#close-budget-rebalance-btn')?.addEventListener('click', () => {
        hasUnsavedChanges = false;
        modalEl.classList.add('hidden');
    });

    const toSel = modalEl.querySelector('#reb-to-cat');
    const fromSel = modalEl.querySelector('#reb-from-cat');
    const amtInp = modalEl.querySelector('#reb-amount-input');

    const syncSuggestedRebalance = () => {
        const tObj = overBudgetCats.find(c => c.name === toSel?.value) || overBudgetCats[0];
        const fObj = donorCats.find(c => c.name === fromSel?.value) || donorCats[0];
        if (tObj && fObj && amtInp) {
            amtInp.value = formatNumberInput(Math.min(tObj.overrun, fObj.surplus));
        }
    };

    toSel?.addEventListener('change', syncSuggestedRebalance);
    fromSel?.addEventListener('change', syncSuggestedRebalance);
    amtInp?.addEventListener('input', (e) => applyLiveDecimalFormatting(e.target));

    modalEl.querySelector('#budget-rebalance-form')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        const amt = parseMoneyInput(amtInp?.value);
        const res = applyBudgetRebalanceForMonth({
            fromCatName: fromSel?.value,
            toCatName: toSel?.value,
            amount: amt,
            year,
            monthIndex: mIdx
        });
        if (!res.success) {
            alert(res.reason || 'No se pudo completar el rebalanceo.');
            return;
        }
        hasUnsavedChanges = false;
        modalEl.classList.add('hidden');
        renderBudgetView();
        updateDashboard();
    });

    modalEl.classList.remove('hidden');
};

const renderBudgetRebalanceBanner = () => {
    const listContainer = document.getElementById('budget-categories-list');
    if (!listContainer || typeof getMonthlyBudgetRebalanceCandidates !== 'function') return;

    const allowRebalance = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_rebalance');
    let banner = document.getElementById('budget-rebalance-banner');
    if (banner) banner.setAttribute('data-min-mode', 'intermediate');
    if (!allowRebalance || currentBudgetType !== 'expense') {
        banner?.classList.add('hidden');
        return;
    }

    const { overBudgetCats, donorCats } = getMonthlyBudgetRebalanceCandidates(getMonthId(viewDate));
    if (overBudgetCats.length === 0 || donorCats.length === 0) {
        banner?.classList.add('hidden');
        return;
    }

    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'budget-rebalance-banner';
        banner.className = 'pe-callout is-warn pe-rebalance-banner';
        listContainer.insertAdjacentElement('beforebegin', banner);
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const topOver = overBudgetCats[0];
    banner.classList.remove('hidden');
    banner.innerHTML = `
        <div style="min-width:0; flex:1;">
            <strong style="display:block; font-size:0.7812rem; color:var(--sem-alert); margin-bottom:2px;">${overBudgetCats.length === 1 ? `Sobregiro en ${esc(topOver.label)}` : `${overBudgetCats.length} categorías sobregiradas`}</strong>
            <small style="display:block; font-size:0.6875rem; color:var(--text-muted); line-height:1.38;">Cúbrelo moviendo cupo libre de otra categoría sin subir tu tope global.</small>
        </div>
        <button type="button" id="btn-open-budget-rebalance" class="pe-rebalance-btn">
            Cubrir
        </button>
    `;
    banner.querySelector('#btn-open-budget-rebalance')?.addEventListener('click', () => openBudgetRebalanceModal(topOver.name));
};

const budgetListForRebalance = document.getElementById('budget-categories-list');
if (budgetListForRebalance) {
    new MutationObserver(() => renderBudgetRebalanceBanner()).observe(budgetListForRebalance, { childList: true });
}

// ==========================================
// MÓDULO 3: PRESUPUESTO, CATEGORÍAS Y ARRASTRE (ROLLOVER)
// ==========================================
const updateRolloverHint = (selectId, hintBoxId, titleId, descId) => {
    const selectEl = document.getElementById(selectId);
    const hintBox = document.getElementById(hintBoxId);
    if (!selectEl || !hintBox) return;

    const val = selectEl.value;
    const isExp = currentBudgetType === 'expense';
    
    if (val === 'none') {
        hintBox.classList.add('hidden');
        return;
    }

    const titleEl = document.getElementById(titleId);
    const descEl = document.getElementById(descId);
    
    hintBox.classList.remove('hidden');

    if (val === 'positive') {
        titleEl.innerText = isExp ? 'Guardar sobrante del mes (+)' : 'Exigir meta faltante (+)';
        descEl.innerText = isExp 
            ? 'Si tu límite es $100.000 y gastas $80.000, el próximo mes tendrás $120.000 (ideal para ahorrar para un regalo). Si gastas de más, no te castiga.' 
            : 'Si tu meta era $100.000 y solo ganaste $80.000, el próximo mes la meta subirá a $120.000 para exigirte recuperar lo perdido.';
    } else if (val === 'both') {
        titleEl.innerText = isExp ? 'Compensar Sobrante y Déficit (+/-)' : 'Compensar Faltante y Excedente (+/-)';
        descEl.innerText = isExp 
            ? 'Igual que el anterior, pero si te pasas y gastas $120.000, el próximo mes tu límite bajará a $80.000 para obligarte a compensar (ideal para servicios).' 
            : 'Igual que el anterior, pero si tienes un buen mes y ganas $120.000, el otro mes tu meta bajará a $80.000 porque ya llevas ventaja en el año.';
    }
};

document.getElementById('new-cat-rollover')?.addEventListener('change', () => updateRolloverHint('new-cat-rollover', 'new-cat-rollover-hint', 'new-cat-rollover-title', 'new-cat-rollover-desc'));
document.getElementById('cat-edit-rollover')?.addEventListener('change', () => updateRolloverHint('cat-edit-rollover', 'edit-cat-rollover-hint', 'edit-cat-rollover-title', 'edit-cat-rollover-desc'));
document.getElementById('subcat-edit-rollover')?.addEventListener('change', () => updateRolloverHint('subcat-edit-rollover', 'subcat-edit-rollover-hint', 'subcat-edit-rollover-title', 'subcat-edit-rollover-desc'));

let isBudgetEditMode = false;

const moveBudgetCategoryByOffset = (catName, delta) => {
    const allCats = financeData.categories[currentBudgetType];
    if (!Array.isArray(allCats)) return;

    const showArchived = document.getElementById('toggle-archived-cats')?.checked;
    const visibleCats = showArchived ? allCats : allCats.filter(c => !c.isArchived);

    const visIdx = visibleCats.findIndex(c => c.name === catName);
    const targetVisIdx = visIdx + delta;
    if (visIdx === -1 || targetVisIdx < 0 || targetVisIdx >= visibleCats.length) return;

    const targetName = visibleCats[targetVisIdx].name;
    const fromIdx = allCats.findIndex(c => c.name === catName);
    const toIdx = allCats.findIndex(c => c.name === targetName);
    if (fromIdx === -1 || toIdx === -1) return;

    const temp = allCats[fromIdx];
    allCats[fromIdx] = allCats[toIdx];
    allCats[toIdx] = temp;

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    renderBudgetView();
    if (typeof renderCategoryOptions === 'function') {
        renderCategoryOptions(document.getElementById('type')?.value || 'expense');
    }
};

window.resetBudgetEditMode = () => {
    if (isBudgetEditMode) {
        isBudgetEditMode = false;
        const btn = document.getElementById('toggle-edit-budget-cats-btn');
        if (btn) {
            btn.innerText = 'Ordenar';
            btn.classList.remove('active');
        }
    }
};

let _budgetCalBadgeCache = { sig: '', actCount: 0 };
window.addEventListener('lumen:vault-locked', () => {
    _budgetCalBadgeCache = { sig: '', actCount: 0 };
});

const getCachedBudgetCalibrationCount = (targetMonthId) => {
    if (window.LumenSecurity?.isVaultLocked?.() || typeof evaluateBudgetMedianCalibration !== 'function') {
        _budgetCalBadgeCache = { sig: '', actCount: 0 };
        return 0;
    }
    const txs = financeData?.transactions || [];
    let txRoll = txs.length;
    for (let i = 0; i < txs.length; i++) {
        const t = txs[i];
        if (!t) continue;
        txRoll = ((txRoll * 31) + (Number(t.id) || 0) + Math.round((Number(t.amount) || 0) * 100) + (t.isDeleted ? 13 : 3) + (t.status === 'pending' ? 7 : 1) + String(t.category || '').length + String(t.refundCategory || '').length) | 0;
    }
    const catsSig = (financeData?.categories?.expense || [])
        .map(c => c ? `${c.name}:${c.isArchived ? 1 : 0}:${c.isFixed ? 1 : 0}:${c.rollover || ''}:${(c.subcategories || []).map(s => `${s.name}:${s.limit || 0}:${s.isArchived ? 1 : 0}:${s.isFixed ? 1 : 0}`).join(',')}` : '')
        .join('|');
    const subsSig = (financeData?.subscriptions || [])
        .map(s => s ? `${s.id}:${s.status}:${s.amount}:${s.reserveInBudget ? 1 : 0}:${s.category || ''}` : '')
        .join('|');
    const budSig = JSON.stringify(financeData?.categoryBudgets || {});
    const sig = `${targetMonthId}|${getMonthId(currentDate)}|${txRoll}|${catsSig}|${subsSig}|${budSig}`;

    if (_budgetCalBadgeCache.sig === sig) {
        return _budgetCalBadgeCache.actCount;
    }
    const calRes = evaluateBudgetMedianCalibration({ monthId: targetMonthId });
    const actCount = calRes?.status === 'ready' ? (calRes.actionableCategories?.length || 0) : 0;
    _budgetCalBadgeCache = { sig, actCount };
    return actCount;
};

const ensureBudgetOrderButton = () => {
    const annualBtn = document.getElementById('open-annual-from-budget-btn');
    if (!annualBtn || !annualBtn.parentElement) return;

    let actionsGroup = annualBtn.parentElement;
    if (actionsGroup.querySelector('h1, h2, h3, h4')) {
        const headerRow = actionsGroup;
        headerRow.classList.add('budget-top-header-row');
        let wrap = document.getElementById('budget-top-actions-group');
        if (!wrap) {
            wrap = document.createElement('div');
            wrap.id = 'budget-top-actions-group';
            wrap.className = 'budget-top-actions-group';
            headerRow.insertBefore(wrap, annualBtn);
            wrap.appendChild(annualBtn);
        }
        actionsGroup = wrap;
    } else {
        actionsGroup.classList.add('budget-top-actions-group');
        actionsGroup.parentElement?.classList.add('budget-top-header-row');
    }

    annualBtn.style.whiteSpace = 'nowrap';
    annualBtn.style.fontSize = '11px';
    annualBtn.style.padding = '5px 9px';

    let orderBtn = document.getElementById('toggle-edit-budget-cats-btn');
    if (!orderBtn) {
        orderBtn = document.createElement('button');
        orderBtn.type = 'button';
        orderBtn.id = 'toggle-edit-budget-cats-btn';
        orderBtn.className = annualBtn.className || 'mini-action-btn';
        orderBtn.style.cssText = 'white-space:nowrap; font-size:0.6875rem; padding:5px 9px; background:var(--card-bg);';
        actionsGroup.insertBefore(orderBtn, annualBtn);

        orderBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            isBudgetEditMode = !isBudgetEditMode;
            renderBudgetView();
        });
    } else if (orderBtn.parentElement !== actionsGroup) {
        actionsGroup.insertBefore(orderBtn, annualBtn);
    }

    let calBtn = document.getElementById('btn-open-budget-calibrator');
    if (!calBtn) {
        calBtn = document.createElement('button');
        calBtn.type = 'button';
        calBtn.id = 'btn-open-budget-calibrator';
        calBtn.className = annualBtn.className || 'mini-action-btn';
        calBtn.style.cssText = 'white-space:nowrap; font-size:0.6875rem; padding:5px 9px; background:var(--card-bg); display:inline-flex; align-items:center; gap:4px;';
        actionsGroup.insertBefore(calBtn, orderBtn);

        calBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof window.openBudgetCalibratorModal === 'function') {
                window.openBudgetCalibratorModal();
            }
        });
    } else if (calBtn.parentElement !== actionsGroup) {
        actionsGroup.insertBefore(calBtn, orderBtn);
    }

    annualBtn.setAttribute('data-min-mode', 'expert');
    calBtn.setAttribute('data-min-mode', 'expert');
    const allowCalibrator = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_calibrator');

    const showCalBtn = allowCalibrator
        && currentBudgetType === 'expense'
        && !isBudgetEditMode
        && !window.LumenSecurity?.isVaultLocked?.()
        && typeof evaluateBudgetMedianCalibration === 'function';

    calBtn.classList.toggle('hidden', !showCalBtn);
    if (showCalBtn) {
        calBtn.style.display = 'inline-flex';
        const actCount = getCachedBudgetCalibrationCount(getMonthId(viewDate));
        const iconSvg = typeof renderIcon === 'function' ? renderIcon('sliders', 12) : '';
        calBtn.innerHTML = `${iconSvg}<span>Calibrar</span>${actCount > 0 ? `<span class="calibrator-count-dot">${actCount}</span>` : ''}`;
    } else {
        calBtn.style.display = 'none';
    }

    orderBtn.innerText = isBudgetEditMode ? '✓ Listo' : 'Ordenar';
    orderBtn.classList.toggle('active', isBudgetEditMode);

    if (typeof queueMicrotask === 'function') {
        queueMicrotask(() => window.syncBudgetSurfaceByMode?.());
    } else {
        setTimeout(() => window.syncBudgetSurfaceByMode?.(), 0);
    }
};

const decoratePausedRecurringSubcats = (listContainer) => {
    if (!listContainer || !Array.isArray(financeData?.subscriptions)) return;
    const pausedSubs = financeData.subscriptions.filter(s =>
        s.status === 'paused' &&
        (s.type === 'income' ? 'income' : 'expense') === currentBudgetType &&
        s.subcategory &&
        s.subcategory !== 'General'
    );
    if (pausedSubs.length === 0) return;

    const triggers = listContainer.querySelectorAll('[data-lumen-cmd="openSubcatMonthsConfig"]');
    triggers.forEach(el => {
        let args = null;
        try { args = JSON.parse(el.getAttribute('data-lumen-args') || '[]'); } catch { args = null; }
        if (!Array.isArray(args) || args.length < 2) return;
        const [cName, sName] = args;
        const hasActive = typeof getRecurringLinkedToSubcat === 'function'
            ? getRecurringLinkedToSubcat(cName, sName, true, currentBudgetType).length > 0
            : false;
        if (hasActive) return;
        const hasPaused = pausedSubs.some(p => String(p.category || '').split('::')[0] === cName && p.subcategory === sName);
        if (!hasPaused) return;

        const rowHost = el.closest('.subcat-budget-row, .glass-sub-box, li, div') || el;
        if (rowHost.querySelector('.subcat-rec-paused-pill')) return;
        const pill = document.createElement('span');
        pill.className = 'subcat-rec-paused-pill';
        pill.style.cssText = 'display:inline-flex; align-items:center; gap:3px; font-size:0.5938rem; font-weight:700; padding:1px 6px; border-radius:99px; background:rgba(245,158,11,0.16); color:#d97706; margin-left:5px; white-space:nowrap;';
        pill.textContent = '⏸ Pausado';
        const titleTarget = el.tagName === 'BUTTON' ? rowHost.querySelector('strong, span') : el.querySelector('strong, span');
        if (titleTarget) titleTarget.insertAdjacentElement('afterend', pill);
    });
};

const renderBudgetView = () => {
    ensureBudgetOrderButton();
    const listContainer = document.getElementById('budget-categories-list');
    if (!listContainer) return;
    listContainer.innerHTML = '';
    queueMicrotask(() => decoratePausedRecurringSubcats(listContainer));

    const expandedSet = window._lumenExpandedBudgetCats || (window._lumenExpandedBudgetCats = new Set());

    if (!listContainer.dataset.orderBound) {
        listContainer.dataset.orderBound = '1';

        const syncBentoSelectVisual = (selEl) => {
            if (!selEl) return;
            selEl.dispatchEvent(new Event('change'));
            const prev = selEl.previousElementSibling;
            if (prev && prev.classList.contains('bento-select-trigger')) {
                const txtEl = prev.querySelector('.bento-trigger-text');
                const opt = selEl.options[selEl.selectedIndex];
                if (txtEl && opt) txtEl.textContent = opt.textContent;
            }
        };

        const toggleBudgetCatHeader = (toggleHead) => {
            const catKey = toggleHead.getAttribute('data-toggle-cat');
            const cardEl = toggleHead.closest('.budget-cat-card');
            const bodyEl = cardEl?.querySelector('.budget-cat-body');
            const chevEl = toggleHead.querySelector('.budget-cat-chevron');
            if (!catKey || !bodyEl) return;

            const willOpen = bodyEl.classList.contains('hidden');
            bodyEl.classList.toggle('hidden', !willOpen);
            toggleHead.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
            if (chevEl) chevEl.style.transform = willOpen ? 'rotate(180deg)' : 'none';
            if (willOpen) expandedSet.add(catKey);
            else expandedSet.delete(catKey);
        };

        listContainer.addEventListener('click', (e) => {
            const moveBtn = e.target.closest('.widget-move-btn[data-cat-move]');
            if (moveBtn) {
                e.stopPropagation();
                const catName = moveBtn.getAttribute('data-cat-move');
                const dir = parseInt(moveBtn.getAttribute('data-dir'), 10);
                if (catName && !isNaN(dir)) moveBudgetCategoryByOffset(catName, dir);
                return;
            }

            if (e.target.closest('button, a, input, select, label, summary, form')) return;
            const toggleHead = e.target.closest('.budget-cat-card-header[data-toggle-cat]');
            if (!toggleHead) return;

            toggleBudgetCatHeader(toggleHead);
        });

        listContainer.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            if (e.target.closest('button, a, input, select, label, summary, form')) return;
            const toggleHead = e.target.closest('.budget-cat-card-header[data-toggle-cat]');
            if (!toggleHead) return;

            e.preventDefault();
            toggleBudgetCatHeader(toggleHead);
        });

        listContainer.addEventListener('change', (e) => {
            const formEl = e.target.closest('.add-subcat-form[data-parent-cat]');
            if (!formEl) return;

            if (e.target.classList.contains('subcat-inline-rec-check')) {
                const isChecked = e.target.checked;
                formEl.querySelector('.subcat-inline-rec-fields')?.classList.toggle('hidden', !isChecked);
                if (isChecked) {
                    const fixedChk = formEl.querySelector('.subcat-fixed-check');
                    if (fixedChk) fixedChk.checked = true;
                    const freqVal = formEl.querySelector('.subcat-freq-select')?.value || 'monthly';
                    formEl.querySelector('.subcat-inline-rec-prorate-wrap')?.classList.toggle('hidden', freqVal === 'monthly');
                }
                return;
            }

            if (e.target.classList.contains('subcat-freq-select')) {
                const isRecOn = !!formEl.querySelector('.subcat-inline-rec-check')?.checked;
                if (isRecOn) {
                    formEl.querySelector('.subcat-inline-rec-prorate-wrap')?.classList.toggle('hidden', e.target.value === 'monthly');
                }
                return;
            }

            if (e.target.classList.contains('subcat-inline-rec-existing')) {
                const chosenId = e.target.value;
                if (!chosenId || chosenId === 'new') return;
                const found = (financeData.subscriptions || []).find(s => String(s.id) === String(chosenId));
                if (!found) return;

                const nameInp = formEl.querySelector('.subcat-name-input');
                if (nameInp && !nameInp.value.trim()) {
                    nameInp.value = stripLeadingEmoji(found.name);
                }
                const limInp = formEl.querySelector('.subcat-limit-input');
                if (limInp && !limInp.value.trim()) {
                    const copEq = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(found) : round2(found.amount);
                    if (copEq > 0) limInp.value = formatNumberInput(copEq);
                }
                const freqSel = formEl.querySelector('.subcat-freq-select');
                if (freqSel && found.cycle && Array.from(freqSel.options).some(o => o.value === found.cycle)) {
                    freqSel.value = found.cycle;
                    syncBentoSelectVisual(freqSel);
                }
                const dateInp = formEl.querySelector('.subcat-inline-rec-date');
                if (dateInp && found.nextBillingDate) dateInp.value = found.nextBillingDate;

                const accSel = formEl.querySelector('.subcat-inline-rec-account');
                if (accSel && found.accountId && Array.from(accSel.options).some(o => o.value === found.accountId)) {
                    accSel.value = found.accountId;
                    syncBentoSelectVisual(accSel);
                }
                const proSel = formEl.querySelector('.subcat-inline-rec-prorate');
                if (proSel) {
                    proSel.value = found.prorateMode || 'monthly';
                    syncBentoSelectVisual(proSel);
                }
                const isNonMonthly = (found.cycle || 'monthly') !== 'monthly' && found.cycle !== 'weekly';
                formEl.querySelector('.subcat-inline-rec-prorate-wrap')?.classList.toggle('hidden', !isNonMonthly);
            }
        });

        listContainer.addEventListener('submit', (e) => {
            const formEl = e.target.closest('.add-subcat-form[data-parent-cat]');
            if (!formEl) return;
            e.preventDefault();
            const parentCat = formEl.getAttribute('data-parent-cat');
            const bType = formEl.getAttribute('data-budget-type') || currentBudgetType;
            const nameVal = formEl.querySelector('.subcat-name-input')?.value || '';
            const limitVal = formEl.querySelector('.subcat-limit-input')?.value || '';
            const isFixedVal = !!formEl.querySelector('.subcat-fixed-check')?.checked;
            const freqVal = formEl.querySelector('.subcat-freq-select')?.value || 'monthly';
            const monthVal = parseInt(formEl.querySelector('.subcat-month-select')?.value, 10) || 0;

            let recOptions = null;
            if (bType === 'expense' && formEl.querySelector('.subcat-inline-rec-check')?.checked) {
                recOptions = {
                    enabled: true,
                    existingId: formEl.querySelector('.subcat-inline-rec-existing')?.value || 'new',
                    nextBillingDate: formEl.querySelector('.subcat-inline-rec-date')?.value || currentDate.toLocaleDateString('en-CA'),
                    accountId: formEl.querySelector('.subcat-inline-rec-account')?.value || getDefaultAccountId(false),
                    prorateMode: formEl.querySelector('.subcat-inline-rec-prorate')?.value || 'monthly'
                };
            }

            if (parentCat) expandedSet.add(`${bType}::${parentCat}`);
            const created = addSubcategory(parentCat, bType, nameVal, limitVal, isFixedVal, freqVal, monthVal, recOptions);
            if (created !== false) {
                formEl.reset();
                formEl.querySelector('.subcat-inline-rec-fields')?.classList.add('hidden');
                formEl.closest('details')?.removeAttribute('open');
            }
        });
    }

    const viewMonthId = getMonthId(viewDate), currentMonthIndex = viewDate.getMonth();
    const totalLimitEl = document.getElementById('budget-total-planned');
    const totalSpentEl = document.getElementById('budget-total-actual');
    const actualLabelEl = document.getElementById('budget-actual-label');
    const plannedLabelEl = document.getElementById('budget-planned-label');

    // Mantener legibilidad limpia dentro de la tarjeta Hero (sin clases rojas/verdes forzadas sobre fondo oscuro)
    totalSpentEl?.classList.remove('negative', 'positive');

    const catNameInput = document.getElementById('new-cat-name');
    const catLimitLabel = document.querySelector('#new-cat-limit')?.parentElement?.querySelector('label');
    const catFixedTitle = document.getElementById('cat-fixed-title-label');
    const catFixedDesc = document.getElementById('cat-fixed-desc-label');

    if (currentBudgetType === 'expense') {
        if (catNameInput) catNameInput.placeholder = 'Ej. Mascotas o Educación';
        if (catLimitLabel) catLimitLabel.textContent = 'Límite mensual ($) · Opcional';
        if (catFixedTitle) catFixedTitle.textContent = 'Es un gasto fijo';
        if (catFixedDesc) catFixedDesc.textContent = 'Ej: Arriendo, servicios. Reduce tu cupo de deuda.';
    } else {
        if (catNameInput) catNameInput.placeholder = 'Ej. Salario, Ventas o Rentas';
        if (catLimitLabel) catLimitLabel.textContent = 'Meta mensual ($) · Opcional';
        if (catFixedTitle) catFixedTitle.textContent = 'Es un ingreso fijo';
        if (catFixedDesc) catFixedDesc.textContent = 'Ej: Salario base o arriendos. Da estabilidad a tu flujo.';
    }

    let globalLimit = 0, globalSpent = 0;
    const agilePrefs = typeof getBudgetAgilePrefs === 'function'
        ? getBudgetAgilePrefs()
        : { useGlobalMonthlyBudget: false, rawUseGlobalFlag: false, globalMonthlyAmount: 0, deductPendingFromBudget: false, groupBudgetByMacro: false };

    const showArchived = document.getElementById('toggle-archived-cats')?.checked;
    let categories = [...(financeData.categories[currentBudgetType] || [])];
    if (!showArchived) categories = categories.filter(c => !c.isArchived);

    const resolveBudTxMonthId = (t) => (
        t && t.type === 'income' && !t.isRefund && typeof getTxBudgetMonthId === 'function'
            ? getTxBudgetMonthId(t)
            : getTxMonthId(t)
    );

    const monthTransactions = financeData.transactions.filter(t => {
        if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || resolveBudTxMonthId(t) !== viewMonthId || t.type !== currentBudgetType || t.isAdjustment || !isTxClosed(t)) return false;
        if (currentBudgetType === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return false;
        if (currentBudgetType === 'income' && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_'))) return false;
        if (currentBudgetType === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return false;
        return true;
    });

    const totalsByCat = {}, totalsBySubcat = {};
    const pendingByCat = {}, pendingBySubcat = {};
    const visibleCatNames = new Set(categories.map(c => c.name));
    let totalPendingIncluded = 0;
    let unabsorbedGlobalRefund = 0;

    monthTransactions.forEach(t => {
        totalsByCat[t.category] = round2((totalsByCat[t.category] || 0) + round2(t.amount));
        if (t.subcategory) {
            totalsBySubcat[`${t.category}::${t.subcategory}`] = round2((totalsBySubcat[`${t.category}::${t.subcategory}`] || 0) + round2(t.amount));
        }
    });

    if (agilePrefs.deductPendingFromBudget) {
        const pendingRefByCat = {}, pendingRefBySubcat = {};
        financeData.transactions.forEach(t => {
            if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || resolveBudTxMonthId(t) !== viewMonthId || t.isAdjustment || t.status !== 'pending') return;
            if (t.type === currentBudgetType) {
                if (currentBudgetType === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return;
                if (currentBudgetType === 'income' && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_'))) return;
                if (currentBudgetType === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return;
                const pVal = round2(t.budgetedAmount || t.amount || 0);
                if (pVal <= 0) return;
                pendingByCat[t.category] = round2((pendingByCat[t.category] || 0) + pVal);
                if (t.subcategory) {
                    pendingBySubcat[`${t.category}::${t.subcategory}`] = round2((pendingBySubcat[`${t.category}::${t.subcategory}`] || 0) + pVal);
                }
            } else if (currentBudgetType === 'expense' && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                const pRef = round2(t.budgetedAmount || t.amount || 0);
                if (pRef <= 0) return;
                if (t.refundCategory) {
                    pendingRefByCat[t.refundCategory] = round2((pendingRefByCat[t.refundCategory] || 0) + pRef);
                    const pSubKey = `${t.refundCategory}::${t.refundSubcategory || 'General'}`;
                    pendingRefBySubcat[pSubKey] = round2((pendingRefBySubcat[pSubKey] || 0) + pRef);
                } else {
                    unabsorbedGlobalRefund = round2(unabsorbedGlobalRefund + pRef);
                }
            }
        });
        Object.keys(pendingRefByCat).forEach(rc => {
            const curP = round2(pendingByCat[rc] || 0);
            const refP = round2(pendingRefByCat[rc] || 0);
            const absorbed = Math.min(curP, refP);
            pendingByCat[rc] = Math.max(0, round2(curP - absorbed));
            const absorbedInVis = visibleCatNames.has(rc) ? absorbed : 0;
            unabsorbedGlobalRefund = round2(unabsorbedGlobalRefund + round2(refP - absorbedInVis));
        });
        Object.keys(pendingRefBySubcat).forEach(sk => {
            if (pendingBySubcat[sk] !== undefined) {
                pendingBySubcat[sk] = Math.max(0, round2(pendingBySubcat[sk] - pendingRefBySubcat[sk]));
            }
        });
    }

    if (currentBudgetType === 'expense') {
        const closedRefByCat = {}, closedRefBySubcat = {};
        financeData.transactions.forEach(t => {
            if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || getTxMonthId(t) !== viewMonthId || t.type !== 'income' || t.isAdjustment || !isTxClosed(t)) return;
            if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                const rAmt = round2(t.amount);
                if (rAmt <= 0) return;
                if (t.refundCategory) {
                    closedRefByCat[t.refundCategory] = round2((closedRefByCat[t.refundCategory] || 0) + rAmt);
                    const subKey = `${t.refundCategory}::${t.refundSubcategory || 'General'}`;
                    closedRefBySubcat[subKey] = round2((closedRefBySubcat[subKey] || 0) + rAmt);
                } else {
                    unabsorbedGlobalRefund = round2(unabsorbedGlobalRefund + rAmt);
                }
            }
        });
        Object.keys(closedRefByCat).forEach(rc => {
            const curC = round2(totalsByCat[rc] || 0);
            const refC = round2(closedRefByCat[rc] || 0);
            const absorbed = Math.min(curC, refC);
            totalsByCat[rc] = Math.max(0, round2(curC - absorbed));
            const absorbedInVis = visibleCatNames.has(rc) ? absorbed : 0;
            unabsorbedGlobalRefund = round2(unabsorbedGlobalRefund + round2(refC - absorbedInVis));
        });
        Object.keys(closedRefBySubcat).forEach(sk => {
            if (totalsBySubcat[sk] !== undefined) {
                totalsBySubcat[sk] = Math.max(0, round2(totalsBySubcat[sk] - closedRefBySubcat[sk]));
            }
        });
    } else if (currentBudgetType === 'income' && typeof getTransferRealizedAllocations === 'function') {
        financeData.transactions.forEach(t => {
            if (t.isDeleted || t.isAdjustment || !isTxClosed(t) || t.type !== 'transfer') return;
            if (getTxMonthId(t) !== viewMonthId || round2(t.realizedIncomeAmt || 0) <= 0) return;
            getTransferRealizedAllocations(t).forEach(alloc => {
                const aAmt = round2(alloc.amount || 0);
                if (aAmt <= 0 || !alloc.category) return;
                totalsByCat[alloc.category] = round2((totalsByCat[alloc.category] || 0) + aAmt);
                if (alloc.subcategory) {
                    totalsBySubcat[`${alloc.category}::${alloc.subcategory}`] = round2((totalsBySubcat[`${alloc.category}::${alloc.subcategory}`] || 0) + aAmt);
                }
            });
        });
    }

    // Barra Bento unificada de Presupuesto (VISTA + OPCIONES + hoja inferior)
    const syncBudgetBentoControls = () => {
        const pageEl = document.getElementById('budget-page-view');
        if (!pageEl) return;

        const tabExpBtn = document.getElementById('tab-budget-expense');
        const tabIncBtn = document.getElementById('tab-budget-income');
        const archChk = document.getElementById('toggle-archived-cats');
        const annualBtn = document.getElementById('open-annual-from-budget-btn');

        const legacyTabsRow = tabExpBtn?.closest('#budget-page-view > div');
        const legacyHeadRow = annualBtn?.closest('.section-head-row');
        legacyTabsRow?.classList.add('budget-legacy-hidden');
        legacyHeadRow?.classList.add('budget-legacy-hidden');

        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            document.getElementById('budget-bento-filters-bar')?.remove();
            document.getElementById('budget-edit-mode-banner')?.remove();
            document.getElementById('budget-bento-filter-modal')?.classList.add('hidden');
            return;
        }

        const escB = window.escapeHtml || ((s) => String(s ?? ''));
        const showArchived = Boolean(archChk?.checked);
        const expAll = financeData?.categories?.expense || [];
        const incAll = financeData?.categories?.income || [];
        const expVisCount = showArchived ? expAll.length : expAll.filter((c) => c && !c.isArchived).length;
        const incVisCount = showArchived ? incAll.length : incAll.filter((c) => c && !c.isArchived).length;
        const curCatsAll = currentBudgetType === 'income' ? incAll : expAll;
        const curArchivedCount = curCatsAll.filter((c) => c && c.isArchived).length;
        const curVisCount = currentBudgetType === 'income' ? incVisCount : expVisCount;

        const isGlobalOn = currentBudgetType === 'expense' && Boolean(agilePrefs.useGlobalMonthlyBudget);
        const isPendingOn = Boolean(agilePrefs.deductPendingFromBudget);
        const isMacroOn = Boolean(agilePrefs.groupBudgetByMacro);
        const calCount = (currentBudgetType === 'expense' && typeof getCachedBudgetCalibrationCount === 'function')
            ? getCachedBudgetCalibrationCount(getMonthId(viewDate))
            : 0;
        const curScaleForCount = (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_scales_annual')) ? (financeData?.preferences?.budgetDisplayScale || 'monthly') : 'monthly';
        const goalCardProbe = document.getElementById('budget-savings-goal-card');
        const hasActiveGoalForCount = Boolean(goalCardProbe && (goalCardProbe.textContent || '').trim().length > 0 && !/fija un objetivo/i.test(goalCardProbe.textContent || ''));
        const hasActiveRuleForCount = (financeData?.preferences?.budgetRuleMode || "none") !== "none"; const activeOptsCount = (isGlobalOn ? 1 : 0) + (isPendingOn ? 1 : 0) + (isMacroOn ? 1 : 0) + (curScaleForCount !== "monthly" ? 1 : 0) + (hasActiveGoalForCount ? 1 : 0) + (hasActiveRuleForCount ? 1 : 0);

        const openBudgetBentoSheet = (focusBlock = 'view') => {
            if (window.LumenSecurity?.isVaultLocked?.()) return;
            let modalEl = document.getElementById('budget-bento-filter-modal');
            if (!modalEl) {
                modalEl = document.createElement('div');
                modalEl.id = 'budget-bento-filter-modal';
                modalEl.className = 'modal hidden';
                modalEl.setAttribute('role', 'dialog');
                modalEl.setAttribute('aria-modal', 'true');
                modalEl.innerHTML = `
                    <div class="bento-picker-sheet">
                        <div class="bento-picker-handle" aria-hidden="true"></div>
                        <div class="bento-picker-header">
                            <div>
                                <strong style="display:block; font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Presupuesto y Opciones</strong>
                                <small style="font-size:0.7188rem; color:var(--text-muted);">Cambia la vista, reglas rápidas y herramientas</small>
                            </div>
                            <button type="button" id="close-budget-bento-sheet-btn" class="btn-close-modal">Listo</button>
                        </div>
                        <div class="bento-picker-scroll" id="budget-bento-sheet-scroll"></div>
                    </div>
                `;
                document.body.appendChild(modalEl);
                modalEl.addEventListener('click', (ev) => {
                    if (ev.target === modalEl || ev.target.closest('#close-budget-bento-sheet-btn')) {
                        modalEl.classList.add('hidden');
                        return;
                    }
                    if (ev.target.closest('[data-bbf-open-budget-rules]')) { modalEl.classList.add('hidden'); window.openBudgetRulesGuideModal?.(); return; } if (ev.target.closest('[data-bbf-open-savings-goal]')) {
                        modalEl.classList.add('hidden');
                        window.openSavingsGoalModal?.();
                        return;
                    }
                    const scBtn = ev.target.closest('[data-bbf-scale]');
                    if (scBtn) {
                        const nextSc = scBtn.getAttribute('data-bbf-scale') || 'monthly';
                        window.setBudgetDisplayScale?.(nextSc);
                        paintSheet();
                        return;
                    }
                });
            }

            const svgCheck = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
            const svgChevR = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>';

            const paintSheet = () => {
                const livePrefs = typeof getBudgetAgilePrefs === 'function' ? getBudgetAgilePrefs() : agilePrefs;
                const liveShowArch = Boolean(document.getElementById('toggle-archived-cats')?.checked);
                const liveExpAll = financeData?.categories?.expense || [];
                const liveIncAll = financeData?.categories?.income || [];
                const liveExpCount = liveShowArch ? liveExpAll.length : liveExpAll.filter((c) => c && !c.isArchived).length;
                const liveIncCount = liveShowArch ? liveIncAll.length : liveIncAll.filter((c) => c && !c.isArchived).length;
                const liveArchCount = (currentBudgetType === 'income' ? liveIncAll : liveExpAll).filter((c) => c && c.isArchived).length;
                const liveGlobalOn = currentBudgetType === 'expense' && Boolean(livePrefs.useGlobalMonthlyBudget);
                const liveCapOpen = currentBudgetType === 'expense' && Boolean(window._lumenBudgetSheetCapOpen);
                const liveCalCount = (currentBudgetType === 'expense' && typeof getCachedBudgetCalibrationCount === 'function')
                    ? getCachedBudgetCalibrationCount(getMonthId(viewDate))
                    : 0;
                const canCalibrate = currentBudgetType === 'expense' && typeof window.openBudgetCalibratorModal === 'function';

                const scrollEl = modalEl.querySelector('#budget-bento-sheet-scroll');
                if (!scrollEl) return;

                scrollEl.innerHTML = `
                    <div class="hbf-section-block" id="bbf-sec-view">
                        <div class="hbf-section-head"><span>VISTA DE CATEGORÍAS</span></div>
                        <div class="hbf-group-card">
                            <button type="button" class="hbf-option-row${currentBudgetType === 'expense' ? ' is-active' : ''}" data-bbf-type="expense">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-exp">${typeof renderIcon === 'function' ? renderIcon('arrow-down-left', 15) : '↓'}</span>
                                    <span class="hbf-opt-label">Gastos</span>
                                </span>
                                <span class="hbf-opt-right">
                                    <span class="history-bento-count-pill">${liveExpCount}</span>
                                    ${currentBudgetType === 'expense' ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : ''}
                                </span>
                            </button>
                            <button type="button" class="hbf-option-row${currentBudgetType === 'income' ? ' is-active' : ''}" data-bbf-type="income">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-inc">${typeof renderIcon === 'function' ? renderIcon('trending-up', 15) : '↑'}</span>
                                    <span class="hbf-opt-label">Ingresos</span>
                                </span>
                                <span class="hbf-opt-right">
                                    <span class="history-bento-count-pill">${liveIncCount}</span>
                                    ${currentBudgetType === 'income' ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : ''}
                                </span>
                            </button>
                            <button type="button" class="hbf-option-row${liveShowArch ? ' is-active' : ''}" data-bbf-toggle="archived">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon">${typeof renderIcon === 'function' ? renderIcon('archive', 14) : '▣'}</span>
                                    <span class="bbf-opt-stack">
                                        <span class="hbf-opt-label">Mostrar archivadas</span>
                                        <small class="bbf-opt-sub">${liveArchCount > 0 ? `${liveArchCount} archivada${liveArchCount === 1 ? '' : 's'} en esta vista` : 'Sin archivadas en esta vista'}</small>
                                    </span>
                                </span>
                                <span class="hbf-opt-right">
                                    ${liveShowArch ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : '<span class="history-bento-count-pill">No</span>'}
                                </span>
                            </button>
                        </div>
                    </div>

                    ${currentBudgetType === 'expense' ? (() => {
                        const allowScales = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_scales_annual');
                        const liveScale = allowScales ? (financeData?.preferences?.budgetDisplayScale || 'monthly') : 'monthly';
                        const gCard = document.getElementById('budget-savings-goal-card');
                        const goalConfigured = Boolean(gCard && (gCard.textContent || '').trim().length > 0 && !/fija un objetivo/i.test(gCard.textContent || ''));
                        const scaleLabels = { monthly: 'Mensual', daily: 'Diaria', weekly: 'Semanal', annual: 'Anual' };
                        return `
                        <div class="hbf-section-block" id="bbf-sec-goal-scale">
                            <div class="hbf-section-head"><span>REGLA, META Y ESCALA</span></div>
                            <div class="hbf-group-card">
                                                                <button type="button" class="hbf-option-row${(financeData?.preferences?.budgetRuleMode || 'none') !== 'none' ? ' is-active' : ''}" data-bbf-open-budget-rules="1">
                                    <span class="hbf-opt-left">
                                        <span class="hbf-opt-icon">${typeof renderIcon === 'function' ? renderIcon('sliders', 14) : '\u2699'}</span>
                                        <span class="bbf-opt-stack">
                                            <span class="hbf-opt-label">Regla o m\u00e9todo de presupuesto</span>
                                            <small class="bbf-opt-sub">${typeof window.getActiveBudgetRuleSubtitle === 'function' ? window.getActiveBudgetRuleSubtitle() : 'Opcional \u00b7 Base Cero, 50/30/20, Piso y Capas...'}</small>
                                        </span>
                                    </span>
                                    <span class="hbf-opt-right">
                                        <span class="history-bento-count-pill">${typeof window.getActiveBudgetRuleShortLabel === 'function' ? window.getActiveBudgetRuleShortLabel() : 'Libre'}</span>
                                        ${svgChevR}
                                    </span>
                                </button>
                                <button type="button" class="hbf-option-row${goalConfigured ? ' is-active' : ''}" data-bbf-open-savings-goal="1">
                                    <span class="hbf-opt-left">
                                        <span class="hbf-opt-icon">${typeof renderIcon === 'function' ? renderIcon('target', 14) : '\u25ce'}</span>
                                        <span class="bbf-opt-stack">
                                            <span class="hbf-opt-label">Meta de ahorro del mes</span>
                                            <small class="bbf-opt-sub">${goalConfigured ? 'Meta activa \u00b7 Toca para editar o desactivar' : 'Opcional \u00b7 Oculta en vista principal hasta configurarla'}</small>
                                        </span>
                                    </span>
                                    <span class="hbf-opt-right">
                                        <span class="history-bento-count-pill">${goalConfigured ? 'Activa' : 'Configurar'}</span>
                                        ${svgChevR}
                                    </span>
                                </button>
                                ${allowScales ? `
                                <div class="hbf-option-row" style="cursor:default; flex-wrap:wrap; gap:8px;">
                                    <span class="hbf-opt-left">
                                        <span class="hbf-opt-icon">${typeof renderIcon === 'function' ? renderIcon('calendar', 14) : '\u25a6'}</span>
                                        <span class="bbf-opt-stack">
                                            <span class="hbf-opt-label">Escala de lectura</span>
                                            <small class="bbf-opt-sub">Actual: ${scaleLabels[liveScale] || 'Mensual'}</small>
                                        </span>
                                    </span>
                                    <span class="filter-pills-row" style="margin:0; padding:0; gap:4px;">
                                        ${['monthly', 'daily', 'weekly', 'annual'].map((scKey) => `<button type="button" class="pill-btn${liveScale === scKey ? ' active' : ''}" data-bbf-scale="${scKey}" style="padding:3px 9px; font-size:0.6562rem; height:26px;">${scaleLabels[scKey]}</button>`).join('')}
                                    </span>
                                </div>` : ''}
                            </div>
                        </div>`;
                    })() : ''}

                    <div class="hbf-section-block" id="bbf-sec-options">
                        <div class="hbf-section-head bbf-section-head-split">
                            <span>OPCIONES RÁPIDAS</span>
                            <button type="button" class="bbf-help-btn" data-bbf-action="help" title="¿Cómo funcionan estas opciones?" aria-label="¿Cómo funcionan estas opciones?">?</button>
                        </div>
                        <div class="hbf-group-card">
                            ${currentBudgetType === 'expense' ? `
                            <button type="button" class="hbf-option-row${liveGlobalOn || liveCapOpen ? ' is-active' : ''}" data-bbf-toggle="global-cap">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-accent">${typeof renderIcon === 'function' ? renderIcon('target', 15) : '◎'}</span>
                                    <span class="bbf-opt-stack">
                                        <span class="hbf-opt-label">Tope mensual global</span>
                                        <small class="bbf-opt-sub privacy-sensitive">${liveGlobalOn ? `Activo · ${escB(formatCompact(livePrefs.globalMonthlyAmount))}` : 'Usando topes por categoría'}</small>
                                    </span>
                                </span>
                                <span class="hbf-opt-right">
                                    ${liveGlobalOn ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : `<span class="history-bento-chev">${svgChevR}</span>`}
                                </span>
                            </button>
                            ${liveCapOpen ? `
                            <div class="bbf-cap-editor">
                                <div class="bbf-cap-editor-head">
                                    <small>Fija un techo total para todo el mes</small>
                                    ${liveGlobalOn ? '<button type="button" class="mini-action-btn" data-bbf-action="disable-cap" style="font-size:0.6562rem; color:var(--sem-danger);">Usar categorías</button>' : ''}
                                </div>
                                <div style="display:flex; gap:8px; align-items:center;">
                                    <input type="text" id="bbf-global-cap-input" class="money-input modal-input" inputmode="decimal" value="${livePrefs.globalMonthlyAmount > 0 ? formatNumberInput(livePrefs.globalMonthlyAmount) : ''}" placeholder="Ej. 2.500.000" style="flex:1;">
                                    <button type="button" class="btn btn-primary" data-bbf-action="save-cap" style="min-height:42px; padding:0 14px; width:auto;">Guardar</button>
                                </div>
                            </div>` : ''}` : ''}

                            <button type="button" class="hbf-option-row${livePrefs.deductPendingFromBudget ? ' is-active' : ''}" data-bbf-toggle="pending">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-warn">${typeof renderIcon === 'function' ? renderIcon('clock', 15) : '◔'}</span>
                                    <span class="bbf-opt-stack">
                                        <span class="hbf-opt-label">Incluir programados</span>
                                        <small class="bbf-opt-sub">Descuenta gastos pendientes del disponible</small>
                                    </span>
                                </span>
                                <span class="hbf-opt-right">
                                    ${livePrefs.deductPendingFromBudget ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : '<span class="history-bento-count-pill">No</span>'}
                                </span>
                            </button>

                            <button type="button" class="hbf-option-row${livePrefs.groupBudgetByMacro ? ' is-active' : ''}" data-bbf-toggle="macro">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-accent">${typeof renderIcon === 'function' ? renderIcon('layers', 15) : '≡'}</span>
                                    <span class="bbf-opt-stack">
                                        <span class="hbf-opt-label">Macrogrupos</span>
                                        <small class="bbf-opt-sub">Agrupa categorías por fijos y variables</small>
                                    </span>
                                </span>
                                <span class="hbf-opt-right">
                                    ${livePrefs.groupBudgetByMacro ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : '<span class="history-bento-count-pill">No</span>'}
                                </span>
                            </button>
                        </div>
                    </div>

                    <div class="hbf-section-block" id="bbf-sec-tools">
                        <div class="hbf-section-head"><span>HERRAMIENTAS</span></div>
                        <div class="hbf-group-card">
                            ${canCalibrate ? `
                            <button type="button" class="hbf-option-row" data-bbf-action="calibrate">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-accent">${typeof renderIcon === 'function' ? renderIcon('sliders', 15) : '⊞'}</span>
                                    <span class="bbf-opt-stack">
                                        <span class="hbf-opt-label">Calibrar presupuesto</span>
                                        <small class="bbf-opt-sub">Ajusta topes según tu mediana histórica</small>
                                    </span>
                                </span>
                                <span class="hbf-opt-right">
                                    ${liveCalCount > 0 ? `<span class="history-bento-count-pill" style="background:var(--accent-soft); color:var(--accent);">${liveCalCount}</span>` : ''}
                                    <span class="history-bento-chev">${svgChevR}</span>
                                </span>
                            </button>` : ''}

                            <button type="button" class="hbf-option-row${isBudgetEditMode ? ' is-active' : ''}" data-bbf-action="order">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon">${typeof renderIcon === 'function' ? renderIcon('list', 15) : '↕'}</span>
                                    <span class="bbf-opt-stack">
                                        <span class="hbf-opt-label">${isBudgetEditMode ? 'Terminar orden de categorías' : 'Ordenar categorías'}</span>
                                        <small class="bbf-opt-sub">Cambia la posición de tus categorías</small>
                                    </span>
                                </span>
                                <span class="hbf-opt-right">
                                    <span class="history-bento-chev">${svgChevR}</span>
                                </span>
                            </button>

                            <button type="button" class="hbf-option-row" data-bbf-action="annual">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-trf">${typeof renderIcon === 'function' ? renderIcon('calendar', 15) : '12'}</span>
                                    <span class="bbf-opt-stack">
                                        <span class="hbf-opt-label">Control anual 12M</span>
                                        <small class="bbf-opt-sub">Presupuesto vs. real de todo el año</small>
                                    </span>
                                </span>
                                <span class="hbf-opt-right">
                                    <span class="history-bento-chev">${svgChevR}</span>
                                </span>
                            </button>
                        </div>
                    </div>
                `;

                scrollEl.querySelectorAll('[data-bbf-type]').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const t = btn.getAttribute('data-bbf-type');
                        window._lumenBudgetSheetCapOpen = false;
                        if (t === 'income') tabIncBtn?.click();
                        else tabExpBtn?.click();
                        paintSheet();
                    });
                });

                scrollEl.querySelectorAll('[data-bbf-toggle]').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const key = btn.getAttribute('data-bbf-toggle');
                        if (key === 'archived' && archChk) {
                            archChk.checked = !archChk.checked;
                            archChk.dispatchEvent(new Event('change', { bubbles: true }));
                            paintSheet();
                        } else if (key === 'global-cap') {
                            window._lumenBudgetSheetCapOpen = !window._lumenBudgetSheetCapOpen;
                            paintSheet();
                            if (window._lumenBudgetSheetCapOpen) {
                                setTimeout(() => modalEl.querySelector('#bbf-global-cap-input')?.focus(), 40);
                            }
                        } else if (key === 'pending') {
                            document.getElementById('chip-budget-deduct-pending')?.click();
                            paintSheet();
                        } else if (key === 'macro') {
                            document.getElementById('chip-budget-macro-groups')?.click();
                            paintSheet();
                        }
                    });
                });

                const capInp = scrollEl.querySelector('#bbf-global-cap-input');
                capInp?.addEventListener('input', () => {
                    if (typeof applyLiveDecimalFormatting === 'function') applyLiveDecimalFormatting(capInp);
                });
                capInp?.addEventListener('keydown', (ev) => {
                    if (ev.key === 'Enter') {
                        ev.preventDefault();
                        scrollEl.querySelector('[data-bbf-action="save-cap"]')?.click();
                    }
                });

                scrollEl.querySelectorAll('[data-bbf-action]').forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const act = btn.getAttribute('data-bbf-action');
                        if (act === 'save-cap') {
                            const val = parseMoneyInput(capInp?.value || '');
                            if (val <= 0) {
                                alert('Ingresa un tope mensual global mayor a $ 0.');
                                return;
                            }
                            if (!financeData.preferences) financeData.preferences = {};
                            financeData.preferences.useGlobalMonthlyBudget = true;
                            financeData.monthlyBudget = round2(val);
                            window._lumenBudgetSheetCapOpen = false;
                            localStorage.setItem('myFinances', JSON.stringify(financeData));
                            renderBudgetView();
                            updateDashboard();
                            paintSheet();
                        } else if (act === 'disable-cap') {
                            if (!financeData.preferences) financeData.preferences = {};
                            financeData.preferences.useGlobalMonthlyBudget = false;
                            window._lumenBudgetSheetCapOpen = false;
                            localStorage.setItem('myFinances', JSON.stringify(financeData));
                            renderBudgetView();
                            updateDashboard();
                            paintSheet();
                        } else if (act === 'help') {
                            modalEl.classList.add('hidden');
                            document.getElementById('btn-budget-agile-help')?.click();
                        } else if (act === 'calibrate') {
                            modalEl.classList.add('hidden');
                            window.openBudgetCalibratorModal?.();
                        } else if (act === 'order') {
                            modalEl.classList.add('hidden');
                            document.getElementById('toggle-edit-budget-cats-btn')?.click();
                        } else if (act === 'annual') {
                            modalEl.classList.add('hidden');
                            annualBtn?.click();
                        }
                    });
                });
            };

            paintSheet();
            modalEl.classList.remove('hidden');
            if (focusBlock === 'options') {
                requestAnimationFrame(() => {
                    modalEl.querySelector('#bbf-sec-options')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
            }
        };

        let bar = document.getElementById('budget-bento-filters-bar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'budget-bento-filters-bar';
            bar.className = 'history-bento-filters-grid';
            const heroEl = pageEl.querySelector('.lumen-hero-card');
            if (heroEl) heroEl.insertAdjacentElement('afterend', bar);
            else pageEl.prepend(bar);
        }

        const chevSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
        const viewLabel = currentBudgetType === 'income' ? 'Ingresos' : 'Gastos';
        const viewSuffix = showArchived ? ' · Arch.' : '';
        const optLabel = isGlobalOn
            ? 'Tope global'
            : (activeOptsCount > 0 ? `${activeOptsCount} activa${activeOptsCount === 1 ? '' : 's'}` : 'Opciones');
        const optBadge = activeOptsCount > 0 ? activeOptsCount : (calCount > 0 ? calCount : 3);
        const optIsActive = activeOptsCount > 0 || isBudgetEditMode;

        bar.innerHTML = `
            <button type="button" id="btn-budget-bento-view" class="history-bento-trigger${currentBudgetType === 'income' || showArchived ? ' is-active' : ''}" aria-haspopup="dialog">
                <span class="history-bento-trigger-left">
                    <span class="history-bento-trigger-icon">${typeof renderIcon === 'function' ? renderIcon('layers', 14) : '≡'}</span>
                    <span class="history-bento-trigger-copy">
                        <small>VISTA</small>
                        <strong>${escB(viewLabel + viewSuffix)}</strong>
                    </span>
                </span>
                <span class="history-bento-trigger-right">
                    <span class="history-bento-count-pill">${curVisCount}</span>
                    <span class="history-bento-chev">${chevSvg}</span>
                </span>
            </button>
            <button type="button" id="btn-budget-bento-options" class="history-bento-trigger${optIsActive ? ' is-active' : ''}" aria-haspopup="dialog">
                <span class="history-bento-trigger-left">
                    <span class="history-bento-trigger-icon">${typeof renderIcon === 'function' ? renderIcon('sliders', 14) : '⊞'}</span>
                    <span class="history-bento-trigger-copy">
                        <small>OPCIONES</small>
                        <strong>${escB(optLabel)}</strong>
                    </span>
                </span>
                <span class="history-bento-trigger-right">
                    <span class="history-bento-count-pill">${optBadge}</span>
                    <span class="history-bento-chev">${chevSvg}</span>
                </span>
            </button>
        `;

        bar.querySelector('#btn-budget-bento-view')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            openBudgetBentoSheet('view');
        });
        bar.querySelector('#btn-budget-bento-options')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            openBudgetBentoSheet('options');
        });

        let editBanner = document.getElementById('budget-edit-mode-banner');
        if (isBudgetEditMode) {
            if (!editBanner) {
                editBanner = document.createElement('div');
                editBanner.id = 'budget-edit-mode-banner';
                editBanner.className = 'budget-edit-mode-banner';
                bar.insertAdjacentElement('afterend', editBanner);
            }
            editBanner.innerHTML = `
                <span>Ordenando categorías (${escB(viewLabel)})</span>
                <button type="button" id="btn-budget-exit-order" class="mini-action-btn active">✓ Listo</button>
            `;
            editBanner.querySelector('#btn-budget-exit-order')?.addEventListener('click', (ev) => {
                ev.preventDefault();
                document.getElementById('toggle-edit-budget-cats-btn')?.click();
            });
        } else {
            editBanner?.remove();
        }

        if (!window._lumenBudgetBentoVaultBound) {
            window._lumenBudgetBentoVaultBound = true;
            window.addEventListener('lumen:vault-locked', () => {
                window._lumenBudgetSheetCapOpen = false;
                const sc = document.getElementById('budget-bento-sheet-scroll');
                if (sc) sc.innerHTML = '';
                document.getElementById('budget-bento-filter-modal')?.classList.add('hidden');
                document.getElementById('budget-bento-filters-bar')?.remove();
                document.getElementById('budget-edit-mode-banner')?.remove();
            });
        }
    };
    window.openLumenBudgetOptionsSheet = () => openBudgetBentoSheet('options');
    syncBudgetBentoControls();

    // Opciones rápidas de presupuesto (respaldo oculto para conservar FAQ y eventos nativos)
    let agileBar = document.getElementById('budget-agile-controls-bar');
    if (!agileBar && listContainer.parentElement) {
        agileBar = document.createElement('div');
        agileBar.id = 'budget-agile-controls-bar';
        agileBar.className = 'budget-agile-bar budget-legacy-hidden';
        const rebBanner = document.getElementById('budget-rebalance-banner');
        if (rebBanner && rebBanner.parentElement === listContainer.parentElement) {
            rebBanner.insertAdjacentElement('beforebegin', agileBar);
        } else {
            listContainer.insertAdjacentElement('beforebegin', agileBar);
        }
    }

    if (agileBar) {
        agileBar.classList.add('budget-legacy-hidden');
        if (!isBudgetEditMode) {
            const escAg = window.escapeHtml || ((s) => String(s ?? ''));
            const isGlobalOn = currentBudgetType === 'expense' && agilePrefs.useGlobalMonthlyBudget;
            const showCapEditor = currentBudgetType === 'expense' && Boolean(window._lumenGlobalCapEditorOpen);
            const globalChipText = isGlobalOn
                ? `Tope global · ${formatCompact(agilePrefs.globalMonthlyAmount)}`
                : 'Tope mensual global';

            agileBar.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span style="font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted);">Opciones rápidas</span>
                    <button type="button" id="btn-budget-agile-help" class="btn-icon-only" title="¿Cómo funcionan estas opciones?" aria-label="¿Cómo funcionan estas opciones?" style="width:24px; height:24px; border-radius:50%; font-size:0.7188rem; font-weight:800; color:var(--accent);">?</button>
                </div>
                <div class="budget-agile-chips">
                    ${currentBudgetType === 'expense' ? `
                    <button type="button" id="chip-budget-global-cap" class="budget-agile-chip ${isGlobalOn || showCapEditor ? 'active' : ''}">
                        ${typeof renderIcon === 'function' ? renderIcon('target', 12) : ''}
                        <span class="privacy-sensitive">${escAg(globalChipText)}</span>
                    </button>` : ''}
                    <button type="button" id="chip-budget-deduct-pending" class="budget-agile-chip ${agilePrefs.deductPendingFromBudget ? 'active' : ''}">
                        ${typeof renderIcon === 'function' ? renderIcon('clock', 12) : ''}
                        <span>Incluir programados</span>
                    </button>
                    <button type="button" id="chip-budget-macro-groups" class="budget-agile-chip ${agilePrefs.groupBudgetByMacro ? 'active' : ''}">
                        ${typeof renderIcon === 'function' ? renderIcon('layers', 12) : ''}
                        <span>Macrogrupos</span>
                    </button>
                </div>
                ${showCapEditor ? `
                <div style="padding:10px; border-radius:12px; background:var(--surface-card); border:1px solid var(--border-color); display:flex; flex-direction:column; gap:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <strong style="font-size:0.75rem; color:var(--text-main);">Tope mensual global</strong>
                        ${isGlobalOn
                            ? `<button type="button" id="btn-disable-global-cap" class="mini-action-btn" style="font-size:0.6562rem; color:var(--sem-danger);">Usar categorías</button>`
                            : `<button type="button" id="btn-close-global-cap" class="mini-action-btn" style="font-size:0.6562rem;">Cerrar</button>`}
                    </div>
                    <small style="font-size:0.6875rem; color:var(--text-muted);">Fija un techo total para el mes sin obligarte a asignar límites en cada categoría.</small>
                    <div style="display:flex; gap:8px; align-items:center;">
                        <input type="text" id="input-budget-global-cap" class="money-input modal-input" inputmode="decimal" value="${agilePrefs.globalMonthlyAmount > 0 ? formatNumberInput(agilePrefs.globalMonthlyAmount) : ''}" placeholder="Ej. 2.500.000" style="flex:1;">
                        <button type="button" id="btn-save-global-cap" class="btn btn-primary" style="min-height:42px; padding:0 14px;">Guardar</button>
                    </div>
                </div>` : ''}
            `;

            agileBar.querySelector('#chip-budget-global-cap')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                window._lumenGlobalCapEditorOpen = !window._lumenGlobalCapEditorOpen;
                renderBudgetView();
                if (window._lumenGlobalCapEditorOpen) {
                    setTimeout(() => document.getElementById('input-budget-global-cap')?.focus(), 40);
                }
            });

            agileBar.querySelector('#chip-budget-deduct-pending')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (!financeData.preferences) financeData.preferences = {};
                financeData.preferences.deductPendingFromBudget = !agilePrefs.deductPendingFromBudget;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                renderBudgetView();
                updateDashboard();
            });

            agileBar.querySelector('#chip-budget-macro-groups')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (!financeData.preferences) financeData.preferences = {};
                financeData.preferences.groupBudgetByMacro = !agilePrefs.groupBudgetByMacro;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                renderBudgetView();
                if (typeof renderCategoryOptions === 'function') {
                    renderCategoryOptions(document.getElementById('type')?.value || 'expense');
                }
            });

            const capInp = agileBar.querySelector('#input-budget-global-cap');
            capInp?.addEventListener('keydown', (ev) => {
                if (ev.key === 'Enter') {
                    ev.preventDefault();
                    agileBar.querySelector('#btn-save-global-cap')?.click();
                }
            });

            agileBar.querySelector('#btn-save-global-cap')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const val = parseMoneyInput(capInp?.value || '');
                if (val <= 0) {
                    alert('Ingresa un tope mensual global mayor a $ 0.');
                    return;
                }
                if (!financeData.preferences) financeData.preferences = {};
                financeData.monthlyBudget = round2(val);
                financeData.preferences.useGlobalMonthlyBudget = true;
                window._lumenGlobalCapEditorOpen = false;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                updateDashboard();
                renderBudgetView();
            });

            agileBar.querySelector('#btn-disable-global-cap')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (!financeData.preferences) financeData.preferences = {};
                financeData.preferences.useGlobalMonthlyBudget = false;
                window._lumenGlobalCapEditorOpen = false;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                updateDashboard();
                renderBudgetView();
            });

            agileBar.querySelector('#btn-close-global-cap')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                window._lumenGlobalCapEditorOpen = false;
                renderBudgetView();
            });

            agileBar.querySelector('#btn-budget-agile-help')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                let helpModal = document.getElementById('budget-agile-faq-modal');
                if (!helpModal) {
                    helpModal = document.createElement('div');
                    helpModal.id = 'budget-agile-faq-modal';
                    helpModal.className = 'modal hidden';
                    helpModal.setAttribute('role', 'dialog');
                    helpModal.setAttribute('aria-modal', 'true');
                    helpModal.innerHTML = `
                        <div class="modal-content" style="max-width:410px;">
                            <div class="modal-header">
                                <div>
                                    <h3>Opciones de presupuesto</h3>
                                    <small style="color:var(--text-muted); font-size:0.7188rem;">Actívalas o apágalas cuando quieras</small>
                                </div>
                                <button type="button" id="close-budget-agile-faq-btn" class="btn-close-modal">Cerrar</button>
                            </div>
                            <details class="changelog-accordion" open>
                                <summary><span>1. Tope mensual global</span><span>▾</span></summary>
                                <p style="font-size:0.75rem; color:var(--text-muted); margin-top:8px;">Fija un solo techo máximo de gasto para todo el mes sin obligarte a repartir límites en cada categoría.</p>
                            </details>
                            <details class="changelog-accordion">
                                <summary><span>2. Incluir programados</span><span>▾</span></summary>
                                <p style="font-size:0.75rem; color:var(--text-muted); margin-top:8px;">Aparta desde hoy los gastos agendados como Pendientes dentro de tus barras de presupuesto.</p>
                            </details>
                            <details class="changelog-accordion">
                                <summary><span>3. Macrogrupos</span><span>▾</span></summary>
                                <p style="font-size:0.75rem; color:var(--text-muted); margin-top:8px;">Agrupa tus categorías por grandes familias con su subtotal correspondiente.</p>
                            </details>
                            <button type="button" id="done-budget-agile-faq-btn" class="btn btn-primary" style="width:100%; margin-top:6px;">Entendido</button>
                        </div>
                    `;
                    document.body.appendChild(helpModal);
                    const closeHelp = () => helpModal.classList.add('hidden');
                    helpModal.querySelector('#close-budget-agile-faq-btn')?.addEventListener('click', closeHelp);
                    helpModal.querySelector('#done-budget-agile-faq-btn')?.addEventListener('click', closeHelp);
                    helpModal.addEventListener('click', (e) => { if (e.target === helpModal) closeHelp(); });
                    window.addEventListener('lumen:vault-locked', closeHelp);
                }
                helpModal.classList.remove('hidden');
            });
        }
    }

    const budgetParts = [];
    if (viewDate.getFullYear() > currentDate.getFullYear() + 1) {
        budgetParts.push(`<div class="glass-sub-box">
            <strong style="color:var(--sem-alert); display:block; font-size:0.75rem; margin-bottom:2px;">Proyección máxima de 1 año</strong>
            <small style="color:var(--text-muted); font-size:0.7188rem;">Los presupuestos se proyectan hasta <b>${currentDate.getFullYear() + 1}</b>.</small>
        </div>`);
    }

    if (categories.length === 0) {
        budgetParts.push(`<div class="card extra-widget-empty">No tienes categorías creadas en esta vista. Usa <b>+ Nueva categoría</b> arriba.</div>`);
    }

    const useMacroGrouping = Boolean(
        agilePrefs.groupBudgetByMacro &&
        !isBudgetEditMode &&
        categories.length > 0 &&
        typeof resolveCategoryMacroGroup === 'function'
    );

    const macroTotalsMap = {};
    let orderedEntries = categories.map((catObj, origVisIdx) => {
        const closedCat = totalsByCat[catObj.name] || 0;
        const pendCat = agilePrefs.deductPendingFromBudget ? (pendingByCat[catObj.name] || 0) : 0;
        const effCatSpent = round2(closedCat + pendCat);
        const st = getCategoryBudgetStatus(catObj, null, currentMonthIndex, viewDate.getFullYear());
        const grp = useMacroGrouping ? resolveCategoryMacroGroup(catObj, currentBudgetType) : null;
        if (grp) {
            if (!macroTotalsMap[grp.id]) {
                macroTotalsMap[grp.id] = { label: grp.label, icon: grp.icon, spent: 0, limit: 0 };
            }
            macroTotalsMap[grp.id].spent = round2(macroTotalsMap[grp.id].spent + effCatSpent);
            macroTotalsMap[grp.id].limit = round2(macroTotalsMap[grp.id].limit + st.currentLimit);
        }
        return { catObj, origVisIdx, closedCat, pendCat, effCatSpent, catStatus: st, macroGroup: grp };
    });

    if (useMacroGrouping) {
        orderedEntries.sort((a, b) => (a.macroGroup.order - b.macroGroup.order) || (a.origVisIdx - b.origVisIdx));
    }

    let lastRenderedMacroId = null;

    orderedEntries.forEach(({ catObj, origVisIdx: visIdx, pendCat, effCatSpent: spent, catStatus, macroGroup }) => {
        const cat = catObj.name;
        const cleanTitle = cleanCatName(cat);
        const limit = catStatus.currentLimit;
        globalSpent = round2(globalSpent + spent);
        globalLimit = round2(globalLimit + limit);
        totalPendingIncluded = round2(totalPendingIncluded + pendCat);

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;

        if (useMacroGrouping && macroGroup && macroGroup.id !== lastRenderedMacroId) {
            lastRenderedMacroId = macroGroup.id;
            const grpMeta = macroTotalsMap[macroGroup.id] || { spent: 0, limit: 0 };
            const grpTotalsTxt = grpMeta.limit > 0
                ? `<b class="privacy-sensitive">${formatMoney(grpMeta.spent)}</b> de <span class="privacy-sensitive">${formatCompact(grpMeta.limit)}</span>`
                : `<b class="privacy-sensitive">${formatMoney(grpMeta.spent)}</b>`;
            budgetParts.push(`
                <div class="budget-macro-header">
                    <span class="budget-macro-title">
                        <span style="color:var(--accent); display:inline-flex;">${typeof renderIcon === 'function' ? renderIcon(macroGroup.icon, 13) : ''}</span>
                        <span>${esc(macroGroup.label)}</span>
                    </span>
                    <span class="budget-macro-totals">${grpTotalsTxt}</span>
                </div>
            `);
        }

        // Resolver color mate personalizable para la categoría
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(catObj, cleanTitle)
            : { solid: 'var(--accent)', softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };

        const isExp = currentBudgetType === 'expense';
        const isOver = isExp && limit > 0 && spent > limit;
        const pct = limit > 0 ? Math.min(100, Math.max(0, (spent / limit) * 100)) : 0;
        const remaining = round2(limit - spent);
        const barSolid = isOver ? 'var(--sem-danger)' : tokens.solid;

        let rightStatusHtml = '';
        if (limit > 0) {
            if (isExp) {
                rightStatusHtml = remaining >= 0
                    ? `<span style="font-size:0.8125rem; font-weight:700; color:var(--text-main);">Quedan ${formatMoney(remaining)}</span>`
                    : `<span style="font-size:0.8125rem; font-weight:800; color:var(--sem-danger);">Excedido ${formatMoney(Math.abs(remaining))}</span>`;
            } else {
                rightStatusHtml = remaining <= 0
                    ? `<span style="font-size:0.8125rem; font-weight:800; color:var(--sem-income);">Meta lograda</span>`
                    : `<span style="font-size:0.8125rem; font-weight:700; color:var(--text-main);">Faltan ${formatMoney(remaining)}</span>`;
            }
        } else {
            rightStatusHtml = `<span style="font-size:0.875rem; font-weight:800; color:var(--text-main);">${formatMoney(spent)}</span>`;
        }

        const iconKey = catObj.icon || (typeof inferCategoryIcon === 'function' ? inferCategoryIcon(cat, currentBudgetType) : 'layers');
        const catIconSvg = typeof renderIcon === 'function' ? renderIcon(iconKey, 18) : getCategoryIcon(cat, currentBudgetType);
        const paletteIconSvg = window.LumenUI?.iconSvg ? window.LumenUI.iconSvg('palette', 14) : renderIcon('sliders', 13);

        const catRollTag = catStatus.rolloverAmt !== 0
            ? ` · Arrastre ${catStatus.rolloverAmt > 0 ? '+' : '−'}${formatCompact(Math.abs(catStatus.rolloverAmt))}`
            : '';
        const pendTag = pendCat > 0 ? ` · Incl. ${formatCompact(pendCat)} prog.` : '';
        const metaSummaryText = limit > 0
            ? `${isExp ? 'Gastado' : 'Recibido'}: ${formatMoney(spent)} de ${formatMoney(limit)}${catRollTag}${pendTag}`
            : `${isExp ? 'Gastado' : 'Recibido'}: ${formatMoney(spent)} · Sin ${isExp ? 'límite' : 'meta'}${pendTag}`;

        let subcatsHtml = '';
        if (catObj.subcategories && catObj.subcategories.length > 0) {
            const sortedSubs = [...catObj.subcategories].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
            sortedSubs.forEach(subObj => {
                const subName = subObj.name;
                const subStatus = getCategoryBudgetStatus(catObj, subObj, currentMonthIndex, viewDate.getFullYear());
                const subLimitVal = subStatus.currentLimit;
                const subPend = agilePrefs.deductPendingFromBudget ? (pendingBySubcat[`${cat}::${subName}`] || 0) : 0;
                const subSpent = round2((totalsBySubcat[`${cat}::${subName}`] || 0) + subPend);
                const subOver = isExp && subLimitVal > 0 && subSpent > subLimitVal;
                const sPct = subLimitVal > 0 ? Math.min(100, Math.max(0, (subSpent / subLimitVal) * 100)) : 0;

                let recBadgeHtml = '';
                if (isExp && typeof getRecurringLinkedToSubcat === 'function') {
                    const linkedRecs = getRecurringLinkedToSubcat(cat, subName, true);
                    if (linkedRecs.length > 0) {
                        const firstRec = linkedRecs[0];
                        const dayNum = firstRec.nextBillingDate ? parseInt(firstRec.nextBillingDate.split('-')[2], 10) : null;
                        const allPaid = linkedRecs.every(r => isRecurringPaidInMonth(r, viewMonthId));
                        const recLabel = linkedRecs.length > 1
                            ? `↻ ${linkedRecs.length} rec.`
                            : `↻${dayNum ? ` Día ${dayNum}` : ''}`;
                        recBadgeHtml = ` <span class="widget-badge ${allPaid ? 'good' : 'neutral'}" style="font-size:0.5938rem; padding:1px 7px;">${recLabel}${allPaid ? ' ✓' : ''}</span>`;
                    }
                }

                const rightFigures = subLimitVal > 0
                    ? `${formatMoney(subSpent)} / ${formatCompact(subLimitVal)}`
                    : formatMoney(subSpent);

                const editSubArgs = escA(JSON.stringify([cat, subName, currentBudgetType]));
                const delSubArgs = escA(JSON.stringify([cat, subName, currentBudgetType]));

                subcatsHtml += `
                    <div class="budget-subcat-row">
                        <div class="budget-subcat-info">
                            <div class="budget-subcat-top">
                                <strong class="budget-subcat-name">${esc(subName)}${subObj.isFixed ? ' · Fijo' : ''}${recBadgeHtml}</strong>
                                <span class="budget-subcat-figures privacy-sensitive${subOver ? ' is-over' : ''}">${rightFigures}</span>
                            </div>
                            ${subLimitVal > 0 ? `
                                <div class="budget-cat-bar-track" style="height:4px; margin-top:6px;">
                                    <div class="budget-cat-bar-fill" style="width:${sPct}%; background-color:${subOver ? 'var(--sem-danger)' : tokens.solid};"></div>
                                </div>
                            ` : ''}
                        </div>
                        <div class="budget-subcat-actions">
                            <button type="button" data-lumen-cmd="openSubcatMonthsConfig" data-lumen-args="${editSubArgs}" class="btn-icon-only" title="Editar subcategoría" aria-label="Editar subcategoría ${escA(subName)}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
                            <button type="button" data-lumen-cmd="deleteSubcategory" data-lumen-args="${delSubArgs}" class="btn-icon-only" style="color:var(--sem-danger);" title="Eliminar subcategoría" aria-label="Eliminar subcategoría ${escA(subName)}"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg></button>
                        </div>
                    </div>`;
            });
        }

        const metaPlaceholder = isExp ? 'Límite ($)' : 'Meta ($)';
        const fixedLabelTxt = isExp ? 'Gasto fijo' : 'Ingreso fijo';
        const safeAttrCat = escA(cat);

        let inlineRecBlockHtml = '';
        if (isExp) {
            const defAccId = typeof getDefaultAccountId === 'function' ? getDefaultAccountId(false) : '';
            const liqAndCards = sortAlphabeticallyWithDefault(
                (financeData.customAccounts || []).filter(a => (a.category === 'asset' && !a.id.startsWith('CxC_')) || a.category === 'credit_card')
            );
            const inlineAccOpts = liqAndCards.map(a =>
                `<option value="${escA(a.id)}"${a.id === defAccId ? ' selected' : ''}>${esc(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`
            ).join('');

            const inlineExistingOpts = `<option value="new">+ Crear nuevo recurrente con estos datos</option>` +
                (financeData.subscriptions || []).map(s => {
                    const copAmt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(s) : round2(s.amount);
                    return `<option value="${escA(s.id)}">${esc(stripLeadingEmoji(s.name))} (${formatMoney(copAmt)})</option>`;
                }).join('');

            const todayIsoStr = currentDate.toLocaleDateString('en-CA');
            inlineRecBlockHtml = `
                <div style="padding:10px 11px; background:var(--surface-card); border:1px solid var(--border-color); border-radius:12px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                        <div style="min-width:0;">
                            <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Vincular como pago recurrente</strong>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:1px;">Sincroniza con Recurrentes y alertas</small>
                        </div>
                        <label class="switch" style="transform:scale(0.88); transform-origin:right center; margin:0; flex-shrink:0;">
                            <input type="checkbox" class="subcat-inline-rec-check">
                            <span class="slider"></span>
                        </label>
                    </div>
                    <div class="subcat-inline-rec-fields hidden" style="margin-top:10px; padding-top:10px; border-top:1px dashed var(--border-color); display:flex; flex-direction:column; gap:8px;">
                        <div>
                            <label style="display:block; font-size:0.6562rem; font-weight:700; color:var(--text-muted); margin-bottom:4px;">Pago recurrente asociado</label>
                            <select class="subcat-inline-rec-existing modal-input" aria-label="Pago recurrente • ${escA(cleanTitle)}">${inlineExistingOpts}</select>
                        </div>
                        <div>
                            <label style="display:block; font-size:0.6562rem; font-weight:700; color:var(--text-muted); margin-bottom:4px;">Cuenta o tarjeta de pago</label>
                            <select class="subcat-inline-rec-account modal-input" aria-label="Cuenta de pago • ${escA(cleanTitle)}">${inlineAccOpts}</select>
                        </div>
                        <div>
                            <label style="display:block; font-size:0.6562rem; font-weight:700; color:var(--text-muted); margin-bottom:4px;">Próximo cobro</label>
                            <input type="date" class="subcat-inline-rec-date modal-input" value="${todayIsoStr}">
                        </div>
                        <div class="subcat-inline-rec-prorate-wrap hidden">
                            <label style="display:block; font-size:0.6562rem; font-weight:700; color:var(--text-muted); margin-bottom:4px;">Modo en presupuesto</label>
                            <select class="subcat-inline-rec-prorate modal-input" aria-label="Modo de reserva • ${escA(cleanTitle)}">
                                <option value="monthly">Provisionar mes a mes (prorrateo)</option>
                                <option value="billing_month">Cargar solo el mes del cobro</option>
                            </select>
                        </div>
                    </div>
                </div>
            `;
        }

        const addSubcatForm = `
            <details class="add-subcat-details">
                <summary>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    <span>Nueva subcategoría</span>
                </summary>
                <form class="add-subcat-form" data-parent-cat="${safeAttrCat}" data-budget-type="${escA(currentBudgetType)}">
                    <div class="add-subcat-grid">
                        <input type="text" class="subcat-name-input modal-input" placeholder="Nombre de subcategoría..." required>
                        <input type="text" inputmode="decimal" class="subcat-limit-input money-input modal-input" placeholder="${metaPlaceholder}">
                        <select class="subcat-freq-select modal-input" aria-label="Frecuencia • ${escA(cleanTitle)}">
                            <option value="monthly">Mensual</option>
                            <option value="bimonthly">Bimestral</option>
                            <option value="quarterly">Trimestral</option>
                            <option value="semiannual">Semestral</option>
                            <option value="annual">Anual</option>
                        </select>
                        <select class="subcat-month-select modal-input" aria-label="Mes inicial • ${escA(cleanTitle)}">
                            ${['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'].map((m, i) => `<option value="${i}">${m}</option>`).join('')}
                        </select>
                    </div>
                    ${inlineRecBlockHtml}
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:2px;">
                        <label style="display:inline-flex; align-items:center; gap:6px; font-size:0.7188rem; font-weight:600; color:var(--text-muted); cursor:pointer;">
                            <input type="checkbox" class="subcat-fixed-check" style="accent-color:var(--accent);">
                            <span>${fixedLabelTxt}</span>
                        </label>
                        <button type="submit" class="btn btn-primary" style="min-height:36px; padding:0 14px; font-size:0.75rem;">+ Agregar</button>
                    </div>
                </form>
            </details>
        `;

        const catCfgArgs = escA(JSON.stringify([cat, currentBudgetType]));
        const paletteArgs = escA(JSON.stringify(['category', String(cat), String(cleanTitle)]));
        const toggleKey = `${currentBudgetType}::${cat}`;
        const isExpanded = expandedSet.has(toggleKey);

        const editBarHtml = isBudgetEditMode ? `
            <div class="widget-edit-controls">
                <span class="widget-edit-label">⠿ ${esc(cleanTitle)}</span>
                <div class="widget-edit-btns">
                    <button type="button" class="widget-move-btn" data-cat-move="${safeAttrCat}" data-dir="-1" ${visIdx === 0 ? 'disabled' : ''}>▲ Subir</button>
                    <button type="button" class="widget-move-btn" data-cat-move="${safeAttrCat}" data-dir="1" ${visIdx === categories.length - 1 ? 'disabled' : ''}>▼ Bajar</button>
                </div>
            </div>` : '';

        budgetParts.push(`
            <article class="budget-cat-card${isBudgetEditMode ? ' edit-mode' : ''}" style="--entity-solid:${escA(barSolid)};">
                ${editBarHtml}
                <div class="budget-cat-card-header" role="button" tabindex="0" aria-expanded="${isExpanded ? 'true' : 'false'}" data-toggle-cat="${escA(toggleKey)}">
                    <div class="budget-cat-head-top">
                        <div class="budget-cat-head-left">
                            <span class="entity-icon-box" style="--entity-soft:${escA(tokens.softBg)}; --entity-fg:${escA(tokens.fgOnCard)};">
                                ${catIconSvg}
                            </span>
                            <div class="budget-cat-title-row">
                                <strong class="budget-cat-title">${esc(cleanTitle)}</strong>
                                ${catObj.isFixed ? '<span class="widget-badge neutral budget-cat-fixed-badge">Fijo</span>' : ''}
                            </div>
                        </div>
                        <span class="budget-cat-chevron" aria-hidden="true" style="transform:${isExpanded ? 'rotate(180deg)' : 'none'};">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                        </span>
                    </div>
                    <div class="budget-cat-head-metrics">
                        <small class="budget-cat-meta privacy-sensitive">${esc(metaSummaryText)}</small>
                        <span class="budget-cat-status privacy-sensitive">${rightStatusHtml}</span>
                    </div>
                </div>

                ${limit > 0 ? `
                    <div class="budget-cat-bar-track" aria-hidden="true">
                        <div class="budget-cat-bar-fill" style="width:${pct.toFixed(1)}%;"></div>
                    </div>
                ` : ''}

                <div class="budget-cat-body${isExpanded ? '' : ' hidden'}" style="margin-top:12px; padding-top:10px; border-top:1px solid var(--border-color);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:${subcatsHtml ? '6px' : '2px'};">
                        <small style="font-size:0.6875rem; font-weight:700; color:var(--text-muted);">${catObj.subcategories?.length ? `${catObj.subcategories.length} subcategoría${catObj.subcategories.length === 1 ? '' : 's'}` : 'Sin subcategorías'}</small>
                        <div style="display:inline-flex; align-items:center; gap:6px;">
                            <button type="button" class="mini-action-btn" data-lumen-cmd="openMonthlyBudgetConfig" data-lumen-args="${catCfgArgs}" style="padding:4px 10px; font-size:0.6875rem;">Editar tope 12M</button>
                            <button type="button" class="btn-icon-only" title="Color mate de categoría" aria-label="Cambiar color de ${escA(cleanTitle)}" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${paletteArgs}" data-lumen-stop="1">
                                ${paletteIconSvg}
                            </button>
                            <button type="button" class="btn-icon-only" data-lumen-cmd="deleteCategory" data-lumen-args="${catCfgArgs}" style="color:var(--sem-danger);" title="Eliminar categoría" aria-label="Eliminar categoría ${escA(cleanTitle)}">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                            </button>
                        </div>
                    </div>
                    ${subcatsHtml ? `<div class="budget-subcat-list" style="margin-top:4px; border-top:none; padding-top:0;">${subcatsHtml}</div>` : ''}
                    ${addSubcatForm}
                </div>
            </article>`);
    });

    listContainer.innerHTML = budgetParts.join('');
    queueMicrotask(() => window._syncBudgetPhase3Overlay?.());

    if (currentBudgetType === 'expense' && unabsorbedGlobalRefund > 0) {
        globalSpent = Math.max(0, round2(globalSpent - unabsorbedGlobalRefund));
    }

    // Poblar la Tarjeta Maestra Hero de Presupuesto
    const categorySumLimit = globalLimit;
    const isGlobalCapOn = currentBudgetType === 'expense' && agilePrefs.useGlobalMonthlyBudget && agilePrefs.globalMonthlyAmount > 0;
    const effectiveDisplayLimit = isGlobalCapOn ? agilePrefs.globalMonthlyAmount : categorySumLimit;

    const kickerEl = document.getElementById('budget-hero-kicker');
    const availHeroEl = document.getElementById('budget-hero-available');
    const dailyMarginEl = document.getElementById('budget-hero-daily-margin');
    const pctNoteEl = document.getElementById('budget-hero-pct-note');
    const paceMarkerEl = document.getElementById('budget-hero-pace-marker');
    const paceLabelEl = document.getElementById('budget-hero-pace-label');
    const globalBar = document.getElementById('budget-global-progress');

    const [vYrNum, vMoNum] = viewMonthId.split('-').map(Number);
    const daysInViewM = new Date(vYrNum, vMoNum, 0).getDate();
    const realCurrId = getMonthId(currentDate);
    const rawPct = effectiveDisplayLimit > 0 ? Math.round((globalSpent / effectiveDisplayLimit) * 100) : 0;
    const clampedPct = Math.min(100, Math.max(0, rawPct));

    if (currentBudgetType === 'expense') {
        if (actualLabelEl) {
            actualLabelEl.textContent = (agilePrefs.deductPendingFromBudget && totalPendingIncluded > 0)
                ? 'Gastado + prog.'
                : 'Gastado a hoy';
        }
        if (plannedLabelEl) plannedLabelEl.textContent = isGlobalCapOn ? 'Tope global' : 'Tope mensual';

        if (effectiveDisplayLimit > 0) {
            const rem = round2(effectiveDisplayLimit - globalSpent);
            if (kickerEl) kickerEl.textContent = rem >= 0 ? (isGlobalCapOn ? 'Disponible global del mes' : 'Disponible del mes') : 'Presupuesto excedido';
            if (availHeroEl) {
                availHeroEl.innerHTML = formatMoneyHtml(Math.abs(rem));
                availHeroEl.style.color = rem < 0 ? 'var(--sem-danger)' : 'var(--hero-ink)';
                if (typeof fitAmountTextSize === 'function') fitAmountTextSize(availHeroEl, Math.abs(rem), 30, 19);
            }
            if (dailyMarginEl) {
                if (viewMonthId === realCurrId) {
                    const daysLeft = Math.max(1, daysInViewM - currentDate.getDate() + 1);
                    dailyMarginEl.textContent = rem > 0
                        ? `${formatMoney(round2(rem / daysLeft))} / día libre (${daysLeft}d restantes)`
                        : 'Sin margen diario disponible';
                } else if (viewMonthId > realCurrId) {
                    dailyMarginEl.textContent = rem > 0
                        ? `${formatMoney(round2(rem / daysInViewM))} / día proyectado`
                        : 'Supera el tope proyectado';
                } else {
                    dailyMarginEl.textContent = rem >= 0 ? 'Cerró dentro del presupuesto' : 'Cerró sobre el límite';
                }
                dailyMarginEl.style.color = rem < 0 ? 'var(--sem-alert)' : 'var(--hero-accent)';
            }
            if (pctNoteEl) pctNoteEl.textContent = `${rawPct}% ejecutado`;
        } else {
            if (kickerEl) kickerEl.textContent = 'Gasto acumulado del mes';
            if (availHeroEl) {
                availHeroEl.innerHTML = formatMoneyHtml(globalSpent);
                availHeroEl.style.color = 'var(--hero-ink)';
                if (typeof fitAmountTextSize === 'function') fitAmountTextSize(availHeroEl, globalSpent, 30, 19);
            }
            if (dailyMarginEl) {
                dailyMarginEl.textContent = 'Asigna límites abajo o activa Tope mensual global';
                dailyMarginEl.style.color = 'var(--hero-muted)';
            }
            if (pctNoteEl) pctNoteEl.textContent = 'Sin tope definido';
        }

        const showTodayMarker = effectiveDisplayLimit > 0 && viewMonthId === realCurrId;
        if (paceMarkerEl) {
            paceMarkerEl.classList.toggle('hidden', !showTodayMarker);
            if (showTodayMarker) {
                const todayPct = Math.min(100, Math.max(0, (currentDate.getDate() / daysInViewM) * 100));
                paceMarkerEl.style.left = `${todayPct.toFixed(1)}%`;
                if (paceLabelEl) {
                    paceLabelEl.classList.remove('hidden');
                    paceLabelEl.style.left = `${Math.min(93, Math.max(7, todayPct)).toFixed(1)}%`;
                }
            } else if (paceLabelEl) {
                paceLabelEl.classList.add('hidden');
            }
        }
    } else {
        if (actualLabelEl) {
            actualLabelEl.textContent = (agilePrefs.deductPendingFromBudget && totalPendingIncluded > 0)
                ? 'Recibido + prog.'
                : 'Recibido a hoy';
        }
        if (plannedLabelEl) plannedLabelEl.textContent = 'Meta mensual';
        paceMarkerEl?.classList.add('hidden');
        paceLabelEl?.classList.add('hidden');

        if (effectiveDisplayLimit > 0) {
            const remInc = round2(effectiveDisplayLimit - globalSpent);
            if (kickerEl) kickerEl.textContent = remInc <= 0 ? 'Meta de ingresos cumplida' : 'Falta por recibir';
            if (availHeroEl) {
                const showVal = remInc <= 0 ? globalSpent : remInc;
                availHeroEl.innerHTML = formatMoneyHtml(showVal);
                availHeroEl.style.color = 'var(--hero-ink)';
                if (typeof fitAmountTextSize === 'function') fitAmountTextSize(availHeroEl, showVal, 30, 19);
            }
            if (dailyMarginEl) {
                dailyMarginEl.textContent = remInc <= 0
                    ? `Superada por +${formatMoney(Math.abs(remInc))}`
                    : `${rawPct}% de tu meta recibida`;
                dailyMarginEl.style.color = 'var(--hero-accent)';
            }
            if (pctNoteEl) pctNoteEl.textContent = `${rawPct}% recibido`;
        } else {
            if (kickerEl) kickerEl.textContent = 'Ingresos del mes';
            if (availHeroEl) {
                availHeroEl.innerHTML = formatMoneyHtml(globalSpent);
                availHeroEl.style.color = 'var(--hero-ink)';
                if (typeof fitAmountTextSize === 'function') fitAmountTextSize(availHeroEl, globalSpent, 30, 19);
            }
            if (dailyMarginEl) {
                dailyMarginEl.textContent = 'Define metas mensuales en tus categorías de ingreso';
                dailyMarginEl.style.color = 'var(--hero-muted)';
            }
            if (pctNoteEl) pctNoteEl.textContent = 'Sin meta definida';
        }
    }

    if (totalLimitEl) totalLimitEl.innerHTML = formatMoneyHtml(effectiveDisplayLimit);
    if (totalSpentEl) totalSpentEl.innerHTML = formatMoneyHtml(globalSpent);

    if (globalBar) {
        globalBar.style.width = `${clampedPct}%`;
        globalBar.style.backgroundColor = currentBudgetType === 'expense'
            ? (rawPct > 95 ? 'var(--sem-danger)' : (rawPct > 80 ? 'var(--sem-alert)' : 'var(--hero-accent)'))
            : 'var(--hero-accent)';

        const heroCardParent = globalBar.closest('.lumen-hero-card') || globalBar.closest('.budget-summary-box');
        if (heroCardParent) {
            let breakdownEl = document.getElementById('budget-committed-breakdown');
            if (!breakdownEl) {
                breakdownEl = document.createElement('div');
                breakdownEl.id = 'budget-committed-breakdown';
                breakdownEl.style.cssText = 'display:flex; flex-direction:column; gap:4px; margin-top:11px; padding-top:10px; border-top:1px solid var(--hero-divider); font-size:0.6875rem; color:var(--hero-muted); width:100%;';
                heroCardParent.appendChild(breakdownEl);
            }
            if (currentBudgetType === 'expense' && effectiveDisplayLimit > 0 && typeof computeBudgetCommittedRecurring === 'function') {
                const committedRec = computeBudgetCommittedRecurring(currentMonthIndex, viewDate.getFullYear());
                const variableFree = Math.max(0, round2(effectiveDisplayLimit - committedRec));
                let globalCapNoteHtml = '';
                if (isGlobalCapOn) {
                    const diffPool = round2(effectiveDisplayLimit - categorySumLimit);
                    globalCapNoteHtml = `
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                            <span>Suma categorías: <b class="privacy-sensitive" style="color:var(--hero-ink);">${formatMoney(categorySumLimit)}</b></span>
                            ${diffPool >= 0
                                ? `<span>Bolsa libre: <b class="privacy-sensitive" style="color:var(--hero-accent);">${formatMoney(diffPool)}</b></span>`
                                : `<span style="color:var(--sem-alert);">Supera tope: <b class="privacy-sensitive">${formatMoney(Math.abs(diffPool))}</b></span>`}
                        </div>
                    `;
                }
                breakdownEl.classList.remove('hidden');
                breakdownEl.innerHTML = `
                    ${globalCapNoteHtml}
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span>Fijo recurrente: <b class="privacy-sensitive" style="color:var(--hero-ink);">${formatMoney(committedRec)}</b></span>
                        <span>Variable libre: <b class="privacy-sensitive" style="color:var(--hero-accent);">${formatMoney(variableFree)}</b></span>
                    </div>
                `;
            } else {
                breakdownEl.classList.add('hidden');
                breakdownEl.innerHTML = '';
            }
        }
    }
};

window.openMonthlyBudgetConfig = (catName, type = 'expense') => {
    const modalEl = document.getElementById('cat-months-modal');
    const gridEl = document.getElementById('cat-12months-grid');
    const subListEl = document.getElementById('cat-edit-subcategories-list');
    if (!modalEl || !gridEl) return;

    const escCatTitle = window.escapeHtml ? window.escapeHtml(stripLeadingEmoji(catName)) : stripLeadingEmoji(catName);
    document.getElementById('cat-months-target-name').value = catName;
    document.getElementById('cat-months-title').innerHTML = `<span style="display:inline-flex; align-items:center; gap:8px;"><span class="drawer-icon-box subtle-box" style="width:26px; height:26px; color:var(--accent);">${getCategoryIcon(catName, type)}</span> Editar: ${escCatTitle}</span>`;
    const nameInput = document.getElementById('cat-edit-name-input');
    if (nameInput) nameInput.value = stripLeadingEmoji(catName);

    const catObj = financeData.categories[type].find(c => c.name === catName);
    if (catObj) {
        if (document.getElementById('cat-edit-rollover')) document.getElementById('cat-edit-rollover').value = catObj.rollover || 'none';
        
        const fixedSwitch = document.getElementById('cat-edit-is-fixed');
        if (fixedSwitch) {
            fixedSwitch.checked = !!catObj.isFixed;
            if (document.getElementById('cat-edit-fixed-icon')) {
                document.getElementById('cat-edit-fixed-icon').style.color = type === 'expense' ? 'var(--negative)' : 'var(--positive)';
            }
            if (document.getElementById('cat-edit-fixed-text')) {
                document.getElementById('cat-edit-fixed-text').innerText = type === 'expense' ? 'Es un Gasto Fijo Global' : 'Es un Ingreso Fijo Global';
            }
        }
        
        const archBtn = document.getElementById('archive-cat-btn');
        if (archBtn) {
            archBtn.classList.remove('hidden');
            archBtn.innerHTML = catObj.isArchived 
                ? `<span style="display:inline-flex; align-items:center; gap:4px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg> Restaurar</span>`
                : `<span style="display:inline-flex; align-items:center; gap:4px;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg> Archivar</span>`;
            archBtn.onclick = () => {
                catObj.isArchived = !catObj.isArchived;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                hasUnsavedChanges = false;
                modalEl.classList.add('hidden');
                renderBudgetView();
                renderCategoryOptions(document.getElementById('type')?.value || 'expense');
            };
        }

        if (subListEl) {
            if (catObj.subcategories && catObj.subcategories.length > 0) {
                const isIncType = type === 'income';
                const subFixColor = isIncType ? 'var(--sem-income)' : 'var(--sem-danger)';
                const subFixLabel = isIncType ? 'Ingreso Fijo' : 'Gasto Fijo';
                const subLimitLabel = isIncType ? 'Meta Fija ($)' : 'Tope Fijo ($)';
                const freqOpts = [
                    { v: 'monthly', l: 'Mensual' },
                    { v: 'bimonthly', l: 'Bimestral' },
                    { v: 'quarterly', l: 'Trimestral' },
                    { v: 'semiannual', l: 'Semestral' },
                    { v: 'annual', l: 'Anual' }
                ];
                const freqMap = Object.fromEntries(freqOpts.map(f => [f.v, f.l]));
                const monthShort = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                const sortedSubs = [...catObj.subcategories].sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
                const escSub = window.escapeHtml || ((s) => String(s ?? ''));
                const escSubAttr = window.escapeAttr || ((s) => String(s ?? '').replace(/"/g, '&quot;'));

                subListEl.innerHTML = sortedSubs.map(sub => {
                    const curFreq = sub.frequency || 'monthly';
                    const curMonth = Number(sub.startMonth) || 0;
                    const limitTxt = sub.limit > 0 ? formatCompact(sub.limit) : 'Sin tope';
                    const metaLine = `${freqMap[curFreq] || 'Mensual'} · ${monthShort[curMonth] || 'Ene'} · ${limitTxt}${sub.isFixed ? ` · ${subFixLabel}` : ''}`;

                    return `
                        <details class="pe-sub-acc glass-sub-box">
                            <summary class="pe-sub-acc-sum">
                                <div class="pe-sub-acc-copy">
                                    <strong class="pe-sub-sum-name">${escSub(sub.name)}</strong>
                                    <small class="pe-sub-sum-meta">${escSub(metaLine)}</small>
                                </div>
                                <span class="pe-sub-acc-chev" aria-hidden="true">▾</span>
                            </summary>

                            <div class="pe-sub-acc-body">
                                <input type="hidden" class="edit-sub-old-name" value="${escSubAttr(sub.name)}">
                                <div class="form-row" style="gap:10px;">
                                    <div class="form-group">
                                        <label>Nombre</label>
                                        <input type="text" class="edit-sub-name-input" value="${escSubAttr(sub.name)}" required>
                                    </div>
                                    <div class="form-group">
                                        <label>${subLimitLabel}</label>
                                        <input type="text" inputmode="decimal" class="edit-sub-limit-input money-input" value="${sub.limit > 0 ? formatNumberInput(sub.limit) : ''}" placeholder="0">
                                    </div>
                                </div>

                                <div class="form-group">
                                    <label>Frecuencia</label>
                                    <div class="sim-chips-strip" role="radiogroup" aria-label="Frecuencia">
                                        ${freqOpts.map(f => `<button type="button" class="sim-chip${curFreq === f.v ? ' active' : ''}" data-sub-freq="${f.v}">${f.l}</button>`).join('')}
                                    </div>
                                    <select class="edit-sub-freq-select hidden" aria-hidden="true" tabindex="-1">
                                        ${freqOpts.map(f => `<option value="${f.v}" ${curFreq === f.v ? 'selected' : ''}>${f.l}</option>`).join('')}
                                    </select>
                                </div>

                                <div class="form-group">
                                    <label>Mes Inicial</label>
                                    <div class="sim-chips-strip" role="radiogroup" aria-label="Mes inicial">
                                        ${monthShort.map((m, i) => `<button type="button" class="sim-chip${curMonth === i ? ' active' : ''}" data-sub-month="${i}">${m}</button>`).join('')}
                                    </div>
                                    <select class="edit-sub-month-select hidden" aria-hidden="true" tabindex="-1">
                                        ${monthShort.map((m, i) => `<option value="${i}" ${curMonth === i ? 'selected' : ''}>${m}</option>`).join('')}
                                    </select>
                                </div>

                                <div class="pe-sub-acc-foot">
                                    <div class="pe-sub-fixed-wrap">
                                        <label class="switch" style="margin:0;">
                                            <input type="checkbox" class="edit-sub-fixed-check" ${sub.isFixed ? 'checked' : ''}>
                                            <span class="slider"></span>
                                        </label>
                                        <span style="color:${subFixColor};">${subFixLabel}</span>
                                    </div>
                                    <button type="button" class="pe-sub-del-btn" data-lumen-cmd="deleteSubcategory" data-lumen-args="${escSubAttr(JSON.stringify([catName, sub.name, type]))}">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                                        <span>Eliminar</span>
                                    </button>
                                </div>
                            </div>
                        </details>
                    `;
                }).join('');

                if (!subListEl.dataset.peSubChipsBound) {
                    subListEl.dataset.peSubChipsBound = '1';
                    const refreshSubSummary = (accEl) => {
                        if (!accEl) return;
                        const nm = (accEl.querySelector('.edit-sub-name-input')?.value || '').trim() || 'Subcategoría';
                        const limVal = parseMoneyInput(accEl.querySelector('.edit-sub-limit-input')?.value);
                        const fVal = accEl.querySelector('.edit-sub-freq-select')?.value || 'monthly';
                        const mVal = parseInt(accEl.querySelector('.edit-sub-month-select')?.value, 10) || 0;
                        const isFx = !!accEl.querySelector('.edit-sub-fixed-check')?.checked;
                        const fxLbl = (accEl.querySelector('.pe-sub-fixed-wrap > span')?.textContent || 'Fijo').trim();
                        const nameEl = accEl.querySelector('.pe-sub-sum-name');
                        const metaEl = accEl.querySelector('.pe-sub-sum-meta');
                        if (nameEl) nameEl.textContent = nm;
                        if (metaEl) {
                            const fTxt = freqMap[fVal] || 'Mensual';
                            const mTxt = monthShort[mVal] || 'Ene';
                            const lTxt = limVal > 0 ? formatCompact(limVal) : 'Sin tope';
                            metaEl.textContent = `${fTxt} · ${mTxt} · ${lTxt}${isFx ? ` · ${fxLbl}` : ''}`;
                        }
                    };

                    subListEl.addEventListener('click', (ev) => {
                        const freqBtn = ev.target.closest('[data-sub-freq]');
                        if (freqBtn) {
                            const accEl = freqBtn.closest('.pe-sub-acc');
                            const val = freqBtn.getAttribute('data-sub-freq') || 'monthly';
                            const sel = accEl?.querySelector('.edit-sub-freq-select');
                            if (sel) sel.value = val;
                            freqBtn.parentElement?.querySelectorAll('[data-sub-freq]').forEach(b => b.classList.toggle('active', b === freqBtn));
                            hasUnsavedChanges = true;
                            refreshSubSummary(accEl);
                            return;
                        }
                        const monthBtn = ev.target.closest('[data-sub-month]');
                        if (monthBtn) {
                            const accEl = monthBtn.closest('.pe-sub-acc');
                            const val = monthBtn.getAttribute('data-sub-month') || '0';
                            const sel = accEl?.querySelector('.edit-sub-month-select');
                            if (sel) sel.value = val;
                            monthBtn.parentElement?.querySelectorAll('[data-sub-month]').forEach(b => b.classList.toggle('active', b === monthBtn));
                            hasUnsavedChanges = true;
                            refreshSubSummary(accEl);
                        }
                    });

                    subListEl.addEventListener('input', (ev) => {
                        const accEl = ev.target.closest?.('.pe-sub-acc');
                        if (accEl) refreshSubSummary(accEl);
                    });
                    subListEl.addEventListener('change', (ev) => {
                        const accEl = ev.target.closest?.('.pe-sub-acc');
                        if (accEl) refreshSubSummary(accEl);
                    });
                }
            } else {
                subListEl.innerHTML = '<small style="color:var(--text-muted); font-size:0.7188rem; display:block; padding:4px 0;">No hay subcategorías creadas.</small>';
            }
        }
    }

    const currYear = currentDate.getFullYear();
    const nextYear = currYear + 1;
    let selectedEditYear = Math.max(currYear, Math.min(nextYear, viewDate.getFullYear()));

    let yearBar = document.getElementById('cat-budget-year-bar');
    if (!yearBar) {
        yearBar = document.createElement('div');
        yearBar.id = 'cat-budget-year-bar';
        yearBar.style.cssText = 'margin-bottom:10px;';
        const genBox = document.getElementById('cat-general-limit-box');
        if (genBox && genBox.parentElement) {
            genBox.parentElement.insertBefore(yearBar, genBox);
        }
    }

    const shortMonths = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    gridEl.innerHTML = shortMonths.map((mName, idx) => `
        <div class="form-group" style="margin-bottom:6px;">
            <label style="font-size:0.6562rem;">${mName}</label>
            <input type="text" inputmode="decimal" id="b-m-${idx}" class="money-input" placeholder="0" style="padding:6px 8px; font-size:max(16px, 1rem) !important; min-height:38px !important;">
        </div>`).join('');

    const loadBudgetInputsForYear = (yr) => {
        selectedEditYear = yr;
        yearBar.dataset.selectedYear = String(yr);
        yearBar.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                <span style="font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.3px; color:var(--text-muted);">Año del presupuesto</span>
                <small style="font-size:0.625rem; color:var(--text-muted);">Máx. 1 año a futuro</small>
            </div>
            <div class="segmented-control" style="margin-bottom:0;">
                <button type="button" class="segmented-btn ${yr === currYear ? 'active' : ''}" data-cfg-yr="${currYear}" style="font-size:0.7188rem; padding:7px;">Actual (${currYear})</button>
                <button type="button" class="segmented-btn ${yr === nextYear ? 'active' : ''}" data-cfg-yr="${nextYear}" style="font-size:0.7188rem; padding:7px;">Siguiente (${nextYear})</button>
            </div>
        `;
        yearBar.querySelectorAll('[data-cfg-yr]').forEach(btn => {
            btn.addEventListener('click', () => loadBudgetInputsForYear(parseInt(btn.getAttribute('data-cfg-yr'), 10)));
        });

        const yearBudget = typeof resolveCategoryYearBudget === 'function'
            ? resolveCategoryYearBudget(catName, yr)
            : financeData.categoryBudgets[catName];
        const switchEl = document.getElementById('cat-is-monthly-check');
        const generalInput = document.getElementById('cat-general-limit-input');

        if (typeof yearBudget === 'object' && yearBudget !== null && yearBudget.isMonthly) {
            if (switchEl) switchEl.checked = true;
            document.getElementById('cat-general-limit-box')?.classList.add('hidden');
            gridEl.classList.remove('hidden');
            for (let i = 0; i < 12; i++) {
                const val = yearBudget.months ? (yearBudget.months[i] || 0) : 0;
                document.getElementById(`b-m-${i}`).value = val > 0 ? formatNumberInput(val) : '';
            }
            if (generalInput) generalInput.value = yearBudget.general > 0 ? formatNumberInput(yearBudget.general) : '';
        } else {
            if (switchEl) switchEl.checked = false;
            document.getElementById('cat-general-limit-box')?.classList.remove('hidden');
            gridEl.classList.add('hidden');
            const genVal = typeof yearBudget === 'number' ? yearBudget : (yearBudget ? yearBudget.general : 0);
            if (generalInput) generalInput.value = genVal > 0 ? formatNumberInput(genVal) : '';
            for (let i = 0; i < 12; i++) {
                const inputM = document.getElementById(`b-m-${i}`);
                if (inputM) inputM.value = genVal > 0 ? formatNumberInput(genVal) : '';
            }
        }
    };

    loadBudgetInputsForYear(selectedEditYear);

    let medianSlot = document.getElementById('cat-median-hint-slot');
    if (!medianSlot && yearBar && yearBar.parentElement) {
        medianSlot = document.createElement('div');
        medianSlot.id = 'cat-median-hint-slot';
        yearBar.insertAdjacentElement('afterend', medianSlot);
    }
    window.syncCategoryEditModalByMode?.();
    if (medianSlot) {
        medianSlot.setAttribute('data-min-mode', 'expert');
        medianSlot.innerHTML = '';
        const allowCal = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_calibrator');
        if (allowCal && !window.LumenSecurity?.isVaultLocked?.() && typeof evaluateCategoryHistoricalMedian === 'function') {
            const medInfo = evaluateCategoryHistoricalMedian(catName, type, { monthId: getMonthId(viewDate) });
            if (medInfo && medInfo.status === 'ready' && medInfo.suggestedRounded > 0) {
                const escMed = window.escapeHtml || ((s) => String(s ?? ''));
                let lockedFloor = 0;
                if (type === 'expense' && catObj && typeof getCategoryBudgetStatus === 'function') {
                    const mIdxNow = viewDate.getMonth();
                    const stNow = getCategoryBudgetStatus(catObj, null, mIdxNow, selectedEditYear);
                    let subsSum = 0;
                    (catObj.subcategories || []).forEach(s => {
                        if (!s.isArchived) subsSum = round2(subsSum + round2(getCategoryBudgetStatus(catObj, s, mIdxNow, selectedEditYear).baseLimit || 0));
                    });
                    lockedFloor = round2((stNow.reservedSubs || 0) + subsSum);
                }
                const editableSuggested = type === 'expense'
                    ? Math.max(0, round2(medInfo.suggestedRounded - lockedFloor))
                    : medInfo.suggestedRounded;

                if (editableSuggested > 0) {
                    const monthsWord = medInfo.sampleMonthsCount === 1 ? 'mes' : 'meses';
                    medianSlot.innerHTML = `
                        <div class="cat-median-hint-pill">
                            <span>Mediana histórica (${medInfo.sampleMonthsCount} ${monthsWord}): <strong class="privacy-sensitive" style="color:var(--text-main);">${escMed(formatMoney(medInfo.suggestedRounded))}</strong></span>
                            <button type="button" class="cat-median-apply-btn">Usar tope</button>
                        </div>
                    `;
                    medianSlot.querySelector('.cat-median-apply-btn')?.addEventListener('click', () => {
                        const formattedVal = formatNumberInput(editableSuggested);
                        const genInp = document.getElementById('cat-general-limit-input');
                        const monthlySwitch = document.getElementById('cat-is-monthly-check');
                        if (genInp) {
                            genInp.value = formattedVal;
                            genInp.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                        if (monthlySwitch?.checked) {
                            const startIdx = selectedEditYear === currentDate.getFullYear() ? currentDate.getMonth() : 0;
                            for (let i = startIdx; i < 12; i++) {
                                const mInp = document.getElementById(`b-m-${i}`);
                                if (mInp) mInp.value = formattedVal;
                            }
                        }
                        hasUnsavedChanges = true;
                    });
                }
            }
        }
    }

    hasUnsavedChanges = false;
    modalEl.classList.remove('hidden');
};

document.getElementById('cat-is-monthly-check')?.addEventListener('change', (e) => {
    if (e.target.checked) {
        document.getElementById('cat-general-limit-box')?.classList.add('hidden');
        document.getElementById('cat-12months-grid')?.classList.remove('hidden');
    } else {
        document.getElementById('cat-general-limit-box')?.classList.remove('hidden');
        document.getElementById('cat-12months-grid')?.classList.add('hidden');
    }
});

document.getElementById('cat-months-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const oldCatName = document.getElementById('cat-months-target-name').value;
    const nameInputEl = document.getElementById('cat-edit-name-input');
    const newCatName = nameInputEl ? nameInputEl.value.trim() : oldCatName;
    const switchEl = document.getElementById('cat-is-monthly-check');
    const isMonthly = switchEl ? switchEl.checked : false;
    const rolloverEl = document.getElementById('cat-edit-rollover');
    const rollover = rolloverEl ? rolloverEl.value : 'none';
    const isFixedEl = document.getElementById('cat-edit-is-fixed');
    const isFixed = isFixedEl ? isFixedEl.checked : false;
    
    if (!newCatName) return;

    const catObj = financeData.categories[currentBudgetType].find(c => c.name === oldCatName);
    if (!catObj) return;

    if (oldCatName.toLowerCase() !== newCatName.toLowerCase() && financeData.categories[currentBudgetType].some(c => c !== catObj && c.name.toLowerCase() === newCatName.toLowerCase())) {
        alert('Ya existe otra categoría con ese nombre.');
        return;
    }

    if (currentBudgetType === 'expense') {
        const rawEditPct = String(document.getElementById('cat-edit-pct-income')?.value || '').trim().replace(',', '.');
        const parsedEditPct = parseFloat(rawEditPct);
        if (!isMonthly && Number.isFinite(parsedEditPct) && parsedEditPct > 0) {
            catObj.pctOfIncome = Math.min(100, round2(parsedEditPct));
        } else {
            delete catObj.pctOfIncome;
        }
    }

    if (oldCatName !== newCatName) {
        catObj.name = newCatName;
        financeData.transactions.forEach(t => {
            if (t.category === oldCatName && t.type === currentBudgetType) t.category = newCatName;
            if (currentBudgetType === 'expense' && t.refundCategory === oldCatName) t.refundCategory = newCatName;
        });
        financeData.subscriptions.forEach(sub => {
            if (sub.category === oldCatName) sub.category = newCatName;
        });
        (financeData.templates || []).forEach(tpl => {
            if (tpl.type === currentBudgetType && tpl.category === oldCatName) tpl.category = newCatName;
        });
        const oldBudget = financeData.categoryBudgets[oldCatName];
        if (oldBudget !== undefined) {
            financeData.categoryBudgets[newCatName] = oldBudget;
            delete financeData.categoryBudgets[oldCatName];
        }
    }
    
    const subListBoxes = document.querySelectorAll('#cat-edit-subcategories-list .glass-sub-box');
    subListBoxes.forEach(box => {
        const oldSubName = box.querySelector('.edit-sub-old-name').value;
        const newSubName = box.querySelector('.edit-sub-name-input').value.trim();
        const newSubLimit = parseMoneyInput(box.querySelector('.edit-sub-limit-input').value);
        const newSubFreq = box.querySelector('.edit-sub-freq-select').value;
        const newSubMonth = parseInt(box.querySelector('.edit-sub-month-select').value, 10) || 0;
        const newSubIsFixed = box.querySelector('.edit-sub-fixed-check').checked;

        if (newSubName && newSubName.toLowerCase() !== 'general') {
            const subObj = catObj.subcategories.find(s => s.name === oldSubName);
            const hasSubDup = catObj.subcategories.some(s => s !== subObj && s.name.toLowerCase() === newSubName.toLowerCase());
            if (subObj && !hasSubDup) {
                if (oldSubName !== newSubName) {
                    subObj.name = newSubName;
                    financeData.transactions.forEach(t => {
                        if (t.category === newCatName && t.type === currentBudgetType && t.subcategory === oldSubName) {
                            t.subcategory = newSubName;
                        }
                        if (currentBudgetType === 'expense' && t.refundCategory === newCatName && t.refundSubcategory === oldSubName) {
                            t.refundSubcategory = newSubName;
                        }
                    });
                    (financeData.subscriptions || []).forEach(sub => {
                        if (sub.category === newCatName && sub.subcategory === oldSubName) {
                            sub.subcategory = newSubName;
                        }
                    });
                    (financeData.templates || []).forEach(tpl => {
                        if (tpl.type === currentBudgetType && tpl.category === newCatName && tpl.subcategory === oldSubName) {
                            tpl.subcategory = newSubName;
                        }
                    });
                }
                const limitChanged = Math.abs(round2(subObj.limit || 0) - newSubLimit) > 0.01;
                const freqChanged = (subObj.frequency || 'monthly') !== newSubFreq || (subObj.startMonth || 0) !== newSubMonth;
                subObj.limit = newSubLimit;
                subObj.frequency = newSubFreq;
                subObj.startMonth = newSubMonth;
                subObj.isFixed = newSubIsFixed;
                if (subObj.isMonthly && (limitChanged || freqChanged)) {
                    subObj.isMonthly = false;
                    subObj.months = [];
                }
            }
        }
    });

    catObj.rollover = rollover;
    catObj.isFixed = isFixed;

    const currYear = currentDate.getFullYear();
    const nextYear = currYear + 1;
    const targetYr = parseInt(document.getElementById('cat-budget-year-bar')?.dataset.selectedYear || String(currYear), 10);

    let yearPayload;
    if (isMonthly) {
        const months = [];
        for (let i = 0; i < 12; i++) {
            const el = document.getElementById(`b-m-${i}`);
            months.push(el ? parseMoneyInput(el.value) : 0);
        }
        yearPayload = {
            isMonthly: true,
            general: parseMoneyInput(document.getElementById('cat-general-limit-input')?.value),
            months
        };
    } else {
        const genInput = document.getElementById('cat-general-limit-input');
        yearPayload = genInput ? parseMoneyInput(genInput.value) : 0;
    }

    const prevEntry = financeData.categoryBudgets[newCatName];
    const byYearMap = (typeof prevEntry === 'object' && prevEntry !== null && prevEntry.byYear)
        ? { ...prevEntry.byYear }
        : (prevEntry !== undefined ? { [currYear]: prevEntry, [nextYear]: prevEntry } : {});

    byYearMap[targetYr] = yearPayload;
    const currYearData = byYearMap[currYear] !== undefined ? byYearMap[currYear] : yearPayload;

    financeData.categoryBudgets[newCatName] = (typeof currYearData === 'object' && currYearData !== null)
        ? { byYear: byYearMap, isMonthly: !!currYearData.isMonthly, general: currYearData.general || 0, months: currYearData.months || [] }
        : { byYear: byYearMap, isMonthly: false, general: Number(currYearData) || 0 };
    
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;
    document.getElementById('cat-months-modal')?.classList.add('hidden');
    renderCategoryOptions(document.getElementById('type')?.value || 'expense');
    renderBudgetView();
    updateDashboard();
});

document.getElementById('tab-budget-expense')?.addEventListener('click', () => {
    currentBudgetType = 'expense';
    document.getElementById('tab-budget-expense')?.classList.add('active');
    document.getElementById('tab-budget-income')?.classList.remove('active');
    renderBudgetView();
    setTimeout(() => updateRolloverHint('new-cat-rollover', 'new-cat-rollover-hint', 'new-cat-rollover-title', 'new-cat-rollover-desc'), 50);
});
document.getElementById('tab-budget-income')?.addEventListener('click', () => {
    currentBudgetType = 'income';
    document.getElementById('tab-budget-income')?.classList.add('active');
    document.getElementById('tab-budget-expense')?.classList.remove('active');
    renderBudgetView();
    setTimeout(() => updateRolloverHint('new-cat-rollover', 'new-cat-rollover-hint', 'new-cat-rollover-title', 'new-cat-rollover-desc'), 50);
});

let pendingCatDeleteAction = null;

const showCategoryToast = (text, isError = true) => {
    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    toast.style.gap = '7px';
    if (isError) {
        toast.style.background = 'var(--negative)';
        toast.style.boxShadow = '0 8px 24px rgba(239, 68, 68, 0.35)';
    }
    toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>${text}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
};

const closeCategoryDeleteModal = () => {
    pendingCatDeleteAction = null;
    document.getElementById('category-delete-modal')?.classList.add('hidden');
};

const openCategoryDeleteModal = ({ title, bodyHtml, showSelect = false, options = [], confirmLabel = 'Eliminar', onConfirm }) => {
    const modal = document.getElementById('category-delete-modal');
    const titleEl = document.getElementById('cat-delete-modal-title');
    const bodyEl = document.getElementById('cat-delete-modal-body');
    const targetWrap = document.getElementById('cat-delete-target-wrap');
    const targetSelect = document.getElementById('cat-delete-target-select');
    const confirmBtn = document.getElementById('btn-confirm-cat-delete');

    if (!modal || !titleEl || !bodyEl || !confirmBtn) return;

    if (!modal.dataset.bound) {
        modal.dataset.bound = '1';
        document.getElementById('close-cat-delete-modal-btn')?.addEventListener('click', closeCategoryDeleteModal);
        document.getElementById('btn-cancel-cat-delete')?.addEventListener('click', closeCategoryDeleteModal);
        confirmBtn.addEventListener('click', () => {
            const action = pendingCatDeleteAction;
            const selectedTarget = targetSelect ? targetSelect.value : '';
            closeCategoryDeleteModal();
            if (typeof action === 'function') action(selectedTarget);
        });
    }

    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    confirmBtn.textContent = confirmLabel;

    if (showSelect && targetWrap && targetSelect) {
        const escOpt = window.escapeHtml || ((s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
        const escOptA = window.escapeAttr || escOpt;
        targetSelect.innerHTML = options.map(opt => `<option value="${escOptA(opt)}">${escOpt(opt)}</option>`).join('');
        targetWrap.classList.remove('hidden');
    } else if (targetWrap) {
        targetWrap.classList.add('hidden');
    }

    pendingCatDeleteAction = onConfirm;
    modal.classList.remove('hidden');
};

window.deleteCategory = (catName, type) => {
    const escHtml = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const linkedTxs = financeData.transactions.filter(t => t.type === type && t.category === catName);
    const linkedSubs = financeData.subscriptions.filter(s => s.category === catName);
    const hasLinks = linkedTxs.length > 0 || linkedSubs.length > 0;
    const otherCategories = (financeData.categories[type] || []).filter(c => c.name !== catName).map(c => c.name);

    if (hasLinks && otherCategories.length === 0) {
        showCategoryToast('No puedes eliminar la única categoría activa con historial');
        return;
    }

    const executeCategoryDelete = (exactTargetName) => {
        if (hasLinks && exactTargetName) {
            linkedTxs.forEach(t => {
                t.category = exactTargetName;
                t.subcategory = 'General';
            });
            linkedSubs.forEach(s => {
                s.category = exactTargetName;
                s.subcategory = 'General';
            });
        }
        if (type === 'expense') {
            financeData.transactions.forEach(t => {
                if (t.refundCategory === catName) {
                    if (exactTargetName) {
                        t.refundCategory = exactTargetName;
                        t.refundSubcategory = 'General';
                    } else {
                        t.refundCategory = '';
                        t.refundSubcategory = 'General';
                    }
                }
            });
        }
        (financeData.templates || []).forEach(tpl => {
            if (tpl.type === type && tpl.category === catName) {
                tpl.category = exactTargetName || '';
                tpl.subcategory = 'General';
            }
        });

        financeData.categories[type] = financeData.categories[type].filter(c => c.name !== catName);
        if (financeData.categoryBudgets[catName]) delete financeData.categoryBudgets[catName];

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        renderCategoryOptions(document.getElementById('type')?.value || 'expense');
        renderBudgetView();
        updateDashboard();
    };

    if (hasLinks) {
        openCategoryDeleteModal({
            title: 'Mover historial y eliminar',
            bodyHtml: `<p style="margin-bottom: 6px;">La categoría <strong style="color: var(--text-main);">${escHtml(catName)}</strong> tiene <strong style="color: var(--text-main);">${linkedTxs.length} movimientos</strong> y <strong style="color: var(--text-main);">${linkedSubs.length} pagos recurrentes</strong> vinculados.</p><p style="margin: 0;">Elige a qué categoría quieres transferir este historial para conservar tus estadísticas:</p>`,
            showSelect: true,
            options: otherCategories,
            confirmLabel: 'Mover y eliminar',
            onConfirm: executeCategoryDelete
        });
    } else {
        openCategoryDeleteModal({
            title: 'Eliminar categoría',
            bodyHtml: `<p style="margin: 0;">¿Confirmas que deseas eliminar la categoría <strong style="color: var(--text-main);">${escHtml(catName)}</strong> y todas sus subcategorías? Esta acción no se puede deshacer.</p>`,
            showSelect: false,
            confirmLabel: 'Eliminar',
            onConfirm: () => executeCategoryDelete(null)
        });
    }
};

window.addSubcategory = (catName, type, subName, limitVal, isFixed = false, frequency = 'monthly', startMonth = 0, recOptions = null) => {
    const cleanName = String(subName || '').trim();
    let limit = parseMoneyInput(limitVal);
    if (!cleanName) return false;

    const cat = financeData.categories[type]?.find(c => c.name === catName);
    if (!cat) return false;
    if (!Array.isArray(cat.subcategories)) cat.subcategories = [];

    if (cat.subcategories.some(s => s.name.toLowerCase() === cleanName.toLowerCase())) {
        showCategoryToast('La subcategoría ya existe');
        return false;
    }

    const wantsRec = !!(type === 'expense' && recOptions && recOptions.enabled);
    let targetRec = null;

    if (wantsRec) {
        if (recOptions.existingId && recOptions.existingId !== 'new') {
            targetRec = (financeData.subscriptions || []).find(s => String(s.id) === String(recOptions.existingId)) || null;
        }
        if (!targetRec && limit <= 0) {
            showCategoryToast('Ingresa un límite mayor a $ 0 para crear el pago recurrente');
            return false;
        }
        if (targetRec && limit <= 0) {
            limit = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(targetRec) : round2(targetRec.amount);
        }
    }

    cat.subcategories.push({
        name: cleanName,
        icon: typeof inferCategoryIcon === 'function' ? inferCategoryIcon(cleanName, type) : 'layers',
        limit,
        isArchived: false,
        isFixed: wantsRec ? true : !!isFixed,
        frequency,
        startMonth,
        rollover: 'none',
        isMonthly: false,
        months: []
    });

    if (wantsRec) {
        const recAccount = recOptions.accountId || getDefaultAccountId(false);
        const recDate = recOptions.nextBillingDate || currentDate.toLocaleDateString('en-CA');
        const recProrate = recOptions.prorateMode || 'monthly';

        if (targetRec) {
            targetRec.category = catName;
            targetRec.subcategory = cleanName;
            targetRec.accountId = recAccount;
            targetRec.nextBillingDate = recDate;
            targetRec.prorateMode = recProrate;
            targetRec.reserveInBudget = true;
            targetRec.status = 'active';
            if (limit > 0 && (!targetRec.currency || targetRec.currency === 'COP')) {
                targetRec.amount = limit;
            }
        } else {
            targetRec = {
                id: 'Sub_' + Date.now(),
                name: cleanName,
                amount: limit,
                currency: 'COP',
                cycle: frequency || 'monthly',
                nextBillingDate: recDate,
                accountId: recAccount,
                category: catName,
                subcategory: cleanName,
                reserveInBudget: true,
                prorateMode: recProrate,
                reminderDays: 3,
                status: 'active',
                lastPaidMonthId: ''
            };
            financeData.subscriptions.push(targetRec);
        }

        if (targetRec && typeof syncRecurringToBudgetSubcat === 'function') {
            syncRecurringToBudgetSubcat(targetRec, { createSubcatIfMissing: false });
        }
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    renderCategoryOptions(document.getElementById('type')?.value || 'expense');
    renderBudgetView();
    if (wantsRec) {
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        updateDashboard();
    }
    return true;
};

window.deleteSubcategory = (catName, subName, type) => {
    const escHtml = (s) => String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
    const linkedTxs = financeData.transactions.filter(t => t.type === type && t.category === catName && t.subcategory === subName);
    const linkedSubs = (financeData.subscriptions || []).filter(s => s.category === catName && s.subcategory === subName);

    const executeSubcategoryDelete = () => {
        const recMode = document.getElementById('subcat-del-rec-mode')?.value || 'delete_rec';
        const reassignCat = document.getElementById('subcat-del-rec-cat')?.value || catName;

        if (linkedTxs.length > 0) {
            linkedTxs.forEach(t => { t.subcategory = 'General'; });
        }
        if (type === 'expense') {
            financeData.transactions.forEach(t => {
                if (t.refundCategory === catName && t.refundSubcategory === subName) {
                    t.refundSubcategory = 'General';
                }
            });
        }
        (financeData.templates || []).forEach(tpl => {
            if (tpl.type === type && tpl.category === catName && tpl.subcategory === subName) {
                tpl.subcategory = 'General';
            }
        });
        if (linkedSubs.length > 0) {
            linkedSubs.forEach(s => {
                if (recMode === 'keep_reassign') {
                    s.category = reassignCat;
                    s.subcategory = 'General';
                    s.reserveInBudget = false;
                } else if (typeof unlinkOrDeleteRecurring === 'function') {
                    unlinkOrDeleteRecurring(s, 'budget');
                } else {
                    financeData.subscriptions = (financeData.subscriptions || []).filter(x => String(x.id) !== String(s.id));
                }
            });
        }
        const cat = financeData.categories[type].find(c => c.name === catName);
        if (cat) {
            cat.subcategories = cat.subcategories.filter(s => s.name !== subName);
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            hasUnsavedChanges = false;
            renderCategoryOptions(document.getElementById('type')?.value || 'expense');
            renderBudgetView();
            if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
            updateDashboard();
        }
    };

    if (linkedSubs.length > 0) {
        const availCats = (financeData.categories[type] || []).filter(c => !c.isArchived).map(c => c.name);
        const catOptsHtml = availCats.map(cn =>
            `<option value="${escHtml(cn)}" ${cn === catName ? 'selected' : ''}>${escHtml(cleanCatName(cn))} (General)</option>`
        ).join('');

        openCategoryDeleteModal({
            title: 'Eliminar subcategoría',
            bodyHtml: `
                <p style="margin-bottom:8px;">Esta subcategoría tiene <strong style="color:var(--text-main);">${linkedTxs.length} movimientos</strong> y <strong style="color:var(--text-main);">${linkedSubs.length} recurrente${linkedSubs.length !== 1 ? 's' : ''}</strong> asociado${linkedSubs.length !== 1 ? 's' : ''}.</p>
                <div class="form-group" style="margin-bottom:8px;">
                    <label style="font-size:0.6562rem;">¿Qué hacer con el recurrente vinculado?</label>
                    <select id="subcat-del-rec-mode" style="font-size:max(16px, 1rem) !important; min-height:38px; padding:6px 8px;">
                        <option value="delete_rec" selected>Eliminar también de Recurrentes</option>
                        <option value="keep_reassign">Conservarlo y reasignarlo a otra categoría</option>
                    </select>
                </div>
                <div id="subcat-del-rec-cat-wrap" class="form-group hidden" style="margin-bottom:4px;">
                    <label style="font-size:0.6562rem;">Categoría destino para el recurrente</label>
                    <select id="subcat-del-rec-cat" style="font-size:max(16px, 1rem) !important; min-height:38px; padding:6px 8px;">${catOptsHtml}</select>
                </div>
            `,
            showSelect: false,
            confirmLabel: 'Confirmar',
            onConfirm: executeSubcategoryDelete
        });
        document.getElementById('subcat-del-rec-mode')?.addEventListener('change', (ev) => {
            document.getElementById('subcat-del-rec-cat-wrap')?.classList.toggle('hidden', ev.target.value !== 'keep_reassign');
        });
    } else if (linkedTxs.length > 0) {
        openCategoryDeleteModal({
            title: 'Eliminar subcategoría',
            bodyHtml: `<p style="margin-bottom: 6px;">Esta subcategoría tiene <strong style="color: var(--text-main);">${linkedTxs.length} movimientos</strong> registrados.</p><p style="margin: 0;">Si la eliminas, pasarán a <strong style="color: var(--text-main);">${escHtml(catName)} (General)</strong>. ¿Deseas continuar?</p>`,
            showSelect: false,
            confirmLabel: 'Continuar',
            onConfirm: executeSubcategoryDelete
        });
    } else {
        openCategoryDeleteModal({
            title: 'Eliminar subcategoría',
            bodyHtml: `<p style="margin: 0;">¿Confirmas que deseas eliminar la subcategoría <strong style="color: var(--text-main);">${escHtml(subName)}</strong>?</p>`,
            showSelect: false,
            confirmLabel: 'Eliminar',
            onConfirm: executeSubcategoryDelete
        });
    }
};

const LUMEN_SELECTABLE_ICONS = Object.freeze([
    'utensils', 'home', 'car', 'shopping-bag', 'film', 'stethoscope', 'briefcase', 'piggy',
    'target', 'wallet', 'bank', 'card', 'coins', 'receipt', 'calendar', 'repeat',
    'trending-up', 'shield', 'laptop', 'diamond', 'heart-pulse', 'scale', 'file-text', 'layers'
]);

window.LUMEN_SELECTABLE_ICONS = LUMEN_SELECTABLE_ICONS;

window.mountLumenIconPicker = (containerId, hiddenInputId, initialIcon = '', onPick = null) => {
    const grid = document.getElementById(containerId);
    const hidden = document.getElementById(hiddenInputId);
    if (!grid) return;

    const cleanInitial = LUMEN_SELECTABLE_ICONS.includes(initialIcon) ? initialIcon : '';
    if (hidden) hidden.value = cleanInitial;

    const escA = window.escapeAttr || ((s) => String(s ?? ''));
    grid.innerHTML = LUMEN_SELECTABLE_ICONS.map((ic) => {
        const isSel = ic === cleanInitial;
        return `<button type="button" class="lumen-icon-pick-btn${isSel ? ' active' : ''}" data-pick-icon="${escA(ic)}" role="radio" aria-checked="${isSel ? 'true' : 'false'}" title="${escA(ic)}" aria-label="Ícono ${escA(ic)}">${typeof renderIcon === 'function' ? renderIcon(ic, 16) : ''}</button>`;
    }).join('');

    if (grid.dataset.iconPickBound !== '1') {
        grid.dataset.iconPickBound = '1';
        grid.addEventListener('click', (ev) => {
            const btn = ev.target.closest('[data-pick-icon]');
            if (!btn) return;
            const chosen = btn.getAttribute('data-pick-icon') || '';
            const wasActive = btn.classList.contains('active');
            const nextVal = (wasActive && !onPick) ? '' : chosen;
            if (hidden) hidden.value = nextVal;
            grid.querySelectorAll('[data-pick-icon]').forEach((b) => {
                const act = b.getAttribute('data-pick-icon') === nextVal;
                b.classList.toggle('active', act);
                b.setAttribute('aria-checked', act ? 'true' : 'false');
            });
            if (typeof onPick === 'function') onPick(nextVal);
        });
    }
};

window.mountLumenIconPicker('new-cat-icon-picker', 'new-cat-icon', '');

document.getElementById('add-category-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('new-cat-name').value.trim();
    const limitInput = parseMoneyInput(document.getElementById('new-cat-limit').value);
    const iconInput = String(document.getElementById('new-cat-icon')?.value || '').trim();
    const rawPctStr = String(document.getElementById('new-cat-pct-income')?.value || '').trim().replace(',', '.');
    const pctInput = (currentBudgetType === 'expense' && Number.isFinite(parseFloat(rawPctStr)) && parseFloat(rawPctStr) > 0)
        ? Math.min(100, round2(parseFloat(rawPctStr)))
        : 0;
    const rolloverEl = document.getElementById('new-cat-rollover');
    const rollover = rolloverEl ? rolloverEl.value : 'none';
    const isFixed = !!document.getElementById('new-cat-is-fixed')?.checked;
    if (!nameInput) return;

    if (financeData.categories[currentBudgetType].some(c => c.name.toLowerCase() === nameInput.toLowerCase())) {
        alert('Ya existe una categoría con ese nombre.');
        return;
    }

    financeData.categories[currentBudgetType].push({
        name: nameInput,
        ...(iconInput ? { icon: iconInput } : {}),
        isFixed,
        rollover,
        ...(pctInput > 0 ? { pctOfIncome: pctInput } : {}),
        subcategories: []
    });
    if (limitInput > 0 && pctInput <= 0) financeData.categoryBudgets[nameInput] = limitInput;

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('add-category-form').reset();
    window.mountLumenIconPicker?.('new-cat-icon-picker', 'new-cat-icon', '');
    document.getElementById('new-cat-rollover-hint')?.classList.add('hidden');
    const prevEl = document.getElementById('new-cat-pct-preview');
    if (prevEl) prevEl.textContent = 'Si ingresas un %, el tope se ajustará cada mes según tus ingresos.';
    e.target.closest('details')?.removeAttribute('open');
    hasUnsavedChanges = false;
    renderCategoryOptions(document.getElementById('type')?.value || 'expense');
    renderBudgetView();
});

// ============================================================
// FASE 3: ESCALAS DE PRESUPUESTO, META DE AHORRO Y REORGANIZACIÓN
// ============================================================
(() => {
    const getActiveBudgetScale = () => {
        const allow = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_scales_annual');
        if (!allow) return 'monthly';
        const raw = financeData?.preferences?.budgetDisplayScale || 'monthly';
        return ['monthly', 'daily', 'weekly', 'annual'].includes(raw) ? raw : 'monthly';
    };

    window.setBudgetDisplayScale = (scaleKey) => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const next = ['monthly', 'daily', 'weekly', 'annual'].includes(scaleKey) ? scaleKey : 'monthly';
        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.budgetDisplayScale = next;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        renderBudgetView();
    };

    const renderSavingsGoalBanner = (viewMonthId) => {
        const box = document.getElementById('budget-savings-goal-card');
        if (!box) return;
        if (window.LumenSecurity?.isVaultLocked?.() || currentBudgetType !== 'expense' || typeof evaluateMonthlySavingsGoal !== 'function') {
            box.classList.add('hidden');
            return;
        }
        box.classList.remove('hidden');
        const info = evaluateMonthlySavingsGoal(viewMonthId);
        if (!info.configured) {
            box.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:10px;">
                    <div style="min-width:0; flex:1;">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main);">Meta de ahorro del mes</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">Fija un objetivo en pesos o % de tus ingresos para medir tu avance real</small>
                    </div>
                    <button type="button" class="mini-action-btn" data-lumen-cmd="openSavingsGoalModal" data-lumen-args="[]" style="padding:5px 10px; font-size:0.6875rem; color:var(--accent); font-weight:800; flex-shrink:0;">Configurar</button>
                </div>
            `;
            return;
        }

        const pctBadge = info.pctGoal > 0 ? ` · ${String(info.pctGoal).replace('.', ',')}% ing.` : '';
        const barColor = info.rawPct >= 100 ? 'var(--sem-income)' : 'var(--accent)';
        const statusSub = info.remaining <= 0
            ? `¡Meta alcanzada! (${info.rawPct}% cumplido)`
            : `Faltan <b class="privacy-sensitive">${formatMoneyHtml(info.remaining)}</b> para llegar a tu meta (${info.rawPct}%)`;

        box.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:7px;">
                <div style="min-width:0; flex:1;">
                    <span style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.35px; color:var(--text-muted);">Meta de ahorro${pctBadge}</span>
                    <strong class="privacy-sensitive" style="font-size:0.9375rem; font-weight:800; color:var(--text-main);">${formatMoneyHtml(info.achieved)} <small style="font-size:0.7188rem; font-weight:600; color:var(--text-muted);">de ${formatMoneyHtml(info.targetAmount)}</small></strong>
                </div>
                <button type="button" class="mini-action-btn" data-lumen-cmd="openSavingsGoalModal" data-lumen-args="[]" style="padding:4px 9px; font-size:0.6875rem; flex-shrink:0;">Editar</button>
            </div>
            <div style="height:6px; width:100%; border-radius:999px; background:var(--surface-subtle); overflow:hidden; margin-bottom:6px;">
                <div style="height:100%; width:${info.pct}%; background:${barColor}; border-radius:999px;"></div>
            </div>
            <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">${statusSub}</small>
        `;
    };

    window.openSavingsGoalModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        let modalEl = document.getElementById('budget-savings-goal-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'budget-savings-goal-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.style.cssText = 'z-index: 2665; align-items:center; justify-content:center; padding:16px;';
            modalEl.innerHTML = `
                <div class="modal-content" style="width:100%; max-width:400px; border-radius:24px; padding:20px 18px; background:var(--modal-bg); border:1px solid var(--border-color);">
                    <div class="modal-header" style="margin-bottom:10px;">
                        <div>
                            <h3 style="margin:0; font-size:1.0312rem; font-weight:800;">Meta de Ahorro Mensual</h3>
                            <small style="font-size:0.6875rem; color:var(--text-muted);">Se compara contra tu ahorro en bolsillos o flujo neto del mes</small>
                        </div>
                        <button type="button" id="close-savings-goal-modal-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                    <form id="savings-goal-config-form" class="data-form">
                        <div class="form-group">
                            <label for="savings-goal-fixed-input">Meta fija en pesos ($ / mes)</label>
                            <input type="text" id="savings-goal-fixed-input" class="money-input" inputmode="decimal" placeholder="Ej. 500.000">
                        </div>
                        <div class="form-group" data-min-mode="intermediate">
                            <label for="savings-goal-pct-input">O definir como % de tus ingresos mensuales</label>
                            <input type="text" id="savings-goal-pct-input" data-no-lumen-calc="1" inputmode="decimal" maxlength="5" placeholder="Ej. 20">
                            <small id="savings-goal-pct-hint" style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:4px;"></small>
                        </div>
                        <div style="display:grid; grid-template-columns:1fr 1.35fr; gap:8px; margin-top:10px;">
                            <button type="button" id="btn-clear-savings-goal" class="btn btn-secondary" style="min-height:40px; font-size:0.75rem;">Quitar meta</button>
                            <button type="submit" class="btn btn-primary" style="min-height:40px; font-size:0.75rem;">Guardar meta</button>
                        </div>
                    </form>
                </div>
            `;
            document.body.appendChild(modalEl);
            modalEl.querySelector('#close-savings-goal-modal-btn')?.addEventListener('click', () => modalEl.classList.add('hidden'));
            modalEl.addEventListener('click', (ev) => { if (ev.target === modalEl) modalEl.classList.add('hidden'); });

            modalEl.querySelector('#btn-clear-savings-goal')?.addEventListener('click', () => {
                if (!financeData.preferences) financeData.preferences = {};
                financeData.preferences.monthlySavingsGoal = 0;
                financeData.preferences.monthlySavingsGoalPct = 0;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                modalEl.classList.add('hidden');
                renderBudgetView();
                updateDashboard();
            });

            modalEl.querySelector('#savings-goal-config-form')?.addEventListener('submit', (ev) => {
                ev.preventDefault();
                const fixedVal = Math.max(0, parseMoneyInput(modalEl.querySelector('#savings-goal-fixed-input')?.value));
                const rawPct = String(modalEl.querySelector('#savings-goal-pct-input')?.value || '').trim().replace(',', '.');
                const pctVal = Number.isFinite(parseFloat(rawPct)) && parseFloat(rawPct) > 0 ? Math.min(90, round2(parseFloat(rawPct))) : 0;
                if (!financeData.preferences) financeData.preferences = {};
                financeData.preferences.monthlySavingsGoal = pctVal > 0 ? 0 : fixedVal;
                financeData.preferences.monthlySavingsGoalPct = pctVal;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                modalEl.classList.add('hidden');
                renderBudgetView();
                updateDashboard();
                window.showLumenToast?.('Meta de ahorro actualizada', 'success');
            });
        }

        const prefs = financeData?.preferences || {};
        const fixInp = modalEl.querySelector('#savings-goal-fixed-input');
        const pctInp = modalEl.querySelector('#savings-goal-pct-input');
        const hintEl = modalEl.querySelector('#savings-goal-pct-hint');
        const refInc = typeof getReferenceMonthlyIncomeForBudget === 'function'
            ? getReferenceMonthlyIncomeForBudget(viewDate.getFullYear(), viewDate.getMonth())
            : 0;
        if (fixInp) fixInp.value = prefs.monthlySavingsGoal > 0 ? formatNumberInput(prefs.monthlySavingsGoal) : '';
        if (pctInp) pctInp.value = prefs.monthlySavingsGoalPct > 0 ? String(prefs.monthlySavingsGoalPct).replace('.', ',') : '';
        if (hintEl) {
            hintEl.textContent = refInc > 0
                ? `Si usas %, tiene prioridad sobre el valor fijo (ingreso ref. del mes: ${formatMoney(refInc)}).`
                : 'Si usas %, se calculará automáticamente sobre los ingresos del mes.';
        }
        modalEl.classList.remove('hidden');
    };

    const computeCategoryStatsForScale = (catObj, scale, vYr, mIdx, viewMonthId, daysInM, deductPending) => {
        const isInc = currentBudgetType === 'income';
        const notExcl = (t) => !(typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t));
        const resMonth = (t) => (t.type === 'income' && !t.isRefund && typeof getTxBudgetMonthId === 'function')
            ? getTxBudgetMonthId(t)
            : getTxMonthId(t);

        if (scale === 'annual') {
            let annLim = 0;
            for (let m = 0; m < 12; m++) {
                annLim = round2(annLim + getCategoryLimitForMonth(catObj, m, vYr));
            }
            let rawAmt = 0;
            let refAmt = 0;
            const yrPrefix = `${vYr}-`;
            (financeData.transactions || []).forEach((t) => {
                if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || !notExcl(t)) return;
                if (!deductPending && !isTxClosed(t)) return;
                const mStr = resMonth(t);
                if (!String(mStr || '').startsWith(yrPrefix)) return;
                const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount || 0) : round2(t.amount || 0);
                if (t.type === currentBudgetType && t.category === catObj.name) {
                    if (isInc && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_'))) return;
                    if (isInc && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return;
                    if (!isInc && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return;
                    rawAmt = round2(rawAmt + val);
                } else if (!isInc && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name) {
                    refAmt = round2(refAmt + val);
                }
            });
            return { limit: annLim, spent: Math.max(0, round2(rawAmt - refAmt)) };
        }

        const factor = scale === 'daily' ? (1 / daysInM) : (scale === 'weekly' ? (7 / daysInM) : 1);
        const mLim = getCategoryLimitForMonth(catObj, mIdx, vYr);
        let mRaw = 0;
        let mRef = 0;
        (financeData.transactions || []).forEach((t) => {
            if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || !notExcl(t)) return;
            if (!deductPending && !isTxClosed(t)) return;
            if (resMonth(t) !== viewMonthId) return;
            const val = t.status === 'pending' ? round2(t.budgetedAmount || t.amount || 0) : round2(t.amount || 0);
            if (t.type === currentBudgetType && t.category === catObj.name) {
                if (isInc && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_'))) return;
                if (isInc && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return;
                if (!isInc && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return;
                mRaw = round2(mRaw + val);
            } else if (!isInc && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name) {
                mRef = round2(mRef + val);
            }
        });
        const netM = Math.max(0, round2(mRaw - mRef));
        return { limit: round2(mLim * factor), spent: round2(netM * factor) };
    };

    window._syncBudgetPhase3Overlay = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const viewMonthId = getMonthId(viewDate);
        renderSavingsGoalBanner(viewMonthId);

        const scaleBar = document.getElementById('budget-scale-switcher-bar');
        const activeScale = getActiveBudgetScale();
        if (scaleBar) {
            scaleBar.querySelectorAll('[data-bud-scale]').forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-bud-scale') === activeScale);
            });
        }

        const listContainer = document.getElementById('budget-categories-list');
        if (!listContainer) return;

        // Pintar insignia de "% ing." en tarjetas de categoría que usen presupuesto porcentual
        listContainer.querySelectorAll('article.budget-cat-card').forEach((cardEl) => {
            const cfgBtn = cardEl.querySelector('[data-lumen-cmd="openMonthlyBudgetConfig"]');
            if (!cfgBtn) return;
            let args = null;
            try { args = JSON.parse(cfgBtn.getAttribute('data-lumen-args') || '[]'); } catch (_) { args = null; }
            const catName = Array.isArray(args) ? args[0] : '';
            const catObj = (financeData.categories?.[currentBudgetType] || []).find((c) => c && c.name === catName);
            const titleRow = cardEl.querySelector('.budget-cat-title-row');
            if (titleRow && catObj) {
                titleRow.querySelector('.budget-cat-pct-inc-pill')?.remove();
                if (currentBudgetType === 'expense' && Number(catObj.pctOfIncome) > 0) {
                    const pill = document.createElement('span');
                    pill.className = 'widget-badge neutral budget-cat-pct-inc-pill';
                    pill.setAttribute('data-min-mode', 'intermediate');
                    pill.style.cssText = 'font-size:0.5938rem; padding:1px 6px;';
                    pill.textContent = `${String(catObj.pctOfIncome).replace('.', ',')}% ing.`;
                    titleRow.appendChild(pill);
                }
            }
        });

        if (activeScale === 'monthly') return;

        const [vYr, vMo] = viewMonthId.split('-').map(Number);
        const mIdx = (vMo || 1) - 1;
        const daysInM = new Date(vYr, vMo, 0).getDate() || 30;
        const agile = typeof getBudgetAgilePrefs === 'function' ? getBudgetAgilePrefs() : { deductPendingFromBudget: false, useGlobalMonthlyBudget: false, globalMonthlyAmount: 0 };
        const scaleUnit = activeScale === 'daily' ? '/día' : (activeScale === 'weekly' ? '/sem' : `/año ${vYr}`);
        const scaleAdj = activeScale === 'daily' ? 'diario' : (activeScale === 'weekly' ? 'semanal' : `anual ${vYr}`);

        let sumLim = 0;
        let sumSpent = 0;

        listContainer.querySelectorAll('article.budget-cat-card').forEach((cardEl) => {
            const cfgBtn = cardEl.querySelector('[data-lumen-cmd="openMonthlyBudgetConfig"]');
            if (!cfgBtn) return;
            let args = null;
            try { args = JSON.parse(cfgBtn.getAttribute('data-lumen-args') || '[]'); } catch (_) { args = null; }
            const catName = Array.isArray(args) ? args[0] : '';
            const catObj = (financeData.categories?.[currentBudgetType] || []).find((c) => c && c.name === catName);
            if (!catObj) return;

            const st = computeCategoryStatsForScale(catObj, activeScale, vYr, mIdx, viewMonthId, daysInM, agile.deductPendingFromBudget);
            if (!catObj.isArchived) {
                sumLim = round2(sumLim + st.limit);
                sumSpent = round2(sumSpent + st.spent);
            }

            const metaEl = cardEl.querySelector('.budget-cat-meta');
            const statusEl = cardEl.querySelector('.budget-cat-status');
            const fillEl = cardEl.querySelector('.budget-cat-bar-fill');
            if (metaEl) {
                metaEl.textContent = st.limit > 0
                    ? `${formatMoney(st.spent)} de ${formatMoney(st.limit)} ${scaleUnit}`
                    : `${formatMoney(st.spent)} ${scaleUnit} · Sin tope`;
            }
            if (statusEl) {
                if (st.limit > 0) {
                    const diff = round2(st.limit - st.spent);
                    if (currentBudgetType === 'expense') {
                        statusEl.innerHTML = diff >= 0
                            ? `Quedan <b>${formatMoneyHtml(diff)}</b>`
                            : `<span style="color:var(--sem-danger); font-weight:800;">Excedido ${formatMoneyHtml(Math.abs(diff))}</span>`;
                    } else {
                        statusEl.innerHTML = diff <= 0
                            ? `<span style="color:var(--sem-income); font-weight:800;">+${formatMoneyHtml(Math.abs(diff))} sobre meta</span>`
                            : `Faltan <b>${formatMoneyHtml(diff)}</b>`;
                    }
                }
            }
            if (fillEl && st.limit > 0) {
                const p = Math.min(100, Math.max(0, (st.spent / st.limit) * 100));
                fillEl.style.width = `${p.toFixed(1)}%`;
            }
        });

        const isGlobalOn = currentBudgetType === 'expense' && agile.useGlobalMonthlyBudget && agile.globalMonthlyAmount > 0;
        const factor = activeScale === 'daily' ? (1 / daysInM) : (activeScale === 'weekly' ? (7 / daysInM) : 12);
        const effLim = isGlobalOn ? round2(agile.globalMonthlyAmount * factor) : sumLim;
        const rem = round2(effLim - sumSpent);
        const rawPct = effLim > 0 ? Math.round((sumSpent / effLim) * 100) : 0;

        const kickerEl = document.getElementById('budget-hero-kicker');
        const availEl = document.getElementById('budget-hero-available');
        const actLbl = document.getElementById('budget-actual-label');
        const planLbl = document.getElementById('budget-planned-label');
        const actVal = document.getElementById('budget-total-actual');
        const planVal = document.getElementById('budget-total-planned');
        const pctNote = document.getElementById('budget-hero-pct-note');
        const progEl = document.getElementById('budget-global-progress');

        if (kickerEl) {
            kickerEl.textContent = currentBudgetType === 'expense'
                ? (effLim > 0 ? (rem >= 0 ? `Disponible ${scaleAdj}` : `Excedido (${scaleAdj})`) : `Gasto ${scaleAdj}`)
                : `Ingresos (${scaleAdj})`;
        }
        if (availEl) {
            const heroNum = effLim > 0 ? Math.abs(rem) : sumSpent;
            availEl.innerHTML = formatMoneyHtml(heroNum);
            availEl.style.color = (currentBudgetType === 'expense' && effLim > 0 && rem < 0) ? 'var(--sem-danger)' : 'var(--hero-ink)';
            if (typeof fitAmountTextSize === 'function') fitAmountTextSize(availEl, heroNum, 30, 19);
        }
        if (actLbl) actLbl.textContent = currentBudgetType === 'expense' ? `Gastado (${scaleUnit})` : `Recibido (${scaleUnit})`;
        if (planLbl) planLbl.textContent = currentBudgetType === 'expense' ? `Tope (${scaleUnit})` : `Meta (${scaleUnit})`;
        if (actVal) actVal.innerHTML = formatMoneyHtml(sumSpent);
        if (planVal) planVal.innerHTML = formatMoneyHtml(effLim);
        if (pctNote) pctNote.textContent = effLim > 0 ? `${rawPct}% ejecutado` : 'Sin tope definido';
        if (progEl) progEl.style.width = `${effLim > 0 ? Math.min(100, Math.max(0, rawPct)) : 0}%`;
    };

    // Previews en vivo para inputs de "% sobre ingresos"
    const bindPctPreview = (inpId, prevId) => {
        document.getElementById(inpId)?.addEventListener('input', (ev) => {
            const prev = document.getElementById(prevId);
            if (!prev) return;
            const val = parseFloat(String(ev.target.value || '').trim().replace(',', '.'));
            if (!Number.isFinite(val) || val <= 0) {
                prev.textContent = inpId.includes('edit')
                    ? 'Vacío = usa monto fijo en pesos.'
                    : 'Si ingresas un %, el tope se ajustará cada mes según tus ingresos.';
                return;
            }
            const clamped = Math.min(100, round2(val));
            const refInc = typeof getReferenceMonthlyIncomeForBudget === 'function'
                ? getReferenceMonthlyIncomeForBudget(viewDate.getFullYear(), viewDate.getMonth())
                : 0;
            prev.textContent = refInc > 0
                ? `≈ ${formatMoney(round2((refInc * clamped) / 100))} / mes (sobre ${formatMoney(refInc)})`
                : `${String(clamped).replace('.', ',')}% de los ingresos de cada mes`;
        });
    };
    bindPctPreview('new-cat-pct-income', 'new-cat-pct-preview');
    bindPctPreview('cat-edit-pct-income', 'cat-edit-pct-preview');

    // Hidratar % de ingresos y botón demote al abrir #cat-months-modal
    const catMonthsModal = document.getElementById('cat-months-modal');
    if (catMonthsModal && !catMonthsModal.dataset.phase3Obs) {
        catMonthsModal.dataset.phase3Obs = '1';
        new MutationObserver(() => {
            if (catMonthsModal.classList.contains('hidden')) return;
            const catName = document.getElementById('cat-months-target-name')?.value || '';
            const catObj = (financeData.categories?.[currentBudgetType] || []).find((c) => c && c.name === catName);
            const pctGrp = document.getElementById('cat-edit-pct-income-group');
            const pctInp = document.getElementById('cat-edit-pct-income');
            if (pctGrp) pctGrp.classList.toggle('hidden', currentBudgetType !== 'expense');
            if (pctInp) {
                pctInp.value = (currentBudgetType === 'expense' && Number(catObj?.pctOfIncome) > 0)
                    ? String(catObj.pctOfIncome).replace('.', ',')
                    : '';
                pctInp.dispatchEvent(new Event('input'));
            }
            const demoteBox = document.getElementById('cat-demote-reorg-box');
            const otherCount = (financeData.categories?.[currentBudgetType] || []).filter((c) => c && c.name !== catName && !c.isArchived).length;
            if (demoteBox) demoteBox.classList.toggle('hidden', otherCount === 0);
        }).observe(catMonthsModal, { attributes: true, attributeFilter: ['class'] });
    }

    // Selector Bento reutilizable para elegir categoría destino (Mover subcat o Convertir cat -> subcat)
    const openCategoryTargetPicker = ({ title, subtitle, excludeCatName, type, onPick }) => {
        const candidates = (financeData.categories?.[type] || []).filter((c) => c && !c.isArchived && c.name !== excludeCatName);
        if (candidates.length === 0) {
            window.showLumenToast?.('No hay otras categorías activas disponibles como destino', 'info');
            return;
        }
        let modalEl = document.getElementById('budget-reorg-picker-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'budget-reorg-picker-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.style.cssText = 'z-index: 2670;';
            document.body.appendChild(modalEl);
            modalEl.addEventListener('click', (ev) => { if (ev.target === modalEl) modalEl.classList.add('hidden'); });
        }
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        modalEl.innerHTML = `
            <div class="bento-picker-sheet">
                <div class="bento-picker-handle" aria-hidden="true"></div>
                <div class="bento-picker-header">
                    <div>
                        <strong style="display:block; font-size:1rem; font-weight:800; color:var(--text-main);">${esc(title)}</strong>
                        <small style="font-size:0.7188rem; color:var(--text-muted);">${esc(subtitle)}</small>
                    </div>
                    <button type="button" id="close-reorg-picker-btn" class="btn-close-modal">Cancelar</button>
                </div>
                <div class="bento-picker-scroll" style="display:flex; flex-direction:column; gap:7px; padding-bottom:10px;">
                    ${candidates.map((c) => `
                        <button type="button" class="btn btn-secondary" data-reorg-pick-cat="${escA(c.name)}" style="justify-content:space-between; width:100%; text-align:left; font-weight:700;">
                            <span>${esc(cleanCatName(c.name))}</span>
                            <span style="color:var(--accent);">Elegir ›</span>
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
        modalEl.querySelector('#close-reorg-picker-btn')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.querySelectorAll('[data-reorg-pick-cat]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const chosen = btn.getAttribute('data-reorg-pick-cat') || '';
                modalEl.classList.add('hidden');
                if (chosen) onPick(chosen);
            });
        });
        modalEl.classList.remove('hidden');
    };

    const refreshAllAfterReorg = () => {
        hasUnsavedChanges = false;
        document.getElementById('subcat-months-modal')?.classList.add('hidden');
        document.getElementById('cat-months-modal')?.classList.add('hidden');
        renderCategoryOptions(document.getElementById('type')?.value || 'expense');
        renderBudgetView();
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        updateDashboard();
    };

    window.promoteSubcategoryToCategory = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof promoteSubcategoryToCategory !== 'function') return;
        const catName = document.getElementById('subcat-months-cat-name')?.value || '';
        const subName = document.getElementById('subcat-months-target-name')?.value || '';
        const bType = document.getElementById('subcat-months-modal')?.dataset?.subcatType || currentBudgetType;
        if (!catName || !subName) return;

        const run = () => {
            const res = promoteSubcategoryToCategory(catName, subName, bType);
            if (!res.ok) {
                window.showLumenToast?.(res.reason || 'No se pudo convertir la subcategoría', 'warning');
                return;
            }
            refreshAllAfterReorg();
            window.showLumenToast?.(`"${res.newCategoryName}" ahora es categoría principal (${res.migratedCount} mov. migrados)`, 'success');
        };

        if (typeof window.openBentoConfirmModal === 'function') {
            window.openBentoConfirmModal({
                title: `Convertir "${subName}" en categoría`,
                subtitle: `Sale de ${cleanCatName(catName)}`,
                message: 'Se creará como categoría principal independiente conservando su presupuesto y migrando automáticamente sus movimientos, recurrentes y plantillas.',
                confirmText: 'Sí, convertir',
                cancelText: 'Cancelar',
                danger: false,
                onConfirm: run
            });
        } else {
            run();
        }
    };

    window.moveSubcategoryModal = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof moveSubcategoryToAnotherCategory !== 'function') return;
        const catName = document.getElementById('subcat-months-cat-name')?.value || '';
        const subName = document.getElementById('subcat-months-target-name')?.value || '';
        const bType = document.getElementById('subcat-months-modal')?.dataset?.subcatType || currentBudgetType;
        if (!catName || !subName) return;

        openCategoryTargetPicker({
            title: `Mover "${subName}"`,
            subtitle: 'Elige la nueva categoría padre (migra movimientos y recurrentes)',
            excludeCatName: catName,
            type: bType,
            onPick: (targetCat) => {
                const res = moveSubcategoryToAnotherCategory(catName, subName, targetCat, bType);
                if (!res.ok) {
                    window.showLumenToast?.(res.reason || 'No se pudo mover la subcategoría', 'warning');
                    return;
                }
                refreshAllAfterReorg();
                window.showLumenToast?.(`"${subName}" movida a ${cleanCatName(targetCat)} (${res.migratedCount} mov. migrados)`, 'success');
            }
        });
    };

    window.demoteCategoryToSubcategory = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof demoteCategoryToSubcategory !== 'function') return;
        const srcCatName = document.getElementById('cat-months-target-name')?.value || '';
        if (!srcCatName) return;

        openCategoryTargetPicker({
            title: `Convertir "${cleanCatName(srcCatName)}" en subcategoría`,
            subtitle: 'Elige dentro de qué categoría principal quedará agrupada',
            excludeCatName: srcCatName,
            type: currentBudgetType,
            onPick: (parentCat) => {
                const res = demoteCategoryToSubcategory(srcCatName, parentCat, currentBudgetType);
                if (!res.ok) {
                    window.showLumenToast?.(res.reason || 'No se pudo convertir la categoría', 'warning');
                    return;
                }
                refreshAllAfterReorg();
                window.showLumenToast?.(`Ahora es "${cleanCatName(parentCat)} › ${res.subLabel}" (${res.migratedCount} mov. migrados)`, 'success');
            }
        });
    };

    window.toggleArchiveSubcategory = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const catName = document.getElementById('subcat-months-cat-name')?.value || '';
        const subName = document.getElementById('subcat-months-target-name')?.value || '';
        const bType = document.getElementById('subcat-months-modal')?.dataset?.subcatType || currentBudgetType;
        const catObj = (financeData.categories?.[bType] || []).find((c) => c && c.name === catName);
        const subObj = catObj?.subcategories?.find((s) => s && s.name === subName);
        if (!subObj) return;

        subObj.isArchived = !subObj.isArchived;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        refreshAllAfterReorg();
        window.showLumenToast?.(
            subObj.isArchived
                ? `Subcategoría "${subName}" archivada (puedes restaurarla desde Editar tope 12M)`
                : `Subcategoría "${subName}" restaurada`,
            'success'
        );
    };

    window.addEventListener('lumen:vault-locked', () => {
        document.getElementById('budget-savings-goal-modal')?.remove();
        document.getElementById('budget-reorg-picker-modal')?.remove();
        const sgCard = document.getElementById('budget-savings-goal-card');
        if (sgCard) sgCard.innerHTML = '';
    });
})();

window.openSubcatMonthsConfig = (catName, subName, type = 'expense') => {
    const modalEl = document.getElementById('subcat-months-modal');
    const gridEl = document.getElementById('subcat-12months-grid');
    if (!modalEl || !gridEl) return;

    const catObj = financeData.categories[type].find(c => c.name === catName);
    if (!catObj) return;
    const subObj = catObj.subcategories.find(s => s.name === subName);
    if (!subObj) return;
    modalEl.dataset.subcatType = type;
    const archSubBtn = document.getElementById('btn-subcat-toggle-archive');
    if (archSubBtn) {
        archSubBtn.textContent = subObj.isArchived
            ? 'Restaurar subcategoría activa'
            : 'Archivar subcategoría temporalmente';
    }

    document.getElementById('subcat-months-cat-name').value = catName;
    document.getElementById('subcat-months-target-name').value = subName;
    document.getElementById('subcat-months-title').innerText = `Editar: ${subName}`;
    document.getElementById('subcat-edit-name-input').value = subName;
    
    if (document.getElementById('subcat-edit-rollover')) document.getElementById('subcat-edit-rollover').value = subObj.rollover || 'none';
    const subFixedCheck = document.getElementById('subcat-edit-is-fixed');
    if (subFixedCheck) {
        subFixedCheck.checked = !!subObj.isFixed;
        const isInc = type === 'income';
        const fixColor = isInc ? 'var(--positive)' : 'var(--negative)';
        const fixLabel = isInc ? 'Ingreso Fijo' : 'Gasto Fijo';
        subFixedCheck.style.accentColor = fixColor;
        const parentLbl = subFixedCheck.closest('label');
        if (parentLbl) {
            parentLbl.style.color = fixColor;
            Array.from(parentLbl.childNodes).forEach(n => {
                if (n.nodeType === Node.TEXT_NODE && n.textContent.trim()) {
                    n.textContent = ` ${fixLabel}`;
                }
            });
            const spanTxt = parentLbl.querySelector('span');
            if (spanTxt && /Gasto Fijo|Ingreso Fijo/i.test(spanTxt.textContent)) {
                spanTxt.textContent = fixLabel;
            }
        }
    }
    
    const shortMonths = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    gridEl.innerHTML = shortMonths.map((mName, idx) => `
        <div class="form-group" style="margin-bottom:6px;">
            <label style="font-size:0.6562rem;">${mName}</label>
            <input type="text" inputmode="decimal" id="sub-b-m-${idx}" class="money-input" placeholder="0" style="padding:6px 8px; font-size:max(16px, 1rem) !important; min-height:38px !important;">
        </div>`).join('');

    const switchEl = document.getElementById('subcat-is-monthly-check');
    const generalInput = document.getElementById('subcat-general-limit-input');
    const freqSelect = document.getElementById('subcat-freq-select');
    const monthSelect = document.getElementById('subcat-month-select');

    if (freqSelect) freqSelect.value = subObj.frequency || 'monthly';
    if (monthSelect) {
        monthSelect.value = subObj.startMonth || 0;
        monthSelect.disabled = false;
    }

    if (subObj.isMonthly) {
        if (switchEl) switchEl.checked = true;
        document.getElementById('subcat-general-limit-box')?.classList.add('hidden');
        gridEl.classList.remove('hidden');
        for (let i = 0; i < 12; i++) {
            const val = subObj.months ? (subObj.months[i] || 0) : 0;
            document.getElementById(`sub-b-m-${i}`).value = val > 0 ? formatNumberInput(val) : '';
        }
        if (generalInput) generalInput.value = subObj.limit > 0 ? formatNumberInput(subObj.limit) : '';
    } else {
        if (switchEl) switchEl.checked = false;
        document.getElementById('subcat-general-limit-box')?.classList.remove('hidden');
        gridEl.classList.add('hidden');
        if (generalInput) generalInput.value = subObj.limit > 0 ? formatNumberInput(subObj.limit) : '';
        for (let i = 0; i < 12; i++) {
            const inputM = document.getElementById(`sub-b-m-${i}`);
            if (inputM) inputM.value = subObj.limit > 0 ? formatNumberInput(subObj.limit) : '';
        }
    }
    // Poblar seccion bidireccional Presupuesto -> Recurrentes (solo para gastos)
    const recSection = document.getElementById('subcat-recurring-link-section');
    const recCheck = document.getElementById('subcat-link-recurring-check');
    const recFields = document.getElementById('subcat-recurring-fields');
    const recExistingSel = document.getElementById('subcat-rec-existing');
    const recAccSel = document.getElementById('subcat-rec-account');
    const recDateInp = document.getElementById('subcat-rec-next-date');
    const recProrateWrap = document.getElementById('subcat-rec-prorate-wrap');
    const recProrateSel = document.getElementById('subcat-rec-prorate');

    if (recSection) {
        if (type !== 'expense') {
            recSection.classList.add('hidden');
            if (recCheck) recCheck.checked = false;
        } else {
            recSection.classList.remove('hidden');
            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            const escA = window.escapeAttr || esc;

            if (recAccSel) {
                const liqAndCards = sortAlphabeticallyWithDefault(
                    financeData.customAccounts.filter(a => (a.category === 'asset' && !a.id.startsWith('CxC_')) || a.category === 'credit_card')
                );
                recAccSel.innerHTML = liqAndCards.map(a => `<option value="${escA(a.id)}">${esc(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`).join('');
            }

            const linkedList = typeof getRecurringLinkedToSubcat === 'function'
                ? getRecurringLinkedToSubcat(catName, subName, false)
                : [];
            const currentLinked = linkedList[0] || null;

            if (recExistingSel) {
                let opts = `<option value="new">+ Crear nuevo recurrente con estos datos</option>`;
                (financeData.subscriptions || []).forEach(s => {
                    const labelSub = `${stripLeadingEmoji(s.name)} (${formatMoney(getRecurringAmountInCOP(s))})`;
                    opts += `<option value="${escA(s.id)}">${esc(labelSub)}</option>`;
                });
                recExistingSel.innerHTML = opts;
                recExistingSel.value = currentLinked ? currentLinked.id : 'new';
            }

            if (recCheck) recCheck.checked = !!currentLinked;
            recFields?.classList.toggle('hidden', !currentLinked);

            if (currentLinked) {
                if (recDateInp) recDateInp.value = currentLinked.nextBillingDate || currentDate.toLocaleDateString('en-CA');
                if (recAccSel && currentLinked.accountId) recAccSel.value = currentLinked.accountId;
                if (recProrateSel) recProrateSel.value = currentLinked.prorateMode || 'monthly';
                const isNonMonthly = (currentLinked.cycle || 'monthly') !== 'monthly' && currentLinked.cycle !== 'weekly';
                recProrateWrap?.classList.toggle('hidden', !isNonMonthly);
            } else {
                if (recDateInp) recDateInp.value = currentDate.toLocaleDateString('en-CA');
                if (recAccSel) recAccSel.value = getDefaultAccountId(false);
                if (recProrateSel) recProrateSel.value = 'monthly';
                const selFreq = freqSelect?.value || 'monthly';
                recProrateWrap?.classList.toggle('hidden', selFreq === 'monthly');
            }
        }
    }

    hasUnsavedChanges = false;
    modalEl.classList.remove('hidden');
};

document.getElementById('subcat-link-recurring-check')?.addEventListener('change', (e) => {
    document.getElementById('subcat-recurring-fields')?.classList.toggle('hidden', !e.target.checked);
    if (e.target.checked) {
        const fixedEl = document.getElementById('subcat-edit-is-fixed');
        if (fixedEl) fixedEl.checked = true;
    }
});

document.getElementById('subcat-freq-select')?.addEventListener('change', (e) => {
    const val = e.target.value || 'monthly';
    document.getElementById('subcat-rec-prorate-wrap')?.classList.toggle('hidden', val === 'monthly');
});

document.getElementById('subcat-rec-existing')?.addEventListener('change', (e) => {
    const chosenId = e.target.value;
    if (!chosenId || chosenId === 'new') return;
    const found = (financeData.subscriptions || []).find(s => String(s.id) === String(chosenId));
    if (!found) return;
    if (document.getElementById('subcat-rec-next-date') && found.nextBillingDate) {
        document.getElementById('subcat-rec-next-date').value = found.nextBillingDate;
    }
    if (document.getElementById('subcat-rec-account') && found.accountId) {
        document.getElementById('subcat-rec-account').value = found.accountId;
    }
    if (document.getElementById('subcat-rec-prorate')) {
        document.getElementById('subcat-rec-prorate').value = found.prorateMode || 'monthly';
    }
});

document.getElementById('subcat-is-monthly-check')?.addEventListener('change', (e) => {
    if (e.target.checked) {
        document.getElementById('subcat-general-limit-box')?.classList.add('hidden');
        document.getElementById('subcat-12months-grid')?.classList.remove('hidden');
        const limit = parseMoneyInput(document.getElementById('subcat-general-limit-input')?.value);
        const freq = document.getElementById('subcat-freq-select')?.value || 'monthly';
        const startM = parseInt(document.getElementById('subcat-month-select')?.value, 10) || 0;
        for (let i = 0; i < 12; i++) {
            const input = document.getElementById(`sub-b-m-${i}`);
            if (input) {
                input.value = (isPeriodMatching(freq, startM, i) && limit > 0) ? formatNumberInput(limit) : '';
            }
        }
    } else {
        document.getElementById('subcat-general-limit-box')?.classList.remove('hidden');
        document.getElementById('subcat-12months-grid')?.classList.add('hidden');
    }
});

document.getElementById('subcat-months-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const catName = document.getElementById('subcat-months-cat-name').value;
    const oldSubName = document.getElementById('subcat-months-target-name').value;
    const newSubName = document.getElementById('subcat-edit-name-input').value.trim();
    if (!newSubName) return;

    const catObj = financeData.categories[currentBudgetType].find(c => c.name === catName);
    if (!catObj) return;
    const subObj = catObj.subcategories.find(s => s.name === oldSubName);
    if (!subObj) return;

    if (newSubName.toLowerCase() === 'general' || (oldSubName.toLowerCase() !== newSubName.toLowerCase() && catObj.subcategories.some(s => s !== subObj && s.name.toLowerCase() === newSubName.toLowerCase()))) {
        showCategoryToast('Nombre de subcategoría reservado o ya existente');
        return;
    }

    if (oldSubName !== newSubName) {
        subObj.name = newSubName;
        financeData.transactions.forEach(t => {
            if (t.category === catName && t.type === currentBudgetType && t.subcategory === oldSubName) {
                t.subcategory = newSubName;
            }
            if (currentBudgetType === 'expense' && t.refundCategory === catName && t.refundSubcategory === oldSubName) {
                t.refundSubcategory = newSubName;
            }
        });
        (financeData.subscriptions || []).forEach(sub => {
            if (sub.category === catName && sub.subcategory === oldSubName) {
                sub.subcategory = newSubName;
            }
        });
        (financeData.templates || []).forEach(tpl => {
            if (tpl.type === currentBudgetType && tpl.category === catName && tpl.subcategory === oldSubName) {
                tpl.subcategory = newSubName;
            }
        });
    }

    subObj.rollover = document.getElementById('subcat-edit-rollover')?.value || 'none';
    subObj.isFixed = !!document.getElementById('subcat-edit-is-fixed')?.checked;
    const isMonthly = !!document.getElementById('subcat-is-monthly-check')?.checked;

    if (isMonthly) {
        const months = [];
        for (let i = 0; i < 12; i++) {
            const el = document.getElementById(`sub-b-m-${i}`);
            months.push(el ? parseMoneyInput(el.value) : 0);
        }
        subObj.isMonthly = true;
        subObj.months = months;
        subObj.limit = parseMoneyInput(document.getElementById('subcat-general-limit-input')?.value);
        subObj.frequency = 'monthly';
        subObj.startMonth = 0;
    } else {
        subObj.isMonthly = false;
        subObj.months = [];
        subObj.limit = parseMoneyInput(document.getElementById('subcat-general-limit-input')?.value);
        subObj.frequency = document.getElementById('subcat-freq-select')?.value || 'monthly';
        subObj.startMonth = parseInt(document.getElementById('subcat-month-select')?.value, 10) || 0;
    }

    // Sincronizacion bidireccional Presupuesto -> Recurrentes
    if (currentBudgetType === 'expense') {
        const wantsRecLink = !!document.getElementById('subcat-link-recurring-check')?.checked;
        const prevLinked = typeof getRecurringLinkedToSubcat === 'function'
            ? getRecurringLinkedToSubcat(catName, newSubName, false)
            : [];

        if (wantsRecLink) {
            const chosenId = document.getElementById('subcat-rec-existing')?.value || 'new';
            const recNextDate = document.getElementById('subcat-rec-next-date')?.value || currentDate.toLocaleDateString('en-CA');
            const recAccount = document.getElementById('subcat-rec-account')?.value || getDefaultAccountId(false);
            const recProrate = document.getElementById('subcat-rec-prorate')?.value || 'monthly';
            const baseAmt = subObj.limit > 0
                ? subObj.limit
                : (Array.isArray(subObj.months) ? Math.max(...subObj.months, 0) : 0);

            let targetRec = chosenId !== 'new'
                ? (financeData.subscriptions || []).find(s => String(s.id) === String(chosenId))
                : null;

            if (targetRec) {
                const oldTCat = String(targetRec.category || '').split('::')[0];
                const oldTSub = targetRec.subcategory || 'General';
                const wasTRes = !!targetRec.reserveInBudget;

                prevLinked.forEach(oldS => {
                    if (String(oldS.id) !== String(targetRec.id) && typeof unlinkOrDeleteRecurring === 'function') {
                        unlinkOrDeleteRecurring(oldS, 'budget');
                    }
                });

                targetRec.category = catName;
                targetRec.subcategory = newSubName;
                targetRec.accountId = recAccount;
                targetRec.nextBillingDate = recNextDate;
                targetRec.prorateMode = recProrate;
                targetRec.reserveInBudget = true;
                targetRec.status = 'active';
                delete targetRec._savedSubcatLimit;
                if (baseAmt > 0 && (!targetRec.currency || targetRec.currency === 'COP')) {
                    targetRec.amount = baseAmt;
                }

                if (wasTRes && oldTSub !== 'General' && (oldTCat !== catName || oldTSub !== newSubName)) {
                    const oldCatRef = (financeData.categories?.expense || []).find(c => c.name === oldTCat);
                    const oldSubRef = oldCatRef?.subcategories?.find(x => x.name === oldTSub);
                    const remOld = getRecurringLinkedToSubcat(oldTCat, oldTSub, true, 'expense').filter(s => s.reserveInBudget);
                    if (remOld.length > 0) {
                        syncRecurringToBudgetSubcat(remOld[0], { createSubcatIfMissing: false });
                    } else if (oldSubRef) {
                        oldSubRef.limit = 0;
                        oldSubRef.isMonthly = false;
                        oldSubRef.months = [];
                    }
                }

                if (targetRec.linkedAssetId && Array.isArray(financeData.fixedAssets)) {
                    const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(targetRec.linkedAssetId));
                    const refOb = refAsset?.annualObligations?.find(o =>
                        String(o.id) === String(targetRec.linkedObligationId || '') ||
                        String(o.linkedSubscriptionId || '') === String(targetRec.id)
                    );
                    if (refOb) {
                        refOb.category = catName;
                        refOb.subcategory = newSubName;
                        if (recNextDate) refOb.dueDate = recNextDate;
                        if (baseAmt > 0 && !(refOb.discountPct > 0)) refOb.estimatedAmount = baseAmt;
                    }
                }
            } else if (baseAmt > 0) {
                targetRec = {
                    id: 'Sub_' + Date.now(),
                    name: newSubName,
                    amount: baseAmt,
                    currency: 'COP',
                    cycle: subObj.frequency || 'monthly',
                    nextBillingDate: recNextDate,
                    accountId: recAccount,
                    category: catName,
                    subcategory: newSubName,
                    reserveInBudget: true,
                    prorateMode: recProrate,
                    reminderDays: 3,
                    status: 'active',
                    lastPaidMonthId: ''
                };
                financeData.subscriptions.push(targetRec);
            }

            if (targetRec && typeof syncRecurringToBudgetSubcat === 'function') {
                syncRecurringToBudgetSubcat(targetRec, { createSubcatIfMissing: false });
            }
        } else if (prevLinked.length > 0) {
            prevLinked.forEach(s => {
                if (typeof unlinkOrDeleteRecurring === 'function') {
                    unlinkOrDeleteRecurring(s, 'budget');
                } else {
                    financeData.subscriptions = (financeData.subscriptions || []).filter(x => String(x.id) !== String(s.id));
                }
            });
        }
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;
    document.getElementById('subcat-months-modal')?.classList.add('hidden');
    renderCategoryOptions(document.getElementById('type')?.value || 'expense');
    renderBudgetView();
    if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
    updateDashboard();
});

document.getElementById('close-subcat-months-btn')?.addEventListener('click', () => {
    document.getElementById('subcat-months-modal')?.classList.add('hidden');
});

document.getElementById('toggle-archived-cats')?.addEventListener('change', renderBudgetView);

// --- ACCESO DIRECTO EN 1 TOQUE A MOVIMIENTOS POR CATEGORÍA Y SUBCATEGORÍA ---
(() => {
    const listContainer = document.getElementById('budget-categories-list');
    if (!listContainer || listContainer.dataset.catTxBridgeBound === '1') return;
    listContainer.dataset.catTxBridgeBound = '1';

    const LIST_ICON_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>';
    const CHEV_RIGHT_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

    const computeMonthCountsByCategory = (mId, bType) => {
        const counts = new Map();
        const isInc = bType === 'income';
        (financeData?.transactions || []).forEach((t) => {
            if (!t || t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isAdjustment) return;
            if (getTxMonthId(t) !== mId) return;
            const isRef = t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t);

            let cKey = '';
            if (isInc) {
                if (t.type === 'income' && !isRef && !t.isCxcWriteOff) {
                    cKey = cleanCatName(t.category || '') || 'Otros Ingresos';
                }
            } else if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) {
                cKey = cleanCatName(t.category || '') || 'Otros Gastos';
            } else if (isRef && t.refundCategory) {
                cKey = cleanCatName(t.refundCategory) || 'Otros Gastos';
            }
            if (cKey) counts.set(cKey, (counts.get(cKey) || 0) + 1);
        });
        return counts;
    };

    const decorateBudgetCardsWithMovements = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return;
        const cards = listContainer.querySelectorAll('article.budget-cat-card');
        if (cards.length === 0) return;

        const mId = getMonthId(viewDate);
        const activeType = (typeof currentBudgetType !== 'undefined' && currentBudgetType === 'income') ? 'income' : 'expense';
        const countsMap = computeMonthCountsByCategory(mId, activeType);

        cards.forEach((cardEl) => {
            if (cardEl.classList.contains('edit-mode') || cardEl.dataset.txAccessEnhanced === '1') return;
            const bodyEl = cardEl.querySelector('.budget-cat-body');
            const cfgBtn = cardEl.querySelector('[data-lumen-cmd="openMonthlyBudgetConfig"]');
            if (!bodyEl || !cfgBtn) return;

            let parsedArgs = null;
            try { parsedArgs = JSON.parse(cfgBtn.getAttribute('data-lumen-args') || '[]'); } catch (_) { parsedArgs = null; }
            if (!Array.isArray(parsedArgs) || !parsedArgs[0]) return;

            cardEl.dataset.txAccessEnhanced = '1';
            const rawCatName = String(parsedArgs[0]);
            const resolvedType = parsedArgs[1] === 'income' ? 'income' : activeType;
            const cleanCat = cleanCatName(rawCatName) || rawCatName;

            const catObj = (financeData.categories?.[resolvedType] || []).find(
                (c) => c && (c.name === rawCatName || cleanCatName(c.name) === cleanCat)
            ) || null;
            const tokens = window.LumenTheme?.resolveEntityTokens
                ? window.LumenTheme.resolveEntityTokens(catObj, rawCatName)
                : { solid: '#0033AA', softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };

            const txCount = countsMap.get(cleanCat) || 0;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `budget-cat-txs-btn${txCount > 0 ? ' has-txs' : ''}`;
            btn.dataset.openBudCatTxs = '1';
            btn.dataset.catName = rawCatName;
            btn.dataset.catType = resolvedType;
            btn.dataset.catColor = tokens.solid;
            btn.style.setProperty('--cat-tx-soft', tokens.softBg);
            btn.style.setProperty('--cat-tx-fg', tokens.fgOnCard);
            btn.innerHTML = `
                <span class="budget-cat-txs-left">
                    ${LIST_ICON_SVG}
                    <span>Ver movimientos del mes</span>
                </span>
                <span class="budget-cat-txs-right">
                    <span class="budget-cat-txs-count">${txCount} ${txCount === 1 ? 'mov.' : 'movs.'}</span>
                    ${CHEV_RIGHT_SVG}
                </span>
            `;
            bodyEl.insertBefore(btn, bodyEl.firstChild);

            cardEl.querySelectorAll('.budget-subcat-row').forEach((rowEl) => {
                const infoEl = rowEl.querySelector('.budget-subcat-info');
                const editSubBtn = rowEl.querySelector('[data-lumen-cmd="openSubcatMonthsConfig"]');
                if (!infoEl || !editSubBtn) return;

                let subArgs = null;
                try { subArgs = JSON.parse(editSubBtn.getAttribute('data-lumen-args') || '[]'); } catch (_) { subArgs = null; }
                if (!Array.isArray(subArgs) || subArgs.length < 2) return;

                const subName = String(subArgs[1] || '').trim();
                if (!subName) return;

                infoEl.classList.add('is-clickable-subcat');
                infoEl.setAttribute('role', 'button');
                infoEl.tabIndex = 0;
                infoEl.title = `Ver movimientos de ${subName}`;
                infoEl.setAttribute('aria-label', `Ver movimientos de ${subName}`);
                infoEl.dataset.openBudSubcatTxs = '1';
                infoEl.dataset.catName = String(subArgs[0] || rawCatName);
                infoEl.dataset.subName = subName;
                infoEl.dataset.catType = subArgs[2] === 'income' ? 'income' : resolvedType;
                infoEl.dataset.catColor = tokens.solid;
            });
        });
    };

    const triggerCategorySheetFromNode = (node, subcatFilter = 'all') => {
        if (!node || typeof window.openExpenseCategoryDetail !== 'function') return;
        window.openExpenseCategoryDetail(
            node.dataset.catName || '',
            getMonthId(viewDate),
            node.dataset.catColor || '#0033AA',
            {
                type: node.dataset.catType === 'income' ? 'income' : 'expense',
                subcatFilter,
                origin: 'budget'
            }
        );
    };

    listContainer.addEventListener('click', (ev) => {
        const catBtn = ev.target.closest('[data-open-bud-cat-txs]');
        if (catBtn) {
            ev.preventDefault();
            ev.stopPropagation();
            triggerCategorySheetFromNode(catBtn, 'all');
            return;
        }

        if (ev.target.closest('button, a, input, select, label, summary, form')) return;
        const subInfo = ev.target.closest('[data-open-bud-subcat-txs]');
        if (subInfo) {
            ev.stopPropagation();
            triggerCategorySheetFromNode(subInfo, subInfo.dataset.subName || 'all');
        }
    });

    listContainer.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Enter' && ev.key !== ' ') return;
        const subInfo = ev.target.closest?.('[data-open-bud-subcat-txs]');
        if (!subInfo) return;
        ev.preventDefault();
        ev.stopPropagation();
        triggerCategorySheetFromNode(subInfo, subInfo.dataset.subName || 'all');
    });

    new MutationObserver(() => {
        decorateBudgetCardsWithMovements();
    }).observe(listContainer, { childList: true });

    decorateBudgetCardsWithMovements();
})();

// ============================================================
// PRESUPUESTO PROGRESIVO POR MODO DE USO (v2.3.1)
// Esencial: Modo Rápido | Intermedio: Subcats/Rollover/Rebalanceo | Experto: Calibrador/12M
// ============================================================
(() => {
    'use strict';

    const setMinMode = (el, minMode) => {
        if (el && el.getAttribute('data-min-mode') !== minMode) {
            el.setAttribute('data-min-mode', minMode);
        }
    };

    const syncBudgetSurfaceByMode = () => {
        setMinMode(document.getElementById('open-annual-from-budget-btn'), 'expert');
        setMinMode(document.getElementById('btn-open-budget-calibrator'), 'expert');
        setMinMode(document.getElementById('budget-rebalance-banner'), 'intermediate');

        // 1. Barra ágil superior: en Esencial conserva Tope Global y oculta chips de Macrogrupos y Programados
        const budgetView = document.getElementById('budget-page-view');
        if (budgetView) {
            budgetView.querySelectorAll('.budget-agile-chip, .budget-agile-bar button, .budget-agile-bar label').forEach((ctrl) => {
                const probe = `${ctrl.id || ''} ${ctrl.getAttribute('data-agile-pref') || ''} ${ctrl.textContent || ''}`.toLowerCase();
                if (/macro|agrupar|programad|pendient|recurrent/.test(probe)) {
                    setMinMode(ctrl, 'intermediate');
                }
            });

            budgetView.querySelectorAll('.budget-macro-header').forEach((hdr) => {
                setMinMode(hdr, 'intermediate');
            });
        }

        // 2. Tarjetas de categoría: ocultar subcategorías y alta de subcategorías en Modo Esencial
        const listContainer = document.getElementById('budget-categories-list');
        if (listContainer) {
            listContainer.querySelectorAll('.budget-subcat-row').forEach((row) => {
                setMinMode(row, 'intermediate');
            });
            listContainer.querySelectorAll('details, form, button').forEach((node) => {
                if (node.closest('.budget-subcat-row')) return;
                const probe = `${node.id || ''} ${node.className || ''} ${node.getAttribute('aria-label') || ''}`.toLowerCase();
                const summaryTxt = (node.tagName === 'DETAILS' ? (node.querySelector('summary')?.textContent || '') : (node.tagName === 'BUTTON' ? node.textContent || '' : '')).toLowerCase();
                if (/subcat/.test(probe) || /\+\s*subcategor|agregar\s+subcategor|nueva\s+subcategor/.test(summaryTxt)) {
                    setMinMode(node, 'intermediate');
                }
            });
        }

        // 3. Formulario "+ Nueva categoría": ocultar Rollover y Macrogrupo en Modo Esencial
        const addCatForm = document.getElementById('add-category-form');
        if (addCatForm) {
            const rollGrp = document.getElementById('new-cat-rollover')?.closest('.form-group');
            setMinMode(rollGrp, 'intermediate');
            setMinMode(document.getElementById('new-cat-rollover-hint'), 'intermediate');
            addCatForm.querySelectorAll('.form-group').forEach((grp) => {
                const lblTxt = (grp.querySelector('label')?.textContent || '').toLowerCase();
                if (/macrogrupo|grupo\s+principal|arrastre|rollover/.test(lblTxt)) {
                    setMinMode(grp, 'intermediate');
                }
            });
        }
    };

    const syncCategoryEditModalByMode = () => {
        const modalEl = document.getElementById('cat-months-modal');
        if (!modalEl) return;

        setMinMode(document.getElementById('cat-budget-year-bar'), 'expert');
        setMinMode(document.getElementById('cat-median-hint-slot'), 'expert');

        const monthlyChk = document.getElementById('cat-is-monthly-check');
        const monthlyRow = monthlyChk?.closest('.switch-row, .pe-flat-row, .form-group');
        if (monthlyRow) {
            if (monthlyChk?.checked) {
                monthlyRow.removeAttribute('data-min-mode');
            } else {
                setMinMode(monthlyRow, 'expert');
            }
        }

        const rollGrp = document.getElementById('cat-edit-rollover')?.closest('.form-group');
        setMinMode(rollGrp, 'intermediate');
        setMinMode(document.getElementById('edit-cat-rollover-hint'), 'intermediate');

        const subList = document.getElementById('cat-edit-subcategories-list');
        if (subList) {
            const subHost = subList.closest('details, section, .pe-section') || subList;
            if (!subHost.querySelector('#cat-general-limit-input')) {
                setMinMode(subHost, 'intermediate');
                const prev = subHost.previousElementSibling;
                if (prev && /^H[3-5]$|LABEL|SPAN/.test(prev.tagName) && /subcategor/i.test(prev.textContent || '')) {
                    setMinMode(prev, 'intermediate');
                }
            } else {
                setMinMode(subList, 'intermediate');
            }
        }
    };

    window.syncBudgetSurfaceByMode = syncBudgetSurfaceByMode;
    window.syncCategoryEditModalByMode = syncCategoryEditModalByMode;

    window.addEventListener('lumen:mode-changed', () => {
        if (!document.getElementById('budget-page-view')?.classList.contains('hidden')) {
            renderBudgetView();
        } else {
            ensureBudgetOrderButton();
            syncBudgetSurfaceByMode();
        }
        if (!document.getElementById('cat-months-modal')?.classList.contains('hidden')) {
            syncCategoryEditModalByMode();
        }
        renderBudgetRebalanceBanner();
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => syncBudgetSurfaceByMode(), { once: true });
    } else {
        syncBudgetSurfaceByMode();
    }
})();

globalThis.LumenViewPresupuesto = Object.freeze({
    renderBudgetView,
    resetBudgetEditMode: window.resetBudgetEditMode,
    openMonthlyBudgetConfig: window.openMonthlyBudgetConfig,
    deleteCategory: window.deleteCategory,
    addSubcategory: window.addSubcategory,
    deleteSubcategory: window.deleteSubcategory,
    openSubcatMonthsConfig: window.openSubcatMonthsConfig,
    openBudgetRebalanceModal,
    renderBudgetRebalanceBanner,
    openBudgetCalibratorModal: window.openBudgetCalibratorModal
});
// ============================================================
// MINIMALISMO EN PRESUPUESTO: OCULTAR META VACÍA Y ESCALA MENSUAL
// ============================================================
(() => {
    'use strict';
    let _syncingMinimalBudget = false;
    const syncMinimalBudgetSurface = () => {
        if (_syncingMinimalBudget || typeof financeData === "undefined" || !financeData) return;
        _syncingMinimalBudget = true;
        try {
            const scaleBar = document.getElementById('budget-scale-switcher-bar');
            if (scaleBar) {
                const allowScales = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_scales_annual');
                const curScale = allowScales ? (financeData?.preferences?.budgetDisplayScale || 'monthly') : 'monthly';
                const showScaleBar = allowScales && curScale !== 'monthly';
                scaleBar.classList.toggle('hidden', !showScaleBar);
                scaleBar.style.display = showScaleBar ? 'flex' : 'none';
            }

            const goalCard = document.getElementById('budget-savings-goal-card');
            if (goalCard) {
                const rawTxt = (goalCard.textContent || '').trim();
                const isUnconfigured = !rawTxt || /fija un objetivo/i.test(rawTxt);
                const isIncomeTab = Boolean(document.getElementById('tab-budget-income')?.classList.contains('active'));
                const showGoal = !isUnconfigured && !isIncomeTab;
                goalCard.classList.toggle('hidden', !showGoal);
                goalCard.style.display = showGoal ? '' : 'none'; if (typeof window.renderActiveBudgetRuleCard === 'function') window.renderActiveBudgetRuleCard();
            }
        } finally {
            _syncingMinimalBudget = false;
        }
    };

    const wrapFn = (fnName) => {
        const orig = window[fnName];
        if (typeof orig === 'function' && !orig._minimalBudgetWrapped) {
            const wrapped = function (...args) {
                const res = orig.apply(this, args);
                syncMinimalBudgetSurface();
                if (fnName === 'openSavingsGoalModal') {
                    requestAnimationFrame(() => {
                        document.querySelectorAll('.modal:not(.hidden)').forEach((m) => {
                            if (m.id !== 'profile-modal') m.style.zIndex = '2760';
                        });
                    });
                }
                window.LumenViewPerfil?.syncAccountsBudgetUI?.();
                return res;
            };
            wrapped._minimalBudgetWrapped = true;
            window[fnName] = wrapped;
        }
    };

    const bootMinimalBudget = () => {
        ['renderBudgetView', 'setBudgetDisplayScale', 'openSavingsGoalModal'].forEach(wrapFn);
        const goalCard = document.getElementById('budget-savings-goal-card');
        if (goalCard && !goalCard.dataset.minGoalObs) {
            goalCard.dataset.minGoalObs = '1';
            new MutationObserver(() => {
                syncMinimalBudgetSurface();
                window.LumenViewPerfil?.syncAccountsBudgetUI?.();
            }).observe(goalCard, { childList: true, subtree: true });
        }
        syncMinimalBudgetSurface();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootMinimalBudget, { once: true });
    } else {
        bootMinimalBudget();
    }
    window.syncMinimalBudgetSurface = syncMinimalBudgetSurface;
})();
// ============================================================
// UI: 5 REGLAS DE PRESUPUESTO OPCIONALES + GUÍA CON EJEMPLOS
// ============================================================
(() => {
    'use strict';

    const esc = (s) => (window.escapeHtml ? window.escapeHtml(s) : String(s ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));

    const fmtMoney = (v) => (typeof window.formatMoney === 'function'
        ? window.formatMoney(Number(v) || 0)
        : ('$ ' + Math.round(Number(v) || 0).toLocaleString('es-CO')));

    const fmtComp = (v) => (typeof window.formatCompact === 'function'
        ? window.formatCompact(Number(v) || 0)
        : fmtMoney(v));

    const fmtPriv = (v, compact = false) => '<span class="privacy-sensitive">' + esc(compact ? fmtComp(v) : fmtMoney(v)) + '</span>';

    window.getActiveBudgetRuleShortLabel = () => {
        const mode = financeData?.preferences?.budgetRuleMode || 'none';
        if (mode === 'none' || typeof window.getBudgetRulesCatalog !== 'function') return 'Libre';
        const hit = window.getBudgetRulesCatalog().find((r) => r.id === mode);
        return hit ? hit.shortLabel : 'Libre';
    };

    window.getActiveBudgetRuleSubtitle = () => {
        const mode = financeData?.preferences?.budgetRuleMode || 'none';
        if (mode === 'none' || typeof window.getBudgetRulesCatalog !== 'function') {
            return 'Opcional \u00b7 Base Cero, 50/30/20, Piso y Capas...';
        }
        const hit = window.getBudgetRulesCatalog().find((r) => r.id === mode);
        return hit ? ('Activa: ' + hit.title + ' \u00b7 Toca para ver o cambiar') : 'Opcional';
    };

    window.setBudgetRuleMode = (modeKey, { silent = false } = {}) => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return false;
        const allowed = ['none', 'zero_based', 'rule_50_30_20', 'pay_yourself_first', 'biweekly_halves', 'bare_bones_layers'];
        const nextMode = allowed.includes(modeKey) ? modeKey : 'none';
        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.budgetRuleMode = nextMode;
        localStorage.setItem('myFinances', JSON.stringify(financeData));

        if (typeof window.renderBudgetView === 'function') window.renderBudgetView();
        else window.renderActiveBudgetRuleCard?.();
        window.updateDashboard?.();
        window.LumenViewPerfil?.syncAccountsBudgetUI?.();

        if (!silent && typeof window.showLumenToast === 'function') {
            if (nextMode === 'none') {
                window.showLumenToast('Presupuesto en modo libre (sin regla fija)', 'info');
            } else {
                const hit = (window.getBudgetRulesCatalog?.() || []).find((r) => r.id === nextMode);
                window.showLumenToast('Regla activada: ' + (hit ? hit.title : nextMode), 'success');
            }
        }
        return true;
    };

    window.setBareBonesFloorAmount = (rawAmt, { silent = false } = {}) => {
        if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData === 'undefined') return false;
        const cleanVal = Math.max(0, Math.round((Number(rawAmt) || 0) * 100) / 100);
        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.bareBonesFloorAmount = cleanVal;
        localStorage.setItem('myFinances', JSON.stringify(financeData));

        if (typeof window.renderBudgetView === 'function') window.renderBudgetView();
        else window.renderActiveBudgetRuleCard?.();
        window.LumenViewPerfil?.syncAccountsBudgetUI?.();

        if (!silent && typeof window.showLumenToast === 'function') {
            window.showLumenToast(
                cleanVal > 0 ? ('Piso vital fijado en ' + fmtMoney(cleanVal)) : 'Piso vital en c\u00e1lculo autom\u00e1tico por gastos b\u00e1sicos',
                'success'
            );
        }
        return true;
    };

    const ensureRuleCardDom = () => {
        const pageEl = document.getElementById('budget-page-view');
        if (!pageEl) return null;
        let card = document.getElementById('budget-active-rule-card');
        if (!card) {
            card = document.createElement('div');
            card.id = 'budget-active-rule-card';
            card.className = 'lumen-brule-card hidden';
            const goalCard = document.getElementById('budget-savings-goal-card');
            if (goalCard && goalCard.parentElement === pageEl) {
                goalCard.insertAdjacentElement('afterend', card);
            } else {
                const hero = pageEl.querySelector('.lumen-hero-card');
                if (hero) hero.insertAdjacentElement('afterend', card);
                else pageEl.prepend(card);
            }

            card.addEventListener('click', (ev) => {
                const guideBtn = ev.target.closest('[data-brule-open-guide]');
                if (guideBtn) {
                    const rId = guideBtn.getAttribute('data-brule-open-guide') || '';
                    window.openBudgetRulesGuideModal?.(rId);
                    return;
                }
                if (ev.target.closest('[data-brule-open-goal]')) {
                    window.openSavingsGoalModal?.();
                    return;
                }
                if (ev.target.closest('[data-brule-open-income]')) {
                    if (typeof window.openOmniModal === 'function') {
                        window.openOmniModal({ type: 'income' });
                    }
                    return;
                }
            });
        }
        return card;
    };

    window.renderActiveBudgetRuleCard = () => {
        if (typeof financeData === 'undefined' || !financeData) return;
        const card = ensureRuleCardDom();
        if (!card) return;

        const isLocked = Boolean(window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked'));
        const isIncomeTab = Boolean(document.getElementById('tab-budget-income')?.classList.contains('active'));
        const curMode = financeData?.preferences?.budgetRuleMode || 'none';

        if (isLocked || isIncomeTab || curMode === 'none' || typeof window.evaluateActiveBudgetRule !== 'function') {
            card.classList.add('hidden');
            card.style.display = 'none';
            if (isLocked) card.innerHTML = '';
            return;
        }

        const refD = (typeof viewDate !== 'undefined' && viewDate) ? viewDate : new Date();
        const mId = typeof window.getMonthId === 'function' ? window.getMonthId(refD) : '';
        const ev = window.evaluateActiveBudgetRule(mId);
        if (!ev || !ev.active || !ev.ruleMeta) {
            card.classList.add('hidden');
            card.style.display = 'none';
            return;
        }

        const meta = ev.ruleMeta;
        card.className = 'lumen-brule-card is-' + (meta.tone || 'blue');
        card.style.display = 'flex';

        const headActions =
            '<div class="lumen-brule-head-actions">' +
                '<button type="button" class="lumen-brule-help-btn" data-brule-open-guide="' + esc(meta.id) + '" title="Qu\u00e9 es, c\u00f3mo funciona y ejemplo" aria-label="Ver explicaci\u00f3n y ejemplo">?</button>' +
                '<button type="button" class="mini-action-btn" data-brule-open-guide="' + esc(meta.id) + '" style="padding:3px 9px; font-size:0.6562rem; font-weight:700;">Regla \u25be</button>' +
            '</div>';

        let statusTag = '';
        let bodyHtml = '';
        let footHtml = '';

        if (ev.mode === 'zero_based') {
            const zb = ev.zeroBased;
            if (ev.refIncome <= 0) {
                statusTag = 'Falta ingreso base';
                bodyHtml = '<div style="font-size:0.75rem; color:var(--text-muted); line-height:1.4;">Registra tu ingreso del mes o configura tu salario para repartir cada unidad hasta llegar a <b>' + esc(fmtMoney(0)) + '</b>.</div>';
                footHtml = '<span>Asignado actual: ' + fmtPriv(zb.totalAssigned, true) + '</span><button type="button" class="mini-action-btn" data-brule-open-income="1" style="padding:3px 9px; font-size:0.6562rem; font-weight:800; color:#3b82f6;">+ Ingreso</button>';
            } else {
                if (zb.isBalanced) {
                    statusTag = '\u00a1En Base Cero! (' + esc(fmtMoney(0)) + ')';
                } else if (zb.unassigned > 0) {
                    statusTag = 'Por asignar: ' + esc(fmtComp(zb.unassigned));
                } else {
                    statusTag = 'Sobreasignado: ' + esc(fmtComp(Math.abs(zb.unassigned)));
                }
                const barColor = zb.isBalanced ? 'var(--sem-income)' : (zb.unassigned < 0 ? 'var(--sem-danger)' : '#3b82f6');
                bodyHtml =
                    '<div class="lumen-brule-grid-3">' +
                        '<div class="lumen-brule-cell"><small>Ingreso mes</small><strong>' + fmtPriv(ev.refIncome, true) + '</strong></div>' +
                        '<div class="lumen-brule-cell"><small>Topes gastos</small><strong>' + fmtPriv(zb.expensesPlanned, true) + '</strong></div>' +
                        '<div class="lumen-brule-cell"><small>Meta ahorro</small><strong>' + fmtPriv(zb.savingsPlanned, true) + '</strong></div>' +
                    '</div>' +
                    '<div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + zb.assignedPct + '%; background-color:' + barColor + ';"></div></div>';
                footHtml = zb.isBalanced
                    ? '<span style="color:var(--sem-income); font-weight:700;">\u2713 Cada moneda de tu ingreso tiene destino asignado.</span>'
                    : (zb.unassigned > 0
                        ? '<span>Asigna <b>' + fmtPriv(zb.unassigned) + '</b> en categor\u00edas o en tu Meta de ahorro.</span><button type="button" class="mini-action-btn" data-brule-open-goal="1" style="padding:3px 8px; font-size:0.625rem; font-weight:800;">Meta ahorro</button>'
                        : '<span style="color:var(--sem-danger);">Reduce <b>' + fmtPriv(Math.abs(zb.unassigned)) + '</b> en topes para cuadrar en 0.</span>');
            }
        } else if (ev.mode === 'rule_50_30_20') {
            const r5 = ev.rule503020;
            if (ev.refIncome <= 0) {
                statusTag = 'Falta ingreso base';
                bodyHtml = '<div style="font-size:0.75rem; color:var(--text-muted); line-height:1.4;">Registra un ingreso o salario para calcular tus techos del <b>50%</b> necesidades, <b>30%</b> gustos y <b>20%</b> ahorro.</div>';
                footHtml = '<span>Gasto actual: ' + fmtPriv(ev.effectiveTotalSpent, true) + '</span><button type="button" class="mini-action-btn" data-brule-open-income="1" style="padding:3px 9px; font-size:0.6562rem; font-weight:800; color:#8b5cf6;">+ Ingreso</button>';
            } else {
                statusTag = 'Real: ' + r5.pctNeedsReal + '% / ' + r5.pctWantsReal + '% / ' + r5.pctSaveReal + '%';
                const p50 = r5.target50 > 0 ? Math.min(100, Math.round((r5.needsSpent / r5.target50) * 100)) : 0;
                const p30 = r5.target30 > 0 ? Math.min(100, Math.round((r5.wantsSpent / r5.target30) * 100)) : 0;
                const p20 = r5.target20 > 0 ? Math.min(100, Math.round((r5.savingsAchieved / r5.target20) * 100)) : 0;
                bodyHtml =
                    '<div class="lumen-brule-grid-3">' +
                        '<div class="lumen-brule-cell"><small>50% B\u00e1sicos</small><strong>' + fmtPriv(r5.needsSpent, true) + '</strong><span class="brule-sub">de ' + fmtPriv(r5.target50, true) + '</span><div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + p50 + '%; background-color:' + (r5.needsSpent > r5.target50 ? 'var(--sem-danger)' : '#3b82f6') + ';"></div></div></div>' +
                        '<div class="lumen-brule-cell"><small>30% Gustos</small><strong>' + fmtPriv(r5.wantsSpent, true) + '</strong><span class="brule-sub">de ' + fmtPriv(r5.target30, true) + '</span><div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + p30 + '%; background-color:' + (r5.wantsSpent > r5.target30 ? 'var(--sem-alert)' : '#8b5cf6') + ';"></div></div></div>' +
                        '<div class="lumen-brule-cell"><small>20% Ahorro</small><strong>' + fmtPriv(r5.savingsAchieved, true) + '</strong><span class="brule-sub">meta ' + fmtPriv(r5.target20, true) + '</span><div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + p20 + '%; background-color:var(--sem-income);"></div></div></div>' +
                    '</div>';
                footHtml = (r5.needsSpent <= r5.target50 && r5.wantsSpent <= r5.target30)
                    ? '<span>Tus necesidades y gustos van dentro de los techos 50/30/20.</span>'
                    : '<span style="color:var(--sem-alert);">' + (r5.needsSpent > r5.target50 ? 'Tus b\u00e1sicos superan el 50% sugerido.' : 'Tus gustos superan el 30% sugerido.') + '</span>';
            }
        } else if (ev.mode === 'pay_yourself_first') {
            const pf = ev.payFirst;
            if (ev.refIncome <= 0) {
                statusTag = 'Falta ingreso base';
                bodyHtml = '<div style="font-size:0.75rem; color:var(--text-muted); line-height:1.4;">Registra tu ingreso para descontar tu ahorro + pagos fijos y calcular tu <b>Bolsa Libre</b>.</div>';
                footHtml = '<span>Modo minimalista 80/20</span><button type="button" class="mini-action-btn" data-brule-open-income="1" style="padding:3px 9px; font-size:0.6562rem; font-weight:800; color:var(--sem-income);">+ Ingreso</button>';
            } else {
                statusTag = pf.freeRemaining >= 0 ? ('Libre: ' + esc(fmtComp(pf.freeRemaining))) : ('Excedido: ' + esc(fmtComp(Math.abs(pf.freeRemaining))));
                const usedPct = pf.freePoolTotal > 0 ? Math.min(100, Math.round((pf.variableSpent / pf.freePoolTotal) * 100)) : 0;
                bodyHtml =
                    '<div class="lumen-brule-grid-3">' +
                        '<div class="lumen-brule-cell"><small>1\u00b0 Ahorro</small><strong style="color:var(--sem-income);">' + fmtPriv(pf.savingsTarget, true) + '</strong><span class="brule-sub">logrado ' + fmtPriv(pf.savingsAchieved, true) + '</span></div>' +
                        '<div class="lumen-brule-cell"><small>2\u00b0 Fijos mes</small><strong>' + fmtPriv(pf.fixedReserve, true) + '</strong><span class="brule-sub">protegidos</span></div>' +
                        '<div class="lumen-brule-cell is-focus"><small>3\u00b0 Bolsa libre</small><strong>' + fmtPriv(Math.max(0, pf.freeRemaining), true) + '</strong><span class="brule-sub">' + fmtPriv(pf.freeDaily, true) + '/d\u00eda</span></div>' +
                    '</div>' +
                    '<div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + usedPct + '%; background-color:' + (pf.freeRemaining < 0 ? 'var(--sem-danger)' : 'var(--sem-income)') + ';"></div></div>';
                footHtml = '<span>Gastado variable: <b>' + fmtPriv(pf.variableSpent, true) + '</b> de ' + fmtPriv(pf.freePoolTotal, true) + ' libres.</span>' +
                    (!pf.savingsConfigured ? '<button type="button" class="mini-action-btn" data-brule-open-goal="1" style="padding:3px 8px; font-size:0.625rem; font-weight:800;">Ajustar %</button>' : '');
            }
        } else if (ev.mode === 'biweekly_halves') {
            const bw = ev.biweekly;
            statusTag = 'Tramo activo: ' + bw.activeHalf;
            const p1 = bw.halfBudget > 0 ? Math.min(100, Math.round((bw.spent1Q / bw.halfBudget) * 100)) : 0;
            const p2 = bw.halfBudget > 0 ? Math.min(100, Math.round((bw.spent2Q / bw.halfBudget) * 100)) : 0;
            bodyHtml =
                '<div class="lumen-brule-grid-2">' +
                    '<div class="lumen-brule-cell' + (bw.activeHalf === '1Q' ? ' is-focus' : '') + '">' +
                        '<small>1ra Quincena (1\u201315)</small>' +
                        '<strong style="color:' + (bw.rem1Q < 0 ? 'var(--sem-danger)' : 'var(--text-main)') + ';">' + (bw.rem1Q >= 0 ? 'Quedan ' : 'Exceso ') + fmtPriv(Math.abs(bw.rem1Q), true) + '</strong>' +
                        '<span class="brule-sub">Gastado ' + fmtPriv(bw.spent1Q, true) + ' de ' + fmtPriv(bw.halfBudget, true) + '</span>' +
                        '<div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + p1 + '%; background-color:' + (bw.rem1Q < 0 ? 'var(--sem-danger)' : '#d97706') + ';"></div></div>' +
                    '</div>' +
                    '<div class="lumen-brule-cell' + (bw.activeHalf === '2Q' ? ' is-focus' : '') + '">' +
                        '<small>2da Quincena (16\u2013fin)</small>' +
                        '<strong style="color:' + (bw.rem2Q < 0 ? 'var(--sem-danger)' : 'var(--text-main)') + ';">' + (bw.rem2Q >= 0 ? 'Quedan ' : 'Exceso ') + fmtPriv(Math.abs(bw.rem2Q), true) + '</strong>' +
                        '<span class="brule-sub">Gastado ' + fmtPriv(bw.spent2Q, true) + ' de ' + fmtPriv(bw.halfBudget, true) + '</span>' +
                        '<div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + p2 + '%; background-color:' + (bw.rem2Q < 0 ? 'var(--sem-danger)' : '#d97706') + ';"></div></div>' +
                    '</div>' +
                '</div>';
            footHtml = '<span>Reserva 50% de gastos fijos por quincena: <b>' + fmtPriv(bw.halfFixedReserve, true) + '</b></span>';
        } else if (ev.mode === 'bare_bones_layers') {
            const bb = ev.bareBones;
            const stageNames = { 1: 'Capa 1 \u00b7 Piso Vital', 2: 'Capa 2 \u00b7 Variables', 3: 'Capa 3 \u00b7 Excedente' };
            statusTag = stageNames[bb.activeLayer] || 'Capa 1';
            bodyHtml =
                '<div class="lumen-brule-grid-3">' +
                    '<div class="lumen-brule-cell' + (bb.activeLayer === 1 ? ' is-focus' : '') + '">' +
                        '<small>1. Piso Vital</small>' +
                        '<strong>' + fmtPriv(bb.floorAmount, true) + '</strong>' +
                        '<span class="brule-sub">' + bb.layer1Pct + '% cubierto</span>' +
                        '<div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + bb.layer1Pct + '%; background-color:#0d9488;"></div></div>' +
                    '</div>' +
                    '<div class="lumen-brule-cell' + (bb.activeLayer === 2 ? ' is-focus' : '') + '">' +
                        '<small>2. Variables</small>' +
                        '<strong>' + fmtPriv(bb.layer2Covered, true) + '</strong>' +
                        '<span class="brule-sub">' + (bb.activeLayer >= 2 ? ('de ' + fmtPriv(bb.layer2Span, true)) : 'En espera') + '</span>' +
                        '<div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + bb.layer2Pct + '%; background-color:#3b82f6;"></div></div>' +
                    '</div>' +
                    '<div class="lumen-brule-cell' + (bb.activeLayer === 3 ? ' is-focus' : '') + '">' +
                        '<small>3. Excedente</small>' +
                        '<strong style="color:' + (bb.layer3Surplus > 0 ? 'var(--sem-income)' : 'var(--text-main)') + ';">' + fmtPriv(bb.layer3Surplus, true) + '</strong>' +
                        '<span class="brule-sub">' + (bb.layer3Surplus > 0 ? ('70% ' + fmtPriv(bb.layer3Reserve70, true)) : '70/30 reserva') + '</span>' +
                        '<div class="lumen-brule-mini-track"><div class="lumen-brule-mini-fill" style="width:' + (bb.layer3Surplus > 0 ? 100 : 0) + '%; background-color:var(--sem-income);"></div></div>' +
                    '</div>' +
                '</div>';
            const pendNote = ev.pendingIncome > 0 ? (' (+' + fmtPriv(ev.pendingIncome, true) + ' por cobrar)') : '';
            footHtml = bb.missingForFloor > 0
                ? '<span>Cobrado: <b>' + fmtPriv(ev.collectedIncome, true) + '</b>' + pendNote + ' \u00b7 Faltan <b>' + fmtPriv(bb.missingForFloor, true) + '</b> para cubrir el piso.</span>'
                : (bb.layer3Surplus > 0
                    ? '<span style="color:var(--sem-income);">Piso y plan cubiertos \u2713 \u00b7 Blinda <b>' + fmtPriv(bb.layer3Reserve70, true) + '</b> (70%) y disfruta <b>' + fmtPriv(bb.layer3Free30, true) + '</b> (30%).</span>'
                    : '<span>Piso vital cubierto \u2713 con <b>' + fmtPriv(ev.collectedIncome, true) + '</b> cobrados' + pendNote + '.</span>');
        }

        card.innerHTML =
            '<div class="lumen-brule-head">' +
                '<div class="lumen-brule-head-left">' +
                    '<span class="lumen-brule-pill">' + esc(meta.shortLabel) + '</span>' +
                    '<span class="lumen-brule-status-tag">' + statusTag + '</span>' +
                '</div>' +
                headActions +
            '</div>' +
            bodyHtml +
            '<div class="lumen-brule-foot">' + footHtml + '</div>';
    };

    window.openBudgetRulesGuideModal = (focusRuleId = '') => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const catalog = typeof window.getBudgetRulesCatalog === 'function' ? window.getBudgetRulesCatalog() : [];
        if (catalog.length === 0) return;

        let modalEl = document.getElementById('budget-rules-guide-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'budget-rules-guide-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.innerHTML =
                '<div class="modal-content sim-modal-shell">' +
                    '<div class="sim-sheet-head"><button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>' +
                        '<div class="sim-sheet-head-copy">' +
                            '<h3>Reglas de Presupuesto</h3>' +
                            '<small>5 m\u00e9todos opcionales \u00b7 Qu\u00e9 son, c\u00f3mo funcionan y ejemplos</small>' +
                        '</div>' +
                        '<button type="button" id="close-budget-rules-guide-btn" class="sim-close-x" aria-label="Cerrar">\u2715</button>' +
                    '</div>' +
                    '<div class="sim-sheet-body" id="budget-rules-guide-body" style="gap:12px;"></div>' +
                '</div>';
            document.body.appendChild(modalEl);

            modalEl.addEventListener('click', (ev) => {
                if (ev.target === modalEl || ev.target.closest('#close-budget-rules-guide-btn')) {
                    modalEl.classList.add('hidden');
                    return;
                }
                const selBtn = ev.target.closest('[data-brule-apply]');
                if (selBtn) {
                    const chosen = selBtn.getAttribute('data-brule-apply') || 'none';
                    if (chosen === 'bare_bones_layers') {
                        const floorInp = modalEl.querySelector('#brule-modal-floor-input');
                        if (floorInp && floorInp.value.trim()) {
                            const parsed = typeof window.parseMoneyInput === 'function'
                                ? window.parseMoneyInput(floorInp.value)
                                : (parseFloat(floorInp.value.replace(/\./g, '').replace(',', '.')) || 0);
                            window.setBareBonesFloorAmount?.(parsed, { silent: true });
                        }
                    }
                    window.setBudgetRuleMode?.(chosen);
                    paintGuideBody();
                    return;
                }
                if (ev.target.closest('#btn-brule-modal-save-floor')) {
                    const floorInp = modalEl.querySelector('#brule-modal-floor-input');
                    const parsed = typeof window.parseMoneyInput === 'function'
                        ? window.parseMoneyInput(floorInp?.value || '0')
                        : (parseFloat(String(floorInp?.value || '0').replace(/\./g, '').replace(',', '.')) || 0);
                    window.setBareBonesFloorAmount?.(parsed);
                    paintGuideBody();
                    return;
                }
                if (ev.target.closest('#btn-brule-modal-auto-floor')) {
                    window.setBareBonesFloorAmount?.(0);
                    paintGuideBody();
                }
            });
        }

        const toneStyles = {
            blue: 'background:rgba(59,130,246,0.14); color:#3b82f6;',
            purple: 'background:rgba(139,92,246,0.14); color:#8b5cf6;',
            green: 'background:var(--sem-income-soft); color:var(--sem-income);',
            amber: 'background:var(--sem-alert-soft); color:#d97706;',
            teal: 'background:rgba(13,148,136,0.14); color:#0d9488;'
        };

        const paintGuideBody = () => {
            const bodyEl = modalEl.querySelector('#budget-rules-guide-body');
            if (!bodyEl) return;
            const curMode = financeData?.preferences?.budgetRuleMode || 'none';
            const customFloor = Math.max(0, Number(financeData?.preferences?.bareBonesFloorAmount) || 0);
            const evSnap = typeof window.evaluateActiveBudgetRule === 'function' ? window.evaluateActiveBudgetRule() : null;
            const autoFloorVal = evSnap?.bareBones?.autoFloor || 0;

            const freeCardHtml =
                '<div class="brule-guide-card' + (curMode === 'none' ? ' is-selected' : '') + '" data-brule-card="none">' +
                    '<div class="brule-guide-top">' +
                        '<div class="brule-guide-title-wrap">' +
                            '<span class="brule-guide-num" style="background:var(--surface-subtle); color:var(--text-muted);">\u2713</span>' +
                            '<div><strong style="display:block; font-size:0.875rem; color:var(--text-main);">Modo Libre (Predeterminado)</strong><small style="font-size:0.6875rem; color:var(--text-muted);">Interfaz minimalista sin tarjetas gu\u00eda adicionales</small></div>' +
                        '</div>' +
                        (curMode === 'none'
                            ? '<span class="pe-choice-pill">Activo</span>'
                            : '<button type="button" class="mini-action-btn" data-brule-apply="none" style="padding:5px 11px; font-size:0.6875rem; font-weight:800;">Usar Libre</button>') +
                    '</div>' +
                '</div>';

            const cardsHtml = catalog.map((r) => {
                const isSel = curMode === r.id;
                const exText = typeof r.buildExample === 'function' ? r.buildExample(fmtMoney) : '';
                const floorExtraHtml = r.id === 'bare_bones_layers'
                    ? '<div style="padding:9px 10px; border-radius:11px; background:var(--surface-subtle); border:1px solid var(--border-color); display:flex; flex-direction:column; gap:6px;">' +
                        '<small style="font-size:0.6875rem; font-weight:700; color:var(--text-main);">Piso vital mensual (opcional \u00b7 vac\u00edo = autom\u00e1tico: ' + esc(fmtMoney(autoFloorVal)) + ')</small>' +
                        '<div style="display:flex; gap:6px; align-items:center;">' +
                            '<input type="text" id="brule-modal-floor-input" class="money-input modal-input" inputmode="decimal" value="' + (customFloor > 0 ? esc(typeof window.formatNumberInput === 'function' ? window.formatNumberInput(customFloor) : String(Math.round(customFloor))) : '') + '" placeholder="Autom\u00e1tico (' + esc(fmtComp(autoFloorVal)) + ')" style="flex:1; min-width:0; min-height:34px; padding:5px 9px; font-size:max(16px, 1rem) !important; font-weight:700; border-radius:9px;">' +
                            '<button type="button" id="btn-brule-modal-save-floor" class="mini-action-btn" style="padding:5px 10px; font-size:0.6875rem; font-weight:800; color:#0d9488;">Fijar</button>' +
                            (customFloor > 0 ? '<button type="button" id="btn-brule-modal-auto-floor" class="mini-action-btn" style="padding:5px 9px; font-size:0.6875rem;">Auto</button>' : '') +
                        '</div>' +
                      '</div>'
                    : '';

                return (
                    '<div class="brule-guide-card' + (isSel ? ' is-selected' : '') + '" data-brule-card="' + esc(r.id) + '">' +
                        '<div class="brule-guide-top">' +
                            '<div class="brule-guide-title-wrap">' +
                                '<span class="brule-guide-num" style="' + (toneStyles[r.tone] || toneStyles.blue) + '">' + r.number + '</span>' +
                                '<div><strong style="display:block; font-size:0.875rem; color:var(--text-main);">' + esc(r.title) + '</strong></div>' +
                            '</div>' +
                            '<span class="pe-choice-pill">' + esc(r.tag) + '</span>' +
                        '</div>' +
                        '<div class="brule-guide-block"><b>\u00bfQu\u00e9 es?</b> ' + esc(r.whatIs) + '</div>' +
                        '<div class="brule-guide-block"><b>\u00bfC\u00f3mo funciona?</b> ' + esc(r.howItWorks) + '</div>' +
                        '<div class="brule-guide-example"><b>Ejemplo:</b> ' + esc(exText) + '</div>' +
                        floorExtraHtml +
                        '<div style="display:flex; justify-content:flex-end; gap:8px; padding-top:2px;">' +
                            (isSel
                                ? '<button type="button" class="mini-action-btn" data-brule-apply="none" style="padding:6px 12px; font-size:0.7188rem; font-weight:800;">\u2713 Regla activa \u00b7 Desactivar</button>'
                                : '<button type="button" class="btn btn-primary" data-brule-apply="' + esc(r.id) + '" style="width:auto; min-height:36px; padding:6px 14px; font-size:0.75rem; border-radius:10px;">Activar ' + esc(r.shortLabel) + '</button>') +
                        '</div>' +
                    '</div>'
                );
            }).join('');

            bodyEl.innerHTML = freeCardHtml + cardsHtml;
        };

        paintGuideBody();
        modalEl.classList.remove('hidden');

        requestAnimationFrame(() => {
            const bodyEl = modalEl.querySelector('#budget-rules-guide-body');
            if (focusRuleId && focusRuleId !== 'none') {
                const targetCard = bodyEl?.querySelector('[data-brule-card="' + focusRuleId + '"]');
                if (targetCard) {
                    targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    return;
                }
            }
            if (bodyEl) bodyEl.scrollTop = 0;
        });
    };

    window.addEventListener('lumen:vault-locked', () => {
        const gModal = document.getElementById('budget-rules-guide-modal');
        if (gModal) {
            gModal.classList.add('hidden');
            const b = gModal.querySelector('#budget-rules-guide-body');
            if (b) b.innerHTML = '';
        }
        const rCard = document.getElementById('budget-active-rule-card');
        if (rCard) {
            rCard.classList.add('hidden');
            rCard.innerHTML = '';
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.renderActiveBudgetRuleCard?.(), { once: true });
    } else {
        window.renderActiveBudgetRuleCard?.();
    }
})();
// ============================================================
// LIMPIEZA DE FORMULARIOS DE CATEGORÍA (GASTOS VS. INGRESOS)
// ============================================================
(() => {
    'use strict';

    const normalizePctFieldBox = (rootEl) => {
        if (!rootEl) return;
        rootEl.querySelectorAll('input[id*="pct-income"]').forEach((inp) => {
            inp.style.removeProperty('max-width');
            const flexParent = inp.parentElement;
            if (flexParent && flexParent.tagName === 'DIV' && !flexParent.classList.contains('form-group')) {
                const st = flexParent.getAttribute('style') || '';
                if (/display\s*:\s*flex/i.test(st)) {
                    flexParent.style.cssText = 'display:flex; flex-direction:column; align-items:stretch; gap:4px;';
                    const sm = flexParent.querySelector('small');
                    if (sm) {
                        sm.style.fontWeight = '500';
                        sm.style.lineHeight = '1.35';
                    }
                }
            }
        });
    };

    const syncAddCategoryTypeVisibility = () => {
        const isInc = (typeof currentBudgetType !== 'undefined' && currentBudgetType === 'income')
            || Boolean(document.getElementById('tab-budget-income')?.classList.contains('active'));
        const pctGrp = document.getElementById('new-cat-pct-income-group');
        if (pctGrp) {
            pctGrp.classList.toggle('hidden', isInc);
            if (isInc) {
                const pctInp = document.getElementById('new-cat-pct-income');
                if (pctInp && pctInp.value) {
                    pctInp.value = '';
                    pctInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        }
        normalizePctFieldBox(document.getElementById('add-category-form'));
    };

    const wrapOpenMonthlyBudgetConfig = () => {
        const origOpen = window.openMonthlyBudgetConfig;
        if (typeof origOpen === 'function' && !origOpen._cleanPctWrapped) {
            const wrapped = function (catName, type = 'expense') {
                const res = origOpen.apply(this, arguments);
                const modalEl = document.getElementById('cat-months-modal');
                if (modalEl) {
                    const isIncEdit = type === 'income';
                    normalizePctFieldBox(modalEl);
                    modalEl.querySelectorAll('input[id*="pct-income"]').forEach((inp) => {
                        const grp = inp.closest('.form-group, .glass-sub-box') || inp.parentElement;
                        if (grp) grp.classList.toggle('hidden', isIncEdit);
                        if (isIncEdit && inp.value) inp.value = '';
                    });
                }
                return res;
            };
            wrapped._cleanPctWrapped = true;
            window.openMonthlyBudgetConfig = wrapped;
        }
    };

    const bootCatFormCleanup = () => {
        syncAddCategoryTypeVisibility();
        wrapOpenMonthlyBudgetConfig();

        const origRender = window.renderBudgetView;
        if (typeof origRender === 'function' && !origRender._catFormCleanWrapped) {
            const wrappedRender = function (...args) {
                const res = origRender.apply(this, args);
                syncAddCategoryTypeVisibility();
                return res;
            };
            wrappedRender._catFormCleanWrapped = true;
            window.renderBudgetView = wrappedRender;
        }

        document.addEventListener('click', (ev) => {
            if (ev.target?.closest?.('#tab-budget-expense, #tab-budget-income, [data-bbf-type], #budget-page-view summary, #new-cat-icon-picker')) {
                setTimeout(() => {
                    syncAddCategoryTypeVisibility();
                    document.getElementById('add-category-form')?.dispatchEvent(new Event('change', { bubbles: true }));
                }, 15);
            }
        }, true);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootCatFormCleanup, { once: true });
    } else {
        bootCatFormCleanup();
    }
})();
// ============================================================
// VISTA «AHORROS» EN PRESUPUESTO + TOPE COMPLEMENTARIO % DE INGRESOS
// ============================================================
(() => {
    'use strict';

    const esc = (s) => (window.escapeHtml ? window.escapeHtml(s) : String(s ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
    const escA = (s) => (window.escapeAttr ? window.escapeAttr(s) : esc(s));

    const fmtMoney = (v) => (typeof window.formatMoney === 'function'
        ? window.formatMoney(Number(v) || 0)
        : ('$ ' + Math.round(Number(v) || 0).toLocaleString('es-CO')));
    const fmtMoneyHtml = (v) => (typeof window.formatMoneyHtml === 'function'
        ? window.formatMoneyHtml(Number(v) || 0)
        : esc(fmtMoney(v)));
    const fmtComp = (v) => (typeof window.formatCompact === 'function'
        ? window.formatCompact(Number(v) || 0)
        : fmtMoney(v));

    window._lumenBudgetSavingsViewActive = false;

    const getRefMonthIncomeNow = () => {
        const refD = (typeof viewDate !== 'undefined' && viewDate) ? viewDate : new Date();
        if (typeof window.getReferenceMonthlyIncomeForBudget === 'function') {
            return Number(window.getReferenceMonthlyIncomeForBudget(refD.getFullYear(), refD.getMonth())) || 0;
        }
        return 0;
    };

    const computePocketMonthContribution = (pocketId, monthId) => {
        if (!pocketId || !monthId || typeof financeData === 'undefined') return 0;
        let net = 0;
        (financeData.transactions || []).forEach((t) => {
            if (!t || t.isDeleted) return;
            const stripFn = typeof window.stripLeadingEmoji === 'function' ? window.stripLeadingEmoji : ((s) => String(s || ''));
            const isPaySav = t.type === 'income' && (t.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripFn(t.description || '')));
            if (t.isAdjustment && !isPaySav) return;
            const closed = typeof window.isTxClosed === 'function' ? window.isTxClosed(t) : (t.status !== 'pending');
            if (!closed) return;
            const txM = typeof window.getTxMonthId === 'function' ? window.getTxMonthId(t) : (t.monthId || '');
            if (txM !== monthId) return;
            const amt = Math.max(0, Number(t.amount) || 0);
            if (t.type === 'transfer') {
                if (String(t.toAccount || '') === String(pocketId) && String(t.account || '') !== String(pocketId)) {
                    net += amt;
                } else if (String(t.account || '') === String(pocketId) && String(t.toAccount || '') !== String(pocketId)) {
                    net -= amt;
                }
            } else if (t.type === 'income' && isPaySav && String(t.account || '') === String(pocketId)) {
                net += amt;
            } else if (t.type === 'expense' && String(t.account || '') === String(pocketId)) {
                net -= amt;
            }
        });
        return Math.max(0, Math.round(net * 100) / 100);
    };

    // --- 1. RENDERIZAR VISTA «AHORROS» EN PRESUPUESTO ---
    const syncSavingsBudgetView = () => {
        const pageEl = document.getElementById('budget-page-view');
        if (!pageEl || typeof financeData === 'undefined' || !financeData) return;

        const isLocked = Boolean(window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked'));
        const savingsActive = Boolean(window._lumenBudgetSavingsViewActive) && !isLocked;

        const filtersBar = document.getElementById('budget-bento-filters-bar');
        if (filtersBar && savingsActive) {
            const firstTrigger = filtersBar.querySelector('button');
            if (firstTrigger) {
                const pocketsCnt = Array.isArray(financeData.pockets) ? financeData.pockets.length : 0;
                const strongEl = firstTrigger.querySelector('strong');
                const countPill = firstTrigger.querySelector('.history-bento-count-pill');
                if (strongEl) strongEl.textContent = 'Ahorros';
                if (countPill) countPill.textContent = String(pocketsCnt);
            }
        }

        const addCatDetails = document.getElementById('add-category-form')?.closest('details');
        const listContainer = document.getElementById('budget-categories-list');
        const rebBanner = document.getElementById('budget-rebalance-banner');
        const ruleCard = document.getElementById('budget-active-rule-card');
        const goalCard = document.getElementById('budget-savings-goal-card');

        let savPanel = document.getElementById('budget-savings-view-panel');

        if (!savingsActive) {
            if (savPanel) savPanel.classList.add('hidden');
            if (addCatDetails) addCatDetails.classList.remove('hidden');
            if (listContainer) listContainer.classList.remove('hidden');
            return;
        }

        if (addCatDetails) addCatDetails.classList.add('hidden');
        if (listContainer) listContainer.classList.add('hidden');
        if (rebBanner) rebBanner.classList.add('hidden');
        if (ruleCard) { ruleCard.classList.add('hidden'); ruleCard.style.display = 'none'; }
        if (goalCard) { goalCard.classList.add('hidden'); goalCard.style.display = 'none'; }

        if (!savPanel) {
            savPanel = document.createElement('div');
            savPanel.id = 'budget-savings-view-panel';
            savPanel.style.cssText = 'display:flex; flex-direction:column; gap:10px; margin-top:4px;';
            if (listContainer && listContainer.parentElement === pageEl) {
                listContainer.insertAdjacentElement('beforebegin', savPanel);
            } else {
                pageEl.appendChild(savPanel);
            }

            savPanel.addEventListener('click', (ev) => {
                if (ev.target.closest('[data-bsav-open-goal]')) {
                    window.openSavingsGoalModal?.();
                    return;
                }
                if (ev.target.closest('[data-bsav-open-pockets]')) {
                    if (typeof window.openSavingsSection === 'function') {
                        window.openSavingsSection('pockets');
                    } else {
                        document.getElementById('drawer-pockets')?.click();
                    }
                    return;
                }
                const depBtn = ev.target.closest('[data-bsav-deposit-pocket]');
                if (depBtn) {
                    const pId = depBtn.getAttribute('data-bsav-deposit-pocket') || '';
                    if (pId && typeof window.openPocketAction === 'function') {
                        window.openPocketAction(pId, 'deposit');
                    }
                }
            });
        }

        savPanel.classList.remove('hidden');

        const refD = (typeof viewDate !== 'undefined' && viewDate) ? viewDate : new Date();
        const curRealD = (typeof currentDate !== 'undefined' && currentDate) ? currentDate : new Date();
        const viewMId = typeof window.getMonthId === 'function' ? window.getMonthId(refD) : '';
        const realMId = typeof window.getMonthId === 'function' ? window.getMonthId(curRealD) : '';
        const [yrNum, moNum] = String(viewMId).split('-').map(Number);
        const daysInM = (yrNum && moNum) ? new Date(yrNum, moNum, 0).getDate() : 30;
        const daysLeft = viewMId === realMId ? Math.max(1, daysInM - curRealD.getDate() + 1) : daysInM;

        const goalInfo = typeof window.evaluateMonthlySavingsGoal === 'function'
            ? window.evaluateMonthlySavingsGoal(viewMId)
            : { configured: false, targetAmount: 0, pctGoal: 0, fixedGoal: 0, refIncome: 0, pocketSavedNet: 0, flowNet: 0, achieved: 0, remaining: 0, pct: 0, rawPct: 0 };

        const pockets = Array.isArray(financeData.pockets) ? financeData.pockets : [];
        let sumPocketMonthlyQuotas = 0;
        const pocketRowsData = pockets.map((p) => {
            const m = typeof window.computePocketMetrics === 'function'
                ? window.computePocketMetrics(p)
                : { balance: (Number(p.principal) || 0) + (Number(p.yields) || 0), goal: Number(p.goal) || 0, activeQuota: Number(p.customQuota) || 0, remaining: 0 };
            const effPocketQ = (p.payrollDeduction && typeof window.getPocketPayrollMonthlyQuota === 'function')
                ? window.getPocketPayrollMonthlyQuota(p, refD)
                : (Number(m.activeQuota) || 0);
            if (effPocketQ > 0) m.activeQuota = effPocketQ;
            if (effPocketQ > 0) sumPocketMonthlyQuotas += effPocketQ;
            const savedThisMonth = computePocketMonthContribution(p.id, viewMId);
            return { pocket: p, metrics: m, savedThisMonth };
        });

        const effectiveTarget = goalInfo.configured
            ? goalInfo.targetAmount
            : Math.round(sumPocketMonthlyQuotas * 100) / 100;
        const achieved = Math.max(0, Number(goalInfo.achieved) || 0);
        const remToGoal = Math.max(0, Math.round((effectiveTarget - achieved) * 100) / 100);
        const rawPct = effectiveTarget > 0 ? Math.round((achieved / effectiveTarget) * 100) : (achieved > 0 ? 100 : 0);
        const clampedPct = Math.min(100, Math.max(0, rawPct));

        const kickerEl = document.getElementById('budget-hero-kicker');
        const availHeroEl = document.getElementById('budget-hero-available');
        const dailyMarginEl = document.getElementById('budget-hero-daily-margin');
        const actualLblEl = document.getElementById('budget-actual-label');
        const totalActualEl = document.getElementById('budget-total-actual');
        const plannedLblEl = document.getElementById('budget-planned-label');
        const totalPlannedEl = document.getElementById('budget-total-planned');
        const pctNoteEl = document.getElementById('budget-hero-pct-note');
        const globalBar = document.getElementById('budget-global-progress');

        if (kickerEl) {
            kickerEl.textContent = effectiveTarget > 0
                ? (remToGoal <= 0 ? '\u00a1Meta de ahorro cumplida!' : 'Por ahorrar este mes')
                : 'Ahorrado en el mes';
        }
        if (availHeroEl) {
            const heroNum = effectiveTarget > 0 ? (remToGoal > 0 ? remToGoal : achieved) : achieved;
            availHeroEl.innerHTML = fmtMoneyHtml(heroNum);
            availHeroEl.style.color = 'var(--hero-ink)';
            if (typeof window.fitAmountTextSize === 'function') window.fitAmountTextSize(availHeroEl, heroNum, 30, 19);
        }
        if (dailyMarginEl) {
            if (effectiveTarget > 0 && remToGoal > 0) {
                dailyMarginEl.textContent = fmtMoney(Math.round((remToGoal / daysLeft) * 100) / 100) + ' / d\u00eda para lograr la meta (' + daysLeft + 'd)';
            } else if (effectiveTarget > 0) {
                dailyMarginEl.textContent = 'Superaste tu objetivo mensual de ahorro';
            } else {
                dailyMarginEl.textContent = 'Fija una meta en $ o % de tus ingresos';
            }
        }
        if (globalBar) {
            globalBar.style.width = clampedPct + '%';
            globalBar.style.backgroundColor = 'var(--hero-accent, #00C49F)';
        }
        if (actualLblEl) actualLblEl.textContent = 'Ahorrado a hoy';
        if (totalActualEl) totalActualEl.innerHTML = fmtMoneyHtml(achieved);
        if (plannedLblEl) {
            plannedLblEl.textContent = goalInfo.configured
                ? (goalInfo.pctGoal > 0 ? ('Meta (' + goalInfo.pctGoal + '% ing.)') : 'Meta mensual')
                : (sumPocketMonthlyQuotas > 0 ? 'Cuotas bolsillos' : 'Meta mensual');
        }
        if (totalPlannedEl) totalPlannedEl.innerHTML = fmtMoneyHtml(effectiveTarget);
        if (pctNoteEl) pctNoteEl.textContent = effectiveTarget > 0 ? (rawPct + '% cumplido') : 'Sin tope fijo';

        const stripEm = typeof window.stripLeadingEmoji === 'function' ? window.stripLeadingEmoji : ((s) => String(s || ''));
        const rIcon = typeof window.renderIcon === 'function' ? window.renderIcon : (() => '');

        const goalBadge = goalInfo.configured
            ? (goalInfo.pctGoal > 0 ? (goalInfo.pctGoal + '% de tus ingresos') : 'Monto mensual fijo')
            : 'Opcional \u00b7 Sin configurar';

        const pocketsHtml = pocketRowsData.length === 0
            ? '<div class="sim-empty-state" style="padding:18px 12px;">' +
                '<strong style="font-size:0.8125rem;">A\u00fan no tienes bolsillos de ahorro</strong>' +
                '<small>Crea bolsillos por objetivo (emergencias, viaje, inversi\u00f3n) para asignarles un aporte mensual sin mezclar tus ahorros con tus gastos.</small>' +
                '<button type="button" class="btn btn-primary" data-bsav-open-pockets="1" style="width:auto; min-height:36px; padding:6px 14px; font-size:0.75rem; margin-top:4px;">+ Crear bolsillo</button>' +
              '</div>'
            : pocketRowsData.map(({ pocket: p, metrics: m, savedThisMonth }) => {
                const cleanNm = stripEm(p.name || 'Bolsillo');
                const tokens = window.LumenTheme?.resolveEntityTokens
                    ? window.LumenTheme.resolveEntityTokens(p, p.id)
                    : { softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };
                const monthTarget = m.activeQuota > 0 ? m.activeQuota : 0;
                const monthPct = monthTarget > 0 ? Math.min(100, Math.round((savedThisMonth / monthTarget) * 100)) : (savedThisMonth > 0 ? 100 : 0);
                const goalPct = m.goal > 0 ? Math.min(100, Math.round((m.balance / m.goal) * 100)) : 0;

                return (
                    '<div class="card bento-card" style="margin:0; padding:13px 14px; border-radius:17px; display:flex; flex-direction:column; gap:9px;">' +
                        '<div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">' +
                            '<div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">' +
                                '<span class="entity-icon-box" style="--entity-soft:' + escA(tokens.softBg) + '; --entity-fg:' + escA(tokens.fgOnCard) + ';">' + rIcon(p.icon || 'piggy', 18) + '</span>' +
                                '<div style="min-width:0; flex:1;">' +
                                    '<strong style="display:block; font-size:0.875rem; font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">' + esc(cleanNm) + '</strong>' +
                                    '<small style="display:block; font-size:0.6875rem; color:var(--text-muted);">Acumulado: <b class="privacy-sensitive" style="color:var(--sem-income);">' + fmtMoneyHtml(m.balance) + '</b>' + (m.goal > 0 ? (' de <span class="privacy-sensitive">' + esc(fmtComp(m.goal)) + '</span> (' + goalPct + '%)') : '') + '</small>' +
                                '</div>' +
                            '</div>' +
                            '<button type="button" class="mini-action-btn" data-bsav-deposit-pocket="' + escA(p.id) + '" style="padding:5px 11px; font-size:0.6875rem; font-weight:800; color:var(--sem-income); border-color:color-mix(in srgb, var(--sem-income) 32%, var(--border-color)); background:var(--sem-income-soft); flex-shrink:0;">+ Abonar</button>' +
                        '</div>' +
                        '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:0.7188rem; color:var(--text-muted);">' +
                            '<span>Aportado este mes: <b class="privacy-sensitive" style="color:var(--text-main);">' + fmtMoneyHtml(savedThisMonth) + '</b></span>' +
                            '<span>' + (monthTarget > 0 ? ('Cuota mes: <b class="privacy-sensitive" style="color:var(--text-main);">' + fmtMoneyHtml(monthTarget) + '</b>') : 'Aporte libre') + '</span>' +
                        '</div>' +
                        (monthTarget > 0
                            ? '<div class="lumen-brule-mini-track" style="margin-top:0;"><div class="lumen-brule-mini-fill" style="width:' + monthPct + '%; background-color:var(--sem-income);"></div></div>'
                            : '') +
                    '</div>'
                );
            }).join('');

        savPanel.innerHTML =
            '<div class="card bento-card" style="margin:0; padding:14px 15px; border-radius:18px; border-left:3.5px solid var(--sem-income); display:flex; flex-direction:column; gap:10px;">' +
                '<div style="display:flex; align-items:flex-start; justify-content:space-between; gap:10px;">' +
                    '<div style="min-width:0; flex:1;">' +
                        '<span style="display:inline-block; font-size:0.625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--sem-income); margin-bottom:2px;">' + esc(goalBadge) + '</span>' +
                        '<strong style="display:block; font-size:0.9375rem; font-weight:800; color:var(--text-main);">Meta de ahorro del mes</strong>' +
                        '<small style="display:block; font-size:0.7188rem; color:var(--text-muted); line-height:1.38; margin-top:2px;">Presupuesta tu ahorro en monto fijo ($) o como % de tus ingresos sin mezclarlo con tus gastos.</small>' +
                    '</div>' +
                    '<button type="button" class="btn btn-primary" data-bsav-open-goal="1" style="width:auto; min-height:34px; padding:5px 12px; font-size:0.7188rem; border-radius:10px; flex-shrink:0;">' + (goalInfo.configured ? 'Editar meta' : 'Fijar meta') + '</button>' +
                '</div>' +
                '<div class="lumen-brule-grid-2">' +
                    '<div class="lumen-brule-cell"><small>Traslados a bolsillos</small><strong style="color:var(--sem-income);" class="privacy-sensitive">' + fmtMoneyHtml(goalInfo.pocketSavedNet || 0) + '</strong></div>' +
                    '<div class="lumen-brule-cell"><small>Balance neto del mes</small><strong style="color:' + ((goalInfo.flowNet || 0) >= 0 ? 'var(--sem-income)' : 'var(--sem-danger)') + ';" class="privacy-sensitive">' + fmtMoneyHtml(goalInfo.flowNet || 0) + '</strong></div>' +
                '</div>' +
            '</div>' +
            '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:4px 2px 0 2px;">' +
                '<strong style="font-size:0.875rem; font-weight:800; color:var(--text-main);">Plan mensual por Bolsillos (' + pocketRowsData.length + ')</strong>' +
                '<button type="button" class="section-link-btn" data-bsav-open-pockets="1">Abrir Bolsillos \u203a</button>' +
            '</div>' +
            pocketsHtml;
    };

    const injectSavingsOptionIntoSheet = () => {
        const secView = document.getElementById('bbf-sec-view');
        const groupCard = secView?.querySelector('.hbf-group-card');
        if (!groupCard || groupCard.querySelector('[data-bbf-type="savings"]')) return;

        const archRow = groupCard.querySelector('[data-bbf-toggle="archived"]');
        const pocketsCnt = Array.isArray(financeData?.pockets) ? financeData.pockets.length : 0;
        const savActive = Boolean(window._lumenBudgetSavingsViewActive);
        const rIcon = typeof window.renderIcon === 'function' ? window.renderIcon : (() => '\u25ce');
        const svgCheck = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

        if (savActive) {
            groupCard.querySelectorAll('[data-bbf-type="expense"], [data-bbf-type="income"]').forEach((b) => {
                b.classList.remove('is-active');
                b.querySelector('.hbf-opt-check')?.remove();
            });
        }

        const savBtn = document.createElement('button');
        savBtn.type = 'button';
        savBtn.className = 'hbf-option-row' + (savActive ? ' is-active' : '');
        savBtn.setAttribute('data-bbf-type', 'savings');
        savBtn.innerHTML =
            '<span class="hbf-opt-left">' +
                '<span class="hbf-opt-icon is-inc">' + rIcon('piggy', 15) + '</span>' +
                '<span class="bbf-opt-stack">' +
                    '<span class="hbf-opt-label">Ahorros</span>' +
                    '<small class="bbf-opt-sub">Meta mensual en $ o % y cuotas de bolsillos</small>' +
                '</span>' +
            '</span>' +
            '<span class="hbf-opt-right">' +
                '<span class="history-bento-count-pill">' + pocketsCnt + '</span>' +
                (savActive ? ('<span class="hbf-opt-check" aria-hidden="true">' + svgCheck + '</span>') : '') +
            '</span>';

        if (archRow) groupCard.insertBefore(savBtn, archRow);
        else groupCard.appendChild(savBtn);
    };

    // --- 2. MODO DUAL COMPLEMENTARIO ($ FIJO | % SOBRE INGRESOS) AL CREAR Y EDITAR CATEGORÍA ---
    const mountAddCategoryDualLimitToggle = () => {
        const limitGrp = document.getElementById('new-cat-limit-group');
        const pctGrp = document.getElementById('new-cat-pct-income-group');
        if (!limitGrp || !pctGrp) return;
        pctGrp.classList.add('hidden');

        const allowPct = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_percent_income');
        const isInc = (typeof currentBudgetType !== 'undefined' && currentBudgetType === 'income')
            || Boolean(document.getElementById('tab-budget-income')?.classList.contains('active'));

        let switchBar = document.getElementById('new-cat-limit-mode-pills');
        if (!switchBar) {
            const lbl = limitGrp.querySelector('label');
            if (lbl) {
                const headWrap = document.createElement('div');
                headWrap.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:8px;';
                lbl.parentElement.insertBefore(headWrap, lbl);
                headWrap.appendChild(lbl);

                switchBar = document.createElement('div');
                switchBar.id = 'new-cat-limit-mode-pills';
                switchBar.style.cssText = 'display:inline-flex; gap:3px; padding:2px; border-radius:8px; background:var(--surface-subtle); border:1px solid var(--border-color); flex-shrink:0;';
                switchBar.innerHTML =
                    '<button type="button" data-newcat-lmode="fixed" class="active" style="appearance:none; border:none; padding:2px 8px; border-radius:6px; font-size:0.6562rem; font-weight:800; cursor:pointer; background:var(--surface-card); color:var(--text-main);">$ Fijo</button>' +
                    '<button type="button" data-newcat-lmode="pct" style="appearance:none; border:none; padding:2px 8px; border-radius:6px; font-size:0.6562rem; font-weight:800; cursor:pointer; background:transparent; color:var(--text-muted);">% Ingreso</button>';
                headWrap.appendChild(switchBar);

                let inlinePctBox = document.getElementById('new-cat-inline-pct-wrap');
                if (!inlinePctBox) {
                    inlinePctBox = document.createElement('div');
                    inlinePctBox.id = 'new-cat-inline-pct-wrap';
                    inlinePctBox.className = 'hidden';
                    inlinePctBox.innerHTML =
                        '<input type="text" id="new-cat-pct-fast-proxy" data-no-lumen-calc="1" inputmode="decimal" maxlength="6" placeholder="Ej. 25 (% m\u00e1ximo sobre tus ingresos del mes)">' +
                        '<small id="new-cat-pct-fast-hint" style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:4px; line-height:1.35;">Complemento opcional: calcula el tope autom\u00e1ticamente seg\u00fan tu ingreso mensual.</small>';
                    limitGrp.appendChild(inlinePctBox);

                    const realPctInp = document.getElementById('new-cat-pct-income');
                    const proxyInp = inlinePctBox.querySelector('#new-cat-pct-fast-proxy');
                    const hintEl = inlinePctBox.querySelector('#new-cat-pct-fast-hint');

                    const updateFastHint = () => {
                        const rawV = parseFloat(String(proxyInp.value || '').replace(',', '.')) || 0;
                        const cleanPct = rawV > 0 ? Math.min(100, Math.round(rawV * 100) / 100) : 0;
                        if (realPctInp) {
                            realPctInp.value = cleanPct > 0 ? String(cleanPct).replace('.', ',') : '';
                            realPctInp.dispatchEvent(new Event('input', { bubbles: true }));
                        }
                        const refInc = getRefMonthIncomeNow();
                        if (hintEl) {
                            if (cleanPct > 0 && refInc > 0) {
                                hintEl.innerHTML = '<b style="color:var(--accent);">' + String(cleanPct).replace('.', ',') + '%</b> equivale este mes a <b class="privacy-sensitive" style="color:var(--text-main);">' + fmtMoneyHtml(Math.round(refInc * cleanPct) / 100) + '</b>';
                            } else {
                                hintEl.textContent = 'Complemento opcional: calcula el tope autom\u00e1ticamente seg\u00fan tu ingreso mensual.';
                            }
                        }
                    };
                    proxyInp?.addEventListener('input', updateFastHint);

                    document.getElementById('add-category-form')?.addEventListener('reset', () => {
                        if (proxyInp) proxyInp.value = '';
                        setNewCatMode('fixed');
                    });
                }

                const setNewCatMode = (mode) => {
                    const usePct = mode === 'pct' && !isInc && allowPct;
                    const moneyInp = document.getElementById('new-cat-limit');
                    const fastWrap = document.getElementById('new-cat-inline-pct-wrap');
                    const realPct = document.getElementById('new-cat-pct-income');
                    const fastInp = document.getElementById('new-cat-pct-fast-proxy');
                    if (moneyInp) moneyInp.classList.toggle('hidden', usePct);
                    if (fastWrap) fastWrap.classList.toggle('hidden', !usePct);
                    if (!usePct) {
                        if (realPct) realPct.value = '';
                        if (fastInp) fastInp.value = '';
                    } else if (moneyInp) {
                        moneyInp.value = '';
                    }
                    switchBar.querySelectorAll('[data-newcat-lmode]').forEach((b) => {
                        const act = (b.getAttribute('data-newcat-lmode') === (usePct ? 'pct' : 'fixed'));
                        b.classList.toggle('active', act);
                        b.style.background = act ? 'var(--surface-card)' : 'transparent';
                        b.style.color = act ? 'var(--text-main)' : 'var(--text-muted)';
                    });
                };
                switchBar._setMode = setNewCatMode;

                switchBar.addEventListener('click', (ev) => {
                    const btn = ev.target.closest('[data-newcat-lmode]');
                    if (!btn) return;
                    setNewCatMode(btn.getAttribute('data-newcat-lmode') || 'fixed');
                });
            }
        }

        if (switchBar) {
            const hideToggle = isInc || !allowPct;
            switchBar.classList.toggle('hidden', hideToggle);
            switchBar.style.display = hideToggle ? 'none' : 'inline-flex';
            if (hideToggle && typeof switchBar._setMode === 'function') {
                switchBar._setMode('fixed');
            }
        }
    };

    const enhanceEditCategoryModalWithPct = (catName, type) => {
        const modalEl = document.getElementById('cat-months-modal');
        const genBox = document.getElementById('cat-general-limit-box');
        const budgetCard = genBox?.closest('.glass-sub-box');
        if (!modalEl || !budgetCard || typeof financeData === 'undefined') return;

        modalEl.dataset.editingCatType = type;
        modalEl.dataset.editingCatName = catName;

        const allowPct = type === 'expense' && (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('budget_percent_income'));
        let pctWrap = document.getElementById('cat-edit-pct-complement-box');

        if (!pctWrap) {
            pctWrap = document.createElement('div');
            pctWrap.id = 'cat-edit-pct-complement-box';
            pctWrap.style.cssText = 'margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--border-color);';
            pctWrap.innerHTML =
                '<div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:7px;">' +
                    '<span style="font-size:0.6875rem; font-weight:800; color:var(--text-main);">Modo de tope en esta categor\u00eda</span>' +
                    '<span class="pe-choice-pill">Complemento</span>' +
                '</div>' +
                '<div class="segmented-control" id="cat-edit-mode-segmented" style="margin-bottom:0;">' +
                    '<button type="button" class="segmented-btn active" data-catedit-mode="fixed" style="font-size:0.7188rem; padding:6px;">Monto fijo ($)</button>' +
                    '<button type="button" class="segmented-btn" data-catedit-mode="pct" style="font-size:0.7188rem; padding:6px;">% sobre ingresos</button>' +
                '</div>' +
                '<div id="cat-edit-pct-fields" class="hidden" style="margin-top:9px;">' +
                    '<label for="cat-edit-pct-income-input" style="display:block; font-size:0.6562rem; font-weight:700; color:var(--text-muted); margin-bottom:4px;">Porcentaje m\u00e1ximo sobre tus ingresos del mes (%)</label>' +
                    '<input type="text" id="cat-edit-pct-income-input" data-no-lumen-calc="1" inputmode="decimal" maxlength="6" placeholder="Ej. 25 (para 25% de tus ingresos)">' +
                    '<small id="cat-edit-pct-live-equiv" style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:5px; line-height:1.35;"></small>' +
                '</div>';
            budgetCard.insertBefore(pctWrap, budgetCard.firstChild);

            const applyEditModeUI = (mode) => {
                const usePct = mode === 'pct';
                pctWrap.dataset.activeMode = usePct ? 'pct' : 'fixed';
                pctWrap.querySelectorAll('[data-catedit-mode]').forEach((b) => {
                    b.classList.toggle('active', b.getAttribute('data-catedit-mode') === (usePct ? 'pct' : 'fixed'));
                });
                document.getElementById('cat-edit-pct-fields')?.classList.toggle('hidden', !usePct);
                Array.from(budgetCard.children).forEach((ch) => {
                    if (ch === pctWrap) return;
                    if (usePct) {
                        ch.dataset.prevHiddenByPct = ch.classList.contains('hidden') ? '1' : '0';
                        ch.classList.add('hidden');
                    } else if (ch.dataset.prevHiddenByPct !== undefined) {
                        if (ch.dataset.prevHiddenByPct === '0') ch.classList.remove('hidden');
                        delete ch.dataset.prevHiddenByPct;
                    }
                });
            };
            pctWrap._applyEditModeUI = applyEditModeUI;

            const refreshEditPctEquiv = () => {
                const inp = document.getElementById('cat-edit-pct-income-input');
                const hint = document.getElementById('cat-edit-pct-live-equiv');
                if (!inp || !hint) return;
                const val = parseFloat(String(inp.value || '').replace(',', '.')) || 0;
                const cleanP = val > 0 ? Math.min(100, Math.round(val * 100) / 100) : 0;
                const refInc = getRefMonthIncomeNow();
                if (cleanP > 0 && refInc > 0) {
                    hint.innerHTML = '<b style="color:var(--accent);">' + String(cleanP).replace('.', ',') + '%</b> de tu ingreso mensual equivale hoy a <b class="privacy-sensitive" style="color:var(--text-main);">' + fmtMoneyHtml(Math.round(refInc * cleanP) / 100) + '</b> (las dem\u00e1s categor\u00edas conservan su presupuesto normal).';
                } else {
                    hint.textContent = 'Ej. Vivienda = 25% m\u00e1ximo sobre el ingreso del mes. Convive con tus dem\u00e1s categor\u00edas en monto fijo.';
                }
            };
            pctWrap._refreshEditPctEquiv = refreshEditPctEquiv;

            pctWrap.querySelector('#cat-edit-mode-segmented')?.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-catedit-mode]');
                if (!btn) return;
                applyEditModeUI(btn.getAttribute('data-catedit-mode') || 'fixed');
                refreshEditPctEquiv();
            });
            pctWrap.querySelector('#cat-edit-pct-income-input')?.addEventListener('input', refreshEditPctEquiv);
        }

        if (!allowPct) {
            pctWrap.classList.add('hidden');
            pctWrap._applyEditModeUI?.('fixed');
            return;
        }

        pctWrap.classList.remove('hidden');
        const catObj = (financeData.categories?.expense || []).find((c) => c && c.name === catName);
        const curPct = Number(catObj?.pctOfIncome) || 0;
        const pctInp = document.getElementById('cat-edit-pct-income-input');
        if (pctInp) pctInp.value = curPct > 0 ? String(curPct).replace('.', ',') : '';
        pctWrap._applyEditModeUI?.(curPct > 0 ? 'pct' : 'fixed');
        pctWrap._refreshEditPctEquiv?.();
    };

    document.getElementById('cat-months-form')?.addEventListener('submit', () => {
        const modalEl = document.getElementById('cat-months-modal');
        const pctWrap = document.getElementById('cat-edit-pct-complement-box');
        if (!modalEl || !pctWrap || modalEl.dataset.editingCatType !== 'expense') return;

        const targetName = (document.getElementById('cat-edit-name-input')?.value || '').trim()
            || document.getElementById('cat-months-target-name')?.value || '';
        setTimeout(() => {
            const catObj = (financeData?.categories?.expense || []).find((c) => c && c.name === targetName);
            if (!catObj) return;
            const isPctMode = !pctWrap.classList.contains('hidden') && pctWrap.dataset.activeMode === 'pct';
            const rawVal = parseFloat(String(document.getElementById('cat-edit-pct-income-input')?.value || '').replace(',', '.')) || 0;
            if (isPctMode && rawVal > 0) {
                catObj.pctOfIncome = Math.min(100, Math.round(rawVal * 100) / 100);
            } else {
                delete catObj.pctOfIncome;
            }
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            window.renderBudgetView?.();
            window.updateDashboard?.();
        }, 10);
    });

    const decoratePctBadgesOnCards = () => {
        if (window._lumenBudgetSavingsViewActive || typeof financeData === 'undefined') return;
        const listEl = document.getElementById('budget-categories-list');
        if (!listEl) return;
        listEl.querySelectorAll('article.budget-cat-card').forEach((card) => {
            if (card.querySelector('.lumen-cat-pct-badge')) return;
            const cfgBtn = card.querySelector('[data-lumen-cmd="openMonthlyBudgetConfig"]');
            if (!cfgBtn) return;
            let args = null;
            try { args = JSON.parse(cfgBtn.getAttribute('data-lumen-args') || '[]'); } catch (_) {}
            if (!Array.isArray(args) || args[1] === 'income') return;
            const catObj = (financeData.categories?.expense || []).find((c) => c && c.name === args[0]);
            const pct = Number(catObj?.pctOfIncome) || 0;
            if (pct <= 0) return;
            const titleHost = card.querySelector('h4, strong');
            if (titleHost) {
                const pill = document.createElement('span');
                pill.className = 'widget-badge lumen-cat-pct-badge';
                pill.style.cssText = 'font-size:0.5938rem; padding:1px 7px; margin-left:6px; vertical-align:middle;';
                pill.textContent = String(pct).replace('.', ',') + '% ing.';
                titleHost.appendChild(pill);
            }
        });
    };

    const bootSavingsAndPctComplement = () => {
        const origRender = window.renderBudgetView;
        if (typeof origRender === 'function' && !origRender._savingsAndPctWrapped) {
            const wrapped = function (...args) {
                const res = origRender.apply(this, args);
                mountAddCategoryDualLimitToggle();
                decoratePctBadgesOnCards();
                syncSavingsBudgetView();
                return res;
            };
            wrapped._savingsAndPctWrapped = true;
            window.renderBudgetView = wrapped;
        }

        const origOpenCat = window.openMonthlyBudgetConfig;
        if (typeof origOpenCat === 'function' && !origOpenCat._pctComplementWrapped) {
            const wrappedOpen = function (catName, type = 'expense') {
                const res = origOpenCat.apply(this, arguments);
                enhanceEditCategoryModalWithPct(catName, type);
                return res;
            };
            wrappedOpen._pctComplementWrapped = true;
            window.openMonthlyBudgetConfig = wrappedOpen;
        }

        document.addEventListener('click', (ev) => {
            const bbfBtn = ev.target.closest?.('[data-bbf-type]');
            if (bbfBtn) {
                const chosenType = bbfBtn.getAttribute('data-bbf-type') || 'expense';
                if (chosenType === 'savings') {
                    ev.preventDefault();
                    ev.stopPropagation();
                    window._lumenBudgetSavingsViewActive = true;
                    document.getElementById('budget-bento-filter-modal')?.classList.add('hidden');
                    window.renderBudgetView?.();
                    return;
                }
                if (window._lumenBudgetSavingsViewActive) {
                    window._lumenBudgetSavingsViewActive = false;
                }
            }
            if (ev.target.closest?.('#tab-budget-expense, #tab-budget-income')) {
                window._lumenBudgetSavingsViewActive = false;
            }
            if (ev.target.closest?.('#budget-bento-filters-bar button')) {
                requestAnimationFrame(injectSavingsOptionIntoSheet);
            }
        }, true);

        const bodyObs = new MutationObserver(() => {
            if (document.getElementById('bbf-sec-view')) {
                injectSavingsOptionIntoSheet();
            }
        });
        if (document.body) bodyObs.observe(document.body, { childList: true, subtree: true });

        window.addEventListener('lumen:vault-locked', () => {
            window._lumenBudgetSavingsViewActive = false;
            const sp = document.getElementById('budget-savings-view-panel');
            if (sp) { sp.classList.add('hidden'); sp.innerHTML = ''; }
        });

        mountAddCategoryDualLimitToggle();
        decoratePctBadgesOnCards();
        syncSavingsBudgetView();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootSavingsAndPctComplement, { once: true });
    } else {
        bootSavingsAndPctComplement();
    }
})();

/* === BLOQUE 1B: REFERENCIAS HISTORICAS Y ALCANCE EN PRESUPUESTO === */
(() => {
    'use strict';

    const r2 = (n) => (typeof round2 === 'function' ? round2(n) : Math.round((Number(n) || 0) * 100) / 100);
    const esc = (s) => (window.escapeHtml ? window.escapeHtml(String(s ?? '')) : String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const fmtM = (v) => (typeof window.formatMoney === 'function'
        ? window.formatMoney(Number(v) || 0)
        : ('$ ' + Math.round(Number(v) || 0).toLocaleString('es-CO')));
    const fmtNumInp = (v) => (typeof window.formatNumberInput === 'function'
        ? window.formatNumberInput(Number(v) || 0)
        : String(Math.round(Number(v) || 0)));
    const parseM = (v) => (typeof window.parseMoneyInput === 'function'
        ? window.parseMoneyInput(v)
        : (parseFloat(String(v || '').replace(/\./g, '').replace(',', '.')) || 0));

    const buildMonthId = (y, mIdx) => `${y}-${String(mIdx + 1).padStart(2, '0')}`;

    const monthNameEs = (y, mIdx) => {
        const d = new Date(y, mIdx, 1);
        const raw = d.toLocaleDateString('es-CO', { month: 'long' });
        return raw ? (raw.charAt(0).toUpperCase() + raw.slice(1)) : '';
    };

    const computeCategoryHistoryReference = (catName, type = 'expense', refDate = null, dataRef = null) => {
        const data = dataRef || (typeof financeData !== 'undefined' ? financeData : null);
        if (!catName || !data || !Array.isArray(data.transactions)) {
            return { ready: false, prevMonthAmount: 0, prevMonthLabel: '', median3m: 0, sampleCount: 0, months: [] };
        }
        const baseD = refDate instanceof Date && !Number.isNaN(refDate.getTime())
            ? refDate
            : (typeof viewDate !== 'undefined' && viewDate instanceof Date ? viewDate : new Date());

        const targets = [];
        for (let k = 1; k <= 3; k++) {
            const d = new Date(baseD.getFullYear(), baseD.getMonth() - k, 1);
            targets.push({
                monthId: buildMonthId(d.getFullYear(), d.getMonth()),
                label: monthNameEs(d.getFullYear(), d.getMonth()),
                amount: 0
            });
        }
        const byMonth = Object.create(null);
        targets.forEach((t) => { byMonth[t.monthId] = t; });

        data.transactions.forEach((tx) => {
            if (!tx || tx.isDeleted || tx.isAdjustment || tx.isTripIsolated) return;
            if (tx.isSharedTrip && tx.paidBy === 'companion') return;
            const closed = typeof window.isTxClosed === 'function' ? window.isTxClosed(tx) : (tx.status !== 'pending');
            if (!closed) return;

            const txM = typeof window.getTxMonthId === 'function' ? window.getTxMonthId(tx) : String(tx.monthId || '');
            const bucket = byMonth[txM];
            if (!bucket) return;

            const amt = Math.max(0, r2(tx.amount || 0));
            if (amt <= 0) return;

            if (type === 'expense') {
                if (tx.isCxcWriteOff || String(tx.account || '').startsWith('CxC_')) return;
                if (tx.type === 'expense' && tx.category === catName) {
                    bucket.amount = r2(bucket.amount + amt);
                } else if (tx.type === 'income' && (tx.isRefund || tx.refundCategory) && tx.refundCategory === catName) {
                    bucket.amount = Math.max(0, r2(bucket.amount - amt));
                }
            } else if (type === 'income') {
                if (typeof window.isCreditSaleTx === 'function' && window.isCreditSaleTx(tx)) return;
                if (tx.type === 'income' && !(tx.isRefund || tx.refundCategory) && tx.category === catName) {
                    bucket.amount = r2(bucket.amount + amt);
                }
            }
        });

        const prev = targets[0];
        const activeSamples = targets.map((t) => t.amount).filter((v) => v > 0).sort((a, b) => a - b);
        let median3m = 0;
        if (activeSamples.length === 1) {
            median3m = activeSamples[0];
        } else if (activeSamples.length === 2) {
            median3m = r2((activeSamples[0] + activeSamples[1]) / 2);
        } else if (activeSamples.length === 3) {
            median3m = activeSamples[1];
        }
        const medianSuggested = median3m >= 10000 ? Math.round(median3m / 1000) * 1000 : r2(median3m);

        return {
            ready: prev.amount > 0 || activeSamples.length > 0,
            prevMonthAmount: r2(prev.amount),
            prevMonthLabel: prev.label,
            median3m: r2(medianSuggested),
            sampleCount: activeSamples.length,
            months: targets
        };
    };

    const computeScopedYearMonths = ({
        existingMonths = [],
        fallbackGeneral = 0,
        newValue = 0,
        scope = 'all',
        startMonthIdx = 0
    } = {}) => {
        const cleanVal = Math.max(0, r2(newValue));
        const cleanFallback = Math.max(0, r2(fallbackGeneral));
        const idx = Math.max(0, Math.min(11, parseInt(startMonthIdx, 10) || 0));
        const base = [];
        for (let i = 0; i < 12; i++) {
            const cur = Array.isArray(existingMonths) && Number.isFinite(Number(existingMonths[i]))
                ? Math.max(0, r2(existingMonths[i]))
                : cleanFallback;
            base.push(cur);
        }
        if (scope === 'this_month') {
            base[idx] = cleanVal;
            return base;
        }
        if (scope === 'from_this_month') {
            for (let i = idx; i < 12; i++) base[i] = cleanVal;
            return base;
        }
        for (let i = 0; i < 12; i++) base[i] = cleanVal;
        return base;
    };

    let _editScopeCtx = null;

    const captureCurrentCatLimitsSnapshot = () => {
        const monthlyChk = document.getElementById('cat-is-monthly-check');
        const genInp = document.getElementById('cat-general-limit-input');
        const wasMonthly = Boolean(monthlyChk?.checked);
        const initialGeneral = Math.max(0, parseM(genInp?.value || '0'));
        const months = [];
        for (let i = 0; i < 12; i++) {
            const mInp = document.getElementById(`b-m-${i}`);
            months.push(wasMonthly && mInp ? Math.max(0, parseM(mInp.value)) : initialGeneral);
        }
        return { wasMonthly, initialGeneral, months };
    };

    const computeEditableFloor = (catName, type, yearNum) => {
        if (type !== 'expense' || typeof financeData === 'undefined' || typeof getCategoryBudgetStatus !== 'function') return 0;
        const catObj = (financeData.categories?.expense || []).find((c) => c && c.name === catName);
        if (!catObj) return 0;
        const mIdx = (typeof viewDate !== 'undefined' && viewDate) ? viewDate.getMonth() : new Date().getMonth();
        const stNow = getCategoryBudgetStatus(catObj, null, mIdx, yearNum);
        let subsSum = 0;
        (catObj.subcategories || []).forEach((s) => {
            if (s && !s.isArchived) {
                subsSum = r2(subsSum + r2(getCategoryBudgetStatus(catObj, s, mIdx, yearNum).baseLimit || 0));
            }
        });
        return r2((stNow?.reservedSubs || 0) + subsSum);
    };

    const renderCategoryHistoryAndScopeUI = (catName, type = 'expense') => {
        const modalEl = document.getElementById('cat-months-modal');
        const genBox = document.getElementById('cat-general-limit-box');
        const genInp = document.getElementById('cat-general-limit-input');
        if (!modalEl || !genBox || !genInp) return;

        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            document.getElementById('cat-history-ref-slot')?.remove();
            document.getElementById('cat-limit-scope-bar')?.remove();
            _editScopeCtx = null;
            return;
        }

        const refD = (typeof viewDate !== 'undefined' && viewDate instanceof Date) ? viewDate : new Date();
        const yearBar = document.getElementById('cat-budget-year-bar');
        const selectedYr = parseInt(yearBar?.dataset?.selectedYear || String(refD.getFullYear()), 10) || refD.getFullYear();
        const snap = captureCurrentCatLimitsSnapshot();

        _editScopeCtx = {
            catName,
            type,
            selectedYr,
            viewMonthIdx: refD.getMonth(),
            viewMonthLabel: monthNameEs(refD.getFullYear(), refD.getMonth()),
            scope: 'all',
            wasMonthly: snap.wasMonthly,
            initialGeneral: snap.initialGeneral,
            initialMonths: snap.months
        };
        modalEl.dataset.limitScope = 'all';

        // 1. Referencias historicas (visible en Esencial, Intermedio y Experto)
        let refSlot = document.getElementById('cat-history-ref-slot');
        if (!refSlot) {
            refSlot = document.createElement('div');
            refSlot.id = 'cat-history-ref-slot';
            genBox.insertBefore(refSlot, genBox.firstChild);
        }
        refSlot.innerHTML = '';

        const hist = computeCategoryHistoryReference(catName, type, refD);
        const lockedFloor = computeEditableFloor(catName, type, selectedYr);

        if (hist.ready) {
            const legacyMedSlot = document.getElementById('cat-median-hint-slot');
            if (legacyMedSlot) legacyMedSlot.innerHTML = '';

            const chips = [];
            if (hist.prevMonthAmount > 0) {
                const applyVal = type === 'expense' ? Math.max(0, r2(hist.prevMonthAmount - lockedFloor)) : hist.prevMonthAmount;
                chips.push({
                    key: 'prev',
                    kicker: type === 'income' ? `Recibido en ${hist.prevMonthLabel}` : `Real en ${hist.prevMonthLabel}`,
                    displayAmt: hist.prevMonthAmount,
                    applyAmt: applyVal
                });
            }
            if (hist.median3m > 0 && hist.sampleCount >= 2) {
                const applyVal = type === 'expense' ? Math.max(0, r2(hist.median3m - lockedFloor)) : hist.median3m;
                chips.push({
                    key: 'med3',
                    kicker: `Referencia (${hist.sampleCount} meses)`,
                    displayAmt: hist.median3m,
                    applyAmt: applyVal
                });
            }

            if (chips.length > 0) {
                const floorNote = (lockedFloor > 0 && type === 'expense')
                    ? `<small class="cat-hist-ref-note">Al tocar una referencia, Lumen descuenta lo ya asignado en subcategorías o recurrentes.</small>`
                    : `<small class="cat-hist-ref-note">Toca un valor para cargarlo como tope base.</small>`;

                refSlot.innerHTML = `
                    <div class="cat-hist-ref-box">
                        <span class="cat-hist-ref-title">Referencia de tu historial</span>
                        <div class="cat-hist-ref-grid">
                            ${chips.map((ch) => `
                                <button type="button" class="cat-hist-ref-chip" data-hist-apply="${ch.applyAmt}">
                                    <small>${esc(ch.kicker)}</small>
                                    <strong class="privacy-sensitive">${esc(fmtM(ch.displayAmt))}</strong>
                                </button>
                            `).join('')}
                        </div>
                        ${floorNote}
                    </div>
                `;
            }
        }

        // 2. Selector de alcance temporal (cuando se edita en monto fijo)
        let scopeBar = document.getElementById('cat-limit-scope-bar');
        if (!scopeBar) {
            scopeBar = document.createElement('div');
            scopeBar.id = 'cat-limit-scope-bar';
            scopeBar.className = 'cat-scope-wrap';
            genInp.insertAdjacentElement('afterend', scopeBar);
        }

        const isMonthlyOn = Boolean(document.getElementById('cat-is-monthly-check')?.checked);
        scopeBar.classList.toggle('hidden', isMonthlyOn);
        const shortM = _editScopeCtx.viewMonthLabel.slice(0, 3);
        scopeBar.innerHTML = `
            <span class="cat-scope-label">Aplicar cambio a:</span>
            <div class="cat-scope-rail" role="radiogroup" aria-label="Alcance temporal del tope">
                <button type="button" class="cat-scope-btn is-active" data-cat-scope="all" aria-checked="true">Todo el año</button>
                <button type="button" class="cat-scope-btn" data-cat-scope="this_month" aria-checked="false">Solo ${esc(shortM)}</button>
                <button type="button" class="cat-scope-btn" data-cat-scope="from_this_month" aria-checked="false">De ${esc(shortM)} a Dic</button>
            </div>
        `;
    };

    const bindCategoryHistoryAndScopeEvents = () => {
        const modalEl = document.getElementById('cat-months-modal');
        const formEl = document.getElementById('cat-months-form');
        if (!modalEl || !formEl || modalEl.dataset.lumenB1bBound === '1') return;
        modalEl.dataset.lumenB1bBound = '1';

        modalEl.addEventListener('click', (ev) => {
            const histBtn = ev.target.closest('.cat-hist-ref-chip[data-hist-apply]');
            if (histBtn) {
                const rawVal = parseFloat(histBtn.getAttribute('data-hist-apply') || '0') || 0;
                const formatted = fmtNumInp(rawVal);
                const genInp = document.getElementById('cat-general-limit-input');
                const monthlyChk = document.getElementById('cat-is-monthly-check');
                if (genInp) {
                    genInp.value = formatted;
                    genInp.dispatchEvent(new Event('input', { bubbles: true }));
                }
                if (monthlyChk?.checked && _editScopeCtx) {
                    const startI = _editScopeCtx.viewMonthIdx || 0;
                    for (let i = startI; i < 12; i++) {
                        const mInp = document.getElementById(`b-m-${i}`);
                        if (mInp) mInp.value = formatted;
                    }
                }
                if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
                return;
            }

            const scopeBtn = ev.target.closest('.cat-scope-btn[data-cat-scope]');
            if (scopeBtn) {
                const nextScope = scopeBtn.getAttribute('data-cat-scope') || 'all';
                modalEl.dataset.limitScope = nextScope;
                if (_editScopeCtx) _editScopeCtx.scope = nextScope;
                modalEl.querySelectorAll('.cat-scope-btn[data-cat-scope]').forEach((b) => {
                    const active = b === scopeBtn;
                    b.classList.toggle('is-active', active);
                    b.setAttribute('aria-checked', active ? 'true' : 'false');
                });
                return;
            }

            if (ev.target.closest('#cat-budget-year-bar button')) {
                setTimeout(() => {
                    if (!_editScopeCtx) return;
                    const snap = captureCurrentCatLimitsSnapshot();
                    const yBar = document.getElementById('cat-budget-year-bar');
                    _editScopeCtx.selectedYr = parseInt(yBar?.dataset?.selectedYear || String(_editScopeCtx.selectedYr), 10) || _editScopeCtx.selectedYr;
                    _editScopeCtx.wasMonthly = snap.wasMonthly;
                    _editScopeCtx.initialGeneral = snap.initialGeneral;
                    _editScopeCtx.initialMonths = snap.months;
                }, 20);
            }
        });

        document.getElementById('cat-is-monthly-check')?.addEventListener('change', (ev) => {
            const scopeBar = document.getElementById('cat-limit-scope-bar');
            if (scopeBar) scopeBar.classList.toggle('hidden', Boolean(ev.target.checked));
            if (ev.target.checked) {
                modalEl.dataset.limitScope = 'all';
                if (_editScopeCtx) _editScopeCtx.scope = 'all';
            }
        });

        // Fase de captura: prepara los 12 meses antes del submit oficial si se eligio alcance parcial
        formEl.addEventListener('submit', () => {
            if (!_editScopeCtx) return;
            const pctWrap = document.getElementById('cat-edit-pct-complement-box');
            const isPctMode = Boolean(pctWrap && !pctWrap.classList.contains('hidden') && pctWrap.dataset.activeMode === 'pct');
            if (isPctMode) return;

            const monthlyChk = document.getElementById('cat-is-monthly-check');
            const genInp = document.getElementById('cat-general-limit-input');
            const scope = modalEl.dataset.limitScope || 'all';
            if (!monthlyChk || !genInp || monthlyChk.checked || scope === 'all') return;

            const typedVal = Math.max(0, parseM(genInp.value));
            const nextMonths = computeScopedYearMonths({
                existingMonths: _editScopeCtx.initialMonths,
                fallbackGeneral: _editScopeCtx.initialGeneral,
                newValue: typedVal,
                scope,
                startMonthIdx: _editScopeCtx.viewMonthIdx
            });

            const gridEl = document.getElementById('cat-12months-grid');
            for (let i = 0; i < 12; i++) {
                let mInp = document.getElementById(`b-m-${i}`);
                if (!mInp && gridEl) {
                    mInp = document.createElement('input');
                    mInp.type = 'hidden';
                    mInp.id = `b-m-${i}`;
                    gridEl.appendChild(mInp);
                }
                if (mInp) mInp.value = fmtNumInp(nextMonths[i]);
            }

            if (scope === 'this_month') {
                genInp.value = fmtNumInp(_editScopeCtx.initialGeneral);
            }
            monthlyChk.checked = true;
            modalEl.dataset.limitScope = 'all';
        }, true);
    };

    // 3. Aviso estacional de planeacion del proximo ano (segunda quincena de diciembre)
    const renderNextYearPlanBanner = () => {
        const listEl = document.getElementById('budget-categories-list');
        if (!listEl || !listEl.parentElement) return;

        let banner = document.getElementById('budget-nextyear-plan-banner');
        const locked = Boolean(window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked'));
        const nowD = (typeof currentDate !== 'undefined' && currentDate instanceof Date) ? currentDate : new Date();
        const isLateDec = nowD.getMonth() === 11 && nowD.getDate() >= 15;
        const nextYr = nowD.getFullYear() + 1;
        const dismissedYr = Number(financeData?.preferences?.dismissedNextYearBannerYear || 0);
        const isExpenseView = (typeof currentBudgetType === 'undefined' || currentBudgetType === 'expense') && !window._lumenBudgetSavingsViewActive;

        if (locked || !isLateDec || !isExpenseView || dismissedYr === nextYr || financeData?.isDemoMode) {
            banner?.remove();
            return;
        }

        const daysLeft = Math.max(1, 31 - nowD.getDate() + 1);
        const canAnnual = typeof window.hasLumenFeature === 'function' ? window.hasLumenFeature('budget_scales_annual') : false;

        if (!banner) {
            banner = document.createElement('div');
            banner.id = 'budget-nextyear-plan-banner';
            banner.className = 'budget-year-plan-banner';
            listEl.insertAdjacentElement('beforebegin', banner);
        }

        const iconSvg = typeof window.renderIcon === 'function' ? window.renderIcon('calendar', 16) : '';
        banner.innerHTML = `
            <div class="byp-main">
                <span class="byp-icon" aria-hidden="true">${iconSvg}</span>
                <div class="byp-copy">
                    <strong>Cierre de ${nowD.getFullYear()} · Prepara tu plan ${nextYr}</strong>
                    <small>Quedan ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'} del año. Revisa tus topes base antes de iniciar enero.</small>
                </div>
            </div>
            <div class="byp-actions">
                <button type="button" class="mini-action-btn byp-cta" data-byp-act="${canAnnual ? 'annual' : 'jan'}">${canAnnual ? `Matriz ${nextYr}` : `Abrir enero ${nextYr}`}</button>
                <button type="button" class="btn-dismiss-alert" data-byp-dismiss="${nextYr}" aria-label="Ocultar aviso">✕</button>
            </div>
        `;

        if (banner.dataset.bypBound !== '1') {
            banner.dataset.bypBound = '1';
            banner.addEventListener('click', (ev) => {
                const disBtn = ev.target.closest('[data-byp-dismiss]');
                if (disBtn) {
                    const yr = parseInt(disBtn.getAttribute('data-byp-dismiss'), 10) || nextYr;
                    if (financeData && !financeData.preferences) financeData.preferences = {};
                    if (financeData?.preferences) {
                        financeData.preferences.dismissedNextYearBannerYear = yr;
                        localStorage.setItem('myFinances', JSON.stringify(financeData));
                    }
                    banner.remove();
                    return;
                }
                const ctaBtn = ev.target.closest('[data-byp-act]');
                if (!ctaBtn) return;
                const act = ctaBtn.getAttribute('data-byp-act');
                if (act === 'annual' && typeof renderAnnualControlTable === 'function') {
                    if (typeof annualViewYear !== 'undefined') annualViewYear = nextYr;
                    document.getElementById('annual-control-modal')?.classList.remove('hidden');
                    renderAnnualControlTable();
                } else {
                    if (typeof viewDate !== 'undefined') {
                        viewDate = new Date(nextYr, 0, 1);
                    }
                    window.renderBudgetView?.();
                    window.updateDashboard?.();
                }
            });
        }
    };

    const bootBudgetBlock1B = () => {
        bindCategoryHistoryAndScopeEvents();

        const origOpen = window.openMonthlyBudgetConfig;
        if (typeof origOpen === 'function' && !origOpen._b1bWrapped) {
            const wrappedOpen = function (catName, type = 'expense') {
                const res = origOpen.apply(this, arguments);
                renderCategoryHistoryAndScopeUI(catName, type);
                return res;
            };
            wrappedOpen._b1bWrapped = true;
            window.openMonthlyBudgetConfig = wrappedOpen;
        }

        const origRender = window.renderBudgetView;
        if (typeof origRender === 'function' && !origRender._b1bWrapped) {
            const wrappedRender = function (...args) {
                const res = origRender.apply(this, args);
                renderNextYearPlanBanner();
                return res;
            };
            wrappedRender._b1bWrapped = true;
            window.renderBudgetView = wrappedRender;
        }

        window.addEventListener('lumen:vault-locked', () => {
            _editScopeCtx = null;
            document.getElementById('cat-history-ref-slot')?.remove();
            document.getElementById('budget-nextyear-plan-banner')?.remove();
        });
    };

    globalThis.LumenBudgetHistoryHelper = Object.freeze({
        computeCategoryHistoryReference,
        computeScopedYearMonths
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', bootBudgetBlock1B, { once: true });
        } else {
            bootBudgetBlock1B();
        }
    }
})();