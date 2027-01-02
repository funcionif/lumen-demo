// ============================================================
// JS/APP-HISTORY.JS — HISTORIAL, PAPELERA, ETIQUETAS (#TAGS) Y AGRUPACIÓN DIARIA
// Propósito único: papelera de reciclaje y borrado en cascada, gestión de
// etiquetas #tags, historial con buscador y selección por lotes, auto-scroll
// desde alertas y agrupador/totales diarios (Pack C).
// ============================================================

// ============================================================
// PACK C: AGRUPACIÓN DIARIA, SUMA EN VIVO Y PÍLDORA UNIFICADA DE #ETIQUETAS
// ============================================================
(() => {
    const searchInp = document.getElementById('history-search-input');
    const searchWrap = searchInp?.closest('.history-search-wrap');

    let clearSearchBtn = document.getElementById('btn-clear-history-search');
    if (searchWrap && searchInp && !clearSearchBtn) {
        searchInp.style.paddingRight = '38px';
        clearSearchBtn = document.createElement('button');
        clearSearchBtn.type = 'button';
        clearSearchBtn.id = 'btn-clear-history-search';
        clearSearchBtn.className = 'btn-icon-only hidden';
        clearSearchBtn.style.cssText = 'position:absolute; right:8px; top:50%; transform:translateY(-50%); width:26px; height:26px; border-radius:50%; font-size:0.6875rem; font-weight:800;';
        clearSearchBtn.setAttribute('aria-label', 'Limpiar búsqueda');
        clearSearchBtn.textContent = '✕';
        searchWrap.appendChild(clearSearchBtn);

        clearSearchBtn.addEventListener('click', (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            searchInp.value = '';
            if (typeof historySearchQuery !== 'undefined') historySearchQuery = '';
            clearSearchBtn.classList.add('hidden');
            if (typeof updateDashboard === 'function') updateDashboard();
        });
    }

    const syncClearSearchBtn = () => {
        if (!clearSearchBtn || !searchInp) return;
        const hasQ = Boolean((typeof historySearchQuery !== 'undefined' && historySearchQuery) || searchInp.value.trim());
        clearSearchBtn.classList.toggle('hidden', !hasQ);
    };

    const formatDayGroupHeading = (isoStr, todayIso, yesterdayIso, currentYear) => {
        if (isoStr === todayIso) {
            const [, m, d] = isoStr.split('-').map(Number);
            const dt = new Date(currentYear, m - 1, d, 12, 0, 0);
            const mon = typeof getShortMonthLabel === 'function' ? getShortMonthLabel(dt).toLowerCase() : '';
            return `Hoy, ${d} ${mon}`.trim();
        }
        if (isoStr === yesterdayIso) {
            const [y, m, d] = isoStr.split('-').map(Number);
            const dt = new Date(y, m - 1, d, 12, 0, 0);
            const mon = typeof getShortMonthLabel === 'function' ? getShortMonthLabel(dt).toLowerCase() : '';
            return `Ayer, ${d} ${mon}`.trim();
        }
        const [y, m, d] = isoStr.split('-').map(Number);
        const dt = new Date(y, m - 1, d, 12, 0, 0);
        const wkRaw = dt.toLocaleDateString('es-CO', { weekday: 'short' }).replace(/[.,]/g, '').trim();
        const wkCap = wkRaw ? (wkRaw.charAt(0).toUpperCase() + wkRaw.slice(1)) : '';
        const mon = typeof getShortMonthLabel === 'function' ? getShortMonthLabel(dt).toLowerCase() : '';
        const yrSuffix = y !== currentYear ? ` ${y}` : '';
        return `${wkCap}, ${d} ${mon}${yrSuffix}`.trim();
    };

    const buildSubtotalBadgeHtml = ({ inc = 0, exp = 0, transf = 0, cxcSale = 0, adjCount = 0 }) => {
        if (inc > 0 || exp > 0) {
            const net = round2(inc - exp);
            if (net > 0.009) return `<span class="history-day-total is-pos privacy-sensitive">+${formatMoney(net)}</span>`;
            if (net < -0.009) return `<span class="history-day-total is-neg privacy-sensitive">${formatMoney(net)}</span>`;
            return `<span class="history-day-total privacy-sensitive">${formatMoney(0)}</span>`;
        }
        if (cxcSale > 0) return `<span class="history-day-total is-transfer privacy-sensitive">Por cobrar ${formatCompact(cxcSale)}</span>`;
        if (transf > 0) return `<span class="history-day-total is-transfer privacy-sensitive">Transf. ${formatCompact(transf)}</span>`;
        if (adjCount > 0) return `<span class="history-day-total">Saldo inicial / ajuste</span>`;
        return '';
    };

    const BENTO_FILTER_ICONS = Object.freeze({
        sliders: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>',
        hash: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg>',
        check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'
    });

    const computeMonthTagStats = () => {
        const tagMap = new Map();
        if (typeof financeData === 'undefined' || !Array.isArray(financeData?.transactions)) return [];
        const vMonthId = typeof getMonthId === 'function' && typeof viewDate !== 'undefined' ? getMonthId(viewDate) : '';
        financeData.transactions.forEach(t => {
            if (!t || t.isDeleted || (vMonthId && getTxMonthId(t) !== vMonthId)) return;
            if (t.isSharedTrip && t.paidBy === 'companion') return;
            if (Array.isArray(t.tags)) {
                t.tags.forEach(rawTg => {
                    const cleanTg = String(rawTg || '').replace(/^#+/, '').trim();
                    if (!cleanTg) return;
                    const key = cleanTg.toLowerCase();
                    let entry = tagMap.get(key);
                    if (!entry) {
                        entry = { key, label: cleanTg, count: 0 };
                        tagMap.set(key, entry);
                    }
                    entry.count += 1;
                });
            }
        });
        return Array.from(tagMap.values()).sort((a, b) => (b.count - a.count) || a.label.localeCompare(b.label, 'es'));
    };

    const getActiveHistoryTagKey = () => {
        const q = (typeof historySearchQuery !== 'undefined' ? String(historySearchQuery || '') : '').trim();
        return (q.startsWith('#') && q.length >= 2) ? q.slice(1).trim().toLowerCase() : '';
    };

    const applyTagFilterFromSheet = (rawTagLabel) => {
        const cleanTag = String(rawTagLabel || '').replace(/^#+/, '').trim();
        const curTagKey = getActiveHistoryTagKey();
        const nextQuery = (cleanTag && cleanTag.toLowerCase() !== curTagKey) ? `#${cleanTag}` : '';

        if (typeof historySearchQuery !== 'undefined') {
            if (!nextQuery && String(historySearchQuery || '').trim().startsWith('#')) historySearchQuery = '';
            else if (nextQuery) historySearchQuery = nextQuery;
        }
        if (searchInp) searchInp.value = typeof historySearchQuery !== 'undefined' ? historySearchQuery : nextQuery;
        syncClearSearchBtn();
        if (typeof updateDashboard === 'function') updateDashboard();
    };

    const openHistoryTagsSheet = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        let modalEl = document.getElementById('history-bento-filter-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'history-bento-filter-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            document.body.appendChild(modalEl);
            modalEl.addEventListener('click', (ev) => { if (ev.target === modalEl) modalEl.classList.add('hidden'); });
        }

        const tags = computeMonthTagStats();
        const curTagKey = getActiveHistoryTagKey();
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const totalTaggedSum = tags.reduce((s, x) => s + x.count, 0);

        const rowsHtml = [
            `<button type="button" class="bento-picker-option ${!curTagKey ? 'selected' : ''}" data-bento-hist-tag="">
                <span class="bento-picker-opt-title">Todas las etiquetas (${totalTaggedSum})</span>
                ${!curTagKey ? `<span class="bento-picker-check">${BENTO_FILTER_ICONS.check}</span>` : ''}
            </button>`,
            ...tags.map(tg => {
                const isSel = curTagKey === tg.key;
                return `
                    <button type="button" class="bento-picker-option ${isSel ? 'selected' : ''}" data-bento-hist-tag="${escA(tg.label)}">
                        <span class="bento-picker-opt-title">#${esc(tg.label)} (${tg.count})</span>
                        ${isSel ? `<span class="bento-picker-check">${BENTO_FILTER_ICONS.check}</span>` : ''}
                    </button>
                `;
            })
        ].join('');

        modalEl.innerHTML = `
            <div class="bento-picker-sheet">
                <div class="bento-picker-handle"></div>
                <div class="bento-picker-header">
                    <strong style="font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Filtrar por #etiqueta</strong>
                    <button type="button" id="btn-bento-hist-close" class="btn-close-modal">Cerrar</button>
                </div>
                <div class="bento-picker-scroll" id="history-bento-filter-scroll">
                    <div class="bento-picker-island">${rowsHtml}</div>
                </div>
            </div>
        `;
        modalEl.querySelector('#btn-bento-hist-close')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.querySelectorAll('[data-bento-hist-tag]').forEach(btn => {
            btn.addEventListener('click', () => {
                applyTagFilterFromSheet(btn.getAttribute('data-bento-hist-tag') || '');
                modalEl.classList.add('hidden');
            });
        });
        modalEl.classList.remove('hidden');
    };

    const computeHistoryStatusAndTagCounts = () => {
        const mId = typeof getMonthId === 'function' ? getMonthId(viewDate) : '';
        const counts = { all: 0, pending: 0, income: 0, expense: 0, transfer: 0 };
        const tagMap = new Map();
        const txs = (typeof financeData === 'object' && Array.isArray(financeData?.transactions))
            ? financeData.transactions
            : [];

        txs.forEach((t) => {
            if (!t || t.isDeleted) return;
            if (mId && typeof getTxMonthId === 'function' && getTxMonthId(t) !== mId) return;
            counts.all += 1;
            if (t.status === 'pending') counts.pending += 1;
            if (t.type === 'income') counts.income += 1;
            else if (t.type === 'expense') counts.expense += 1;
            else if (t.type === 'transfer') counts.transfer += 1;

            if (Array.isArray(t.tags)) {
                t.tags.forEach((rawTag) => {
                    const clean = String(rawTag || '').trim().replace(/^#+/, '');
                    if (!clean) return;
                    const key = clean.toLowerCase();
                    const prev = tagMap.get(key);
                    if (prev) prev.count += 1;
                    else tagMap.set(key, { key, label: `#${clean}`, count: 1 });
                });
            }
        });

        const tags = Array.from(tagMap.values()).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'));
        return { counts, tags };
    };

    const openUnifiedHistoryFilterSheet = (focusSection = 'status') => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;

        let modalEl = document.getElementById('history-bento-filter-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'history-bento-filter-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.innerHTML = `
                <div class="bento-picker-sheet">
                    <div class="bento-picker-handle" aria-hidden="true"></div>
                    <div class="bento-picker-header">
                        <div>
                            <strong style="display:block; font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Filtrar Movimientos</strong>
                            <small id="history-bento-filter-sub" style="font-size:0.7188rem; color:var(--text-muted);">Puedes combinar estado y #etiqueta a la vez</small>
                        </div>
                        <button type="button" id="close-history-bento-filter-btn" class="btn-close-modal">Listo</button>
                    </div>
                    <div class="bento-picker-scroll" id="history-bento-filter-scroll"></div>
                </div>
            `;
            document.body.appendChild(modalEl);
            modalEl.addEventListener('click', (ev) => {
                if (ev.target === modalEl || ev.target.closest('#close-history-bento-filter-btn')) {
                    modalEl.classList.add('hidden');
                }
            });
        }

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const svgFilter = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>';
        const svgCheck = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
        const statusMeta = [
            { key: 'all', label: 'Todos los movimientos', tone: 'is-accent', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>' },
            { key: 'pending', label: 'Pendientes por confirmar', tone: 'is-warn', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>' },
            { key: 'income', label: 'Solo ingresos', tone: 'is-inc', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>' },
            { key: 'expense', label: 'Solo gastos', tone: 'is-exp', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>' },
            { key: 'transfer', label: 'Transferencias y pagos', tone: 'is-trf', icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>' }
        ];

        const renderSheetBody = () => {
            const { counts, tags } = computeHistoryStatusAndTagCounts();
            const curStatus = (typeof activeHistoryFilter !== 'undefined' && activeHistoryFilter) ? activeHistoryFilter : 'all';
            const curTagKey = typeof getActiveHistoryTagKey === 'function'
                ? getActiveHistoryTagKey()
                : ((typeof historySearchQuery === 'string' && historySearchQuery.trim().startsWith('#')) ? historySearchQuery.trim().slice(1).toLowerCase() : '');
            const hasTagsSection = tags.length > 0 || Boolean(curTagKey);

            const subEl = modalEl.querySelector('#history-bento-filter-sub');
            if (subEl) {
                subEl.textContent = hasTagsSection
                    ? 'Puedes combinar estado y #etiqueta a la vez'
                    : 'Elige qué movimientos del periodo quieres ver';
            }

            const statusRowsHtml = statusMeta.map((opt) => {
                const isAct = curStatus === opt.key;
                return `
                    <button type="button" class="hbf-option-row${isAct ? ' is-active' : ''}" data-hbf-status="${opt.key}">
                        <span class="hbf-opt-left">
                            <span class="hbf-opt-icon ${opt.tone}">${opt.icon}</span>
                            <span class="hbf-opt-label">${opt.label}</span>
                        </span>
                        <span class="hbf-opt-right">
                            <span class="history-bento-count-pill">${counts[opt.key] ?? 0}</span>
                            ${isAct ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : ''}
                        </span>
                    </button>`;
            }).join('');

            let tagsSectionHtml = '';
            if (hasTagsSection) {
                const tagRows = [
                    `<button type="button" class="hbf-option-row${!curTagKey ? ' is-active' : ''}" data-hbf-tag="">
                        <span class="hbf-opt-left">
                            <span class="hbf-opt-icon is-accent">#</span>
                            <span class="hbf-opt-label">Todas las etiquetas</span>
                        </span>
                        <span class="hbf-opt-right">
                            <span class="history-bento-count-pill">${tags.length}</span>
                            ${!curTagKey ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : ''}
                        </span>
                    </button>`,
                    ...tags.map((tg) => {
                        const isAct = curTagKey === tg.key;
                        return `
                            <button type="button" class="hbf-option-row${isAct ? ' is-active' : ''}" data-hbf-tag="${escA(tg.key)}">
                                <span class="hbf-opt-left">
                                    <span class="hbf-opt-icon is-accent">#</span>
                                    <span class="hbf-opt-label">${esc(tg.label)}</span>
                                </span>
                                <span class="hbf-opt-right">
                                    <span class="history-bento-count-pill">${tg.count}</span>
                                    ${isAct ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : ''}
                                </span>
                            </button>`;
                    })
                ].join('');

                tagsSectionHtml = `
                    <div id="hbf-tags-section" class="hbf-section-block">
                        <div class="hbf-section-head"><span>#</span><span>FILTRAR POR #ETIQUETA</span></div>
                        <div class="hbf-group-card">${tagRows}</div>
                    </div>`;
            }

            const scrollEl = modalEl.querySelector('#history-bento-filter-scroll');
            if (!scrollEl) return;
            scrollEl.innerHTML = `
                <div class="hbf-section-block">
                    <div class="hbf-section-head">${svgFilter}<span>FILTRAR POR ESTADO O TIPO</span></div>
                    <div class="hbf-group-card">${statusRowsHtml}</div>
                </div>
                ${tagsSectionHtml}
            `;

            scrollEl.querySelectorAll('[data-hbf-status]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const nextKey = btn.getAttribute('data-hbf-status') || 'all';
                    if (typeof activeHistoryFilter !== 'undefined') activeHistoryFilter = nextKey;
                    document.querySelectorAll('.pill-btn[data-filter]').forEach((b) => {
                        b.classList.toggle('active', b.getAttribute('data-filter') === nextKey);
                    });
                    if (typeof updateDashboard === 'function') updateDashboard();
                    if (!hasTagsSection) modalEl.classList.add('hidden');
                    else renderSheetBody();
                });
            });

            scrollEl.querySelectorAll('[data-hbf-tag]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const tagVal = btn.getAttribute('data-hbf-tag') || '';
                    if (typeof applyTagFilterFromSheet === 'function') {
                        applyTagFilterFromSheet(tagVal);
                    } else {
                        const nextQ = tagVal ? `#${tagVal}` : '';
                        if (typeof historySearchQuery !== 'undefined') historySearchQuery = nextQ;
                        const inp = document.getElementById('history-search-input');
                        if (inp) inp.value = nextQ;
                        if (typeof updateDashboard === 'function') updateDashboard();
                    }
                    renderSheetBody();
                });
            });
        };

        renderSheetBody();
        modalEl.classList.remove('hidden');

        if (focusSection === 'tags') {
            requestAnimationFrame(() => {
                modalEl.querySelector('#hbf-tags-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        }
    };

    const syncUnifiedTagFilterPill = () => {
        document.getElementById('history-tags-strip')?.classList.add('hidden');
        document.getElementById('btn-bento-filter-tags')?.remove();

        const sheetBody = document.getElementById('movements-sheet-body');
        const pillsRow = document.getElementById('history-status-pills-row')
            || Array.from(sheetBody?.querySelectorAll('.filter-pills-row') || []).find((el) => el.id !== 'movements-period-tabs' && el.id !== 'history-tags-strip' && el.querySelector('[data-filter]'));
        document.getElementById('movements-period-tabs')?.classList.remove('hidden');
        if (!sheetBody || !pillsRow) return;

        // Mantener .filter-pills-row oculta (sin eliminarla) para preservar accesos directos de alertas
        pillsRow.classList.add('hidden');

        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) {
            document.getElementById('history-bento-filters-bar')?.remove();
            return;
        }

        const { counts, tags } = computeHistoryStatusAndTagCounts();
        const curStatus = (typeof activeHistoryFilter !== 'undefined' && activeHistoryFilter) ? activeHistoryFilter : 'all';
        const curTagKey = typeof getActiveHistoryTagKey === 'function'
            ? getActiveHistoryTagKey()
            : ((typeof historySearchQuery === 'string' && historySearchQuery.trim().startsWith('#')) ? historySearchQuery.trim().slice(1).toLowerCase() : '');

        const statusLabels = {
            all: 'Todos',
            pending: 'Pendientes',
            income: 'Ingresos',
            expense: 'Gastos',
            transfer: 'Transferencias'
        };
        const statusText = statusLabels[curStatus] || 'Todos';
        const statusCount = counts[curStatus] ?? counts.all;
        const showTagsBtn = tags.length > 0 || Boolean(curTagKey);

        let bar = document.getElementById('history-bento-filters-bar');
        const toolbarHost = document.getElementById('mov-filters-toolbar');
        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'history-bento-filters-bar';
            bar.className = 'history-bento-filters-grid';
            if (toolbarHost) toolbarHost.prepend(bar);
            else pillsRow.insertAdjacentElement('beforebegin', bar);
        } else if (toolbarHost && bar.parentElement !== toolbarHost) {
            toolbarHost.prepend(bar);
        }

        bar.classList.toggle('is-single-col', !showTagsBtn);

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const filterSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><line x1="7" y1="12" x2="17" y2="12"/><line x1="10" y1="18" x2="14" y2="18"/></svg>';
        const chevSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

        const activeTagObj = curTagKey ? tags.find((t) => t.key === curTagKey) : null;
        const tagBtnHtml = showTagsBtn
            ? `
                <button type="button" id="btn-history-bento-tag" class="history-bento-trigger${curTagKey ? ' is-active' : ''}" aria-haspopup="dialog">
                    <span class="history-bento-trigger-left">
                        <span class="history-bento-trigger-icon" style="font-size:0.8125rem; font-weight:800;">#</span>
                        <span class="history-bento-trigger-copy">
                            <small>ETIQUETA</small>
                            <strong>${esc(curTagKey ? (activeTagObj ? activeTagObj.label : `#${curTagKey}`) : 'Todas')}</strong>
                        </span>
                    </span>
                    <span class="history-bento-trigger-right">
                        <span class="history-bento-count-pill">${curTagKey && activeTagObj ? activeTagObj.count : tags.length}</span>
                        <span class="history-bento-chev">${chevSvg}</span>
                    </span>
                </button>`
            : '';

        bar.innerHTML = `
            <button type="button" id="btn-history-bento-status" class="history-bento-trigger${curStatus !== 'all' ? ' is-active' : ''}" aria-haspopup="dialog">
                <span class="history-bento-trigger-left">
                    <span class="history-bento-trigger-icon">${filterSvg}</span>
                    <span class="history-bento-trigger-copy">
                        <small>ESTADO</small>
                        <strong>${esc(statusText)}</strong>
                    </span>
                </span>
                <span class="history-bento-trigger-right">
                    <span class="history-bento-count-pill">${statusCount}</span>
                    <span class="history-bento-chev">${chevSvg}</span>
                </span>
            </button>
            ${tagBtnHtml}
        `;

        bar.querySelector('#btn-history-bento-status')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            openUnifiedHistoryFilterSheet('status');
        });
        bar.querySelector('#btn-history-bento-tag')?.addEventListener('click', (ev) => {
            ev.preventDefault();
            openUnifiedHistoryFilterSheet('tags');
        });
    };

    const enhanceTransactionHistoryDOM = () => {
        syncClearSearchBtn();
        syncUnifiedTagFilterPill();

        const listEl = document.getElementById('transaction-list');
        if (!listEl || typeof financeData === 'undefined') return;

        listEl.querySelectorAll('.history-day-sep, .history-post-bal').forEach(el => el.remove());

        const itemNodes = Array.from(listEl.querySelectorAll('li.history-item[data-action="edit-tx"][data-id]'));
        const txMap = new Map();
        (financeData.transactions || []).forEach(t => {
            if (t && !t.isDeleted) txMap.set(String(t.id), t);
        });

        // Reconstruir saldo posterior exacto por movimiento cerrado (cuentas, tarjetas, deudas, CxC y bolsillos)
        if (itemNodes.length > 0 && typeof getAccountObj === 'function' && typeof round2 === 'function') {
            const isClosedFn = typeof isTxClosed === 'function' ? isTxClosed : ((t) => t.status !== 'pending');
            const isLiabFn = typeof isLiabilityCategory === 'function'
                ? isLiabilityCategory
                : ((cat) => cat === 'credit_card' || cat === 'debt');
            const getSortKey = (t, fallbackIdx) => {
                const n = Number(t.id);
                if (Number.isFinite(n) && n > 946684800000) return n;
                if (typeof getTxEffectiveDateObj === 'function') {
                    return getTxEffectiveDateObj(t, currentDate).getTime();
                }
                return fallbackIdx;
            };

            const closedChrono = (financeData.transactions || [])
                .map((t, idx) => ({ t, idx }))
                .filter(({ t }) => t && !t.isDeleted && isClosedFn(t) && !(t.isSharedTrip && t.paidBy === 'companion'))
                .sort((a, b) => {
                    const diff = getSortKey(a.t, a.idx) - getSortKey(b.t, b.idx);
                    if (diff !== 0) return diff;
                    const idDiff = (Number(a.t.id) || 0) - (Number(b.t.id) || 0);
                    return idDiff !== 0 ? idDiff : (a.idx - b.idx);
                });

            const accBals = {};
            (financeData.customAccounts || []).forEach(acc => {
                if (acc && acc.id !== undefined) accBals[String(acc.id)] = 0;
            });

            const postBalByTxId = new Map();
            closedChrono.forEach(({ t }) => {
                const amt = round2(t.amount || 0);
                const fromId = String(t.account || '');
                const toId = t.toAccount ? String(t.toAccount) : '';
                const fromObj = getAccountObj(fromId);
                const toObj = toId ? getAccountObj(toId) : null;
                const hasFrom = fromObj.category !== 'pocket' && Object.prototype.hasOwnProperty.call(accBals, fromId);
                const hasTo = Boolean(toObj && toObj.category !== 'pocket' && Object.prototype.hasOwnProperty.call(accBals, toId));

                if (t.type === 'income') {
                    if (hasFrom) {
                        accBals[fromId] = isLiabFn(fromObj.category)
                            ? round2(accBals[fromId] - amt)
                            : round2(accBals[fromId] + amt);
                    }
                } else if (t.type === 'expense') {
                    if (hasFrom) {
                        accBals[fromId] = isLiabFn(fromObj.category)
                            ? round2(accBals[fromId] + amt)
                            : round2(accBals[fromId] - amt);
                    }
                } else if (t.type === 'transfer') {
                    if (hasFrom) {
                        accBals[fromId] = isLiabFn(fromObj.category)
                            ? round2(accBals[fromId] + amt)
                            : round2(accBals[fromId] - amt);
                    }
                    if (hasTo) {
                        accBals[toId] = isLiabFn(toObj.category)
                            ? round2(accBals[toId] - amt)
                            : round2(accBals[toId] + amt);
                    }
                }

                const entry = {};
                if (hasFrom) entry.from = { id: fromId, cat: fromObj.category, bal: accBals[fromId] };
                if (hasTo) entry.to = { id: toId, cat: toObj.category, bal: accBals[toId] };
                if (entry.from || entry.to) postBalByTxId.set(String(t.id), entry);
            });

            // Bolsillos: reconstruir hacia atrás desde el saldo vigente (idéntico a core.js)
            if (Array.isArray(financeData.pockets) && financeData.pockets.length > 0) {
                const pocketBals = {};
                financeData.pockets.forEach(p => {
                    if (p && p.id !== undefined) {
                        pocketBals[String(p.id)] = round2((p.principal || 0) + (p.yields || 0));
                    }
                });

                for (let i = closedChrono.length - 1; i >= 0; i--) {
                    const { t } = closedChrono[i];
                    const amt = round2(t.amount || 0);
                    const fromId = String(t.account || '');
                    const toId = t.toAccount ? String(t.toAccount) : '';
                    const fromIsPck = Object.prototype.hasOwnProperty.call(pocketBals, fromId);
                    const toIsPck = Boolean(toId && Object.prototype.hasOwnProperty.call(pocketBals, toId));
                    if (!fromIsPck && !toIsPck) continue;

                    const prevEntry = postBalByTxId.get(String(t.id)) || {};
                    if (fromIsPck) prevEntry.from = { id: fromId, cat: 'pocket', bal: Math.max(0, round2(pocketBals[fromId])) };
                    if (toIsPck) prevEntry.to = { id: toId, cat: 'pocket', bal: Math.max(0, round2(pocketBals[toId])) };
                    postBalByTxId.set(String(t.id), prevEntry);

                    if (t.type === 'transfer') {
                        if (fromIsPck) pocketBals[fromId] = round2(pocketBals[fromId] + amt);
                        if (toIsPck) pocketBals[toId] = round2(pocketBals[toId] - amt);
                    } else if (fromIsPck) {
                        if (t.type === 'income') pocketBals[fromId] = round2(pocketBals[fromId] - amt);
                        else if (t.type === 'expense') pocketBals[fromId] = round2(pocketBals[fromId] + amt);
                    }
                }
            }

            const escBal = window.escapeHtml || ((s) => String(s ?? ''));
            const formatPostBalPart = (entryObj) => {
                let lbl = 'Saldo';
                let dispVal = round2(entryObj.bal || 0);
                if (isLiabFn(entryObj.cat)) {
                    if (dispVal < -0.005) {
                        lbl = 'A favor';
                        dispVal = Math.abs(dispVal);
                    } else {
                        lbl = 'Deuda';
                        dispVal = Math.max(0, dispVal);
                    }
                } else if (String(entryObj.id).startsWith('CxC_')) {
                    lbl = 'Por cobrar';
                    dispVal = Math.max(0, dispVal);
                }
                return { lbl, txt: formatMoney(dispVal) };
            };

            itemNodes.forEach(li => {
                const idStr = String(li.getAttribute('data-id') || '');
                if (!idStr || idStr.startsWith('v_')) return;
                const tx = txMap.get(idStr);
                if (!tx || !isClosedFn(tx) || (tx.isSharedTrip && tx.paidBy === 'companion')) return;

                const rec = postBalByTxId.get(idStr);
                if (!rec) return;
                const validFrom = (rec.from && rec.from.id !== 'CxC_Gastos_Acompanante') ? rec.from : null;
                const validTo = (rec.to && rec.to.id !== 'CxC_Gastos_Acompanante') ? rec.to : null;
                const isDualTransfer = Boolean(tx.type === 'transfer' && validFrom && validTo && validFrom.id !== validTo.id);
                const primary = validFrom || validTo;
                if (!primary) return;

                const infoHost = li.querySelector('.history-info, .tx-row-copy');
                if (!infoHost) return;
                const balEl = document.createElement('div');
                balEl.className = 'history-post-bal';

                if (isDualTransfer) {
                    const pFrom = formatPostBalPart(validFrom);
                    const pTo = formatPostBalPart(validTo);
                    balEl.innerHTML =
                        `<span class="history-post-bal-part"><span>${escBal(pFrom.lbl)}</span><span class="privacy-sensitive">${escBal(pFrom.txt)}</span></span>` +
                        `<span class="history-post-bal-part"><span class="history-post-bal-arrow" aria-hidden="true">→</span><span>${escBal(pTo.lbl)}</span><span class="privacy-sensitive">${escBal(pTo.txt)}</span></span>`;
                } else {
                    const pSingle = formatPostBalPart(primary);
                    balEl.innerHTML =
                        `<span class="history-post-bal-part"><span>${escBal(pSingle.lbl)}</span><span class="privacy-sensitive">${escBal(pSingle.txt)}</span></span>`;
                }

                const tagsRow = infoHost.querySelector('.tx-tags-row');
                if (tagsRow) infoHost.insertBefore(balEl, tagsRow);
                else infoHost.appendChild(balEl);

                if (tx.postingDate && !infoHost.querySelector('.tx-posting-pill')) {
                    const postTxt = typeof window.formatTxPostingShortLabel === 'function'
                        ? window.formatTxPostingShortLabel(tx.postingDate)
                        : tx.postingDate;
                    if (postTxt) {
                        const postPill = document.createElement('span');
                        postPill.className = 'tx-posting-pill';
                        postPill.textContent = `Contable: ${postTxt}`;
                        balEl.insertAdjacentElement('beforebegin', postPill);
                    }
                }
            });
        }

        const isPrivacy = localStorage.getItem('myFinancesPrivacyMode') === 'true';

        const rowsMeta = itemNodes.map(li => {
            const idStr = String(li.getAttribute('data-id') || '');
            const isVirtual = idStr.startsWith('v_');
            const tx = !isVirtual ? txMap.get(idStr) : null;
            const isPending = Boolean(tx ? tx.status === 'pending' : li.classList.contains('pending-item'));

            const type = tx ? tx.type : (li.getAttribute('data-tx-type') || 'expense');
            const isAdj = Boolean(tx?.isAdjustment || tx?.isCxcWriteOff);
            const isCompOnly = Boolean(tx?.isSharedTrip && tx?.paidBy === 'companion');
            const isCxcSale = Boolean(tx && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(tx)) || (tx.type === 'income' && !tx.isAdjustment && String(tx.account || '').startsWith('CxC_'))));
            const realizedCxcInc = (tx && !isPending && tx.type === 'transfer' && String(tx.account || '').startsWith('CxC_'))
                ? round2(tx.realizedIncomeAmt || 0)
                : 0;

            let amt = 0;
            if (tx) {
                amt = isPending ? round2(tx.budgetedAmount || tx.amount || 0) : round2(tx.amount || 0);
            } else {
                const rawDataAmt = parseFloat(li.getAttribute('data-amount'));
                amt = Number.isFinite(rawDataAmt)
                    ? round2(Math.abs(rawDataAmt))
                    : (isPrivacy ? 0 : Math.abs(parseMoneyInput(li.querySelector('.history-amount')?.textContent || '0')));
            }

            let dayIso = 'pending';
            if (!isPending && tx) {
                const effDt = typeof getTxEffectiveDateObj === 'function'
                    ? getTxEffectiveDateObj(tx, currentDate)
                    : new Date(Number(tx.id) || Date.now());
                dayIso = typeof toLocalIsoDateStr === 'function'
                    ? toLocalIsoDateStr(effDt)
                    : effDt.toLocaleDateString('en-CA');
            }

            return { li, idStr, tx, isVirtual, isPending, type, amt, isAdj, isCompOnly, isCxcSale, realizedCxcInc, dayIso };
        });

        let liveBar = document.getElementById('history-live-filter-bar');
        if (!liveBar) {
            liveBar = document.createElement('div');
            liveBar.id = 'history-live-filter-bar';
            liveBar.className = 'history-live-filter-bar hidden';
            const clearModeBanner = document.getElementById('clear-mode-banner');
            if (clearModeBanner) clearModeBanner.insertAdjacentElement('beforebegin', liveBar);
            else listEl.insertAdjacentElement('beforebegin', liveBar);

            liveBar.addEventListener('click', (ev) => {
                if (!ev.target.closest('[data-reset-history-filters]')) return;
                ev.preventDefault();
                if (typeof historySearchQuery !== 'undefined') historySearchQuery = '';
                if (searchInp) searchInp.value = '';
                if (typeof selectedCalendarDay !== 'undefined') selectedCalendarDay = null;
                if (typeof activeHistoryFilter !== 'undefined' && activeHistoryFilter !== 'all') {
                    activeHistoryFilter = 'all';
                    document.querySelectorAll('.pill-btn[data-filter]').forEach(b => {
                        b.classList.toggle('active', b.getAttribute('data-filter') === 'all');
                    });
                }
                syncClearSearchBtn();
                if (typeof updateDashboard === 'function') updateDashboard();
            });
        }

        const qStr = (typeof historySearchQuery !== 'undefined' ? String(historySearchQuery || '') : '').trim();
        const filterMode = typeof activeHistoryFilter !== 'undefined' ? activeHistoryFilter : 'all';
        const calDay = (typeof selectedCalendarDay !== 'undefined' && selectedCalendarDay) ? String(selectedCalendarDay) : '';
        const tagSummaryEl = document.getElementById('history-tag-summary');
        const isPureTagSummaryVisible = Boolean(
            qStr.startsWith('#') &&
            filterMode === 'all' &&
            !calDay &&
            tagSummaryEl &&
            !tagSummaryEl.classList.contains('hidden')
        );

        if (isPureTagSummaryVisible && rowsMeta.length > 0) {
            let tInc = 0, tExp = 0, tTrf = 0, tCxc = 0;
            rowsMeta.forEach(r => {
                if (r.isAdj) return;
                if (r.isCxcSale) tCxc = round2(tCxc + r.amt);
                else if (r.realizedCxcInc > 0) {
                    tInc = round2(tInc + r.realizedCxcInc);
                    const remL = Math.max(0, round2(r.amt - r.realizedCxcInc));
                    if (remL > 0) tTrf = round2(tTrf + remL);
                }
                else if (r.type === 'income') tInc = round2(tInc + r.amt);
                else if (r.type === 'expense') tExp = round2(tExp + r.amt);
                else if (r.type === 'transfer') tTrf = round2(tTrf + r.amt);
            });
            const amtStrong = tagSummaryEl.querySelector('strong.negative, strong.positive');
            if (amtStrong && tInc === 0 && tExp === 0 && (tCxc > 0 || tTrf > 0)) {
                amtStrong.className = 'accent';
                amtStrong.textContent = tCxc > 0 ? `${formatMoney(tCxc)} (por cobrar)` : `${formatMoney(tTrf)} (transf.)`;
            }
        }

        const shouldShowLiveBar = !isPureTagSummaryVisible && Boolean(qStr || filterMode !== 'all' || calDay);
        if (!shouldShowLiveBar) {
            liveBar.classList.add('hidden');
            liveBar.innerHTML = '';
        } else {
            let sumInc = 0, sumExp = 0, sumTrf = 0, sumCxcSale = 0;
            rowsMeta.forEach(r => {
                if (r.isCompOnly || r.isAdj) return;
                if (filterMode === 'transfer') {
                    if (r.type === 'transfer') sumTrf = round2(sumTrf + r.amt);
                    return;
                }
                if (r.isCxcSale) sumCxcSale = round2(sumCxcSale + r.amt);
                else if (r.realizedCxcInc > 0) {
                    sumInc = round2(sumInc + r.realizedCxcInc);
                    const remLoan = Math.max(0, round2(r.amt - r.realizedCxcInc));
                    if (remLoan > 0) sumTrf = round2(sumTrf + remLoan);
                }
                else if (r.type === 'income') sumInc = round2(sumInc + r.amt);
                else if (r.type === 'expense') sumExp = round2(sumExp + r.amt);
                else if (r.type === 'transfer') sumTrf = round2(sumTrf + r.amt);
            });

            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            const FILTER_NAMES = { pending: 'Pendientes', income: 'Ingresos', expense: 'Gastos', transfer: 'Transferencias' };
            const ctxParts = [];
            if (filterMode !== 'all' && FILTER_NAMES[filterMode]) ctxParts.push(FILTER_NAMES[filterMode]);
            if (qStr) ctxParts.push(`"${esc(qStr.slice(0, 22))}${qStr.length > 22 ? '…' : ''}"`);
            if (calDay) {
                const [cy, cm, cd] = calDay.split('-').map(Number);
                const cDt = new Date(cy, cm - 1, cd, 12, 0, 0);
                ctxParts.push(`${cd} ${typeof getShortMonthLabel === 'function' ? getShortMonthLabel(cDt).toLowerCase() : ''}`.trim());
            }

            const countLbl = `${rowsMeta.length} mov${rowsMeta.length === 1 ? '' : 's'}`;
            const leftLabel = ctxParts.length > 0 ? `${countLbl} · ${ctxParts.join(' · ')}` : countLbl;

            let rightTotalHtml = `<strong class="privacy-sensitive">${formatMoney(0)}</strong>`;
            if (rowsMeta.length > 0) {
                if (filterMode === 'transfer' || (sumInc === 0 && sumExp === 0 && sumTrf > 0)) {
                    rightTotalHtml = `<strong class="accent privacy-sensitive">${formatMoney(sumTrf)}</strong>`;
                } else if (sumInc === 0 && sumExp === 0 && sumCxcSale > 0) {
                    rightTotalHtml = `<strong class="accent privacy-sensitive">Por cobrar ${formatCompact(sumCxcSale)}</strong>`;
                } else if (sumInc > 0 && sumExp > 0) {
                    const net = round2(sumInc - sumExp);
                    rightTotalHtml = `<strong class="${net >= 0 ? 'positive' : 'expense-tone'} privacy-sensitive">${net > 0 ? '+' : ''}${formatMoney(net)}</strong>`;
                } else if (sumInc > 0) {
                    rightTotalHtml = `<strong class="positive privacy-sensitive">+${formatMoney(sumInc)}</strong>`;
                } else if (sumExp > 0) {
                    rightTotalHtml = `<strong class="expense-tone privacy-sensitive">-${formatMoney(sumExp)}</strong>`;
                }
            }

            liveBar.innerHTML = `
                <span style="font-size:0.75rem; font-weight:700; color:var(--text-muted); min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${leftLabel}</span>
                <div style="display:inline-flex; align-items:center; gap:8px; flex-shrink:0;">
                    ${rightTotalHtml}
                    <button type="button" class="btn-icon-only" data-reset-history-filters="1" title="Quitar filtros" style="width:24px; height:24px; border-radius:50%; font-size:0.6875rem;">✕</button>
                </div>
            `;
            liveBar.classList.remove('hidden');
        }

        if (rowsMeta.length === 0) return;

        const nowReal = new Date();
        const todayIso = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(nowReal) : nowReal.toLocaleDateString('en-CA');
        const yestObj = new Date(nowReal.getFullYear(), nowReal.getMonth(), nowReal.getDate() - 1, 12, 0, 0);
        const yesterdayIso = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(yestObj) : yestObj.toLocaleDateString('en-CA');
        const currentYear = nowReal.getFullYear();

        const groups = [];
        rowsMeta.forEach(row => {
            const key = row.isPending ? 'pending' : row.dayIso;
            let grp = groups.length > 0 && groups[groups.length - 1].key === key ? groups[groups.length - 1] : null;
            if (!grp) {
                grp = { key, isPending: row.isPending, firstLi: row.li, count: 0, inc: 0, exp: 0, transf: 0, cxcSale: 0, adjCount: 0 };
                groups.push(grp);
            }
            grp.count += 1;
            if (row.isCompOnly) return;
            if (row.isAdj) { grp.adjCount += 1; return; }
            if (row.isCxcSale) grp.cxcSale = round2(grp.cxcSale + row.amt);
            else if (row.realizedCxcInc > 0) {
                grp.inc = round2(grp.inc + row.realizedCxcInc);
                const remLoan = Math.max(0, round2(row.amt - row.realizedCxcInc));
                if (remLoan > 0) grp.transf = round2(grp.transf + remLoan);
            } else if (row.type === 'income') grp.inc = round2(grp.inc + row.amt);
            else if (row.type === 'expense') grp.exp = round2(grp.exp + row.amt);
            else if (row.type === 'transfer') grp.transf = round2(grp.transf + row.amt);
        });

        const escSep = window.escapeHtml || ((s) => String(s ?? ''));
        groups.forEach((grp, idx) => {
            const sepLi = document.createElement('li');
            sepLi.className = `history-day-sep${grp.isPending ? ' is-pending-group' : ''}${idx === 0 ? ' is-first' : ''}`;
            const headingTxt = grp.isPending
                ? `Por confirmar (${grp.count})`
                : formatDayGroupHeading(grp.key, todayIso, yesterdayIso, currentYear);
            sepLi.innerHTML = `<span class="history-day-label">${escSep(headingTxt)}</span>${buildSubtotalBadgeHtml(grp)}`;
            listEl.insertBefore(sepLi, grp.firstLi);
        });
    };

    window.addEventListener('lumen:vault-locked', () => {
        const scrollEl = document.getElementById('history-bento-filter-scroll');
        if (scrollEl) scrollEl.innerHTML = '';
        document.getElementById('history-bento-filter-modal')?.classList.add('hidden');
        document.getElementById('history-bento-filters-bar')?.remove();
        document.getElementById('btn-bento-filter-tags')?.remove();
    });

    window._lumenEnhanceHistoryDOM = enhanceTransactionHistoryDOM;
    enhanceTransactionHistoryDOM();
})();

// ============================================================================
// AUTO-SCROLL A MOVIMIENTOS AL PULSAR "FILTRAR" EN ALERTAS INTELIGENTES
// ============================================================================
document.addEventListener('click', (e) => {
    const alertBtn = e.target.closest('#ios-alerts-container button, .ios-alerts-container button');
    if (!alertBtn) return;

    const btnText = (alertBtn.textContent || '').trim().toLowerCase();
    if (!btnText.includes('filtrar')) return;

    setTimeout(() => {
        const pendingPill = document.querySelector('.filter-pills-row .pill-btn[data-filter="pending"]');
        if (pendingPill && !pendingPill.classList.contains('active')) {
            pendingPill.click();
        }

        requestAnimationFrame(() => {
            const targetEl = document.getElementById('history-section-title')
                || document.querySelector('[data-widget-id="history-list"]');
            if (!targetEl) return;

            const headerH = document.querySelector('header')?.offsetHeight || 95;

            // Detectar si el scroll está en un contenedor interno o en el documento
            let scrollParent = targetEl.parentElement;
            while (scrollParent && scrollParent !== document.body && scrollParent !== document.documentElement) {
                const style = window.getComputedStyle(scrollParent);
                if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && scrollParent.scrollHeight > scrollParent.clientHeight) {
                    break;
                }
                scrollParent = scrollParent.parentElement;
            }

            if (scrollParent && scrollParent !== document.body && scrollParent !== document.documentElement) {
                const parentRect = scrollParent.getBoundingClientRect();
                const targetRect = targetEl.getBoundingClientRect();
                const offsetTop = scrollParent.scrollTop + (targetRect.top - parentRect.top) - 16;
                scrollParent.scrollTo({ top: Math.max(0, offsetTop), behavior: 'smooth' });
            } else {
                const y = targetEl.getBoundingClientRect().top + window.pageYOffset - headerH - 12;
                window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
                document.documentElement.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
                document.body.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
            }
        });
    }, 140);
}, true);

// ==========================================
// 12. HISTORIAL CON BUSCADOR INSTANTÁNEO Y CONFIRMACIÓN
// ==========================================
window.confirmPendingTx = (id, event) => {
    if (event) event.stopPropagation();
    const tx = financeData.transactions.find(t => String(t.id) === String(id));
    if (!tx) return;

    const pendingExtra = (tx.type === 'transfer' ? round2(tx.extraCharges || 0) : 0)
                + (tx.type === 'expense' ? round2(tx.surchargeAmount || 0) : 0);
            let netDefaultAmt = round2(tx.amount > 0 ? tx.amount : (tx.budgetedAmount || 0));
            if (tx.amount <= 0 && pendingExtra > 0 && netDefaultAmt > pendingExtra) {
                netDefaultAmt = round2(netDefaultAmt - pendingExtra);
            }
            const grossDefaultAmt = round2(netDefaultAmt + pendingExtra);
            const isLegacyGrossBudget = pendingExtra > 0 && tx.budgetedAmount > 0
                && Math.abs(round2(tx.budgetedAmount) - grossDefaultAmt) < 0.01;
            const netBudgetRef = (tx.budgetedAmount > 0 && !isLegacyGrossBudget)
                ? round2(tx.budgetedAmount)
                : netDefaultAmt;
            const refGrossDisplay = round2(netBudgetRef + pendingExtra);

            openQuickActionModal({
                title: 'Confirmar Movimiento',
                subtitle: tx.description,
                infoLabel: pendingExtra > 0
                    ? (tx.type === 'transfer' ? 'Total programado (con cargos):' : 'Total programado (con recargo):')
                    : 'Valor Presupuestado:',
                infoValue: pendingExtra > 0
                    ? `${formatMoney(refGrossDisplay)} (incl. ${formatCompact(pendingExtra)} cargos)`
                    : formatMoney(netBudgetRef),
                showAccountSelect: false,
                amountLabel: pendingExtra > 0 ? 'Total REAL Pagado ($)' : 'Valor REAL Pagado / Recibido ($)',
                defaultAmount: pendingExtra > 0 ? grossDefaultAmt : netDefaultAmt,
                submitLabel: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg><span>Confirmar Movimiento</span>`,
                onConfirm: (inputRealAmt) => {
                    if (inputRealAmt <= 0) { alert('Ingresa un monto mayor a $0.'); return false; }
                    if (pendingExtra > 0 && inputRealAmt <= pendingExtra) {
                        alert(`El total pagado debe ser mayor a los intereses o recargos programados (${formatMoney(pendingExtra)}).`);
                        return false;
                    }
                    const realAmt = pendingExtra > 0 ? round2(inputRealAmt - pendingExtra) : round2(inputRealAmt);
                    if (!tx.budgetedAmount || isLegacyGrossBudget) {
                        tx.budgetedAmount = netDefaultAmt;
                    }
                    tx.amount = realAmt;
                    if (tx.type === 'transfer' && tx.settlementBuckets && typeof tx.settlementBuckets === 'object') {
                        tx.settlementBuckets.principal = realAmt;
                    }
                    tx.status = 'closed';
            const effConfirmDt = typeof getTxEffectiveDateObj === 'function'
                ? getTxEffectiveDateObj(tx, new Date())
                : new Date(Number(tx.id) || Date.now());
            if (typeof window.materializePendingTxChildrenOnConfirm === 'function') {
                window.materializePendingTxChildrenOnConfirm(tx, effConfirmDt);
            } else if (tx.pendingLibranzas && typeof applyPayrollLibranzas === 'function') {
                const appliedLib = applyPayrollLibranzas(tx.monthId, tx.payrollPeriod || 'M', effConfirmDt, !!tx.isBiweeklyPayroll);
                if (appliedLib.length > 0) {
                    tx.linkedLibranzas = appliedLib.map(l => ({
                        txId: l.txId, intTxId: l.intTxId, feeTxId: l.feeTxId || null, debtId: l.debtId,
                        targetTxId: l.targetTxId, pocketId: l.pocketId,
                        pocketAmt: l.pocketAmt, quoteStep: l.quoteStep
                    }));
                }
                delete tx.pendingLibranzas;
            }

            const txAccObj = getAccountObj(tx.account);
            const accAmortMethod = (txAccObj.category === 'credit_card' && window.LumenCalc?.resolveCardAmortMethod)
                ? window.LumenCalc.resolveCardAmortMethod(txAccObj)
                : 'french';
            if (tx.type === 'transfer') {
                const toObj = getAccountObj(tx.toAccount);
                if (txAccObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(txAccObj.id, -realAmt);
                if (toObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(toObj.id, realAmt);
                if ((txAccObj.category === 'credit_card' || txAccObj.debtType === 'revolving') && (tx.isCardAdvance || (parseInt(tx.installments, 10) || 1) > 1) && typeof calculateAmortization === 'function') {
                    const inst = Math.max(1, parseInt(tx.installments, 10) || 1);
                    const rate = tx.zeroInterest ? 0 : (parseFloat(tx.rate) || 0);
                    const amort = calculateAmortization(realAmt, inst, rate, tx.rateType || 'monthly', accAmortMethod);
                    tx.monthlyQuota = amort.payment;
                    tx.totalWithInterest = amort.totalWithInterest;
                }
                if (typeof window.applyTransferAllocatedItems === 'function') {
                    window.applyTransferAllocatedItems(tx, new Date(Number(tx.id) || Date.now()));
                }
            } else if (txAccObj.category === 'pocket') {
                if (tx.type === 'income') {
                    const p = (financeData.pockets || []).find(x => String(x.id) === String(tx.account));
                    if (p) p.yields = round2((p.yields || 0) + realAmt);
                } else if (tx.type === 'expense' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(tx.account, -realAmt);
                }
            } else if (tx.type === 'expense' && (txAccObj.category === 'credit_card' || txAccObj.debtType === 'revolving') && typeof calculateAmortization === 'function') {
                const inst = Math.max(1, parseInt(tx.installments, 10) || 1);
                const rate = tx.zeroInterest ? 0 : (parseFloat(tx.rate) || 0);
                const amort = calculateAmortization(realAmt, inst, rate, tx.rateType || 'monthly', accAmortMethod);
                tx.monthlyQuota = amort.payment;
                tx.totalWithInterest = amort.totalWithInterest;
            }

            if ((tx.type === 'expense' || tx.type === 'transfer') && typeof window.ensureGmfTaxForClosedTx === 'function') {
                const grossConfirmAmt = round2(round2(tx.amount || 0) + round2(tx.extraCharges || 0) + round2(tx.surchargeAmount || 0));
                window.ensureGmfTaxForClosedTx(tx, { grossAmountOverride: grossConfirmAmt, dateObj: effConfirmDt, dateLabel: tx.date });
            }

            localStorage.setItem('myFinances', JSON.stringify(financeData));
            updateDashboard();
            return true;
        }
    });
};

window.renderTransactionHistory = (monthId, snap, projectionData) => {
    const movPage = document.getElementById('movements-page-view');
    if (movPage && movPage.classList.contains('hidden') && (typeof activeMainTab === 'undefined' || activeMainTab !== 'movements')) {
        window._pendingTxHistoryArgs = [monthId, snap, projectionData];
        return;
    }
    window._pendingTxHistoryArgs = null;
    const listEl = document.getElementById('transaction-list');
    const titleEl = document.getElementById('history-section-title');
    const countBadge = document.getElementById('history-count-badge');
    const projBox = document.getElementById('projection-summary-box');
    if (!listEl) return;

    // 1. Alimentar la franja superior de 3 columnas (Entradas · Salidas · Neto) + Modo TC y Arrastre
    const activeCardMode = (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('card_view_mode_toggle'))
        && financeData?.preferences?.cardExpenseViewMode === 'payment'
        ? 'payment'
        : 'purchase';
    const flowOpts = { cardMode: activeCardMode };
    const movIncEl = document.getElementById('mov-summary-inc');
    const movExpEl = document.getElementById('mov-summary-exp');
    const movNetEl = document.getElementById('mov-summary-net');
    if (movIncEl || movExpEl || movNetEl) {
        const baseFlow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, false, flowOpts) : { inc: 0, exp: 0, net: 0 };
        let mInc = baseFlow.inc;
        let mExp = baseFlow.exp;
        if (projectionData) {
            const sched = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, true, flowOpts) : { inc: 0, exp: 0 };
            mInc = (sched.inc > 0 || sched.exp > 0) ? sched.inc : round2(projectionData.avgIncome || 0);
            mExp = (sched.inc > 0 || sched.exp > 0) ? sched.exp : round2(projectionData.avgExpense || 0);
        }
        const mNet = round2(mInc - mExp);
        if (movIncEl) movIncEl.innerHTML = mInc > 0 ? `+${formatMoneyHtml(mInc)}` : formatMoneyHtml(0);
        if (movExpEl) movExpEl.innerHTML = mExp > 0 ? `-${formatMoneyHtml(mExp)}` : formatMoneyHtml(0);
        if (movNetEl) {
            movNetEl.innerHTML = `${mNet > 0 ? '+' : ''}${formatMoneyHtml(mNet)}`;
            movNetEl.style.color = mNet < 0 ? 'var(--sem-danger)' : 'var(--text-main)';
        }

        const carryBanner = document.getElementById('movements-carryover-banner');
        const carryOn = (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('balance_carryover'))
            && Boolean(financeData?.preferences?.carryOverBalance);
        if (carryBanner) {
            if (carryOn && typeof computeCumulativeCarryOverBefore === 'function') {
                const prevCarry = computeCumulativeCarryOverBefore(monthId, flowOpts);
                const endCarry = round2(prevCarry + mNet);
                carryBanner.classList.remove('hidden');
                carryBanner.innerHTML = `
                    <span style="color:var(--text-muted);">Arrastre previo: <b class="privacy-sensitive" style="color:var(--text-main);">${prevCarry > 0 ? '+' : ''}${formatMoneyHtml(prevCarry)}</b></span>
                    <span style="color:var(--text-muted);">Acumulado al cierre: <b class="privacy-sensitive" style="color:${endCarry < 0 ? 'var(--sem-danger)' : 'var(--sem-income)'};">${endCarry > 0 ? '+' : ''}${formatMoneyHtml(endCarry)}</b></span>
                `;
            } else {
                carryBanner.classList.add('hidden');
                carryBanner.innerHTML = '';
            }
        }
    }

    if (titleEl) {
        if (historySearchQuery) titleEl.textContent = 'Resultados de búsqueda';
        else if (typeof selectedCalendarDay !== 'undefined' && selectedCalendarDay) {
            const dObj = new Date(selectedCalendarDay + 'T12:00:00');
            titleEl.textContent = `Movimientos del ${dObj.getDate()} ${getShortMonthLabel(dObj).toLowerCase()}`;
        } else {
            titleEl.textContent = 'Historial del periodo';
        }
    }

    let filteredTxs = financeData.transactions.filter(t => !t.isDeleted && getTxMonthId(t) === monthId);

    if (typeof selectedCalendarDay !== 'undefined' && selectedCalendarDay) {
        filteredTxs = filteredTxs.filter(t => {
            const effD = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, currentDate) : new Date(t.id);
            const iso = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(effD) : effD.toLocaleDateString('en-CA');
            return iso === selectedCalendarDay;
        });
    }

    if (typeof activeHistoryFilter !== 'undefined' && activeHistoryFilter !== 'all') {
        if (activeHistoryFilter === 'pending') {
            filteredTxs = filteredTxs.filter(t => t.status === 'pending');
            const currentMonthId = getMonthId(currentDate);
            if (monthId >= currentMonthId && financeData.preferences?.showProjections !== false) {
                const salCfgProj = typeof safeJsonParse === 'function'
                    ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null)
                    : null;
                let cachedSalMonthMetrics = null;
                let cachedSalMonthStatus = null;
                const getProjSalaryStatusForMonth = (mYr, mMo) => {
                    if (!salCfgProj || !(Number(salCfgProj.basicSalary) > 0) || typeof calculateLaborMetrics !== 'function') return null;
                    if (!cachedSalMonthMetrics) {
                        cachedSalMonthMetrics = calculateLaborMetrics(salCfgProj, new Date(mYr, mMo - 1, 15, 12, 0, 0));
                        cachedSalMonthStatus = typeof getPayrollMonthStatus === 'function'
                            ? getPayrollMonthStatus(monthId, salCfgProj, cachedSalMonthMetrics)
                            : null;
                    }
                    return { metrics: cachedSalMonthMetrics, status: cachedSalMonthStatus };
                };

                financeData.subscriptions.forEach(sub => {
                    if (sub.status === 'active' && !sub.isPatrimonialOnly && sub.nextBillingDate) {
                        const subMonthId = (/^\d{4}-\d{2}-\d{2}$/.test(String(sub.nextBillingDate)) && typeof getMonthId === 'function')
                            ? getMonthId(new Date(`${sub.nextBillingDate}T12:00:00`))
                            : sub.nextBillingDate.slice(0, 7);
                        const cyc = String(sub.cycle || 'monthly').toLowerCase();
                        let matchesCycle = false;
                        if (subMonthId === monthId) {
                            matchesCycle = true;
                        } else if (subMonthId < monthId) {
                            const [sy, sm] = subMonthId.split('-').map(Number);
                            const [ty, tm] = monthId.split('-').map(Number);
                            const monthsDiff = (ty - sy) * 12 + (tm - sm);
                            if (cyc === 'monthly' || cyc === 'weekly') matchesCycle = true;
                            else if (cyc === 'bimonthly' && monthsDiff % 2 === 0) matchesCycle = true;
                            else if (cyc === 'quarterly' && monthsDiff % 3 === 0) matchesCycle = true;
                            else if (cyc === 'semiannual' && monthsDiff % 6 === 0) matchesCycle = true;
                            else if (cyc === 'annual' && monthsDiff % 12 === 0) matchesCycle = true;
                        }
                        const [mYr, mMo] = monthId.split('-').map(Number);
                        const pkSub = String(sub.payrollKind || '');
                        const isAutoSalarySub = Boolean(sub.isPayrollAuto && (pkSub === 'salary_m' || pkSub === 'salary_1q' || pkSub === 'salary_2q'));
                        let rawDueDay = parseInt(sub.nextBillingDate.split('-')[2], 10) || 1;
                        if (isAutoSalarySub && monthId > subMonthId && salCfgProj && Number(salCfgProj.basicSalary) > 0 && typeof window.getResolvedSalaryPayDays === 'function') {
                            const rPayDays = window.getResolvedSalaryPayDays(salCfgProj, mYr, mMo - 1);
                            rawDueDay = pkSub === 'salary_2q' ? (rPayDays[1] || rPayDays[0] || rawDueDay) : (rPayDays[0] || rawDueDay);
                        }
                        const clampedDay = String(Math.min(rawDueDay, new Date(mYr, mMo, 0).getDate())).padStart(2, '0');
                        const projDateIso = `${monthId}-${clampedDay}`;
                        const isExpired = typeof isRecurringExpiredAtDate === 'function' && isRecurringExpiredAtDate(sub, projDateIso);

                        if (matchesCycle && !isExpired && !(cyc !== 'weekly' && typeof isRecurringPaidInMonth === 'function' && isRecurringPaidInMonth(sub, monthId))) {
                            const isSubInc = sub.type === 'income';
                            let baseSubCop = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount || 0);
                            if (isAutoSalarySub && monthId > subMonthId) {
                                const projSal = getProjSalaryStatusForMonth(mYr, mMo);
                                if (projSal?.status?.hasSalary) {
                                    baseSubCop = Math.max(0, round2(pkSub === 'salary_1q' ? projSal.status.effNet1Q : (pkSub === 'salary_2q' ? projSal.status.effNet2Q : projSal.status.netAfterAdvances)));
                                } else if (projSal?.metrics) {
                                    baseSubCop = Math.max(0, round2(pkSub === 'salary_1q' ? projSal.metrics.net1Q : (pkSub === 'salary_2q' ? projSal.metrics.net2Q : projSal.metrics.net)));
                                }
                            }
                            const cleanCat = String(sub.category || (isSubInc ? 'Otros Ingresos' : 'Otros Gastos')).split('::')[0];
                            filteredTxs.push({
                                id: `v_sub_${sub.id}`, isVirtual: true, status: 'pending', type: isSubInc ? 'income' : 'expense',
                                account: sub.accountId || getDefaultAccountId(isSubInc),
                                category: cleanCat,
                                subcategory: sub.subcategory || 'General',
                                description: `${isSubInc ? (sub.isPayrollAuto ? '' : 'Ingreso rec.: ') : 'Recurrente: '}${sub.name}`,
                                amount: cyc === 'weekly' ? round2(baseSubCop * 4) : baseSubCop,
                                date: `${isSubInc ? 'Programado' : 'Vence'}: ${projDateIso}`
                            });
                        }
                    }
                });

                const [vY, vM] = monthId.split('-').map(Number);
                const vDaysInM = new Date(vY, vM, 0).getDate();

                financeData.customAccounts.filter(a => a.category === 'debt' && !a.payrollDeduction).forEach(d => {
                    const bal = round2(snap.bals[d.id] || 0);
                    if (bal <= 0) return;
                    if (d.paymentDay && typeof getLiabilityDueCycleState === 'function') {
                        const dueDt = new Date(vY, vM - 1, Math.min(d.paymentDay, vDaysInM), 12, 0, 0);
                        const st = getLiabilityDueCycleState(d, bal, dueDt, currentDate);
                        if (!st.isPaid && st.remainingQuota > 0) {
                            filteredTxs.push({
                                id: `v_debt_${d.id}`, isVirtual: true, status: 'pending', type: 'expense',
                                account: getDefaultAccountId(true), category: 'Cuotas / Intereses',
                                description: `Préstamo: ${stripLeadingEmoji(d.name)}`,
                                amount: st.remainingQuota,
                                date: `${d.cutoffDay ? `Corte: Día ${d.cutoffDay} - ` : ''}Pago: Día ${d.paymentDay}`
                            });
                        }
                    } else {
                        const paidThisMonth = (typeof isLiabilityCycleMarkedSettled === 'function' && isLiabilityCycleMarkedSettled(d, viewDate)) || financeData.transactions.some(t => !t.isDeleted && getTxMonthId(t) === monthId && t.toAccount === d.id && t.type === 'transfer' && t.paymentMode !== 'extraordinary' && isTxClosed(t));
                        if (!paidThisMonth) {
                            const qInfo = getDebtMonthlyQuotaBreakdown(d, bal);
                            if (qInfo.totalQuota > 0) {
                                filteredTxs.push({
                                    id: `v_debt_${d.id}`, isVirtual: true, status: 'pending', type: 'expense',
                                    account: getDefaultAccountId(true), category: 'Cuotas / Intereses',
                                    description: `Préstamo: ${stripLeadingEmoji(d.name)}`,
                                    amount: qInfo.totalQuota, date: 'Cuota del mes'
                                });
                            }
                        }
                    }
                });

                financeData.customAccounts.filter(a => a.category === 'credit_card').forEach(c => {
                    const bal = round2(snap.bals[c.id] || 0);
                    if (bal <= 0) return;
                    const pDay = Math.max(1, Math.min(31, parseInt(c.paymentDay, 10) || 30));
                    const dueDt = new Date(vY, vM - 1, Math.min(pDay, vDaysInM), 12, 0, 0);
                    const st = typeof getLiabilityDueCycleState === 'function'
                        ? getLiabilityDueCycleState(c, bal, dueDt, currentDate)
                        : { isPaid: false, remainingQuota: calculateCardMinPaymentEstimate(c, bal).totalMinPayment };
                    if (!st.isPaid && st.remainingQuota > 0) {
                        filteredTxs.push({
                            id: `v_card_${c.id}`, isVirtual: true, status: 'pending', type: 'expense',
                            account: getDefaultAccountId(true), category: 'Cuotas / Intereses',
                            description: `Tarjeta: ${stripLeadingEmoji(c.name)}`,
                            amount: st.remainingQuota,
                            date: `Corte: Día ${c.cutoffDay || '-'} - Pago: Día ${pDay}`
                        });
                    }
                });

                if (typeof evaluateAccountMgmtFeeCycle === 'function') {
                    financeData.customAccounts.filter(a => isAccountMgmtFeeEligible(a) && a.hasMgmtFee).forEach(acc => {
                        const st = evaluateAccountMgmtFeeCycle(acc, monthId, snap, currentDate);
                        if (st.enabled && st.status === 'pending' && st.amount > 0) {
                            filteredTxs.push({
                                id: `v_accmgmt_${acc.id}`, isVirtual: true, status: 'pending', type: 'expense',
                                account: acc.id, category: 'Cuotas / Intereses',
                                description: `Cuota de manejo: ${stripLeadingEmoji(acc.name)}`,
                                amount: st.amount,
                                date: `Cobro: Día ${st.day}${st.autoCharge ? ' - Auto' : ''}`
                            });
                        }
                    });
                }

                const mIdx = viewDate.getMonth();
                const vYear = viewDate.getFullYear();
                const calcNetFixedScopeRem = (catObj, subObj) => {
                    const hasActiveSubs = Array.isArray(catObj.subcategories) && catObj.subcategories.some(s => !s.isArchived);
                    const st = getCategoryBudgetStatus(catObj, subObj, mIdx, vYear);
                    const scopeLimit = (!subObj && hasActiveSubs) ? st.ownCurrentLimit : st.currentLimit;
                    if (scopeLimit <= 0) return 0;
                    let rawSpent = 0, refOff = 0;
                    financeData.transactions.forEach(t => {
                        if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || getTxMonthId(t) !== monthId || t.isAdjustment || !isTxClosed(t)) return;
                        if (t.type === 'expense' && t.category === catObj.name) {
                            const matchSub = subObj ? (t.subcategory === subObj.name) : (!hasActiveSubs || !t.subcategory || t.subcategory === 'General');
                            if (matchSub) rawSpent = round2(rawSpent + round2(t.amount));
                        } else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name) {
                            const matchRef = subObj ? (t.refundSubcategory === subObj.name) : (!hasActiveSubs || !t.refundSubcategory || t.refundSubcategory === 'General');
                            if (matchRef) refOff = round2(refOff + round2(t.amount));
                        }
                    });
                    return Math.max(0, round2(scopeLimit - Math.max(0, round2(rawSpent - refOff))));
                };

                financeData.categories.expense.forEach(cat => {
                    if (cat.isArchived) return;
                    if (cat.isFixed) {
                        const remaining = calcNetFixedScopeRem(cat, null);
                        if (remaining > 0) {
                            filteredTxs.push({
                                id: `v_budget_${cat.name}`, isVirtual: true, status: 'pending', type: 'expense',
                                account: getDefaultAccountId(false), category: cat.name,
                                description: `Presupuesto Fijo: ${cat.name}`,
                                amount: remaining, date: 'Falta por gastar'
                            });
                        }
                    }
                    if (cat.subcategories) {
                        cat.subcategories.forEach(sub => {
                            if (!sub.isArchived && sub.isFixed) {
                                const remaining = calcNetFixedScopeRem(cat, sub);
                                if (remaining > 0) {
                                    filteredTxs.push({
                                        id: `v_budget_${cat.name}::${sub.name}`, isVirtual: true, status: 'pending', type: 'expense',
                                        account: getDefaultAccountId(false), category: cat.name, subcategory: sub.name,
                                        description: `Fijo: ${sub.name}`,
                                        amount: remaining, date: 'Falta por gastar'
                                    });
                                }
                            }
                        });
                    }
                });
            }
        }
        else if (activeHistoryFilter === 'income') {
            filteredTxs = filteredTxs.filter(t => t.type === 'income' || (t.type === 'transfer' && round2(t.realizedIncomeAmt || 0) > 0));
        }
        else {
            filteredTxs = filteredTxs.filter(t => t.type === activeHistoryFilter);
        }
    }

    if (historySearchQuery) {
        const q = historySearchQuery.toLowerCase();
        const cleanTagQuery = q.startsWith('#') ? q.slice(1) : q;
        filteredTxs = filteredTxs.filter(t => {
            const acc = getAccountObj(t.account).name.toLowerCase();
            const toAcc = t.toAccount ? getAccountObj(t.toAccount).name.toLowerCase() : '';
            const cat = (t.category || t.realizedCategory || '').toLowerCase();
            const desc = (t.description || '').toLowerCase();
            const merch = (t.merchant || '').toLowerCase();
            const tagsArr = Array.isArray(t.tags) ? t.tags.map(tg => tg.toLowerCase()) : [];
            const matchesTag = q.startsWith('#')
                ? tagsArr.some(tg => tg === cleanTagQuery || tg.includes(cleanTagQuery))
                : tagsArr.some(tg => tg.includes(cleanTagQuery));
            return desc.includes(q) || merch.includes(q) || cat.includes(q) || acc.includes(q) || toAcc.includes(q) || matchesTag;
        });
    }

    if (window.LumenHistoryAmountFilter?.isActive?.()) {
        filteredTxs = window.LumenHistoryAmountFilter.applyToTransactions(filteredTxs);
    }
    if (window.LumenHousehold?.isScopeFilterActive?.()) {
        filteredTxs = window.LumenHousehold.applyScopeFilterToTransactions(filteredTxs);
    }
    if (typeof renderHistoryTagsUI === 'function') {
        renderHistoryTagsUI(monthId, filteredTxs);
    }

    filteredTxs.sort((a, b) => {
        if ((a.status === 'pending') !== (b.status === 'pending')) return a.status === 'pending' ? -1 : 1;
        const aNum = Number(a.id), bNum = Number(b.id);
        if (Number.isFinite(aNum) && Number.isFinite(bNum)) return bNum - aNum;
        if (Number.isFinite(aNum) !== Number.isFinite(bNum)) return Number.isFinite(bNum) ? 1 : -1;
        return String(b.id).localeCompare(String(a.id));
    });

    if (countBadge) {
        countBadge.textContent = String(filteredTxs.length);
    }

    listEl.innerHTML = '';

    if (projBox) {
        const pendingTxs = financeData.transactions.filter(t => !t.isDeleted && getTxMonthId(t) === monthId && t.status === 'pending');
        if (projectionData) {
            projBox.classList.remove('hidden');
            const deltaLiq = round2(projectionData.projectedLiquidity - projectionData.currentLiquidity);
            projBox.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <strong style="color:var(--accent); font-size:0.8438rem; display:inline-flex; align-items:center; gap:6px;">${renderIcon('trending-up', 15)} Proyección Realista Híbrida</strong>
                    <span class="widget-badge">+${projectionData.monthsDiff}m</span>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-muted); margin-bottom:4px;">
                    <span>Flujo neto estimado:</span>
                    <b class="privacy-sensitive" style="color:${projectionData.avgCashFlow < 0 ? 'var(--sem-danger)' : 'var(--sem-income)'};">${projectionData.avgCashFlow > 0 ? '+' : ''}${formatMoney(projectionData.avgCashFlow)}/mes</b>
                </div>
                <div style="display:flex; justify-content:space-between; font-size:0.8125rem; padding-top:6px; border-top:1px solid var(--border-color);">
                    <span style="color:var(--text-main); font-weight:700;">Liquidez proyectada:</span>
                    <strong class="privacy-sensitive" style="color:${projectionData.projectedLiquidity < 0 ? 'var(--sem-danger)' : 'var(--text-main)'};">${formatMoney(projectionData.projectedLiquidity)}</strong>
                </div>
                <details class="changelog-accordion" style="margin-top:10px; margin-bottom:0;">
                    <summary><span style="display:inline-flex; align-items:center; gap:6px; font-size:0.7188rem; color:var(--accent);">${renderIcon('calculator', 14)} Ver desglose proyectado</span><span>▾</span></summary>
                    <div style="margin-top:8px; font-size:0.6875rem; color:var(--text-muted); display:flex; flex-direction:column; gap:4px;">
                        <div style="display:flex; justify-content:space-between;"><span>Prom. ingresos:</span><b class="positive privacy-sensitive">${formatMoney(projectionData.avgIncome)}</b></div>
                        <div style="display:flex; justify-content:space-between;"><span>Prom. salidas:</span><b class="expense-tone privacy-sensitive">-${formatMoney(projectionData.avgExpense)}</b></div>
                        <div style="display:flex; justify-content:space-between;"><span>Acumulado (${projectionData.monthsDiff}m):</span><b class="privacy-sensitive">${deltaLiq > 0 ? '+' : ''}${formatMoney(deltaLiq)}</b></div>
                    </div>
                </details>
            `;
        } else if (pendingTxs.length > 0 && !historySearchQuery && (typeof activeHistoryFilter === 'undefined' || activeHistoryFilter === 'all' || activeHistoryFilter === 'pending')) {
            const flow = getMonthlyFlow(monthId, false);
            const projFlow = getMonthlyFlow(monthId, true);
            projBox.classList.remove('hidden');
            projBox.innerHTML = `
                <div style="display:flex; justify-content:space-between; font-size:0.75rem;"><span>Balance realizado:</span><b class="privacy-sensitive ${flow.net >= 0 ? 'positive' : 'negative'}">${formatMoney(flow.net)}</b></div>
                <div style="display:flex; justify-content:space-between; font-size:0.75rem; margin-top:4px;"><span>Si confirmas pendientes:</span><b class="privacy-sensitive ${projFlow.net >= 0 ? 'positive' : 'negative'}">${formatMoney(projFlow.net)}</b></div>
            `;
        } else {
            projBox.classList.add('hidden');
        }
    }

    if (filteredTxs.length === 0) {
        listEl.innerHTML = `<li class="card extra-widget-empty" style="list-style:none;">${historySearchQuery ? 'No se encontraron coincidencias.' : 'No hay movimientos registrados en este periodo.'}</li>`;
        ensureBatchSelectToggleBtn();
        syncBatchActionsToolbar();
        return;
    }

    const escTx = window.escapeHtml || ((s) => String(s ?? ''));
    const escTxAttr = window.escapeAttr || escTx;
    let listHtml = '';

    const defaultAccStarHtml = '<span class="history-default-star" title="Cuenta predeterminada" aria-label="Cuenta predeterminada"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>';
    const manageChevronSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>';

    filteredTxs.forEach(t => {
        const isPending = t.status === 'pending';
        const accObj = getAccountObj(t.account);
        const destAccObj = t.toAccount ? getAccountObj(t.toAccount) : null;
        const cleanOriginName = escTx(stripLeadingEmoji(accObj.name)) + (accObj.isDefault && t.type !== 'transfer' ? defaultAccStarHtml : '');
        const cleanDestName = destAccObj ? escTx(stripLeadingEmoji(destAccObj.name)) : '';

        const isCreditSale = typeof isCreditSaleTx === 'function'
            ? isCreditSaleTx(t)
            : (t.type === 'income' && !t.isAdjustment && String(t.account || '').startsWith('CxC_'));
        const isCxcOriginTransfer = t.type === 'transfer' && String(t.account || '').startsWith('CxC_');
        const realizedInc = isCxcOriginTransfer ? round2(t.realizedIncomeAmt || 0) : 0;
        const isWriteOff = Boolean(t.isCxcWriteOff);
        const isLibranzaPay = typeof window.isPayrollLibranzaPaymentTx === 'function'
            ? window.isPayrollLibranzaPaymentTx(t)
            : (t.type === 'income' && t.isAdjustment && /^Pago\s+(Cuota\s+)?Libranza\b/i.test(stripLeadingEmoji(t.description || '').trim()));
        const isPayrollSav = typeof window.isPayrollSavingsDepositTx === 'function'
            ? window.isPayrollSavingsDepositTx(t)
            : (t.type === 'income' && t.isAdjustment && /^Ahorro\s+N[óo]mina:/i.test(stripLeadingEmoji(t.description || '').trim()));

        let sign = '';
        let amountClass = '';
        let accInfo = cleanOriginName;

        if (isCreditSale || isLibranzaPay || isPayrollSav) {
            amountClass = 'accent';
        } else if (isWriteOff) {
            amountClass = '';
        } else if (isCxcOriginTransfer && realizedInc > 0) {
            sign = '+';
            amountClass = 'positive';
            accInfo = `${escTx(stripLeadingEmoji(accObj.name))} → ${cleanDestName}`;
        } else if (t.type === 'income') {
            sign = '+';
            amountClass = 'positive';
        } else if (t.type === 'expense') {
            sign = '-';
            amountClass = 'expense-tone';
        } else {
            amountClass = 'accent';
            accInfo = `${escTx(stripLeadingEmoji(accObj.name))} → ${cleanDestName}`;
        }

        let categoryRoute = '';
        if (isWriteOff) {
            categoryRoute = 'Condonación';
        } else if (isLibranzaPay) {
            categoryRoute = 'Libranza · Nómina';
        } else if (isPayrollSav) {
            categoryRoute = 'Ahorro · Nómina';
        } else if (t.type !== 'transfer') {
            categoryRoute = t.subcategory && t.subcategory !== 'General'
                ? `${escTx(cleanCatName(t.category))} › ${escTx(cleanCatName(t.subcategory))}`
                : escTx(cleanCatName(t.category || 'General'));
        } else if (isCxcOriginTransfer && destAccObj && isLiabilityCategory(destAccObj.category)) {
            categoryRoute = 'Pago directo de tercero';
        } else if (t.type === 'transfer' && typeof isBridgeCreditTx === 'function' && isBridgeCreditTx(t)) {
            categoryRoute = 'Cupo prestado';
        } else if (isCxcOriginTransfer && realizedInc > 0) {
            const realCatLbl = escTx(cleanCatName(t.realizedCategory || 'Otros Ingresos'));
            categoryRoute = `Cobro · ${realCatLbl}`;
        } else if (isCxcOriginTransfer) {
            categoryRoute = 'Cobro a favor';
        } else {
            categoryRoute = 'Transferencia';
        }

        // Resolver icono vectorial + color mate personalizable de categoría o cuenta
        let iconKey = 'receipt';
        let entityRef = null;
        let fallbackKey = categoryRoute;
        if (t.type === 'transfer') {
            iconKey = 'transfer';
            entityRef = destAccObj || accObj;
            fallbackKey = stripLeadingEmoji((destAccObj || accObj)?.name || 'Transferencia');
        } else if (isLibranzaPay || isPayrollSav) {
            iconKey = 'transfer';
            entityRef = accObj;
            fallbackKey = stripLeadingEmoji(accObj?.name || 'Libranza');
        } else {
            const catList = financeData.categories?.[t.type] || [];
            const catObj = catList.find(c => c && c.name === t.category) || null;
            entityRef = catObj;
            iconKey = catObj?.icon || (typeof inferCategoryIcon === 'function' ? inferCategoryIcon(t.category || '', t.type) : (t.type === 'income' ? 'trending-up' : 'shopping-bag'));
            fallbackKey = cleanCatName(t.category || '') || 'General';
        }

        const metaChips = [];
        if (isPending) {
            const pendDateSuffix = t.date ? ` · ${escTx(t.date)}` : '';
            metaChips.push(`<span class="history-meta-chip is-pending">${renderIcon('clock', 12)}<span>Pendiente${pendDateSuffix}</span></span>`);
        }
        if (typeof isBridgeCreditTx === 'function' && isBridgeCreditTx(t)) {
            const bInst = Math.max(1, parseInt(t.installments, 10) || 1);
            const bPaid = Math.min(bInst, Math.max(0, parseInt(t.paidInstallments, 10) || 0));
            const qBadge = t.installments !== undefined ? `Cuotas: ${bPaid}/${bInst} · ` : '';
            const mBadge = (t.cxcRepaymentMode || 'direct_to_lender') === 'direct_to_lender' ? 'Paga directo' : 'Me transfiere';
            const wBadge = t.cxcWaiveInterest ? ' · Solo capital' : '';
            metaChips.push(`<span class="history-meta-chip is-positive">${renderIcon('card', 12)}<span>${qBadge}${mBadge}${wBadge}</span></span>`);
        } else if (isCreditSale) {
            metaChips.push(`<span class="history-meta-chip is-accent">${renderIcon('users', 12)}<span>Venta por cobrar</span></span>`);
        } else if (isCxcOriginTransfer && destAccObj && isLiabilityCategory(destAccObj.category)) {
            const intPaid = round2(t.thirdPartyInterestAssumed || 0);
            metaChips.push(`<span class="history-meta-chip is-positive">${renderIcon('check', 12)}<span>$ 0 salida de tus bancos${intPaid > 0 ? ` · +${formatMoney(intPaid)} interés cubierto` : ''}</span></span>`);
        } else if (isCxcOriginTransfer && realizedInc > 0) {
            metaChips.push(`<span class="history-meta-chip is-positive">${renderIcon('check', 12)}<span>Ingreso realizado: ${formatMoney(realizedInc)}</span></span>`);
        } else if (isWriteOff) {
            metaChips.push(`<span class="history-meta-chip">${renderIcon('archive', 12)}<span>Saldo condonado</span></span>`);
        }

        if (!t.isAdjustment && t.budgetedAmount && t.budgetedAmount > 0 && t.type !== 'transfer') {
            const variance = calculateBudgetVariance(t.type, t.amount, t.budgetedAmount);
            if (variance.hasBudget) {
                const signDiff = variance.diff > 0 ? '+' : '';
                const signPct = variance.pct > 0 ? '+' : '';
                const toneVar = variance.isFavorable ? 'is-positive' : 'is-negative';
                metaChips.push(`<span class="history-meta-chip ${toneVar} privacy-sensitive">Ptto: ${formatMoney(t.budgetedAmount)} · Dif: ${signDiff}${formatMoney(variance.diff)} (${signPct}${String(variance.pct).replace('.', ',')}%)</span>`);
            }
        }

        const instCount = parseInt(t.installments, 10) || 1;
        if (instCount > 1 && (t.type === 'expense' || t.isCardAdvance) && !t.isBridgeCredit) {
            const extraTag = t.wasClosedByExtra
                ? ` · <span class="positive">Saldada</span>`
                : (t.extraPrincipalPaid > 0 ? ` · <span class="accent privacy-sensitive">Abono extra: ${formatCompact(t.extraPrincipalPaid)}</span>` : '');
            metaChips.push(`<span class="history-meta-chip">${renderIcon('card', 12)}<span>Cuotas: ${t.paidInstallments || 0}/${instCount}${extraTag}</span></span>`);
        }

        const cleanMerch = t.merchant
            ? (typeof sanitizeMerchantName === 'function' ? sanitizeMerchantName(t.merchant) : String(t.merchant).trim())
            : '';
        if (cleanMerch) {
            metaChips.unshift(
                `<span class="history-meta-chip"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg><span>${escTx(cleanMerch)}</span></span>`
            );
        }

        if (t.originalCurrency && t.originalCurrency !== 'COP' && Number(t.exchangeRateApplied) > 0) {
            const fxLabel = Number(t.originalAmount) > 0
                ? `${formatNumberInput(t.originalAmount, 2)} ${t.originalCurrency} @ ${formatNumberInput(t.exchangeRateApplied)}`
                : `${t.originalCurrency} @ ${formatNumberInput(t.exchangeRateApplied)}`;
            metaChips.push(`<span class="history-meta-chip">${escTx(fxLabel)}</span>`);
        }

        if (t.type === 'income' && t.deferToNextCycle && /^\d{4}-\d{2}$/.test(String(t.budgetMonthId || ''))) {
            const [dy, dm] = String(t.budgetMonthId).split('-').map(Number);
            const dLbl = (dy && dm)
                ? `${new Date(dy, dm - 1, 1).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')} ${dy}`
                : t.budgetMonthId;
            metaChips.push(`<span class="history-meta-chip is-accent">→ Flujo ${escTx(dLbl)}</span>`);
        }

        if (t.attachmentId && !window.LUMEN_IS_WEB_DEMO) {
            const attArgs = escTxAttr(JSON.stringify([String(t.attachmentId), String(t.id)]));
            metaChips.push(
                `<button type="button" class="history-meta-chip is-accent" data-lumen-cmd="openTxReceiptViewer" data-lumen-args="${attArgs}" style="background:none; border:none; padding:0; cursor:pointer;" title="Ver comprobante adjunto"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg><span>Recibo</span></button>`
            );
        }

        const metaStripHtml = metaChips.length > 0
            ? `<div class="history-meta-strip">${metaChips.join('')}</div>`
            : '';

        const tagsHtml = (Array.isArray(t.tags) && t.tags.length > 0)
            ? `<div class="tx-tags-row">${t.tags.map(tg => `<span class="tx-tag-pill" data-filter-tag="${escTxAttr(tg)}">#${escTx(tg)}</span>`).join('')}</div>`
            : '';

        const escBatchId = escTxAttr(t.id);
        const baseAmt = isPending ? round2(t.budgetedAmount || t.amount) : round2(t.amount);
        const confirmBtnContent = t.isVirtual
            ? `<span>Gestionar</span>${manageChevronSvg}`
            : `${renderIcon('check', 12)}<span>Confirmar</span>`;
        const footerHtml = isPending
            ? `<div class="history-pending-footer">${tagsHtml}<button type="button" class="mini-action-btn btn-confirm-pending" data-action="confirm-tx" data-id="${escBatchId}">${confirmBtnContent}</button></div>`
            : tagsHtml;

        const isSelectedInBatch = isBatchSelectMode && selectedBatchIds.has(String(t.id));
        let itemHighlightStyle = '';
        if (t.isCleared) {
            itemHighlightStyle = 'background-color:var(--sem-income-soft); border-color:var(--sem-income);';
        } else if (isSelectedInBatch) {
            itemHighlightStyle = 'background-color:var(--accent-soft); border-color:var(--accent);';
        }

        const showBatchBox = isBatchSelectMode && !isClearModeActive;
        const checkboxHtml = showBatchBox
            ? `<input type="checkbox" class="tx-batch-check" value="${escBatchId}" ${isSelectedInBatch ? 'checked' : ''} style="width:18px; height:18px; accent-color:var(--accent); cursor:pointer; flex-shrink:0;">`
            : '';

        const mateIconHtml = window.LumenUI?.buildEntityIconBoxHtml
            ? window.LumenUI.buildEntityIconBoxHtml({ iconName: iconKey, entity: entityRef, fallbackKey, iconSize: 18 })
            : `<span class="entity-icon-box">${t.type === 'transfer' ? renderIcon('transfer', 16) : getCategoryIcon(t.category, t.type)}</span>`;

        const baseTitleTxt = stripLeadingEmoji(t.description || cleanCatName(t.category || '') || 'Movimiento');
        const rawTitle = escTx(typeof window.maskInlineCurrency === 'function' ? window.maskInlineCurrency(baseTitleTxt) : baseTitleTxt);

        listHtml += `
        <li class="history-item ${isPending ? 'pending-item' : ''}" data-action="edit-tx" data-id="${escBatchId}" data-amount="${baseAmt}" data-tx-type="${escTxAttr(t.type || 'expense')}" style="${itemHighlightStyle}">
            ${checkboxHtml}
            ${mateIconHtml}
            <div class="history-info">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                    <strong>${rawTitle}</strong>
                    <span class="history-amount ${amountClass} privacy-sensitive">${sign}${formatMoneyHtml(baseAmt)}</span>
                </div>
                <small>${(t.isAdjustment && !isLibranzaPay && !isPayrollSav && !t.isCesantiasFundDeposit && !t.isDebtRestructure && !t.isInternalNovation && !t.isCxcWriteOff) ? 'Ajuste de saldo · ' : (categoryRoute ? `${categoryRoute} · ` : '')}${accInfo}</small>
                ${metaStripHtml}
                ${footerHtml}
            </div>
        </li>`;
    });

    listEl.innerHTML = listHtml;

    const clearBanner = document.getElementById('clear-mode-banner');
    if (clearBanner && typeof isClearModeActive !== 'undefined' && isClearModeActive) {
        const clearedCount = filteredTxs.filter(t => t.isCleared).length;
        document.getElementById('clear-mode-count').textContent = `${clearedCount} / ${filteredTxs.length}`;
    }

    ensureBatchSelectToggleBtn();
    syncBatchActionsToolbar();
    queueMicrotask(() => window._syncMovementsPeriodViews?.(monthId, filteredTxs));
};

