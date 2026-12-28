// ============================================================
// JS/VIEW-ACTIVOS.JS — ACTIVOS FIJOS, BIENES Y AGENDA ANUAL
// Propósito único: interfaz del Módulo 7 (listado, detalle, edición
// y venta de activos fijos) y Fase 6 (agenda anual de obligaciones:
// SOAT, tecnomecánica, predial e impuesto vehicular).
// ============================================================

// ============================================================
// FASE 6: COMPRA DE CARTERA, AGENDA ACTIVOS FIJOS Y PAQUETE DIAN
// ============================================================

// 2. AGENDA DE OBLIGACIONES ANUALES EN ACTIVOS FIJOS (SOAT, TECNO, PREDIAL, VEHICULAR)
const renderAssetAnnualObligationsUI = (asset) => {
    const histList = document.getElementById('asset-history-list');
    if (!histList || !asset || typeof computeAssetObligationMetrics !== 'function') return;

    let box = document.getElementById('asset-annual-obligations-box');
    if (!box) {
        box = document.createElement('div');
        box.id = 'asset-annual-obligations-box';
        box.className = 'glass-sub-box';
        box.style.cssText = 'margin:12px 0; padding:12px 13px; border-color:var(--accent-border);';
        const histAnchor = histList.previousElementSibling || histList;
        histAnchor.insertAdjacentElement('beforebegin', box);
    }

    if (asset.status !== 'active') {
        box.classList.add('hidden');
        return;
    }

    box.classList.remove('hidden');
    if (!Array.isArray(asset.annualObligations)) asset.annualObligations = [];

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const enriched = asset.annualObligations.map(ob => ({ ob, m: computeAssetObligationMetrics(ob) }))
        .sort((a, b) => (a.m.daysToDue ?? 9999) - (b.m.daysToDue ?? 9999));

    const totalAnnualCost = round2(enriched.reduce((s, x) => s + x.m.effectiveTargetAmount, 0));
    const totalMonthlyReserve = round2(enriched.reduce((s, x) => s + x.m.suggestedMonthlySave, 0));
    const nextYearStr = `${currentDate.getFullYear() + 1}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(Math.min(28, currentDate.getDate())).padStart(2, '0')}`;

    const presets = [
        { label: 'SOAT', hint: 750000 },
        { label: 'Tecnomecánica', hint: 320000 },
        { label: 'Imp. Vehicular', hint: 950000 },
        { label: 'Imp. Predial', hint: 1200000 },
        { label: 'Seguro Todo Riesgo', hint: 1800000 }
    ];

    const availablePockets = (financeData.pockets || []).filter(p => p.id !== 'Pocket_Monedas');
    const linkedPocketObj = asset.linkedPocketId
        ? availablePockets.find(p => String(p.id) === String(asset.linkedPocketId))
        : null;

    const inferAssetExpenseCategory = () => {
        const expCats = (financeData.categories?.expense || []).filter(c => !c.isArchived);
        const isVehicle = /veh[ií]culo|carro|moto|auto/i.test(`${asset.category || ''} ${asset.name || ''}`);
        const isHome = /inmueble|vivienda|casa|apto|apartamento/i.test(`${asset.category || ''} ${asset.name || ''}`);
        if (isVehicle) {
            const c = expCats.find(x => /transporte|veh[ií]culo|moto|carro/i.test(x.name));
            if (c) return c.name;
        }
        if (isHome) {
            const c = expCats.find(x => /vivienda|hogar|servicios/i.test(x.name));
            if (c) return c.name;
        }
        return expCats.find(x => /otros gastos/i.test(x.name))?.name || expCats[0]?.name || 'Otros Gastos';
    };

    const normObText = (txt) => String(txt || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const eligibleExpenseSubs = (financeData.subscriptions || []).filter(s =>
        (s.type || 'expense') === 'expense' && !s.isPatrimonialOnly && !s.isPayrollAuto
    );

    const findMatchingExistingSub = (rawConcept, currentObId = null) => {
        const q = normObText(rawConcept);
        if (!q || q.length < 2) return null;
        const candidates = eligibleExpenseSubs.filter(s => {
            if (!s.linkedObligationId) return true;
            return currentObId && String(s.linkedObligationId) === String(currentObId);
        });
        const sorted = [...candidates].sort((a, b) => {
            const aScore = (a.reserveInBudget ? 4 : 0) + (a.subcategory && a.subcategory !== 'General' ? 2 : 0) + (a.cycle === 'annual' ? 1 : 0);
            const bScore = (b.reserveInBudget ? 4 : 0) + (b.subcategory && b.subcategory !== 'General' ? 2 : 0) + (b.cycle === 'annual' ? 1 : 0);
            return bScore - aScore;
        });
        return sorted.find(s => normObText(stripLeadingEmoji(s.name)) === q || normObText(s.subcategory) === q)
            || sorted.find(s => {
                const sName = normObText(stripLeadingEmoji(s.name));
                const sSub = normObText(s.subcategory !== 'General' ? s.subcategory : '');
                return (sName.length >= 3 && (sName.includes(q) || q.includes(sName))) ||
                    (sSub.length >= 3 && (sSub.includes(q) || q.includes(sSub)));
            })
            || null;
    };

    const buildExpenseCatSubOptionsHtml = () => {
        const defaultCat = inferAssetExpenseCategory();
        let html = '';
        [...(financeData.categories?.expense || [])]
            .filter(c => !c.isArchived)
            .sort((a, b) => a.name.localeCompare(b.name, 'es'))
            .forEach(cat => {
                const activeSubs = Array.isArray(cat.subcategories)
                    ? [...cat.subcategories].filter(s => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es'))
                    : [];
                const isDef = cat.name === defaultCat;
                if (activeSubs.length > 0) {
                    html += `<optgroup label="${escA(cleanCatName(cat.name))}">`;
                    html += `<option value="${escA(cat.name)}::General" ${isDef ? 'selected' : ''}>${esc(cleanCatName(cat.name))} (General)</option>`;
                    activeSubs.forEach(sub => {
                        html += `<option value="${escA(cat.name)}::${escA(sub.name)}">↳ ${esc(cleanCatName(sub.name))}</option>`;
                    });
                    html += `</optgroup>`;
                } else {
                    html += `<option value="${escA(cat.name)}::General" ${isDef ? 'selected' : ''}>${esc(cleanCatName(cat.name))}</option>`;
                }
            });
        return html;
    };

    const syncObligationToRecurring = (ob, mInfo, { chosenSubId = '', newCatVal = '', newReserveBudget = false } = {}) => {
        if (!Array.isArray(financeData.subscriptions)) financeData.subscriptions = [];
        const prevSub = ob.linkedSubscriptionId
            ? financeData.subscriptions.find(s => String(s.id) === String(ob.linkedSubscriptionId))
            : null;

        let targetSub = null;
        if (chosenSubId && chosenSubId !== '__new__') {
            targetSub = financeData.subscriptions.find(s => String(s.id) === String(chosenSubId)) || null;
        } else if (!chosenSubId) {
            targetSub = prevSub || findMatchingExistingSub(ob.label, ob.id);
        }

        if (prevSub && (!targetSub || String(prevSub.id) !== String(targetSub.id))) {
            if (typeof unlinkOrDeleteRecurring === 'function') {
                unlinkOrDeleteRecurring(prevSub, 'asset');
            } else if (String(prevSub.id).startsWith('Sub_Asset_') && !prevSub.reserveInBudget) {
                financeData.subscriptions = financeData.subscriptions.filter(s => String(s.id) !== String(prevSub.id));
            }
        }

        const subLabel = `${ob.label} (${stripLeadingEmoji(asset.name)})`;
        const targetAmt = mInfo ? mInfo.effectiveTargetAmount : round2(ob.estimatedAmount || 0);

        if (targetSub) {
            if (String(targetSub.id).startsWith('Sub_Asset_') && !targetSub.reserveInBudget && (!targetSub.subcategory || targetSub.subcategory === 'General')) {
                targetSub.name = subLabel;
            }
            if (!targetSub.currency || targetSub.currency === 'COP') {
                targetSub.amount = targetAmt;
            }
            targetSub.cycle = 'annual';
            targetSub.nextBillingDate = ob.dueDate || targetSub.nextBillingDate;
            targetSub.status = 'active';
            delete targetSub._savedSubcatLimit;
            targetSub.linkedAssetId = asset.id;
            targetSub.linkedObligationId = ob.id;
            targetSub.linkedPocketId = asset.linkedPocketId || null;

            const resolvedCat = String(targetSub.category || inferAssetExpenseCategory()).split('::')[0];
            const resolvedSub = targetSub.subcategory || 'General';
            ob.category = resolvedCat;
            ob.subcategory = resolvedSub;
            ob.linkedSubscriptionId = targetSub.id;

            if (targetSub.reserveInBudget && resolvedSub !== 'General' && typeof syncRecurringToBudgetSubcat === 'function') {
                syncRecurringToBudgetSubcat(targetSub, { createSubcatIfMissing: false });
            }
            return targetSub;
        }

        const [parsedCat, parsedSub] = String(newCatVal || '').split('::');
        const catName = parsedCat || ob.category || inferAssetExpenseCategory();
        const subcatName = parsedSub || ob.subcategory || 'General';
        const reserveFlag = Boolean(newReserveBudget && subcatName !== 'General');

        const newSub = {
            id: `Sub_Asset_${Date.now()}_${Math.floor(Math.random() * 100)}`,
            name: subLabel,
            amount: targetAmt,
            currency: 'COP',
            cycle: 'annual',
            nextBillingDate: ob.dueDate || nextYearStr,
            accountId: getDefaultAccountId(false),
            category: catName,
            subcategory: subcatName,
            reserveInBudget: reserveFlag,
            prorateMode: 'monthly',
            reminderDays: 15,
            status: 'active',
            lastPaidMonthId: '',
            linkedAssetId: asset.id,
            linkedObligationId: ob.id,
            linkedPocketId: asset.linkedPocketId || null
        };
        financeData.subscriptions.push(newSub);
        ob.category = catName;
        ob.subcategory = subcatName;
        ob.linkedSubscriptionId = newSub.id;

        if (reserveFlag && typeof syncRecurringToBudgetSubcat === 'function') {
            syncRecurringToBudgetSubcat(newSub, { createSubcatIfMissing: false });
        }
        return newSub;
    };

    const listHtml = enriched.length === 0
        ? `<small style="display:block; font-size:0.6875rem; color:var(--text-muted); padding:6px 0;">Agenda aquí el SOAT, tecnomecánica, predial o seguro para calcular cuánto apartar y sincronizar con Recurrentes.</small>`
        : enriched.map(({ ob, m }) => {
            let badgeCls = 'neutral';
            let badgeTxt = m.daysToDue !== null ? `En ${m.daysToDue}d` : 'Programado';
            if (m.status === 'paid') { badgeCls = 'good'; badgeTxt = `Pagado ${m.dueYear}`; }
            else if (m.status === 'overdue') { badgeCls = 'danger'; badgeTxt = `Venció hace ${Math.abs(m.daysToDue)}d`; }
            else if (m.status === 'urgent') { badgeCls = 'danger'; badgeTxt = m.daysToDue === 0 ? 'Vence hoy' : `En ${m.daysToDue}d`; }
            else if (m.status === 'soon') { badgeCls = 'warn'; badgeTxt = `En ${m.daysToDue}d`; }

            const linkedSub = ob.linkedSubscriptionId
                ? (financeData.subscriptions || []).find(s => String(s.id) === String(ob.linkedSubscriptionId))
                : null;
            const pttoBadge = linkedSub?.reserveInBudget
                ? `<span style="font-size:0.5625rem; font-weight:700; color:var(--sem-income); background:var(--sem-income-soft); border:none; border-left:2.5px solid var(--sem-income); padding:0.125rem 0.4375rem 0.125rem 0.375rem; border-radius:0.1875rem 0.375rem 0.375rem 0.1875rem;">Ptto Sinc.</span>`
                : '';
            const recBadge = linkedSub
                ? `<span style="font-size:0.5938rem; font-weight:700; color:var(--accent); background:var(--accent-soft); border:none; border-left:2.5px solid var(--accent); padding:0.125rem 0.4375rem 0.125rem 0.375rem; border-radius:0.1875rem 0.375rem 0.375rem 0.1875rem; margin-right:0.25rem;">↻ Recurrente</span>${pttoBadge}`
                : '';

            const discLine = m.hasActiveDiscount
                ? `<small style="display:block; font-size:0.625rem; color:var(--positive); font-weight:700;">Pronto pago (-${m.discPct}%): hasta ${esc(ob.discountDate)} • Ahorras ${formatCompact(m.discSaving)}</small>`
                : '';

            return `
                <div class="asset-ob-row">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:4px;">
                        <div style="min-width:0; flex:1;">
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <strong style="font-size:0.7812rem; color:var(--text-main);">${esc(ob.label)}</strong>
                                ${recBadge}
                            </div>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">Límite: ${esc(ob.dueDate || 'Sin fecha')} • ${formatMoney(m.effectiveTargetAmount)}</small>
                            ${discLine}
                        </div>
                        <span class="widget-badge ${badgeCls}" style="font-size:0.5938rem; padding:2px 7px; flex-shrink:0;">${badgeTxt}</span>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:6px;">
                        <small style="font-size:0.6562rem; color:var(--accent); font-weight:700;">
                            ${m.isPaidForYear ? 'Al día este periodo' : `Apartar ${formatCompact(m.suggestedMonthlySave)}/mes (${m.monthsLeft}m)`}
                        </small>
                        <div style="display:flex; gap:5px;">
                            ${!linkedSub ? `<button type="button" class="mini-action-btn asset-ob-link-rec-btn" data-ob-id="${escA(ob.id)}" title="Sincronizar con Pagos Recurrentes" style="font-size:0.625rem; padding:3px 7px; color:var(--accent);">↻ Rec.</button>` : ''}
                            <button type="button" class="mini-action-btn asset-ob-edit-btn" data-ob-id="${escA(ob.id)}" title="Editar obligación" style="font-size:0.625rem; padding:3px 7px; color:var(--text-main);">Editar</button>
                            <button type="button" class="mini-action-btn asset-ob-pay-btn" data-ob-id="${escA(ob.id)}" style="font-size:0.625rem; padding:3px 8px; color:var(--positive); font-weight:700;">${m.isPaidForYear ? 'Renovar' : 'Pagar'}</button>
                            <button type="button" class="mini-action-btn asset-ob-del-btn" data-ob-id="${escA(ob.id)}" style="font-size:0.625rem; padding:3px 7px; color:var(--negative);">✕</button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

    const pocketLinkSectionHtml = enriched.length > 0 ? `
        <div style="padding:9px 10px; border-radius:11px; background:var(--card-bg); border:1px solid var(--border-color); margin-bottom:9px;">
            <label style="display:block; font-size:0.625rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:5px;">Bolsillo de reserva vinculado</label>
            <div style="display:flex; gap:6px; align-items:center;">
                <select id="asset-ob-pocket-select" aria-label="Bolsillo de reserva vinculado" style="flex:1; min-width:0; font-size:max(16px, 1rem); min-height:38px; padding:6px 8px;">
                    <option value="">Sin bolsillo vinculado</option>
                    ${availablePockets.map(p => {
                        const bal = round2((p.principal || 0) + (p.yields || 0));
                        return `<option value="${escA(p.id)}" ${linkedPocketObj && String(linkedPocketObj.id) === String(p.id) ? 'selected' : ''}>${esc(stripLeadingEmoji(p.name))} (${formatCompact(bal)})</option>`;
                    }).join('')}
                    <option value="__create_new__">+ Crear nuevo bolsillo para ${esc(stripLeadingEmoji(asset.name))}</option>
                </select>
                ${linkedPocketObj && totalAnnualCost > 0 ? `<button type="button" id="btn-asset-sync-pocket-meta" class="mini-action-btn" title="Actualizar meta y cuota del bolsillo con estas obligaciones" style="font-size:0.6562rem; padding:6px 9px; color:var(--accent); font-weight:800; flex-shrink:0;">Ajustar meta</button>` : ''}
            </div>
            ${linkedPocketObj ? `<small style="display:block; font-size:0.625rem; color:var(--text-muted); margin-top:4px;">Vinculado a <b>${esc(stripLeadingEmoji(linkedPocketObj.name))}</b> (Meta actual: ${formatCompact(linkedPocketObj.goal || 0)}). Al pagar, se sugerirá usar este bolsillo si tiene saldo.</small>` : ''}
        </div>
    ` : '';

    const recSelectOptsHtml = (() => {
        let html = `<option value="__new__">+ Crear nuevo recurrente anual</option>`;
        if (eligibleExpenseSubs.length > 0) {
            html += `<optgroup label="Vincular con recurrente existente">`;
            eligibleExpenseSubs.forEach(s => {
                const cClean = cleanCatName(String(s.category || '').split('::')[0] || '');
                const subClean = s.subcategory && s.subcategory !== 'General' ? ` › ${cleanCatName(s.subcategory)}` : '';
                const amtCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(s) : round2(s.amount);
                const pttoTag = s.reserveInBudget ? ' • Ptto Sinc.' : '';
                html += `<option value="${escA(s.id)}">${esc(`${stripLeadingEmoji(s.name)} (${cClean}${subClean} • ${formatMoney(amtCop)})${pttoTag}`)}</option>`;
            });
            html += `</optgroup>`;
        }
        return html;
    })();

    box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
            <div>
                <strong style="display:flex; align-items:center; gap:6px; font-size:0.8125rem; color:var(--text-main);">
                    <span style="color:var(--accent); display:inline-flex;">${renderIcon('calendar', 14)}</span>
                    <span>Obligaciones Anuales</span>
                </strong>
                <small style="font-size:0.6562rem; color:var(--text-muted);">
                    ${enriched.length > 0 ? `Total anual: ${formatCompact(totalAnnualCost)} • Sugerido: ${formatCompact(totalMonthlyReserve)}/mes` : 'SOAT, Tecnomecánica, Predial y Seguros'}
                </small>
            </div>
        </div>

        ${pocketLinkSectionHtml}
        <div style="display:flex; flex-direction:column; gap:7px; margin-bottom:8px;">${listHtml}</div>

        <details id="asset-ob-add-details" class="changelog-accordion" style="margin-bottom:0; padding:9px 10px; background:var(--card-bg);">
            <summary style="font-size:0.7188rem; font-weight:800; color:var(--accent);">
                <span>+ Agendar obligación anual</span>
                <span>▾</span>
            </summary>
            <div style="margin-top:9px; padding-top:9px; border-top:1px dashed var(--border-color);">
                <div style="display:flex; flex-wrap:wrap; gap:5px; margin-bottom:8px;">
                    ${presets.map(p => `<button type="button" class="pill-btn asset-ob-preset-btn" data-ob-label="${escA(p.label)}" data-ob-amt="${p.hint}" style="font-size:0.625rem; padding:3px 8px;">${esc(p.label)}</button>`).join('')}
                </div>
                <div class="form-row" style="margin-bottom:7px;">
                    <div class="form-group" style="margin-bottom:0;">
                        <label style="font-size:0.625rem;">Concepto</label>
                        <input type="text" id="asset-ob-label-inp" placeholder="Ej. SOAT">
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label style="font-size:0.625rem;">Valor estimado ($)</label>
                        <input type="text" id="asset-ob-amt-inp" class="money-input" inputmode="decimal" placeholder="0,00">
                    </div>
                </div>
                <div class="form-row" style="margin-bottom:7px;">
                    <div class="form-group" style="margin-bottom:0;">
                        <label style="font-size:0.625rem;">Fecha vencimiento</label>
                        <input type="date" id="asset-ob-due-inp" value="${nextYearStr}">
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label style="font-size:0.625rem;">Pronto pago (opc.)</label>
                        <input type="date" id="asset-ob-disc-date-inp">
                    </div>
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                    <label style="font-size:0.625rem;">% Descuento pronto pago (opcional)</label>
                    <input type="number" id="asset-ob-disc-pct-inp" min="0" max="50" step="0.5" placeholder="Ej. 10">
                </div>
                <div class="switch-row" style="margin-bottom:8px; padding:8px 10px;">
                    <div>
                        <strong style="font-size:0.7188rem;">Sincronizar con Recurrentes (Anual)</strong>
                        <small style="font-size:0.625rem;">Aparecerá en alertas, proyección de caja y sugerencias de +</small>
                    </div>
                    <label class="switch" style="margin:0;"><input type="checkbox" id="asset-ob-sync-rec-check" checked><span class="slider"></span></label>
                </div>
                <div id="asset-ob-rec-options-wrap" style="padding:8px 10px; border-radius:10px; background:var(--hover-bg); border:1px solid var(--border-color); margin-bottom:9px;">
                    <div class="form-group" style="margin-bottom:6px;">
                        <label style="font-size:0.625rem;">Registro en Recurrentes</label>
                        <select id="asset-ob-rec-target-select" style="font-size:max(16px, 1rem) !important; min-height:38px; padding:6px 8px;">
                            ${recSelectOptsHtml}
                        </select>
                    </div>
                    <small id="asset-ob-rec-match-hint" class="hidden" style="display:block; font-size:0.625rem; color:var(--positive); font-weight:700; line-height:1.35; margin-bottom:4px;"></small>
                    <div id="asset-ob-new-cat-wrap">
                        <div class="form-group" style="margin-bottom:6px;">
                            <label style="font-size:0.625rem;">Categoría • Subcategoría al pagar</label>
                            <select id="asset-ob-new-cat-select" style="font-size:max(16px, 1rem) !important; min-height:38px; padding:6px 8px;">
                                ${buildExpenseCatSubOptionsHtml()}
                            </select>
                        </div>
                        <label style="display:flex; align-items:center; gap:6px; font-size:0.6562rem; color:var(--text-muted); cursor:pointer;">
                            <input type="checkbox" id="asset-ob-new-reserve-check" style="accent-color:var(--accent);">
                            <span>Sincronizar también reserva en Presupuesto (Ptto Sinc.)</span>
                        </label>
                    </div>
                </div>
                <button type="button" id="btn-save-asset-obligation" class="btn btn-primary" style="width:100%; padding:9px 12px; font-size:0.75rem;">Guardar en Agenda</button>
            </div>
        </details>
    `;

    const pocketSel = box.querySelector('#asset-ob-pocket-select');
    pocketSel?.addEventListener('change', () => {
        const chosen = pocketSel.value;
        if (chosen === '__create_new__') {
            const earliestDue = enriched.find(x => !x.m.isPaidForYear)?.ob?.dueDate || nextYearStr;
            const newId = `Pocket_Asset_${asset.id}_${Date.now()}`;
            const p = {
                id: newId,
                name: `Reserva ${stripLeadingEmoji(asset.name)}`,
                entity: 'Obligaciones anuales',
                goal: totalAnnualCost,
                startDate: currentDate.toLocaleDateString('en-CA'),
                targetDate: earliestDue,
                customQuota: totalMonthlyReserve,
                principal: 0,
                yields: 0,
                excludeFromBalance: false
            };
            financeData.pockets.push(p);
            asset.linkedPocketId = newId;
            (financeData.subscriptions || []).forEach(s => {
                if (String(s.linkedAssetId || '') === String(asset.id)) s.linkedPocketId = newId;
            });
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            updateDashboard();
            renderAssetAnnualObligationsUI(asset);
            alert(`Bolsillo "${p.name}" creado y vinculado.`);
        } else {
            asset.linkedPocketId = chosen || null;
            (financeData.subscriptions || []).forEach(s => {
                if (String(s.linkedAssetId || '') === String(asset.id)) s.linkedPocketId = asset.linkedPocketId;
            });
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            renderAssetAnnualObligationsUI(asset);
        }
    });

    box.querySelector('#btn-asset-sync-pocket-meta')?.addEventListener('click', () => {
        if (!linkedPocketObj) return;
        const earliestDue = enriched.find(x => !x.m.isPaidForYear)?.ob?.dueDate || nextYearStr;
        linkedPocketObj.goal = totalAnnualCost;
        linkedPocketObj.customQuota = totalMonthlyReserve;
        if (earliestDue) linkedPocketObj.targetDate = earliestDue;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
        renderAssetAnnualObligationsUI(asset);
        alert(`Meta de "${stripLeadingEmoji(linkedPocketObj.name)}" actualizada a ${formatMoney(totalAnnualCost)} (${formatMoney(totalMonthlyReserve)}/mes).`);
    });

    let editingObId = null;
    const labelInp = box.querySelector('#asset-ob-label-inp');
    const amtInp = box.querySelector('#asset-ob-amt-inp');
    const syncRecCheck = box.querySelector('#asset-ob-sync-rec-check');
    const recOptsWrap = box.querySelector('#asset-ob-rec-options-wrap');
    const recTargetSel = box.querySelector('#asset-ob-rec-target-select');
    const recMatchHint = box.querySelector('#asset-ob-rec-match-hint');
    const newCatWrap = box.querySelector('#asset-ob-new-cat-wrap');
    const newCatSel = box.querySelector('#asset-ob-new-cat-select');
    const newReserveChk = box.querySelector('#asset-ob-new-reserve-check');
    let userPickedRecManually = false;

    const refreshRecTargetUI = (autoDetected = false) => {
        const isSyncOn = !!syncRecCheck?.checked;
        recOptsWrap?.classList.toggle('hidden', !isSyncOn);
        if (!isSyncOn || !recTargetSel) return;

        const chosenVal = recTargetSel.value || '__new__';
        const isCreatingNew = chosenVal === '__new__';
        newCatWrap?.classList.toggle('hidden', !isCreatingNew);

        if (!isCreatingNew) {
            const subRef = eligibleExpenseSubs.find(s => String(s.id) === String(chosenVal));
            if (subRef && recMatchHint) {
                const routeTxt = `${cleanCatName(String(subRef.category || '').split('::')[0])}${subRef.subcategory && subRef.subcategory !== 'General' ? ` › ${cleanCatName(subRef.subcategory)}` : ''}`;
                const editingOb = editingObId ? asset.annualObligations.find(x => String(x.id) === String(editingObId)) : null;
                const willCleanDup = editingOb?.linkedSubscriptionId && String(editingOb.linkedSubscriptionId) !== String(subRef.id);
                recMatchHint.textContent = `${autoDetected ? '✓ Coincidencia detectada: se' : 'Se'} unificará con "${stripLeadingEmoji(subRef.name)}" (${routeTxt}${subRef.reserveInBudget ? ' · Ptto Sinc.' : ''}) sin duplicar cobros.${willCleanDup ? ' El duplicado previo se eliminará al guardar.' : ''}`;
                recMatchHint.classList.remove('hidden');
                if (amtInp && !parseMoneyInput(amtInp.value)) {
                    const copAmt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(subRef) : round2(subRef.amount);
                    if (copAmt > 0) amtInp.value = formatNumberInput(copAmt);
                }
            }
        } else if (recMatchHint) {
            recMatchHint.textContent = '';
            recMatchHint.classList.add('hidden');
        }
    };

    const runAutoDetectForConcept = (conceptText) => {
        if (!recTargetSel || userPickedRecManually) return;
        const match = findMatchingExistingSub(conceptText, editingObId);
        if (match && Array.from(recTargetSel.options).some(o => o.value === String(match.id))) {
            recTargetSel.value = String(match.id);
            refreshRecTargetUI(true);
            return;
        }
        recTargetSel.value = '__new__';
        if (newCatSel && conceptText) {
            const q = normObText(conceptText);
            const matchingOpt = Array.from(newCatSel.options).find(o => {
                const subPart = normObText((o.value.split('::')[1] || ''));
                return subPart && subPart !== 'general' && (subPart === q || subPart.includes(q) || q.includes(subPart));
            });
            if (matchingOpt) newCatSel.value = matchingOpt.value;
        }
        refreshRecTargetUI(false);
    };

    amtInp?.addEventListener('input', (e) => applyLiveDecimalFormatting(e.target));
    syncRecCheck?.addEventListener('change', () => refreshRecTargetUI(false));
    recTargetSel?.addEventListener('change', () => {
        userPickedRecManually = true;
        refreshRecTargetUI(false);
    });
    labelInp?.addEventListener('input', () => runAutoDetectForConcept(labelInp.value));

    box.querySelectorAll('.asset-ob-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            userPickedRecManually = false;
            const presetLbl = btn.getAttribute('data-ob-label') || '';
            if (labelInp) labelInp.value = presetLbl;
            runAutoDetectForConcept(presetLbl);
            const hint = parseFloat(btn.getAttribute('data-ob-amt')) || 0;
            if (amtInp && hint > 0 && !parseMoneyInput(amtInp.value)) {
                amtInp.value = formatNumberInput(hint);
            }
        });
    });

    const addDetailsEl = box.querySelector('#asset-ob-add-details');
    const saveObBtn = box.querySelector('#btn-save-asset-obligation');

    box.querySelectorAll('.asset-ob-edit-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ob = asset.annualObligations.find(x => String(x.id) === String(btn.getAttribute('data-ob-id')));
            if (!ob) return;
            editingObId = ob.id;
            userPickedRecManually = false;
            if (labelInp) labelInp.value = ob.label || '';
            if (amtInp) amtInp.value = ob.estimatedAmount > 0 ? formatNumberInput(ob.estimatedAmount) : '';
            if (box.querySelector('#asset-ob-due-inp')) box.querySelector('#asset-ob-due-inp').value = ob.dueDate || nextYearStr;
            if (box.querySelector('#asset-ob-disc-date-inp')) box.querySelector('#asset-ob-disc-date-inp').value = ob.discountDate || '';
            if (box.querySelector('#asset-ob-disc-pct-inp')) box.querySelector('#asset-ob-disc-pct-inp').value = ob.discountPct > 0 ? ob.discountPct : '';
            if (syncRecCheck) syncRecCheck.checked = !!ob.linkedSubscriptionId;

            if (recTargetSel) {
                const currSub = ob.linkedSubscriptionId
                    ? eligibleExpenseSubs.find(s => String(s.id) === String(ob.linkedSubscriptionId))
                    : null;
                const betterBudgetMatch = (currSub && String(currSub.id).startsWith('Sub_Asset_') && !currSub.reserveInBudget)
                    ? findMatchingExistingSub(ob.label, ob.id)
                    : null;
                const preselectSub = (betterBudgetMatch && betterBudgetMatch.reserveInBudget) ? betterBudgetMatch : currSub;
                if (preselectSub && Array.from(recTargetSel.options).some(o => o.value === String(preselectSub.id))) {
                    recTargetSel.value = String(preselectSub.id);
                    refreshRecTargetUI(Boolean(betterBudgetMatch && preselectSub.id === betterBudgetMatch.id));
                } else {
                    recTargetSel.value = '__new__';
                    refreshRecTargetUI(false);
                }
            }

            if (saveObBtn) saveObBtn.textContent = 'Actualizar Obligación';
            if (addDetailsEl) {
                addDetailsEl.open = true;
                addDetailsEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    });

    saveObBtn?.addEventListener('click', () => {
        const label = (labelInp?.value || '').trim();
        const estAmt = parseMoneyInput(amtInp?.value);
        const dueDate = box.querySelector('#asset-ob-due-inp')?.value || '';
        const discountDate = box.querySelector('#asset-ob-disc-date-inp')?.value || '';
        const discountPct = parseFloat(box.querySelector('#asset-ob-disc-pct-inp')?.value) || 0;
        const wantsRecurring = !!syncRecCheck?.checked;

        if (!label || estAmt <= 0 || !dueDate) {
            alert('Completa el concepto, valor estimado y fecha de vencimiento.');
            return;
        }

        const existingOb = editingObId
            ? asset.annualObligations.find(x => String(x.id) === String(editingObId))
            : null;

        let targetOb = existingOb;
        if (existingOb) {
            existingOb.label = label;
            existingOb.estimatedAmount = estAmt;
            existingOb.dueDate = dueDate;
            existingOb.discountDate = discountDate;
            existingOb.discountPct = Math.max(0, Math.min(50, discountPct));
            if (!wantsRecurring && existingOb.linkedSubscriptionId && Array.isArray(financeData.subscriptions)) {
                const oldSub = financeData.subscriptions.find(s => String(s.id) === String(existingOb.linkedSubscriptionId));
                if (oldSub && typeof unlinkOrDeleteRecurring === 'function') {
                    unlinkOrDeleteRecurring(oldSub, 'asset');
                } else {
                    financeData.subscriptions = financeData.subscriptions.filter(s => String(s.id) !== String(existingOb.linkedSubscriptionId));
                }
                existingOb.linkedSubscriptionId = null;
            }
        } else {
            targetOb = {
                id: `ob_${Date.now()}`,
                label,
                estimatedAmount: estAmt,
                dueDate,
                discountDate,
                discountPct: Math.max(0, Math.min(50, discountPct)),
                category: inferAssetExpenseCategory(),
                subcategory: 'General',
                lastPaidYear: null,
                linkedSubscriptionId: null
            };
            asset.annualObligations.push(targetOb);
        }

        if (wantsRecurring && targetOb) {
            syncObligationToRecurring(targetOb, computeAssetObligationMetrics(targetOb), {
                chosenSubId: recTargetSel?.value || '__new__',
                newCatVal: newCatSel?.value || '',
                newReserveBudget: !!newReserveChk?.checked
            });
        }

        editingObId = null;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        renderBudgetView();
        updateDashboard();
        renderAssetAnnualObligationsUI(asset);
    });

    box.querySelectorAll('.asset-ob-link-rec-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ob = asset.annualObligations.find(x => String(x.id) === String(btn.getAttribute('data-ob-id')));
            if (!ob) return;
            syncObligationToRecurring(ob, computeAssetObligationMetrics(ob));
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
            renderBudgetView();
            updateDashboard();
            renderAssetAnnualObligationsUI(asset);
        });
    });

    box.querySelectorAll('.asset-ob-del-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const obId = btn.getAttribute('data-ob-id');
            const targetOb = asset.annualObligations.find(x => String(x.id) === String(obId));
            if (!targetOb) return;
            const linkedSubObj = targetOb.linkedSubscriptionId
                ? (financeData.subscriptions || []).find(s => String(s.id) === String(targetOb.linkedSubscriptionId))
                : null;
            const keepsBudgetRec = Boolean(linkedSubObj && (linkedSubObj.reserveInBudget || (linkedSubObj.subcategory && linkedSubObj.subcategory !== 'General')));

            const execObDel = () => {
                if (linkedSubObj) {
                    if (typeof unlinkOrDeleteRecurring === 'function') {
                        unlinkOrDeleteRecurring(linkedSubObj, 'asset');
                    } else if (!keepsBudgetRec) {
                        financeData.subscriptions = financeData.subscriptions.filter(s => String(s.id) !== String(linkedSubObj.id));
                    }
                }
                asset.annualObligations = asset.annualObligations.filter(x => String(x.id) !== String(obId));
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
                renderBudgetView();
                updateDashboard();
                renderAssetAnnualObligationsUI(asset);
            };
            if (typeof window.openBentoConfirmModal === 'function') {
                window.openBentoConfirmModal({
                    title: 'Eliminar obligación anual',
                    subtitle: targetOb.label,
                    message: `¿Eliminar <b>${esc(targetOb.label)}</b> de la agenda de este activo?${linkedSubObj ? (keepsBudgetRec ? ' El recurrente vinculado a tu Presupuesto se conservará intacto.' : ' También se eliminará su recordatorio en Recurrentes.') : ''}`,
                    confirmText: 'Eliminar',
                    cancelText: 'Cancelar',
                    danger: true,
                    onConfirm: execObDel
                });
            } else if (confirm(`¿Eliminar ${targetOb.label}?`)) {
                execObDel();
            }
        });
    });

    box.querySelectorAll('.asset-ob-pay-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ob = asset.annualObligations.find(x => String(x.id) === String(btn.getAttribute('data-ob-id')));
            if (!ob) return;
            const m = computeAssetObligationMetrics(ob);
            if (m.isPaidForYear) {
                if (/^\d{4}-\d{2}-\d{2}$/.test(ob.dueDate || '')) {
                    const [y, mo, d] = ob.dueDate.split('-').map(Number);
                    ob.dueDate = `${y + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                }
                if (/^\d{4}-\d{2}-\d{2}$/.test(ob.discountDate || '')) {
                    const [y, mo, d] = ob.discountDate.split('-').map(Number);
                    ob.discountDate = `${y + 1}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                }
                ob.lastPaidYear = null;
                if (ob.linkedSubscriptionId) {
                    const sub = (financeData.subscriptions || []).find(s => String(s.id) === String(ob.linkedSubscriptionId));
                    if (sub && ob.dueDate) sub.nextBillingDate = ob.dueDate;
                }
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                renderAssetAnnualObligationsUI(asset);
                return;
            }

            // Abrir OmniModal usando la subcategoría exacta del recurrente vinculado
            const pBal = linkedPocketObj ? round2((linkedPocketObj.principal || 0) + (linkedPocketObj.yields || 0)) : 0;
            const suggestedAcc = (linkedPocketObj && pBal >= m.effectiveTargetAmount)
                ? linkedPocketObj.id
                : getDefaultAccountId(false);
            const linkedSub = ob.linkedSubscriptionId
                ? (financeData.subscriptions || []).find(s => String(s.id) === String(ob.linkedSubscriptionId))
                : null;
            const resolvedCat = linkedSub
                ? String(linkedSub.category || ob.category || inferAssetExpenseCategory()).split('::')[0]
                : (ob.category || inferAssetExpenseCategory());
            const resolvedSubcat = (linkedSub && linkedSub.subcategory)
                ? linkedSub.subcategory
                : (ob.subcategory || 'General');
            const catStr = `${resolvedCat}::${resolvedSubcat}`;

            if (typeof openOmniModal === 'function') {
                openOmniModal({
                    type: 'expense',
                    title: `Pagar ${ob.label}`,
                    amount: m.effectiveTargetAmount,
                    account: suggestedAcc,
                    category: catStr,
                    description: `${ob.label} (${stripLeadingEmoji(asset.name)})`,
                    subscriptionId: ob.linkedSubscriptionId || null,
                    assetObligationContext: { assetId: asset.id, obId: ob.id, dueYear: m.dueYear }
                });
            }
        });
    });
};

