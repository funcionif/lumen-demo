// ============================================================
// JS/VIEW-RECURRENTES.JS — GESTOR DE SUSCRIPCIONES Y RECURRENTES
// Propósito único: interfaz del Módulo 5 (listado, pausado/reanudado,
// avance de fechas, cobro/pago manual y formulario de suscripciones).
// ============================================================

(() => {

// ==========================================
// MÓDULO 5: GESTOR DE SUSCRIPCIONES
// ==========================================
const pickDefaultSubscriptionCategory = (catSelect, serviceName = '', subType = 'expense') => {
    if (!catSelect || catSelect.options.length === 0) return;
    const opts = Array.from(catSelect.options);
    const cleanName = serviceName.trim().toLowerCase();
    const cleanType = subType === 'income' ? 'income' : 'expense';

    if (cleanName) {
        if (typeof inferCategoryFromName === 'function') {
            const inferred = inferCategoryFromName(cleanName, cleanType);
            if (inferred) {
                const exact = opts.find(o => o.value === `${inferred}::General`) || opts.find(o => o.value.startsWith(`${inferred}::`));
                if (exact) { catSelect.value = exact.value; return; }
            }
        }
        if (cleanType === 'income') {
            if (/arriendo|renta|alquiler|canon|dividend|rendim|inter[eé]s/.test(cleanName)) {
                const rendOpt = opts.find(o => /rendim|renta|arriendo|otros/i.test(o.value));
                if (rendOpt) { catSelect.value = rendOpt.value; return; }
            }
            if (/honorario|freelance|asesor|cliente|venta|comisi/.test(cleanName)) {
                const honOpt = opts.find(o => /honorario|venta/i.test(o.value));
                if (honOpt) { catSelect.value = honOpt.value; return; }
            }
            if (/salario|n[oó]mina|pensi[oó]n|mesada/.test(cleanName)) {
                const salOpt = opts.find(o => /salario|n[oó]mina/i.test(o.value));
                if (salOpt) { catSelect.value = salOpt.value; return; }
            }
        } else {
            if (/gym|gimnasio|smart\s*fit|bodytech|salud|fit/.test(cleanName)) {
                const healthOpt = opts.find(o => /salud|deporte|bienestar/i.test(o.value));
                if (healthOpt) { catSelect.value = healthOpt.value; return; }
            }
            if (/nube|cloud|icloud|google|chatgpt|claude|office|microsoft|adobe|canva|dropbox|dominio|hosting|software/.test(cleanName)) {
                const techOpt = opts.find(o => /tecnolog|software|suscrip|entreten/i.test(o.value));
                if (techOpt) { catSelect.value = techOpt.value; return; }
            }
        }
    }

    if (cleanType === 'income') {
        const incOpt = opts.find(o => /honorario|venta|otros/i.test(o.value)) || opts[0];
        if (incOpt) catSelect.value = incOpt.value;
        return;
    }

    const subOpt = opts.find(o => /suscrip/i.test(o.value)) || opts.find(o => /entreten/i.test(o.value)) || opts[0];
    if (subOpt) catSelect.value = subOpt.value;
};

const populateSubFormSelectorsByType = (subType = 'expense', preserveSelection = true) => {
    const cleanType = subType === 'income' ? 'income' : 'expense';
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const accSelect = document.getElementById('new-sub-account');
    const catSelect = document.getElementById('new-sub-category');

    if (accSelect) {
        const prevAcc = preserveSelection ? accSelect.value : '';
        const eligibleAccounts = sortAlphabeticallyWithDefault(
            (financeData.customAccounts || []).filter(a => {
                if (a.category === 'asset' && !String(a.id).startsWith('CxC_')) return true;
                if (cleanType === 'expense' && a.category === 'credit_card') return true;
                return false;
            })
        );
        accSelect.innerHTML = eligibleAccounts.map(a =>
            `<option value="${escA(a.id)}">${esc(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`
        ).join('');
        if (prevAcc && eligibleAccounts.some(a => a.id === prevAcc)) {
            accSelect.value = prevAcc;
        } else if (eligibleAccounts[0]) {
            accSelect.value = eligibleAccounts[0].id;
        }
    }

    if (catSelect) {
        const prevCat = preserveSelection ? catSelect.value : '';
        catSelect.dataset.catType = cleanType;
        let html = '';
        [...(financeData.categories?.[cleanType] || [])]
            .filter(c => !c.isArchived && !c.archived)
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))
            .forEach(cat => {
                const activeSubs = Array.isArray(cat.subcategories)
                    ? [...cat.subcategories].filter(s => !s.isArchived && !s.archived).sort((a, b) => a.name.localeCompare(b.name, 'es'))
                    : [];
                if (activeSubs.length > 0) {
                    html += `<optgroup label="${escA(cleanCatName(cat.name))}">`;
                    html += `<option value="${escA(cat.name)}::General">${esc(cleanCatName(cat.name))} (General)</option>`;
                    activeSubs.forEach(sub => {
                        html += `<option value="${escA(cat.name)}::${escA(sub.name)}">↳ ${esc(cleanCatName(sub.name))}</option>`;
                    });
                    html += `</optgroup>`;
                } else {
                    html += `<option value="${escA(cat.name)}::General">${esc(cleanCatName(cat.name))}</option>`;
                }
            });
        catSelect.innerHTML = html;

        const editingId = document.getElementById('edit-sub-id')?.value || '';
        if (prevCat && Array.from(catSelect.options).some(o => o.value === prevCat)) {
            catSelect.value = prevCat;
        } else if (!editingId) {
            pickDefaultSubscriptionCategory(catSelect, document.getElementById('new-sub-name')?.value || '', cleanType);
        }
    }
};

const renderSubQuickChipsByType = (subType = 'expense') => {
    const chipsBar = document.getElementById('sub-quick-chips-bar');
    if (!chipsBar) return;
    const isInc = subType === 'income';
    const presets = isInc
        ? ['Arriendo cobrado', 'Honorarios fijos', 'Asesoría mensual', 'Mesada / Pensión', 'Rendimientos']
        : ['Internet', 'Celular', 'Administración', 'Nube', 'Streaming', 'Música', 'Gimnasio'];
    chipsBar.innerHTML = presets.map(p =>
        `<button type="button" class="sub-quick-chip" data-sub-preset="${p}" style="white-space:nowrap; flex:0 0 auto; padding:5px 10px; font-size:0.7188rem;">${p}</button>`
    ).join('');
};

const syncSubscriptionTypeAndStopUI = (forceReloadSelectors = false) => {
    const subType = document.getElementById('new-sub-type')?.value === 'income' ? 'income' : 'expense';
    const stopMode = document.getElementById('new-sub-stop-mode')?.value === 'date' ? 'date' : 'never';
    const isInc = subType === 'income';

    document.querySelectorAll('#new-sub-type-tabs .sub-type-tab').forEach(btn => {
        const active = btn.getAttribute('data-sub-type') === subType;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    document.querySelectorAll('#new-sub-stop-tabs .sub-stop-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-stop-mode') === stopMode);
    });
    document.getElementById('new-sub-end-date-wrap')?.classList.toggle('hidden', stopMode !== 'date');

    const nameLbl = document.getElementById('label-new-sub-name');
    const nameInp = document.getElementById('new-sub-name');
    const cycleLbl = document.getElementById('label-new-sub-cycle');
    const nextLbl = document.getElementById('label-new-sub-next-date');
    const accLbl = document.getElementById('label-new-sub-account');
    const resTitle = document.getElementById('label-new-sub-reserve-title');
    const resSub = document.getElementById('label-new-sub-reserve-sub');
    const autoTitle = document.getElementById('label-new-sub-autopay-title');
    const autoSub = document.getElementById('label-new-sub-autopay-sub');

    if (nameLbl) nameLbl.textContent = isInc ? 'Nombre / Fuente de Ingreso' : 'Nombre / Servicio o Gasto Fijo';
    if (nameInp) nameInp.placeholder = isInc ? 'Ej. Arriendo apto, Honorarios cliente, Mesada' : 'Ej. Internet, Celular, Nube, Administración';
    if (cycleLbl) cycleLbl.textContent = isInc ? 'Ciclo de Ingreso' : 'Ciclo de Cobro';
    if (nextLbl) nextLbl.textContent = isInc ? 'Próximo Ingreso' : 'Próximo Cobro';
    if (accLbl) accLbl.textContent = isInc ? 'Cuenta de Destino' : 'Cuenta / Tarjeta de Pago';
    if (resTitle) resTitle.textContent = 'Sincronizar con Presupuesto';
    if (resSub) resSub.textContent = isInc
        ? 'Ajusta automáticamente la meta de la subcategoría vinculada'
        : 'Ajusta automáticamente el tope de la subcategoría vinculada';
    if (autoTitle) autoTitle.textContent = isInc
        ? 'Registrar ingreso automáticamente'
        : 'Registrar pago automáticamente';
    if (autoSub) autoSub.textContent = isInc
        ? 'Lo suma en tu cuenta al llegar la fecha y te deja confirmar si el valor cambió'
        : 'Lo descuenta al llegar la fecha (si alcanza el saldo) y te deja confirmar el valor';

    renderSubQuickChipsByType(subType);
    if (forceReloadSelectors) {
        populateSubFormSelectorsByType(subType, false);
    }
};