// ============================================================
// FASE 3: VISTAS TEMPORALES DE MOVIMIENTOS (DIARIO · CALENDARIO · SEMANAL · MENSUAL · TOTAL)
// ============================================================
(() => {
    let activeCalSelectedIso = '';

    const resolveActivePeriodView = () => {
        const raw = financeData?.preferences?.defaultMovementsView || 'daily';
        const valid = ['daily', 'calendar', 'weekly', 'monthly', 'total'].includes(raw) ? raw : 'daily';
        if ((valid === 'calendar' || valid === 'total') && typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('calendar_basic')) {
            return 'daily';
        }
        return valid;
    };

    const resolveCardMode = () => (
        (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('card_view_mode_toggle'))
        && financeData?.preferences?.cardExpenseViewMode === 'payment'
            ? 'payment'
            : 'purchase'
    );

    window.setMovementsPeriodView = (viewKey) => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const clean = ['daily', 'calendar', 'weekly', 'monthly', 'total'].includes(viewKey) ? viewKey : 'daily';
        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.defaultMovementsView = clean;
        if (clean !== 'daily' && typeof selectedCalendarDay !== 'undefined' && selectedCalendarDay) {
            selectedCalendarDay = null;
        }
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
    };

    window.toggleCardExpenseViewMode = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        if (!financeData.preferences) financeData.preferences = {};
        const next = financeData.preferences.cardExpenseViewMode === 'payment' ? 'purchase' : 'payment';
        financeData.preferences.cardExpenseViewMode = next;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
        window.showLumenToast?.(
            next === 'payment'
                ? 'Modo TC Caja: cuenta pagos a tarjetas en vez de compras individuales'
                : 'Modo TC Consumo: cuenta cada compra con tarjeta en su fecha',
            'info'
        );
    };

    window.toggleCarryOverBalance = () => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        if (!financeData.preferences) financeData.preferences = {};
        financeData.preferences.carryOverBalance = !financeData.preferences.carryOverBalance;
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        updateDashboard();
    };

    const evalTxFlowContribution = (t, cardMode) => {
        if (!t || t.isDeleted || t.isAdjustment || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion')) {
            return { inc: 0, exp: 0 };
        }
        if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) {
            return { inc: 0, exp: 0 };
        }
        const amt = t.status === 'pending' ? round2(t.budgetedAmount || t.amount || 0) : round2(t.amount || 0);
        if (t.type === 'income') {
            if ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_')) return { inc: 0, exp: 0 };
            if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) return { inc: 0, exp: -amt };
            return { inc: amt, exp: 0 };
        }
        if (t.type === 'expense') {
            if (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_')) return { inc: 0, exp: 0 };
            if (cardMode === 'payment' && getAccountObj(t.account)?.category === 'credit_card') return { inc: 0, exp: 0 };
            return { inc: 0, exp: amt };
        }
        if (t.type === 'transfer') {
            let inc = round2(t.realizedIncomeAmt || 0);
            let exp = 0;
            if (typeof isTransferCountedAsFlowExpense === 'function' && isTransferCountedAsFlowExpense(t)) {
                exp = amt;
            } else if (typeof isTransferCountedAsFlowIncome === 'function' && isTransferCountedAsFlowIncome(t)) {
                inc = round2(inc + amt);
            } else if (cardMode === 'payment' && t.toAccount) {
                const toObj = getAccountObj(t.toAccount);
                const fromObj = getAccountObj(t.account);
                if (toObj?.category === 'credit_card' && fromObj?.category === 'asset') {
                    exp = round2(amt + round2(t.extraCharges || 0));
                }
            }
            return { inc, exp };
        }
        return { inc: 0, exp: 0 };
    };

    const getTxIsoDate = (t) => {
        const dt = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, currentDate) : new Date(Number(t.id) || Date.now());
        return typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(dt) : dt.toLocaleDateString('en-CA');
    };

    const bindAltContainerDelegation = (altBox) => {
        if (!altBox || altBox.dataset.movAltBound === '1') return;
        altBox.dataset.movAltBound = '1';
        altBox.addEventListener('click', (ev) => {
            const clearDayBtn = ev.target.closest('[data-mov-clear-day]');
            if (clearDayBtn) {
                if (typeof selectedCalendarDay !== 'undefined') selectedCalendarDay = null;
                updateDashboard();
                return;
            }
            const calCell = ev.target.closest('[data-mov-cal-iso]');
            if (calCell) {
                activeCalSelectedIso = calCell.getAttribute('data-mov-cal-iso') || '';
                window._syncMovementsPeriodViews?.(getMonthId(viewDate));
                return;
            }
            const addOnDayBtn = ev.target.closest('[data-mov-add-on-iso]');
            if (addOnDayBtn) {
                const iso = addOnDayBtn.getAttribute('data-mov-add-on-iso') || '';
                if (iso && typeof selectedCalendarDay !== 'undefined') selectedCalendarDay = iso;
                const defType = ['expense', 'income', 'transfer'].includes(financeData?.preferences?.fabDefaultType)
                    ? financeData.preferences.fabDefaultType
                    : 'expense';
                if (typeof openOmniModal === 'function') openOmniModal({ type: defType });
                return;
            }
            const jumpMonthBtn = ev.target.closest('[data-mov-jump-month]');
            if (jumpMonthBtn) {
                const mStr = jumpMonthBtn.getAttribute('data-mov-jump-month') || '';
                const [jy, jm] = mStr.split('-').map(Number);
                if (jy && jm) {
                    viewDate = new Date(jy, jm - 1, 1);
                    if (!financeData.preferences) financeData.preferences = {};
                    financeData.preferences.defaultMovementsView = 'daily';
                    localStorage.setItem('myFinances', JSON.stringify(financeData));
                    updateDashboard();
                }
            }
        });
    };

    const renderCalendarPeriodView = (altBox, monthId, monthTxs, cardMode) => {
        const [y, m] = String(monthId).split('-').map(Number);
        if (!y || !m) return;
        const startSunday = financeData?.preferences?.weekStartDay === 'sunday';
        const weekHeaders = startSunday
            ? ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
            : ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

        const firstDay = new Date(y, m - 1, 1);
        const daysInMonth = new Date(y, m, 0).getDate();
        const rawDow = firstDay.getDay();
        const leadBlanks = startSunday ? rawDow : ((rawDow + 6) % 7);

        const byIso = new Map();
        monthTxs.forEach((t) => {
            if (!isTxClosed(t) && !financeData?.preferences?.showProjections) return;
            const iso = getTxIsoDate(t);
            if (!byIso.has(iso)) byIso.set(iso, { inc: 0, exp: 0, txs: [] });
            const bucket = byIso.get(iso);
            const fl = evalTxFlowContribution(t, cardMode);
            bucket.inc = round2(bucket.inc + fl.inc);
            bucket.exp = Math.max(0, round2(bucket.exp + fl.exp));
            bucket.txs.push(t);
        });

        const todayIso = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(currentDate) : currentDate.toLocaleDateString('en-CA');
        const defaultIso = activeCalSelectedIso && activeCalSelectedIso.startsWith(`${monthId}-`)
            ? activeCalSelectedIso
            : (todayIso.startsWith(`${monthId}-`) ? todayIso : `${monthId}-01`);
        activeCalSelectedIso = defaultIso;

        const cells = [];
        for (let b = 0; b < leadBlanks; b++) {
            cells.push('<div style="min-height:48px;"></div>');
        }
        for (let d = 1; d <= daysInMonth; d++) {
            const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const b = byIso.get(iso);
            const isSel = iso === activeCalSelectedIso;
            const isToday = iso === todayIso;
            const borderCss = isSel
                ? 'border:1.5px solid var(--accent); background:var(--accent-soft);'
                : (isToday ? 'border:1px solid var(--accent-border); background:var(--surface-subtle);' : 'border:1px solid var(--border-color); background:var(--card-bg);');
            cells.push(`
                <button type="button" data-mov-cal-iso="${iso}" style="appearance:none; -webkit-appearance:none; min-height:52px; padding:4px 3px; border-radius:11px; ${borderCss} display:flex; flex-direction:column; align-items:center; justify-content:flex-start; gap:1px; cursor:pointer; overflow:hidden;">
                    <span style="font-size:0.7188rem; font-weight:${isSel || isToday ? '800' : '700'}; color:${isSel ? 'var(--accent)' : 'var(--text-main)'};">${d}</span>
                    ${b && b.inc > 0 ? `<span class="privacy-sensitive" style="font-size:0.5625rem; font-weight:800; color:var(--sem-income); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">+${formatCompact(b.inc)}</span>` : ''}
                    ${b && b.exp > 0 ? `<span class="privacy-sensitive" style="font-size:0.5625rem; font-weight:800; color:var(--sem-danger); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">-${formatCompact(b.exp)}</span>` : ''}
                </button>
            `);
        }

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const selBucket = byIso.get(activeCalSelectedIso) || { inc: 0, exp: 0, txs: [] };
        const [, sm, sd] = activeCalSelectedIso.split('-').map(Number);
        const selDt = new Date(y, (sm || 1) - 1, sd || 1, 12, 0, 0);
        const selHeading = selDt.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'short' });

        const dayRowsHtml = selBucket.txs.length === 0
            ? '<small style="display:block; color:var(--text-muted); padding:8px 0;">Sin movimientos registrados en este día.</small>'
            : selBucket.txs.map((t) => {
                const amt = t.status === 'pending' ? round2(t.budgetedAmount || t.amount) : round2(t.amount);
                const sign = t.type === 'income' ? '+' : (t.type === 'expense' ? '-' : '⇄ ');
                const cls = t.type === 'income' ? 'positive' : (t.type === 'expense' ? 'negative' : 'accent');
                const editArg = escA(JSON.stringify([t.id]));
                const title = esc(stripLeadingEmoji(t.description || cleanCatName(t.category || '') || 'Movimiento'));
                const accLbl = esc(stripLeadingEmoji(getAccountObj(t.account)?.name || ''));
                return `
                    <div data-lumen-cmd="openEditModal" data-lumen-args="${editArg}" style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:8px 0; border-top:1px dashed var(--border-color); cursor:pointer;">
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.8125rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${title}</strong>
                            <small style="font-size:0.6875rem; color:var(--text-muted);">${accLbl}${t.merchant ? ` · ${esc(t.merchant)}` : ''}${t.status === 'pending' ? ' · Pendiente' : ''}</small>
                        </div>
                        <strong class="${cls} privacy-sensitive" style="font-size:0.8125rem; font-weight:800; flex-shrink:0;">${sign}${formatMoneyHtml(amt)}</strong>
                    </div>
                `;
            }).join('');

        altBox.innerHTML = `
            <div class="glass-sub-box" style="margin:0; padding:12px;">
                <div style="display:grid; grid-template-columns:repeat(7, minmax(0, 1fr)); gap:4px; text-align:center; margin-bottom:6px;">
                    ${weekHeaders.map((h) => `<span style="font-size:0.625rem; font-weight:800; color:var(--text-muted); text-transform:uppercase;">${h}</span>`).join('')}
                </div>
                <div style="display:grid; grid-template-columns:repeat(7, minmax(0, 1fr)); gap:4px;">
                    ${cells.join('')}
                </div>
            </div>
            <div class="glass-sub-box" style="margin:0; padding:12px 14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                    <strong style="font-size:0.8438rem; color:var(--text-main); text-transform:capitalize;">${esc(selHeading)}</strong>
                    <button type="button" class="mini-action-btn" data-mov-add-on-iso="${escA(activeCalSelectedIso)}" style="padding:4px 10px; font-size:0.6875rem; color:var(--accent); font-weight:800;">+ Registrar aquí</button>
                </div>
                ${dayRowsHtml}
            </div>
        `;
    };

    const renderWeeklyPeriodView = (altBox, monthId, monthTxs, cardMode) => {
        const [y, m] = String(monthId).split('-').map(Number);
        const daysInMonth = new Date(y, m, 0).getDate() || 30;
        const startSunday = financeData?.preferences?.weekStartDay === 'sunday';
        const monShort = new Date(y, m - 1, 1).toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');

        const weeks = [];
        let curStart = 1;
        while (curStart <= daysInMonth) {
            const dt = new Date(y, m - 1, curStart);
            const dow = dt.getDay();
            const daysUntilEnd = startSunday ? (6 - dow) : ((7 - ((dow + 6) % 7) - 1));
            const curEnd = Math.min(daysInMonth, curStart + daysUntilEnd);
            weeks.push({ startDay: curStart, endDay: curEnd, inc: 0, exp: 0, txs: [] });
            curStart = curEnd + 1;
        }

        monthTxs.forEach((t) => {
            if (!isTxClosed(t)) return;
            const iso = getTxIsoDate(t);
            const dayNum = parseInt(iso.split('-')[2], 10) || 1;
            const wk = weeks.find((w) => dayNum >= w.startDay && dayNum <= w.endDay) || weeks[weeks.length - 1];
            if (!wk) return;
            const fl = evalTxFlowContribution(t, cardMode);
            wk.inc = round2(wk.inc + fl.inc);
            wk.exp = Math.max(0, round2(wk.exp + fl.exp));
            wk.txs.push(t);
        });

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;

        altBox.innerHTML = weeks.map((wk, idx) => {
            const net = round2(wk.inc - wk.exp);
            const rangeLbl = wk.startDay === wk.endDay
                ? `${wk.startDay} ${monShort}`
                : `${wk.startDay}–${wk.endDay} ${monShort}`;
            const rows = wk.txs.map((t) => {
                const amt = round2(t.amount);
                const sign = t.type === 'income' ? '+' : (t.type === 'expense' ? '-' : '⇄ ');
                const cls = t.type === 'income' ? 'positive' : (t.type === 'expense' ? 'negative' : 'accent');
                const editArg = escA(JSON.stringify([t.id]));
                return `
                    <div data-lumen-cmd="openEditModal" data-lumen-args="${editArg}" style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:6px 0; border-top:1px dashed var(--border-color); font-size:0.75rem; cursor:pointer;">
                        <span style="min-width:0; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--text-main); font-weight:600;">${esc(stripLeadingEmoji(t.description || 'Movimiento'))}</span>
                        <strong class="${cls} privacy-sensitive" style="flex-shrink:0;">${sign}${formatMoneyHtml(amt)}</strong>
                    </div>`;
            }).join('');

            return `
                <details class="glass-sub-box" style="margin:0; padding:11px 13px;" ${wk.txs.length > 0 && idx === weeks.length - 1 ? 'open' : ''}>
                    <summary style="list-style:none; display:flex; justify-content:space-between; align-items:center; gap:8px; cursor:pointer;">
                        <div>
                            <strong style="display:block; font-size:0.8125rem; color:var(--text-main);">Semana ${idx + 1} · ${esc(rangeLbl)}</strong>
                            <small class="privacy-sensitive" style="font-size:0.6875rem; color:var(--text-muted);">+${formatCompact(wk.inc)} · -${formatCompact(wk.exp)} (${wk.txs.length} mov.)</small>
                        </div>
                        <strong class="privacy-sensitive" style="font-size:0.8438rem; font-weight:800; color:${net < 0 ? 'var(--sem-danger)' : 'var(--sem-income)'};">${net > 0 ? '+' : ''}${formatMoneyHtml(net)}</strong>
                    </summary>
                    ${wk.txs.length > 0 ? `<div style="margin-top:8px;">${rows}</div>` : '<small style="display:block; margin-top:6px; font-size:0.6875rem; color:var(--text-muted);">Sin movimientos cerrados en esta semana.</small>'}
                </details>
            `;
        }).join('');
    };

    const renderMonthlyPeriodView = (altBox, monthId, cardMode) => {
        const [vYr] = String(monthId).split('-').map(Number);
        const yr = vYr || currentDate.getFullYear();
        const flowOpts = { cardMode };
        const carryOn = (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('balance_carryover'))
            && Boolean(financeData?.preferences?.carryOverBalance);
        let runningCarry = (carryOn && typeof computeCumulativeCarryOverBefore === 'function')
            ? computeCumulativeCarryOverBefore(`${yr}-01`, flowOpts)
            : 0;

        const rows = [];
        for (let m = 1; m <= 12; m++) {
            const mStr = `${yr}-${String(m).padStart(2, '0')}`;
            const fl = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(mStr, false, flowOpts) : { inc: 0, exp: 0, net: 0 };
            runningCarry = round2(runningCarry + fl.net);
            const mName = new Date(yr, m - 1, 1).toLocaleDateString('es-CO', { month: 'long' });
            const isCur = mStr === monthId;
            if (fl.inc === 0 && fl.exp === 0 && !isCur && mStr > getMonthId(currentDate)) continue;
            rows.push({ mStr, mName, fl, accum: runningCarry, isCur });
        }

        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        altBox.innerHTML = rows.reverse().map((r) => `
            <button type="button" data-mov-jump-month="${escA(r.mStr)}" class="glass-sub-box" style="appearance:none; -webkit-appearance:none; width:100%; margin:0; padding:11px 13px; text-align:left; display:flex; justify-content:space-between; align-items:center; gap:10px; cursor:pointer; ${r.isCur ? 'border-color:var(--accent); background:var(--accent-soft);' : ''}">
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); text-transform:capitalize;">${esc(r.mName)} ${yr}</strong>
                    <small class="privacy-sensitive" style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px;">Entradas: +${formatCompact(r.fl.inc)} · Salidas: -${formatCompact(r.fl.exp)}${carryOn ? ` · Acum: ${formatCompact(r.accum)}` : ''}</small>
                </div>
                <strong class="privacy-sensitive" style="font-size:0.8438rem; font-weight:800; color:${r.fl.net < 0 ? 'var(--sem-danger)' : 'var(--sem-income)'}; flex-shrink:0;">${r.fl.net > 0 ? '+' : ''}${formatMoneyHtml(r.fl.net)} ›</strong>
            </button>
        `).join('');
    };

    const renderTotalPeriodView = (altBox, monthId, monthTxs, cardMode) => {
        const [vYr] = String(monthId).split('-').map(Number);
        const yr = vYr || currentDate.getFullYear();
        const flowOpts = { cardMode };
        const mFlow = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(monthId, false, flowOpts) : { inc: 0, exp: 0, net: 0 };

        let yInc = 0, yExp = 0;
        for (let m = 1; m <= 12; m++) {
            const fl = typeof getMonthlyFlow === 'function' ? getMonthlyFlow(`${yr}-${String(m).padStart(2, '0')}`, false, flowOpts) : { inc: 0, exp: 0 };
            yInc = round2(yInc + fl.inc);
            yExp = round2(yExp + fl.exp);
        }
        const yNet = round2(yInc - yExp);
        const savRate = mFlow.inc > 0 ? Math.round(((mFlow.inc - mFlow.exp) / mFlow.inc) * 100) : 0;

        const catTotals = new Map();
        const merchTotals = new Map();
        monthTxs.forEach((t) => {
            if (!isTxClosed(t) || t.isAdjustment || t.isTripIsolated) return;
            if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return;
            if (t.type === 'expense' && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_')) {
                if (cardMode === 'payment' && getAccountObj(t.account)?.category === 'credit_card') return;
                const cLbl = cleanCatName(t.category || '') || 'Otros Gastos';
                catTotals.set(cLbl, round2((catTotals.get(cLbl) || 0) + round2(t.amount)));
                if (t.merchant) {
                    const mClean = String(t.merchant).trim();
                    if (mClean) merchTotals.set(mClean, round2((merchTotals.get(mClean) || 0) + round2(t.amount)));
                }
            }
        });

        const topCats = Array.from(catTotals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const topMerchs = Array.from(merchTotals.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
        const esc = window.escapeHtml || ((s) => String(s ?? ''));

        const catsHtml = topCats.length === 0
            ? '<small style="color:var(--text-muted);">Sin gastos cerrados en este periodo.</small>'
            : topCats.map(([cName, val]) => {
                const pct = mFlow.exp > 0 ? Math.min(100, Math.round((val / mFlow.exp) * 100)) : 0;
                return `
                    <div style="margin-bottom:7px;">
                        <div style="display:flex; justify-content:space-between; font-size:0.75rem; margin-bottom:2px;">
                            <span style="font-weight:700; color:var(--text-main);">${esc(cName)}</span>
                            <span class="privacy-sensitive" style="font-weight:800; color:var(--text-main);">${formatMoneyHtml(val)} <small style="color:var(--text-muted);">(${pct}%)</small></span>
                        </div>
                        <div style="height:5px; border-radius:999px; background:var(--surface-subtle); overflow:hidden;">
                            <div style="height:100%; width:${pct}%; background:var(--accent); border-radius:999px;"></div>
                        </div>
                    </div>`;
            }).join('');

        const merchHtml = topMerchs.length > 0 ? `
            <div class="glass-sub-box" style="margin:0; padding:12px 14px;">
                <strong style="display:block; font-size:0.7812rem; color:var(--text-main); margin-bottom:8px;">Principales comercios del mes</strong>
                ${topMerchs.map(([mName, val]) => `
                    <div style="display:flex; justify-content:space-between; font-size:0.75rem; padding:4px 0; border-top:1px dashed var(--border-color);">
                        <span style="color:var(--text-main); font-weight:600;">${esc(mName)}</span>
                        <strong class="privacy-sensitive">${formatMoneyHtml(val)}</strong>
                    </div>
                `).join('')}
            </div>
        ` : '';

        altBox.innerHTML = `
            <div class="glass-sub-box" style="margin:0; padding:12px 14px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                    <strong style="font-size:0.8125rem; color:var(--text-main);">Consolidado anual (${yr})</strong>
                    <span class="widget-badge ${savRate >= 15 ? 'good' : 'neutral'}" style="font-size:0.625rem;">Tasa mes: ${savRate}%</span>
                </div>
                <div style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8px; font-size:0.75rem;">
                    <div><small style="display:block; color:var(--text-muted);">Ingresos ${yr}</small><strong class="positive privacy-sensitive">+${formatCompact(yInc)}</strong></div>
                    <div><small style="display:block; color:var(--text-muted);">Gastos ${yr}</small><strong class="negative privacy-sensitive">-${formatCompact(yExp)}</strong></div>
                    <div><small style="display:block; color:var(--text-muted);">Neto ${yr}</small><strong class="privacy-sensitive" style="color:${yNet < 0 ? 'var(--sem-danger)' : 'var(--sem-income)'};">${yNet > 0 ? '+' : ''}${formatCompact(yNet)}</strong></div>
                </div>
            </div>
            <div class="glass-sub-box" style="margin:0; padding:12px 14px;">
                <strong style="display:block; font-size:0.7812rem; color:var(--text-main); margin-bottom:8px;">Principales categorías del mes</strong>
                ${catsHtml}
            </div>
            ${merchHtml}
        `;
    };

    window._syncMovementsPeriodViews = (monthId) => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        const altBox = document.getElementById('movements-alt-view-container');
        const listEl = document.getElementById('transaction-list');
        if (!altBox || !listEl) return;
        bindAltContainerDelegation(altBox);

        const activeView = resolveActivePeriodView();
        const cardMode = resolveCardMode();
        const carryOn = (typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('balance_carryover'))
            && Boolean(financeData?.preferences?.carryOverBalance);

        document.querySelectorAll('#movements-period-tabs [data-mov-view]').forEach((btn) => {
            const isAct = btn.getAttribute('data-mov-view') === activeView;
            btn.classList.toggle('active', isAct);
            btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });

        const cardBtn = document.getElementById('btn-mov-card-mode');
        if (cardBtn) {
            cardBtn.textContent = cardMode === 'payment' ? 'TC: Caja' : 'TC: Consumo';
            cardBtn.classList.toggle('active', cardMode === 'payment');
        }
        const carryBtn = document.getElementById('btn-mov-carryover');
        if (carryBtn) carryBtn.classList.toggle('active', carryOn);

        const searchQ = String(
            (typeof historySearchQuery !== 'undefined' && historySearchQuery)
            || document.getElementById('history-search-input')?.value
            || ''
        ).trim();

        // Si el usuario está escribiendo una búsqueda, priorizar siempre la lista filtrada en vivo
        if (activeView === 'daily' || searchQ.length > 0) {
            listEl.classList.remove('hidden');
            if (typeof selectedCalendarDay !== 'undefined' && selectedCalendarDay) {
                altBox.classList.remove('hidden');
                altBox.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 10px; border-radius:10px; background:var(--accent-soft); border:1px solid var(--accent-border); font-size:0.7188rem;">
                        <span>Día filtrado: <b>${(window.escapeHtml || String)(selectedCalendarDay)}</b></span>
                        <button type="button" class="mini-action-btn" data-mov-clear-day="1" style="padding:2px 8px; font-size:0.6562rem;">Ver todo el mes ✕</button>
                    </div>
                `;
            } else {
                altBox.classList.add('hidden');
                altBox.innerHTML = '';
            }
            return;
        }

        listEl.classList.add('hidden');
        document.getElementById('history-pending-mode-bar')?.classList.add('hidden');
        altBox.classList.remove('hidden');

        const mId = monthId || getMonthId(viewDate);
        const monthTxs = (financeData.transactions || []).filter((t) => !t.isDeleted && getTxMonthId(t) === mId);

        if (activeView === 'calendar') renderCalendarPeriodView(altBox, mId, monthTxs, cardMode);
        else if (activeView === 'weekly') renderWeeklyPeriodView(altBox, mId, monthTxs, cardMode);
        else if (activeView === 'monthly') renderMonthlyPeriodView(altBox, mId, cardMode);
        else if (activeView === 'total') renderTotalPeriodView(altBox, mId, monthTxs, cardMode);
    };

    window.addEventListener('lumen:vault-locked', () => {
        activeCalSelectedIso = '';
        const altBox = document.getElementById('movements-alt-view-container');
        if (altBox) { altBox.innerHTML = ''; altBox.classList.add('hidden'); }
        const cb = document.getElementById('movements-carryover-banner');
        if (cb) { cb.innerHTML = ''; cb.classList.add('hidden'); }
    });
})();

let isBatchSelectMode = false;
const selectedBatchIds = new Set();

const setBatchSelectMode = (active, initialId = null) => {
    if (active && typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('history_pending_batch')) return;
    isBatchSelectMode = !!active;
    if (!isBatchSelectMode) {
        selectedBatchIds.clear();
    } else {
        if (isClearModeActive) {
            isClearModeActive = false;
            document.getElementById('btn-toggle-clear-mode')?.classList.remove('active');
            document.getElementById('clear-mode-banner')?.classList.add('hidden');
        }
        if (initialId) selectedBatchIds.add(String(initialId));
    }
    updateDashboard();
};

const ensureBatchSelectToggleBtn = () => {
    const countBadge = document.getElementById('history-count-badge');
    if (!countBadge || !countBadge.parentElement) return;

    let btn = document.getElementById('btn-toggle-batch-select');
    if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'btn-toggle-batch-select';
        btn.className = 'mini-action-btn';
        btn.style.cssText = 'font-size:0.6875rem; padding:4px 9px; margin-right:6px;';
        countBadge.parentElement.insertBefore(btn, countBadge);

        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('history_pending_batch')) return;
            setBatchSelectMode(!isBatchSelectMode);
        });
    }

    btn.setAttribute('data-min-mode', 'intermediate');
    btn.innerText = isBatchSelectMode ? 'Cancelar' : 'Seleccionar';
    btn.classList.toggle('active', isBatchSelectMode);
};

const resolveBatchConfirmables = (rawIds = []) => {
    const items = [];
    const mIdx = viewDate.getMonth();
    const vYear = viewDate.getFullYear();
    const vMonthId = getMonthId(viewDate);
    const snap = computeBalancesUpTo(vMonthId);

    const salCfgBatch = typeof safeJsonParse === 'function'
        ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null)
        : null;

    rawIds.forEach(rawId => {
        const idStr = String(rawId);
        if (idStr.startsWith('v_sub_')) {
            const subId = idStr.replace('v_sub_', '');
            const sub = (financeData.subscriptions || []).find(s => String(s.id) === subId && s.status === 'active');
            if (sub) {
                let amt = typeof getRecurringAmountInCOP === 'function' ? getRecurringAmountInCOP(sub) : round2(sub.amount || 0);
                const pkSub = String(sub.payrollKind || '');
                const subMonthId = sub.nextBillingDate ? String(sub.nextBillingDate).slice(0, 7) : '';
                if (sub.isPayrollAuto && (pkSub === 'salary_m' || pkSub === 'salary_1q' || pkSub === 'salary_2q') && subMonthId && vMonthId > subMonthId && salCfgBatch && Number(salCfgBatch.basicSalary) > 0 && typeof calculateLaborMetrics === 'function') {
                    const mObj = calculateLaborMetrics(salCfgBatch, new Date(vYear, mIdx, 15, 12, 0, 0));
                    const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(vMonthId, salCfgBatch, mObj) : null;
                    if (pSt && pSt.hasSalary) {
                        amt = Math.max(0, round2(pkSub === 'salary_1q' ? pSt.effNet1Q : (pkSub === 'salary_2q' ? pSt.effNet2Q : pSt.netAfterAdvances)));
                    } else if (mObj) {
                        amt = Math.max(0, round2(pkSub === 'salary_1q' ? mObj.net1Q : (pkSub === 'salary_2q' ? mObj.net2Q : mObj.net)));
                    }
                }
                if (amt > 0) items.push({ kind: 'v_sub', subId: sub.id, amount: amt });
            }
            return;
        }
        if (idStr.startsWith('v_card_')) {
            const cardId = idStr.replace('v_card_', '');
            const card = (financeData.customAccounts || []).find(a => a.category === 'credit_card' && String(a.id) === cardId);
            if (card) {
                const bal = round2(snap.bals[card.id] || 0);
                if (bal > 0) {
                    const [vy, vm] = vMonthId.split('-').map(Number);
                    const maxD = new Date(vy, vm, 0).getDate();
                    const pDay = Math.max(1, Math.min(31, parseInt(card.paymentDay, 10) || 30));
                    const dueDt = new Date(vy, vm - 1, Math.min(pDay, maxD), 12, 0, 0);
                    const st = typeof getLiabilityDueCycleState === 'function'
                        ? getLiabilityDueCycleState(card, bal, dueDt, currentDate)
                        : { isPaid: false, remainingQuota: calculateCardMinPaymentEstimate(card, bal).totalMinPayment };
                    if (!st.isPaid && st.remainingQuota > 0) {
                        items.push({ kind: 'v_card', card, amount: round2(st.remainingQuota), monthId: vMonthId });
                    }
                }
            }
            return;
        }
        if (idStr.startsWith('v_debt_')) {
            const debtId = idStr.replace('v_debt_', '');
            const debt = (financeData.customAccounts || []).find(a => a.category === 'debt' && !a.payrollDeduction && !a.isInformalLoan && !String(a.id || '').startsWith('InformalDebt_') && String(a.id) === debtId);
            if (debt) {
                const bal = round2(snap.bals[debt.id] || 0);
                if (bal > 0) {
                    const [vy, vm] = vMonthId.split('-').map(Number);
                    const maxD = new Date(vy, vm, 0).getDate();
                    if (debt.paymentDay && typeof getLiabilityDueCycleState === 'function') {
                        const dueDt = new Date(vy, vm - 1, Math.min(debt.paymentDay, maxD), 12, 0, 0);
                        const st = getLiabilityDueCycleState(debt, bal, dueDt, currentDate);
                        if (!st.isPaid && st.remainingQuota > 0) {
                            items.push({ kind: 'v_debt', debt, amount: round2(st.remainingQuota), monthId: vMonthId });
                        }
                    } else {
                        const qInfo = getDebtMonthlyQuotaBreakdown(debt, bal);
                        if (qInfo.totalQuota > 0) items.push({ kind: 'v_debt', debt, amount: round2(qInfo.totalQuota), monthId: vMonthId });
                    }
                }
            }
            return;
        }
        if (idStr.startsWith('v_accmgmt_')) {
            const accId = idStr.replace('v_accmgmt_', '');
            const acc = (financeData.customAccounts || []).find(a => String(a.id) === accId && a.hasMgmtFee);
            if (acc && typeof evaluateAccountMgmtFeeCycle === 'function') {
                const st = evaluateAccountMgmtFeeCycle(acc, vMonthId, snap, currentDate);
                if (st.enabled && st.status === 'pending' && st.amount > 0) {
                    items.push({ kind: 'v_accmgmt', accId: acc.id, amount: st.amount, monthId: vMonthId });
                }
            }
            return;
        }
        if (idStr.startsWith('v_budget_')) {
            const rawKey = idStr.replace('v_budget_', '');
            const [catPart, subPart = ''] = rawKey.includes('::')
                ? rawKey.split('::')
                : (() => {
                    const idx = rawKey.indexOf('_');
                    return idx !== -1 ? [rawKey.slice(0, idx), rawKey.slice(idx + 1)] : [rawKey, ''];
                })();
            const catObj = (financeData.categories?.expense || []).find(c => c.name === catPart);
            if (catObj) {
                const subObj = subPart ? (catObj.subcategories || []).find(s => s.name === subPart) : null;
                const hasActiveSubs = Array.isArray(catObj.subcategories) && catObj.subcategories.some(s => !s.isArchived);
                const st = getCategoryBudgetStatus(catObj, subObj, mIdx, vYear);
                const lim = (!subObj && hasActiveSubs) ? st.ownCurrentLimit : st.currentLimit;
                const spent = (financeData.transactions || [])
                    .filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === vMonthId && t.type === 'expense' && t.category === catObj.name && (subObj ? (t.subcategory === subObj.name) : (!hasActiveSubs || !t.subcategory || t.subcategory === 'General')) && !t.isAdjustment && isTxClosed(t))
                    .reduce((s, t) => round2(s + round2(t.amount)), 0);
                const refOff = (financeData.transactions || [])
                    .filter(t => !t.isDeleted && !t.isTripIsolated && getTxMonthId(t) === vMonthId && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === catObj.name && (subObj ? (t.refundSubcategory === subObj.name) : (!hasActiveSubs || !t.refundSubcategory || t.refundSubcategory === 'General')) && !t.isAdjustment && isTxClosed(t))
                    .reduce((s, t) => round2(s + round2(t.amount)), 0);
                const rem = Math.max(0, round2(lim - Math.max(0, round2(spent - refOff))));
                if (rem > 0) {
                    items.push({ kind: 'v_budget', catObj, subObj, catName: catObj.name, subName: subPart || 'General', amount: rem, monthId: vMonthId, mIdx, vYear });
                }
            }
            return;
        }
        const tx = (financeData.transactions || []).find(t => !t.isDeleted && String(t.id) === idStr && t.status === 'pending');
            if (tx) {
                const pendingExtra = (tx.type === 'transfer' ? round2(tx.extraCharges || 0) : 0)
                    + (tx.type === 'expense' ? round2(tx.surchargeAmount || 0) : 0);
                let amt = round2(tx.amount > 0 ? tx.amount : (tx.budgetedAmount || 0));
                if (tx.amount <= 0 && pendingExtra > 0 && amt > pendingExtra) {
                    amt = round2(amt - pendingExtra);
                }
                items.push({ kind: 'real_tx', tx, amount: amt });
            }
    });

    // Ordenar para que suscripciones y movimientos reales se asienten antes que v_budget (evita doble cobro si están vinculados)
    const orderWeight = { real_tx: 1, v_sub: 2, v_card: 3, v_debt: 4, v_budget: 5 };
    items.sort((a, b) => (orderWeight[a.kind] || 9) - (orderWeight[b.kind] || 9));
    return items;
};

const confirmPendingTransactionsBatch = (rawIds = []) => {
    const resolved = resolveBatchConfirmables(rawIds);
    if (resolved.length === 0) return 0;

    let doneCount = 0;
    const now = new Date();
    const usedIds = new Set((financeData.transactions || []).map(t => t.id));
    const nextSafeId = () => {
        let candidate = Date.now() + Math.floor(Math.random() * 500);
        while (usedIds.has(candidate)) candidate += 1;
        usedIds.add(candidate);
        return candidate;
    };

    const intCatObj = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
    const intCatName = intCatObj ? intCatObj.name : 'Cuotas / Intereses';
    const settleBatchGmf = (txObj, dtObj, dtLbl) => {
        if (!txObj || typeof window.ensureGmfTaxForClosedTx !== 'function') return;
        const gmfTx = window.ensureGmfTaxForClosedTx(txObj, { dateObj: dtObj, dateLabel: dtLbl || txObj.date });
        if (gmfTx && gmfTx.id !== undefined) usedIds.add(gmfTx.id);
    };

    resolved.forEach(entry => {
        if (entry.kind === 'v_sub' && typeof processSubscriptionPayment === 'function') {
            processSubscriptionPayment(entry.subId, { immediate: true });
            doneCount++;
            return;
        }

        if (entry.kind === 'v_card') {
            const card = entry.card;
            const liveSnap = computeBalancesUpTo(entry.monthId);
            const bal = round2(liveSnap.bals[card.id] || 0);
            if (bal <= 0) return;

            const isCurrMonth = entry.monthId === getMonthId(now);
            const [vy, vm] = entry.monthId.split('-').map(Number);
            const maxDaysVm = new Date(vy, vm, 0).getDate();
            const refDate = isCurrMonth ? now : new Date(vy, vm - 1, Math.min(card.paymentDay || 28, maxDaysVm), 12, 0, 0);
            const est = calculateCardMinPaymentEstimate(card, bal, refDate);
            if (est.totalMinPayment <= 0) return;

            const extraFees = round2((est.mgmtFeeAmt || 0) + (est.insuranceAmt || 0));
            const netDebtPay = Math.max(0, round2(est.totalMinPayment - extraFees));
            const sourceAcc = getDefaultAccountId(true);
            const dateLabel = `${refDate.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${refDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
            const cleanCard = stripLeadingEmoji(card.name);
            const duePurchases = getPendingCardPurchases(card.id, refDate).filter(p => p.isDueInActiveCycle !== false);

            const transferId = nextSafeId();
            const transferTx = {
                id: transferId,
                monthId: entry.monthId,
                type: 'transfer',
                status: 'closed',
                account: sourceAcc,
                toAccount: card.id,
                description: `Pago tarjeta ${cleanCard}`,
                amount: netDebtPay,
                ...(extraFees > 0 ? { extraCharges: extraFees } : {}),
                date: dateLabel,
                isAdjustment: false,
                paymentMode: 'installments',
                allocatedItems: duePurchases.map(p => ({
                    kind: 'cc_tx',
                    txId: p.tx.id,
                    mode: 'installments',
                    amountApplied: p.nextQuota
                }))
            };

            if (netDebtPay > 0) {
                financeData.transactions.push(transferTx);
                if (typeof window.applyTransferAllocatedItems === 'function') {
                    window.applyTransferAllocatedItems(transferTx, refDate);
                }
                settleBatchGmf(transferTx, refDate, dateLabel);
            }
            if (extraFees > 0) {
                const extraFeeTx = {
                    id: nextSafeId(),
                    monthId: entry.monthId,
                    type: 'expense',
                    status: 'closed',
                    account: sourceAcc,
                    category: intCatName,
                    subcategory: 'General',
                    description: `Cargos / Manejo / Seguro (${cleanCard})`,
                    amount: extraFees,
                    date: dateLabel,
                    isAdjustment: false,
                    ...(netDebtPay > 0 ? { linkedToTransfer: transferId } : {})
                };
                financeData.transactions.push(extraFeeTx);
                settleBatchGmf(extraFeeTx, refDate, dateLabel);
            }
            doneCount++;
            return;
        }

        if (entry.kind === 'v_debt') {
            const debt = entry.debt;
            const liveSnap = computeBalancesUpTo(entry.monthId);
            const bal = round2(liveSnap.bals[debt.id] || 0);
            if (bal <= 0) return;

            const qInfo = getDebtMonthlyQuotaBreakdown(debt, bal);
            const principalAmt = round2(qInfo.totalPrincipal || 0);
            const interestAmt = round2(qInfo.totalInterest || 0);
            const fixedFeesAmt = round2(qInfo.totalFixedFees || 0);
            if (principalAmt <= 0 && interestAmt <= 0 && fixedFeesAmt <= 0) return;

            const isCurrMonth = entry.monthId === getMonthId(now);
            const [vy, vm] = entry.monthId.split('-').map(Number);
            const refDate = isCurrMonth ? now : new Date(vy, vm - 1, Math.min(28, debt.paymentDay || 15), 12, 0, 0);
            const dateLabel = `${refDate.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${refDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
            const sourceAcc = getDefaultAccountId(true);
            const cleanDebt = stripLeadingEmoji(debt.name);

            const allocatedItems = [];
            if (debt.debtType !== 'revolving' && qInfo.basePrincipal > 0) {
                allocatedItems.push({ kind: 'debt_quota', debtId: debt.id, mode: 'installments', amountApplied: Math.min(principalAmt, qInfo.basePrincipal) });
                debt.debtPaidQuotes = (debt.debtPaidQuotes || 0) + 1;
            }
            let remPrincipal = round2(principalAmt - (debt.debtType !== 'revolving' ? Math.min(principalAmt, qInfo.basePrincipal) : 0));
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

            const totalExtraCost = round2(interestAmt + fixedFeesAmt);
            const payTransferId = principalAmt > 0 ? nextSafeId() : null;
            if (principalAmt > 0) {
                const payTransferTx = {
                    id: payTransferId,
                    monthId: entry.monthId,
                    type: 'transfer',
                    status: 'closed',
                    account: sourceAcc,
                    toAccount: debt.id,
                    description: `Pago Capital (${cleanDebt})`,
                    amount: principalAmt,
                    ...(totalExtraCost > 0 ? { extraCharges: totalExtraCost } : {}),
                    date: dateLabel,
                    isAdjustment: false,
                    paymentMode: 'installments',
                    allocatedItems
                };
                financeData.transactions.push(payTransferTx);
                settleBatchGmf(payTransferTx, refDate, dateLabel);
            }
            if (interestAmt > 0) {
                const interestTx = {
                    id: nextSafeId(),
                    monthId: entry.monthId,
                    type: 'expense',
                    status: 'closed',
                    account: sourceAcc,
                    category: intCatName,
                    subcategory: 'General',
                    description: `Intereses Préstamo (${cleanDebt})`,
                    amount: interestAmt,
                    date: dateLabel,
                    isAdjustment: false,
                    isInterestCharge: true,
                    ...(payTransferId ? { linkedToTransfer: payTransferId } : {})
                };
                financeData.transactions.push(interestTx);
                settleBatchGmf(interestTx, refDate, dateLabel);
            }
            if (fixedFeesAmt > 0) {
                const fixedFeeTx = {
                    id: nextSafeId(),
                    monthId: entry.monthId,
                    type: 'expense',
                    status: 'closed',
                    account: sourceAcc,
                    category: intCatName,
                    subcategory: 'General',
                    description: `Seguro / Cargos (${cleanDebt})`,
                    amount: fixedFeesAmt,
                    date: dateLabel,
                    isAdjustment: false,
                    ...(payTransferId ? { linkedToTransfer: payTransferId } : {})
                };
                financeData.transactions.push(fixedFeeTx);
                settleBatchGmf(fixedFeeTx, refDate, dateLabel);
            }
            doneCount++;
            return;
        }

        if (entry.kind === 'v_accmgmt' && typeof chargeAccountMgmtFee === 'function') {
            const res = chargeAccountMgmtFee(entry.accId, entry.monthId, { allowManualOverride: true });
            if (res.ok) doneCount++;
            return;
        }

        if (entry.kind === 'v_budget') {
            // Recalcular en vivo respetando ownCurrentLimit para no duplicar contra subcategorías fijas
            const hasActiveSubs = Array.isArray(entry.catObj.subcategories) && entry.catObj.subcategories.some(s => !s.isArchived);
            const stNow = getCategoryBudgetStatus(entry.catObj, entry.subObj, entry.mIdx, entry.vYear);
            const lim = (!entry.subObj && hasActiveSubs) ? stNow.ownCurrentLimit : stNow.currentLimit;
            const spentNow = (financeData.transactions || [])
                .filter(t => !t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === entry.monthId && t.type === 'expense' && t.category === entry.catName && (entry.subObj ? (t.subcategory === entry.subObj.name) : (!hasActiveSubs || !t.subcategory || t.subcategory === 'General')) && !t.isAdjustment && isTxClosed(t))
                .reduce((s, t) => round2(s + round2(t.amount)), 0);
            const refNow = (financeData.transactions || [])
                .filter(t => !t.isDeleted && !t.isTripIsolated && getTxMonthId(t) === entry.monthId && t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === entry.catName && (entry.subObj ? (t.refundSubcategory === entry.subObj.name) : (!hasActiveSubs || !t.refundSubcategory || t.refundSubcategory === 'General')) && !t.isAdjustment && isTxClosed(t))
                .reduce((s, t) => round2(s + round2(t.amount)), 0);
            const remNow = Math.max(0, round2(lim - Math.max(0, round2(spentNow - refNow))));
            if (remNow <= 0) return;

            const isCurrMonth = entry.monthId === getMonthId(now);
            const [vy, vm] = entry.monthId.split('-').map(Number);
            const txDate = isCurrMonth ? now : new Date(vy, vm - 1, 15, 12, 0, 0);
            const budgetTx = {
                id: nextSafeId(),
                monthId: entry.monthId,
                type: 'expense',
                status: 'closed',
                account: getDefaultAccountId(false),
                category: entry.catName,
                subcategory: entry.subName,
                description: entry.subName !== 'General' ? entry.subName : entry.catName,
                amount: remNow,
                budgetedAmount: remNow,
                date: `${txDate.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
                isAdjustment: false
            };
            financeData.transactions.push(budgetTx);
            settleBatchGmf(budgetTx, txDate, budgetTx.date);
            doneCount++;
            return;
        }

        if (entry.kind === 'real_tx') {
                const tx = entry.tx;
                const defaultAmt = entry.amount;
                const pendingExtraBatch = (tx.type === 'transfer' ? round2(tx.extraCharges || 0) : 0)
                    + (tx.type === 'expense' ? round2(tx.surchargeAmount || 0) : 0);
                if (!tx.budgetedAmount || (pendingExtraBatch > 0 && Math.abs(round2(tx.budgetedAmount) - round2(defaultAmt + pendingExtraBatch)) < 0.01)) {
                    tx.budgetedAmount = defaultAmt;
                }
                tx.amount = defaultAmt;
                if (tx.type === 'transfer' && tx.settlementBuckets && typeof tx.settlementBuckets === 'object') {
                    tx.settlementBuckets.principal = defaultAmt;
                }
                tx.status = 'closed';

            const effBatchDt = typeof getTxEffectiveDateObj === 'function'
                ? getTxEffectiveDateObj(tx, now)
                : new Date(Number(tx.id) || Date.now());
            if (typeof window.materializePendingTxChildrenOnConfirm === 'function') {
                window.materializePendingTxChildrenOnConfirm(tx, effBatchDt);
            } else if (tx.pendingLibranzas && typeof applyPayrollLibranzas === 'function') {
                const appliedLib = applyPayrollLibranzas(tx.monthId || getTxMonthId(tx), tx.payrollPeriod || 'M', effBatchDt, !!tx.isBiweeklyPayroll);
                if (appliedLib.length > 0) {
                    tx.linkedLibranzas = appliedLib.map(l => ({
                        txId: l.txId, intTxId: l.intTxId, feeTxId: l.feeTxId || null, debtId: l.debtId,
                        targetTxId: l.targetTxId, pocketId: l.pocketId,
                        pocketAmt: l.pocketAmt, quoteStep: l.quoteStep
                    }));
                }
                delete tx.pendingLibranzas;
            }

            if (tx.type === 'transfer') {
                const fromObj = getAccountObj(tx.account);
                const toObj = getAccountObj(tx.toAccount);
                if (fromObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(fromObj.id, -defaultAmt);
                if (toObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(toObj.id, defaultAmt);
                if ((fromObj.category === 'credit_card' || fromObj.debtType === 'revolving') && (tx.isCardAdvance || (parseInt(tx.installments, 10) || 1) > 1) && typeof calculateAmortization === 'function') {
                    const inst = Math.max(1, parseInt(tx.installments, 10) || 1);
                    const rate = tx.zeroInterest ? 0 : (parseFloat(tx.rate) || 0);
                    const amort = calculateAmortization(defaultAmt, inst, rate, tx.rateType || 'monthly');
                    tx.monthlyQuota = amort.payment;
                    tx.totalWithInterest = amort.totalWithInterest;
                }
                if (typeof window.applyTransferAllocatedItems === 'function') {
                    window.applyTransferAllocatedItems(tx, new Date(Number(tx.id) || Date.now()));
                }
            } else {
                const txAccObj = getAccountObj(tx.account);
                if (txAccObj.category === 'pocket') {
                    if (tx.type === 'income') {
                        const p = (financeData.pockets || []).find(x => String(x.id) === String(tx.account));
                        if (p) p.yields = round2((p.yields || 0) + defaultAmt);
                    } else if (tx.type === 'expense' && typeof adjustPocketBalance === 'function') {
                        adjustPocketBalance(tx.account, -defaultAmt);
                    }
                } else if (tx.type === 'expense' && (txAccObj.category === 'credit_card' || txAccObj.debtType === 'revolving') && typeof calculateAmortization === 'function') {
                    const inst = Math.max(1, parseInt(tx.installments, 10) || 1);
                    const rate = tx.zeroInterest ? 0 : (parseFloat(tx.rate) || 0);
                    const amort = calculateAmortization(defaultAmt, inst, rate, tx.rateType || 'monthly');
                    tx.monthlyQuota = amort.payment;
                    tx.totalWithInterest = amort.totalWithInterest;
                }
            }

            if (tx.type === 'expense' || tx.type === 'transfer') {
                const grossBatchAmt = round2(round2(tx.amount || 0) + round2(tx.extraCharges || 0) + round2(tx.surchargeAmount || 0));
                if (typeof window.ensureGmfTaxForClosedTx === 'function') {
                    const gmfTx = window.ensureGmfTaxForClosedTx(tx, { grossAmountOverride: grossBatchAmt, dateObj: effBatchDt, dateLabel: tx.date });
                    if (gmfTx && gmfTx.id !== undefined) usedIds.add(gmfTx.id);
                }
            }
            doneCount++;
        }
    });

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    return doneCount;
};

const syncBatchActionsToolbar = () => {
    let toolbar = document.getElementById('batch-actions-toolbar');
    if (toolbar && !toolbar.querySelector('#btn-batch-confirm-pending')) {
        toolbar.remove();
        toolbar = null;
    }

    if (!toolbar) {
        toolbar = document.createElement('div');
        toolbar.id = 'batch-actions-toolbar';
        toolbar.className = 'hidden';
        toolbar.style.cssText = 'position:fixed; bottom:calc(88px + env(safe-area-inset-bottom, 0px)); left:50%; transform:translateX(-50%); z-index:1500; background:var(--surface-card); border:1.5px solid var(--accent-border); border-radius:18px; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:8px; width:calc(100% - 28px); max-width:420px;';

        toolbar.innerHTML = `
            <div style="display:flex; align-items:center; gap:6px; min-width:0;">
                <button type="button" id="btn-batch-close" style="background:none; border:none; color:var(--text-muted); font-size:max(16px, 1rem); font-weight:800; cursor:pointer; padding:4px 6px;" aria-label="Cerrar selección">✕</button>
                <div style="display:flex; flex-direction:column; line-height:1.2; min-width:0;">
                    <strong id="batch-count-label" style="font-size:0.8125rem; font-weight:800; color:var(--text-main); white-space:nowrap;">0 selec.</strong>
                    <button type="button" id="btn-batch-select-all" style="background:none; border:none; padding:0; text-align:left; font-size:0.6562rem; color:var(--accent); font-weight:700; cursor:pointer; white-space:nowrap;">Marcar todos</button>
                </div>
            </div>
            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                <button type="button" id="btn-batch-confirm-pending" class="btn hidden" style="background:var(--sem-income-soft); color:var(--sem-income); border:1px solid transparent; font-size:0.75rem; font-weight:800; padding:8px 11px; border-radius:12px; display:inline-flex; align-items:center; gap:5px;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                    <span id="btn-batch-confirm-label">Confirmar</span>
                </button>
                <button type="button" id="btn-batch-delete" class="btn" style="background:var(--sem-danger-soft); color:var(--sem-danger); border:1px solid transparent; font-size:0.75rem; font-weight:800; padding:8px 11px; border-radius:12px; display:inline-flex; align-items:center; gap:5px;">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
                    <span>Borrar</span>
                </button>
            </div>
        `;
        document.body.appendChild(toolbar);

        toolbar.querySelector('#btn-batch-close').addEventListener('click', () => {
            setBatchSelectMode(false);
        });

        toolbar.querySelector('#btn-batch-select-all').addEventListener('click', () => {
            const visibleChecks = Array.from(document.querySelectorAll('#transaction-list .tx-batch-check'));
            const allSelected = visibleChecks.length > 0 && visibleChecks.every(c => selectedBatchIds.has(String(c.value)));
            if (allSelected) {
                selectedBatchIds.clear();
            } else {
                visibleChecks.forEach(c => selectedBatchIds.add(String(c.value)));
            }
            updateDashboard();
        });

        toolbar.querySelector('#btn-batch-confirm-pending').addEventListener('click', () => {
            const confirmables = resolveBatchConfirmables(Array.from(selectedBatchIds));
            if (confirmables.length === 0) return;

            const sumPending = round2(confirmables.reduce((s, it) => round2(s + it.amount), 0));
            const runBatchConfirm = () => {
                const doneCount = confirmPendingTransactionsBatch(Array.from(selectedBatchIds));
                setBatchSelectMode(false);
                if (doneCount > 0) {
                    const toast = document.createElement('div');
                    toast.className = 'sw-toast';
                    toast.style.gap = '7px';
                    toast.innerHTML = `${renderIcon('check', 15)}<span>${doneCount} compromiso${doneCount !== 1 ? 's' : ''} confirmado${doneCount !== 1 ? 's' : ''}</span>`;
                    document.body.appendChild(toast);
                    setTimeout(() => toast.remove(), 2400);
                }
            };

            if (typeof window.openBentoConfirmModal === 'function') {
                window.openBentoConfirmModal({
                    title: `Confirmar ${confirmables.length} pendiente${confirmables.length !== 1 ? 's' : ''}`,
                    subtitle: 'Cierre rápido en lote',
                    message: `Se registrarán como pagados/recibidos <b>${confirmables.length} compromiso${confirmables.length !== 1 ? 's' : ''}</b> por un total de <b>${formatMoney(sumPending)}</b>.`,
                    confirmText: 'Confirmar ahora',
                    cancelText: 'Cancelar',
                    danger: false,
                    onConfirm: runBatchConfirm
                });
            } else if (confirm(`¿Confirmar ${confirmables.length} pendiente(s)?`)) {
                runBatchConfirm();
            }
        });

        toolbar.querySelector('#btn-batch-delete').addEventListener('click', () => {
            const deletableIds = Array.from(selectedBatchIds).filter(id => !String(id).startsWith('v_'));
            if (deletableIds.length === 0) return;
            
            if (typeof openSafeDeleteModal === 'function') {
                openSafeDeleteModal(
                    `${deletableIds.length} Movimiento${deletableIds.length !== 1 ? 's' : ''}`,
                    [
                        `Se enviarán a la Papelera de Reciclaje.`,
                        `Se ajustarán los saldos y presupuestos.`,
                        `Los intereses y cuotas asociadas también se borrarán.`
                    ],
                    () => {
                        deletableIds.forEach(id => moveTxToTrash(id));
                        setBatchSelectMode(false);
                    }
                );
            } else {
                if (confirm(`¿Mover ${deletableIds.length} movimiento(s) a la papelera?`)) {
                    deletableIds.forEach(id => moveTxToTrash(id));
                    setBatchSelectMode(false);
                }
            }
        });
    }

    if (isBatchSelectMode && selectedBatchIds.size > 0 && activeMainTab === 'movements' && !isAnyModalOpen()) {
        toolbar.classList.remove('hidden');
        toolbar.style.display = 'flex';
        const count = selectedBatchIds.size;
        document.getElementById('batch-count-label').innerText = `${count} selec.`;

        const confirmables = resolveBatchConfirmables(Array.from(selectedBatchIds));
        const deletablesCount = Array.from(selectedBatchIds).filter(id => !String(id).startsWith('v_')).length;

        const confirmBatchBtn = document.getElementById('btn-batch-confirm-pending');
        const confirmBatchLbl = document.getElementById('btn-batch-confirm-label');
        const deleteBatchBtn = document.getElementById('btn-batch-delete');

        if (confirmBatchBtn) {
            confirmBatchBtn.classList.toggle('hidden', confirmables.length === 0);
            confirmBatchBtn.style.display = confirmables.length > 0 ? 'inline-flex' : 'none';
        }
        if (confirmBatchLbl && confirmables.length > 0) {
            confirmBatchLbl.innerText = `Confirmar (${confirmables.length})`;
        }
        if (deleteBatchBtn) {
            deleteBatchBtn.classList.toggle('hidden', deletablesCount === 0);
            deleteBatchBtn.style.display = deletablesCount > 0 ? 'inline-flex' : 'none';
        }

        const visibleChecks = document.querySelectorAll('#transaction-list .tx-batch-check');
        const allSelected = visibleChecks.length > 0 && visibleChecks.length === count;
        const selAllBtn = document.getElementById('btn-batch-select-all');
        if (selAllBtn) selAllBtn.innerText = allSelected ? 'Desmarcar todos' : 'Marcar todos';
    } else {
        toolbar.classList.add('hidden');
        toolbar.style.display = 'none';
    }
};

// --- SISTEMA DE PAPELERA DE RECICLAJE Y BORRADO EN CASCADA ---
window.moveTxToTrash = (txId) => {
    const tx = financeData.transactions.find(t => String(t.id) === String(txId));
    if (!tx || tx.isDeleted) return;;

    const linkedLibIds = new Set(
        Array.isArray(tx.linkedLibranzas)
            ? tx.linkedLibranzas.flatMap(l => [l.txId, l.intTxId, l.feeTxId].filter(Boolean).map(String))
            : []
    );

    // Detectar registros hijos y nietos vinculados en cascada (intereses, GMF 4x1000, libranzas, cobros compartidos, splits)
    const rootIdStr = String(tx.id);
    const cascadeIds = new Set([rootIdStr]);
    const seenChildIds = new Set();
    const children = [];
    let addedInPass = true;
    while (addedInPass) {
        addedInPass = false;
        (financeData.transactions || []).forEach(t => {
            if (!t || t.isDeleted) return;
            const tid = String(t.id);
            if (tid === rootIdStr || seenChildIds.has(tid)) return;
            const isLinked =
                linkedLibIds.has(tid) ||
                (tx.restructureGroupId && String(t.restructureGroupId || '') === String(tx.restructureGroupId)) ||
                (t.linkedToTransfer && cascadeIds.has(String(t.linkedToTransfer))) ||
                (t.parentId && cascadeIds.has(String(t.parentId))) ||
                (t.linkedLibranza && cascadeIds.has(String(t.linkedLibranza)));
            if (isLinked) {
                seenChildIds.add(tid);
                cascadeIds.add(tid);
                children.push(t);
                addedInPass = true;
            }
        });
    }

    if (Array.isArray(tx.linkedLibranzas)) {
        tx.linkedLibranzas.forEach(l => {
            if (l.pocketId && l.pocketAmt > 0 && (typeof revertPocketPrincipalDeposit === 'function' || typeof adjustPocketBalance === 'function')) {
                if (typeof revertPocketPrincipalDeposit === 'function') revertPocketPrincipalDeposit(l.pocketId, l.pocketAmt);
                else adjustPocketBalance(l.pocketId, -l.pocketAmt);
            } else if (l.targetTxId && l.quoteStep > 0) {
                const targetTx = financeData.transactions.find(t => String(t.id) === String(l.targetTxId));
                if (targetTx) targetTx.paidInstallments = Math.max(0, (targetTx.paidInstallments || 0) - l.quoteStep);
            } else if (l.debtId && l.quoteStep > 0) {
                /* === FIX R92: SUBTARGETS LIBRANZA TRASH & RESTORE === */
                if (Array.isArray(l.subTargets)) {
                    l.subTargets.forEach(st => {
                        const sTx = financeData.transactions.find(t => String(t.id) === String(st.txId));
                        if (sTx) sTx.paidInstallments = Math.max(0, round2((Number(sTx.paidInstallments) || 0) - (Number(st.quoteStep) || 0)));
                    });
                }
                const debtAcc = financeData.customAccounts.find(a => a.id === l.debtId);
                if (debtAcc && debtAcc.debtType !== 'revolving') debtAcc.debtPaidQuotes = Math.max(0, round2((debtAcc.debtPaidQuotes || 0) - l.quoteStep));
            }
        });
    }

    const allToTrash = [tx, ...children].filter((item, idx, arr) => arr.findIndex(x => String(x.id) === String(item.id)) === idx);

    if (tx.linkedToTransfer && tx.type === 'expense' && !tx.isInterestCharge) {
        const parentInBatch = allToTrash.some(item => String(item.id) === String(tx.linkedToTransfer));
        if (!parentInBatch) {
            const parentTransfer = financeData.transactions.find(p => !p.isDeleted && String(p.id) === String(tx.linkedToTransfer) && p.type === 'transfer');
            if (parentTransfer && round2(parentTransfer.extraCharges || 0) > 0) {
                const childAmt = round2(tx.amount || 0);
                const nextExtra = Math.max(0, round2((parentTransfer.extraCharges || 0) - childAmt));
                if (nextExtra > 0) parentTransfer.extraCharges = nextExtra;
                else delete parentTransfer.extraCharges;
                tx._syncedParentExtra = childAmt;
            }
            const parentExpense = financeData.transactions.find(p => !p.isDeleted && String(p.id) === String(tx.linkedToTransfer) && p.type === 'expense');
            if (parentExpense && round2(parentExpense.surchargeAmount || 0) > 0) {
                const childSur = round2(tx.amount || 0);
                const nextSur = Math.max(0, round2((parentExpense.surchargeAmount || 0) - childSur));
                if (nextSur > 0) parentExpense.surchargeAmount = nextSur;
                else { delete parentExpense.surchargeAmount; delete parentExpense.surchargeDesc; }
                tx._syncedParentSurcharge = childSur;
            }
        }
    }

    const deleteTimestamp = Date.now();
    allToTrash.forEach(targetTx => {
        if (targetTx.isDebtRestructure && typeof revertDebtRestructureMutations === 'function') {
            try {
                revertDebtRestructureMutations(targetTx);
            } catch (err) {
                console.warn('No se pudo revertir novación de deuda:', err);
            }
        }
        if (typeof revertTransferAllocation === 'function' && targetTx.type === 'transfer') {
            try {
                revertTransferAllocation(targetTx);
            } catch (err) {
                console.warn('No se pudo revertir asignación de transferencia:', err);
            }
        }
        /* === FIX R91: TRASH & RESTORE PAYROLL POCKET PRINCIPAL === */
        if (isTxClosed(targetTx) && getAccountObj(targetTx.account).category === 'pocket' && !linkedLibIds.has(String(targetTx.id))) {
            if (targetTx.type === 'income') {
                const isPaySav = Boolean(targetTx.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(targetTx.description || '')));
                if (isPaySav && (typeof revertPocketPrincipalDeposit === 'function' || typeof adjustPocketBalance === 'function')) {
                    if (typeof revertPocketPrincipalDeposit === 'function') revertPocketPrincipalDeposit(targetTx.account, round2(targetTx.amount));
                    else adjustPocketBalance(targetTx.account, -round2(targetTx.amount));
                    (financeData.transactions || []).forEach(pTx => {
                        if (!pTx || pTx.isDeleted || !Array.isArray(pTx.linkedLibranzas)) return;
                        if (allToTrash.some(x => String(x.id) === String(pTx.id))) return;
                        const beforeLen = pTx.linkedLibranzas.length;
                        pTx.linkedLibranzas = pTx.linkedLibranzas.filter(l => String(l?.txId || '') !== String(targetTx.id));
                        if (pTx.linkedLibranzas.length !== beforeLen) targetTx._unlinkedPayrollParentId = pTx.id;
                    });
                } else {
                    const p = financeData.pockets.find(x => String(x.id) === String(targetTx.account));
                    if (p) p.yields = Math.max(0, round2((p.yields || 0) - round2(targetTx.amount)));
                }
            } else if (targetTx.type === 'expense' && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(targetTx.account, round2(targetTx.amount));
            }
        }
        targetTx.isDeleted = true;
        targetTx.deletedAt = deleteTimestamp;
        if (targetTx.id !== tx.id) {
            targetTx.deletedWithParent = tx.id;
        }
    });

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;

    const returnAcc = window.returnToAccountDetail;
    const returnExpCat = window.returnToExpenseCategoryDetail;
    window.returnToAccountDetail = null;
    window.returnToExpenseCategoryDetail = null;

    forceCloseAllModals();
    updateDashboard();
    if (typeof updateTrashBadge === 'function') updateTrashBadge();

    if (returnAcc && returnAcc.accountId && typeof openAccountDetail === 'function') {
        openAccountDetail(returnAcc.accountId, returnAcc.originType || 'home');
    } else if (returnExpCat) {
        if (returnExpCat.origin === 'budget') {
            if (typeof renderBudgetView === 'function') renderBudgetView();
        } else {
            document.getElementById('expenses-modal')?.classList.remove('hidden');
            if (typeof renderExpensesBreakdown === 'function') renderExpensesBreakdown(getMonthId(viewDate));
        }
        if (typeof window.openExpenseCategoryDetail === 'function') {
            window.openExpenseCategoryDetail(returnExpCat.catKey, returnExpCat.monthId, returnExpCat.accentColor, returnExpCat.options || {});
        }
    }
};

window.restoreTxFromTrash = (txId) => {
    const tx = financeData.transactions.find(t => String(t.id) === String(txId));
    if (!tx || !tx.isDeleted) return;

    const linkedLibIds = new Set(
        Array.isArray(tx.linkedLibranzas)
            ? tx.linkedLibranzas.flatMap(l => [l.txId, l.intTxId, l.feeTxId].filter(Boolean).map(String))
            : []
    );

    if (Array.isArray(tx.linkedLibranzas)) {
        tx.linkedLibranzas.forEach(l => {
            if (l.pocketId && l.pocketAmt > 0 && typeof adjustPocketBalance === 'function') {
                adjustPocketBalance(l.pocketId, l.pocketAmt);
            } else if (l.targetTxId && l.quoteStep > 0) {
                const targetTx = financeData.transactions.find(t => String(t.id) === String(l.targetTxId));
                if (targetTx) targetTx.paidInstallments = (targetTx.paidInstallments || 0) + l.quoteStep;
            } else if (l.debtId && l.quoteStep > 0) {
                if (Array.isArray(l.subTargets)) {
                    l.subTargets.forEach(st => {
                        const sTx = financeData.transactions.find(t => String(t.id) === String(st.txId));
                        if (sTx) sTx.paidInstallments = round2((Number(sTx.paidInstallments) || 0) + (Number(st.quoteStep) || 0));
                    });
                }
                const debtAcc = financeData.customAccounts.find(a => a.id === l.debtId);
                if (debtAcc && debtAcc.debtType !== 'revolving') debtAcc.debtPaidQuotes = round2((debtAcc.debtPaidQuotes || 0) + l.quoteStep);
            }
        });
    }

    // Restaurar también los hijos o grupo atómico de novación borrados junto a este movimiento
    const toRestore = financeData.transactions.filter(t =>
        String(t.id) === String(txId) ||
        String(t.deletedWithParent) === String(txId) ||
        (tx.restructureGroupId && t.isDeleted && String(t.restructureGroupId || '') === String(tx.restructureGroupId))
    );

    toRestore.forEach(targetTx => {
        if (targetTx.isDebtRestructure && typeof reapplyDebtRestructureMutations === 'function') {
            try {
                reapplyDebtRestructureMutations(targetTx);
            } catch (err) {
                console.warn('No se pudo reaplicar novación de deuda:', err);
            }
        }
        if (isTxClosed(targetTx)) {
            const amt = round2(targetTx.amount);
            if (targetTx.type === 'transfer') {
                const fromObj = getAccountObj(targetTx.account);
                const toObj = getAccountObj(targetTx.toAccount);
                if (fromObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(fromObj.id, -amt);
                if (toObj.category === 'pocket' && typeof adjustPocketBalance === 'function') adjustPocketBalance(toObj.id, amt);

                if (Array.isArray(targetTx.allocatedItems)) {
                    targetTx.allocatedItems.forEach(item => {
                        if (item.kind === 'cc_tx') {
                            const refTx = financeData.transactions.find(t => String(t.id) === String(item.txId));
                            if (refTx) {
                                if (item.mode === 'extraordinary') {
                                    const refAccObj = getAccountObj(refTx.account);
                                    const refAmortMethod = (refAccObj?.category === 'credit_card' && window.LumenCalc?.resolveCardAmortMethod)
                                        ? window.LumenCalc.resolveCardAmortMethod(refAccObj)
                                        : 'french';
                                    const oneZero = (refAccObj?.category === 'credit_card' && window.LumenCalc?.isOneInstallmentZeroInterest)
                                        ? window.LumenCalc.isOneInstallmentZeroInterest(refAccObj)
                                        : true;
                                    const inst = Math.max(1, parseInt(refTx.installments, 10) || 1);
                                    const paid = Math.max(0, parseInt(refTx.paidInstallments, 10) || 0);
                                    const isZero = refTx.zeroInterest !== undefined ? !!refTx.zeroInterest : (inst === 1 && oneZero);
                                    const rate = isZero ? 0 : (parseFloat(refTx.rate) || 0);
                                    const rateType = refTx.rateType || 'monthly';
                                    const amort = calculateAmortization(round2(refTx.amount), inst, rate, rateType, refAmortMethod);
                                    refTx.extraPrincipalPaid = round2((refTx.extraPrincipalPaid || 0) + (item.amountApplied || 0));
                                    const rawRem = round2(amort.schedule.slice(paid).reduce((s, r) => s + r.principal, 0));
                                    const newRem = Math.max(0, round2(rawRem - refTx.extraPrincipalPaid));
                                    if (newRem <= 0.01) {
                                        item.prevPaidInstallments = paid;
                                        refTx.paidInstallments = inst;
                                        refTx.wasClosedByExtra = true;
                                    } else if ((item.strategy || targetTx.extraStrategy) === 'reduce_quota') {
                                        item.prevMonthlyQuota = refTx.monthlyQuota;
                                        refTx.monthlyQuota = calculateAmortization(newRem, Math.max(1, inst - paid), rate, rateType, refAmortMethod).payment;
                                    }
                                } else {
                                refTx.paidInstallments = round2((Number(refTx.paidInstallments) || 0) + ((Number.isFinite(Number(item.quoteStep)) && Number(item.quoteStep) >= 0) ? Number(item.quoteStep) : 1));
                            }
                        }
                    } else if (item.kind === 'debt_quota') {
                        if (item.mode === 'extraordinary' && typeof window.applyTransferAllocatedItems === 'function') {
                            window.applyTransferAllocatedItems({ ...targetTx, allocatedItems: [item] }, new Date(Number(targetTx.id) || Date.now()));
                        } else {
                            const debtAcc = financeData.customAccounts.find(a => a.id === item.debtId);
                            if (debtAcc) debtAcc.debtPaidQuotes = round2((Number(debtAcc.debtPaidQuotes) || 0) + ((Number.isFinite(Number(item.quoteStep)) && Number(item.quoteStep) >= 0) ? Number(item.quoteStep) : 1));
                        }
                    }
                    });
                }
            } else if (getAccountObj(targetTx.account).category === 'pocket' && !linkedLibIds.has(String(targetTx.id))) {
                if (targetTx.type === 'income') {
                    const isPaySav = Boolean(targetTx.isPayrollSavingsDeposit || /^Ahorro\s+N[o\u00f3]mina:/i.test(stripLeadingEmoji(targetTx.description || '')));
                    if (isPaySav && typeof adjustPocketBalance === 'function') {
                        adjustPocketBalance(targetTx.account, amt);
                        const pRefId = targetTx._unlinkedPayrollParentId || targetTx.parentId;
                        if (pRefId) {
                            const pTx = (financeData.transactions || []).find(x => x && !x.isDeleted && String(x.id) === String(pRefId));
                            if (pTx) {
                                if (!Array.isArray(pTx.linkedLibranzas)) pTx.linkedLibranzas = [];
                                if (!pTx.linkedLibranzas.some(l => String(l?.txId || '') === String(targetTx.id))) {
                                    pTx.linkedLibranzas.push({ txId: targetTx.id, pocketId: targetTx.account, pocketAmt: amt, quoteStep: 0 });
                                }
                            }
                            delete targetTx._unlinkedPayrollParentId;
                        }
                    } else {
                        const p = financeData.pockets.find(x => String(x.id) === String(targetTx.account));
                        if (p) p.yields = round2((p.yields || 0) + amt);
                    }
                } else if (targetTx.type === 'expense' && typeof adjustPocketBalance === 'function') {
                    adjustPocketBalance(targetTx.account, -amt);
                }
            }
        }
        if (targetTx._syncedParentExtra > 0 && targetTx.linkedToTransfer) {
                const parentInRestore = toRestore.some(item => String(item.id) === String(targetTx.linkedToTransfer));
                if (!parentInRestore) {
                    const parentTransfer = financeData.transactions.find(p => !p.isDeleted && String(p.id) === String(targetTx.linkedToTransfer) && p.type === 'transfer');
                    if (parentTransfer) {
                        parentTransfer.extraCharges = round2((parentTransfer.extraCharges || 0) + round2(targetTx._syncedParentExtra));
                    }
                }
                delete targetTx._syncedParentExtra;
            }
            if (targetTx._syncedParentSurcharge > 0 && targetTx.linkedToTransfer) {
                const parentExpInRestore = toRestore.some(item => String(item.id) === String(targetTx.linkedToTransfer));
                if (!parentExpInRestore) {
                    const parentExpense = financeData.transactions.find(p => !p.isDeleted && String(p.id) === String(targetTx.linkedToTransfer) && p.type === 'expense');
                    if (parentExpense) {
                        parentExpense.surchargeAmount = round2((parentExpense.surchargeAmount || 0) + round2(targetTx._syncedParentSurcharge));
                    }
                }
                delete targetTx._syncedParentSurcharge;
            }
        delete targetTx.isDeleted;
        delete targetTx.deletedAt;
        delete targetTx.deletedWithParent;
    });

    localStorage.setItem('myFinances', JSON.stringify(financeData));
    if (typeof renderTrashModal === 'function') renderTrashModal();
    updateDashboard();
    if (typeof updateTrashBadge === 'function') updateTrashBadge();
};

window.permanentlyDeleteTx = (txId) => {
    if (typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Eliminar Movimiento',
            subtitle: 'Acción irreversible',
            message: '¿Eliminar este movimiento <b>definitivamente</b>? Esta acción no se puede deshacer.',
            confirmText: 'Sí, eliminar',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: () => {
                const rootPurgeTx = financeData.transactions.find(t => String(t.id) === String(txId));
                const purgeGrp = rootPurgeTx?.restructureGroupId ? String(rootPurgeTx.restructureGroupId) : '';
                const toPurge = financeData.transactions.filter(t =>
                    String(t.id) === String(txId) ||
                    String(t.deletedWithParent) === String(txId) ||
                    (purgeGrp && String(t.restructureGroupId || '') === purgeGrp)
                );
                const purgeIds = new Set(toPurge.map(t => String(t.id)));
                const createdAccIdsToCheck = toPurge.filter(t => t.createdAccountId).map(t => String(t.createdAccountId));
                toPurge.forEach(t => {
                    if (t.attachmentId) window.LumenDB?.deleteAttachment?.(t.attachmentId)?.catch?.(() => {});
                    window.LumenDB?.deleteAttachmentsByTxId?.(t.id)?.catch?.(() => {});
                });
                financeData.transactions = financeData.transactions.filter(t => !purgeIds.has(String(t.id)));
                createdAccIdsToCheck.forEach(cAccId => {
                    const stillUsed = financeData.transactions.some(t => String(t.account) === cAccId || String(t.toAccount) === cAccId);
                    if (!stillUsed) {
                        financeData.customAccounts = (financeData.customAccounts || []).filter(a => String(a.id) !== cAccId || a.createdByRestructureTxId === undefined);
                    }
                });

                localStorage.setItem('myFinances', JSON.stringify(financeData));
                if (typeof renderTrashModal === 'function') renderTrashModal();
                if (typeof updateTrashBadge === 'function') updateTrashBadge();
            }
        });
    } else {
        // Fallback de seguridad
        if (!confirm('¿Eliminar este movimiento definitivamente? Esta acción no se puede deshacer.')) return;
        const toPurge = financeData.transactions.filter(t =>
            String(t.id) === String(txId) || String(t.deletedWithParent) === String(txId)
        );
        toPurge.forEach(t => {
            window.LumenDB?.deleteAttachmentsByTxId?.(t.id)?.catch?.(() => {});
        });
        financeData.transactions = financeData.transactions.filter(t => 
            String(t.id) !== String(txId) && String(t.deletedWithParent) !== String(txId)
        );
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        if (typeof renderTrashModal === 'function') renderTrashModal();
        if (typeof updateTrashBadge === 'function') updateTrashBadge();
    }
};

window.updateTrashBadge = () => {
    const count = financeData.transactions.filter(t => t.isDeleted).length;
    const badge = document.getElementById('drawer-trash-badge');
    if (badge) {
        badge.innerText = count;
        badge.classList.toggle('hidden', count === 0);
    }
};

document.getElementById('drawer-trash')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
    const trashModal = document.getElementById('trash-modal');
    if (trashModal) {
        document.body.appendChild(trashModal);
        trashModal.classList.remove('hidden');
        if (typeof renderTrashModal === 'function') renderTrashModal();
    }
}, true);