// ==========================================
// MÓDULO 7: ACTIVOS FIJOS Y BIENES
// ==========================================
const renderAssetsBreakdown = () => {
    let totalVal = 0, totalDiff = 0;
    const list = document.getElementById('assets-list');
    if (!list) return;
    list.innerHTML = '';

    const filtered = (financeData.fixedAssets || []).filter(a => a.status === currentAssetType);
    (financeData.fixedAssets || []).filter(a => a.status === 'active').forEach(a => {
        totalVal = round2(totalVal + (a.currentValue || 0));
        totalDiff = round2(totalDiff + ((a.currentValue || 0) - (a.purchaseValue || 0)));
    });

    const valEl = document.getElementById('assets-total-value');
    if (valEl) {
        valEl.innerHTML = formatMoneyHtml(totalVal);
        valEl.className = 'hero-amount privacy-sensitive';
        valEl.style.color = 'var(--hero-ink)';
        if (typeof fitAmountTextSize === 'function') {
            fitAmountTextSize(valEl, totalVal, 30, 19);
        }
    }

    const diffEl = document.getElementById('assets-total-diff');
    if (diffEl) {
        const diffSign = totalDiff > 0 ? '+' : '';
        diffEl.innerHTML = `${diffSign}${formatMoneyHtml(totalDiff)}`;
        diffEl.className = 'privacy-sensitive';
        diffEl.style.color = totalDiff < 0 ? 'var(--sem-danger)' : 'var(--hero-accent)';
    }

    if (filtered.length === 0) {
        list.innerHTML = `<div class="extra-widget-empty">No tienes activos ${currentAssetType === 'active' ? 'vigentes' : 'vendidos'}.</div>`;
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    list.innerHTML = filtered.map(a => {
        const diff = round2((a.currentValue || 0) - (a.purchaseValue || 0));
        const assetArgs = escA(JSON.stringify([a.id]));
        const cleanName = stripLeadingEmoji(a.name || '');
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(a, a.id || a.category || cleanName)
            : { solid: 'var(--accent)', softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };

        const subParts = [a.category || 'Otro'];
        if (a.showInBalance === false) subParts.push('Oculto del Balance');
        const diffCls = diff > 0 ? 'positive' : (diff < 0 ? 'negative' : '');
        const diffColorStyle = diff === 0 ? 'color:var(--text-muted);' : '';
        const diffPrefix = diff > 0 ? '+' : '';

        return `
            <article class="acc-mate-row" data-lumen-cmd="openAssetDetail" data-lumen-args="${assetArgs}">
                <div class="acc-mate-left">
                    <span class="entity-icon-box" style="--entity-soft:${escA(tokens.softBg)}; --entity-fg:${escA(tokens.fgOnCard)};">
                        ${getAssetVectorIcon(a.category)}
                    </span>
                    <div class="acc-mate-copy">
                        <div class="acc-mate-title"><span>${esc(cleanName)}</span></div>
                        <div class="acc-mate-sub">${esc(subParts.join(' · '))}</div>
                    </div>
                </div>
                <div class="acc-mate-right">
                    <div class="asset-mate-val-stack">
                        <strong class="acc-mate-bal privacy-sensitive">${formatMoneyHtml(a.currentValue || 0)}</strong>
                        <span class="asset-mate-diff privacy-sensitive ${diffCls}" style="${diffColorStyle}">${diffPrefix}${formatMoneyHtml(diff)}</span>
                    </div>
                    <span style="color:var(--text-muted); display:inline-flex; align-items:center; flex-shrink:0;" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg></span>
                </div>
            </article>`;
    }).join('');
};
document.querySelectorAll('#assets-type-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#assets-type-pills .pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active'); currentAssetType = btn.getAttribute('data-type'); renderAssetsBreakdown();
    });
});