const updateRecurringFormHelpersUI = () => {
        const allowFxProrate = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('recurring_fx_prorate');
        const subType = document.getElementById('new-sub-type')?.value === 'income' ? 'income' : 'expense';
        const cycleVal = document.getElementById('new-sub-cycle')?.value || 'monthly';
        const reserveOn = !!document.getElementById('new-sub-reserve')?.checked;
        const prorateGroup = document.getElementById('new-sub-prorate-group');
        if (prorateGroup) {
            prorateGroup.setAttribute('data-min-mode', 'expert');
            const isNonMonthly = cycleVal !== 'monthly' && cycleVal !== 'weekly';
            prorateGroup.classList.toggle('hidden', !(allowFxProrate && reserveOn && isNonMonthly));
            if (!allowFxProrate && !document.getElementById('edit-sub-id')?.value) {
                const pModeEl = document.getElementById('new-sub-prorate-mode');
                if (pModeEl) pModeEl.value = 'monthly';
            }
        }
        window.syncRecurringFormModeUI?.();

    const curr = document.getElementById('new-sub-currency')?.value || 'COP';
    const rawAmt = parseMoneyInput(document.getElementById('new-sub-amount')?.value || '0');
    const fxHint = document.getElementById('new-sub-fx-hint');
    if (fxHint) {
        if (curr !== 'COP' && rawAmt > 0 && typeof getRecurringAmountInCOP === 'function') {
            const copVal = getRecurringAmountInCOP({ amount: rawAmt, currency: curr });
            fxHint.textContent = `Equivale aprox. a ${formatMoney(copVal)} COP (según tu TRM local)`;
            fxHint.classList.remove('hidden');
        } else {
            fxHint.classList.add('hidden');
            fxHint.textContent = '';
        }
    }

    const warnBox = document.getElementById('sub-shared-subcat-warning');
    if (warnBox) {
        const editingId = document.getElementById('edit-sub-id')?.value || '';
        const rawCat = document.getElementById('new-sub-category')?.value || '';
        const inlineSub = document.getElementById('new-sub-inline-subcat-name')?.value.trim() || '';
        const [catPart, subPart] = rawCat.split('::');
        const targetSub = inlineSub || subPart || 'General';
        if (catPart && targetSub !== 'General' && typeof getRecurringLinkedToSubcat === 'function') {
            const others = getRecurringLinkedToSubcat(catPart, targetSub, true, subType).filter(s => String(s.id) !== String(editingId));
            if (others.length > 0) {
                const esc = window.escapeHtml || ((s) => String(s ?? ''));
                const otherNames = others.map(o => esc(stripLeadingEmoji(o.name))).join(', ');
                warnBox.innerHTML = `<b>Subcategoría compartida:</b> Ya tienes vinculado <b>${otherNames}</b> aquí. Si sincronizas con presupuesto, el monto sumará todos los recurrentes asociados.`;
                warnBox.classList.remove('hidden');
            } else {
                warnBox.classList.add('hidden');
            }
        } else {
            warnBox.classList.add('hidden');
        }
    }
};

document.getElementById('new-sub-type-tabs')?.addEventListener('click', (e) => {
    const tab = e.target.closest('.sub-type-tab[data-sub-type]');
    const typeInp = document.getElementById('new-sub-type');
    if (!tab || !typeInp) return;
    e.stopPropagation();
    const nextType = tab.getAttribute('data-sub-type') === 'income' ? 'income' : 'expense';
    if (typeInp.value === nextType) return;
    typeInp.value = nextType;
    const catSelect = document.getElementById('new-sub-category');
    if (catSelect) catSelect.dataset.userEdited = '0';
    syncSubscriptionTypeAndStopUI(true);
    updateRecurringFormHelpersUI();
    window.renderLumiQuincenaTipSub?.();
});

document.getElementById('new-sub-stop-tabs')?.addEventListener('click', (e) => {
    const tab = e.target.closest('.sub-stop-tab[data-stop-mode]');
    const stopInp = document.getElementById('new-sub-stop-mode');
    if (!tab || !stopInp) return;
    e.stopPropagation();
    const mode = tab.getAttribute('data-stop-mode') === 'date' ? 'date' : 'never';
    stopInp.value = mode;
    if (mode === 'never') {
        const endInp = document.getElementById('new-sub-end-date');
        if (endInp) endInp.value = '';
    }
    syncSubscriptionTypeAndStopUI(false);
});

document.getElementById('btn-toggle-inline-subcat')?.addEventListener('click', () => {
    const box = document.getElementById('new-sub-inline-subcat-box');
    const inp = document.getElementById('new-sub-inline-subcat-name');
    if (!box) return;
    const willOpen = box.classList.contains('hidden');
    box.classList.toggle('hidden', !willOpen);
    if (willOpen && inp) {
        if (!inp.value) inp.value = document.getElementById('new-sub-name')?.value.trim() || '';
        setTimeout(() => inp.focus(), 60);
    } else if (inp) {
        inp.value = '';
    }
    updateRecurringFormHelpersUI();
});

['new-sub-cycle', 'new-sub-reserve', 'new-sub-currency', 'new-sub-amount', 'new-sub-category', 'new-sub-inline-subcat-name'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', updateRecurringFormHelpersUI);
    document.getElementById(id)?.addEventListener('input', updateRecurringFormHelpersUI);
});