window.renderTrashModal = () => {
    const container = document.getElementById('trash-list-container');
    const countLabel = document.getElementById('trash-count-label');
    const emptyBtn = document.getElementById('btn-empty-trash');
    if (!container) return;

    const deletedTxs = financeData.transactions
        .filter(t => t.isDeleted)
        .sort((a, b) => (b.deletedAt || b.id) - (a.deletedAt || a.id));

    if (countLabel) countLabel.innerText = `${deletedTxs.length} elemento${deletedTxs.length !== 1 ? 's' : ''}`;
    if (emptyBtn) emptyBtn.classList.toggle('hidden', deletedTxs.length === 0);

    if (deletedTxs.length === 0) {
        container.innerHTML = `<div class="extra-widget-empty" style="padding:32px 12px;">La papelera está vacía.</div>`;
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    container.innerHTML = deletedTxs.map(t => {
        const sign = t.type === 'income' ? '+' : (t.type === 'expense' ? '-' : '');
        const colorCls = t.type === 'income' ? 'positive' : (t.type === 'expense' ? 'negative' : 'accent');
        const safeDesc = esc(stripLeadingEmoji(t.description));
        const safeAcc = esc(stripLeadingEmoji(getAccountObj(t.account).name));
        const safeDate = esc(t.date || '');
        const safeId = escA(t.id);
        return `
            <article class="trash-mate-row" style="margin-bottom:0;">
                <div class="trash-mate-copy">
                    <strong style="display:block; font-size:0.8438rem; font-weight:700; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${safeDesc}</strong>
                    <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">${safeAcc}${safeDate ? ` · ${safeDate}` : ''}</small>
                    <strong class="${colorCls} privacy-sensitive" style="font-size:0.8125rem; font-weight:800; margin-top:2px;">${sign}${formatMoneyHtml(t.amount)}</strong>
                </div>
                <div class="trash-mate-actions">
                    <button type="button" data-trash-restore="${safeId}" class="trash-restore-btn">Restaurar</button>
                    <button type="button" data-trash-perm-del="${safeId}" class="btn-icon-only" style="width:34px; height:34px; color:var(--sem-danger); border-color:transparent; background:var(--sem-danger-soft); font-size:0.75rem; font-weight:800;" title="Eliminar definitivamente" aria-label="Eliminar definitivamente">✕</button>
                </div>
            </article>
        `;
    }).join('');
};

document.addEventListener('click', (e) => {
    const delBtn = e.target.closest('#delete-btn');
    if (delBtn) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const editId = document.getElementById('edit-id')?.value;
        if (!editId) return;

        if (typeof window.openBentoConfirmModal === 'function') {
            window.openBentoConfirmModal({
                title: 'Mover a la Papelera',
                subtitle: 'Borrado seguro',
                message: '¿Deseas mover este movimiento a la papelera de reciclaje? Podrás restaurarlo después si lo necesitas.',
                confirmText: 'Mover a papelera',
                cancelText: 'Cancelar',
                danger: true,
                onConfirm: () => {
                    moveTxToTrash(editId);
                }
            });
        } else {
            moveTxToTrash(editId);
        }
    }
}, true);