document.getElementById('new-asset-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('new-asset-name').value.trim();
    if (!name) return;
    const currentVal = parseMoneyInput(document.getElementById('new-asset-current').value);
    const purchaseVal = parseMoneyInput(document.getElementById('new-asset-purchase').value);
    const showInBalance = document.getElementById('new-asset-show-balance') ? document.getElementById('new-asset-show-balance').checked : true;
    
    const createdIso = currentDate.toLocaleDateString('en-CA');
    financeData.fixedAssets.push({ 
        id: Date.now(), 
        name, 
        category: document.getElementById('new-asset-category').value || 'Otro', 
        currentValue: currentVal, 
        purchaseValue: purchaseVal, 
        purchaseDate: createdIso,
        status: 'active', 
        linkedExpenses: 0,
        showInBalance,
        history: [{ date: createdIso, value: currentVal, note: 'Registro Inicial' }]
    });
    
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    document.getElementById('new-asset-form').reset();
    e.target.closest('details')?.removeAttribute('open');
    hasUnsavedChanges = false;
    updateDashboard();
    renderAssetsBreakdown();
});

window.openAssetDetail = (id) => {
    const a = financeData.fixedAssets.find(x => String(x.id) === String(id));
    if (!a) return;
    const escAst = window.escapeHtml || ((s) => String(s ?? ''));
    document.getElementById('assets-modal')?.classList.add('hidden');
    document.getElementById('asset-detail-modal')?.classList.remove('hidden');
    document.getElementById('detail-asset-name').innerText = a.name;
    document.getElementById('detail-asset-status').innerText = a.status === 'active' ? 'Vigente' : 'Vendido';
    document.getElementById('detail-asset-category').innerHTML = `<span style="display:inline-flex; align-items:center; gap:5px; color:var(--accent);">${getAssetVectorIcon(a.category)} <span>${escAst(a.category || 'Otro')}</span></span>`;

    const curEl = document.getElementById('detail-asset-current');
    if (curEl) {
        curEl.classList.add('privacy-sensitive');
        curEl.innerHTML = formatMoneyHtml(a.currentValue);
    }
    const purEl = document.getElementById('detail-asset-purchase');
    if (purEl) {
        purEl.classList.add('privacy-sensitive');
        purEl.innerHTML = formatMoneyHtml(a.purchaseValue || 0);
    }

    const realProfit = round2(a.currentValue - ((a.purchaseValue || 0) + (a.linkedExpenses || 0)));
    const diffEl = document.getElementById('detail-asset-diff');
    if (diffEl) {
        diffEl.innerHTML = `${realProfit > 0 ? '+' : ''}${formatMoneyHtml(realProfit)}`;
        diffEl.className = `privacy-sensitive ${realProfit >= 0 ? 'positive' : 'negative'}`;
    }
    const expEl = document.getElementById('detail-asset-expenses');
    if (expEl) {
        expEl.classList.add('privacy-sensitive');
        expEl.innerHTML = formatMoneyHtml(a.linkedExpenses || 0);
    }

    document.getElementById('edit-asset-id').value = a.id;
    document.getElementById('edit-asset-category').value = a.category || 'Otro';
    document.getElementById('edit-asset-val-current').value = formatNumberInput(a.currentValue);
    document.getElementById('edit-asset-date').value = currentDate.toLocaleDateString('en-CA');
    if (document.getElementById('edit-asset-show-balance')) {
        document.getElementById('edit-asset-show-balance').checked = a.showInBalance !== false;
    }
    if (typeof toggleEditAssetFormVisibility === 'function') toggleEditAssetFormVisibility(true);
    else document.getElementById('edit-asset-form')?.classList.add('hidden');

    const hList = document.getElementById('asset-history-list');
    if (hList) {
        let hist = a.history || [];
        if (hist.length === 0) {
            hist.push({ date: new Date(a.id).toLocaleDateString('en-CA'), value: a.currentValue, note: 'Registro Inicial' });
            a.history = hist;
        }

        const sorted = [...hist].sort((x, y) => new Date(x.date) - new Date(y.date));
        const displayItems = [];

        for (let i = 0; i < sorted.length; i++) {
            const cur = sorted[i];
            const prevVal = i > 0 ? sorted[i - 1].value : (a.purchaseValue > 0 ? a.purchaseValue : cur.value);
            const diff = round2(cur.value - prevVal);
            const pct = prevVal > 0 ? (diff / prevVal) * 100 : 0;
            displayItems.unshift({ ...cur, diff, pct });
        }

        hList.innerHTML = displayItems.map((item, idx) => {
            const colorCls = item.diff > 0 ? 'positive' : (item.diff < 0 ? 'negative' : '');
            const sign = item.diff > 0 ? '+' : '';
            const badgeStr = idx === 0 ? '<span class="widget-badge" style="font-size:0.5625rem; padding:2px 6px;">Actual</span>' : '';
            const diffStr = item.diff !== 0
                ? `<small class="${colorCls} privacy-sensitive" style="display:block; font-size:0.6562rem; font-weight:700; margin-top:2px;">${sign}${formatMoney(item.diff)} (${sign}${item.pct.toFixed(1)}%)</small>`
                : '<small style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">Sin variación</small>';

            return `
                <article class="acc-mate-row" style="cursor:default; padding:11px 13px; margin-bottom:8px;">
                    <div class="acc-mate-copy">
                        <strong class="privacy-sensitive" style="font-size:0.8438rem; color:var(--text-main);">${formatMoneyHtml(item.value)}</strong>
                        <small style="display:block; color:var(--text-muted); font-size:0.6562rem; font-weight:500;">${escAst(item.date || '')}${item.note ? ` · ${escAst(item.note)}` : ''}</small>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                        ${badgeStr}
                        ${diffStr}
                    </div>
                </article>`;
        }).join('');
    }

    if (typeof renderAssetAnnualObligationsUI === 'function') {
        renderAssetAnnualObligationsUI(a);
    }
};