window.renderSubscriptionsView = () => {
    const listContainer = document.getElementById('subscriptions-list-container');
    if (!listContainer) return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const modalTitleEl = document.querySelector('#subscriptions-modal h2, #subscriptions-modal h3');
    if (modalTitleEl) modalTitleEl.innerText = 'Recurrentes';

    const formTitleEl = document.getElementById('sub-form-title');
    const editingId = document.getElementById('edit-sub-id')?.value || '';
    if (formTitleEl && !editingId) formTitleEl.innerText = 'Nuevo recurrente';

    const currentFormSubType = document.getElementById('new-sub-type')?.value === 'income' ? 'income' : 'expense';
    const catSelect = document.getElementById('new-sub-category');
    populateSubFormSelectorsByType(currentFormSubType, true);

    if (catSelect && !catSelect.dataset.userBound) {
        catSelect.dataset.userBound = '1';
        catSelect.addEventListener('change', () => {
            catSelect.dataset.userEdited = '1';
            updateRecurringFormHelpersUI();
        });
    }

    const nameInput = document.getElementById('new-sub-name');
    if (nameInput && !nameInput.dataset.autoCatBound) {
        nameInput.dataset.autoCatBound = '1';
        nameInput.addEventListener('input', () => {
            const cType = document.getElementById('new-sub-type')?.value === 'income' ? 'income' : 'expense';
            if (catSelect && catSelect.dataset.userEdited !== '1') {
                pickDefaultSubscriptionCategory(catSelect, nameInput.value, cType);
            }
        });
    }

    const nextDateInput = document.getElementById('new-sub-next-date');
    if (nextDateInput && !editingId && !nextDateInput.value) {
        nextDateInput.value = currentDate.toLocaleDateString('en-CA');
    }

    if (!window._lumenSubDrawerTrackerInit) {
        window._lumenSubDrawerTrackerInit = true;
        document.addEventListener('click', (ev) => {
            if (ev.target?.closest?.('#drawer-subscriptions')) {
                window._lumenSubOpenedFromDrawerAt = Date.now();
            }
        }, true);
    }

    const subModalEl = document.getElementById('subscriptions-modal');
    const subModalContent = document.querySelector('#subscriptions-modal .modal-content');
    if (subModalEl) {
        subModalEl.dataset.returnDrawer = (Date.now() - (window._lumenSubOpenedFromDrawerAt || 0)) < 1000 ? '1' : '0';
    }
    if (subModalContent && !subModalContent.dataset.fixedHeaderInit) {
        subModalContent.dataset.fixedHeaderInit = '1';
        listContainer.style.maxHeight = 'none';
        listContainer.style.overflowY = 'visible';
        listContainer.style.marginBottom = '0';

        const headerEl = subModalContent.querySelector('.sim-sheet-head, .modal-header');
        const bodyNodes = Array.from(subModalContent.children).filter(el => el !== headerEl);
        const scrollBody = document.createElement('div');
        scrollBody.className = 'sim-sheet-body';
        bodyNodes.forEach(n => scrollBody.appendChild(n));

        subModalContent.classList.add('sim-modal-shell');
        subModalContent.appendChild(scrollBody);

        document.getElementById('back-subscriptions-modal-btn')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            subModalEl?.classList.add('hidden');
            if (subModalEl?.dataset.returnDrawer === '1' && typeof openSideDrawer === 'function') {
                openSideDrawer();
            }
        });
    }

    const subForm = document.getElementById('new-subscription-form');
    if (subForm) {
        let chipsBar = document.getElementById('sub-quick-chips-bar');
        if (!chipsBar) {
            chipsBar = document.createElement('div');
            chipsBar.id = 'sub-quick-chips-bar';
            chipsBar.className = 'sub-quick-chips';
            chipsBar.style.cssText = 'display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px; width:100%; overflow:visible;';
            chipsBar.addEventListener('click', (e) => {
                const chip = e.target.closest('[data-sub-preset]');
                if (!chip) return;
                const presetName = chip.getAttribute('data-sub-preset');
                const cType = document.getElementById('new-sub-type')?.value === 'income' ? 'income' : 'expense';
                if (nameInput) nameInput.value = presetName;
                const cycleEl = document.getElementById('new-sub-cycle');
                if (cycleEl) cycleEl.value = 'monthly';
                if (catSelect) {
                    catSelect.dataset.userEdited = '0';
                    pickDefaultSubscriptionCategory(catSelect, presetName, cType);
                }
                document.getElementById('new-sub-amount')?.focus();
            });
            const typeTabsEl = document.getElementById('new-sub-type-tabs');
            if (typeTabsEl) typeTabsEl.insertAdjacentElement('afterend', chipsBar);
            else subForm.prepend(chipsBar);
        }
        chipsBar.classList.toggle('hidden', !!editingId);

        const submitBtn = subForm.querySelector('button[type="submit"]');
        const cancelBtn = document.getElementById('btn-sub-cancel');
        const deleteBtn = document.getElementById('btn-sub-delete');
        const actionsRow = submitBtn?.parentElement;
        if (actionsRow && !actionsRow.dataset.layoutNormalized) {
            actionsRow.dataset.layoutNormalized = '1';
            actionsRow.style.cssText = 'display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:12px; width:100%;';
            if (submitBtn) {
                submitBtn.style.gridColumn = '1 / -1';
                submitBtn.style.width = '100%';
                submitBtn.style.order = '-1';
                submitBtn.style.minHeight = '42px';
            }
            if (cancelBtn) {
                cancelBtn.style.width = '100%';
                cancelBtn.style.minHeight = '40px';
            }
            if (deleteBtn) {
                deleteBtn.style.width = '100%';
                deleteBtn.style.minHeight = '40px';
            }
        }
    }

    syncSubscriptionTypeAndStopUI(false);
    updateRecurringFormHelpersUI();

    const syncSubsHeroTotals = (monthlyVal, annualVal) => {
        const monthlyEl = document.getElementById('subs-monthly-total');
        if (monthlyEl) {
            monthlyEl.innerHTML = formatMoneyHtml(monthlyVal);
            monthlyEl.className = 'hero-amount privacy-sensitive';
            monthlyEl.style.color = 'var(--hero-ink)';
            if (typeof fitAmountTextSize === 'function') {
                fitAmountTextSize(monthlyEl, monthlyVal, 26, 18);
            }
        }
        const annualEl = document.getElementById('subs-annual-total');
        if (annualEl) {
            annualEl.innerHTML = formatMoneyHtml(annualVal);
            annualEl.className = 'privacy-sensitive';
            annualEl.style.color = 'var(--hero-ink)';
        }
    };

    let totalMonthlyExp = 0, totalAnnualExp = 0;
    let totalMonthlyInc = 0, totalAnnualInc = 0;
    const allSubs = financeData.subscriptions || [];
    const activeSubs = allSubs.filter(s => s.status === 'active');
    const pausedSubs = allSubs.filter(s => s.status === 'paused');
    const currMonthId = getMonthId(currentDate);
    const incSummaryStrip = document.getElementById('subs-income-summary-strip');

    if (activeSubs.length === 0 && pausedSubs.length === 0) {
        listContainer.innerHTML = '<div class="extra-widget-empty">No tienes pagos ni ingresos recurrentes registrados.</div>';
        syncSubsHeroTotals(0, 0);
        incSummaryStrip?.classList.add('hidden');
        return;
    }

    const cycleLabels = { monthly: 'mes', bimonthly: 'bim', quarterly: 'trim', semiannual: 'sem', annual: 'año', weekly: 'sem.' };
    const htmlParts = [];

    if (activeSubs.length === 0) {
        htmlParts.push('<div class="extra-widget-empty">No tienes recurrentes activos en este momento.</div>');
    }

    let totalPatrimonialAnnual = 0;
    const expenseCatalog = financeData.categories?.expense || [];
    const incomeCatalog = financeData.categories?.income || [];

    [...activeSubs].sort((a, b) => new Date(a.nextBillingDate) - new Date(b.nextBillingDate)).forEach(sub => {
        const isPatrimonial = !!sub.isPatrimonialOnly;
        const isInc = !isPatrimonial && sub.type === 'income';
        const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
        const monthlyEquiv = typeof getRecurringMonthlyEquiv === 'function' ? getRecurringMonthlyEquiv(sub) : amtCop;

        if (isPatrimonial) {
            totalPatrimonialAnnual = round2(totalPatrimonialAnnual + amtCop);
        } else if (isInc) {
            const annualBaseEquiv = (sub.isPayrollAuto && Number(sub.payrollBaseAmount) > 0)
                ? round2(sub.payrollBaseAmount)
                : monthlyEquiv;
            totalMonthlyInc = round2(totalMonthlyInc + monthlyEquiv);
            totalAnnualInc = round2(totalAnnualInc + round2(annualBaseEquiv * 12));
        } else {
            totalMonthlyExp = round2(totalMonthlyExp + monthlyEquiv);
            totalAnnualExp = round2(totalAnnualExp + round2(monthlyEquiv * 12));
        }

        const paidThisMonth = typeof isRecurringPaidInMonth === 'function' && isRecurringPaidInMonth(sub, currMonthId);
        let diffDays = 999, badgeHtml = '', dateLabel = '';
        if (sub.nextBillingDate) {
            const [y, m, d] = sub.nextBillingDate.split('-').map(Number);
            const nextDate = new Date(y, m - 1, d, 8, 30, 0);
            dateLabel = `${d} ${nextDate.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')}.`;
            diffDays = Math.ceil((nextDate - currentDate) / (1000 * 3600 * 24));
            if (paidThisMonth && diffDays > 7) {
                badgeHtml = `<span class="widget-badge good" style="font-size:0.5938rem; padding:2px 6px;">${isPatrimonial ? 'Consignado ✓' : (isInc ? 'Recibido ✓' : 'Pagado ✓')}</span>`;
            } else if (diffDays < 0) {
                badgeHtml = `<span class="widget-badge danger" style="font-size:0.5938rem; padding:2px 6px;">${isPatrimonial ? 'Por consignar' : (isInc ? 'Pendiente' : 'Vencido')}</span>`;
            } else if (diffDays === 0) {
                badgeHtml = `<span class="widget-badge warn" style="font-size:0.5938rem; padding:2px 6px;">Hoy</span>`;
            } else if (diffDays <= 7) {
                badgeHtml = `<span class="widget-badge warn" style="font-size:0.5938rem; padding:2px 6px;">En ${diffDays}d</span>`;
            } else {
                badgeHtml = `<span class="widget-badge neutral" style="font-size:0.5938rem; padding:2px 6px;">${esc(dateLabel)}</span>`;
            }
        }

        const cleanTitle = stripLeadingEmoji(sub.name || '').trim();
        const accObj = isPatrimonial ? null : getAccountObj(sub.accountId);
        const accLabel = isPatrimonial
            ? 'Fondo de Cesantías'
            : (accObj ? stripLeadingEmoji(accObj.name) : '');
        const sCat = cleanCatName(String(sub.category || '').split('::')[0] || ((isInc || isPatrimonial) ? 'Ingresos' : 'Gastos'));
        const rawSubName = (sub.subcategory && sub.subcategory !== 'General') ? cleanCatName(sub.subcategory).trim() : '';
        const showSubName = rawSubName && rawSubName.toLowerCase() !== cleanTitle.toLowerCase();
        const routeText = showSubName ? `${sCat} › ${rawSubName}` : sCat;

        const catPool = isInc ? incomeCatalog : expenseCatalog;
        const catObj = catPool.find(c => cleanCatName(c.name || '') === sCat);
        const tokens = isPatrimonial
            ? { softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' }
            : (window.LumenTheme?.resolveEntityTokens
                ? window.LumenTheme.resolveEntityTokens(catObj, catObj?.name || sCat || sub.id)
                : { softBg: isInc ? 'var(--sem-income-soft)' : 'var(--surface-subtle)', fgOnCard: isInc ? 'var(--sem-income)' : 'var(--accent)' });

        const iconSvg = isPatrimonial
            ? renderIcon('piggy', 17)
            : getCategoryIcon(sCat, isInc ? 'income' : 'expense');

        // Máximo 2 indicadores visuales clave; el resto va limpio en la línea de detalle
    const badges = [];
    if (badgeHtml) badges.push(badgeHtml);
    if (sub.isPayrollAuto && Number(sub.appliedAdvanceOffset) > 0) {
        badges.push(`<span class="widget-badge warn" style="font-size:0.5938rem; padding:2px 6px;">Anticipo -${esc(formatCompact(sub.appliedAdvanceOffset))}</span>`);
    } else if (sub.autoPay && !isPatrimonial) {
        badges.push('<span class="widget-badge" style="font-size:0.5938rem; padding:2px 6px;">Auto</span>');
    } else if (isPatrimonial) {
        badges.push('<span class="widget-badge" style="font-size:0.5938rem; padding:2px 6px;">Fondo</span>');
    } else if (isInc) {
        badges.push('<span class="widget-badge good" style="font-size:0.5938rem; padding:2px 6px;">Ingreso</span>');
    } else if (sub.currency && sub.currency !== 'COP') {
        badges.push(`<span class="widget-badge neutral" style="font-size:0.5938rem; padding:2px 6px;">${esc(sub.currency)} ${sub.amount}</span>`);
    } else if (sub.reserveInBudget) {
        badges.push(`<span class="widget-badge good" style="font-size:0.5938rem; padding:2px 6px;">${sub.prorateMode === 'billing_month' && sub.cycle !== 'monthly' ? 'Ptto mes' : 'Ptto sinc.'}</span>`);
    }

    const subMetaParts = [routeText];
    if (accLabel) subMetaParts.push(accLabel);
    if (sub.isPayrollAuto) subMetaParts.push('Nómina');
    if (sub.reserveInBudget && badges.every(b => !/Ptto/.test(b))) subMetaParts.push('En presupuesto');
    if (sub.currency && sub.currency !== 'COP' && badges.every(b => !b.includes(sub.currency))) subMetaParts.push(`${sub.currency} ${sub.amount}`);

    const rightSubParts = [];
    if (dateLabel && (diffDays <= 7 || paidThisMonth)) rightSubParts.push(`Próx: ${dateLabel}`);
    if (sub.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.endDate))) {
        const [ey, em, ed] = String(sub.endDate).split('-').map(Number);
        const endDt = new Date(ey, em - 1, ed);
        const endShort = `${ed} ${endDt.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')}. ${ey !== currentDate.getFullYear() ? ey : ''}`.trim();
        rightSubParts.push(`Hasta ${endShort}`);
    }

    const isDueSoon = !paidThisMonth && diffDays <= 7;
    const subIdArg = escA(JSON.stringify([sub.id]));
    const actionBtnText = isPatrimonial ? 'Consignar' : (isInc ? 'Recibir' : 'Pagar');
    const amtStyle = isPatrimonial
        ? 'color:var(--accent);'
        : (isInc ? 'color:var(--sem-income);' : '');
    const cycUnit = cycleLabels[sub.cycle] || 'mes';

    htmlParts.push(`
        <article class="sub-mate-card">
            <div class="sub-mate-top">
                <div class="sub-item-left">
                    <span class="entity-icon-box" style="--entity-soft:${escA(tokens.softBg)}; --entity-fg:${escA(tokens.fgOnCard)};">
                        ${iconSvg}
                    </span>
                    <div class="sub-item-copy">
                        <div class="sub-item-title">${esc(cleanTitle)}</div>
                        <div class="sub-item-meta">${esc(subMetaParts.join(' · '))}</div>
                    </div>
                </div>
                <div class="sub-item-right">
                    <strong class="sub-item-price privacy-sensitive" style="${amtStyle}">${isInc ? '+' : ''}${formatMoneyHtml(amtCop)}<span class="subs-cycle-unit">/${cycUnit}</span></strong>
                    ${rightSubParts.length > 0 ? `<span class="sub-item-due-sub">${esc(rightSubParts.join(' · '))}</span>` : ''}
                </div>
            </div>
            <div class="sub-mate-footer">
                <div class="sub-mate-badges">${badges.slice(0, 2).join('')}</div>
                <div class="sub-mate-actions">
                    <button type="button" class="sub-more-btn" data-sub-more-toggle="1" aria-expanded="false" aria-label="Más opciones" title="Editar o pausar">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>
                    </button>
                    <button type="button" data-lumen-cmd="processSubscriptionPayment" data-lumen-args="${subIdArg}" class="mini-action-btn" style="${isDueSoon ? 'background-color:var(--accent); color:var(--accent-ink); border-color:transparent; font-weight:800;' : 'font-weight:800; color:var(--text-main);'} padding:0 12px;">${actionBtnText}</button>
                </div>
            </div>
            <div class="sub-drawer-actions hidden">
                <button type="button" data-lumen-cmd="editSubscription" data-lumen-args="${subIdArg}" class="mini-action-btn" style="color:var(--accent-text, var(--accent));">Editar</button>
                <button type="button" data-lumen-cmd="toggleSubscriptionPause" data-lumen-args="${subIdArg}" class="mini-action-btn" style="color:var(--text-muted);">Pausar</button>
            </div>
        </article>`);
    });

    if (pausedSubs.length > 0) {
        const pausedItemsHtml = pausedSubs.map(sub => {
            const subIdArg = escA(JSON.stringify([sub.id]));
            const isPatrimonial = !!sub.isPatrimonialOnly;
            const isInc = !isPatrimonial && sub.type === 'income';
            const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
            const stateNote = sub.completedByEndDate ? 'Finalizado por vigencia' : 'Pausado';
            const extraKind = isPatrimonial ? 'Fondo · ' : '';
            const cycUnit = cycleLabels[sub.cycle] || 'mes';
            return `
            <article class="sub-mate-card is-paused" style="margin-bottom:7px;">
                <div class="sub-mate-top">
                    <div class="sub-item-copy">
                        <div class="sub-item-title">${esc(stripLeadingEmoji(sub.name))}</div>
                        <div class="sub-item-meta">${extraKind}${stateNote}</div>
                    </div>
                    <div class="sub-item-right">
                        <strong class="sub-item-price is-zero privacy-sensitive">${isInc ? '+' : ''}${formatMoneyHtml(amtCop)}<span class="subs-cycle-unit">/${cycUnit}</span></strong>
                    </div>
                </div>
                <div class="sub-mate-footer">
                    <span class="sub-item-meta">Inactivo</span>
                    <div class="sub-mate-actions">
                        <button type="button" data-lumen-cmd="toggleSubscriptionPause" data-lumen-args="${subIdArg}" class="mini-action-btn" style="color:var(--sem-income); font-weight:800;">Reanudar</button>
                        <button type="button" data-lumen-cmd="editSubscription" data-lumen-args="${subIdArg}" class="mini-action-btn">Editar</button>
                    </div>
                </div>
            </article>`;
        }).join('');

        htmlParts.push(`
            <details class="changelog-accordion" style="margin-top:8px;">
                <summary style="font-size:0.7188rem; color:var(--text-muted); font-weight:700;">
                    <span>Recurrentes pausados / finalizados (${pausedSubs.length})</span>
                    <span>▾</span>
                </summary>
                <div style="margin-top:9px;">${pausedItemsHtml}</div>
            </details>
        `);
    }

    listContainer.innerHTML = htmlParts.join('');