document.getElementById('btn-empty-trash')?.addEventListener('click', () => {
    const count = financeData.transactions.filter(t => t.isDeleted).length;
    if (count === 0) return;

    const executeEmptyTrash = () => {
        financeData.transactions.filter(t => t.isDeleted).forEach(t => {
            if (t.attachmentId) window.LumenDB?.deleteAttachment?.(t.attachmentId)?.catch?.(() => {});
            window.LumenDB?.deleteAttachmentsByTxId?.(t.id)?.catch?.(() => {});
        });
        financeData.transactions = financeData.transactions.filter(t => !t.isDeleted);
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        renderTrashModal();
        updateTrashBadge();
    };

    if (typeof window.openBentoConfirmModal === 'function') {
        window.openBentoConfirmModal({
            title: 'Vaciar Papelera',
            subtitle: 'Acción irreversible',
            message: `¿Vaciar la papelera y eliminar definitivamente <b>${count} movimiento${count !== 1 ? 's' : ''}</b>? Esta acción no se puede deshacer.`,
            confirmText: 'Sí, vaciar',
            cancelText: 'Cancelar',
            danger: true,
            onConfirm: executeEmptyTrash
        });
    } else if (confirm(`¿Vaciar la papelera y eliminar definitivamente ${count} movimiento(s)?`)) {
        executeEmptyTrash();
    }
});