document.getElementById('back-to-assets-btn')?.addEventListener('click', () => {
    document.getElementById('asset-detail-modal')?.classList.add('hidden');
    document.getElementById('assets-modal')?.classList.remove('hidden');
});

const toggleEditAssetFormVisibility = (forceClose = false) => {
    const editForm = document.getElementById('edit-asset-form');
    const editBtn = document.getElementById('edit-asset-settings-btn');
    if (!editForm) return;

    const willOpen = forceClose ? false : editForm.classList.contains('hidden');
    editForm.classList.toggle('hidden', !willOpen);
    if (willOpen) {
        editForm.style.display = '';
        const obBox = document.getElementById('asset-annual-obligations-box');
        if (obBox && obBox.parentElement && editForm.parentElement === obBox.parentElement) {
            obBox.insertAdjacentElement('beforebegin', editForm);
        }
        setTimeout(() => editForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 30);
    }
    if (editBtn) {
        editBtn.style.background = willOpen ? 'var(--accent-soft)' : '';
        editBtn.style.borderColor = willOpen ? 'var(--accent)' : '';
        editBtn.style.color = willOpen ? 'var(--accent)' : '';
    }
};

document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('#edit-asset-settings-btn');
    if (!btn) return;
    ev.preventDefault();
    ev.stopPropagation();
    toggleEditAssetFormVisibility(false);
});

