// ============================================================
// ui.js — COMPONENTES VISUALES, GRAFICAS SVG Y ESTUDIO DE COLOR
// Proposito unico: Construir tarjetas Bento, iconos mate, graficas
// SVG 100% solidas, selector de armonia vinculada y boton ↑.
// Cero <style> inyectados · Cero onclick inline · 100% CSP-Safe.
// ============================================================
(function () {
    'use strict';

    const escHtml = (val) => (typeof globalThis.escapeHtml === 'function'
        ? globalThis.escapeHtml(val)
        : String(val ?? '').replace(/[&<>"'`]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;', '`': '&#96;' }[c])));

    const escAttr = (val) => (typeof globalThis.escapeAttr === 'function'
        ? globalThis.escapeAttr(val)
        : escHtml(val).replace(/[\r\n]/g, ' '));

    // --- 1. EXTENSION LIMPIA DE ICONOGRAFIA VECTORIAL PLANA ---
    const EXTRA_UI_ICONS = Object.freeze({
        'palette': '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.12-.29-.29-.44-.65-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.56-2.5 5.56-5.55C21.96 6.01 17.46 2 12 2z"/>',
        'sparkles': '<path d="M10 3.5L11.65 8.35L16.5 10L11.65 11.65L10 16.5L8.35 11.65L3.5 10L8.35 8.35L10 3.5Z"/><path d="M18.5 14.5L19.15 16.35L21 17L19.15 17.65L18.5 19.5L17.85 17.65L16 17L17.85 16.35L18.5 14.5Z"/>',
        'arrow-up': '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
        'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
        'chevron-down': '<polyline points="6 9 12 15 18 9"/>',
        'search': '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
        'eye': '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
        'eye-off': '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/>',
        'user': '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
        'chip': '<rect x="3" y="6" width="18" height="12" rx="2.5"/><line x1="3" y1="10" x2="9" y2="10"/><line x1="3" y1="14" x2="9" y2="14"/><line x1="15" y1="10" x2="21" y2="10"/><line x1="9" y1="6" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="18"/>'
    });

    if (typeof ICONS === 'object' && ICONS !== null) {
        Object.keys(EXTRA_UI_ICONS).forEach((k) => {
            if (!ICONS[k]) ICONS[k] = EXTRA_UI_ICONS[k];
        });
    }

    const iconSvg = (name, size = 18, extraClass = '') => {
        if (typeof renderIcon === 'function' && ((typeof ICONS === 'object' && ICONS[name]) || !EXTRA_UI_ICONS[name])) {
            return renderIcon(name, size, extraClass);
        }
        const safeSize = Math.max(10, Math.min(96, Number(size) || 18));
        const safeCls = String(extraClass || '').replace(/[^a-zA-Z0-9_-\s]/g, '').trim();
        const body = EXTRA_UI_ICONS[name] || '<circle cx="12" cy="12" r="9"/>';
        return `<svg class="ui-icon${safeCls ? ` ${safeCls}` : ''}" width="${safeSize}" height="${safeSize}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
    };

    const lumenLogoSvg = (size = 22, strokeColor = 'var(--sem-income)') => {
        const s = Math.max(14, Math.min(96, Number(size) || 22));
        const safeStroke = escAttr(strokeColor);
        return `<svg width="${s}" height="${s}" viewBox="0 0 100 100" fill="none" aria-hidden="true"><path d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="${safeStroke}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    };

    const _GROUP_HEADER_KEYS = new Set(['Cuentas', 'Tarjetas', 'Préstamos', 'Bolsillos', 'Otros activos', 'Deudas a favor']);

    const _hexToRgb = (hex) => {
        const clean = String(hex || '').trim().replace(/^#/, '');
        if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
        return [
            parseInt(clean.slice(0, 2), 16),
            parseInt(clean.slice(2, 4), 16),
            parseInt(clean.slice(4, 6), 16)
        ];
    };

    const _rgbToRelLum = ([r, g, b]) => {
        const toLin = (v) => {
            const s = v / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    };

    const _contrastRatio = (l1, l2) => (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);

    const _resolveWcagBrandColors = (bgHex, fgHex) => {
        const bgRgb = _hexToRgb(bgHex);
        if (!bgRgb) return null;
        let bgLum = _rgbToRelLum(bgRgb);
        const fgRgb = _hexToRgb(fgHex);
        if (fgRgb && _contrastRatio(bgLum, _rgbToRelLum(fgRgb)) >= 4.6) {
            return { bg: bgHex, fg: fgHex };
        }
        const vsWhite = _contrastRatio(bgLum, 1.0);
        const vsDark = _contrastRatio(bgLum, 0.012);
        if (vsDark >= 4.6 && vsDark >= vsWhite) {
            return { bg: bgHex, fg: '#111827' };
        }
        if (vsWhite >= 4.6) {
            return { bg: bgHex, fg: '#FFFFFF' };
        }
        const darkened = bgRgb.map((c) => Math.max(0, Math.round(c * 0.78)));
        const safeBg = `#${darkened.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
        return { bg: safeBg, fg: '#FFFFFF' };
    };

    const _buildBrandMonogramSvg = (initials, size = 18) => {
        const s = Math.max(14, Math.min(40, Number(size) || 18));
        const txt = String(initials || '').trim().slice(0, 3);
        const fontSize = txt.length >= 3 ? 8.6 : 10.4;
        return `<svg class="ui-icon ui-brand-monogram" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" aria-hidden="true"><text x="12" y="12.5" text-anchor="middle" dominant-baseline="central" fill="currentColor" font-family="Plus Jakarta Sans, system-ui, -apple-system, sans-serif" font-size="${fontSize}" font-weight="800" letter-spacing="-0.4">${escHtml(txt)}</text></svg>`;
    };

    const buildEntityIconBoxHtml = ({ iconName = 'layers', entity = null, fallbackKey = '', iconSize = 18 }) => {
        const tokens = globalThis.LumenTheme?.resolveEntityTokens
            ? globalThis.LumenTheme.resolveEntityTokens(entity, fallbackKey)
            : { softBg: 'var(--surface-subtle)', fgOnCard: 'var(--text-main)' };

        const isBudgetCategory = Boolean(entity && Array.isArray(entity.subcategories));
        const isFinancialOrSub = !isBudgetCategory
            && !_GROUP_HEADER_KEYS.has(String(fallbackKey || ''))
            && (
                ['bank', 'card', 'scale', 'piggy'].includes(iconName)
                || Boolean(entity && (entity.institutionGroup || entity.accountSubType || entity.creditLimit !== undefined || entity.debtType || entity.cycle))
            );

        if (isFinancialOrSub && typeof globalThis.resolveInstitutionBrandMeta === 'function') {
            const probe = entity?.institutionGroup || entity?.entity || entity?.merchant || entity?.name || fallbackKey || '';
            const brand = globalThis.resolveInstitutionBrandMeta(probe);
            if (brand && brand.initials) {
                const hasCustomUserColor = Boolean(entity && (entity.mateColor || entity.colorKey || entity.customColor || entity.cardColor));
                const safePair = !hasCustomUserColor ? _resolveWcagBrandColors(brand.bg, brand.fg) : null;
                const softBg = safePair ? safePair.bg : tokens.softBg;
                const fgColor = safePair ? safePair.fg : tokens.fgOnCard;
                return `<span class="entity-icon-box" style="--entity-soft:${escAttr(softBg)}; --entity-fg:${escAttr(fgColor)};">${_buildBrandMonogramSvg(brand.initials, iconSize)}</span>`;
            }
        }

        return `<span class="entity-icon-box" style="--entity-soft:${escAttr(tokens.softBg)}; --entity-fg:${escAttr(tokens.fgOnCard)};">${iconSvg(iconName, iconSize)}</span>`;
    };

    const renderWeeklyBarsHtml = (daysData = []) => {
        if (!Array.isArray(daysData) || daysData.length === 0) return '';
        const maxAmt = Math.max(0, ...daysData.map((d) => Number(d?.amount) || 0));

        return `
            <div class="weekly-bars-grid">
                ${daysData.map((d) => {
                    const amt = Math.max(0, Number(d?.amount) || 0);
                    const isZero = amt <= 0.009;
                    const pct = (!isZero && maxAmt > 0) ? Math.max(12, Math.round((amt / maxAmt) * 100)) : 0;
                    const cls = [
                        'weekly-bar-col',
                        d?.isActive ? 'is-active' : '',
                        isZero ? 'is-zero' : ''
                    ].filter(Boolean).join(' ');
                    const dateAttr = d?.isoDate ? ` data-week-day="${escAttr(d.isoDate)}"` : '';
                    return `
                        <div class="${cls}"${dateAttr}>
                            <div class="weekly-bar-track">
                                <div class="weekly-bar-fill" style="height:${pct}%;"></div>
                            </div>
                            <span class="weekly-bar-day">${escHtml(d?.label || '')}</span>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    };

    const renderFlatDonutSvg = (segments = [], centerTop = '', centerSub = '') => {
        const cleanSegs = (Array.isArray(segments) ? segments : []).filter((s) => (Number(s?.value) || 0) > 0);
        const total = cleanSegs.reduce((acc, s) => acc + Number(s.value), 0);
        const radius = 42;
        const circumference = Number((2 * Math.PI * radius).toFixed(2));

        if (total <= 0) {
            return `
                <svg viewBox="0 0 110 110" width="118" height="118" aria-hidden="true">
                    <circle cx="55" cy="55" r="${radius}" fill="none" stroke="var(--surface-subtle)" stroke-width="12"/>
                </svg>
            `;
        }

        let cumulative = 0;
        const circlesHtml = cleanSegs.map((seg) => {
            const share = Number(seg.value) / total;
            const segLen = Math.max(2, share * circumference - (cleanSegs.length > 1 ? 2.2 : 0));
            const dashOffset = Number((circumference - cumulative * circumference).toFixed(2));
            cumulative += share;
            const color = escAttr(seg.color || 'var(--accent)');
            return `<circle cx="55" cy="55" r="${radius}" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="butt" stroke-dasharray="${segLen.toFixed(2)} ${circumference}" stroke-dashoffset="${dashOffset}" transform="rotate(-90 55 55)"/>`;
        }).join('');

        return `
            <svg viewBox="0 0 110 110" width="118" height="118" role="img" aria-label="${escAttr(centerTop || 'Distribución')}">
                <circle cx="55" cy="55" r="${radius}" fill="none" stroke="var(--surface-subtle)" stroke-width="12"/>
                ${circlesHtml}
                ${centerTop ? `<text x="55" y="${centerSub ? '53' : '58'}" text-anchor="middle" fill="var(--text-main)" font-size="13" font-weight="800">${escHtml(centerTop)}</text>` : ''}
                ${centerSub ? `<text x="55" y="67" text-anchor="middle" fill="var(--text-muted)" font-size="9" font-weight="700">${escHtml(centerSub)}</text>` : ''}
            </svg>
        `;
    };

    // --- 3. CONSTRUCTORES DE TARJETAS Y FILAS MINIMALISTAS ---
    const buildTransactionRowHtml = ({
        txId = '',
        title = '',
        subtitle = '',
        amountHtml = '$ 0,00',
        tone = 'exp',
        iconName = 'receipt',
        entityColor = null,
        fallbackKey = '',
        isPending = false,
        tagsHtml = ''
    }) => {
        const toneCls = tone === 'inc' ? 'is-inc' : (tone === 'trf' ? 'is-trf' : 'is-exp');
        const cmdAttrs = txId !== '' && txId !== null && txId !== undefined
            ? ` data-lumen-cmd="openEditModal" data-lumen-args="${escAttr(JSON.stringify([txId]))}"`
            : '';
        const pendingBadge = isPending ? `<span class="widget-badge warn">Pendiente</span> ` : '';
        return `
            <div class="tx-clean-row"${cmdAttrs}>
                <div class="tx-clean-left">
                    ${buildEntityIconBoxHtml({ iconName, entity: entityColor, fallbackKey: fallbackKey || title })}
                    <div class="tx-row-copy">
                        <strong>${escHtml(title)}</strong>
                        <small>${pendingBadge}${escHtml(subtitle)}</small>
                        ${tagsHtml || ''}
                    </div>
                </div>
                <strong class="tx-row-amt ${toneCls} privacy-sensitive">${amountHtml}</strong>
            </div>
        `;
    };

    const buildMateCreditCardHtml = ({
        id,
        name,
        customColor = '',
        cardStyle = 'solid',
        isDefault = false,
        statusLabel = 'Al día',
        isWarn = false,
        debtHtml = '$ 0,00',
        availHtml = '$ 0,00',
        usedPct = 0,
        metaLine = ''
    }) => {
        const tokens = globalThis.LumenTheme?.resolveEntityTokens
            ? globalThis.LumenTheme.resolveEntityTokens({ id, name, customColor, cardStyle, category: 'credit_card' }, id || name)
            : { solid: '#1E293B', inkOnSolid: '#FFFFFF' };
        const clampedPct = Math.max(0, Math.min(100, Math.round(Number(usedPct) || 0)));
        const openDetailArgs = escAttr(JSON.stringify([String(id), 'cards']));
        const paletteArgs = escAttr(JSON.stringify(['account', String(id), String(name)]));

        return `
            <article class="mate-credit-card" style="--entity-solid:${escAttr(tokens.solid)}; --entity-ink:${escAttr(tokens.inkOnSolid)};" data-lumen-cmd="openAccountDetail" data-lumen-args="${openDetailArgs}">
                <div class="mate-card-top">
                    <span class="mate-card-title">
                        ${iconSvg('chip', 20)}
                        <span>${escHtml(name)}${isDefault ? ' ★' : ''}</span>
                    </span>
                    <span style="display:inline-flex; align-items:center; gap:7px;">
                        <span class="mate-card-status${isWarn ? ' is-warn' : ''}">${escHtml(statusLabel)}</span>
                        <button type="button" class="card-palette-btn" title="Cambiar color de tarjeta" aria-label="Cambiar color de ${escAttr(name)}" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${paletteArgs}" data-lumen-stop="1">
                            ${iconSvg('palette', 14)}
                        </button>
                    </span>
                </div>
                <strong class="mate-card-debt privacy-sensitive">Deuda: ${debtHtml}</strong>
                <span class="mate-card-avail privacy-sensitive">Disponible: ${availHtml}</span>
                <div class="mate-card-bar-track" aria-hidden="true">
                    <div class="mate-card-bar-fill" style="width:${clampedPct}%;"></div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <span class="mate-card-meta">${escHtml(metaLine)}</span>
                    <strong class="mate-card-meta">${clampedPct}%</strong>
                </div>
            </article>
        `;
    };

    const buildBudgetCategoryCardHtml = ({
        catObj,
        cleanTitle,
        iconName = 'layers',
        statusRightText = '',
        usedPct = 0,
        isOver = false,
        isExpanded = false,
        subcatsHtml = '',
        headerDatasetAttr = ''
    }) => {
        const tokens = globalThis.LumenTheme?.resolveEntityTokens
            ? globalThis.LumenTheme.resolveEntityTokens(catObj, cleanTitle)
            : { solid: 'var(--accent)', softBg: 'var(--accent-soft)', fgOnCard: 'var(--accent)' };
        const barColor = isOver ? 'var(--sem-danger)' : tokens.solid;
        const clamped = Math.max(0, Math.min(100, Math.round(Number(usedPct) || 0)));
        const paletteArgs = escAttr(JSON.stringify(['category', String(catObj?.name || cleanTitle), String(cleanTitle)]));

        return `
            <article class="budget-cat-card" style="--entity-solid:${escAttr(barColor)};">
                <div class="budget-cat-card-header" ${headerDatasetAttr}>
                    <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
                        <span class="entity-icon-box" style="--entity-soft:${escAttr(tokens.softBg)}; --entity-fg:${escAttr(tokens.fgOnCard)};">
                            ${iconSvg(iconName, 18)}
                        </span>
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.9062rem; font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escHtml(cleanTitle)}</strong>
                        </div>
                    </div>
                    <div style="display:inline-flex; align-items:center; gap:8px; flex-shrink:0;">
                        <span class="privacy-sensitive" style="font-size:0.8125rem; font-weight:700; color:${isOver ? 'var(--sem-danger)' : 'var(--text-main)'};">${statusRightText}</span>
                        <button type="button" class="btn-icon-only" title="Color de categoría" aria-label="Color de ${escAttr(cleanTitle)}" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${paletteArgs}" data-lumen-stop="1">
                            ${iconSvg('palette', 14)}
                        </button>
                    </div>
                </div>
                <div class="budget-cat-bar-track" aria-hidden="true">
                    <div class="budget-cat-bar-fill" style="width:${clamped}%;"></div>
                </div>
                ${isExpanded && subcatsHtml ? `<div class="budget-subcat-list">${subcatsHtml}</div>` : ''}
            </article>
        `;
    };

    // --- 4. SELECTOR EMERGENTE DE GAMA MATE (12 TONOS · CERO RUEDA ARCOIRIS) ---
    const getLiveFinanceDataUI = () => {
        try {
            if (typeof financeData === 'object' && financeData) return financeData;
        } catch (_) {}
        return (typeof globalThis.financeData === 'object' && globalThis.financeData)
            ? globalThis.financeData
            : null;
    };

    const applyEntityCardStyle = (entityType, entityId, styleMode) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return false;
        const fd = getLiveFinanceDataUI();
        if (!fd || entityType !== 'account') return false;
        const cleanStyle = styleMode === 'solid' ? 'solid' : 'outline';
        const acc = (fd.customAccounts || []).find((a) => a && String(a.id) === String(entityId));
        if (!acc) return false;

        acc.cardStyle = cleanStyle;
        try {
            globalThis.localStorage?.setItem('myFinances', JSON.stringify(fd));
        } catch (_) {}

        try {
            const bals = (typeof currentBalances === 'object' && currentBalances) ? currentBalances : null;
            if (typeof updateDashboard === 'function') updateDashboard();
            if (bals && typeof renderAccountsBreakdown === 'function' && !document.getElementById('accounts-modal')?.classList.contains('hidden')) {
                renderAccountsBreakdown(bals);
            }
            if (bals && typeof renderCardsBreakdown === 'function' && !document.getElementById('cards-modal')?.classList.contains('hidden')) {
                renderCardsBreakdown(bals);
            }
            if (bals && typeof renderDebtsBreakdown === 'function' && !document.getElementById('debts-modal')?.classList.contains('hidden')) {
                const totalLoansDebt = (fd.customAccounts || []).reduce((sum, a) => {
                    const b = (a && a.category === 'debt') ? (Number(bals[a.id]) || 0) : 0;
                    return b > 0 ? sum + b : sum;
                }, 0);
                renderDebtsBreakdown(bals, Math.round(totalLoansDebt * 100) / 100);
            }
        } catch (_) {}
        return true;
    };

    const syncCustomEntityColorBar = (modalEl, hex) => {
        if (!modalEl) return;
        const cleanHex = /^#[0-9A-F]{6}$/i.test(String(hex || '')) ? String(hex).toUpperCase() : '#0033AA';
        const picker = modalEl.querySelector('#entity-custom-color-input');
        const dot = modalEl.querySelector('#entity-custom-color-dot');
        const codeEl = modalEl.querySelector('#entity-custom-color-hex');
        if (picker && picker.value.toUpperCase() !== cleanHex) picker.value = cleanHex;
        if (dot) dot.style.backgroundColor = cleanHex;
        if (codeEl) codeEl.textContent = cleanHex;
    };

    const refreshOpenEntityViewsUI = () => {
        try {
            const bals = (typeof currentBalances === 'object' && currentBalances) ? currentBalances : null;
            if (typeof updateDashboard === 'function') updateDashboard();
            if (bals && typeof renderAccountsBreakdown === 'function' && !document.getElementById('accounts-modal')?.classList.contains('hidden')) {
                renderAccountsBreakdown(bals);
            }
            if (bals && typeof renderCardsBreakdown === 'function' && !document.getElementById('cards-modal')?.classList.contains('hidden')) {
                renderCardsBreakdown(bals);
            }
            if (bals && typeof renderDebtsBreakdown === 'function' && !document.getElementById('debts-modal')?.classList.contains('hidden')) {
                renderDebtsBreakdown(bals);
            }
            if (typeof renderPocketsView === 'function' && !document.getElementById('pockets-modal')?.classList.contains('hidden')) {
                renderPocketsView();
            }
            if (typeof renderBudgetView === 'function' && !document.getElementById('budget-page-view')?.classList.contains('hidden')) {
                renderBudgetView();
            }
        } catch (_) {}
    };

    const callThemeSetEntityColor = (entityType, entityId, hexOrReset) => {
        const Theme = globalThis.LumenTheme;
        if (!Theme) return false;
        const fn = Theme.setEntityColor || Theme.setEntityMateColor;
        const ok = typeof fn === 'function' ? Boolean(fn(entityType, entityId, hexOrReset)) : false;
        if (ok) refreshOpenEntityViewsUI();
        return ok;
    };

    const persistEntityCardStyle3 = (entityType, entityId, nextStyle) => {
        if (entityType !== 'account' || !['solid', 'soft', 'outline'].includes(nextStyle)) return false;
        const fd = getLiveFinanceDataUI();
        if (!fd) return false;
        const acc = (fd.customAccounts || []).find((a) => a && String(a.id) === String(entityId));
        if (!acc) return false;
        acc.cardStyle = nextStyle;
        try { globalThis.localStorage?.setItem('myFinances', JSON.stringify(fd)); } catch (_) {}
        refreshOpenEntityViewsUI();
        return true;
    };

    // --- SELECTOR PROPIO DE COLOR PERSONALIZADO LUMEN (ESPECTRO + RGB + HEX SIN FALLOS DE WEBKIT) ---
    let _lccState = { h: 220, s: 1, v: 0.67, r: 0, g: 51, b: 170, hex: '#0033AA', onApply: null };

    const clampNum = (n, min, max) => Math.max(min, Math.min(max, n));

    const parseHexRgb = (hexStr) => {
        const clean = String(hexStr || '').trim().replace(/^#/, '');
        if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return { r: 0, g: 51, b: 170 };
        return {
            r: parseInt(clean.slice(0, 2), 16),
            g: parseInt(clean.slice(2, 4), 16),
            b: parseInt(clean.slice(4, 6), 16)
        };
    };

    const toHex6 = (r, g, b) => (
        '#' + [r, g, b]
            .map((v) => clampNum(Math.round(Number(v) || 0), 0, 255).toString(16).padStart(2, '0'))
            .join('')
            .toUpperCase()
    );

    const rgbToHsvObj = (r, g, b, fallbackHue = 0) => {
        const rn = r / 255;
        const gn = g / 255;
        const bn = b / 255;
        const max = Math.max(rn, gn, bn);
        const min = Math.min(rn, gn, bn);
        const d = max - min;
        let h = fallbackHue;
        if (d > 0.0001) {
            if (max === rn) h = 60 * (((gn - bn) / d) % 6);
            else if (max === gn) h = 60 * (((bn - rn) / d) + 2);
            else h = 60 * (((rn - gn) / d) + 4);
            if (h < 0) h += 360;
        }
        const s = max === 0 ? 0 : d / max;
        return { h: Math.round(h) % 360, s, v: max };
    };

    const hsvToRgbObj = (h, s, v) => {
        const hue = ((Number(h) % 360) + 360) % 360;
        const sat = clampNum(Number(s) || 0, 0, 1);
        const val = clampNum(Number(v) || 0, 0, 1);
        const c = val * sat;
        const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
        const m = val - c;
        let r1 = 0, g1 = 0, b1 = 0;
        if (hue < 60) { r1 = c; g1 = x; b1 = 0; }
        else if (hue < 120) { r1 = x; g1 = c; b1 = 0; }
        else if (hue < 180) { r1 = 0; g1 = c; b1 = x; }
        else if (hue < 240) { r1 = 0; g1 = x; b1 = c; }
        else if (hue < 300) { r1 = x; g1 = 0; b1 = c; }
        else { r1 = c; g1 = 0; b1 = x; }
        return {
            r: Math.round((r1 + m) * 255),
            g: Math.round((g1 + m) * 255),
            b: Math.round((b1 + m) * 255)
        };
    };

    const ensureCustomColorPickerModal = () => {
        let modalEl = document.getElementById('lumen-custom-color-modal');
        if (modalEl) return modalEl;

        modalEl = document.createElement('div');
        modalEl.id = 'lumen-custom-color-modal';
        modalEl.className = 'modal hidden';
        modalEl.style.zIndex = '2945';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.innerHTML = `
            <div class="bento-picker-sheet">
                <div class="bento-picker-handle" aria-hidden="true"></div>
                <div class="bento-picker-header">
                    <div>
                        <strong id="lcc-sheet-title" style="display:block; font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Color personalizado</strong>
                        <small style="font-size:0.7188rem; color:var(--text-muted);">Espectro, reguladores RGB o código hexadecimal</small>
                    </div>
                    <button type="button" id="lcc-close-top-btn" class="mini-action-btn">Cerrar</button>
                </div>
                <div class="bento-picker-scroll">
                    <div class="lcc-top-row">
                        <span id="lcc-preview-box" class="lcc-preview-box" aria-hidden="true">Aa</span>
                        <div class="lcc-hex-wrap">
                            <span class="lcc-hex-hash">#</span>
                            <input type="text" id="lcc-hex-input" class="lcc-hex-input" maxlength="7" inputmode="text" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" placeholder="0033AA" aria-label="Código hexadecimal sRGB">
                            <button type="button" id="lcc-hex-clear-btn" class="lcc-hex-clear" title="Borrar código" aria-label="Borrar código">✕</button>
                        </div>
                    </div>

                    <div id="lcc-sv-wrap" class="lcc-sv-wrap">
                        <canvas id="lcc-sv-canvas" class="lcc-sv-canvas" width="320" height="138"></canvas>
                        <span id="lcc-sv-cursor" class="lcc-sv-cursor" aria-hidden="true"></span>
                    </div>

                    <div class="lcc-hue-wrap">
                        <canvas id="lcc-hue-canvas" class="lcc-hue-canvas" width="320" height="14"></canvas>
                        <input type="range" id="lcc-hue-slider" class="lcc-hue-range" min="0" max="360" step="1" value="220" aria-label="Matiz">
                    </div>

                    <div class="lcc-rgb-stack">
                        <div class="lcc-rgb-row">
                            <span class="lcc-rgb-lbl">Rojo</span>
                            <input type="range" id="lcc-r-slider" class="lcc-rgb-range" min="0" max="255" step="1" value="0" aria-label="Rojo">
                            <span id="lcc-r-val" class="lcc-rgb-val">0</span>
                        </div>
                        <div class="lcc-rgb-row">
                            <span class="lcc-rgb-lbl">Verde</span>
                            <input type="range" id="lcc-g-slider" class="lcc-rgb-range" min="0" max="255" step="1" value="51" aria-label="Verde">
                            <span id="lcc-g-val" class="lcc-rgb-val">51</span>
                        </div>
                        <div class="lcc-rgb-row">
                            <span class="lcc-rgb-lbl">Azul</span>
                            <input type="range" id="lcc-b-slider" class="lcc-rgb-range" min="0" max="255" step="1" value="170" aria-label="Azul">
                            <span id="lcc-b-val" class="lcc-rgb-val">170</span>
                        </div>
                    </div>

                    <div class="lcc-actions-row">
                        <button type="button" id="lcc-cancel-btn" class="btn btn-secondary">Cancelar</button>
                        <button type="button" id="lcc-apply-btn" class="btn btn-primary">Aplicar color</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        const hueCanvas = modalEl.querySelector('#lcc-hue-canvas');
        if (hueCanvas) {
            const hCtx = hueCanvas.getContext('2d');
            if (hCtx) {
                const hw = hueCanvas.width;
                const hh = hueCanvas.height;
                const hGrad = hCtx.createLinearGradient(0, 0, hw, 0);
                hGrad.addColorStop(0, '#FF0000');
                hGrad.addColorStop(0.17, '#FFFF00');
                hGrad.addColorStop(0.33, '#00FF00');
                hGrad.addColorStop(0.50, '#00FFFF');
                hGrad.addColorStop(0.67, '#0000FF');
                hGrad.addColorStop(0.83, '#FF00FF');
                hGrad.addColorStop(1, '#FF0000');
                hCtx.fillStyle = hGrad;
                hCtx.fillRect(0, 0, hw, hh);
            }
        }

        const svWrap = modalEl.querySelector('#lcc-sv-wrap');
        const svCanvas = modalEl.querySelector('#lcc-sv-canvas');
        const svCursor = modalEl.querySelector('#lcc-sv-cursor');
        const hueSlider = modalEl.querySelector('#lcc-hue-slider');
        const rSlider = modalEl.querySelector('#lcc-r-slider');
        const gSlider = modalEl.querySelector('#lcc-g-slider');
        const bSlider = modalEl.querySelector('#lcc-b-slider');
        const rValEl = modalEl.querySelector('#lcc-r-val');
        const gValEl = modalEl.querySelector('#lcc-g-val');
        const bValEl = modalEl.querySelector('#lcc-b-val');
        const hexInp = modalEl.querySelector('#lcc-hex-input');
        const clearBtn = modalEl.querySelector('#lcc-hex-clear-btn');
        const previewBox = modalEl.querySelector('#lcc-preview-box');

        const drawSvBoard = () => {
            if (!svCanvas) return;
            const ctx = svCanvas.getContext('2d');
            if (!ctx) return;
            const w = svCanvas.width;
            const h = svCanvas.height;
            const pure = hsvToRgbObj(_lccState.h, 1, 1);
            ctx.fillStyle = toHex6(pure.r, pure.g, pure.b);
            ctx.fillRect(0, 0, w, h);

            const gW = ctx.createLinearGradient(0, 0, w, 0);
            gW.addColorStop(0, '#FFFFFF');
            gW.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = gW;
            ctx.fillRect(0, 0, w, h);

            const gB = ctx.createLinearGradient(0, 0, 0, h);
            gB.addColorStop(0, 'rgba(0, 0, 0, 0)');
            gB.addColorStop(1, '#000000');
            ctx.fillStyle = gB;
            ctx.fillRect(0, 0, w, h);
        };

        const syncControlsFromState = ({ skipHexField = false, redrawSv = true } = {}) => {
            if (redrawSv) drawSvBoard();
            if (svCursor) {
                svCursor.style.left = `${(_lccState.s * 100).toFixed(1)}%`;
                svCursor.style.top = `${((1 - _lccState.v) * 100).toFixed(1)}%`;
            }
            if (hueSlider) hueSlider.value = String(Math.round(_lccState.h));
            if (rSlider) rSlider.value = String(_lccState.r);
            if (gSlider) gSlider.value = String(_lccState.g);
            if (bSlider) bSlider.value = String(_lccState.b);
            if (rValEl) rValEl.textContent = String(_lccState.r);
            if (gValEl) gValEl.textContent = String(_lccState.g);
            if (bValEl) bValEl.textContent = String(_lccState.b);

            const cleanCode = _lccState.hex.slice(1);
            if (!skipHexField && hexInp) {
                hexInp.value = cleanCode;
                clearBtn?.classList.toggle('hidden', cleanCode.length === 0);
            }
            if (previewBox) {
                const ink = globalThis.LumenTheme?.getAccessibleInk
                    ? globalThis.LumenTheme.getAccessibleInk(_lccState.hex)
                    : '#FFFFFF';
                previewBox.style.backgroundColor = _lccState.hex;
                previewBox.style.color = ink;
            }
        };

        modalEl._syncLccUI = syncControlsFromState;

        const closeCustomPicker = () => {
            try { hexInp?.blur(); } catch (_) {}
            _lccState.onApply = null;
            modalEl.classList.add('hidden');
        };

        const commitCustomPicker = () => {
            let finalHex = _lccState.hex;
            const typed = String(hexInp?.value || '').replace(/[^0-9A-Fa-f]/g, '').toUpperCase();
            if (typed.length === 6) {
                finalHex = `#${typed}`;
            } else if (typed.length === 3) {
                finalHex = `#${typed.split('').map((c) => c + c).join('')}`;
            }
            const cb = _lccState.onApply;
            closeCustomPicker();
            if (typeof cb === 'function' && /^#[0-9A-F]{6}$/.test(finalHex)) {
                cb(finalHex);
            }
        };

        // Bloquear gesto de borde iOS al arrastrar sobre el lienzo 2D
        ['touchstart', 'touchmove'].forEach((evtName) => {
            svWrap?.addEventListener(evtName, (ev) => ev.stopPropagation(), { passive: true });
        });

        let draggingSv = false;
        const updateSvFromPointer = (ev) => {
            if (!svWrap) return;
            const rect = svWrap.getBoundingClientRect();
            if (rect.width <= 0 || rect.height <= 0) return;
            _lccState.s = clampNum((ev.clientX - rect.left) / rect.width, 0, 1);
            _lccState.v = clampNum(1 - ((ev.clientY - rect.top) / rect.height), 0, 1);
            const rgb = hsvToRgbObj(_lccState.h, _lccState.s, _lccState.v);
            _lccState.r = rgb.r;
            _lccState.g = rgb.g;
            _lccState.b = rgb.b;
            _lccState.hex = toHex6(rgb.r, rgb.g, rgb.b);
            syncControlsFromState({ skipHexField: false, redrawSv: false });
        };

        svWrap?.addEventListener('pointerdown', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (document.activeElement === hexInp) {
                try { hexInp.blur(); } catch (_) {}
            }
            draggingSv = true;
            try { svWrap.setPointerCapture?.(ev.pointerId); } catch (_) {}
            updateSvFromPointer(ev);
        });
        svWrap?.addEventListener('pointermove', (ev) => {
            if (!draggingSv) return;
            ev.preventDefault();
            updateSvFromPointer(ev);
        });
        const stopSvDrag = (ev) => {
            if (!draggingSv) return;
            draggingSv = false;
            try { svWrap?.releasePointerCapture?.(ev.pointerId); } catch (_) {}
        };
        svWrap?.addEventListener('pointerup', stopSvDrag);
        svWrap?.addEventListener('pointercancel', stopSvDrag);

        hueSlider?.addEventListener('input', (ev) => {
            _lccState.h = clampNum(Number(ev.target.value) || 0, 0, 360);
            const rgb = hsvToRgbObj(_lccState.h, _lccState.s, _lccState.v);
            _lccState.r = rgb.r;
            _lccState.g = rgb.g;
            _lccState.b = rgb.b;
            _lccState.hex = toHex6(rgb.r, rgb.g, rgb.b);
            syncControlsFromState({ skipHexField: false, redrawSv: true });
        });

        const onRgbInput = () => {
            const r = clampNum(Number(rSlider?.value) || 0, 0, 255);
            const g = clampNum(Number(gSlider?.value) || 0, 0, 255);
            const b = clampNum(Number(bSlider?.value) || 0, 0, 255);
            _lccState.r = r;
            _lccState.g = g;
            _lccState.b = b;
            _lccState.hex = toHex6(r, g, b);
            const hsv = rgbToHsvObj(r, g, b, _lccState.h);
            _lccState.h = hsv.h;
            _lccState.s = hsv.s;
            _lccState.v = hsv.v;
            syncControlsFromState({ skipHexField: false, redrawSv: true });
        };
        rSlider?.addEventListener('input', onRgbInput);
        gSlider?.addEventListener('input', onRgbInput);
        bSlider?.addEventListener('input', onRgbInput);

        hexInp?.addEventListener('input', () => {
            const cleaned = String(hexInp.value || '').replace(/[^0-9A-Fa-f]/g, '').toUpperCase().slice(0, 6);
            if (hexInp.value !== cleaned) {
                hexInp.value = cleaned;
            }
            clearBtn?.classList.toggle('hidden', cleaned.length === 0);
            // Solo actualiza vista previa interna al completar 6 caracteres (nunca interrumpe al borrar)
            if (cleaned.length === 6) {
                const rgb = parseHexRgb(cleaned);
                const hsv = rgbToHsvObj(rgb.r, rgb.g, rgb.b, _lccState.h);
                _lccState.r = rgb.r;
                _lccState.g = rgb.g;
                _lccState.b = rgb.b;
                _lccState.h = hsv.h;
                _lccState.s = hsv.s;
                _lccState.v = hsv.v;
                _lccState.hex = `#${cleaned}`;
                syncControlsFromState({ skipHexField: true, redrawSv: true });
            }
        });

        hexInp?.addEventListener('keydown', (ev) => {
            if (ev.key === 'Enter') {
                ev.preventDefault();
                ev.stopPropagation();
                commitCustomPicker();
            }
        });

        clearBtn?.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (hexInp) {
                hexInp.value = '';
                clearBtn.classList.add('hidden');
                hexInp.focus();
            }
        });

        let lccBackdropDown = false;
        modalEl.addEventListener('pointerdown', (ev) => {
            lccBackdropDown = (ev.target === modalEl);
        }, { passive: true });

        modalEl.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (ev.target.closest('#lcc-close-top-btn, #lcc-cancel-btn')) {
                lccBackdropDown = false;
                closeCustomPicker();
                return;
            }
            if (ev.target.closest('#lcc-apply-btn')) {
                lccBackdropDown = false;
                commitCustomPicker();
                return;
            }
            if (ev.target === modalEl && lccBackdropDown) {
                lccBackdropDown = false;
                closeCustomPicker();
            }
        });

        globalThis.addEventListener?.('lumen:vault-locked', closeCustomPicker);

        return modalEl;
    };

    const openCustomColorPickerModal = ({ title = 'Color personalizado', initialHex = '#0033AA', onApply = null } = {}) => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        const modalEl = ensureCustomColorPickerModal();
        const raw = String(initialHex || '').trim().toUpperCase();
        const safeHex = /^#[0-9A-F]{6}$/.test(raw) ? raw : '#0033AA';
        const rgb = parseHexRgb(safeHex);
        const hsv = rgbToHsvObj(rgb.r, rgb.g, rgb.b, 220);

        _lccState = {
            h: hsv.h,
            s: hsv.s,
            v: hsv.v,
            r: rgb.r,
            g: rgb.g,
            b: rgb.b,
            hex: safeHex,
            onApply
        };

        const titleEl = modalEl.querySelector('#lcc-sheet-title');
        if (titleEl) titleEl.textContent = title;

        document.body.appendChild(modalEl);
        modalEl.classList.remove('hidden');
        modalEl._syncLccUI?.({ skipHexField: false, redrawSv: true });
        requestAnimationFrame(() => modalEl._syncLccUI?.({ skipHexField: false, redrawSv: true }));
    };

    const ensureEntityColorModal = () => {
        let modalEl = document.getElementById('lumen-entity-color-modal');
        if (modalEl) return modalEl;

        modalEl = document.createElement('div');
        modalEl.id = 'lumen-entity-color-modal';
        modalEl.className = 'modal hidden';
        modalEl.style.zIndex = '2780';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.innerHTML = `
            <div class="bento-picker-sheet">
                <div class="bento-picker-handle" aria-hidden="true"></div>
                <div class="bento-picker-header">
                    <div>
                        <strong id="entity-color-sheet-title" style="display:block; font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Personalizar tarjeta</strong>
                        <small style="font-size:0.7188rem; color:var(--text-muted);">18 tonos curados o color libre · Contraste AA</small>
                    </div>
                    <button type="button" id="close-entity-color-sheet-btn" class="btn-close-modal">Cerrar</button>
                </div>
                <div class="bento-picker-scroll">
                    <div id="entity-card-style-wrap" class="hidden" style="margin-bottom:14px;">
                        <small style="display:block; font-size:0.6875rem; font-weight:700; color:var(--text-muted); margin-bottom:6px;">Estilo de la tarjeta</small>
                        <div class="segmented-control is-three" role="group" aria-label="Estilo de la tarjeta">
                            <button type="button" class="segmented-btn" data-entity-style="solid">Sólida</button>
                            <button type="button" class="segmented-btn" data-entity-style="soft">Tintada</button>
                            <button type="button" class="segmented-btn" data-entity-style="outline">Borde</button>
                        </div>
                    </div>

                    <div id="entity-color-swatches-grid" class="mate-palette-sheet-grid entity-palette-18"></div>

                    <div class="entity-custom-color-bar">
                        <button type="button" id="entity-custom-color-btn" class="entity-custom-color-trigger">
                            <span id="entity-custom-color-dot" class="entity-custom-color-dot" aria-hidden="true"></span>
                            <span class="entity-custom-color-copy">
                                <strong>Color personalizado</strong>
                                <small id="entity-custom-color-hex">#0033AA</small>
                            </span>
                        </button>
                        <input type="hidden" id="entity-custom-color-input" value="#0033AA">
                        <button type="button" id="btn-reset-entity-appearance" class="mini-action-btn" style="flex-shrink:0;">Restablecer</button>
                    </div>

                    <div style="text-align:center;">
                        <span class="harmony-verified-pill">${iconSvg('check', 13)} Contraste AA automático</span>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        let backdropPressed = false;
        modalEl.addEventListener('pointerdown', (e) => {
            backdropPressed = (e.target === modalEl);
        }, { passive: true });

        modalEl.addEventListener('click', (e) => {
            if (e.target.closest('#close-entity-color-sheet-btn')) {
                e.stopPropagation();
                modalEl.classList.add('hidden');
                backdropPressed = false;
                return;
            }

            if (e.target === modalEl) {
                e.stopPropagation();
                if (backdropPressed) modalEl.classList.add('hidden');
                backdropPressed = false;
                return;
            }

            if (e.target.closest('#entity-custom-color-btn')) {
                e.stopPropagation();
                const eType = modalEl.dataset.entityType || '';
                const eId = modalEl.dataset.entityId || '';
                const eLabel = modalEl.dataset.entityLabel || '';
                const curHex = modalEl.querySelector('#entity-custom-color-hex')?.textContent?.trim()
                    || getCurrentEntityMeta(eType, eId).hex
                    || '#0033AA';
                openCustomColorPickerModal({
                    title: eLabel ? `Color · ${eLabel}` : 'Color personalizado',
                    initialHex: curHex,
                    onApply: (pickedHex) => {
                        syncCustomEntityColorBar(modalEl, pickedHex);
                        modalEl.querySelectorAll('#entity-color-swatches-grid .harmony-circle-btn').forEach((b) => {
                            b.classList.remove('active');
                            b.innerHTML = '';
                        });
                        callThemeSetEntityColor(eType, eId, pickedHex);
                        modalEl.classList.remove('hidden');
                    }
                });
                return;
            }

            const styleBtn = e.target.closest('[data-entity-style]');
            if (styleBtn) {
                e.stopPropagation();
                const chosenStyle = styleBtn.getAttribute('data-entity-style');
                const eType = modalEl.dataset.entityType || '';
                const eId = modalEl.dataset.entityId || '';
                if (persistEntityCardStyle3(eType, eId, chosenStyle)) {
                    modalEl.querySelectorAll('[data-entity-style]').forEach((b) => {
                        b.classList.toggle('active', b.getAttribute('data-entity-style') === chosenStyle);
                    });
                }
                return;
            }

            if (e.target.closest('#btn-reset-entity-appearance')) {
                e.stopPropagation();
                const eType = modalEl.dataset.entityType || '';
                const eId = modalEl.dataset.entityId || '';
                const eLabel = modalEl.dataset.entityLabel || '';
                if (callThemeSetEntityColor(eType, eId, '__RESET__')) {
                    openEntityColorSheet(eType, eId, eLabel);
                }
                return;
            }

            const swatchBtn = e.target.closest('[data-lumen-cmd="setEntityMateColor"]');
            if (swatchBtn) {
                modalEl.querySelectorAll('#entity-color-swatches-grid .harmony-circle-btn').forEach((b) => {
                    const isCurrent = b === swatchBtn;
                    b.classList.toggle('active', isCurrent);
                    b.innerHTML = isCurrent ? iconSvg('check', 18) : '';
                });
                try {
                    const parsed = JSON.parse(swatchBtn.getAttribute('data-lumen-args') || '[]');
                    if (parsed[2]) syncCustomEntityColorBar(modalEl, parsed[2]);
                } catch (_) {}
            }
        });

        return modalEl;
    };

    const getCurrentEntityMeta = (entityType, entityId) => {
        const fd = getLiveFinanceDataUI();
        if (!fd || !globalThis.LumenTheme) return { hex: '', cardStyle: 'outline', icon: '' };
        if (entityType === 'account') {
            const acc = (fd.customAccounts || []).find((a) => a && String(a.id) === String(entityId));
            const t = globalThis.LumenTheme.resolveEntityTokens(acc, entityId);
            return {
                hex: t.solid,
                cardStyle: t.cardStyle || (acc?.category === 'credit_card' ? 'solid' : 'outline'),
                icon: ''
            };
        }
        if (entityType === 'pocket') {
            const pk = (fd.pockets || []).find((p) => p && String(p.id) === String(entityId));
            return { hex: globalThis.LumenTheme.resolveEntityTokens(pk, entityId).solid, cardStyle: 'outline', icon: pk?.icon || 'piggy' };
        }
        if (entityType === 'category') {
            const allCats = [
                ...(fd.categories?.expense || []),
                ...(fd.categories?.income || [])
            ];
            const cat = allCats.find((c) => c && String(c.name) === String(entityId));
            return { hex: globalThis.LumenTheme.resolveEntityTokens(cat, entityId).solid, cardStyle: 'outline', icon: cat?.icon || '' };
        }
        return { hex: '', cardStyle: 'outline', icon: '' };
    };

    const persistEntityVectorIcon = (entityType, entityId, chosenIcon) => {
        const fd = getLiveFinanceDataUI();
        if (!fd) return false;
        const cleanIcon = String(chosenIcon || '').trim();
        let mutated = false;

        if (entityType === 'pocket') {
            const pk = (fd.pockets || []).find((p) => p && String(p.id) === String(entityId));
            if (pk) {
                if (cleanIcon) pk.icon = cleanIcon;
                else delete pk.icon;
                mutated = true;
            }
        } else if (entityType === 'category') {
            ['expense', 'income'].forEach((bucket) => {
                (fd.categories?.[bucket] || []).forEach((cat) => {
                    if (cat && String(cat.name) === String(entityId)) {
                        if (cleanIcon) cat.icon = cleanIcon;
                        else delete cat.icon;
                        mutated = true;
                    }
                });
            });
        }

        if (!mutated) return false;
        localStorage.setItem('myFinances', JSON.stringify(fd));
        globalThis.renderBudgetView?.();
        globalThis.renderPocketsView?.();
        globalThis.updateDashboard?.();
        return true;
    };

    const openEntityColorSheet = (entityType, entityId, entityLabel = '') => {
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        const Theme = globalThis.LumenTheme;
        if (!Theme) return;

        Theme.setActiveEntityTarget(entityType, entityId, entityLabel);
        const modalEl = ensureEntityColorModal();
        modalEl.dataset.entityType = String(entityType || '');
        modalEl.dataset.entityId = String(entityId || '');
        modalEl.dataset.entityLabel = String(entityLabel || '');

        const titleEl = modalEl.querySelector('#entity-color-sheet-title');
        const gridEl = modalEl.querySelector('#entity-color-swatches-grid');
        const styleWrap = modalEl.querySelector('#entity-card-style-wrap');
        if (titleEl) titleEl.textContent = entityLabel ? `Personalizar · ${entityLabel}` : 'Personalizar tarjeta';

        const meta = getCurrentEntityMeta(entityType, entityId);
        const activeHex = String(meta.hex || '').toUpperCase();
        syncCustomEntityColorBar(modalEl, activeHex);

        if (styleWrap) {
            const showStylePicker = entityType === 'account';
            styleWrap.classList.toggle('hidden', !showStylePicker);
            if (showStylePicker) {
                styleWrap.querySelectorAll('[data-entity-style]').forEach((b) => {
                    b.classList.toggle('active', b.getAttribute('data-entity-style') === meta.cardStyle);
                });
            }
        }

        const showIconPicker = (entityType === 'category' || entityType === 'pocket') && typeof globalThis.mountLumenIconPicker === 'function';
        let iconWrap = modalEl.querySelector('#entity-icon-picker-wrap');
        if (!iconWrap && gridEl && gridEl.parentElement) {
            iconWrap = document.createElement('div');
            iconWrap.id = 'entity-icon-picker-wrap';
            iconWrap.className = 'hidden';
            iconWrap.style.cssText = 'margin-bottom:12px; padding-bottom:12px; border-bottom:1px solid var(--border-color);';
            iconWrap.innerHTML = `
                <small style="display:block; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:var(--text-muted); margin-bottom:4px;">Ícono vectorial</small>
                <input type="hidden" id="entity-sheet-icon-val" value="">
                <div id="entity-sheet-icon-grid" class="lumen-icon-picker-grid" role="radiogroup" aria-label="Elegir ícono"></div>
            `;
            gridEl.insertAdjacentElement('beforebegin', iconWrap);
        }
        if (iconWrap) {
            iconWrap.classList.toggle('hidden', !showIconPicker);
            if (showIconPicker) {
                globalThis.mountLumenIconPicker('entity-sheet-icon-grid', 'entity-sheet-icon-val', meta.icon || '', (pickedIcon) => {
                    persistEntityVectorIcon(entityType, entityId, pickedIcon);
                });
            }
        }

        if (gridEl) {
            gridEl.innerHTML = Theme.MATE_PALETTE.map((swatch) => {
                const isSel = swatch.hex.toUpperCase() === activeHex;
                const ink = Theme.getAccessibleInk(swatch.hex);
                const argsJson = escAttr(JSON.stringify([String(entityType), String(entityId), swatch.hex]));
                return `
                    <div style="display:flex; flex-direction:column; align-items:center; gap:5px;">
                        <button type="button" class="harmony-circle-btn${isSel ? ' active' : ''}" style="background-color:${escAttr(swatch.hex)}; color:${escAttr(ink)};" title="${escAttr(swatch.label)}" aria-label="${escAttr(swatch.label)}" data-lumen-cmd="setEntityMateColor" data-lumen-args="${argsJson}">
                            ${isSel ? iconSvg('check', 17) : ''}
                        </button>
                        <span style="font-size:0.625rem; font-weight:700; color:var(--text-muted); text-align:center; line-height:1.15;">${escHtml(swatch.label)}</span>
                    </div>
                `;
            }).join('');
        }

        modalEl.classList.remove('hidden');
    };

    // --- 5. VISTA DE PERSONALIZACION ARMONICA (#harmony-studio-mount) ---
    const syncThemeStudioUI = () => {
        const Theme = globalThis.LumenTheme;
        if (!Theme || typeof document === 'undefined') return;
        const mount = document.getElementById('harmony-studio-mount');
        if (!mount) return;
        if (globalThis.LumenSecurity?.isVaultLocked?.()) {
            mount.innerHTML = '';
            return;
        }

        const st = Theme.getState();
        const heroBases = Object.values(Theme.HERO_BASES);
        const currentHeroSpec = Theme.HERO_BASES[st.heroId] || heroBases[0];
        const activeHeroLabel = st.heroLabel || currentHeroSpec.label;
        const rawHeroHex = String(st.heroSwatch || currentHeroSpec.swatch || '#0033AA').toUpperCase();
        const activeHeroHex = /^#[0-9A-F]{6}$/.test(rawHeroHex) ? rawHeroHex : '#0033AA';
        const isCustomHero = st.heroId === 'custom';

        if (!mount.dataset.heroCustomPickerBound) {
            mount.dataset.heroCustomPickerBound = '1';
            mount.addEventListener('click', (ev) => {
                const helpBtn = ev.target?.closest?.('#harmony-entities-help-btn');
                if (helpBtn) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    const helpMsg = [
                        'Desde aquí puedes cambiar el color propio de tus cuentas, tarjetas y categorías más usadas en un toque.',
                        '',
                        '• Toca cualquier botón para elegir entre 18 tonos mate o un color personalizado (con contraste legible automático).',
                        '• En cuentas y tarjetas también puedes elegir si la tarjeta se ve Sólida, Tintada o con Borde.',
                        '• Ese color se reflejará en Movimientos, Presupuesto, Cuentas y Tarjetas.',
                        '• Para personalizar el resto de tus productos o categorías, toca el ícono de paleta dentro de cada sección.'
                    ].join('\n');
                    if (typeof globalThis.openBentoAlertModal === 'function') {
                        globalThis.openBentoAlertModal(helpMsg, {
                            title: 'Colores por cuenta y categoría',
                            subtitle: 'Personalización individual',
                            buttonText: 'Entendido'
                        });
                    } else {
                        alert(helpMsg);
                    }
                    return;
                }

                const dockBtn = ev.target?.closest?.('[data-dock-contrast]');
                if (dockBtn) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
                    globalThis.LumenTheme?.setDockContrast?.(dockBtn.getAttribute('data-dock-contrast'));
                    return;
                }

                const autoSemBtn = ev.target?.closest?.('#harmony-sem-auto-btn');
                if (autoSemBtn) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
                    globalThis.LumenTheme?.harmonizeSemantics?.();
                    return;
                }

                const trg = ev.target?.closest?.('#harmony-hero-custom-trigger');
                if (!trg) return;
                ev.preventDefault();
                ev.stopPropagation();
                if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
                const curSt = Theme.getState();
                const curSpec = Theme.HERO_BASES[curSt.heroId] || Object.values(Theme.HERO_BASES)[0];
                const initHex = String(curSt.heroSwatch || curSpec?.swatch || '#0033AA').toUpperCase();
                openCustomColorPickerModal({
                    title: 'Color principal de Lumen',
                    initialHex: initHex,
                    onApply: (pickedHex) => {
                        globalThis.LumenTheme?.setHeroBase?.(pickedHex);
                    }
                });
            });
        }

        const scrollStates = [];
        for (let el = mount.parentElement; el; el = el.parentElement) {
            if (el.scrollTop > 0) scrollStates.push([el, el.scrollTop]);
            if (el === document.documentElement) break;
        }
        const winY = globalThis.scrollY || document.documentElement?.scrollTop || 0;
        const restoreScroll = () => {
            scrollStates.forEach(([el, top]) => {
                if (el.scrollTop !== top) el.scrollTop = top;
            });
            if (winY > 0 && (globalThis.scrollY || 0) !== winY) {
                globalThis.scrollTo(globalThis.scrollX || 0, winY);
            }
        };

        const semRolesMeta = [
            { key: 'income', label: 'Ingresos' },
            { key: 'expense', label: 'Gastos cotidianos' },
            { key: 'savings', label: 'Ahorro y metas' },
            { key: 'alert', label: 'Alertas' }
        ];

        const entityPreviewItems = [];
        const liveFd = getLiveFinanceDataUI();
        if (liveFd) {
            (liveFd.customAccounts || [])
                .filter((a) => a && !String(a.id).startsWith('CxC_'))
                .slice(0, 4)
                .forEach((a) => {
                    const cleanLbl = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(a.name) : a.name;
                    const tk = Theme.resolveEntityTokens(a, a.id);
                    entityPreviewItems.push({ type: 'account', id: a.id, label: cleanLbl, hex: tk.solid });
                });

            (liveFd.categories?.expense || [])
                .filter((c) => c && !c.isArchived)
                .slice(0, 4)
                .forEach((c) => {
                    const cleanLbl = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(c.name) : c.name;
                    const tk = Theme.resolveEntityTokens(c, c.name);
                    entityPreviewItems.push({ type: 'category', id: c.name, label: cleanLbl, hex: tk.solid });
                });
        }

        const entitiesSig = entityPreviewItems.map((it) => `${it.type}:${it.id}`).join('|');
        const entitiesHtml = entityPreviewItems.map((it) => {
            const args = escAttr(JSON.stringify([it.type, String(it.id), String(it.label)]));
            return `
                <button type="button" class="harmony-entity-chip" data-lumen-cmd="openEntityColorSheet" data-lumen-args="${args}">
                    <span class="harmony-entity-dot" style="background-color:${escAttr(it.hex)};"></span>
                    <span class="harmony-entity-label" style="min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escHtml(it.label)}</span>
                </button>
            `;
        }).join('');

        const modeGroup = st.effectiveMode === 'dark' ? 'dark' : 'light';
        const canvasPresetsObj = Theme.CANVAS_PRESETS[modeGroup] || Theme.CANVAS_PRESETS.light;
        const activeCanvasId = modeGroup === 'dark' ? st.canvasDark : st.canvasLight;
        const canvasSig = st.effectiveMode === 'black'
            ? 'black'
            : `${modeGroup}:${Object.keys(canvasPresetsObj).join(',')}`;
        const canvasChipsHtml = st.effectiveMode === 'black'
            ? `<small style="color:var(--text-muted); font-size:0.7188rem;">En modo AMOLED el lienzo usa negro puro (#000000) para apagar píxeles.</small>`
            : `<div class="segmented-control${Object.keys(canvasPresetsObj).length === 3 ? ' is-three' : ''}" style="margin-top:10px;">
                ${Object.values(canvasPresetsObj).map((cp) => {
                    const isAct = cp.id === activeCanvasId;
                    const args = escAttr(JSON.stringify([modeGroup, cp.id]));
                    return `<button type="button" class="segmented-btn${isAct ? ' active' : ''}" data-canvas-id="${escAttr(cp.id)}" data-lumen-cmd="setCanvasPreset" data-lumen-args="${args}">${escHtml(cp.label)}</button>`;
                }).join('')}
               </div>`;

        const activeAccentObj = st.compatibleAccents.find((a) => a.hex.toUpperCase() === st.accentHex.toUpperCase());
        const activeAccentLabel = activeAccentObj ? activeAccentObj.label : st.accentHex.toUpperCase();
        const dockContrastLabels = {
            subtle: 'Sutil',
            medium: 'Medio',
            high: 'Alto',
            hero: 'Color principal'
        };
        const activeDockMode = st.dockContrast || 'medium';
        const activeDockLabel = dockContrastLabels[activeDockMode] || 'Medio';

        const accentCirclesHtml = st.compatibleAccents.map((acc) => {
            const isSel = acc.hex.toUpperCase() === st.accentHex.toUpperCase();
            const checkInk = Theme.getAccessibleInk(acc.hex);
            const args = escAttr(JSON.stringify([acc.hex]));
            return `
                <button type="button" class="harmony-circle-btn${isSel ? ' active' : ''}" style="background-color:${escAttr(acc.hex)}; color:${escAttr(checkInk)};" title="${escAttr(acc.label)}" aria-label="${escAttr(acc.label)}" data-lumen-cmd="setHarmonyAccent" data-lumen-args="${args}">
                    ${isSel ? iconSvg('check', 18) : ''}
                </button>
            `;
        }).join('');

        const existingCustomBtn = mount.querySelector('#harmony-hero-custom-trigger');
        const existingAccentRow = mount.querySelector('#harmony-accent-swatches');

        // Actualización en sitio: conserva nodos vivos y elimina saltos de scroll
        if (existingCustomBtn && existingAccentRow) {
            mount.querySelectorAll('#theme-mode-segmented [data-mode]').forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-mode') === st.colorMode);
            });

            const canvasSlot = mount.querySelector('#harmony-canvas-slot');
            if (canvasSlot) {
                if (canvasSlot.dataset.canvasSig !== canvasSig) {
                    canvasSlot.innerHTML = canvasChipsHtml;
                    canvasSlot.dataset.canvasSig = canvasSig;
                } else {
                    canvasSlot.querySelectorAll('[data-canvas-id]').forEach((btn) => {
                        btn.classList.toggle('active', btn.getAttribute('data-canvas-id') === activeCanvasId);
                    });
                }
            }

            const heroLblEl = mount.querySelector('#harmony-hero-active-label');
            if (heroLblEl) heroLblEl.textContent = activeHeroLabel;

            mount.querySelectorAll('#harmony-hero-swatches [data-hero-id]').forEach((btn) => {
                const isSel = btn.getAttribute('data-hero-id') === st.heroId;
                btn.classList.toggle('active', isSel);
                const hasSvg = Boolean(btn.querySelector('svg'));
                if (isSel && !hasSvg) btn.innerHTML = iconSvg('check', 18);
                else if (!isSel && hasSvg) btn.innerHTML = '';
            });

            const customSwatch = mount.querySelector('#harmony-hero-custom-swatch');
            const customSub = mount.querySelector('#harmony-hero-custom-sub');
            existingCustomBtn.classList.toggle('is-active', isCustomHero);
            if (customSwatch) customSwatch.style.backgroundColor = activeHeroHex;
            if (customSub) customSub.textContent = isCustomHero ? `Activo: ${activeHeroHex}` : 'Espectro, reguladores RGB o código HEX';

            const accentHeadEl = mount.querySelector('#harmony-accent-heading');
            if (accentHeadEl) accentHeadEl.textContent = `2. Acentos compatibles con ${activeHeroLabel}`;
            const accentLblEl = mount.querySelector('#harmony-accent-active-label');
            if (accentLblEl) accentLblEl.textContent = activeAccentLabel;

            const dockLblEl = mount.querySelector('#harmony-dock-active-label');
            if (dockLblEl) dockLblEl.textContent = activeDockLabel;
            mount.querySelectorAll('#harmony-dock-segmented [data-dock-contrast]').forEach((btn) => {
                btn.classList.toggle('active', btn.getAttribute('data-dock-contrast') === activeDockMode);
            });

            const accBtns = existingAccentRow.querySelectorAll('.harmony-circle-btn');
            if (accBtns.length === st.compatibleAccents.length) {
                st.compatibleAccents.forEach((acc, idx) => {
                    const btn = accBtns[idx];
                    const isSel = acc.hex.toUpperCase() === st.accentHex.toUpperCase();
                    const checkInk = Theme.getAccessibleInk(acc.hex);
                    btn.classList.toggle('active', isSel);
                    btn.style.backgroundColor = acc.hex;
                    btn.style.color = checkInk;
                    btn.title = acc.label;
                    btn.setAttribute('aria-label', acc.label);
                    btn.setAttribute('data-lumen-args', JSON.stringify([acc.hex]));
                    const hasSvg = Boolean(btn.querySelector('svg'));
                    if (isSel && !hasSvg) btn.innerHTML = iconSvg('check', 18);
                    else if (!isSel && hasSvg) btn.innerHTML = '';
                });
            } else {
                existingAccentRow.innerHTML = accentCirclesHtml;
            }

            const semSubEl = mount.querySelector('#harmony-sem-subtitle');
            if (semSubEl) {
                semSubEl.textContent = `6 tonos por rol armonizados con ${activeHeroLabel}`;
            }

            const semAutoBtn = mount.querySelector('#harmony-sem-auto-btn');
            if (semAutoBtn) {
                const isSync = Boolean(st.isSemanticsHarmonized);
                semAutoBtn.classList.toggle('is-synced', isSync);
                semAutoBtn.disabled = isSync;
                semAutoBtn.innerHTML = isSync ? `${iconSvg('check', 12)} En armonía` : 'Armonizar';
            }

            semRolesMeta.forEach((roleInfo) => {
                const rowEl = mount.querySelector(`.harmony-sem-row[data-sem-role="${roleInfo.key}"]`);
                if (!rowEl) return;
                const opts = st.semanticPalettes?.[roleInfo.key] || (Theme.SEMANTIC_OPTIONS[roleInfo.key] || []).slice(0, 6);
                const activeRoleHex = String(st.semantics[roleInfo.key] || '').toUpperCase();
                const recHex = String(st.recommendedSemantics?.[roleInfo.key] || '').toUpperCase();
                const activeOpt = opts.find((o) => String(o.canonicalHex || o.hex).toUpperCase() === activeRoleHex);
                const roleLbl = rowEl.querySelector('.harmony-sem-active-label');
                if (roleLbl) {
                    roleLbl.textContent = activeOpt ? activeOpt.label : activeRoleHex;
                    roleLbl.style.borderLeftColor = activeOpt ? activeOpt.hex : activeRoleHex;
                }

                const semBtns = rowEl.querySelectorAll('.harmony-circle-btn');
                if (semBtns.length === opts.length) {
                    opts.forEach((o, idx) => {
                        const btn = semBtns[idx];
                        const canonUp = String(o.canonicalHex || o.hex).toUpperCase();
                        const dispHex = o.hex;
                        const ink = Theme.getAccessibleInk(dispHex);
                        const sel = canonUp === activeRoleHex;
                        const isRec = canonUp === recHex;
                        const tip = isRec ? `${o.label} · Sugerido para ${activeHeroLabel}` : o.label;

                        btn.disabled = false;
                        btn.classList.toggle('active', sel);
                        btn.classList.toggle('is-recommended', isRec);
                        btn.style.backgroundColor = dispHex;
                        btn.style.color = ink;
                        btn.setAttribute('data-sem-hex', canonUp);
                        btn.setAttribute('data-lumen-args', JSON.stringify([roleInfo.key, canonUp]));
                        btn.title = tip;
                        btn.setAttribute('aria-label', `${roleInfo.label}: ${tip}`);

                        const hasSvg = Boolean(btn.querySelector('svg'));
                        if (sel && !hasSvg) btn.innerHTML = iconSvg('check', 14);
                        else if (!sel && hasSvg) btn.innerHTML = '';
                    });
                }
            });

            const entCard = mount.querySelector('#harmony-entities-card');
            const entGrid = mount.querySelector('#harmony-entities-grid');
            if (entCard && entGrid) {
                entCard.classList.toggle('hidden', entityPreviewItems.length === 0);
                if (entGrid.dataset.entitiesSig === entitiesSig) {
                    const chips = entGrid.querySelectorAll('.harmony-entity-chip');
                    entityPreviewItems.forEach((it, idx) => {
                        const chip = chips[idx];
                        if (!chip) return;
                        const dot = chip.querySelector('.harmony-entity-dot');
                        const lbl = chip.querySelector('.harmony-entity-label');
                        if (dot) dot.style.backgroundColor = it.hex;
                        if (lbl) lbl.textContent = it.label;
                        chip.setAttribute('data-lumen-args', JSON.stringify([it.type, String(it.id), String(it.label)]));
                    });
                } else {
                    entGrid.innerHTML = entitiesHtml;
                    entGrid.dataset.entitiesSig = entitiesSig;
                }
            }

            restoreScroll();
            requestAnimationFrame(restoreScroll);
            setTimeout(restoreScroll, 32);
            return;
        }

        // 1. Muestra de bloques principales (montaje inicial único)
        const heroCirclesHtml = heroBases.map((hb) => {
            const isSel = hb.id === st.heroId;
            const checkInk = Theme.getAccessibleInk(hb.swatch);
            const args = escAttr(JSON.stringify([hb.id]));
            return `
                <button type="button" class="harmony-circle-btn${isSel ? ' active' : ''}" data-hero-id="${escAttr(hb.id)}" style="background-color:${escAttr(hb.swatch)}; color:${escAttr(checkInk)};" title="${escAttr(hb.label)}" aria-label="${escAttr(hb.label)}" data-lumen-cmd="setHeroPaletteBase" data-lumen-args="${args}">
                    ${isSel ? iconSvg('check', 18) : ''}
                </button>
            `;
        }).join('');

        // 3. Semantica financiera acotada por rol
        const resolveSemUsageHint = (roleInfo) => {
            const probe = `${roleInfo?.key || ''} ${roleInfo?.label || ''}`.toLowerCase();
            if (probe.includes('income') || probe.includes('ingreso')) return 'Entradas (+$), rendimientos y estados al día';
            if (probe.includes('expense') || probe.includes('gasto')) return 'Montos de gastos diarios (-$) en Movimientos';
            if (probe.includes('saving') || probe.includes('ahorro')) return 'Barras de metas y presupuesto en ritmo sano';
            if (probe.includes('alert') || probe.includes('warn')) return 'Pendientes por confirmar, vencimientos y topes +75%';
            return '';
        };

        const semanticsRowsHtml = semRolesMeta.map((roleInfo) => {
            const opts = st.semanticPalettes?.[roleInfo.key] || (Theme.SEMANTIC_OPTIONS[roleInfo.key] || []).slice(0, 6);
            const activeRoleHex = String(st.semantics[roleInfo.key] || '').toUpperCase();
            const recHex = String(st.recommendedSemantics?.[roleInfo.key] || '').toUpperCase();
            const activeOpt = opts.find((o) => String(o.canonicalHex || o.hex).toUpperCase() === activeRoleHex);
            const activeName = activeOpt ? activeOpt.label : activeRoleHex;
            const activeDisplayHex = activeOpt ? activeOpt.hex : activeRoleHex;
            const usageHint = resolveSemUsageHint(roleInfo);
            return `
                <div class="harmony-sem-row" data-sem-role="${escAttr(roleInfo.key)}">
                    <div class="harmony-sem-row-head">
                        <div class="harmony-sem-role-copy">
                            <span class="harmony-sem-role-label">${escHtml(roleInfo.label)}</span>
                            ${usageHint ? `<small class="harmony-sem-role-sub">${escHtml(usageHint)}</small>` : ''}
                        </div>
                        <span class="harmony-sem-active-label" style="border-left-color:${escAttr(activeDisplayHex)};">${escHtml(activeName)}</span>
                    </div>
                    <div class="harmony-sem-swatches-row">
                        ${opts.map((o) => {
                            const canonUp = String(o.canonicalHex || o.hex).toUpperCase();
                            const dispHex = o.hex;
                            const sel = canonUp === activeRoleHex;
                            const isRec = canonUp === recHex;
                            const ink = Theme.getAccessibleInk(dispHex);
                            const args = escAttr(JSON.stringify([roleInfo.key, canonUp]));
                            const tip = isRec ? `${o.label} · Sugerido para ${activeHeroLabel}` : o.label;
                            return `
                                <button type="button" class="harmony-circle-btn is-sem${sel ? ' active' : ''}${isRec ? ' is-recommended' : ''}" data-sem-hex="${escAttr(canonUp)}" style="background-color:${escAttr(dispHex)}; color:${escAttr(ink)};" title="${escAttr(tip)}" aria-label="${escAttr(`${roleInfo.label}: ${tip}`)}" data-lumen-cmd="setSemanticColor" data-lumen-args="${args}">
                                    ${sel ? iconSvg('check', 14) : ''}
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        }).join('');

        mount.innerHTML = `
            <div class="harmony-preview-stage">
                <span class="harmony-preview-tag">Vista previa en vivo</span>
                <div class="harmony-mini-hero">
                    <div>
                        <span class="hero-kicker" style="font-size:0.5938rem;">DISPONIBLE TOTAL</span>
                        <strong style="display:block; font-size:1.1875rem; font-weight:800; letter-spacing:-0.5px; color:var(--hero-ink);">$ 34.354.631,91</strong>
                        <span style="display:block; font-size:0.6562rem; font-weight:700; color:var(--hero-accent); margin-top:3px;">Libre seguro hoy: $ 461.188 / día</span>
                    </div>
                    <div class="hero-divider" style="margin:10px 0;"></div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.6875rem;">
                        <div><span style="color:var(--hero-muted); display:block;">Ingresos</span><strong style="color:var(--hero-ink);">$ 15,07M</strong></div>
                        <div><span style="color:var(--hero-muted); display:block;">Gastos</span><strong style="color:var(--hero-ink);">$ 499k</strong></div>
                    </div>
                </div>
            </div>

            <div class="harmony-step-card">
                <h4 style="margin:0 0 10px 0;">Modo y lienzo</h4>
                <div class="segmented-control is-four" id="theme-mode-segmented">
                    <button type="button" class="segmented-btn${st.colorMode === 'auto' ? ' active' : ''}" data-mode="auto" data-lumen-cmd="setThemeColorMode" data-lumen-args='["auto"]'>Auto</button>
                    <button type="button" class="segmented-btn${st.colorMode === 'light' ? ' active' : ''}" data-mode="light" data-lumen-cmd="setThemeColorMode" data-lumen-args='["light"]'>Claro</button>
                    <button type="button" class="segmented-btn${st.colorMode === 'dark' ? ' active' : ''}" data-mode="dark" data-lumen-cmd="setThemeColorMode" data-lumen-args='["dark"]'>Oscuro</button>
                    <button type="button" class="segmented-btn${st.colorMode === 'black' ? ' active' : ''}" data-mode="black" data-lumen-cmd="setThemeColorMode" data-lumen-args='["black"]'>AMOLED</button>
                </div>
                <div id="harmony-canvas-slot" data-canvas-sig="${escAttr(canvasSig)}">${canvasChipsHtml}</div>
            </div>

            <div class="harmony-step-card">
                <div class="harmony-step-head-row">
                    <h4>1. Color principal de Lumen</h4>
                    <span id="harmony-hero-active-label" class="harmony-sem-active-label">${escHtml(activeHeroLabel)}</span>
                </div>
                <p>Elige un tono sólido o abre la paleta libre; el contraste se ajusta solo</p>
                <div id="harmony-hero-swatches" class="harmony-swatches-row">${heroCirclesHtml}</div>
                <button type="button" id="harmony-hero-custom-trigger" class="harmony-custom-color-btn${isCustomHero ? ' is-active' : ''}">
                    <span id="harmony-hero-custom-swatch" class="harmony-custom-color-swatch" style="background-color:${escAttr(activeHeroHex)};"></span>
                    <span class="harmony-custom-color-text">
                        <strong>Color personalizado (Paleta)</strong>
                        <small id="harmony-hero-custom-sub">${isCustomHero ? `Activo: ${escHtml(activeHeroHex)}` : 'Espectro, reguladores RGB o código HEX'}</small>
                    </span>
                    <span class="harmony-custom-color-arrow" aria-hidden="true">→</span>
                </button>
            </div>

            <div class="harmony-step-card">
                <div class="harmony-step-head-row">
                    <h4 id="harmony-accent-heading">2. Acentos compatibles con ${escHtml(activeHeroLabel)}</h4>
                    <span id="harmony-accent-active-label" class="harmony-sem-active-label" style="border-left-color:var(--accent);">${escHtml(activeAccentLabel)}</span>
                </div>
                <p style="margin-bottom:10px;">Filtrados para mantener lectura nítida sobre tu color principal</p>
                <div class="harmony-sem-preview-box harmony-accent-preview-box" aria-label="Vista previa donde aplica el acento">
                    <span class="harmony-sem-preview-kicker">Vista previa donde aplica</span>
                    <div class="harmony-acc-prev-hero-strip">
                        <span>En tarjeta principal</span>
                        <strong>Libre seguro hoy</strong>
                    </div>
                    <div class="harmony-acc-prev-controls">
                        <span class="harmony-acc-prev-chip">${iconSvg('check', 12)} Chip activo</span>
                        <span class="harmony-acc-prev-sec">Abonar</span>
                        <span class="harmony-acc-prev-cta">Guardar</span>
                    </div>
                </div>
                <div id="harmony-accent-swatches" class="harmony-swatches-row">${accentCirclesHtml}</div>
                <div style="display:flex; justify-content:flex-end;">
                    <span class="harmony-verified-pill">${iconSvg('check', 13)} Armonía verificada</span>
                </div>
            </div>

            <div class="harmony-step-card">
                <div class="harmony-step-head-row">
                    <h4>Barra de navegación flotante</h4>
                    <span id="harmony-dock-active-label" class="harmony-sem-active-label" style="border-left-color:var(--accent);">${escHtml(activeDockLabel)}</span>
                </div>
                <p style="margin-bottom:10px;">Cuánto se despega la barra inferior de las tarjetas del fondo</p>
                <div class="harmony-dock-preview-stage" aria-label="Vista previa de barra flotante sobre tarjetas">
                    <div class="harmony-dock-bg-card" aria-hidden="true">
                        <div class="harmony-dock-bg-row">
                            <span>Control mensual · Tarjeta de fondo</span>
                            <strong>$ 240.000,00</strong>
                        </div>
                        <div class="harmony-dock-bg-row is-sub">
                            <span>15 dic. · Queda $ 17.717.291</span>
                            <span class="harmony-dock-bg-btn">Pagar</span>
                        </div>
                    </div>
                    <div class="harmony-dock-mini-bar" aria-hidden="true">
                        <div class="harmony-dock-mini-capsule">
                            <span class="harmony-dock-mini-tab is-active">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                                <span>Resumen</span>
                            </span>
                            <span class="harmony-dock-mini-tab">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>
                            </span>
                            <span class="harmony-dock-mini-tab">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
                            </span>
                            <span class="harmony-dock-mini-tab">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/></svg>
                            </span>
                        </div>
                        <span class="harmony-dock-mini-fab">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                        </span>
                    </div>
                </div>
                <div id="harmony-dock-segmented" class="segmented-control is-four" role="radiogroup" aria-label="Contraste de barra flotante">
                    <button type="button" class="segmented-btn${activeDockMode === 'subtle' ? ' active' : ''}" data-dock-contrast="subtle">Sutil</button>
                    <button type="button" class="segmented-btn${activeDockMode === 'medium' ? ' active' : ''}" data-dock-contrast="medium">Medio</button>
                    <button type="button" class="segmented-btn${activeDockMode === 'high' ? ' active' : ''}" data-dock-contrast="high">Alto</button>
                    <button type="button" class="segmented-btn${activeDockMode === 'hero' ? ' active' : ''}" data-dock-contrast="hero">Principal</button>
                </div>
            </div>

            <div class="harmony-step-card">
                <div class="harmony-step-head-row">
                    <h4>Semántica financiera</h4>
                    <button type="button" id="harmony-sem-auto-btn" class="harmony-sem-auto-btn${st.isSemanticsHarmonized ? ' is-synced' : ''}"${st.isSemanticsHarmonized ? ' disabled' : ''}>${st.isSemanticsHarmonized ? `${iconSvg('check', 12)} En armonía` : 'Armonizar'}</button>
                </div>
                <p id="harmony-sem-subtitle" style="margin-bottom:10px;">6 tonos por rol armonizados con ${escHtml(activeHeroLabel)}</p>
                <div id="harmony-semantics-preview" class="harmony-sem-preview-box" aria-label="Vista previa de semántica financiera">
                    <span class="harmony-sem-preview-kicker">Vista previa donde aplica</span>
                    <div class="harmony-sem-prev-row">
                        <span class="harmony-sem-prev-left">
                            <span class="harmony-sem-prev-tag">Al día</span>
                            <span class="harmony-sem-prev-txt">Ingreso en Movimientos</span>
                        </span>
                        <strong class="harmony-sem-prev-amt is-inc">+$ 1.250.000</strong>
                    </div>
                    <div class="harmony-sem-prev-row">
                        <span class="harmony-sem-prev-left">
                            <span class="harmony-sem-prev-txt">Gasto diario en Movimientos</span>
                        </span>
                        <strong class="harmony-sem-prev-amt is-exp">-$ 48.500</strong>
                    </div>
                    <div class="harmony-sem-prev-bar-wrap">
                        <div class="harmony-sem-prev-row">
                            <span class="harmony-sem-prev-left">
                                <span class="harmony-sem-prev-txt">Meta y ritmo de presupuesto</span>
                            </span>
                            <strong class="harmony-sem-prev-amt is-sav">68%</strong>
                        </div>
                        <div class="harmony-sem-prev-track"><div class="harmony-sem-prev-fill"></div></div>
                    </div>
                    <div class="harmony-sem-prev-alert">
                        <span>Pago pendiente · Tope 78%</span>
                        <strong>Por confirmar</strong>
                    </div>
                </div>
                <div>${semanticsRowsHtml}</div>
            </div>

            <div id="harmony-entities-card" class="harmony-step-card${entityPreviewItems.length ? '' : ' hidden'}">
                <div class="harmony-step-head-row">
                    <h4>3. Tarjetas y categorías en gama mate</h4>
                    <button type="button" id="harmony-entities-help-btn" class="btn-icon-only" style="width:26px; height:26px; border-radius:999px; font-size:0.75rem; font-weight:800; flex-shrink:0;" title="¿Para qué sirve esto?" aria-label="¿Para qué sirve tarjetas y categorías en gama mate?">?</button>
                </div>
                <p>Toca cualquier cuenta o categoría para cambiar su color y estilo</p>
                <div id="harmony-entities-grid" class="harmony-entity-grid" data-entities-sig="${escAttr(entitiesSig)}">${entitiesHtml}</div>
            </div>
        `;

        restoreScroll();
        requestAnimationFrame(restoreScroll);
    };

    // --- 6. BOTON REDONDO FLOTANTE ↑ EN ZONA DEL PULGAR (0 <STYLE> INYECTADOS) ---
    const installThumbScrollTopButton = () => {
        if (typeof document === 'undefined' || !document.body) return;
        let btn = document.getElementById('lumen-scroll-top-btn');
        if (!btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'lumen-scroll-top-btn';
            btn.setAttribute('aria-label', 'Volver arriba');
            btn.title = 'Volver arriba';
            btn.innerHTML = iconSvg('arrow-up', 18);
            document.body.appendChild(btn);
        }

        let lastScrollEl = null;
        let isShown = false;
        let rafId = null;

        const isOverlayScroll = (el) => Boolean(
            el && el.nodeType === 1 && typeof el.closest === 'function' && el.closest('.modal, #side-drawer, .quick-cal-popover')
        );

        const computeScrollY = (target = null) => {
            let maxTop = Math.max(
                globalThis.scrollY || 0,
                document.documentElement?.scrollTop || 0,
                document.body?.scrollTop || 0
            );
            if (target && target !== document && target !== globalThis && !isOverlayScroll(target) && typeof target.scrollTop === 'number') {
                maxTop = Math.max(maxTop, target.scrollTop || 0);
            }
            if (lastScrollEl && lastScrollEl.isConnected && !isOverlayScroll(lastScrollEl)) {
                maxTop = Math.max(maxTop, lastScrollEl.scrollTop || 0);
            }
            return maxTop;
        };

        const evaluateVisibility = (target = null) => {
            if (target && target !== document && target !== globalThis && !isOverlayScroll(target) && typeof target.scrollTop === 'number') {
                lastScrollEl = target;
            }
            const blocked = document.body.classList.contains('drawer-open')
                || document.body.classList.contains('app-locked')
                || (typeof globalThis.isAnyModalOpen === 'function' && globalThis.isAnyModalOpen());

            const shouldShow = !blocked && computeScrollY(target) > 340;
            if (shouldShow !== isShown) {
                isShown = shouldShow;
                btn.classList.toggle('is-visible', shouldShow);
            }
        };

        const onAnyScroll = (ev) => {
            if (ev?.target && isOverlayScroll(ev.target)) return;
            const capturedTarget = ev?.target || null;
            if (rafId) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                evaluateVisibility(capturedTarget);
            });
        };

        globalThis.addEventListener('scroll', onAnyScroll, { passive: true });
        document.addEventListener('scroll', onAnyScroll, { passive: true, capture: true });

        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const behavior = document.body.classList.contains('no-animations') ? 'auto' : 'smooth';
            try { globalThis.scrollTo({ top: 0, behavior }); } catch (_) { globalThis.scrollTo(0, 0); }
            document.documentElement.scrollTop = 0;
            document.body.scrollTop = 0;
            if (lastScrollEl && lastScrollEl.isConnected) {
                try { lastScrollEl.scrollTo({ top: 0, behavior }); } catch (_) { lastScrollEl.scrollTop = 0; }
            }
            setTimeout(() => evaluateVisibility(), 320);
        });
    };

    // --- 7. EVENTOS GLOBALES DE SINCRONIZACION Y PURGA DE BOVEDA ---
    let _r31ThemeUiDirty = false;
    let _r31ThemeProfileObsBound = false;
    const _r31FlushThemeHeavyViews = () => {
        if (!_r31ThemeUiDirty) return;
        _r31ThemeUiDirty = false;
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        if (typeof globalThis.updateDashboard === 'function') {
            try { globalThis.updateDashboard(); } catch (_) {}
        }
        const cardsModal = document.getElementById('cards-modal');
        if (cardsModal && !cardsModal.classList.contains('hidden') && typeof globalThis.renderCardsBreakdown === 'function') {
            const liveBals = (typeof currentBalances === 'object' && currentBalances) ? currentBalances : (globalThis.currentBalances || {});
            try { globalThis.renderCardsBreakdown(liveBals); } catch (_) {}
        }
        if (typeof globalThis.renderBudgetView === 'function' && document.body?.classList.contains('budget-view-active')) {
            try { globalThis.renderBudgetView(); } catch (_) {}
        }
    };

    globalThis.addEventListener?.('lumen:theme-updated', () => {
        const entityModal = document.getElementById('lumen-entity-color-modal');
        if (entityModal && !entityModal.classList.contains('hidden')) {
            entityModal.classList.add('hidden');
        }
        if (globalThis.LumenSecurity?.isVaultLocked?.()) return;
        _r31ThemeUiDirty = true;
        const profModal = document.getElementById('profile-modal');
        if (profModal && !profModal.classList.contains('hidden')) {
            if (!_r31ThemeProfileObsBound && typeof MutationObserver === 'function') {
                _r31ThemeProfileObsBound = true;
                new MutationObserver(() => {
                    if (profModal.classList.contains('hidden') && _r31ThemeUiDirty) {
                        requestAnimationFrame(_r31FlushThemeHeavyViews);
                    }
                }).observe(profModal, { attributes: true, attributeFilter: ['class'] });
            }
            return;
        }
        _r31FlushThemeHeavyViews();
    });

    globalThis.addEventListener?.('lumen:vault-locked', () => {
        const entityModal = document.getElementById('lumen-entity-color-modal');
        if (entityModal) {
            const grid = entityModal.querySelector('#entity-color-swatches-grid');
            if (grid) grid.innerHTML = '';
            entityModal.classList.add('hidden');
        }
        const mount = document.getElementById('harmony-studio-mount');
        if (mount) mount.innerHTML = '';
        document.getElementById('lumen-scroll-top-btn')?.classList.remove('is-visible');
    });

    const syncAdaptiveTypographyScale = () => {
        if (typeof document === 'undefined' || !document.body || !document.documentElement) return;
        const root = document.documentElement;
        const vw = Math.max(320, globalThis.innerWidth || root.clientWidth || 375);

        const probe = document.createElement('div');
        probe.setAttribute('aria-hidden', 'true');
        probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;font-size:max(16px, 1rem);visibility:hidden;pointer-events:none;';
        const stdSpan = document.createElement('span');
        stdSpan.style.fontSize = 'medium';
        probe.appendChild(stdSpan);

        const isIosDevice = typeof navigator !== 'undefined'
            && (/iPhone|iPad|iPod/i.test(navigator.userAgent || '')
                || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
        const supportsAppleBody = isIosDevice
            && typeof CSS !== 'undefined'
            && typeof CSS.supports === 'function'
            && CSS.supports('font', '-apple-system-body');

        let iosSpan = null;
        if (supportsAppleBody) {
            iosSpan = document.createElement('span');
            iosSpan.style.font = '-apple-system-body';
            probe.appendChild(iosSpan);
        }

        document.body.appendChild(probe);
        const mediumPx = parseFloat(globalThis.getComputedStyle(stdSpan).fontSize) || 16;
        const iosBodyPx = iosSpan ? (parseFloat(globalThis.getComputedStyle(iosSpan).fontSize) || 0) : 0;
        probe.remove();

        let osMultiplier = 1;
        const browserScaled = Math.abs(mediumPx - 16) > 0.6;
        if (!browserScaled && iosBodyPx >= 12 && iosBodyPx <= 34 && Math.abs(iosBodyPx - 17) >= 0.5) {
            osMultiplier = iosBodyPx / 17;
        }

        const cssFluidPct = Math.min(1.125, Math.max(1.0, 0.935 + (0.0028 * vw)));
        const projectedRootPx = mediumPx * cssFluidPct * osMultiplier;
        const maxSafeRootPx = vw < 520 ? Math.min(20.5, Math.max(15.2, vw / 22)) : 21.5;

        if (projectedRootPx > maxSafeRootPx && projectedRootPx > 0) {
            osMultiplier *= (maxSafeRootPx / projectedRootPx);
        }

        const finalScale = Math.round(Math.min(1.25, Math.max(0.85, osMultiplier)) * 1000) / 1000;
        root.style.setProperty('--lumen-os-font-scale', String(finalScale));
    };

    const installAdaptiveTypographySync = () => {
        syncAdaptiveTypographyScale();
        let resizeTimer = null;
        const scheduleSync = () => {
            if (resizeTimer) clearTimeout(resizeTimer);
            resizeTimer = setTimeout(syncAdaptiveTypographyScale, 90);
        };
        globalThis.addEventListener?.('resize', scheduleSync, { passive: true });
        globalThis.addEventListener?.('orientationchange', scheduleSync, { passive: true });
        document.addEventListener?.('visibilitychange', () => {
            if (!document.hidden) scheduleSync();
        });
    };

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                installAdaptiveTypographySync();
                installThumbScrollTopButton();
                syncThemeStudioUI();
            }, { once: true });
        } else {
            installAdaptiveTypographySync();
            installThumbScrollTopButton();
            syncThemeStudioUI();
        }
    }

    const lumenUIApi = Object.freeze({
        iconSvg,
        lumenLogoSvg,
        buildEntityIconBoxHtml,
        renderWeeklyBarsHtml,
        renderFlatDonutSvg,
        buildTransactionRowHtml,
        buildMateCreditCardHtml,
        buildBudgetCategoryCardHtml,
        openEntityColorSheet,
        syncThemeStudioUI
    });

    globalThis.LumenUI = lumenUIApi;
    globalThis.openEntityColorSheet = openEntityColorSheet;
})();