// --- SISTEMA DE ETIQUETAS #TAGS Y CLONACIÓN DE MOVIMIENTOS ---
window.filterByTxTag = (tag, event) => {
    if (event) event.stopPropagation();
    const targetQuery = `#${String(tag).toLowerCase()}`;
    const searchInput = document.getElementById('history-search-input');

    if (historySearchQuery.toLowerCase() !== targetQuery) {
        historySearchQuery = targetQuery;
        if (searchInput) searchInput.value = targetQuery;
    } else if (event) {
        historySearchQuery = '';
        if (searchInput) searchInput.value = '';
    }
    
    forceCloseAllModals();
    window.switchMainTab?.('movements', { preserveScroll: true });
    updateDashboard();

    const topMovEl = document.getElementById('movements-page-view') || document.getElementById('transaction-list');
    if (topMovEl) topMovEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const normalizeManagedTag = (raw) => {
    const cleaned = String(raw || '').trim();
    if (!cleaned) return '';
    if (typeof extractTransactionTags === 'function') {
        const extracted = extractTransactionTags(cleaned.startsWith('#') ? cleaned : `#${cleaned}`, '');
        if (Array.isArray(extracted) && extracted[0]) return extracted[0];
    }
    return cleaned
        .replace(/^#+/, '')
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9áéíóúñ_-]/gi, '')
        .slice(0, 32);
};