document.getElementById('edit-asset-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawId = document.getElementById('edit-asset-id').value;
    const a = financeData.fixedAssets.find(x => String(x.id) === String(rawId));
    if (a) { 
        a.category = document.getElementById('edit-asset-category').value; 
        const newVal = parseMoneyInput(document.getElementById('edit-asset-val-current').value);
        const valDate = document.getElementById('edit-asset-date').value || currentDate.toLocaleDateString('en-CA');
        if (document.getElementById('edit-asset-show-balance')) {
            a.showInBalance = document.getElementById('edit-asset-show-balance').checked;
        }
        
        a.currentValue = newVal;
        a.history = a.history || [];
        a.history.push({ date: valDate, value: newVal, note: 'Avalúo / Depreciación' });
        
        localStorage.setItem('myFinances', JSON.stringify(financeData)); 
        hasUnsavedChanges = false; 
        updateDashboard(); 
        renderAssetsBreakdown(); 
        openAssetDetail(a.id); 
    }
});

document.getElementById('btn-asset-delete')?.addEventListener('click', () => {
    const rawId = document.getElementById('edit-asset-id').value;
    const executeDeleteAsset = () => {
        if (Array.isArray(financeData.subscriptions)) {
            [...financeData.subscriptions].forEach(s => {
                if (String(s.linkedAssetId || '') === String(rawId)) {
                    if (typeof unlinkOrDeleteRecurring === 'function') unlinkOrDeleteRecurring(s, 'asset');
                    else financeData.subscriptions = financeData.subscriptions.filter(x => String(x.id) !== String(s.id));
                }
            });
        }
        financeData.fixedAssets = financeData.fixedAssets.filter(x => String(x.id) !== String(rawId));
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        updateDashboard();
        renderAssetsBreakdown();
        document.getElementById('asset-detail-modal')?.classList.add('hidden');
        document.getElementById('assets-modal')?.classList.remove('hidden');
    };

    if (typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Eliminar Activo Fijo',
            subtitle: 'Acción irreversible',
            message: '¿Deseas eliminar este activo fijo y sus obligaciones anuales sincronizadas? El historial de gastos ya registrados se conservará.',
            confirmText: 'Sí, eliminar',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: executeDeleteAsset
        });
    } else if (confirm('¿Eliminar este activo?')) {
        executeDeleteAsset();
    }
});

