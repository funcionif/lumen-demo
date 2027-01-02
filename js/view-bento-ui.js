// ============================================================
// JS/VIEW-BENTO-UI.JS — COMPONENTES BENTO UI Y SELECTORES
// Propósito único: selector segmentado de tipo de transacción (0 ms),
// modales Bento (confirmar, alerta, copiar), parche no bloqueante de
// window.alert() y selectores Bento de transacciones y meses.
// ============================================================

window.openBentoConfirmModal = ({ title = '¿Confirmar acción?', subtitle = '', message = '', confirmText = 'Confirmar', cancelText = 'Cancelar', danger = true, onConfirm, onCancel }) => {
    document.getElementById('bento-confirm-modal')?.remove();

    const esc = window.escapeHtml || ((s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
    const safeTitle = esc(title);
    const safeSubtitle = subtitle ? esc(subtitle) : '';
    const safeCancel = esc(cancelText);
    const safeConfirm = esc(confirmText);

    const hasCancel = Boolean(cancelText && cancelText.trim() !== '');
    const toneColor = danger ? 'var(--negative)' : 'var(--accent)';
    const toneBg = danger ? 'var(--negative-bg)' : 'var(--accent-soft)';
    const okBtnBg = danger ? 'var(--negative)' : 'var(--theme-gradient)';
    const iconSvg = danger
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;

    const modal = document.createElement('div');
    modal.id = 'bento-confirm-modal';
    modal.className = 'modal';
    modal.style.cssText = 'z-index: 2860; align-items: center; justify-content: center; padding: 18px;';
    modal.innerHTML = `
        <div class="modal-content" style="width: 100%; max-width: 380px; margin: auto; border-radius: 24px; padding: 22px 20px; box-shadow: 0 22px 44px rgba(0, 0, 0, 0.24);">
            <div style="display: flex; align-items: center; gap: 11px; margin-bottom: 12px;">
                <span class="drawer-icon-box" style="width: 38px; height: 38px; flex-shrink: 0; background: ${toneBg}; color: ${toneColor};">
                    ${iconSvg}
                </span>
                <div style="min-width: 0;">
                    <h3 style="margin: 0; color: var(--text-main); font-size: 1.0312rem; font-weight: 800; line-height: 1.25;">${safeTitle}</h3>
                    ${safeSubtitle ? `<small style="display: block; color: var(--text-muted); font-size: 0.6875rem; margin-top: 2px;">${safeSubtitle}</small>` : ''}
                </div>
            </div>

            <div class="glass-sub-box" style="margin-bottom: 16px; font-size: 0.8125rem; line-height: 1.48; color: var(--text-main);">
                ${message}
            </div>

            <div style="display: grid; grid-template-columns: ${hasCancel ? '1fr 1.35fr' : '1fr'}; gap: 8px;">
                ${hasCancel ? `<button type="button" id="bento-confirm-cancel-btn" class="btn btn-secondary" style="width: 100%; padding: 11px 12px; font-size: 0.8438rem;">${safeCancel}</button>` : ''}
                <button type="button" id="bento-confirm-ok-btn" class="btn btn-primary" style="width: 100%; padding: 12px 14px; font-size: 0.8438rem; font-weight: 700; background: ${okBtnBg}; border: none;">${safeConfirm}</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.remove();
    let backdropDown = false;
    modal.addEventListener('pointerdown', (e) => { backdropDown = (e.target === modal); });
    modal.addEventListener('click', (e) => {
        if (e.target === modal && backdropDown) closeModal();
        backdropDown = false;
    });
    modal.querySelector('#bento-confirm-cancel-btn')?.addEventListener('click', () => {
        closeModal();
        if (typeof onCancel === 'function') onCancel();
    });
    modal.querySelector('#bento-confirm-ok-btn')?.addEventListener('click', () => {
        closeModal();
        if (typeof onConfirm === 'function') onConfirm();
    });
};

window.openBentoAlertModal = (message, { title = 'Aviso', subtitle = '', buttonText = 'Entendido', danger = false } = {}) => {
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const htmlMessage = esc(String(message ?? '')).replace(/\n/g, '<br>');
    window.openBentoConfirmModal({
        title,
        subtitle,
        message: htmlMessage,
        confirmText: buttonText,
        cancelText: '',
        danger
    });
};

window.openBentoCopyFallbackModal = (text, title = 'Copiar manualmente') => {
    document.getElementById('bento-copy-fallback-modal')?.remove();
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const modal = document.createElement('div');
    modal.id = 'bento-copy-fallback-modal';
    modal.className = 'modal';
    modal.style.cssText = 'z-index:2880; align-items:center; justify-content:center; padding:18px;';
    modal.innerHTML = `
        <div class="modal-content" style="width:100%; max-width:400px; margin:auto; border-radius:24px; padding:20px 18px; box-shadow:0 22px 44px rgba(0,0,0,0.24);">
            <div class="modal-header" style="margin-bottom:10px;">
                <div>
                    <h3 style="margin:0; font-size:max(16px, 1rem); font-weight:800;">${esc(title)}</h3>
                    <small style="color:var(--text-muted); font-size:0.6875rem;">El navegador bloqueó el portapapeles automático</small>
                </div>
                <button type="button" id="close-bento-copy-btn" class="mini-action-btn">Cerrar</button>
            </div>
            <textarea id="bento-copy-textarea" readonly rows="7" style="width:100%; padding:10px; border-radius:12px; border:1px solid var(--border-color); background:var(--card-inner-bg); color:var(--text-main); font-size:max(16px, 1rem) !important; line-height:1.4; box-sizing:border-box; margin-bottom:12px;"></textarea>
            <button type="button" id="btn-bento-copy-select" class="btn btn-primary" style="width:100%;">Seleccionar todo</button>
        </div>
    `;
    document.body.appendChild(modal);
    const ta = modal.querySelector('#bento-copy-textarea');
    if (ta) ta.value = String(text ?? '');
    const close = () => modal.remove();
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
    modal.querySelector('#close-bento-copy-btn')?.addEventListener('click', close);
    modal.querySelector('#btn-bento-copy-select')?.addEventListener('click', () => {
        if (!ta) return;
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
    });
};

// Reemplazo global no bloqueante de window.alert() por Bento UI / Toast
(() => {
    if (window._lumenBentoAlertPatched) return;
    window._lumenBentoAlertPatched = true;
    window.alert = (rawMsg) => {
        const text = String(rawMsg ?? '').trim();
        if (!text) return;
        const isError = /inválid|error|duplicad|no se pudo|no hay|supera|debes|falta|ingresa|selecciona|bloque|no puedes|no admite|no tiene|es \$0|mayor a \$0|mayor a \$ 0|menor al|incorrecta/i.test(text);
        const isSuccess = /^✓|actualizad|guardad|copiad|cread|exitos|consignad|registrad/i.test(text);
        if (text.includes('\n') || text.length > 105) {
            const firstLine = text.split('\n')[0];
            const hasHeading = text.includes('\n\n') && firstLine.length <= 42;
            const title = hasHeading ? firstLine : (isError ? 'Atención' : (isSuccess ? 'Listo' : 'Información'));
            const body = hasHeading ? text.slice(firstLine.length).trim() : text;
            window.openBentoAlertModal(body, { title, danger: isError });
        } else {
            window.showLumenToast(text, isError ? 'error' : (isSuccess ? 'success' : 'info'));
        }
    };
})();
// ==========================================
// SELECTORES BENTO UI PARA TRANSACCIONES
// ==========================================
(() => {
    const PICKER_IDS = Array.from(document.querySelectorAll('.bento-select-trigger'))
        .map(btn => btn.getAttribute('data-target-select'))
        .filter(Boolean);
    const pickerModal = document.getElementById('bento-picker-modal');
    const pickerList = document.getElementById('bento-picker-list');
    const pickerTitle = document.getElementById('bento-picker-title');
    const pickerSubtitle = document.getElementById('bento-picker-subtitle');
    const pickerIcon = document.getElementById('bento-picker-icon');
    const searchWrap = document.getElementById('bento-picker-search-wrap');
    const searchInput = document.getElementById('bento-picker-search');

    if (!pickerModal || !pickerList) return;

    let activeSelect = null;

    const parseOptionLabel = (rawText) => {
        let label = (rawText || '').trim();
        let isDefault = false;
        let amountBadge = '';

        if (/[★⭐]/.test(label)) {
            isDefault = true;
            label = label.replace(/[★⭐]/g, '').trim();
        }
        const amtMatch = label.match(/\(([^)]*\$[^)]*)\)\s*$/);
        if (amtMatch) {
            amountBadge = amtMatch[1].trim();
            label = label.replace(amtMatch[0], '').trim();
        }
        return { label, isDefault, amountBadge };
    };

    const syncTriggerButton = (selectId) => {
        const selectEl = document.getElementById(selectId);
        const triggerBtn = document.getElementById(`bento-trigger-${selectId}`);
        if (!selectEl || !triggerBtn) return;

        const textSpan = triggerBtn.querySelector('.bento-trigger-text');
        const selectedOpt = selectEl.options[selectEl.selectedIndex];

        if (selectedOpt && selectedOpt.value !== '') {
            const { label, isDefault } = parseOptionLabel(selectedOpt.textContent);
            textSpan.textContent = isDefault ? `${label} ★` : label;
            textSpan.style.color = 'var(--text-main)';
        } else {
            textSpan.textContent = selectedOpt ? selectedOpt.textContent : 'Seleccionar...';
            textSpan.style.color = 'var(--text-muted)';
        }

        // Sincronizar bloqueo (ej. cuando en Modo Viaje pagó el acompañante)
        const isLocked = selectEl.disabled || selectEl.style.pointerEvents === 'none';
        triggerBtn.style.opacity = isLocked ? '0.68' : '1';
        triggerBtn.style.pointerEvents = isLocked ? 'none' : 'auto';
    };

    const getGroupIconSvg = (groupLabel, isCategory) => {
        const lower = (groupLabel || '').toLowerCase();
        if (isCategory) {
            return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>`;
        }
        if (lower.includes('tarjeta') || lower.includes('crédito')) {
            return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`;
        }
        if (lower.includes('cobrar') || lower.includes('favor')) {
            return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><polyline points="17 11 19 13 23 9"/></svg>`;
        }
        if (lower.includes('bolsillo') || lower.includes('ahorro')) {
            return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/></svg>`;
        }
        return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/></svg>`;
    };

    const getLiveAccountBadge = (optValue, existingBadge, isCategory) => {
        if (existingBadge) return { text: existingBadge, style: '' };
        if (isCategory || !optValue || optValue === 'adjustment' || optValue === 'CxC_Gastos_Acompanante') {
            return { text: '', style: '' };
        }
        if (typeof formatMoney !== 'function' || typeof financeData === 'undefined') {
            return { text: '', style: '' };
        }

        const valStr = String(optValue);
        const balMap = (typeof currentBalances !== 'undefined' && currentBalances) ? currentBalances : {};
        const hasBal = Object.prototype.hasOwnProperty.call(balMap, valStr);
        const rawBal = hasBal ? Number(balMap[valStr]) : null;

        // 1. Bolsillos de Ahorro
        const pocket = (financeData.pockets || []).find(p => String(p.id) === valStr);
        if (pocket) {
            const pBal = rawBal !== null
                ? rawBal
                : (typeof computePocketMetrics === 'function'
                    ? computePocketMetrics(pocket).balance
                    : Number(pocket.saved || 0) + Number(pocket.yields || 0));
            return { text: formatMoney(pBal), style: '' };
        }

        // 2. Cuentas, Deudas a Favor, Tarjetas o Préstamos
        const acc = (financeData.customAccounts || []).find(a => String(a.id) === valStr);
        if (acc) {
            if (acc.category === 'credit_card') {
                const limit = Number(acc.creditLimit || 0);
                const debt = rawBal !== null ? rawBal : 0;
                if (limit > 0) {
                    const avail = Math.max(0, limit - debt);
                    return {
                        text: `Disp: ${formatMoney(avail)}`,
                        style: 'color: var(--positive); background: var(--positive-bg);'
                    };
                }
                return { text: formatMoney(debt), style: '' };
            }
            if (acc.category === 'debt') {
                return {
                    text: formatMoney(rawBal !== null ? rawBal : 0),
                    style: 'color: var(--negative); background: var(--negative-bg);'
                };
            }
            if (rawBal !== null) {
                const negStyle = rawBal < 0 ? 'color: var(--negative); background: var(--negative-bg);' : '';
                return { text: formatMoney(rawBal), style: negStyle };
            }
        } else if (rawBal !== null) {
            const negStyle = rawBal < 0 ? 'color: var(--negative); background: var(--negative-bg);' : '';
            return { text: formatMoney(rawBal), style: negStyle };
        }

        return { text: '', style: '' };
    };

    const renderPickerOptions = (filterText = '') => {
        if (!activeSelect) return;
        const query = filterText.trim().toLowerCase();
        const isCategory = activeSelect.id === 'trans-category'
            || activeSelect.id === 'quick-action-category'
            || activeSelect.id.startsWith('split-cat-')
            || activeSelect.id.includes('category');
        const currentVal = activeSelect.value;

        const groups = [];
        const optgroups = activeSelect.querySelectorAll('optgroup');

        if (optgroups.length > 0) {
            optgroups.forEach(og => {
                const opts = Array.from(og.querySelectorAll('option')).filter(o => !o.disabled && o.value !== '');
                if (opts.length > 0) groups.push({ label: og.label, options: opts });
            });
            const looseOpts = Array.from(activeSelect.children).filter(el => el.tagName === 'OPTION' && !el.disabled && el.value !== '');
            if (looseOpts.length > 0) {
                groups.unshift({ label: isCategory ? 'General' : 'Otras opciones', options: looseOpts });
            }
        } else {
            const opts = Array.from(activeSelect.querySelectorAll('option')).filter(o => !o.disabled && o.value !== '');
            groups.push({ label: '', options: opts });
        }

        let html = '';
        let totalVisible = 0;

        groups.forEach(g => {
            const filtered = g.options.filter(opt => {
                if (!query) return true;
                return opt.textContent.toLowerCase().includes(query) || g.label.toLowerCase().includes(query);
            });
            if (filtered.length === 0) return;
            totalVisible += filtered.length;

            const escPick = window.escapeHtml || ((s) => String(s ?? ''));
            const escPickAttr = window.escapeAttr || escPick;

            const buildOptionBtnHtml = (opt, extraCls = '', prefixIconHtml = '') => {
                const isSelected = String(opt.value) === String(currentVal);
                const { label, isDefault, amountBadge } = parseOptionLabel(opt.textContent);
                const badge = getLiveAccountBadge(opt.value, amountBadge, isCategory);
                return `
                    <button type="button" class="bento-picker-option ${extraCls} ${isSelected ? 'selected' : ''}" data-opt-value="${escPickAttr(opt.value)}">
                        <div style="min-width: 0; flex: 1; display: flex; align-items: center; gap: 10px;">
                            ${prefixIconHtml}
                            <div class="bento-picker-opt-title" style="min-width: 0;">
                                <span>${escPick(label)}</span>
                                ${isDefault ? `<span class="bento-picker-star-pill">★ Predet.</span>` : ''}
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                            ${badge.text ? `<span class="bento-picker-amt-pill" style="${badge.style}">${escPick(badge.text)}</span>` : ''}
                            ${isSelected ? `<span class="bento-picker-check"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>` : ''}
                        </div>
                    </button>
                `;
            };

            if (isCategory && g.label) {
                const hasSelected = filtered.some(opt => String(opt.value) === String(currentVal));
                const iconBoxHtml = (() => {
                    const rawFromVal = String(filtered[0]?.value || g.options?.[0]?.value || '').split('::')[0].trim();
                    const normKey = (s) => (typeof cleanCatName === 'function'
                        ? cleanCatName(s || '')
                        : (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(s || '') : String(s || ''))
                    ).trim().toLowerCase();
                    const targetClean = normKey(g.label);
                    const targetRaw = normKey(rawFromVal || g.label);
                    const expCats = Array.isArray(financeData?.categories?.expense) ? financeData.categories.expense : [];
                    const incCats = Array.isArray(financeData?.categories?.income) ? financeData.categories.income : [];
                    const preferInc = Boolean(
                        (document.getElementById('transaction-modal') && !document.getElementById('transaction-modal').classList.contains('hidden') && document.getElementById('type')?.value === 'income') ||
                        (document.getElementById('subscriptions-modal') && !document.getElementById('subscriptions-modal').classList.contains('hidden') && document.getElementById('new-sub-type')?.value === 'income') ||
                        (document.getElementById('receivables-modal') && !document.getElementById('receivables-modal').classList.contains('hidden'))
                    );
                    const searchOrder = preferInc
                        ? [{ list: incCats, type: 'income' }, { list: expCats, type: 'expense' }]
                        : [{ list: expCats, type: 'expense' }, { list: incCats, type: 'income' }];

                    let matchedCat = null;
                    let matchedType = preferInc ? 'income' : 'expense';
                    for (const bucket of searchOrder) {
                        const hit = bucket.list.find((c) => {
                            if (!c) return false;
                            return (rawFromVal && c.name === rawFromVal)
                                || normKey(c.name) === targetRaw
                                || normKey(c.name) === targetClean;
                        });
                        if (hit) {
                            matchedCat = hit;
                            matchedType = bucket.type;
                            break;
                        }
                    }

                    const fallbackKey = matchedCat?.name || rawFromVal || g.label;
                    const iconName = (matchedCat && matchedCat.icon)
                        ? matchedCat.icon
                        : (typeof inferCategoryIcon === 'function' ? inferCategoryIcon(fallbackKey, matchedType) : 'layers');
                    const tokens = window.LumenTheme?.resolveEntityTokens
                        ? window.LumenTheme.resolveEntityTokens(matchedCat, fallbackKey)
                        : { softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };
                    const iconSvg = typeof renderIcon === 'function'
                        ? renderIcon(iconName, 17)
                        : (window.LumenUI?.iconSvg ? window.LumenUI.iconSvg(iconName, 17) : getGroupIconSvg(g.label, true));

                    return `<span class="bento-cat-acc-ico" style="--entity-soft:${escPickAttr(tokens.softBg)}; --entity-fg:${escPickAttr(tokens.fgOnCard)};">${iconSvg}</span>`;
                })();

                if (g.options.length === 1 && filtered.length === 1) {
                    html += `<div class="bento-cat-single-wrap">${buildOptionBtnHtml(filtered[0], 'bento-cat-single-btn', iconBoxHtml)}</div>`;
                } else {
                    const subCount = Math.max(0, filtered.length - 1);
                    const countLabel = query
                        ? `${filtered.length} ${filtered.length === 1 ? 'resultado' : 'resultados'}`
                        : (subCount === 1 ? '1 subcat.' : `${subCount} subcat.`);
                    const openAttr = (query || hasSelected) ? ' open' : '';
                    const nameAttr = query ? '' : ' name="bento-cat-group"';
                    html += `
                        <details class="bento-cat-accordion${hasSelected ? ' has-selected' : ''}"${openAttr}${nameAttr}>
                            <summary class="bento-cat-acc-head">
                                <span class="bento-cat-acc-left">
                                    ${iconBoxHtml}
                                    <span class="bento-cat-acc-title">${escPick(g.label)}</span>
                                </span>
                                <span class="bento-cat-acc-right">
                                    <span class="bento-cat-acc-count">${escPick(countLabel)}</span>
                                    <svg class="bento-cat-acc-chev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                                </span>
                            </summary>
                            <div class="bento-cat-acc-body">
                                ${filtered.map(opt => buildOptionBtnHtml(opt, 'bento-cat-sub-opt')).join('')}
                            </div>
                        </details>
                    `;
                }
            } else if (g.label) {
                const labeledGroupCount = groups.filter(grp => grp.label && grp.options && grp.options.length > 0).length;
                const hasSelected = filtered.some(opt => String(opt.value) === String(currentVal));
                const grpToneCls = (() => {
                    const low = String(g.label || '').toLowerCase();
                    if (/liquidez|efectivo|ahorro.*cuent|billetera|banco/.test(low)) return 'is-grp-liquid';
                    if (/bolsillo|meta/.test(low)) return 'is-grp-pocket';
                    if (/tarjeta|cr[eé]dito/.test(low)) return 'is-grp-card';
                    if (/pr[eé]stamo|deuda|cupo|rotativo/.test(low)) return 'is-grp-debt';
                    if (/cobrar|favor|tercero/.test(low)) return 'is-grp-cxc';
                    return 'is-grp-default';
                })();
                const iconBoxHtml = `<span class="bento-cat-acc-ico ${grpToneCls}">${getGroupIconSvg(g.label, false)}</span>`;
                const countLabel = query
                    ? `${filtered.length} ${filtered.length === 1 ? 'resultado' : 'resultados'}`
                    : (hasSelected ? `✓ ${filtered.length}` : String(filtered.length));
                const openAttr = (query || labeledGroupCount <= 1) ? ' open' : '';
                const nameAttr = query ? '' : ' name="bento-acc-group"';
                html += `
                    <details class="bento-cat-accordion bento-acc-accordion${hasSelected ? ' has-selected' : ''}"${openAttr}${nameAttr}>
                        <summary class="bento-cat-acc-head">
                            <span class="bento-cat-acc-left">
                                ${iconBoxHtml}
                                <span class="bento-cat-acc-title">${escPick(g.label)}</span>
                            </span>
                            <span class="bento-cat-acc-right">
                                <span class="bento-cat-acc-count">${escPick(countLabel)}</span>
                                <svg class="bento-cat-acc-chev" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
                            </span>
                        </summary>
                        <div class="bento-cat-acc-body">
                            ${filtered.map(opt => buildOptionBtnHtml(opt, 'bento-cat-sub-opt')).join('')}
                        </div>
                    </details>
                `;
            } else {
                html += `<div class="bento-picker-group-wrap"><div class="bento-picker-island">`;
                filtered.forEach(opt => {
                    html += buildOptionBtnHtml(opt);
                });
                html += `</div></div>`;
            }
        });

        if (totalVisible === 0) {
            html = `<div style="text-align: center; padding: 28px 12px; color: var(--text-muted); font-size: 0.8125rem;">No se encontraron resultados.</div>`;
        }

        pickerList.innerHTML = html;
    };

    const pickerFooter = document.getElementById('bento-picker-footer');
    const openNewCatBtn = document.getElementById('btn-bento-open-new-cat');
    const openNewCatLbl = document.getElementById('bento-open-new-cat-label');
    const quickCatWrap = document.getElementById('bento-quick-cat-form-wrap');
    const quickCatTitle = document.getElementById('bento-quick-cat-title');
    const quickCatNameInp = document.getElementById('bento-quick-cat-name');
    const quickCatLimitInp = document.getElementById('bento-quick-cat-limit');

    const resolvePickerCategoryType = (selectEl) => {
        if (!selectEl) return 'expense';
        const sId = selectEl.id || '';
        if (selectEl.dataset.catType === 'income' || sId === 'new-recv-category') return 'income';
        if (selectEl.dataset.catType === 'expense') return 'expense';
        if (sId === 'new-sub-category') {
            return document.getElementById('new-sub-type')?.value === 'income' ? 'income' : 'expense';
        }
        if (sId === 'trans-category' || sId.startsWith('split-cat-')) {
            return document.getElementById('type')?.value === 'income' ? 'income' : 'expense';
        }
        return 'expense';
    };

    const resetQuickCatForm = () => {
        quickCatWrap?.classList.add('hidden');
        openNewCatBtn?.classList.remove('hidden');
        if (quickCatNameInp) quickCatNameInp.value = '';
        if (quickCatLimitInp) quickCatLimitInp.value = '';
    };

    const closeBentoPicker = () => {
        pickerModal.classList.add('hidden');
        activeSelect = null;
        if (searchInput) searchInput.value = '';
        resetQuickCatForm();
    };

    const openBentoPicker = (selectId) => {
        const selectEl = document.getElementById(selectId);
        if (!selectEl) return;
        activeSelect = selectEl;

        const isCategory = selectId === 'trans-category' || selectId.startsWith('split-cat-') || selectId.includes('category');
        const isAccountField = selectId === 'account' || selectId === 'to-account' || selectId.startsWith('split-acc-') || selectId.includes('account') || selectId.includes('acc');
        const triggerBtn = document.getElementById(`bento-trigger-${selectId}`);
        const siblingLabel = triggerBtn?.closest('.form-group')?.querySelector('label');
        const dynamicTitle = (siblingLabel ? siblingLabel.textContent.trim() : '') || selectEl.getAttribute('aria-label') || 'Seleccionar opción';

        pickerTitle.textContent = isCategory ? 'Seleccionar Categoría' : dynamicTitle;
        pickerSubtitle.textContent = isCategory
            ? 'Elige la categoría del movimiento'
            : (isAccountField ? 'Selecciona el origen o destino del dinero' : 'Toca una opción para elegir');

        pickerIcon.innerHTML = getGroupIconSvg(isCategory ? 'cat' : (isAccountField ? 'liquidez' : 'cat'), !isAccountField);

        const totalOpts = selectEl.querySelectorAll('option').length;
        if (searchWrap) {
            searchWrap.classList.toggle('hidden', !(isCategory || totalOpts > 7));
            if (searchInput) searchInput.value = '';
        }

        const canCreateCat = isCategory
            && selectId !== 'cat-delete-target-select'
            && typeof createQuickCategoryFromPicker === 'function'
            && !window.LumenSecurity?.isVaultLocked?.();

        resetQuickCatForm();
        if (pickerFooter) {
            pickerFooter.classList.toggle('hidden', !canCreateCat);
            if (canCreateCat) {
                const cType = resolvePickerCategoryType(selectEl);
                if (openNewCatLbl) openNewCatLbl.textContent = cType === 'income' ? 'Nueva categoría de ingreso' : 'Nueva categoría';
                if (quickCatTitle) quickCatTitle.textContent = cType === 'income' ? 'Crear categoría de ingreso' : 'Crear categoría de gasto';
                if (quickCatLimitInp) quickCatLimitInp.placeholder = cType === 'income' ? 'Meta mensual opcional ($)' : 'Tope mensual opcional ($)';
            }
        }

        renderPickerOptions('');
        document.body.appendChild(pickerModal);
        pickerModal.classList.remove('hidden');
    };

    openNewCatBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!activeSelect) return;
        openNewCatBtn.classList.add('hidden');
        quickCatWrap?.classList.remove('hidden');
        if (quickCatNameInp) {
            const typedSearch = (searchInput?.value || '').trim();
            if (typedSearch && !quickCatNameInp.value) quickCatNameInp.value = typedSearch;
            setTimeout(() => quickCatNameInp.focus(), 40);
        }
    });

    document.getElementById('btn-bento-cancel-new-cat')?.addEventListener('click', (e) => {
        e.stopPropagation();
        resetQuickCatForm();
    });

    quickCatLimitInp?.addEventListener('input', (e) => {
        if (typeof applyLiveDecimalFormatting === 'function') applyLiveDecimalFormatting(e.target);
    });

    document.getElementById('btn-bento-save-new-cat')?.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!activeSelect || typeof createQuickCategoryFromPicker !== 'function') return;
        const targetSelect = activeSelect;
        const catType = resolvePickerCategoryType(targetSelect);
        const rawName = (quickCatNameInp?.value || '').trim();
        const limVal = parseMoneyInput(quickCatLimitInp?.value || '');

        const res = createQuickCategoryFromPicker({
            name: rawName,
            type: catType,
            limit: limVal
        });

        if (!res.ok) {
            alert(res.reason || 'No se pudo crear la categoría.');
            quickCatNameInp?.focus();
            return;
        }

        if (typeof renderCategoryOptions === 'function') {
            const omniType = document.getElementById('type')?.value || catType;
            if (omniType !== 'transfer') renderCategoryOptions(omniType);
        }

        if (!Array.from(targetSelect.options).some(o => o.value === res.selectValue)) {
            const opt = document.createElement('option');
            opt.value = res.selectValue;
            opt.textContent = res.subcategoryName && res.subcategoryName !== 'General'
                ? `${res.categoryName} › ${res.subcategoryName}`
                : res.categoryName;
            targetSelect.appendChild(opt);
        }

        if (targetSelect.id === 'trans-category' && typeof txManualCategory !== 'undefined') {
            txManualCategory = res.selectValue;
        }
        targetSelect.value = res.selectValue;
        targetSelect.dispatchEvent(new Event('change', { bubbles: true }));
        targetSelect.dispatchEvent(new Event('input', { bubbles: true }));
        syncTriggerButton(targetSelect.id);

        if (typeof activeMainTab !== 'undefined' && activeMainTab === 'budget' && typeof renderBudgetView === 'function') {
            renderBudgetView();
        }
        window.showLumenToast?.(`Categoría "${res.subcategoryName !== 'General' ? res.subcategoryName : res.categoryName}" creada`, 'success');
        closeBentoPicker();
    });

    quickCatNameInp?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            document.getElementById('btn-bento-save-new-cat')?.click();
        }
    });

    // Enlazar disparadores estáticos y convertir automáticamente cualquier <select> dinámico en modales
    const valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');

    const bindBentoSelect = (selectEl) => {
        if (!selectEl || selectEl.dataset.bentoBound === '1') return;

        if (!selectEl.id) {
            selectEl.id = 'bento-auto-sel-' + Math.random().toString(36).slice(2, 8);
        }
        const selectId = selectEl.id;
        let triggerBtn = document.getElementById(`bento-trigger-${selectId}`);

        // Si el <select> fue creado dinámicamente por JS y no tiene botón Bento, crearlo automáticamente
        if (!triggerBtn) {
            if (selectEl.classList.contains('hidden') || selectEl.getAttribute('aria-hidden') === 'true') return;
            if (!selectEl.closest('.modal, #budget-page-view') && selectEl.dataset.bentoCompact !== '1') return;

            triggerBtn = document.createElement('button');
            triggerBtn.type = 'button';
            triggerBtn.id = `bento-trigger-${selectId}`;
            triggerBtn.className = 'bento-select-trigger';
            triggerBtn.setAttribute('data-target-select', selectId);
            triggerBtn.setAttribute('aria-haspopup', 'listbox');
            if (selectEl.dataset.bentoCompact === '1') {
                triggerBtn.style.cssText = 'width: auto; min-height: 30px; padding: 4px 10px; font-size: 0.7188rem; font-weight: 700; border-radius: 10px; flex-shrink: 0;';
            }
            triggerBtn.innerHTML = `
                <span class="bento-trigger-text">Seleccionar...</span>
                <svg class="bento-trigger-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
            `;

            selectEl.classList.add('hidden');
            selectEl.setAttribute('aria-hidden', 'true');
            selectEl.tabIndex = -1;
            selectEl.parentNode.insertBefore(triggerBtn, selectEl);
        }

        if (selectEl.required) {
            selectEl.dataset.wasRequired = '1';
            selectEl.required = false;
        }
        selectEl.dataset.bentoBound = '1';
        triggerBtn.addEventListener('click', () => openBentoPicker(selectId));
        selectEl.addEventListener('change', () => syncTriggerButton(selectId));
        selectEl.form?.addEventListener('reset', () => setTimeout(() => syncTriggerButton(selectId), 0));

        if (valueDesc && valueDesc.get && valueDesc.set) {
            Object.defineProperty(selectEl, 'value', {
                configurable: true,
                get() { return valueDesc.get.call(this); },
                set(val) {
                    if (selectId === 'account') {
                        const trip = typeof financeData !== 'undefined' ? financeData.tripMode : null;
                        const isSharedOn = !!document.getElementById('tx-is-shared-check')?.checked;
                        const payerVal = document.getElementById('tx-hidden-payer')?.value || 'me';
                        if (trip && trip.active && trip.isShared && isSharedOn && payerVal === 'companion' && val !== 'CxC_Gastos_Acompanante') {
                            return;
                        }
                    }
                    if (selectId === 'trans-category' && typeof txManualCategory !== 'undefined' && txManualCategory && val !== txManualCategory) {
                        return;
                    }
                    valueDesc.set.call(this, val);
                    syncTriggerButton(selectId);
                }
            });
        }

        const obs = new MutationObserver(() => syncTriggerButton(selectId));
        obs.observe(selectEl, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'disabled'] });
        syncTriggerButton(selectId);
    };

    const bindTriggerTarget = (btn) => {
        const targetId = btn?.getAttribute?.('data-target-select');
        const sel = targetId ? document.getElementById(targetId) : null;
        if (sel) bindBentoSelect(sel);
    };

    // 1. Enlazar todos los triggers que ya vienen en index.html
    document.querySelectorAll('.bento-select-trigger[data-target-select]').forEach(bindTriggerTarget);

    // 2. Detectar y enlazar tanto <select> dinámicos visibles como pares .bento-select-trigger + select.hidden dinámicos
    const DYNAMIC_SELECT_SELECTOR = '.modal select:not(.hidden), select[data-bento-compact="1"]:not(.hidden)';
    const DYNAMIC_TRIGGER_SELECTOR = '.bento-select-trigger[data-target-select]';
    document.querySelectorAll(DYNAMIC_SELECT_SELECTOR).forEach(bindBentoSelect);
    const selectDomObserver = new MutationObserver((mutations) => {
        mutations.forEach(m => {
            m.addedNodes.forEach(node => {
                if (node.nodeType !== 1) return;
                if (node.matches?.(DYNAMIC_TRIGGER_SELECTOR)) bindTriggerTarget(node);
                node.querySelectorAll?.(DYNAMIC_TRIGGER_SELECTOR).forEach(bindTriggerTarget);
                if (node.matches?.(DYNAMIC_SELECT_SELECTOR)) bindBentoSelect(node);
                node.querySelectorAll?.(DYNAMIC_SELECT_SELECTOR).forEach(bindBentoSelect);
            });
        });
    });
    selectDomObserver.observe(document.body, { childList: true, subtree: true });

    // Respaldo delegado: si algún trigger dinámico se toca antes del micro-turno del observer, enlaza y abre al primer toque
    document.addEventListener('click', (e) => {
        const btn = e.target?.closest?.(DYNAMIC_TRIGGER_SELECTOR);
        if (!btn) return;
        const targetId = btn.getAttribute('data-target-select');
        const sel = targetId ? document.getElementById(targetId) : null;
        if (sel && sel.dataset.bentoBound !== '1') {
            bindBentoSelect(sel);
            openBentoPicker(sel.id);
        }
    });

    document.getElementById('type')?.addEventListener('change', () => {
        if (typeof txManualCategory !== 'undefined') txManualCategory = null;
    });
    document.getElementById('transaction-form')?.addEventListener('reset', () => {
        if (typeof txManualCategory !== 'undefined') txManualCategory = null;
    });

    pickerList.addEventListener('click', (e) => {
        const optBtn = e.target.closest('.bento-picker-option');
        if (!optBtn || !activeSelect) return;

        const chosenVal = optBtn.getAttribute('data-opt-value');
        if (activeSelect.id === 'trans-category' && typeof txManualCategory !== 'undefined') {
            txManualCategory = chosenVal;
        }
        if (activeSelect.id === 'account' && typeof tripUserOverrodeAccount !== 'undefined') {
            tripUserOverrodeAccount = true;
        }
        activeSelect.value = chosenVal;
        activeSelect.dispatchEvent(new Event('change', { bubbles: true }));
        activeSelect.dispatchEvent(new Event('input', { bubbles: true }));
        syncTriggerButton(activeSelect.id);
        closeBentoPicker();
    });

    searchInput?.addEventListener('input', (e) => renderPickerOptions(e.target.value));
    document.getElementById('close-bento-picker-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeBentoPicker();
    });
    pickerModal.addEventListener('click', (e) => {
        if (e.target === pickerModal) {
            e.stopPropagation();
            closeBentoPicker();
        }
    });

    // 3. Controlador de Conciliación Inteligente (Ajuste silencioso vs. Movimiento real categorizado)
    const recForm = document.getElementById('reconcile-form');
    const recRealInp = document.getElementById('reconcile-real-amount');
    const recModeInp = document.getElementById('reconcile-mode-input');
    const recBox = document.getElementById('reconcile-mode-box');
    const recDiffSummary = document.getElementById('reconcile-diff-summary');
    const recModeTabs = document.getElementById('reconcile-mode-tabs');
    const recModeHint = document.getElementById('reconcile-mode-hint');
    const recRealFields = document.getElementById('reconcile-real-tx-fields');
    const recCatSel = document.getElementById('reconcile-tx-category');
    const recCatLbl = document.getElementById('reconcile-tx-cat-label');
    const recDescInp = document.getElementById('reconcile-tx-desc');
    const recSubmitBtn = document.getElementById('reconcile-submit-btn');

    const populateReconcileCategorySelect = (txType) => {
        if (!recCatSel) return;
        const cleanType = txType === 'income' ? 'income' : 'expense';
        const prevVal = recCatSel.value;
        recCatSel.dataset.catType = cleanType;

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const list = [...(financeData?.categories?.[cleanType] || [])]
            .filter(c => c && !c.isArchived)
            .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));

        let html = '';
        list.forEach(cat => {
            const labelCat = esc(cleanCatName(cat.name));
            const rawCatAttr = escA(cat.name);
            const activeSubs = Array.isArray(cat.subcategories)
                ? [...cat.subcategories].filter(s => !s.isArchived).sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }))
                : [];
            if (activeSubs.length > 0) {
                html += `<optgroup label="${escA(cleanCatName(cat.name))}">`;
                html += `<option value="${rawCatAttr}::General">${labelCat} (General)</option>`;
                activeSubs.forEach(sub => {
                    html += `<option value="${rawCatAttr}::${escA(sub.name)}">↳ ${esc(cleanCatName(sub.name))}</option>`;
                });
                html += `</optgroup>`;
            } else {
                html += `<option value="${rawCatAttr}::General">${labelCat}</option>`;
            }
        });
        recCatSel.innerHTML = html;

        if (prevVal && Array.from(recCatSel.options).some(o => o.value === prevVal)) {
            recCatSel.value = prevVal;
        } else {
            const defaultOpt = Array.from(recCatSel.options).find(o => /otros/i.test(o.textContent || '')) || recCatSel.options[0];
            if (defaultOpt) recCatSel.value = defaultOpt.value;
        }
        syncTriggerButton('reconcile-tx-category');
    };

    const syncReconcileSmartUI = () => {
        if (!recRealInp || !recBox) return;
        const rawTxt = String(recRealInp.value || '').trim();
        const accountId = document.getElementById('reconcile-account-id')?.value || '';
        if (!rawTxt || !accountId) {
            recBox.classList.add('hidden');
            if (recSubmitBtn) recSubmitBtn.textContent = 'Ajustar';
            return;
        }

        const acc = typeof getAccountObj === 'function' ? getAccountObj(accountId) : { category: 'asset' };
        const realAmt = parseMoneyInput(rawTxt);
        const curBal = round2((typeof currentBalances !== 'undefined' && currentBalances?.[accountId]) || 0);
        const diff = round2(realAmt - curBal);

        if (Math.abs(diff) < 0.01) {
            recBox.classList.add('hidden');
            if (recSubmitBtn) recSubmitBtn.textContent = 'Ajustar';
            return;
        }

        const isLiab = typeof isLiabilityCategory === 'function' && isLiabilityCategory(acc.category);
        const txType = isLiab ? (diff > 0 ? 'expense' : 'income') : (diff > 0 ? 'income' : 'expense');
        const mode = recModeInp?.value === 'real' ? 'real' : 'silent';
        const esc = window.escapeHtml || ((s) => String(s ?? ''));

        recBox.classList.remove('hidden');
        if (recDiffSummary) {
            const sign = diff > 0 ? '+' : '−';
            const tagTxt = txType === 'expense' ? 'Faltante / Cargo' : 'Sobrante / Abono';
            const tone = txType === 'expense' ? 'negative' : 'positive';
            recDiffSummary.innerHTML = `
                <span style="color:var(--text-muted);">${esc(tagTxt)}:</span>
                <strong class="${tone} privacy-sensitive">${sign}${formatMoney(Math.abs(diff))}</strong>
            `;
        }

        recModeTabs?.querySelectorAll('.reconcile-mode-tab').forEach(btn => {
            const active = btn.getAttribute('data-rec-mode') === mode;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        if (mode === 'real') {
            recRealFields?.classList.remove('hidden');
            populateReconcileCategorySelect(txType);
            if (recCatLbl) {
                recCatLbl.textContent = txType === 'expense' ? 'Categoría del gasto' : 'Categoría del ingreso';
            }
            if (recDescInp) {
                recDescInp.placeholder = txType === 'expense' ? 'Ej. Gastos varios no anotados' : 'Ej. Ingreso o ajuste a favor';
            }
            if (recModeHint) {
                recModeHint.textContent = txType === 'expense'
                    ? 'Se registrará como gasto real en tu historial y contará en tu presupuesto del mes.'
                    : 'Se registrará como ingreso real en tu historial y flujo de caja del mes.';
            }
            if (recSubmitBtn) {
                recSubmitBtn.textContent = txType === 'expense' ? 'Guardar gasto' : 'Guardar ingreso';
            }
        } else {
            recRealFields?.classList.add('hidden');
            if (recModeHint) {
                recModeHint.textContent = 'Cuadra el saldo al instante sin afectar tu presupuesto ni tus gráficos de gasto.';
            }
            if (recSubmitBtn) recSubmitBtn.textContent = 'Ajustar';
        }
    };

    const resetReconcileSmartUI = () => {
        if (recModeInp) recModeInp.value = 'silent';
        if (recRealInp) recRealInp.value = '';
        if (recDescInp) recDescInp.value = '';
        recBox?.classList.add('hidden');
        if (recSubmitBtn) recSubmitBtn.textContent = 'Ajustar';
    };

    recRealInp?.addEventListener('input', syncReconcileSmartUI);
    recModeTabs?.addEventListener('click', (e) => {
        const btn = e.target.closest('.reconcile-mode-tab[data-rec-mode]');
        if (!btn || !recModeInp) return;
        e.stopPropagation();
        recModeInp.value = btn.getAttribute('data-rec-mode') === 'real' ? 'real' : 'silent';
        syncReconcileSmartUI();
    });

    const accDetailObsEl = document.getElementById('account-detail-view');
    if (accDetailObsEl) {
        new MutationObserver(() => {
            if (!accDetailObsEl.classList.contains('hidden')) {
                resetReconcileSmartUI();
            }
        }).observe(accDetailObsEl, { attributes: true, attributeFilter: ['class'] });
    }

    recForm?.addEventListener('submit', (e) => {
        if (recModeInp?.value !== 'real') return; // Dejar pasar al manejador silencioso estándar
        e.preventDefault();
        e.stopImmediatePropagation();

        const accountId = document.getElementById('reconcile-account-id')?.value || '';
        const acc = typeof getAccountObj === 'function' ? getAccountObj(accountId) : null;
        if (!acc || !accountId) return;

        const realAmount = parseMoneyInput(recRealInp?.value || '');
        const currentBal = round2((typeof currentBalances !== 'undefined' && currentBalances?.[accountId]) || 0);
        const diff = round2(realAmount - currentBal);
        if (Math.abs(diff) < 0.01) {
            alert('El monto registrado ya coincide con el real.');
            return;
        }

        const isLiab = typeof isLiabilityCategory === 'function' && isLiabilityCategory(acc.category);
        const txType = isLiab ? (diff > 0 ? 'expense' : 'income') : (diff > 0 ? 'income' : 'expense');
        const absAmt = round2(Math.abs(diff));
        const rawCatVal = recCatSel?.value || '';
        const [catPart, subPart] = rawCatVal.split('::');
        const finalCat = catPart || (txType === 'income' ? 'Otros Ingresos' : 'Otros Gastos');
        const finalSub = subPart || 'General';
        const cleanDesc = stripLeadingEmoji(String(recDescInp?.value || '')).replace(/[<>]/g, '').trim()
            || (txType === 'expense' ? 'Diferencia de saldo (Gasto)' : 'Diferencia de saldo (Ingreso)');

        const now = new Date();
        const usedIds = new Set((financeData.transactions || []).map(t => Number(t.id)));
        let safeId = now.getTime() + Math.floor(Math.random() * 500);
        while (usedIds.has(safeId)) safeId += 1;

        const realTx = {
            id: safeId,
            monthId: getMonthId(now),
            type: txType,
            status: 'closed',
            account: accountId,
            category: finalCat,
            subcategory: finalSub,
            description: cleanDesc,
            amount: absAmt,
            date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
            isAdjustment: false,
            convertedFromAdjustment: true
        };

        if (txType === 'expense' && (acc.category === 'credit_card' || acc.debtType === 'revolving')) {
            realTx.installments = 1;
            realTx.paidInstallments = 0;
            realTx.rate = 0;
            realTx.rateType = 'monthly';
            realTx.zeroInterest = true;
            realTx.monthlyQuota = absAmt;
            realTx.totalWithInterest = absAmt;
        }

        financeData.transactions.push(realTx);
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        resetReconcileSmartUI();
        updateDashboard();
        openAccountDetail(accountId, lastAccountViewOrigin);
        window.showLumenToast?.(`Registrado en ${cleanCatName(finalCat)}`, 'success');
    }, true);
})();
// ==========================================
// SELECTOR BENTO UI AUTOMÁTICO PARA INPUTS DE MES
// ==========================================
(() => {
    const monthModal = document.getElementById('bento-month-picker-modal');
    const monthGrid = document.getElementById('bento-month-grid');
    const yearLabel = document.getElementById('bento-month-year-label');
    const titleEl = document.getElementById('bento-month-picker-title');
    const clearBtn = document.getElementById('bento-month-clear-btn');

    if (!monthModal || !monthGrid || !yearLabel) return;

    const MONTHS_FULL = [
        'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
        'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    const MONTHS_SHORT = [
        'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
        'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
    ];

    let activeMonthInput = null;
    let viewYear = new Date().getFullYear();

    const formatMonthDisplay = (ymValue) => {
        if (!ymValue || !/^\d{4}-\d{2}$/.test(ymValue)) return '';
        const [y, m] = ymValue.split('-');
        const mIdx = parseInt(m, 10) - 1;
        if (mIdx < 0 || mIdx > 11) return ymValue;
        return `${MONTHS_FULL[mIdx]} ${y}`;
    };

    const syncMonthTrigger = (inputEl) => {
        const triggerBtn = inputEl?._bentoMonthTrigger;
        if (!triggerBtn) return;
        const textSpan = triggerBtn.querySelector('.bento-trigger-text');
        const formatted = formatMonthDisplay(inputEl.value);

        if (formatted) {
            textSpan.textContent = formatted;
            textSpan.style.color = 'var(--text-main)';
        } else {
            textSpan.textContent = 'Seleccionar mes...';
            textSpan.style.color = 'var(--text-muted)';
        }
        triggerBtn.style.opacity = inputEl.disabled ? '0.68' : '1';
        triggerBtn.style.pointerEvents = inputEl.disabled ? 'none' : 'auto';
    };

    const renderMonthGrid = () => {
        yearLabel.textContent = String(viewYear);
        const now = new Date();
        const currYear = now.getFullYear();
        const currMonth = now.getMonth();
        const selectedVal = activeMonthInput ? activeMonthInput.value : '';

        monthGrid.innerHTML = MONTHS_SHORT.map((shortName, idx) => {
            const ym = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
            const isSelected = selectedVal === ym;
            const isCurrent = viewYear === currYear && idx === currMonth;
            return `
                <button type="button"
                    class="bento-month-cell ${isSelected ? 'selected' : ''} ${isCurrent ? 'is-current' : ''}"
                    data-ym="${ym}">
                    ${shortName}
                </button>
            `;
        }).join('');
    };

    const closeMonthPicker = () => {
        monthModal.classList.add('hidden');
        activeMonthInput = null;
    };

    const applyMonthValue = (ymValue) => {
        if (!activeMonthInput) return;
        activeMonthInput.value = ymValue;
        activeMonthInput.dispatchEvent(new Event('input', { bubbles: true }));
        activeMonthInput.dispatchEvent(new Event('change', { bubbles: true }));
        syncMonthTrigger(activeMonthInput);
        closeMonthPicker();
    };

    const openMonthPicker = (inputEl) => {
        activeMonthInput = inputEl;
        const siblingLabel = inputEl.closest('.form-group')?.querySelector('label');
        if (titleEl) {
            titleEl.textContent = siblingLabel ? siblingLabel.textContent.trim() : 'Seleccionar Mes';
        }

        if (inputEl.value && /^\d{4}-\d{2}$/.test(inputEl.value)) {
            viewYear = parseInt(inputEl.value.split('-')[0], 10);
        } else {
            viewYear = new Date().getFullYear();
        }

        if (clearBtn) {
            clearBtn.classList.toggle('hidden', inputEl.dataset.wasRequired === '1');
        }

        renderMonthGrid();
        document.body.appendChild(monthModal);
        monthModal.classList.remove('hidden');
    };

    const inputValDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');

    const upgradeMonthInput = (inputEl) => {
        if (!inputEl || inputEl.dataset.bentoMonthBound === '1') return;
        inputEl.dataset.bentoMonthBound = '1';

        if (inputEl.required) {
            inputEl.dataset.wasRequired = '1';
            inputEl.required = false;
        }

        const triggerBtn = document.createElement('button');
        triggerBtn.type = 'button';
        triggerBtn.className = 'bento-select-trigger bento-month-trigger';
        triggerBtn.setAttribute('aria-haspopup', 'dialog');
        triggerBtn.innerHTML = `
            <span class="bento-trigger-text">Seleccionar mes...</span>
            <svg class="bento-trigger-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        `;

        inputEl._bentoMonthTrigger = triggerBtn;
        inputEl.classList.add('hidden');
        inputEl.setAttribute('aria-hidden', 'true');
        inputEl.tabIndex = -1;
        inputEl.parentNode.insertBefore(triggerBtn, inputEl);

        if (inputValDesc && inputValDesc.get && inputValDesc.set) {
            Object.defineProperty(inputEl, 'value', {
                configurable: true,
                get() { return inputValDesc.get.call(this); },
                set(val) {
                    inputValDesc.set.call(this, val);
                    syncMonthTrigger(this);
                }
            });
        }

        triggerBtn.addEventListener('click', () => openMonthPicker(inputEl));
        inputEl.addEventListener('change', () => syncMonthTrigger(inputEl));
        inputEl.addEventListener('input', () => syncMonthTrigger(inputEl));

        syncMonthTrigger(inputEl);
    };

    document.querySelectorAll('input[type="month"]').forEach(upgradeMonthInput);

    const domObserver = new MutationObserver((mutations) => {
        mutations.forEach(m => {
            m.addedNodes.forEach(node => {
                if (node.nodeType !== 1) return;
                if (node.matches && node.matches('input[type="month"]')) upgradeMonthInput(node);
                node.querySelectorAll?.('input[type="month"]').forEach(upgradeMonthInput);
            });
        });
    });
    domObserver.observe(document.body, { childList: true, subtree: true });

    document.getElementById('bento-month-prev-year')?.addEventListener('click', () => {
        viewYear -= 1;
        renderMonthGrid();
    });
    document.getElementById('bento-month-next-year')?.addEventListener('click', () => {
        viewYear += 1;
        renderMonthGrid();
    });

    monthGrid.addEventListener('click', (e) => {
        const cell = e.target.closest('.bento-month-cell');
        if (cell) applyMonthValue(cell.getAttribute('data-ym'));
    });

    document.getElementById('bento-month-today-btn')?.addEventListener('click', () => {
        const now = new Date();
        const ym = typeof getMonthId === 'function' ? getMonthId(now) : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        applyMonthValue(ym);
    });

    window.openBentoMonthPicker = openMonthPicker;

    clearBtn?.addEventListener('click', () => applyMonthValue(''));
    document.getElementById('close-bento-month-picker-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        closeMonthPicker();
    });
    monthModal.addEventListener('click', (e) => {
        if (e.target === monthModal) {
            e.stopPropagation();
            closeMonthPicker();
        }
    });
})();