const collectGlobalTagsStats = () => {
    const map = new Map();
    const touch = (rawTag, kind) => {
        const tg = normalizeManagedTag(rawTag);
        if (!tg) return;
        let rec = map.get(tg);
        if (!rec) {
            rec = { tag: tg, txCount: 0, subCount: 0, tplCount: 0, total: 0 };
            map.set(tg, rec);
        }
        if (kind === 'tx') rec.txCount += 1;
        else if (kind === 'sub') rec.subCount += 1;
        else if (kind === 'tpl') rec.tplCount += 1;
        rec.total += 1;
    };

    (financeData.transactions || []).forEach((t) => {
        if (t && !t.isDeleted && Array.isArray(t.tags)) {
            t.tags.forEach((tg) => touch(tg, 'tx'));
        }
    });
    (financeData.subscriptions || []).forEach((s) => {
        if (s && Array.isArray(s.tags)) {
            s.tags.forEach((tg) => touch(tg, 'sub'));
        }
    });
    (financeData.templates || []).forEach((tp) => {
        if (tp && Array.isArray(tp.tags)) {
            tp.tags.forEach((tg) => touch(tg, 'tpl'));
        }
    });

    return Array.from(map.values()).sort((a, b) => (b.total - a.total) || a.tag.localeCompare(b.tag, 'es'));
};