document.getElementById('btn-asset-sell')?.addEventListener('click', () => {
    const rawId = document.getElementById('edit-asset-id').value;
    const a = financeData.fixedAssets.find(x => String(x.id) === String(rawId));
    if (!a) return;
    openQuickActionModal({
        title: `Vender ${a.name}`,
        subtitle: 'Abona el dinero de la venta a una cuenta',
        infoLabel: 'Valor Actual:',
        infoValue: formatMoney(a.currentValue),
        showAccountSelect: true,
        accountLabel: 'Cuenta Destino',
        amountLabel: 'Precio de Venta ($)',
        defaultAmount: a.currentValue,
        submitLabel: 'Confirmar Venta',
        onConfirm: (val, dest) => {
            if (val <= 0) return false;
            a.status = 'sold';
            a.currentValue = val;
            // Pausar pagos recurrentes anuales vinculados al bien vendido (ej. SOAT o impuesto)
            if (Array.isArray(financeData.subscriptions)) {
                financeData.subscriptions.forEach(s => {
                    if (String(s.linkedAssetId || '') === String(a.id) && s.status === 'active') {
                        s.status = 'paused';
                        s.reserveInBudget = false;
                    }
                });
            }
            const now = new Date();
            const sellTxId = typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime()) : now.getTime();
            const sellCatName = (financeData.categories?.income || []).find(c => /otros\s+ingresos/i.test(stripLeadingEmoji(c.name)))?.name || 'Otros Ingresos';
            const destAccObj = typeof getAccountObj === 'function' ? getAccountObj(dest) : null;
            if (destAccObj?.category === 'pocket' && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(dest, val);
            }
            financeData.transactions.push({
                id: sellTxId, monthId: getMonthId(now), type: 'income', status: 'closed',
                account: dest, category: sellCatName, subcategory: 'General',
                description: `Venta Activo: ${a.name}`, amount: val,
                date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
                isAdjustment: false
            });
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            updateDashboard();
            renderAssetsBreakdown();
            openAssetDetail(a.id);
            return true;
        }
    });
});