if (!listContainer.dataset.subMoreBound) {
    listContainer.dataset.subMoreBound = '1';
    listContainer.addEventListener('click', (ev) => {
        const moreBtn = ev.target.closest('[data-sub-more-toggle]');
        if (!moreBtn) return;
        ev.stopPropagation();
        const card = moreBtn.closest('.sub-mate-card');
        const drawer = card?.querySelector('.sub-drawer-actions');
        if (!drawer) return;
        const willOpen = drawer.classList.contains('hidden');
        listContainer.querySelectorAll('.sub-drawer-actions').forEach(d => d.classList.add('hidden'));
        listContainer.querySelectorAll('[data-sub-more-toggle]').forEach(b => {
            b.classList.remove('is-open');
            b.setAttribute('aria-expanded', 'false');
        });
        if (willOpen) {
            drawer.classList.remove('hidden');
            moreBtn.classList.add('is-open');
            moreBtn.setAttribute('aria-expanded', 'true');
        }
    });
}
syncSubsHeroTotals(totalMonthlyExp, totalAnnualExp);

    if (incSummaryStrip) {
        if (totalMonthlyInc > 0 || totalPatrimonialAnnual > 0) {
            incSummaryStrip.classList.remove('hidden');
            const liqPart = totalMonthlyInc > 0
                ? `<div class="subs-inc-row">
                       <div class="subs-inc-copy">
                           <span class="subs-inc-title">Ingresos fijos</span>
                           <small class="subs-inc-sub privacy-sensitive">Anual: +${formatMoney(totalAnnualInc)}</small>
                       </div>
                       <strong class="subs-inc-val positive privacy-sensitive">+${formatMoneyHtml(totalMonthlyInc)}<span class="subs-cycle-unit">/mes</span></strong>
                   </div>`
                : '';
            const patPart = totalPatrimonialAnnual > 0
                ? `<div class="subs-inc-row is-patrimonial">
                       <span class="subs-pat-title">Fondo de Cesantías (no líquido)</span>
                       <strong class="subs-pat-val privacy-sensitive">${formatMoneyHtml(totalPatrimonialAnnual)}<span class="subs-cycle-unit">/año</span></strong>
                   </div>`
                : '';
            incSummaryStrip.innerHTML = `${liqPart}${patPart}`;
        } else {
            incSummaryStrip.classList.add('hidden');
            incSummaryStrip.innerHTML = '';
        }
    }
};