const renameOrDeleteTagGlobally = (sourceTag, targetRaw = '') => {
    const fromTag = normalizeManagedTag(sourceTag);
    const toTag = targetRaw ? normalizeManagedTag(targetRaw) : '';
    if (!fromTag || (toTag && fromTag === toTag)) return { changed: 0 };

    const rewriteArr = (arr) => {
        if (!Array.isArray(arr) || arr.length === 0) return { mutated: false, next: arr };
        let mutated = false;
        const out = [];
        const seen = new Set();
        arr.forEach((raw) => {
            const norm = normalizeManagedTag(raw);
            if (!norm) return;
            if (norm === fromTag) {
                mutated = true;
                if (toTag && !seen.has(toTag)) {
                    seen.add(toTag);
                    out.push(toTag);
                }
            } else if (!seen.has(norm)) {
                seen.add(norm);
                out.push(norm);
            }
        });
        return { mutated, next: out };
    };

    let changed = 0;
    (financeData.transactions || []).forEach((t) => {
        if (!t || !Array.isArray(t.tags)) return;
        const res = rewriteArr(t.tags);
        if (res.mutated) {
            if (res.next.length > 0) t.tags = res.next;
            else delete t.tags;
            changed += 1;
        }
    });
    (financeData.subscriptions || []).forEach((s) => {
        if (!s || !Array.isArray(s.tags)) return;
        const res = rewriteArr(s.tags);
        if (res.mutated) {
            if (res.next.length > 0) s.tags = res.next;
            else delete s.tags;
            changed += 1;
        }
    });
    (financeData.templates || []).forEach((tp) => {
        if (!tp || !Array.isArray(tp.tags)) return;
        const res = rewriteArr(tp.tags);
        if (res.mutated) {
            if (res.next.length > 0) tp.tags = res.next;
            else delete tp.tags;
            changed += 1;
        }
    });

    if (changed > 0) {
        if (typeof historySearchQuery === 'string' && historySearchQuery.toLowerCase() === `#${fromTag}`) {
            historySearchQuery = toTag ? `#${toTag}` : '';
            const searchInp = document.getElementById('history-search-input');
            if (searchInp) searchInp.value = historySearchQuery;
        }
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        if (typeof renderTxModalTagSuggestions === 'function') renderTxModalTagSuggestions();
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        if (typeof updateDashboard === 'function') updateDashboard();
    }
    return { changed, fromTag, toTag };
};

window.openTagsManagerModal = () => {
    if (window.LumenSecurity?.isVaultLocked?.()) return;
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('tags')) {
        window.showLumenToast?.('Las etiquetas están disponibles en Modo Experto', 'info');
        return;
    }

    let modalEl = document.getElementById('tags-manager-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'tags-manager-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2645;';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell" style="max-width:440px;">
                <div class="sim-sheet-head">
                    <button type="button" class="sim-back-btn" data-lumen-auto-back="1" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>
                    <div class="sim-sheet-head-copy">
                        <h3>Gestor de Etiquetas</h3>
                        <small>Renombra, fusiona o limpia tus #etiquetas en lote</small>
                    </div>
                    <button type="button" id="close-tags-manager-btn" class="sim-close-x" aria-label="Cerrar">✕</button>
                </div>
                <div class="sim-sheet-body">
                    <div id="tags-manager-editor" class="glass-sub-box hidden" style="padding:12px; margin-bottom:12px; border-color:var(--accent-border);">
                        <strong id="tags-manager-editor-title" style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:4px;">Renombrar o fusionar</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-bottom:8px; line-height:1.35;">Si escribes una etiqueta que ya existe, se fusionarán sin crear duplicados.</small>
                        <input type="hidden" id="tags-manager-source-val">
                        <input type="text" id="tags-manager-target-input" autocomplete="off" maxlength="32" placeholder="Nueva etiqueta (ej. vacaciones)" style="width:100%; font-size:max(16px, 1rem) !important; margin-bottom:9px;">
                        <div style="display:grid; grid-template-columns:1fr 1.3fr; gap:8px;">
                            <button type="button" id="btn-tags-mgr-cancel-edit" class="btn btn-secondary" style="min-height:38px; font-size:0.75rem;">Cancelar</button>
                            <button type="button" id="btn-tags-mgr-apply-edit" class="btn btn-primary" style="min-height:38px; font-size:0.75rem;">Aplicar cambio</button>
                        </div>
                    </div>
                    <div id="tags-manager-list" style="display:flex; flex-direction:column; gap:8px;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        const closeMgr = () => {
            modalEl.classList.add('hidden');
            modalEl.querySelector('#tags-manager-editor')?.classList.add('hidden');
            const inp = modalEl.querySelector('#tags-manager-target-input');
            if (inp) inp.value = '';
        };

        modalEl.querySelector('#close-tags-manager-btn')?.addEventListener('click', closeMgr);
        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl) {
                closeMgr();
                return;
            }
            const filterBtn = ev.target.closest('[data-mgr-filter-tag]');
            if (filterBtn) {
                const tg = filterBtn.getAttribute('data-mgr-filter-tag');
                closeMgr();
                if (tg && typeof window.filterByTxTag === 'function') window.filterByTxTag(tg);
                return;
            }
            const editBtn = ev.target.closest('[data-mgr-edit-tag]');
            if (editBtn) {
                const srcTag = editBtn.getAttribute('data-mgr-edit-tag') || '';
                const edBox = modalEl.querySelector('#tags-manager-editor');
                const titleEl = modalEl.querySelector('#tags-manager-editor-title');
                const srcInp = modalEl.querySelector('#tags-manager-source-val');
                const trgInp = modalEl.querySelector('#tags-manager-target-input');
                if (edBox && srcInp && trgInp) {
                    srcInp.value = srcTag;
                    trgInp.value = srcTag;
                    if (titleEl) titleEl.textContent = `Renombrar o fusionar #${srcTag}`;
                    edBox.classList.remove('hidden');
                    trgInp.focus();
                    trgInp.select();
                }
                return;
            }
            const delBtn = ev.target.closest('[data-mgr-delete-tag]');
            if (delBtn) {
                const srcTag = delBtn.getAttribute('data-mgr-delete-tag') || '';
                const cnt = Number(delBtn.getAttribute('data-mgr-count') || 0);
                const runDelete = () => {
                    const res = renameOrDeleteTagGlobally(srcTag, '');
                    window.showLumenToast?.(
                        res.changed > 0
                            ? `Etiqueta #${srcTag} retirada de ${res.changed} ${res.changed === 1 ? 'registro' : 'registros'}`
                            : 'No se encontraron cambios',
                        'success'
                    );
                    renderTagsManagerList();
                };
                if (typeof window.openBentoConfirmModal === 'function') {
                    window.openBentoConfirmModal({
                        title: `Quitar #${srcTag}`,
                        subtitle: `${cnt} ${cnt === 1 ? 'registro asociado' : 'registros asociados'}`,
                        message: `Se retirará la etiqueta <b>#${(window.escapeHtml || String)(srcTag)}</b> de tus movimientos, recurrentes y plantillas. Tus movimientos no se borrarán.`,
                        confirmText: 'Sí, quitar',
                        cancelText: 'Cancelar',
                        danger: true,
                        onConfirm: runDelete
                    });
                } else {
                    runDelete();
                }
            }
        });

        modalEl.querySelector('#btn-tags-mgr-cancel-edit')?.addEventListener('click', () => {
            modalEl.querySelector('#tags-manager-editor')?.classList.add('hidden');
        });
        modalEl.querySelector('#btn-tags-mgr-apply-edit')?.addEventListener('click', () => {
            const srcTag = modalEl.querySelector('#tags-manager-source-val')?.value || '';
            const rawTarget = modalEl.querySelector('#tags-manager-target-input')?.value || '';
            const nextTag = normalizeManagedTag(rawTarget);
            if (!nextTag) {
                window.showLumenToast?.('Escribe un nombre válido para la etiqueta', 'warning');
                return;
            }
            if (nextTag === srcTag) {
                modalEl.querySelector('#tags-manager-editor')?.classList.add('hidden');
                return;
            }
            const res = renameOrDeleteTagGlobally(srcTag, nextTag);
            modalEl.querySelector('#tags-manager-editor')?.classList.add('hidden');
            window.showLumenToast?.(
                `#${srcTag} actualizada a #${nextTag} en ${res.changed} ${res.changed === 1 ? 'registro' : 'registros'}`,
                'success'
            );
            renderTagsManagerList();
        });
    }

    const renderTagsManagerList = () => {
        const listEl = modalEl.querySelector('#tags-manager-list');
        if (!listEl) return;
        const stats = collectGlobalTagsStats();
        if (stats.length === 0) {
            listEl.innerHTML = `
                <div class="sim-empty-state">
                    <span class="sim-empty-icon">${typeof renderIcon === 'function' ? renderIcon('tag', 18) : '#'}</span>
                    <strong>Aún no tienes etiquetas creadas</strong>
                    <small>Agrega #etiquetas en tus movimientos, programados o recurrentes para agrupar viajes, proyectos o reembolsos.</small>
                </div>
            `;
            return;
        }
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        listEl.innerHTML = stats.map((it) => {
            const parts = [];
            if (it.txCount > 0) parts.push(`${it.txCount} mov.`);
            if (it.subCount > 0) parts.push(`${it.subCount} rec.`);
            if (it.tplCount > 0) parts.push(`${it.tplCount} plant.`);
            return `
                <div class="glass-sub-box" style="margin:0; padding:10px 12px; display:flex; align-items:center; justify-content:space-between; gap:10px;">
                    <div style="min-width:0; flex:1;">
                        <button type="button" data-mgr-filter-tag="${escA(it.tag)}" style="background:none; border:none; padding:0; text-align:left; font-size:0.8438rem; font-weight:800; color:var(--accent); cursor:pointer; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">#${esc(it.tag)}</button>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:2px;">${esc(parts.join(' · '))}</small>
                    </div>
                    <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                        <button type="button" class="mini-action-btn" data-mgr-edit-tag="${escA(it.tag)}" style="padding:4px 9px; font-size:0.6875rem;">Editar</button>
                        <button type="button" class="mini-action-btn" data-mgr-delete-tag="${escA(it.tag)}" data-mgr-count="${it.total}" style="padding:4px 9px; font-size:0.6875rem; color:var(--negative);">Quitar</button>
                    </div>
                </div>
            `;
        }).join('');
    };

    renderTagsManagerList();
    modalEl.classList.remove('hidden');
};

window.addEventListener('lumen:vault-locked', () => {
    document.getElementById('tags-manager-modal')?.remove();
});