document.getElementById('btn-asset-expense')?.addEventListener('click', () => {
    const rawId = document.getElementById('edit-asset-id').value;
    const a = financeData.fixedAssets.find(x => String(x.id) === String(rawId));
    if (!a) return;
    openQuickActionModal({ 
        title: `Gasto en ${a.name}`, 
        subtitle: 'Mantenimiento, SOAT, impuestos o mejoras', 
        infoLabel: 'Gastos Previos:', 
        infoValue: formatMoney(a.linkedExpenses || 0), 
        showAccountSelect: true, 
        accountLabel: 'Cuenta Origen', 
        showCategorySelect: true,
        showDescription: true,
        amountLabel: 'Monto del Gasto ($)', 
        submitLabel: 'Registrar Gasto', 
        onConfirm: (val, src, catVal, descVal) => { 
            if (val <= 0) return false; 
            a.linkedExpenses = round2((a.linkedExpenses || 0) + val); 
            const now = new Date(); 
            let catName = 'Otros Gastos', subName = 'Activos';
            if (catVal) {
                const parts = catVal.split('::');
                catName = parts[0];
                subName = parts[1] || 'General';
            }
            const customDesc = descVal ? `${descVal} (${a.name})` : `Gasto Activo: ${a.name}`;

            const expTxId = typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime()) : now.getTime();
            const srcAccObj = typeof getAccountObj === 'function' ? getAccountObj(src) : null;
            const isCreditSrc = Boolean(srcAccObj && (srcAccObj.category === 'credit_card' || srcAccObj.debtType === 'revolving'));
            if (srcAccObj?.category === 'pocket' && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(src, -val);
            }
            const assetExpTx = {
                id: expTxId, monthId: getMonthId(now), type: 'expense', status: 'closed',
                account: src, category: catName, subcategory: subName,
                description: customDesc, amount: val,
                date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
                isAdjustment: false,
                linkedAssetId: a.id,
                assetExpenseApplied: val,
                ...(isCreditSrc ? {
                    installments: 1,
                    paidInstallments: 0,
                    rate: 0,
                    rateType: 'monthly',
                    zeroInterest: true,
                    monthlyQuota: val,
                    totalWithInterest: val
                } : {})
            };
            financeData.transactions.push(assetExpTx);
            if (typeof window.ensureGmfTaxForClosedTx === 'function') {
                window.ensureGmfTaxForClosedTx(assetExpTx, { dateObj: now, dateLabel: assetExpTx.date });
            }
            localStorage.setItem('myFinances', JSON.stringify(financeData)); 
            updateDashboard(); 
            renderAssetsBreakdown(); 
            openAssetDetail(a.id); 
            return true;
        } 
    });
});


globalThis.LumenViewActivos = Object.freeze({
    renderAssetsBreakdown,
    openAssetDetail: window.openAssetDetail,
    toggleEditAssetFormVisibility,
    renderAssetAnnualObligationsUI
});
window.addEventListener('lumen:vault-locked', () => {
    ["asset-detail-history-list","assets-list"].forEach((id) => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
    ["asset-detail-modal","assets-modal"].forEach((id) => { document.getElementById(id)?.classList.add('hidden'); });
});