// ==========================================
// SINCRONIZACIÓN SELECTOR SEGMENTADO TRANSACCIÓN
// ==========================================
window.syncTxTypeSegmentedUI = () => {
    const typeSel = document.getElementById('type');
    const segWrap = document.getElementById('tx-type-segmented');
    if (!typeSel || !segWrap) return;

    const currentType = typeSel.value || 'expense';
    const isEditing = !!(document.getElementById('edit-id')?.value);

    // 1. Marcar botón activo y respetar bloqueo (lockType)
    segWrap.querySelectorAll('.tx-type-btn').forEach(btn => {
        const isMatch = btn.dataset.type === currentType;
        btn.classList.toggle('active', isMatch);
        btn.setAttribute('aria-pressed', isMatch ? 'true' : 'false');
        btn.disabled = !!typeSel.disabled;
        btn.style.pointerEvents = typeSel.disabled ? 'none' : '';
        btn.style.opacity = (typeSel.disabled && !isMatch) ? '0.45' : '';
    });

    // 2. Configuración visual por tipo
    const presets = {
        expense: {
            title: 'Nuevo Gasto',
            placeholder: 'Ej. Almuerzo, transporte, supermercado...',
            btnText: 'Guardar Gasto',
            btnBg: 'var(--negative, #ff3b30)',
            amountTint: 'rgba(255, 59, 48, 0.04)',
            amountBorder: 'rgba(255, 59, 48, 0.32)',
            modalBorder: 'var(--negative, #ff3b30)',
            modalShadow: '0 14px 38px rgba(255, 59, 48, 0.16)'
        },
        income: {
            title: 'Nuevo Ingreso',
            placeholder: 'Ej. Pago nómina, venta, reembolso...',
            btnText: 'Guardar Ingreso',
            btnBg: 'var(--positive, #10b981)',
            amountTint: 'rgba(52, 199, 89, 0.05)',
            amountBorder: 'rgba(52, 199, 89, 0.35)',
            modalBorder: 'var(--positive, #10b981)',
            modalShadow: '0 14px 38px rgba(16, 185, 129, 0.16)'
        },
        transfer: {
            title: 'Nueva Transferencia',
            placeholder: 'Ej. Paso a bolsillo, pago tarjeta...',
            btnText: 'Registrar Transferencia',
            btnBg: '#007aff',
            amountTint: 'rgba(0, 122, 255, 0.04)',
            amountBorder: 'rgba(0, 122, 255, 0.32)',
            modalBorder: '#007aff',
            modalShadow: '0 14px 38px rgba(0, 122, 255, 0.18)'
        }
    };

    const cfg = presets[currentType] || presets.expense;

    // 3. Borde exterior de la ventana sincronizado con el tipo de transacción
    const modalContent = document.querySelector('#transaction-modal .modal-content');
    if (modalContent) {
        modalContent.style.setProperty('border', `2px solid ${cfg.modalBorder}`, 'important');
        modalContent.style.setProperty('box-shadow', cfg.modalShadow, 'important');
    }

    // 4. Actualizar título (solo si es registro nuevo) y placeholder
    const titleEl = document.getElementById('modal-title');
    if (titleEl && !isEditing) titleEl.innerText = cfg.title;

    const descInput = document.getElementById('description');
    if (descInput) descInput.placeholder = cfg.placeholder;

    // 5. Tinte sutil en campo de monto y color del botón principal de guardado
    const amountInput = document.getElementById('amount');
    if (amountInput) {
        amountInput.style.backgroundColor = cfg.amountTint;
        amountInput.style.borderColor = cfg.amountBorder;
    }

    const submitBtn = document.querySelector('#transaction-form button[type="submit"]');
    if (submitBtn) {
        submitBtn.style.backgroundColor = cfg.btnBg;
        submitBtn.style.borderColor = cfg.btnBg;
        if (!isEditing) submitBtn.innerText = cfg.btnText;
    }
};