const renderHistoryTagsUI = (monthId, filteredTxs) => {
    const stripEl = document.getElementById('history-tags-strip');
    const summaryEl = document.getElementById('history-tag-summary');

    if (stripEl) {
        const monthTagCounts = {};
        financeData.transactions.forEach(t => {
            if (!t.isDeleted && getTxMonthId(t) === monthId && Array.isArray(t.tags)) {
                t.tags.forEach(tg => {
                    monthTagCounts[tg] = (monthTagCounts[tg] || 0) + 1;
                });
            }
        });
        const monthTags = Object.keys(monthTagCounts).sort((a, b) => monthTagCounts[b] - monthTagCounts[a]);

        if (monthTags.length === 0) {
            stripEl.classList.add('hidden');
            stripEl.innerHTML = '';
        } else {
            stripEl.classList.remove('hidden');
            const activeClean = historySearchQuery.startsWith('#') ? historySearchQuery.slice(1).toLowerCase() : '';
            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            const escA = window.escapeAttr || esc;
            const tagsHtml = monthTags.map(tg => {
                const isActive = activeClean === tg.toLowerCase();
                return `<button type="button" class="pill-btn ${isActive ? 'active' : ''}" style="font-size:0.6562rem; padding:4px 9px;" data-filter-tag="${escA(tg)}">#${esc(tg)} (${monthTagCounts[tg]})</button>`;
            }).join('');
            const mgrBtnHtml = `<button type="button" class="pill-btn" data-lumen-cmd="openTagsManagerModal" data-track="tags_open_manager" style="font-size:0.6562rem; padding:4px 9px; border-style:dashed; color:var(--accent);">Gestionar</button>`;
            stripEl.innerHTML = `${tagsHtml}${mgrBtnHtml}`;
        }
    }

    if (summaryEl) {
        if (historySearchQuery.startsWith('#') && historySearchQuery.length > 1) {
            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            const escA = window.escapeAttr || esc;
            const tagLabel = historySearchQuery;
            let tagInc = 0, tagExp = 0, tagRefunds = 0;
                filteredTxs.forEach(t => {
                    if (!t || t.isAdjustment) return;
                    if (t.type === 'income' && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_'))) return;
                    if (t.type === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return;
                    const amt = t.status === 'pending'
                        ? round2((t.amount > 0 ? t.amount : (t.budgetedAmount || 0)) + round2(t.surchargeAmount || 0))
                        : round2(t.amount);
                    if (t.type === 'income') {
                        if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) {
                            tagRefunds = round2(tagRefunds + amt);
                        } else {
                            tagInc = round2(tagInc + amt);
                        }
                    } else if (t.type === 'expense') {
                        tagExp = round2(tagExp + amt);
                    } else if (t.type === 'transfer' && t.status !== 'pending' && round2(t.realizedIncomeAmt || 0) > 0) {
                        tagInc = round2(tagInc + round2(t.realizedIncomeAmt));
                    }
                });
                const netTagExp = Math.max(0, round2(tagExp - tagRefunds));
                const pureRefundOnly = tagInc === 0 && tagExp === 0 && tagRefunds > 0;
                const displayTotal = pureRefundOnly
                    ? `<strong class="positive">Reembolsado: ${formatMoney(tagRefunds)}</strong>`
                    : (tagInc > 0 && netTagExp > 0
                        ? `<span class="positive">+${formatCompact(tagInc)}</span> / <span class="negative">-${formatCompact(netTagExp)}</span>`
                        : (tagInc > 0
                            ? `<strong class="positive">+${formatMoney(tagInc)}</strong>`
                            : `<strong class="negative">${netTagExp > 0 ? '-' : ''}${formatMoney(netTagExp)}</strong>`));

            summaryEl.classList.remove('hidden');
            summaryEl.innerHTML = `
                <div style="min-width:0;">
                    <strong style="color:var(--accent); display:block;">Resumen ${esc(tagLabel)} (${filteredTxs.length})</strong>
                    <div style="margin-top:2px;">Total acumulado: ${displayTotal}</div>
                </div>
                <button type="button" class="mini-action-btn" data-filter-tag="${escA(tagLabel.slice(1))}">✕ Limpiar</button>
            `;
        } else {
            summaryEl.classList.add('hidden');
            summaryEl.innerHTML = '';
        }
    }
};

const renderTxModalTagSuggestions = () => {
    const box = document.getElementById('trans-tags-suggestions');
    const input = document.getElementById('trans-tags');
    if (!box || !input) return;

    const topTags = getAllUsedTags().slice(0, 8);
    if (topTags.length === 0) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
    }

    const currentSelected = new Set(extractTransactionTags(input.value, ''));
    box.classList.remove('hidden');
    const escTag = window.escapeHtml || ((s) => String(s ?? ''));
    const escTagAttr = window.escapeAttr || escTag;
    box.innerHTML = topTags.map(({ tag }) => {
        const isSel = currentSelected.has(tag);
        return `<button type="button" class="tag-suggestion-chip ${isSel ? 'selected' : ''}" data-suggest-tag="${escTagAttr(tag)}">#${escTag(tag)}</button>`;
    }).join('');
};

document.getElementById('trans-tags')?.addEventListener('input', renderTxModalTagSuggestions);

document.getElementById('trans-tags-suggestions')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-suggest-tag]');
    const input = document.getElementById('trans-tags');
    if (!chip || !input) return;

    const clickedTag = chip.getAttribute('data-suggest-tag');
    const current = new Set(extractTransactionTags(input.value, ''));
    if (current.has(clickedTag)) current.delete(clickedTag);
    else current.add(clickedTag);

    input.value = Array.from(current).map(tg => `#${tg}`).join(' ');
    renderTxModalTagSuggestions();
});



(() => {
    let pendingViewMode = 'grouped'; // 'grouped' | 'real_only'
    let pendingAccordionOpen = false;

    window.addEventListener('lumen:vault-locked', () => {
        pendingViewMode = 'grouped';
        pendingAccordionOpen = false;
        document.getElementById('history-pending-mode-bar')?.remove();
    });

    const syncPendingModeFilterBar = (listEl, totalPendingInView, activeFilter) => {
        const host = listEl?.parentElement;
        if (!host) return;

        const allowPendingBar = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('history_pending_batch');
        let bar = document.getElementById('history-pending-mode-bar');
        if (!allowPendingBar) {
            pendingViewMode = 'grouped';
            if (bar) {
                bar.setAttribute('data-min-mode', 'intermediate');
                bar.classList.add('hidden');
            }
            return;
        }

        const showBar = totalPendingInView > 0 || activeFilter === 'pending' || pendingViewMode === 'real_only';

        if (!showBar) {
            bar?.classList.add('hidden');
            return;
        }

        if (!bar) {
            bar = document.createElement('div');
            bar.id = 'history-pending-mode-bar';
            bar.className = 'history-pending-mode-bar';
            bar.setAttribute('data-min-mode', 'intermediate');
            listEl.insertAdjacentElement('beforebegin', bar);

            bar.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-pend-mode]');
                if (!btn) return;
                ev.preventDefault();
                const mode = btn.getAttribute('data-pend-mode');

                if (mode === 'only_pending') {
                    pendingViewMode = 'grouped';
                    const nativePendBtn = document.querySelector('.filter-pills-row .pill-btn[data-filter="pending"]');
                    if (nativePendBtn && !nativePendBtn.classList.contains('active')) {
                        nativePendBtn.click();
                        return;
                    }
                    if (typeof activeHistoryFilter !== 'undefined') activeHistoryFilter = 'pending';
                } else {
                    pendingViewMode = mode === 'real_only' ? 'real_only' : 'grouped';
                    if (typeof activeHistoryFilter !== 'undefined' && activeHistoryFilter === 'pending') {
                        const nativeAllBtn = document.querySelector('.filter-pills-row .pill-btn[data-filter="all"]');
                        if (nativeAllBtn) {
                            nativeAllBtn.click();
                            return;
                        }
                        activeHistoryFilter = 'all';
                    }
                }
                if (typeof updateDashboard === 'function') updateDashboard();
            });
        }

        bar.classList.remove('hidden');
        const isOnlyPending = activeFilter === 'pending';
        const isRealOnly = !isOnlyPending && pendingViewMode === 'real_only';
        const isGrouped = !isOnlyPending && !isRealOnly;
        const countSuffix = totalPendingInView > 0 ? ` (${totalPendingInView})` : '';

        bar.innerHTML = `
            <button type="button" class="pill-btn ${isGrouped ? 'active' : ''}" data-pend-mode="grouped" style="font-size:0.6875rem; padding:5px 11px;">Pendientes plegados${countSuffix}</button>
            <button type="button" class="pill-btn ${isRealOnly ? 'active' : ''}" data-pend-mode="real_only" style="font-size:0.6875rem; padding:5px 11px;">Solo reales</button>
            <button type="button" class="pill-btn ${isOnlyPending ? 'active' : ''}" data-pend-mode="only_pending" style="font-size:0.6875rem; padding:5px 11px;">Solo pendientes${countSuffix}</button>
        `;
    };

    const buildPendingAccordionNode = (pendingNodes) => {
        let incCount = 0;
        let expCount = 0;
        let incSum = 0;
        let expSum = 0;

        pendingNodes.forEach((li) => {
            const idStr = String(li.getAttribute('data-id') || '');
            const tx = (financeData?.transactions || []).find((t) => !t.isDeleted && String(t.id) === idStr);
            if (tx) {
                const amt = round2(tx.budgetedAmount || tx.amount || 0);
                if (tx.type === 'income') { incCount += 1; incSum = round2(incSum + amt); }
                else if (tx.type === 'expense') { expCount += 1; expSum = round2(expSum + amt); }
            } else {
                expCount += 1;
            }
        });

        const parts = [];
        if (incCount > 0) parts.push(`${incCount} ${incCount === 1 ? 'entrada' : 'entradas'}${incSum > 0 ? ` (+${formatCompact(incSum)})` : ''}`);
        if (expCount > 0) parts.push(`${expCount} ${expCount === 1 ? 'salida' : 'salidas'}${expSum > 0 ? ` (-${formatCompact(expSum)})` : ''}`);
        const subText = parts.length > 0 ? parts.join(' · ') : 'Toca para desplegar o confirmar';

        const wrapLi = document.createElement('li');
        wrapLi.className = 'history-pending-group-li';

        const details = document.createElement('details');
        details.className = 'pending-tx-accordion';
        if (pendingAccordionOpen) details.open = true;
        details.addEventListener('toggle', () => {
            pendingAccordionOpen = details.open;
        });

        const clockSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
        const chevSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

        const summary = document.createElement('summary');
        summary.className = 'pending-tx-summary';
        summary.innerHTML = `
            <span class="pending-tx-sum-left">
                <span class="pending-tx-icon-box">${clockSvg}</span>
                <span class="pending-tx-copy">
                    <strong>Programados y pendientes</strong>
                    <small class="privacy-sensitive">${subText}</small>
                </span>
            </span>
            <span class="pending-tx-sum-right">
                <span class="pending-tx-pill">${pendingNodes.length} ${pendingNodes.length === 1 ? 'pendiente' : 'pendientes'}</span>
                <span class="pending-tx-chev">${chevSvg}</span>
            </span>
        `;

        const body = document.createElement('div');
        body.className = 'pending-tx-body';
        const subUl = document.createElement('ul');
        subUl.className = 'history-list pending-tx-sublist';
        pendingNodes.forEach((node) => subUl.appendChild(node));
        body.appendChild(subUl);

        details.appendChild(summary);
        details.appendChild(body);
        wrapLi.appendChild(details);
        return wrapLi;
    };

    const syncHistorySurfaceModeMarkers = () => {
        const allowPendingBatch = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('history_pending_batch');
        const allowTags = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tags');

        const setMin = (el, minM) => {
            if (el && el.getAttribute('data-min-mode') !== minM) {
                el.setAttribute('data-min-mode', minM);
            }
        };

        setMin(document.getElementById('btn-toggle-batch-select'), 'intermediate');
        setMin(document.getElementById('btn-toggle-clear-mode'), 'intermediate');
        setMin(document.getElementById('history-pending-mode-bar'), 'intermediate');
        document.querySelectorAll('.filter-pills-row .pill-btn[data-filter="pending"]').forEach((b) => setMin(b, 'intermediate'));

        setMin(document.getElementById('history-tags-strip'), 'expert');
        setMin(document.getElementById('history-tag-summary'), 'expert');
        document.querySelectorAll('#transaction-list .tx-tags-row').forEach((row) => setMin(row, 'expert'));

        // Adaptar grilla Bento (Estado / Etiqueta) a 1 columna limpia fuera de Modo Experto
        document.querySelectorAll('.history-bento-filters-grid').forEach((grid) => {
            const triggers = Array.from(grid.querySelectorAll('.history-bento-trigger'));
            let visibleCount = 0;
            triggers.forEach((btn) => {
                const probe = `${btn.id || ''} ${btn.getAttribute('data-bento-kind') || ''} ${btn.getAttribute('data-filter-kind') || ''} ${btn.textContent || ''}`;
                if (/etiqueta|#[a-z0-9_-]/i.test(probe)) {
                    setMin(btn, 'expert');
                    if (allowTags) visibleCount += 1;
                } else {
                    visibleCount += 1;
                }
            });
            grid.classList.toggle('is-single-col', visibleCount <= 1 || !allowTags);
        });

        if (!allowPendingBatch) {
            document.getElementById('batch-actions-toolbar')?.classList.add('hidden');
            document.getElementById('clear-mode-banner')?.classList.add('hidden');
        }
    };

    const sanitizeHistoryStateForActiveMode = () => {
        const allowPendingBatch = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('history_pending_batch');
        const allowTags = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('tags');

        if (!allowPendingBatch) {
            if (isBatchSelectMode) {
                isBatchSelectMode = false;
                selectedBatchIds.clear();
            }
            if (typeof isClearModeActive !== 'undefined' && isClearModeActive) {
                isClearModeActive = false;
                document.getElementById('btn-toggle-clear-mode')?.classList.remove('active');
                document.getElementById('clear-mode-banner')?.classList.add('hidden');
            }
            if (typeof activeHistoryFilter !== 'undefined' && activeHistoryFilter === 'pending') {
                activeHistoryFilter = 'all';
                document.querySelectorAll('.pill-btn[data-filter]').forEach((b) => {
                    b.classList.toggle('active', b.getAttribute('data-filter') === 'all');
                });
            }
        }

        if (!allowTags && typeof historySearchQuery === 'string' && historySearchQuery.trim().startsWith('#')) {
            const tripActive = Boolean(typeof financeData === 'object' && financeData?.tripMode?.active);
            if (!tripActive) {
                historySearchQuery = '';
                const sInp = document.getElementById('history-search-input');
                if (sInp && sInp.value.trim().startsWith('#')) sInp.value = '';
            }
        }
    };

    if (typeof window.filterByTxTag === 'function' && !window.filterByTxTag._modeGuarded) {
        const _origFilterByTag = window.filterByTxTag;
        const guardedFilterByTag = function (...args) {
            if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('tags')) return;
            return _origFilterByTag.apply(this, args);
        };
        guardedFilterByTag._modeGuarded = true;
        window.filterByTxTag = guardedFilterByTag;
    }

    document.addEventListener('click', (ev) => {
        if (ev.target.closest('.history-bento-trigger')) {
            requestAnimationFrame(() => {
                const modal = document.getElementById('history-bento-filter-modal');
                if (!modal) return;
                modal.querySelectorAll('button, [role="option"]').forEach((opt) => {
                    const val = `${opt.getAttribute('data-filter-val') || ''} ${opt.getAttribute('data-value') || ''} ${opt.getAttribute('data-filter') || ''}`.trim().toLowerCase();
                    const txt = (opt.textContent || '').trim().toLowerCase();
                    if (val === 'pending' || /^pendientes\b|^por confirmar\b/.test(txt)) {
                        opt.setAttribute('data-min-mode', 'intermediate');
                    }
                });
            });
        }
    });

    if (typeof window.renderTransactionHistory === 'function' && !window.renderTransactionHistory._packCPatched) {
        const _baseRenderHistory = window.renderTransactionHistory;
        const wrappedHistoryWithPendingCollapse = function (...args) {
            sanitizeHistoryStateForActiveMode();
            const res = _baseRenderHistory.apply(this, args);
            const listEl = document.getElementById('transaction-list');
            if (!listEl) return res;

            const activeFilter = typeof activeHistoryFilter !== 'undefined' ? activeHistoryFilter : 'all';
            const searchQ = String(
                (typeof historySearchQuery !== 'undefined' && historySearchQuery) ||
                document.getElementById('history-search-input')?.value ||
                ''
            ).trim();

            const pendingNodes = Array.from(listEl.children).filter((el) => el.classList?.contains('pending-item'));
            syncPendingModeFilterBar(listEl, pendingNodes.length, activeFilter);

            const shouldInterceptPending = activeFilter !== 'pending' && !searchQ && !isBatchSelectMode && pendingNodes.length > 0;

            if (shouldInterceptPending) {
                pendingNodes.forEach((el) => el.remove());
            }

            if (typeof window._lumenEnhanceHistoryDOM === 'function') {
                window._lumenEnhanceHistoryDOM();
            }

            if (shouldInterceptPending) {
                const hasRealItems = Boolean(listEl.querySelector('li.history-item'));
                if (pendingViewMode === 'real_only') {
                    if (!hasRealItems) {
                        const emptyLi = document.createElement('li');
                        emptyLi.className = 'history-empty-real-note';
                        emptyLi.textContent = 'Aún no hay movimientos reales confirmados en este periodo.';
                        listEl.appendChild(emptyLi);
                    }
                } else {
                    const accNode = buildPendingAccordionNode(pendingNodes);
                    listEl.insertBefore(accNode, listEl.firstChild);
                    if (!hasRealItems) {
                        const noteLi = document.createElement('li');
                        noteLi.className = 'history-empty-real-note';
                        noteLi.textContent = 'Debajo aparecerán tus movimientos reales del mes apenas los registres o confirmes.';
                        listEl.appendChild(noteLi);
                    }
                }
            }

            syncHistorySurfaceModeMarkers();
            return res;
        };

        wrappedHistoryWithPendingCollapse._packCPatched = true;
        window.renderTransactionHistory = wrappedHistoryWithPendingCollapse;
    }

    window.addEventListener('lumen:mode-changed', () => {
        syncHistorySurfaceModeMarkers();
    });
})();

globalThis.LumenAppHistory = Object.freeze({
    moveTxToTrash: window.moveTxToTrash,
    restoreTxFromTrash: window.restoreTxFromTrash,
    permanentlyDeleteTx: window.permanentlyDeleteTx,
    updateTrashBadge: window.updateTrashBadge,
    renderTrashModal: window.renderTrashModal,
    filterByTxTag: window.filterByTxTag,
    renderHistoryTagsUI,
    renderTxModalTagSuggestions,
    confirmPendingTx: window.confirmPendingTx,
    renderTransactionHistory: window.renderTransactionHistory,
    setBatchSelectMode,
    getBatchState: () => ({ isBatchSelectMode, selectedBatchIds })
});
/* === BLOQUE 3B: FILTRO POR RANGO DE MONTO EN MOVIMIENTOS === */
(() => {
    'use strict';

    const PRESETS = Object.freeze({
        lte50k:   Object.freeze({ min: null, max: 50000,   label: '≤ $ 50k' }),
        '50k_200k': Object.freeze({ min: 50000, max: 200000, label: '$ 50k–$ 200k' }),
        gt200k:   Object.freeze({ min: 200000, max: null,  label: '> $ 200k' }),
        gt1m:     Object.freeze({ min: 1000000, max: null, label: '> $ 1M' })
    });

    const state = {
        min: null,
        max: null,
        presetKey: '',
        panelOpen: false
    };

    const r2 = (n) => (typeof round2 === 'function' ? round2(n) : Math.round((Number(n) || 0) * 100) / 100);

    const parseAmountFilterVal = (raw) => {
        if (raw === null || raw === undefined) return null;
        const txt = String(raw).trim();
        if (!txt) return null;
        let num = NaN;
        if (typeof parseMoneyInput === 'function') {
            num = parseMoneyInput(txt);
        } else {
            const clean = txt.replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.');
            num = parseFloat(clean);
        }
        if (!Number.isFinite(num) || num < 0) return null;
        return r2(num);
    };

    const getEffectiveTxAmount = (tx) => {
        if (!tx || typeof tx !== 'object') return 0;
        const base = tx.status === 'pending' ? (tx.budgetedAmount || tx.amount) : tx.amount;
        return Math.max(0, r2(Number(base) || 0));
    };

    const matchesAmountRange = (tx, range = state) => {
        const minV = (range && Number.isFinite(range.min)) ? range.min : null;
        const maxV = (range && Number.isFinite(range.max)) ? range.max : null;
        if (minV === null && maxV === null) return true;
        const amt = getEffectiveTxAmount(tx);
        if (minV !== null && amt < minV - 0.001) return false;
        if (maxV !== null && amt > maxV + 0.001) return false;
        return true;
    };

    const isActive = () => (state.min !== null || state.max !== null);

    const applyToTransactions = (txList, rangeOverride = null) => {
        if (!Array.isArray(txList)) return [];
        const rng = rangeOverride || state;
        const hasMin = rng && Number.isFinite(rng.min);
        const hasMax = rng && Number.isFinite(rng.max);
        if (!hasMin && !hasMax) return txList;
        return txList.filter((t) => matchesAmountRange(t, rng));
    };

    const formatCompactShort = (v) => {
        if (typeof formatCompact === 'function') return formatCompact(v);
        if (v >= 1000000) return `$ ${r2(v / 1000000)}M`;
        if (v >= 1000) return `$ ${Math.round(v / 1000)}k`;
        return `$ ${Math.round(v)}`;
    };

    const buildToggleLabel = () => {
        if (!isActive()) return 'Rango $';
        if (state.presetKey && PRESETS[state.presetKey]) return PRESETS[state.presetKey].label;
        if (state.min !== null && state.max !== null) return `${formatCompactShort(state.min)} – ${formatCompactShort(state.max)}`;
        if (state.min !== null) return `≥ ${formatCompactShort(state.min)}`;
        return `≤ ${formatCompactShort(state.max)}`;
    };

    const syncAmountFilterUI = () => {
        if (typeof document === 'undefined') return;
        const toggleBtn = document.getElementById('btn-toggle-amount-filter');
        const panel = document.getElementById('history-amount-filter-panel');
        if (toggleBtn) {
            toggleBtn.textContent = buildToggleLabel();
            toggleBtn.classList.toggle('active', isActive() || state.panelOpen);
            toggleBtn.setAttribute('aria-expanded', state.panelOpen ? 'true' : 'false');
        }
        if (panel) {
            panel.classList.toggle('hidden', !state.panelOpen);
            panel.querySelectorAll('.history-amt-chip[data-amt-preset]').forEach((b) => {
                b.classList.toggle('is-active', Boolean(state.presetKey) && b.getAttribute('data-amt-preset') === state.presetKey);
            });
        }
    };

    const setRange = ({ min = null, max = null, presetKey = '' } = {}, refresh = true) => {
        let nextMin = Number.isFinite(min) ? r2(min) : null;
        let nextMax = Number.isFinite(max) ? r2(max) : null;
        if (nextMin !== null && nextMax !== null && nextMin > nextMax) {
            const tmp = nextMin;
            nextMin = nextMax;
            nextMax = tmp;
        }
        state.min = nextMin;
        state.max = nextMax;
        state.presetKey = presetKey || '';
        syncAmountFilterUI();
        if (refresh && typeof updateDashboard === 'function') updateDashboard();
    };

    const reset = (refresh = true) => {
        state.min = null;
        state.max = null;
        state.presetKey = '';
        if (typeof document !== 'undefined') {
            const minInp = document.getElementById('history-amt-min');
            const maxInp = document.getElementById('history-amt-max');
            if (minInp) minInp.value = '';
            if (maxInp) maxInp.value = '';
        }
        syncAmountFilterUI();
        if (refresh && typeof updateDashboard === 'function') updateDashboard();
    };

    const bindAmountFilterEvents = () => {
        if (typeof document === 'undefined') return;
        const toggleBtn = document.getElementById('btn-toggle-amount-filter');
        const panel = document.getElementById('history-amount-filter-panel');
        if (!toggleBtn || !panel || panel.dataset.amtBound === '1') return;
        panel.dataset.amtBound = '1';

        toggleBtn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            state.panelOpen = !state.panelOpen;
            syncAmountFilterUI();
        });

        let inputDebounce = null;
        const syncInputsToState = () => {
            const minV = parseAmountFilterVal(document.getElementById('history-amt-min')?.value || '');
            const maxV = parseAmountFilterVal(document.getElementById('history-amt-max')?.value || '');
            setRange({ min: minV, max: maxV, presetKey: '' }, true);
        };

        ['history-amt-min', 'history-amt-max'].forEach((id) => {
            document.getElementById(id)?.addEventListener('input', () => {
                clearTimeout(inputDebounce);
                inputDebounce = setTimeout(syncInputsToState, 180);
            });
        });

        panel.addEventListener('click', (ev) => {
            const chip = ev.target.closest('.history-amt-chip[data-amt-preset]');
            if (chip) {
                const key = chip.getAttribute('data-amt-preset') || '';
                const preset = PRESETS[key];
                if (!preset) return;
                if (state.presetKey === key) {
                    reset(true);
                    return;
                }
                const minInp = document.getElementById('history-amt-min');
                const maxInp = document.getElementById('history-amt-max');
                const fmtInp = (v) => (v === null ? '' : (typeof formatNumberInput === 'function' ? formatNumberInput(v) : String(v)));
                if (minInp) minInp.value = fmtInp(preset.min);
                if (maxInp) maxInp.value = fmtInp(preset.max);
                setRange({ min: preset.min, max: preset.max, presetKey: key }, true);
                return;
            }
            if (ev.target.closest('#btn-clear-amount-filter')) {
                reset(true);
            }
        });

        window.addEventListener('lumen:vault-locked', () => {
            state.panelOpen = false;
            reset(false);
        });
    };

    globalThis.LumenHistoryAmountFilter = Object.freeze({
        PRESETS,
        parseAmountFilterVal,
        matchesAmountRange,
        applyToTransactions,
        isActive,
        getState: () => ({ ...state }),
        setRange,
        reset
    });

    if (typeof document !== 'undefined') {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindAmountFilterEvents, { once: true });
        else bindAmountFilterEvents();
    }
})();