window.toggleSubscriptionPause = (subId) => {
    const sub = financeData.subscriptions.find(s => String(s.id) === String(subId));
    if (!sub) return;
    sub.status = sub.status === 'paused' ? 'active' : 'paused';
    if (sub.status === 'active') {
        delete sub.completedByEndDate;
    }

    const subType = sub.type === 'income' ? 'income' : 'expense';
    if (sub.reserveInBudget && sub.subcategory && sub.subcategory !== 'General') {
        const catObj = (financeData.categories?.[subType] || []).find(c => c.name === sub.category);
        const subObj = catObj?.subcategories?.find(x => x.name === sub.subcategory);
        if (subObj) {
            if (sub.status === 'paused') {
                const others = typeof getRecurringLinkedToSubcat === 'function'
                    ? getRecurringLinkedToSubcat(sub.category, sub.subcategory, true, subType)
                    : [];
                if (others.length === 0) {
                    sub._savedSubcatLimit = subObj.limit || 0;
                    subObj.limit = 0;
                    subObj.isMonthly = false;
                    subObj.months = [];
                } else if (typeof syncRecurringToBudgetSubcat === 'function') {
                    syncRecurringToBudgetSubcat(others[0]);
                }
            } else if (typeof syncRecurringToBudgetSubcat === 'function') {
                syncRecurringToBudgetSubcat(sub);
            }
        }
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    updateDashboard();
    renderSubscriptionsView();
    renderBudgetView();
};

window.advanceSubscriptionNextDate = (sub, fallbackDateStr = null) => {
    if (!sub) return;
    if (typeof advanceRecurringDatePure === 'function') {
        advanceRecurringDatePure(sub, fallbackDateStr);
        return;
    }
    const baseStr = sub.nextBillingDate || fallbackDateStr || currentDate.toLocaleDateString('en-CA');
    const [y, m, d] = baseStr.split('-').map(Number);
    const addClampedMonths = (monthsDelta) => {
        const probe = new Date(y, (m - 1) + monthsDelta, 1);
        const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
        return new Date(probe.getFullYear(), probe.getMonth(), Math.min(d, maxD));
    };
    let nextD = new Date(y, m - 1, d);
    if (sub.cycle === 'monthly') nextD = addClampedMonths(1);
    else if (sub.cycle === 'bimonthly') nextD = addClampedMonths(2);
    else if (sub.cycle === 'quarterly') nextD = addClampedMonths(3);
    else if (sub.cycle === 'semiannual') nextD = addClampedMonths(6);
    else if (sub.cycle === 'annual') nextD = addClampedMonths(12);
    else if (sub.cycle === 'weekly') nextD.setDate(nextD.getDate() + 7);
    sub.nextBillingDate = nextD.toLocaleDateString('en-CA');
};

window.processSubscriptionPayment = (subId, opts = {}) => {
    const sub = financeData.subscriptions.find(s => String(s.id) === String(subId));
    if (!sub) return;
    const subType = sub.type === 'income' ? 'income' : 'expense';
    const isInc = subType === 'income';
    const now = new Date();
    const txDateStr = sub.nextBillingDate || now.toLocaleDateString('en-CA');

    if (!opts?.immediate && (sub.isPayrollAuto || sub.isPatrimonialOnly) && typeof openQuickIncomeModal === 'function') {
        const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
        const targetMonth = /^\d{4}-\d{2}/.test(txDateStr) ? txDateStr.slice(0, 7) : getMonthId(now);
        const billYear = parseInt(txDateStr.slice(0, 4), 10) || now.getFullYear();
        const pk = String(sub.payrollKind || '');

        if (sub.isPatrimonialOnly || pk === 'cesantias') {
            const cYr = Number(sub.causationYear) || (billYear - 1);
            openQuickIncomeModal({
                title: 'Consignar Cesantías Anuales',
                subtitle: `Causadas ${cYr} - Fondo de Cesantías`,
                category: 'Cesantías e Intereses',
                benefitType: 'cesantias',
                description: `Cesantías Anuales (${cYr})`,
                amount: amtCop,
                defaultMonth: targetMonth,
                defaultCesantiasMode: 'fund',
                linkedSubscriptionId: sub.id,
                causationYear: cYr
            });
            return;
        }

        if (pk === 'salary_m' || pk === 'salary_1q' || pk === 'salary_2q') {
            const salCfg = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null) : null);
            const pCode = pk === 'salary_1q' ? '1Q' : (pk === 'salary_2q' ? '2Q' : 'M');
            let mObj = null;
            if (salCfg && Number(salCfg.basicSalary) > 0 && typeof calculateLaborMetrics === 'function') {
                const compDays = round2(salCfg.vacDaysCompensated || salCfg.vacDaysComp || 0);
                mObj = calculateLaborMetrics({ ...salCfg, _combinedVacDays: true, vacDaysComp: compDays, vacDaysTaken: round2((salCfg.vacDaysTaken || 0) + compDays) }, new Date(`${targetMonth}-15T12:00:00`));
            }
            const salCat = (financeData.categories?.income || []).find(c => stripLeadingEmoji(c.name) === 'Salario / Nómina');
            openQuickIncomeModal({
                title: 'Registrar Pago de Nómina',
                subtitle: pCode === 'M' ? 'Abono de salario neto' : `Quincena ${pCode} programada`,
                category: salCat ? salCat.name : 'Salario / Nómina',
                description: pCode === 'M' ? 'Pago Nómina' : `Pago Nómina (${pCode})`,
                amount: amtCop,
                isBiweeklyPayroll: pCode !== 'M',
                metrics: mObj,
                defaultMonth: targetMonth,
                defaultPeriod: pCode,
                linkedSubscriptionId: sub.id
            });
            return;
        }

        if (pk === 'prima_jun' || pk === 'prima_dec') {
            const isJun = pk === 'prima_jun';
            openQuickIncomeModal({
                title: isJun ? 'Registrar Prima Junio' : 'Registrar Prima Diciembre',
                subtitle: isJun ? 'Prima 1er semestre' : 'Prima 2do semestre',
                category: 'Prima de Servicios',
                benefitType: 'prima',
                description: `Prima (${isJun ? 'Junio' : 'Dic'} ${billYear})`,
                amount: amtCop,
                defaultMonth: targetMonth,
                defaultPeriod: sub.defaultPeriod || 'M',
                linkedSubscriptionId: sub.id
            });
            return;
        }

        if (pk === 'intereses_ces') {
            const cYr = Number(sub.causationYear) || (billYear - 1);
            openQuickIncomeModal({
                title: 'Registrar Int. de Cesantías',
                subtitle: `Causados ${cYr} - Pago directo`,
                category: 'Cesantías e Intereses',
                benefitType: 'intereses_cesantias',
                description: `Intereses sobre Cesantías (${cYr})`,
                amount: amtCop,
                defaultMonth: targetMonth,
                defaultPeriod: sub.defaultPeriod || 'M',
                linkedSubscriptionId: sub.id,
                causationYear: cYr
            });
            return;
        }
    }

    if (!opts?.immediate && typeof window.openOmniModal === 'function') {
        const fallbackCat = isInc ? 'Otros Ingresos' : 'Otros Gastos';
        const catName = String(sub.category || fallbackCat).split('::')[0] || fallbackCat;
        const subName = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General') || 'General';
        const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
        const targetAccId = sub.accountId || (typeof getDefaultAccountId === 'function' ? getDefaultAccountId(isInc) : '');
        const cleanName = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(sub.name || '') : String(sub.name || '');
        const inheritedTags = Array.isArray(sub.tags)
            ? Array.from(new Set(sub.tags.map(tg => String(tg || '').replace(/^#+/, '').trim().toLowerCase()).filter(Boolean)))
            : [];
        const inheritedMerch = sub.merchant && String(sub.merchant).trim()
            ? (typeof sanitizeMerchantName === 'function' ? sanitizeMerchantName(sub.merchant) : String(sub.merchant).trim().slice(0, 60))
            : '';
        const cameFromSubsModal = Boolean(
            document.getElementById('subscriptions-modal') &&
            !document.getElementById('subscriptions-modal').classList.contains('hidden')
        );
        const assetObligationContext = (!isInc && sub.linkedAssetId && sub.linkedObligationId)
            ? {
                assetId: sub.linkedAssetId,
                obId: sub.linkedObligationId,
                dueYear: /^\d{4}/.test(String(sub.nextBillingDate || '')) ? parseInt(String(sub.nextBillingDate).slice(0, 4), 10) : now.getFullYear()
            }
            : null;

        window.openOmniModal({
            mode: 'create',
            type: subType,
            title: isInc ? 'Confirmar Ingreso' : 'Confirmar Pago',
            lockType: true,
            amount: amtCop,
            account: targetAccId,
            category: `${catName}::${subName}`,
            description: `${isInc ? 'Ingreso recurrente' : 'Recurrente'}: ${cleanName}`,
            merchant: inheritedMerch,
            tags: inheritedTags,
            status: 'closed',
            dateMs: now.getTime(),
            hideRecurrence: true,
            subscriptionId: sub.id,
            assetObligationContext,
            returnToSubscriptions: cameFromSubsModal
        });
        return;
    }

    const txDateObj = new Date(txDateStr + 'T12:00:00');
    const txMonthId = getMonthId(txDateObj);
    const [bYear, bMNum] = txMonthId.split('-').map(Number);

    const fallbackCat = isInc ? 'Otros Ingresos' : 'Otros Gastos';
    const catName = String(sub.category || fallbackCat).split('::')[0] || fallbackCat;
    const subName = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General') || 'General';
    const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount);
    const prevBillingDate = sub.nextBillingDate || txDateStr;
    const budgetedAmt = typeof getBudgetedAmountForSelection === 'function'
        ? getBudgetedAmountForSelection(subType, catName, subName, (bMNum || 1) - 1, bYear || txDateObj.getFullYear())
        : 0;

    const targetAccId = sub.accountId || getDefaultAccountId(isInc);
    const targetAccObj = getAccountObj(targetAccId);
    const isCreditSub = !isInc && (targetAccObj.category === 'credit_card' || targetAccObj.debtType === 'revolving');
    const usedIds = new Set((financeData.transactions || []).map(t => Number(t.id)));
    let safeTxId = txDateObj.getTime() + Math.floor(Math.random() * 500);
    while (usedIds.has(safeTxId)) safeTxId += 1;

    const inheritedSubTags = Array.isArray(sub.tags)
        ? Array.from(new Set(sub.tags.map(tg => String(tg || '').replace(/^#+/, '').trim().toLowerCase()).filter(Boolean)))
        : [];
    const inheritedSubMerch = sub.merchant && String(sub.merchant).trim()
        ? (typeof sanitizeMerchantName === 'function' ? sanitizeMerchantName(sub.merchant) : String(sub.merchant).trim().slice(0, 60))
        : '';

    const createdRecTx = {
        id: safeTxId,
        monthId: txMonthId,
        type: subType,
        status: 'closed',
        account: targetAccId,
        category: catName,
        subcategory: subName,
        ...(inheritedSubMerch ? { merchant: inheritedSubMerch } : {}),
        description: `${isInc ? 'Ingreso recurrente' : 'Recurrente'}: ${stripLeadingEmoji(sub.name)}`,
        amount: amtCop,
        budgetedAmount: budgetedAmt > 0 ? budgetedAmt : undefined,
        date: `${txDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, 12:00`,
        isAdjustment: false,
        isTripIsolated: false,
        ...(inheritedSubTags.length > 0 ? { tags: inheritedSubTags } : {}),
        linkedSubscriptionId: sub.id,
        prevSubscriptionBillingDate: prevBillingDate
    };
    if (isCreditSub) {
        createdRecTx.installments = 1;
        createdRecTx.paidInstallments = 0;
        createdRecTx.rate = 0;
        createdRecTx.rateType = 'monthly';
        createdRecTx.zeroInterest = true;
        createdRecTx.monthlyQuota = amtCop;
        createdRecTx.totalWithInterest = amtCop;
    }
    if (targetAccObj.category === 'pocket') {
        const realPocket = (financeData.pockets || []).find(p => String(p.id) === String(targetAccId));
        if (!isInc && typeof adjustPocketBalance === 'function') {
            adjustPocketBalance(targetAccId, -amtCop);
        } else if (isInc && realPocket) {
            realPocket.yields = round2((realPocket.yields || 0) + amtCop);
        }
    }
    financeData.transactions.push(createdRecTx);
            if (!isInc && typeof window.ensureGmfTaxForClosedTx === 'function') {
                window.ensureGmfTaxForClosedTx(createdRecTx, { dateObj: txDateObj, dateLabel: createdRecTx.date });
            }

            if (!isInc && sub.linkedAssetId && sub.linkedObligationId && Array.isArray(financeData.fixedAssets)) {
        const refAsset = financeData.fixedAssets.find(a => String(a.id) === String(sub.linkedAssetId));
        const refOb = refAsset?.annualObligations?.find(o => String(o.id) === String(sub.linkedObligationId));
        const createdSubTx = financeData.transactions[financeData.transactions.length - 1];
        if (refAsset && refOb && createdSubTx) {
            const dueYr = /^\d{4}/.test(refOb.dueDate || '') ? parseInt(refOb.dueDate.slice(0, 4), 10) : txDateObj.getFullYear();
            refOb.lastPaidYear = dueYr;
            refAsset.linkedExpenses = round2((refAsset.linkedExpenses || 0) + amtCop);
            createdSubTx.linkedAssetId = refAsset.id;
            createdSubTx.linkedObligationId = refOb.id;
            createdSubTx.assetExpenseApplied = amtCop;
            createdSubTx.assetObligationPaidYear = dueYr;
        }
    }

    sub.lastPaidMonthId = txMonthId;
    advanceSubscriptionNextDate(sub, txDateStr);
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    updateDashboard();
    renderSubscriptionsView();
    if (!document.getElementById('budget-modal')?.classList.contains('hidden')) renderBudgetView();
};

window.editSubscription = (id) => {
    const sub = financeData.subscriptions.find(s => String(s.id) === String(id));
    if (!sub) return;
    const subType = sub.type === 'income' ? 'income' : 'expense';
    const hasEndDate = Boolean(sub.endDate && /^\d{4}-\d{2}-\d{2}$/.test(String(sub.endDate)));

    document.getElementById('sub-form-title').innerText = 'Editar Recurrente';
    const wrap = document.getElementById('sub-details-wrapper');
    if (wrap) {
        wrap.open = true;
        wrap.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    document.getElementById('edit-sub-id').value = sub.id;
    if (document.getElementById('new-sub-type')) document.getElementById('new-sub-type').value = subType;
    if (document.getElementById('new-sub-stop-mode')) document.getElementById('new-sub-stop-mode').value = hasEndDate ? 'date' : 'never';
    if (document.getElementById('new-sub-end-date')) document.getElementById('new-sub-end-date').value = hasEndDate ? sub.endDate : '';
    if (document.getElementById('new-sub-autopay')) document.getElementById('new-sub-autopay').checked = !!sub.autoPay;

    syncSubscriptionTypeAndStopUI(true);

    document.getElementById('new-sub-name').value = sub.name;
    if (document.getElementById('new-sub-currency')) {
        document.getElementById('new-sub-currency').value = sub.currency || 'COP';
    }
    document.getElementById('new-sub-amount').value = formatNumberInput(sub.amount);
    document.getElementById('new-sub-cycle').value = sub.cycle;
    document.getElementById('new-sub-next-date').value = sub.nextBillingDate;
    document.getElementById('new-sub-account').value = sub.accountId;

    const catSelect = document.getElementById('new-sub-category');
    if (catSelect) {
        catSelect.dataset.userEdited = '1';
        const cleanCat = String(sub.category || '').split('::')[0];
        const cleanSub = sub.subcategory || (String(sub.category || '').includes('::') ? String(sub.category).split('::')[1] : 'General') || 'General';
        const targetVal = `${cleanCat}::${cleanSub}`;
        if (Array.from(catSelect.options).some(o => o.value === targetVal)) {
            catSelect.value = targetVal;
        } else if (Array.from(catSelect.options).some(o => o.value === `${cleanCat}::General`)) {
            catSelect.value = `${cleanCat}::General`;
        }
    }
    if (document.getElementById('new-sub-merchant')) document.getElementById('new-sub-merchant').value = sub.merchant || '';
    if (document.getElementById('new-sub-tags')) {
        document.getElementById('new-sub-tags').value = (Array.isArray(sub.tags) && sub.tags.length > 0)
            ? sub.tags.map(tg => `#${tg}`).join(' ')
            : '';
    }
    if (document.getElementById('new-sub-reserve')) document.getElementById('new-sub-reserve').checked = !!sub.reserveInBudget;
    if (document.getElementById('new-sub-prorate-mode')) document.getElementById('new-sub-prorate-mode').value = sub.prorateMode || 'monthly';
    document.getElementById('new-sub-inline-subcat-box')?.classList.add('hidden');
    if (document.getElementById('new-sub-inline-subcat-name')) document.getElementById('new-sub-inline-subcat-name').value = '';
    document.getElementById('sub-quick-chips-bar')?.classList.add('hidden');
    document.getElementById('btn-sub-cancel').classList.remove('hidden');
    document.getElementById('btn-sub-delete').classList.remove('hidden');
    updateRecurringFormHelpersUI();
    window.renderLumiQuincenaTipSub?.();
};

document.getElementById('btn-sub-cancel')?.addEventListener('click', () => {
    document.getElementById('new-subscription-form').reset();
    document.getElementById('sub-form-title').innerText = 'Nuevo Recurrente';
    document.getElementById('edit-sub-id').value = '';
    if (document.getElementById('new-sub-type')) document.getElementById('new-sub-type').value = 'expense';
    if (document.getElementById('new-sub-stop-mode')) document.getElementById('new-sub-stop-mode').value = 'never';
    if (document.getElementById('new-sub-end-date')) document.getElementById('new-sub-end-date').value = '';
    if (document.getElementById('new-sub-autopay')) document.getElementById('new-sub-autopay').checked = false;
    if (document.getElementById('new-sub-currency')) document.getElementById('new-sub-currency').value = 'COP';
    if (document.getElementById('new-sub-merchant')) document.getElementById('new-sub-merchant').value = '';
    if (document.getElementById('new-sub-tags')) document.getElementById('new-sub-tags').value = '';
    if (document.getElementById('new-sub-reserve')) document.getElementById('new-sub-reserve').checked = true;
    document.getElementById('new-sub-inline-subcat-box')?.classList.add('hidden');
    if (document.getElementById('new-sub-inline-subcat-name')) document.getElementById('new-sub-inline-subcat-name').value = '';
    document.getElementById('sub-quick-chips-bar')?.classList.remove('hidden');
    const wrap = document.getElementById('sub-details-wrapper');
    if (wrap) wrap.open = false;

    syncSubscriptionTypeAndStopUI(true);
    const catSelect = document.getElementById('new-sub-category');
    if (catSelect) {
        catSelect.dataset.userEdited = '0';
        pickDefaultSubscriptionCategory(catSelect, '', 'expense');
    }
    const nextDateInput = document.getElementById('new-sub-next-date');
    if (nextDateInput) nextDateInput.value = currentDate.toLocaleDateString('en-CA');
    document.getElementById('btn-sub-cancel').classList.add('hidden');
    document.getElementById('btn-sub-delete').classList.add('hidden');
    updateRecurringFormHelpersUI();
    window.renderLumiQuincenaTipSub?.();
});

document.getElementById('btn-sub-delete')?.addEventListener('click', () => {
    const id = document.getElementById('edit-sub-id').value;
    const target = financeData.subscriptions.find(s => String(s.id) === String(id));
    if (!target) return;
    const targetType = target.type === 'income' ? 'income' : 'expense';
    const executeSubDel = () => {
        financeData.subscriptions = financeData.subscriptions.filter(s => String(s.id) !== String(id));
        if (Array.isArray(financeData.fixedAssets)) {
            financeData.fixedAssets.forEach(a => {
                (a.annualObligations || []).forEach(o => {
                    if (String(o.linkedSubscriptionId || '') === String(id)) o.linkedSubscriptionId = null;
                });
            });
        }
        if (target.subcategory && target.subcategory !== 'General' && typeof getRecurringLinkedToSubcat === 'function') {
            const rem = getRecurringLinkedToSubcat(target.category, target.subcategory, true, targetType).filter(s => s.reserveInBudget);
            if (rem.length > 0) {
                syncRecurringToBudgetSubcat(rem[0]);
            } else if (target.reserveInBudget) {
                const catObj = (financeData.categories?.[targetType] || []).find(c => c.name === target.category);
                const subObj = catObj?.subcategories?.find(x => x.name === target.subcategory);
                if (subObj) {
                    subObj.limit = 0;
                    subObj.isMonthly = false;
                    subObj.months = [];
                }
            }
        }
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        document.getElementById('btn-sub-cancel').click();
        updateDashboard();
        renderSubscriptionsView();
        renderBudgetView();
        const openAssetId = document.getElementById('edit-asset-id')?.value;
        if (openAssetId && !document.getElementById('asset-detail-modal')?.classList.contains('hidden')) {
            const openAssetObj = (financeData.fixedAssets || []).find(a => String(a.id) === String(openAssetId));
            if (openAssetObj && typeof renderAssetAnnualObligationsUI === 'function') renderAssetAnnualObligationsUI(openAssetObj);
        }
    };
    const isInc = targetType === 'income';
    if (typeof window.openBentoConfirmModal === 'function') {
        const escS = window.escapeHtml || ((s) => String(s ?? ''));
        window.openBentoConfirmModal({
            title: isInc ? 'Eliminar ingreso recurrente' : 'Eliminar pago recurrente',
            subtitle: stripLeadingEmoji(target.name),
            message: `¿Eliminar <b>${escS(stripLeadingEmoji(target.name))}</b> de tus recurrentes? Tus movimientos pasados se conservarán en el historial.`,
            confirmText: 'Eliminar',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: executeSubDel
        });
    } else if (confirm('¿Eliminar este recurrente? (No se borrarán los registros pasados)')) {
        executeSubDel();
    }
});

document.getElementById('new-subscription-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-sub-id').value;
    const subType = document.getElementById('new-sub-type')?.value === 'income' ? 'income' : 'expense';
    const stopMode = document.getElementById('new-sub-stop-mode')?.value === 'date' ? 'date' : 'never';
    const rawEndDate = stopMode === 'date' ? String(document.getElementById('new-sub-end-date')?.value || '').trim() : '';
    const nextBillingDate = document.getElementById('new-sub-next-date').value;

    if (stopMode === 'date') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawEndDate)) {
            alert('Selecciona la fecha en la que deseas finalizar este recurrente.');
            return;
        }
        if (nextBillingDate && rawEndDate < nextBillingDate) {
            alert('La fecha de finalización debe ser igual o posterior a la próxima fecha programada.');
            return;
        }
    }

    const rawCat = document.getElementById('new-sub-category').value || '';
    const inlineNewSub = (document.getElementById('new-sub-inline-subcat-name')?.value || '').trim();
    const [parsedCat, parsedSub] = rawCat.split('::');
    const fallbackCat = subType === 'income' ? 'Otros Ingresos' : 'Otros Gastos';
    const finalCat = parsedCat || rawCat || fallbackCat;
    const finalSub = inlineNewSub || parsedSub || 'General';

    const cleanSubName = stripLeadingEmoji(document.getElementById('new-sub-name').value.trim());
    const cleanSubAmount = parseMoneyInput(document.getElementById('new-sub-amount').value);
    if (!cleanSubName || cleanSubAmount <= 0) {
        alert('Ingresa un nombre válido y un monto mayor a $0.');
        return;
    }

    const existing = id ? financeData.subscriptions.find(s => String(s.id) === String(id)) : null;
    const prevType = existing ? (existing.type === 'income' ? 'income' : 'expense') : subType;
    const prevAmount = existing ? round2(existing.amount) : null;
    const prevCat = existing ? String(existing.category || '').split('::')[0] : '';
    const prevSub = existing ? (existing.subcategory || 'General') : 'General';
    const prevReserved = !!(existing && existing.reserveInBudget);

    const autoPayOn = !!document.getElementById('new-sub-autopay')?.checked;
    const todayIso = currentDate.toLocaleDateString('en-CA');
    const autoPayConfiguredAt = autoPayOn
        ? (existing?.autoPay && existing?.autoPayConfiguredAt ? existing.autoPayConfiguredAt : todayIso)
        : '';

    const rawSubMerch = document.getElementById('new-sub-merchant')?.value || '';
    const cleanSubMerch = typeof sanitizeMerchantName === 'function'
        ? sanitizeMerchantName(rawSubMerch)
        : rawSubMerch.trim().slice(0, 60);
    const rawSubTags = document.getElementById('new-sub-tags')?.value || '';
    const parsedSubTags = typeof extractTransactionTags === 'function'
        ? extractTransactionTags(rawSubTags, '')
        : Array.from(new Set(
            rawSubTags
                .split(/[\s,]+/)
                .map(s => s.replace(/^#+/, '').trim().toLowerCase().replace(/[^a-z0-9áéíóúñ_-]/gi, '').slice(0, 32))
                .filter(Boolean)
        ));

    const subData = {
        type: subType,
        name: cleanSubName,
        amount: cleanSubAmount,
        currency: document.getElementById('new-sub-currency')?.value || 'COP',
        cycle: document.getElementById('new-sub-cycle').value,
        nextBillingDate,
        endDate: stopMode === 'date' ? rawEndDate : '',
        autoPay: autoPayOn,
        autoPayConfiguredAt,
        accountId: document.getElementById('new-sub-account').value,
        category: finalCat,
        subcategory: finalSub,
        ...(cleanSubMerch ? { merchant: cleanSubMerch } : {}),
        ...(parsedSubTags.length > 0 ? { tags: parsedSubTags } : {}),
        reserveInBudget: !!document.getElementById('new-sub-reserve')?.checked,
        prorateMode: document.getElementById('new-sub-prorate-mode')?.value || 'monthly',
        reminderDays: 3,
        status: existing ? (existing.completedByEndDate && (!rawEndDate || rawEndDate >= nextBillingDate) ? 'active' : existing.status) : 'active',
        lastPaidMonthId: existing?.lastPaidMonthId || ''
    };
    if (subData.status === 'active') delete subData.completedByEndDate;

    let savedRef = null;
    if (id) {
        const index = financeData.subscriptions.findIndex(s => String(s.id) === String(id));
        if (index !== -1) {
            financeData.subscriptions[index] = { ...financeData.subscriptions[index], ...subData };
            if (!cleanSubMerch) delete financeData.subscriptions[index].merchant;
            if (parsedSubTags.length === 0) delete financeData.subscriptions[index].tags;
            if (subData.status === 'active') delete financeData.subscriptions[index].completedByEndDate;
            savedRef = financeData.subscriptions[index];
        }
    } else {
        subData.id = 'Sub_' + Date.now();
        financeData.subscriptions.push(subData);
        savedRef = subData;
    }

    if (savedRef && typeof syncRecurringToBudgetSubcat === 'function') {
        const movedSubcat = prevSub !== 'General' && (prevCat !== finalCat || prevSub !== finalSub || prevType !== subType);
        const turnedOffReserve = prevReserved && !savedRef.reserveInBudget && prevSub !== 'General';
        if ((movedSubcat || turnedOffReserve) && typeof getRecurringLinkedToSubcat === 'function') {
            const remOld = getRecurringLinkedToSubcat(prevCat, prevSub, true, prevType).filter(s => s.reserveInBudget);
            if (remOld.length > 0) {
                syncRecurringToBudgetSubcat(remOld[0], { createSubcatIfMissing: false });
            } else if (prevReserved) {
                const oldCatObj = (financeData.categories?.[prevType] || []).find(c => c.name === prevCat);
                const oldSubObj = oldCatObj?.subcategories?.find(x => x.name === prevSub);
                if (oldSubObj) {
                    oldSubObj.limit = 0;
                    oldSubObj.isMonthly = false;
                    oldSubObj.months = [];
                }
            }
        }
        syncRecurringToBudgetSubcat(savedRef, { createSubcatIfMissing: Boolean(inlineNewSub) });

        if (!savedRef.reserveInBudget && finalSub !== 'General' && prevAmount !== null && prevAmount !== savedRef.amount) {
            const catObj = (financeData.categories?.[subType] || []).find(c => c.name === finalCat);
            const subObj = catObj?.subcategories?.find(s => s.name === finalSub);
            if (subObj && typeof window.openBentoConfirmModal === 'function') {
                const newMonthlyCop = getRecurringCycleBudgetContribution(savedRef, null);
                if (newMonthlyCop > 0 && Math.abs((subObj.limit || 0) - newMonthlyCop) > 1) {
                    const esc = window.escapeHtml || ((s) => String(s ?? ''));
                    setTimeout(() => {
                        window.openBentoConfirmModal({
                            title: 'Monto actualizado',
                            subtitle: `${finalCat} › ${finalSub}`,
                            message: `Actualizaste el valor de <b>${esc(savedRef.name)}</b>. ¿Deseas ajustar también ${subType === 'income' ? 'la meta' : 'el límite'} de la subcategoría <b>${esc(finalSub)}</b> en Presupuesto a <b>${formatMoney(newMonthlyCop)}/mes</b>?`,
                            confirmText: 'Sí, actualizar',
                            cancelText: 'Conservar actual',
                            danger: false,
                            onConfirm: () => {
                                subObj.limit = newMonthlyCop;
                                localStorage.setItem('myFinances', JSON.stringify(financeData));
                                renderBudgetView();
                                updateDashboard();
                            }
                        });
                    }, 180);
                }
            }
        }
    }

    if (savedRef && Array.isArray(financeData.fixedAssets)) {
        financeData.fixedAssets.forEach(a => {
            (a.annualObligations || []).forEach(o => {
                const isMatch = String(o.linkedSubscriptionId || '') === String(savedRef.id) ||
                    (String(a.id) === String(savedRef.linkedAssetId || '') && String(o.id) === String(savedRef.linkedObligationId || ''));
                if (isMatch) {
                    o.linkedSubscriptionId = savedRef.id;
                    savedRef.linkedAssetId = a.id;
                    savedRef.linkedObligationId = o.id;
                    o.category = finalCat;
                    o.subcategory = finalSub;
                    if (savedRef.nextBillingDate) o.dueDate = savedRef.nextBillingDate;
                    const copAmt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(savedRef) : round2(savedRef.amount);
                    if (copAmt > 0 && !(o.discountPct > 0)) o.estimatedAmount = copAmt;
                }
            });
        });
    }

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    renderCategoryOptions(document.getElementById('type')?.value || 'expense');
    document.getElementById('btn-sub-cancel').click();
    updateDashboard();
    renderSubscriptionsView();
    renderBudgetView();
    const openAssetId = document.getElementById('edit-asset-id')?.value;
    if (openAssetId && !document.getElementById('asset-detail-modal')?.classList.contains('hidden')) {
        const openAssetObj = (financeData.fixedAssets || []).find(a => String(a.id) === String(openAssetId));
        if (openAssetObj && typeof renderAssetAnnualObligationsUI === 'function') renderAssetAnnualObligationsUI(openAssetObj);
    }
});

    const syncRecurringFormModeUI = () => {
        const allowFxProrate = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('recurring_fx_prorate');
        const currSel = document.getElementById('new-sub-currency');
        const amtGrp = document.getElementById('new-sub-amount')?.closest('.form-group');
        const currGrp = currSel?.closest('.form-group');

        if (currSel) {
            const editingId = document.getElementById('edit-sub-id')?.value || '';
            const preserveExistingFx = Boolean(editingId && currSel.value && currSel.value !== 'COP');
            if (!allowFxProrate && !preserveExistingFx && currSel.value !== 'COP') {
                currSel.value = 'COP';
            }
            if (currGrp && currGrp !== amtGrp) {
                if (preserveExistingFx) {
                    currGrp.removeAttribute('data-min-mode');
                    if (amtGrp) amtGrp.style.gridColumn = '';
                } else {
                    currGrp.setAttribute('data-min-mode', 'expert');
                    if (amtGrp) amtGrp.style.gridColumn = allowFxProrate ? '' : '1 / -1';
                }
            } else if (!preserveExistingFx) {
                currSel.setAttribute('data-min-mode', 'expert');
            }
        }

        const prorateGroup = document.getElementById('new-sub-prorate-group');
        if (prorateGroup) prorateGroup.setAttribute('data-min-mode', 'expert');
    };

    window.syncRecurringFormModeUI = syncRecurringFormModeUI;
    window.addEventListener('lumen:mode-changed', () => {
        syncRecurringFormModeUI();
        if (!document.getElementById('subscriptions-modal')?.classList.contains('hidden')) {
            window.renderSubscriptionsView?.();
        }
    });
    syncRecurringFormModeUI();

    globalThis.LumenViewRecurrentes = Object.freeze({
        renderSubscriptionsView: window.renderSubscriptionsView,
        toggleSubscriptionPause: window.toggleSubscriptionPause,
        advanceSubscriptionNextDate: window.advanceSubscriptionNextDate,
        processSubscriptionPayment: window.processSubscriptionPayment,
        editSubscription: window.editSubscription
    });
})();