// Cambio instantáneo en 0 ms al tocar el botón (en fase de captura, antes de listeners pesados en app.js)
(() => {
    let pendingTypeRaf = null;
    const switchTxTypeFast = (btn, ev) => {
        const typeSel = document.getElementById('type');
        if (!typeSel || typeSel.disabled) return;
        if (ev) {
            ev.stopImmediatePropagation();
            if (ev.type === 'click') ev.preventDefault();
        }

        const nextType = btn.dataset.type;
        if (!nextType || typeSel.value === nextType) {
            window.syncTxTypeSegmentedUI();
            return;
        }

        const wasDirtyBeforeSwitch = typeof hasUnsavedChanges !== 'undefined' ? hasUnsavedChanges : false;
        const isEditingTx = Boolean(document.getElementById('edit-id')?.value);
        const hasUserTypedData = isEditingTx ||
            parseMoneyInput(document.getElementById('amount')?.value) > 0 ||
            Boolean(document.getElementById('description')?.value.trim());

        typeSel.value = nextType;
        window.syncTxTypeSegmentedUI();

        const heroCard = document.querySelector('#transaction-modal .tx-hero-amount-card');
        if (heroCard) heroCard.setAttribute('data-tx-type', nextType);

        if (pendingTypeRaf) cancelAnimationFrame(pendingTypeRaf);
        pendingTypeRaf = requestAnimationFrame(() => {
            pendingTypeRaf = null;
            typeSel.dispatchEvent(new Event('change', { bubbles: true }));
            window.syncTxTypeSegmentedUI();
            if (!wasDirtyBeforeSwitch && !hasUserTypedData && typeof hasUnsavedChanges !== 'undefined') {
                hasUnsavedChanges = false;
            }
        });
    };

    document.addEventListener('pointerdown', (e) => {
        if (e.button !== undefined && e.button !== 0) return;
        const btn = e.target.closest?.('#tx-type-segmented .tx-type-btn');
        if (btn) switchTxTypeFast(btn, null);
    }, { capture: true, passive: true });

    document.addEventListener('click', (e) => {
        const btn = e.target.closest?.('#tx-type-segmented .tx-type-btn');
        if (btn) switchTxTypeFast(btn, e);
    }, true);
})();

// Sincronizar cuando #type cambie externamente o se abra el modal (ej. Modo Edición)
document.getElementById('type')?.addEventListener('change', () => {
    window.syncTxTypeSegmentedUI();
});

document.addEventListener('lumen:tx-modal-open', () => {
    window.syncTxTypeSegmentedUI();
    setTimeout(window.syncTxTypeSegmentedUI, 25);
});


globalThis.LumenViewBentoUI = Object.freeze({
    syncTxTypeSegmentedUI: window.syncTxTypeSegmentedUI,
    openBentoConfirmModal: window.openBentoConfirmModal,
    openBentoAlertModal: window.openBentoAlertModal,
    openBentoCopyFallbackModal: window.openBentoCopyFallbackModal,
    openBentoMonthPicker: window.openBentoMonthPicker
});

// === LUMEN_ELASTIC_AND_CMDK_V1_START ===
(function () {
    'use strict';
    if (globalThis.__lumenElasticAndCmdkInit) return;
    globalThis.__lumenElasticAndCmdkInit = true;

    const prefersNoAnim = () => Boolean(
        document.body?.classList?.contains('no-animations')
        || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    );

    // 1. Indicador Elástico Deslizante (04 Segmentado + 06 Indicador elástico) en Móvil y PC
    const syncSegmentedGlider = (segEl, animateStretch = false) => {
        if (!segEl || !(segEl instanceof HTMLElement)) return;
        const activeBtn = segEl.querySelector(':scope > .segmented-btn.active');
        if (!activeBtn || segEl.offsetParent === null) return;

        let glider = segEl.querySelector(':scope > .lumen-seg-glider');
        const isFirst = !glider;
        if (!glider) {
            glider = document.createElement('span');
            glider.className = 'lumen-seg-glider';
            glider.setAttribute('aria-hidden', 'true');
            segEl.prepend(glider);
            segEl.classList.add('has-lumen-glider');
        }

        const x = activeBtn.offsetLeft;
        const y = activeBtn.offsetTop;
        const w = activeBtn.offsetWidth;
        const h = activeBtn.offsetHeight;
        if (w <= 0 || h <= 0) return;

        const prevX = Number(glider.dataset.gx ?? x);
        const dx = x - prevX;
        glider.dataset.gx = String(x);

        const br = getComputedStyle(activeBtn).borderRadius;
        if (br && br !== '0px') glider.style.borderRadius = br;
        glider.style.width = `${w}px`;
        glider.style.height = `${h}px`;

        if (isFirst || prefersNoAnim()) {
            glider.style.transition = 'none';
            glider.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(1)`;
            void glider.offsetWidth;
            glider.style.transition = '';
            return;
        }

        if (animateStretch && Math.abs(dx) > 6) {
            const stretch = Math.min(1.12, 1 + Math.min(Math.abs(dx), 180) / 1600);
            glider.style.transformOrigin = dx > 0 ? 'right center' : 'left center';
            glider.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(${stretch.toFixed(3)})`;
            clearTimeout(glider._settleTimer);
            glider._settleTimer = setTimeout(() => {
                glider.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(1)`;
            }, 135);
        } else {
            glider.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(1)`;
        }
    };

    const refreshAllSegmentedGliders = () => {
        document.querySelectorAll('.segmented-control').forEach((seg) => syncSegmentedGlider(seg, false));
    };

    const triggerDirectionalMorph = (panelEl, dir = 1) => {
        if (!panelEl || prefersNoAnim()) return;
        panelEl.classList.remove('lumen-morph-right', 'lumen-morph-left');
        void panelEl.offsetWidth;
        panelEl.classList.add(dir >= 0 ? 'lumen-morph-right' : 'lumen-morph-left');
    };

    document.addEventListener('click', (ev) => {
        const segBtn = ev.target.closest('.segmented-control > .segmented-btn');
        if (segBtn) {
            const seg = segBtn.parentElement;
            const btns = Array.from(seg.querySelectorAll(':scope > .segmented-btn'));
            const prevActive = seg.querySelector(':scope > .segmented-btn.active');
            const prevIdx = prevActive ? btns.indexOf(prevActive) : 0;
            const nextIdx = btns.indexOf(segBtn);
            const dir = nextIdx >= prevIdx ? 1 : -1;

            requestAnimationFrame(() => {
                syncSegmentedGlider(seg, true);
                const hostSection = seg.closest('.modal-content, #budget-page-view, #movements-page-view, .pe-section');
                const morphTarget = hostSection?.querySelector('#budget-categories-list, #history-list, .tx-hero-amount-box');
                if (morphTarget) {
                    if (morphTarget.classList.contains('tx-hero-amount-box')) {
                        morphTarget.classList.remove('lumen-amount-pulse');
                        void morphTarget.offsetWidth;
                        morphTarget.classList.add('lumen-amount-pulse');
                    } else {
                        triggerDirectionalMorph(morphTarget, dir);
                    }
                }
            });
            return;
        }

        const navBtn = ev.target.closest('.bottom-nav .nav-item[data-target], .desktop-nav-tab[data-desk-nav]');
        if (navBtn) {
            const order = ['home', 'movements', 'budget'];
            const nextKey = navBtn.getAttribute('data-target') || navBtn.getAttribute('data-desk-nav') || '';
            const prevKey = document.body.classList.contains('movements-view-active')
                ? 'movements'
                : (document.body.classList.contains('budget-view-active') ? 'budget' : 'home');
            const dir = order.indexOf(nextKey) >= order.indexOf(prevKey) ? 1 : -1;
            requestAnimationFrame(() => {
                const viewMap = {
                    home: document.getElementById('home-main-view'),
                    movements: document.getElementById('movements-page-view'),
                    budget: document.getElementById('budget-page-view')
                };
                if (viewMap[nextKey]) triggerDirectionalMorph(viewMap[nextKey], dir);
                refreshAllSegmentedGliders();
            });
        }
    }, true);

    const segObserver = new MutationObserver((mutations) => {
        let needsSync = false;
        for (const m of mutations) {
            if (m.type === 'attributes' && m.target instanceof HTMLElement) {
                if (m.target.classList.contains('segmented-btn')) {
                    syncSegmentedGlider(m.target.parentElement, true);
                    continue;
                }
                if (m.target.classList.contains('modal') && !m.target.classList.contains('hidden')) {
                    needsSync = true;
                }
            } else if (m.type === 'childList') {
                needsSync = true;
            }
        }
        if (needsSync) requestAnimationFrame(refreshAllSegmentedGliders);
    });

    const bootGliders = () => {
        refreshAllSegmentedGliders();
        if (document.body) {
            segObserver.observe(document.body, {
                subtree: true,
                childList: true,
                attributes: true,
                attributeFilter: ['class']
            });
        }
        window.addEventListener('resize', () => requestAnimationFrame(refreshAllSegmentedGliders), { passive: true });
    };

    // 2. Idea Extra (Punto 6): Paleta de Acción Instantánea (Ctrl + K / Cmd + K) en PC
    const buildCommandItems = () => {
        const items = [
            { label: 'Nuevo gasto rápido', tag: 'Acción · N', keywords: 'nuevo gasto registrar compra +', run: () => document.getElementById('fab-open-modal')?.click() },
            { label: 'Ir a Tu Resumen', tag: 'Vista', keywords: 'inicio resumen dashboard liquidez', run: () => document.querySelector('.bottom-nav .nav-item[data-target="home"]')?.click() },
            { label: 'Ir a Movimientos e Historial', tag: 'Vista', keywords: 'movimientos historial calendario diario semanal', run: () => document.querySelector('.bottom-nav .nav-item[data-target="movements"]')?.click() },
            { label: 'Ir a Presupuesto del Mes', tag: 'Vista', keywords: 'presupuesto categorias topes ahorro', run: () => document.querySelector('.bottom-nav .nav-item[data-target="budget"]')?.click() },
            { label: 'Preguntarle a Lumi (Copiloto)', tag: 'IA Local', keywords: 'lumi asistente copiloto ayuda', run: () => document.getElementById('nav-open-lumi-btn')?.click() },
            { label: 'Abrir Mi Perfil y Configuración', tag: 'Ajustes', keywords: 'perfil tema modo respaldo excel pin', run: () => document.getElementById('open-profile-btn')?.click() },
            { label: 'Alternar Modo Privacidad (****)', tag: 'Atajo · P', keywords: 'privacidad ocultar saldos ojo', run: () => document.getElementById('toggle-privacy-btn')?.click() },
            { label: 'Abrir Guía Rápida y FAQ', tag: 'Ayuda', keywords: 'guia faq manual tutorial ayuda', run: () => window.openUniversalInfoModal?.('faq') }
        ];

        document.querySelectorAll('#side-drawer .drawer-item[id]').forEach((btn) => {
            if (btn.classList.contains('hidden') || btn.offsetParent === null && window.innerWidth >= 1024) {
                if (btn.hasAttribute('data-min-mode') && getComputedStyle(btn).display === 'none') return;
            }
            const txt = btn.querySelector('.drawer-item-left > span:last-child')?.textContent?.trim();
            if (!txt || /Desconectar/i.test(txt)) return;
            items.push({
                label: txt,
                tag: 'Módulo',
                keywords: txt.toLowerCase(),
                run: () => btn.click()
            });
        });

        try {
            const accs = Array.isArray(globalThis.financeData?.customAccounts) ? globalThis.financeData.customAccounts : [];
            accs.filter((a) => a && !a.isArchived).slice(0, 20).forEach((acc) => {
                const isCard = acc.category === 'credit_card';
                const isDebt = acc.category === 'debt';
                items.push({
                    label: `${acc.name}`,
                    tag: isCard ? 'Tarjeta' : (isDebt ? 'Crédito' : 'Cuenta'),
                    keywords: `${acc.name} ${acc.bankGroup || ''} cuenta saldo`.toLowerCase(),
                    run: () => {
                        if (typeof window.openAccountDetail === 'function') {
                            window.openAccountDetail(acc.id);
                        }
                    }
                });
            });
        } catch (_) {}

        return items;
    };

    const openLumenCommandPalette = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        let modal = document.getElementById('lumen-cmd-palette-modal');
        if (!modal) {
            modal = document.createElement('div');
            modal.id = 'lumen-cmd-palette-modal';
            modal.className = 'modal hidden';
            modal.setAttribute('role', 'dialog');
            modal.setAttribute('aria-modal', 'true');
            modal.style.zIndex = '2890';
            modal.innerHTML = `
                <div class="modal-content sim-modal-shell">
                    <div class="sim-sheet-head">
                        <div class="sim-sheet-head-copy">
                            <h3>Salto Rápido</h3>
                            <small>Módulos, cuentas, tarjetas y acciones en 1 tecla</small>
                        </div>
                        <button type="button" id="close-lumen-cmdk-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                    <div style="padding:12px 16px 8px 16px; border-bottom:1px solid var(--border-color);">
                        <input type="search" id="lumen-cmdk-input" placeholder="Escribe una cuenta, módulo o acción (ej. Nómina, Tarjetas, Guía...)" autocomplete="off" style="width:100%; padding:11px 13px; border-radius:13px; border:1.5px solid var(--accent); background:var(--surface-subtle); color:var(--text-main); font-size:max(16px, 1rem) !important; font-weight:600;">
                    </div>
                    <div class="sim-sheet-body" id="lumen-cmdk-results" style="padding:12px 16px; gap:6px;"></div>
                </div>
            `;
            document.body.appendChild(modal);
            modal.querySelector('#close-lumen-cmdk-btn')?.addEventListener('click', () => modal.classList.add('hidden'));
            modal.addEventListener('click', (ev) => { if (ev.target === modal) modal.classList.add('hidden'); });
        }

        const inp = modal.querySelector('#lumen-cmdk-input');
        const listEl = modal.querySelector('#lumen-cmdk-results');
        const allItems = buildCommandItems();
        let filtered = allItems;
        let activeIdx = 0;
        const esc = window.escapeHtml || ((s) => String(s ?? ''));

        const renderList = () => {
            if (!listEl) return;
            if (filtered.length === 0) {
                listEl.innerHTML = `<div class="extra-widget-empty">Sin coincidencias para esa búsqueda.</div>`;
                return;
            }
            listEl.innerHTML = `<div class="lumen-cmdk-list">${filtered.slice(0, 18).map((it, idx) => `
                <button type="button" class="lumen-cmdk-item${idx === activeIdx ? ' is-active' : ''}" data-cmdk-idx="${idx}">
                    <strong style="font-size:0.8125rem; font-weight:700;">${esc(it.label)}</strong>
                    <span class="lumen-cmdk-tag">${esc(it.tag)}</span>
                </button>
            `).join('')}</div>`;
        };

        const runIndex = (idx) => {
            const target = filtered[idx];
            if (!target) return;
            modal.classList.add('hidden');
            setTimeout(() => { try { target.run(); } catch (_) {} }, 20);
        };

        listEl.onclick = (ev) => {
            const btn = ev.target.closest('[data-cmdk-idx]');
            if (btn) runIndex(parseInt(btn.getAttribute('data-cmdk-idx'), 10) || 0);
        };

        inp.value = '';
        inp.oninput = () => {
            const q = inp.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            filtered = !q
                ? allItems
                : allItems.filter((it) => (`${it.label} ${it.tag} ${it.keywords}`).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q));
            activeIdx = 0;
            renderList();
        };

        inp.onkeydown = (ev) => {
            const max = Math.min(18, filtered.length);
            if (ev.key === 'ArrowDown' && max > 0) {
                ev.preventDefault();
                activeIdx = (activeIdx + 1) % max;
                renderList();
            } else if (ev.key === 'ArrowUp' && max > 0) {
                ev.preventDefault();
                activeIdx = (activeIdx - 1 + max) % max;
                renderList();
            } else if (ev.key === 'Enter' && max > 0) {
                ev.preventDefault();
                runIndex(activeIdx);
            } else if (ev.key === 'Escape') {
                ev.preventDefault();
                modal.classList.add('hidden');
            }
        };

        renderList();
        modal.classList.remove('hidden');
        setTimeout(() => inp?.focus(), 30);
    };

    window.openLumenCommandPalette = openLumenCommandPalette;

    const injectCmdkChipInTopbar = () => {
        const strip = document.querySelector('.desktop-shortcut-strip');
        if (!strip || strip.querySelector('[data-desk-shortcut="cmdk"]')) return;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'desktop-shortcut-chip';
        chip.setAttribute('data-desk-shortcut', 'cmdk');
        chip.innerHTML = '<span>Ir a…</span><kbd>Ctrl K</kbd>';
        chip.addEventListener('click', openLumenCommandPalette);
        strip.prepend(chip);
    };

    document.addEventListener('keydown', (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
            ev.preventDefault();
            const m = document.getElementById('lumen-cmd-palette-modal');
            if (m && !m.classList.contains('hidden')) m.classList.add('hidden');
            else openLumenCommandPalette();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            bootGliders();
            setTimeout(injectCmdkChipInTopbar, 120);
        }, { once: true });
    } else {
        bootGliders();
        setTimeout(injectCmdkChipInTopbar, 120);
    }
})();
// === LUMEN_ELASTIC_AND_CMDK_V1_END ===