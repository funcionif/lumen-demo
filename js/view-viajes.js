// ============================================================
// JS/VIEW-VIAJES.JS — MODO VIAJE (VISTA, MULTI-TRAMO Y REPARTO)
// Propósito único: interfaz del Módulo 10 (banner, configuración,
// abonos, liquidación, sobrante, integración con modal de gastos)
// y aislamiento visual de presupuesto durante viajes activos.
// ============================================================

// ==========================================
// AISLAMIENTO VISUAL DE PRESUPUESTO EN MODAL DE GASTO (MODO VIAJE)
// ==========================================
const syncTripBudgetIsolationInModal = () => {
    const modalEl = document.getElementById('transaction-modal');
    if (!modalEl || modalEl.classList.contains('hidden')) return;

    const trip = financeData.tripMode;
    const txType = (document.getElementById('type')?.value || 'expense').toLowerCase();
    const isIsolatedTrip = !!(trip && trip.active && trip.isolateBudget !== false && txType === 'expense');

    const infoBanner = document.getElementById('tx-budget-info-banner');
    if (infoBanner && isIsolatedTrip && !infoBanner.innerHTML.includes('Presupuesto aislado (Modo Viaje)')) {
        const st = typeof computeActiveTripStats === 'function'
            ? computeActiveTripStats()
            : { spent: 0, budget: 0, remaining: 0, slug: 'viaje' };

        const tripSubInfo = st.budget > 0
            ? `Tope viaje: ${formatMoney(st.budget)} • Quedan: <b>${formatMoney(st.remaining)}</b>`
            : `Acumulado en #${st.slug}: <b>${formatMoney(st.spent)}</b>`;

        infoBanner.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; font-size:0.7188rem; margin-bottom:4px;">
                <span style="color:#0ea5e9; font-weight:800; flex:1; min-width:0; line-height:1.2;">Presupuesto aislado (Modo Viaje)</span>
                <span style="font-size:0.625rem; font-weight:800; color:var(--sem-income); flex-shrink:0; text-align:right; background:var(--sem-income-soft); border:none; border-left:2.5px solid var(--sem-income); padding:0.125rem 0.4375rem 0.125rem 0.375rem; border-radius:0.1875rem 0.375rem 0.375rem 0.1875rem;">No suma al mes</span>
            </div>
            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35;">${tripSubInfo}</small>
        `;
    }

    // Ocultar la alerta de Diferencia / Variación del presupuesto mensual normal
    modalEl.querySelectorAll('.glass-sub-box, [id*="variance"], [id*="diff"]').forEach(el => {
        if (el.id === 'tx-budget-info-banner') return;
        if (el.textContent && el.textContent.includes('Variación:') && el.textContent.includes('Diferencia:')) {
            el.style.display = isIsolatedTrip ? 'none' : '';
        }
    });
};

const txBudgetBannerEl = document.getElementById('tx-budget-info-banner');
if (txBudgetBannerEl) {
    new MutationObserver(syncTripBudgetIsolationInModal).observe(txBudgetBannerEl, { childList: true, subtree: true });
}
['trans-category', 'amount', 'type'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', syncTripBudgetIsolationInModal);
    document.getElementById(id)?.addEventListener('input', syncTripBudgetIsolationInModal);
});

// ==========================================
// MÓDULO 10: MODO VIAJE (SUB-PRESUPUESTO AISLADO)
// ==========================================
const _fmtTripMoneyHtml = (val) => (typeof formatMoneyHtml === 'function' ? formatMoneyHtml(val) : formatMoney(val));

let _tripFormDraft = {
    legs: [],
    splitMode: 'equal',
    travelers: [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }]
};

const _resetTripFormDraft = (seedCfg = null) => {
    const cfg = seedCfg && typeof seedCfg === 'object'
        ? (typeof normalizeTripConfig === 'function' ? normalizeTripConfig(seedCfg) : seedCfg)
        : null;

    if (cfg && cfg.active) {
        _tripFormDraft = {
            legs: Array.isArray(cfg.legs) ? cfg.legs.map((l) => ({ ...l })) : [],
            splitMode: cfg.splitMode === 'custom' ? 'custom' : 'equal',
            travelers: Array.isArray(cfg.travelers) && cfg.travelers.length > 0
                ? cfg.travelers.map((t) => ({ ...t }))
                : [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }]
        };
    } else {
        _tripFormDraft = {
            legs: [],
            splitMode: 'equal',
            travelers: [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }]
        };
    }
};

window.addEventListener('lumen:vault-locked', () => {
    _resetTripFormDraft(null);
    ['trip-leg-currency-modal', 'trip-advance-modal', 'trip-settlement-modal', 'trip-shared-welcome-modal'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });
});

const _getTripCurrencyRateOriginLabel = (code) => {
    if (code === 'COP') return 'Moneda principal de tu app';
    if (Number(financeData?.tripMode?.customRates?.[code]) > 0) return 'Editada en este viaje';
    if (Number(financeData?.exchangeRates?.[code]) > 0) return 'Sincronizada en tu app';
    return 'Referencia offline · editable';
};

const _formatFxRateForInput = (rateVal) => {
    const num = Number(rateVal) || 0;
    if (num <= 0) return '';
    return num < 10 ? formatNumberInput(num, 4) : formatNumberInput(num, 2);
};

const _formatLegFxEquivText = (leg) => {
    if (!leg || !leg.currency || leg.currency === 'COP') return '';
    const bud = Math.max(0, round2(Number(leg.budget) || 0));
    const rate = Number(leg.rateToCop) || 0;
    if (bud <= 0 || rate <= 0) return '';
    const fxVal = bud / rate;
    const fxFmt = fxVal >= 100 ? formatNumberInput(Math.round(fxVal)) : formatNumberInput(round2(fxVal), 2);
    return `Equivale a ≈ ${fxFmt} ${leg.currency}`;
};

const _syncTripCatalogRatesOnline = async (btnEl = null) => {
    if (window.LumenSecurity?.isVaultLocked?.()) return false;
    if (!navigator.onLine) {
        if (typeof showBackupToast === 'function') showBackupToast('Sin conexión: usando tasas locales', true);
        return false;
    }

    const origHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
        btnEl.disabled = true;
        btnEl.textContent = 'Consultando...';
    }

    const fetchJsonWithTimeout = async (url, ms = 7000) => {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
        try {
            const resp = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
            return resp.ok ? await resp.json() : null;
        } catch (_) {
            return null;
        } finally {
            if (timer) clearTimeout(timer);
        }
    };

    try {
        const [trmArr, usdData] = await Promise.all([
            fetchJsonWithTimeout('https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=1&$order=vigenciadesde%20DESC'),
            fetchJsonWithTimeout('https://open.er-api.com/v6/latest/USD')
        ]);

        const trmVal = parseFloat(trmArr?.[0]?.valor);
        const apiCopVal = Number(usdData?.rates?.COP);
        const usdCop = (Number.isFinite(trmVal) && trmVal > 500 && trmVal < 50000)
            ? trmVal
            : ((Number.isFinite(apiCopVal) && apiCopVal > 500 && apiCopVal < 50000) ? apiCopVal : 0);

        if (!usdCop || !usdData?.rates) {
            if (typeof showBackupToast === 'function') showBackupToast('No se pudieron actualizar las tasas', true);
            return false;
        }

        const rPrecise = (v) => (typeof round4 === 'function' ? round4(v) : round2(v));
        if (!financeData.exchangeRates) financeData.exchangeRates = {};
        financeData.exchangeRates.USD = round2(usdCop);

        const codes = (typeof TRIP_CURRENCY_CATALOG === 'object' && TRIP_CURRENCY_CATALOG)
            ? Object.keys(TRIP_CURRENCY_CATALOG)
            : ['USD', 'EUR', 'CLP', 'PEN', 'MXN', 'BRL', 'ARS', 'GBP', 'CAD'];

        codes.forEach((code) => {
            if (code === 'COP' || code === 'USD') return;
            const perUsd = Number(usdData.rates[code]);
            if (Number.isFinite(perUsd) && perUsd > 0) {
                const rawRate = usdCop / perUsd;
                financeData.exchangeRates[code] = rawRate < 10 ? rPrecise(rawRate) : round2(rawRate);
            }
        });

        localStorage.setItem('myFinances', JSON.stringify(financeData));

        const usdInp = document.getElementById('rate-usd-input');
        const eurInp = document.getElementById('rate-eur-input');
        if (usdInp && financeData.exchangeRates.USD) usdInp.value = formatNumberInput(financeData.exchangeRates.USD, 2);
        if (eurInp && financeData.exchangeRates.EUR) eurInp.value = formatNumberInput(financeData.exchangeRates.EUR, 2);

        _tripFormDraft.legs.forEach((lg) => {
            if (lg.currency && lg.currency !== 'COP' && !lg._manualRateTyped && financeData.exchangeRates[lg.currency] > 0) {
                lg.rateToCop = financeData.exchangeRates[lg.currency];
            }
        });
        _renderTripLegsDraftUI();
        if (typeof showBackupToast === 'function') showBackupToast('34 monedas actualizadas en tu dispositivo');
        return true;
    } finally {
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.innerHTML = origHtml;
        }
    }
};

const _openTripLegCurrencySheet = (legId) => {
    if (window.LumenSecurity?.isVaultLocked?.()) return;
    const leg = _tripFormDraft.legs.find((l) => l.id === legId);
    if (!leg) return;

    let sheetModal = document.getElementById('trip-leg-currency-modal');
    if (!sheetModal) {
        sheetModal = document.createElement('div');
        sheetModal.id = 'trip-leg-currency-modal';
        sheetModal.className = 'modal hidden';
        sheetModal.setAttribute('role', 'dialog');
        sheetModal.setAttribute('aria-modal', 'true');
        sheetModal.style.zIndex = '1425';
        sheetModal.innerHTML = `
            <div class="bento-picker-sheet">
                <div class="bento-picker-handle" aria-hidden="true"></div>
                <div class="bento-picker-header">
                    <div>
                        <strong style="display:block; font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Moneda del destino</strong>
                        <small style="font-size:0.7188rem; color:var(--text-muted);">Elige la divisa local o actualiza tasas</small>
                    </div>
                    <button type="button" id="close-trip-leg-curr-sheet" class="mini-action-btn">Listo</button>
                </div>
                <div class="trip-curr-sheet-toolbar">
                    <input type="text" id="trip-curr-search-input" class="modal-input" placeholder="Buscar país o moneda (ej. Japón, EUR)...">
                    <button type="button" id="btn-sync-trip-sheet-rates" class="mini-action-btn" style="color:var(--accent); border-color:var(--accent-border); background:var(--accent-soft); min-height:38px;">Actualizar tasas</button>
                </div>
                <div class="bento-picker-scroll" id="trip-leg-curr-scroll"></div>
            </div>
        `;
        document.body.appendChild(sheetModal);
        sheetModal.addEventListener('click', (ev) => {
            if (ev.target === sheetModal || ev.target.closest('#close-trip-leg-curr-sheet')) {
                ev.stopPropagation();
                sheetModal.classList.add('hidden');
            }
        });
    }

    const normSearch = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const searchInp = sheetModal.querySelector('#trip-curr-search-input');
    if (searchInp) searchInp.value = '';

    const paintCurrencyOptions = () => {
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        const q = normSearch(searchInp?.value || '');
        const catalog = (typeof TRIP_CURRENCY_CATALOG === 'object' && TRIP_CURRENCY_CATALOG)
            ? Object.values(TRIP_CURRENCY_CATALOG)
            : [
                { code: 'COP', label: 'Peso colombiano', symbol: '$', defaultRateToCop: 1, countries: 'Colombia' },
                { code: 'USD', label: 'Dólar estadounidense', symbol: 'US$', defaultRateToCop: 4150, countries: 'USA' },
                { code: 'EUR', label: 'Euro', symbol: '€', defaultRateToCop: 4420, countries: 'Europa' }
            ];

        const filtered = q
            ? catalog.filter((c) => normSearch(`${c.code} ${c.label} ${c.countries || ''}`).includes(q))
            : catalog;

        const svgCheck = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
        const scrollEl = sheetModal.querySelector('#trip-leg-curr-scroll');
        if (!scrollEl) return;

        if (filtered.length === 0) {
            scrollEl.innerHTML = `<div style="padding:18px 8px; text-align:center; font-size:0.7812rem; color:var(--text-muted);">No encontramos monedas para "${esc(searchInp?.value || '')}".</div>`;
            return;
        }

        scrollEl.innerHTML = `<div class="hbf-group-card">${filtered.map((c) => {
            const isSel = c.code === leg.currency;
            const refRate = typeof resolveTripCurrencyRateToCop === 'function'
                ? resolveTripCurrencyRateToCop(c.code, 0, financeData?.tripMode)
                : c.defaultRateToCop;
            const originTxt = _getTripCurrencyRateOriginLabel(c.code);
            const fmtRef = refRate < 10 ? `$ ${_formatFxRateForInput(refRate)}` : formatMoney(refRate);
            const rateTxt = c.code === 'COP'
                ? originTxt
                : `1 ${c.code} ≈ ${fmtRef} · ${originTxt}`;
            return `
                <button type="button" class="hbf-option-row${isSel ? ' is-active' : ''}" data-pick-leg-curr="${escA(c.code)}">
                    <span class="hbf-opt-left">
                        <span class="hbf-opt-icon is-accent" style="font-size:0.6875rem;">${esc(c.symbol)}</span>
                        <span class="bbf-opt-stack">
                            <span class="hbf-opt-label">${esc(c.code)} · ${esc(c.label)}</span>
                            <small class="bbf-opt-sub">${esc(rateTxt)}</small>
                        </span>
                    </span>
                    <span class="hbf-opt-right">
                        ${isSel ? `<span class="hbf-opt-check" aria-hidden="true">${svgCheck}</span>` : ''}
                    </span>
                </button>`;
        }).join('')}</div>`;

        scrollEl.querySelectorAll('[data-pick-leg-curr]').forEach((btn) => {
            btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                const nextCode = btn.getAttribute('data-pick-leg-curr') || 'COP';
                leg.currency = nextCode;
                leg._manualRateTyped = false;
                leg.rateToCop = typeof resolveTripCurrencyRateToCop === 'function'
                    ? resolveTripCurrencyRateToCop(nextCode, 0, financeData?.tripMode)
                    : 1;
                sheetModal.classList.add('hidden');
                _renderTripLegsDraftUI();
            });
        });
    };

    if (searchInp && !searchInp.dataset.tripCurrBound) {
        searchInp.dataset.tripCurrBound = '1';
        searchInp.addEventListener('input', () => {
            const fn = sheetModal._paintTripCurrencies;
            if (typeof fn === 'function') fn();
        });
    }

    sheetModal._paintTripCurrencies = paintCurrencyOptions;

    const syncBtn = sheetModal.querySelector('#btn-sync-trip-sheet-rates');
    if (syncBtn) {
        syncBtn.onclick = async (ev) => {
            ev.stopPropagation();
            const ok = await _syncTripCatalogRatesOnline(syncBtn);
            if (ok) paintCurrencyOptions();
        };
    }

    paintCurrencyOptions();
    sheetModal.classList.remove('hidden');
    const scrollContainer = sheetModal.querySelector('#trip-leg-curr-scroll');
    if (scrollContainer) {
        scrollContainer.scrollTop = 0;
        requestAnimationFrame(() => { scrollContainer.scrollTop = 0; });
    }
};

const _syncTripLegsTotalPill = () => {
    const totalPill = document.getElementById('trip-legs-total-pill');
    const kickerEl = document.getElementById('trip-legs-kicker');
    const budgetEl = document.getElementById('trip-budget-input');
    const legsSection = document.getElementById('trip-legs-section');
    const listEl = document.getElementById('trip-legs-list');

    let distBox = document.getElementById('trip-budget-dist-box');
    if (_tripFormDraft.legs.length === 0) {
        totalPill?.classList.add('hidden');
        distBox?.classList.add('hidden');
        if (kickerEl) kickerEl.textContent = 'Destinos del viaje';
        return;
    }

    if (kickerEl) kickerEl.textContent = `Destinos (${_tripFormDraft.legs.length})`;
    const legsSum = round2(_tripFormDraft.legs.reduce((s, l) => s + Math.max(0, round2(Number(l.budget) || 0)), 0));
    const globalCap = Math.max(0, parseMoneyInput(budgetEl?.value || '0'));

    if (totalPill) {
        totalPill.textContent = `Asignado: ${formatCompact(legsSum)}`;
        totalPill.classList.remove('hidden');
    }

    if (!distBox && legsSection && listEl) {
        distBox = document.createElement('div');
        distBox.id = 'trip-budget-dist-box';
        distBox.className = 'trip-budget-dist-box';
        listEl.insertAdjacentElement('beforebegin', distBox);
    }
    if (!distBox) return;

    distBox.classList.remove('hidden', 'is-over', 'is-exact');

    if (globalCap <= 0) {
        distBox.innerHTML = `
            <div class="trip-budget-dist-row">
                <span style="color:var(--text-muted);">Escribe arriba tu presupuesto total para repartirlo, o suma por destino.</span>
                ${legsSum > 0 ? `<button type="button" class="mini-action-btn" data-dist-act="adopt-sum" style="font-size:0.6562rem; padding:4px 9px;">Usar ${formatCompact(legsSum)} como total</button>` : ''}
            </div>
        `;
    } else {
        const diff = round2(globalCap - legsSum);
        const pct = Math.min(100, Math.max(0, Math.round((legsSum / globalCap) * 100)));

        if (Math.abs(diff) <= 1) {
            distBox.classList.add('is-exact');
            distBox.innerHTML = `
                <div class="trip-budget-dist-row" style="color:var(--sem-income);">
                    <span>100% distribuido (${formatMoney(globalCap)}) ✓</span>
                    <button type="button" class="mini-action-btn" data-dist-act="split-even" style="font-size:0.6562rem; padding:3px 8px;">Partes iguales</button>
                </div>
            `;
        } else if (diff > 1) {
            const zeroLegsCount = _tripFormDraft.legs.filter((l) => round2(Number(l.budget) || 0) <= 0).length;
            const btnLabel = zeroLegsCount > 0
                ? `Repartir resto en ${zeroLegsCount} en $0`
                : 'Sumar resto equitativo';
            distBox.innerHTML = `
                <div class="trip-budget-dist-row">
                    <span>Por repartir: <b class="privacy-sensitive" style="color:var(--accent);">${formatMoney(diff)}</b></span>
                    <small style="color:var(--text-muted);">${pct}% de ${formatCompact(globalCap)}</small>
                </div>
                <div class="pace-bar-track" style="margin:0; height:6px;">
                    <div class="pace-bar-fill" style="width:${pct}%; background-color:var(--accent);"></div>
                </div>
                <div class="trip-budget-dist-actions">
                    <button type="button" class="mini-action-btn" data-dist-act="distribute-rem" style="font-size:0.6562rem; padding:4px 9px; color:var(--accent); border-color:var(--accent-border); background:var(--accent-soft);">${btnLabel}</button>
                    <button type="button" class="mini-action-btn" data-dist-act="split-even" style="font-size:0.6562rem; padding:4px 9px;">Todo en partes iguales</button>
                </div>
            `;
        } else {
            const excess = Math.abs(diff);
            distBox.classList.add('is-over');
            distBox.innerHTML = `
                <div class="trip-budget-dist-row" style="color:var(--sem-alert);">
                    <span>Te pasas por <b class="privacy-sensitive">${formatMoney(excess)}</b> del total</span>
                </div>
                <div class="trip-budget-dist-actions">
                    <button type="button" class="mini-action-btn" data-dist-act="scale-to-cap" style="font-size:0.6562rem; padding:4px 9px;">Ajustar destinos a ${formatCompact(globalCap)}</button>
                    <button type="button" class="mini-action-btn" data-dist-act="adopt-sum" style="font-size:0.6562rem; padding:4px 9px;">Subir total a ${formatCompact(legsSum)}</button>
                </div>
            `;
        }
    }

    distBox.querySelectorAll('[data-dist-act]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            const act = btn.getAttribute('data-dist-act');
            const curCap = Math.max(0, parseMoneyInput(budgetEl?.value || '0'));
            const curSum = round2(_tripFormDraft.legs.reduce((s, l) => s + Math.max(0, round2(Number(l.budget) || 0)), 0));

            if (act === 'adopt-sum' && budgetEl && curSum > 0) {
                budgetEl.value = formatNumberInput(curSum);
                _syncTripLegsTotalPill();
                return;
            }
            if (act === 'distribute-rem' && curCap > curSum) {
                const rem = round2(curCap - curSum);
                let targets = _tripFormDraft.legs.filter((l) => round2(Number(l.budget) || 0) <= 0);
                if (targets.length === 0) {
                    const countryOnly = _tripFormDraft.legs.filter((l) => !l.isGeneral);
                    targets = countryOnly.length > 0 ? countryOnly : _tripFormDraft.legs;
                }
                const chunk = Math.floor((rem / targets.length) * 100) / 100;
                let acc = 0;
                targets.forEach((lg, idx) => {
                    const addVal = idx === targets.length - 1 ? round2(rem - acc) : chunk;
                    lg.budget = round2(Math.max(0, Number(lg.budget) || 0) + addVal);
                    acc = round2(acc + addVal);
                });
                _renderTripLegsDraftUI();
                return;
            }
            if (act === 'split-even' && curCap > 0 && _tripFormDraft.legs.length > 0) {
                const genLeg = _tripFormDraft.legs.find((l) => l.isGeneral && round2(l.budget) > 0 && round2(l.budget) < curCap);
                const countryLegs = _tripFormDraft.legs.filter((l) => !l.isGeneral);
                const pool = (genLeg && countryLegs.length > 0) ? round2(curCap - genLeg.budget) : curCap;
                const targets = (genLeg && countryLegs.length > 0) ? countryLegs : _tripFormDraft.legs;
                const chunk = Math.floor((pool / targets.length) * 100) / 100;
                let acc = 0;
                targets.forEach((lg, idx) => {
                    const val = idx === targets.length - 1 ? round2(pool - acc) : chunk;
                    lg.budget = val;
                    acc = round2(acc + val);
                });
                _renderTripLegsDraftUI();
                return;
            }
            if (act === 'scale-to-cap' && curCap > 0 && curSum > curCap) {
                let acc = 0;
                _tripFormDraft.legs.forEach((lg, idx) => {
                    if (idx === _tripFormDraft.legs.length - 1) {
                        lg.budget = Math.max(0, round2(curCap - acc));
                    } else {
                        const scaled = round2((Math.max(0, Number(lg.budget) || 0) / curSum) * curCap);
                        lg.budget = scaled;
                        acc = round2(acc + scaled);
                    }
                });
                _renderTripLegsDraftUI();
            }
        });
    });
};

const _renderTripLegsDraftUI = () => {
    const listEl = document.getElementById('trip-legs-list');
    const singleBudgetGrp = document.getElementById('trip-single-budget-group');
    const helperEl = document.getElementById('trip-legs-helper');
    const addBtn = document.getElementById('btn-add-trip-leg');
    const budgetInp = document.getElementById('trip-budget-input');
    if (!listEl) return;

    if (budgetInp && !budgetInp.dataset.tripDistBound) {
        budgetInp.dataset.tripDistBound = '1';
        budgetInp.addEventListener('input', () => {
            if (_tripFormDraft.legs.length > 0) _syncTripLegsTotalPill();
        });
    }

    const hasLegs = _tripFormDraft.legs.length > 0;
    singleBudgetGrp?.classList.remove('hidden');
    listEl.classList.toggle('hidden', !hasLegs);
    if (helperEl) {
        helperEl.textContent = hasLegs
            ? 'Reparte tu presupuesto total entre cada destino y elige su moneda local.'
            : '¿Visitarás varios países o pagarás en otra moneda? Asigna un presupuesto por destino.';
    }
    if (addBtn) {
        addBtn.textContent = hasLegs ? '+ Agregar otro destino' : '+ Agregar destino o país';
    }

    if (!hasLegs) {
        listEl.innerHTML = '';
        _syncTripLegsTotalPill();
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const chevSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

    let countryCounter = 0;
    listEl.innerHTML = _tripFormDraft.legs.map((leg) => {
        if (!leg.isGeneral) countryCounter += 1;
        const isFx = Boolean(leg.currency && leg.currency !== 'COP');
        const budgetVal = leg.budget > 0 ? formatNumberInput(leg.budget) : '';
        const rateVal = isFx && leg.rateToCop > 0 ? _formatFxRateForInput(leg.rateToCop) : '';
        const cardTitle = leg.isGeneral
            ? 'Gastos previos'
            : `Destino ${countryCounter}`;
        const fxHint = _formatLegFxEquivText(leg);

        return `
            <div class="trip-leg-card" data-leg-id="${escA(leg.id)}">
                <div class="trip-leg-card-head">
                    <span class="trip-leg-card-tag">${esc(cardTitle)}</span>
                    <div class="trip-leg-card-actions">
                        <button type="button" class="trip-leg-curr-select-btn" data-leg-curr-btn="${escA(leg.id)}" title="Elegir moneda">
                            <span>${esc(leg.currency || 'COP')}</span>${chevSvg}
                        </button>
                        <button type="button" class="trip-leg-remove-btn" data-leg-remove="${escA(leg.id)}">Quitar</button>
                    </div>
                </div>

                ${leg.isGeneral
                    ? `<small style="display:block; font-size:0.6875rem; color:var(--text-muted); line-height:1.35; margin-top:-2px;">Para tiquetes internacionales, seguro médico, equipaje o reservas que no son de un solo país.</small>`
                    : `<div class="form-group" style="margin:0;">
                        <label>País o ciudad</label>
                        <input type="text" class="modal-input trip-leg-name-input" data-leg-name="${escA(leg.id)}" value="${escA(leg.name || '')}" placeholder="Ej. Madrid, Chile o Japón">
                       </div>`}

                <div class="trip-leg-fields-grid${isFx ? ' has-fx' : ''}">
                    <div class="form-group" style="margin:0;">
                        <label>${isFx ? 'Tu tope en COP ($)' : 'Presupuesto en COP ($)'}</label>
                        <input type="text" inputmode="decimal" class="modal-input money-input" data-leg-budget="${escA(leg.id)}" value="${escA(budgetVal)}" placeholder="0">
                        ${isFx ? `<small class="trip-leg-fx-hint${fxHint ? '' : ' hidden'}" data-leg-fx-hint="${escA(leg.id)}">${esc(fxHint)}</small>` : ''}
                    </div>
                    ${isFx ? `
                    <div class="form-group" style="margin:0;">
                        <label>1 ${esc(leg.currency)} en COP ($)</label>
                        <input type="text" inputmode="decimal" class="modal-input money-input" data-leg-rate="${escA(leg.id)}" value="${escA(rateVal)}" placeholder="Ej. 4.150">
                    </div>` : ''}
                </div>
            </div>
        `;
    }).join('');

    const refreshLegFxHintDom = (legObj) => {
        if (!legObj) return;
        const hintEl = listEl.querySelector(`[data-leg-fx-hint="${legObj.id}"]`);
        if (!hintEl) return;
        const txt = _formatLegFxEquivText(legObj);
        hintEl.textContent = txt;
        hintEl.classList.toggle('hidden', !txt);
    };

    listEl.querySelectorAll('[data-leg-name]').forEach((inp) => {
        inp.addEventListener('input', () => {
            const target = _tripFormDraft.legs.find((l) => l.id === inp.getAttribute('data-leg-name'));
            if (target) target.name = inp.value;
        });
    });

    listEl.querySelectorAll('[data-leg-budget]').forEach((inp) => {
        inp.addEventListener('input', (ev) => {
            if (typeof applyLiveDecimalFormatting === 'function') applyLiveDecimalFormatting(inp, ev);
            const target = _tripFormDraft.legs.find((l) => l.id === inp.getAttribute('data-leg-budget'));
            if (target) {
                target.budget = Math.max(0, parseMoneyInput(inp.value));
                refreshLegFxHintDom(target);
                _syncTripLegsTotalPill();
            }
        });
    });

    listEl.querySelectorAll('[data-leg-rate]').forEach((inp) => {
        inp.addEventListener('input', () => {
            const raw = String(inp.value || '').trim().replace(/\./g, '').replace(',', '.');
            const parsed = parseFloat(raw);
            const target = _tripFormDraft.legs.find((l) => l.id === inp.getAttribute('data-leg-rate'));
            if (target && Number.isFinite(parsed) && parsed > 0) {
                target.rateToCop = typeof round4 === 'function' ? round4(parsed) : round2(parsed);
                target._manualRateTyped = true;
                refreshLegFxHintDom(target);
            }
        });
    });

    listEl.querySelectorAll('[data-leg-curr-btn]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            _openTripLegCurrencySheet(btn.getAttribute('data-leg-curr-btn'));
        });
    });

    listEl.querySelectorAll('[data-leg-remove]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            const remId = btn.getAttribute('data-leg-remove');
            const prevSum = round2(_tripFormDraft.legs.reduce((s, l) => s + Math.max(0, round2(Number(l.budget) || 0)), 0));
            _tripFormDraft.legs = _tripFormDraft.legs.filter((l) => l.id !== remId);
            if (_tripFormDraft.legs.length === 0 && budgetInp && parseMoneyInput(budgetInp.value) <= 0 && prevSum > 0) {
                budgetInp.value = formatNumberInput(prevSum);
            }
            _renderTripLegsDraftUI();
        });
    });

    const addBtnEl = document.getElementById('btn-add-trip-leg');
    let addPrevBtn = document.getElementById('btn-add-trip-general-leg');
    const hasGeneralLeg = _tripFormDraft.legs.some((l) => l.isGeneral);
    if (addBtnEl && hasLegs && !hasGeneralLeg) {
        if (!addPrevBtn) {
            addPrevBtn = document.createElement('button');
            addPrevBtn.type = 'button';
            addPrevBtn.id = 'btn-add-trip-general-leg';
            addPrevBtn.className = 'trip-add-secondary-btn';
            addPrevBtn.textContent = '+ Separar gastos previos (vuelos, seguro)';
            addBtnEl.insertAdjacentElement('afterend', addPrevBtn);
            addPrevBtn.addEventListener('click', () => {
                if (_tripFormDraft.legs.some((l) => l.isGeneral)) return;
                _tripFormDraft.legs.push({
                    id: 'leg_general',
                    name: 'Gastos previos',
                    isGeneral: true,
                    currency: 'COP',
                    rateToCop: 1,
                    budget: 0
                });
                _renderTripLegsDraftUI();
                setTimeout(() => {
                    document.querySelector('[data-leg-budget="leg_general"]')?.focus();
                }, 40);
            });
        }
        addPrevBtn.classList.remove('hidden');
    } else if (addPrevBtn) {
        addPrevBtn.classList.add('hidden');
    }

    _syncTripLegsTotalPill();
};

const _syncTripSharesStatusPill = () => {
    const sumPill = document.getElementById('trip-shares-sum-pill');
    const countLbl = document.getElementById('trip-travelers-count-label');
    const compHidden = document.getElementById('trip-companion-input');

    const check = typeof validateTripTravelersShares === 'function'
        ? validateTripTravelersShares(_tripFormDraft.travelers, _tripFormDraft.splitMode)
        : { valid: true, totalPct: 100, diffPct: 0, travelers: _tripFormDraft.travelers };

    if (countLbl) countLbl.textContent = `Viajeros (${_tripFormDraft.travelers.length})`;
    const firstComp = _tripFormDraft.travelers.find((t) => !t.isMe);
    if (compHidden) compHidden.value = firstComp ? firstComp.name : '';

    if (!sumPill) return check;
    sumPill.classList.remove('is-ok', 'is-warn');
    if (check.valid) {
        sumPill.classList.add('is-ok');
        sumPill.textContent = 'Suma: 100% ✓';
    } else {
        sumPill.classList.add('is-warn');
        const diff = round2(check.diffPct);
        const fmtPct = (n) => String(round2(Math.abs(n))).replace('.', ',');
        sumPill.textContent = diff > 0
            ? `Falta ${fmtPct(diff)}% (${fmtPct(check.totalPct)}%)`
            : `Sobra ${fmtPct(diff)}% (${fmtPct(check.totalPct)}%)`;
    }
    return check;
};

const _renderTripTravelersDraftUI = () => {
    const listEl = document.getElementById('trip-travelers-list');
    const segWrap = document.getElementById('trip-split-mode-segmented');
    if (!listEl) return;

    if (!_tripFormDraft.travelers.some((t) => t.isMe || t.id === 'me')) {
        _tripFormDraft.travelers.unshift({ id: 'me', name: 'Tú', isMe: true, sharePct: 100 });
    }

    if (_tripFormDraft.splitMode === 'equal' && typeof validateTripTravelersShares === 'function') {
        const eq = validateTripTravelersShares(_tripFormDraft.travelers, 'equal');
        _tripFormDraft.travelers = eq.travelers.map((t) => ({ ...t }));
    }

    segWrap?.querySelectorAll('[data-trip-split-mode]').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-trip-split-mode') === _tripFormDraft.splitMode);
    });

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const isEqualMode = _tripFormDraft.splitMode === 'equal';
    const xSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';

    listEl.innerHTML = _tripFormDraft.travelers.map((trv) => {
        const displayName = trv.isMe ? 'Tú' : trv.name;
        const initial = String(displayName || 'V').trim().charAt(0).toUpperCase() || 'V';
        const pctStr = String(round2(Number(trv.sharePct) || 0)).replace('.', ',');

        const rightControlHtml = isEqualMode
            ? `<span class="trip-trv-pct-badge">${esc(pctStr)}%</span>`
            : `<div class="trip-trv-pct-box">
                    <input type="text" inputmode="decimal" class="trip-trv-pct-input" data-trv-pct="${escA(trv.id)}" value="${escA(pctStr)}" aria-label="Porcentaje de ${escA(displayName)}">
                    <span class="trip-trv-pct-suffix">%</span>
               </div>`;

        return `
            <div class="trip-traveler-row" data-trv-id="${escA(trv.id)}">
                <div class="trip-trv-left">
                    <span class="trip-trv-avatar">${esc(initial)}</span>
                    <div class="trip-trv-name-wrap">
                        <span class="trip-trv-name-label">${esc(displayName)}</span>
                        ${trv.isMe ? '<span class="trip-trv-role-sub">Tu cuenta principal</span>' : ''}
                    </div>
                </div>
                <div class="trip-trv-right">
                    ${rightControlHtml}
                    ${!trv.isMe ? `<button type="button" class="trip-row-remove-btn" data-trv-remove="${escA(trv.id)}" title="Quitar acompañante" aria-label="Quitar a ${escA(displayName)}">${xSvg}</button>` : ''}
                </div>
            </div>
        `;
    }).join('');

    listEl.querySelectorAll('[data-trv-pct]').forEach((inp) => {
        if (isEqualMode) return;
        inp.addEventListener('input', () => {
            const raw = String(inp.value || '').replace(',', '.').replace(/[^\d.]/g, '');
            const val = parseFloat(raw);
            const target = _tripFormDraft.travelers.find((t) => t.id === inp.getAttribute('data-trv-pct'));
            if (target) {
                target.sharePct = Number.isFinite(val) ? Math.max(0, Math.min(100, round2(val))) : 0;
                _syncTripSharesStatusPill();
            }
        });
    });

    listEl.querySelectorAll('[data-trv-remove]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            const remId = btn.getAttribute('data-trv-remove');
            _tripFormDraft.travelers = _tripFormDraft.travelers.filter((t) => t.id !== remId);
            _renderTripTravelersDraftUI();
        });
    });

    _syncTripSharesStatusPill();
};

const _appendDraftTravelerByName = (rawName) => {
    const clean = (typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(String(rawName || '')) : String(rawName || '')).trim();
    if (!clean) return false;
    const exists = _tripFormDraft.travelers.some((t) => t.name.trim().toLowerCase() === clean.toLowerCase());
    if (exists) return false;

    const newId = `trv_${Date.now().toString(36)}_${Math.floor(Math.random() * 90 + 10)}`;
    const isFirstCompanionInCustom = _tripFormDraft.splitMode === 'custom' && _tripFormDraft.travelers.length === 1;
    if (isFirstCompanionInCustom) {
        _tripFormDraft.travelers[0].sharePct = 50;
        _tripFormDraft.travelers.push({ id: newId, name: clean, isMe: false, sharePct: 50 });
    } else {
        _tripFormDraft.travelers.push({ id: newId, name: clean, isMe: false, sharePct: 0 });
    }
    _renderTripTravelersDraftUI();
    return true;
};

window.renderTripModeBanner = () => {
    const banner = document.getElementById('active-trip-banner');
    const drawerBadge = document.getElementById('drawer-trip-badge');
    const rawTrip = financeData.tripMode || { active: false };
    const cfg = typeof normalizeTripConfig === 'function' ? normalizeTripConfig(rawTrip) : rawTrip;

    if (drawerBadge) drawerBadge.classList.toggle('hidden', !cfg.active);
    if (!banner) return;
    if (!cfg.active || !cfg.name) {
        banner.classList.add('hidden');
        banner.innerHTML = '';
        return;
    }

    const st = computeActiveTripStats({ tripConfig: cfg });
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const legsStripHtml = cfg.hasMultiLegs
        ? `<div class="trip-banner-legs-strip" role="tablist" aria-label="Países o tramos del viaje">
            <button type="button" class="trip-banner-leg-pill${st.activeLegId === 'all' ? ' active' : ''}" data-trip-banner-leg="all">Todo</button>
            ${st.legsStats.map((lg) => {
                const currTag = lg.currency && lg.currency !== 'COP' ? ` · ${lg.currency}` : '';
                return `<button type="button" class="trip-banner-leg-pill${st.activeLegId === lg.id ? ' active' : ''}" data-trip-banner-leg="${escA(lg.id)}">${esc(lg.name + currTag)}</button>`;
            }).join('')}
           </div>`
        : '';

    const barColor = st.budget > 0 && st.mySpent > st.budget ? 'var(--sem-danger)' : 'var(--accent)';
    const scopeBudgetLabel = st.activeLeg ? `Tu tope ${esc(st.activeLeg.name)}` : 'Tu tope viaje';
    const privOn = (typeof isPrivacyMode !== 'undefined' && isPrivacyMode)
        || localStorage.getItem('myFinancesPrivacyMode') === 'true';
    let foreignRemSub = '';
    if (st.activeLeg && st.activeLeg.currency !== 'COP' && st.activeLeg.rateToCop > 0 && st.budget > 0) {
        const remFx = Math.round(Math.abs(st.remaining) / st.activeLeg.rateToCop);
        const fxAmountTxt = privOn ? '****' : formatNumberInput(remFx);
        foreignRemSub = `<span class="trip-banner-budget-fx privacy-sensitive">≈ ${esc(fxAmountTxt)} ${esc(st.activeLeg.currency)}</span>`;
    }

    const remColor = st.remaining >= 0 ? 'var(--sem-income)' : 'var(--sem-danger)';
    const remTitle = st.remaining >= 0
        ? `Quedan ${formatMoney(st.remaining)}`
        : `Excedido ${formatMoney(Math.abs(st.remaining))}`;

    const budgetLine = st.budget > 0
        ? `<div class="pace-bar-track" style="margin:8px 0 7px 0;"><div class="pace-bar-fill" style="width:${st.pct}%; background-color:${barColor};"></div></div>
           <div class="trip-banner-budget-row">
               <div class="trip-banner-budget-col">
                   <span class="trip-banner-budget-label">${scopeBudgetLabel}</span>
                   <span class="trip-banner-budget-val privacy-sensitive">${formatMoney(st.budget)}</span>
               </div>
               <div class="trip-banner-budget-col is-right privacy-sensitive" style="color:${remColor};">
                   <span style="font-weight:800; font-size:0.7188rem; font-variant-numeric:tabular-nums lining-nums;">${remTitle}</span>
                   ${foreignRemSub}
               </div>
           </div>`
        : `<small style="display:block; font-size:0.6875rem; color:var(--text-muted); margin-top:6px;">Sin tope en este tramo · ${st.count} gasto${st.count !== 1 ? 's' : ''}</small>`;

    let groupBarHtml = '';
    if (cfg.isShared && st.settlement) {
        const myNet = round2(st.settlement.myNetBalance || 0);
        const groupCount = st.travelersCount || cfg.travelers?.length || 2;
        let netStatusHtml = `<b style="color:var(--text-main);">A paz y salvo</b>`;
        if (myNet > 0.01) {
            netStatusHtml = `<b class="positive privacy-sensitive">Te deben ${formatMoney(myNet)}</b>`;
        } else if (myNet < -0.01) {
            netStatusHtml = `<b class="negative privacy-sensitive">Debes ${formatMoney(Math.abs(myNet))}</b>`;
        }
        groupBarHtml = `
            <div class="trip-banner-group-bar">
                <div class="trip-banner-group-copy">
                    <span class="trip-banner-group-kicker">Grupo (${groupCount})</span>
                    ${netStatusHtml}
                </div>
                <div class="trip-banner-group-actions">
                    <button type="button" class="mini-action-btn" style="font-size:0.6875rem; padding:4px 10px;" data-open-trip-advance="1">Abonar</button>
                    <button type="button" class="mini-action-btn" style="font-size:0.6875rem; padding:4px 10px;" data-open-trip-cruce="1">Cruce</button>
                </div>
            </div>
        `;
    }

    const kickerLabel = `Viaje activo · #${esc(st.slug)}`;
    const hasSpent = round2(st.mySpent || 0) > 0;
    const spentClass = hasSpent ? 'negative' : '';
    const spentStyleColor = hasSpent ? '' : 'color:var(--text-muted);';
    const spentText = hasSpent ? `-${_fmtTripMoneyHtml(st.mySpent)}` : _fmtTripMoneyHtml(0);
    const groupSpentSub = (cfg.isShared && st.totalGroupSpent > st.mySpent + 0.01)
        ? `<small class="privacy-sensitive" style="display:block; font-size:0.625rem; font-weight:700; color:var(--text-muted); text-align:right; margin-top:2px;">Total grupo: ${formatCompact(st.totalGroupSpent)}</small>`
        : '';

    banner.classList.remove('hidden');
    banner.style.background = 'color-mix(in srgb, var(--accent) 5%, var(--surface-card))';
    banner.style.borderColor = 'var(--accent-border)';
    banner.innerHTML = `
        <div class="trip-banner-top-row">
            <span class="trip-banner-kicker">${kickerLabel}</span>
            <strong class="${spentClass} privacy-sensitive" style="font-size:max(16px, 1rem); font-weight:800; white-space:nowrap; ${spentStyleColor}">${spentText}</strong>
        </div>
        <div class="trip-banner-title-row">
            <h3>${esc(cfg.name)}</h3>
            <div class="trip-banner-top-actions">
                <button type="button" class="mini-action-btn" style="font-size:0.6562rem; padding:4px 9px;" data-view-active-trip-txs="1">Ver gastos</button>
                <button type="button" class="mini-action-btn" style="font-size:0.6562rem; padding:4px 9px; color:var(--text-muted);" data-open-trip-cfg="1">Config.</button>
            </div>
        </div>
        ${groupSpentSub}
        ${legsStripHtml}
        ${budgetLine}
        ${groupBarHtml}
    `;

    banner.querySelector('[data-view-active-trip-txs]')?.addEventListener('click', () => {
        window.openActiveTripExpensesInHistory?.();
    });
    banner.querySelector('[data-open-trip-cfg]')?.addEventListener('click', () => {
        document.getElementById('drawer-trip-mode')?.click();
    });
    banner.querySelectorAll('[data-trip-banner-leg]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const nextLegId = btn.getAttribute('data-trip-banner-leg') || 'all';
            if (financeData.tripMode) {
                financeData.tripMode.activeLegId = nextLegId;
                localStorage.setItem('myFinances', JSON.stringify(financeData));
                window.renderTripModeBanner();
                if (_activeTripHistoryFilter.active) {
                    const freshCfg = typeof normalizeTripConfig === 'function' ? normalizeTripConfig(financeData.tripMode) : financeData.tripMode;
                    const freshSt = computeActiveTripStats({ tripConfig: freshCfg });
                    const nextQ = `#${String(freshSt.slug || freshCfg.tag || 'viaje').toLowerCase()}`;
                    _activeTripHistoryFilter.legId = freshSt.activeLeg ? freshSt.activeLeg.id : 'all';
                    _activeTripHistoryFilter.expectedQuery = nextQ;
                    if (typeof historySearchQuery !== 'undefined') historySearchQuery = nextQ;
                    const searchInp = document.getElementById('history-search-input');
                    if (searchInp) searchInp.value = nextQ;
                    if (typeof updateDashboard === 'function') updateDashboard();
                }
            }
        });
    });
    banner.querySelector('[data-open-trip-advance]')?.addEventListener('click', () => {
        window.openTripAdvanceModal?.();
    });
    banner.querySelector('[data-open-trip-cruce]')?.addEventListener('click', () => {
        window.openTripSettlementModal?.({
            tripConfig: cfg,
            settlement: st.settlement,
            previewOnly: true
        });
    });
};

// Filtro aislado en Movimientos para el botón "Ver gastos" del viaje activo (respeta tripId y destino)
let _activeTripHistoryFilter = {
    active: false,
    tripId: '',
    legId: 'all',
    expectedQuery: ''
};

const _resolveTxLegIdForHistory = (t, cfg) => {
    if (!cfg || !cfg.hasMultiLegs) return 'all';
    if (t?.tripLegId && cfg.legs.some((l) => l.id === String(t.tripLegId))) {
        return String(t.tripLegId);
    }
    if (Array.isArray(t?.tags) && t.tags.length > 0) {
        const tagSet = new Set(t.tags.map((tg) => String(tg || '').toLowerCase()));
        const countryMatch = cfg.legs.find((l) => !l.isGeneral && tagSet.has(l.tag));
        if (countryMatch) return countryMatch.id;
        const generalMatch = cfg.legs.find((l) => l.isGeneral && tagSet.has(l.tag));
        if (generalMatch) return generalMatch.id;
    }
    const generalLeg = cfg.legs.find((l) => l.isGeneral);
    return generalLeg ? generalLeg.id : (cfg.legs[0]?.id || 'all');
};

const _doesTxMatchActiveTripScope = (t, cfg, scopeLegId = 'all') => {
    if (!t || t.isDeleted || !cfg || !cfg.active || !cfg.name) return false;
    if (t.isTripSettlementRecord) return false;

    const belongs = typeof doesTxBelongToTrip === 'function'
        ? doesTxBelongToTrip(t, cfg)
        : (cfg.tripId ? String(t.tripId || '') === cfg.tripId : (!t.tripId && (t.tripName === cfg.name || (Array.isArray(t.tags) && t.tags.includes(cfg.tag)))));
    if (!belongs) return false;

    if (t.isTripSettlementAdvance) {
        return scopeLegId === 'all';
    }
    if (scopeLegId && scopeLegId !== 'all') {
        return _resolveTxLegIdForHistory(t, cfg) === scopeLegId;
    }
    return true;
};

window.clearActiveTripHistoryFilter = (refresh = true) => {
    _activeTripHistoryFilter = { active: false, tripId: '', legId: 'all', expectedQuery: '' };
    if (typeof historySearchQuery !== 'undefined') historySearchQuery = '';
    const searchInput = document.getElementById('history-search-input');
    if (searchInput) searchInput.value = '';
    if (refresh && typeof updateDashboard === 'function') updateDashboard();
};

window.openActiveTripExpensesInHistory = () => {
    if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData !== 'object' || !financeData?.tripMode?.active) return;
    const cfg = typeof normalizeTripConfig === 'function' ? normalizeTripConfig(financeData.tripMode) : financeData.tripMode;
    if (!cfg || !cfg.active || !cfg.name) return;

    const st = computeActiveTripStats({ tripConfig: cfg });
    const scopeLegId = st.activeLeg ? st.activeLeg.id : 'all';
    const targetSlug = String(st.slug || cfg.tag || 'viaje').toLowerCase();
    const expectedQuery = `#${targetSlug}`;

    _activeTripHistoryFilter = {
        active: true,
        tripId: String(cfg.tripId || ''),
        legId: scopeLegId,
        expectedQuery
    };

    if (typeof activeHistoryFilter !== 'undefined' && activeHistoryFilter !== 'all') {
        activeHistoryFilter = 'all';
        document.querySelectorAll('.pill-btn[data-filter]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-filter') === 'all');
        });
    }
    if (typeof selectedCalendarDay !== 'undefined') selectedCalendarDay = null;

    if (typeof viewDate !== 'undefined' && viewDate instanceof Date && typeof getMonthId === 'function' && typeof getTxMonthId === 'function') {
        const curMId = getMonthId(viewDate);
        const matchingTxs = (financeData.transactions || []).filter((t) => _doesTxMatchActiveTripScope(t, cfg, scopeLegId));
        if (matchingTxs.length > 0 && !matchingTxs.some((t) => getTxMonthId(t) === curMId)) {
            const latestTx = [...matchingTxs].sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0))[0];
            const latestMId = getTxMonthId(latestTx);
            if (/^\d{4}-\d{2}$/.test(String(latestMId || ''))) {
                const [ly, lm] = String(latestMId).split('-').map(Number);
                viewDate = new Date(ly, lm - 1, 15, 12, 0, 0);
            }
        }
    }

    if (typeof historySearchQuery !== 'undefined') historySearchQuery = expectedQuery;
    const searchInput = document.getElementById('history-search-input');
    if (searchInput) searchInput.value = expectedQuery;

    if (typeof forceCloseAllModals === 'function') forceCloseAllModals();
    window.switchMainTab?.('movements', { preserveScroll: true });
    if (typeof updateDashboard === 'function') updateDashboard();

    const topMovEl = document.getElementById('movements-page-view') || document.getElementById('transaction-list');
    if (topMovEl) topMovEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

if (typeof window.filterByTxTag === 'function' && !window.filterByTxTag._tripScopeWrapped) {
    const _origFilterByTxTag = window.filterByTxTag;
    const wrappedFilterByTxTag = function () {
        _activeTripHistoryFilter.active = false;
        return _origFilterByTxTag.apply(this, arguments);
    };
    wrappedFilterByTxTag._tripScopeWrapped = true;
    window.filterByTxTag = wrappedFilterByTxTag;
}

document.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-clear-trip-history-filter]')) {
        e.preventDefault();
        e.stopPropagation();
        window.clearActiveTripHistoryFilter(true);
        return;
    }
    if (_activeTripHistoryFilter.active && e.target.closest?.('[data-filter-tag], [data-hbf-tag], [data-bento-hist-tag], [data-reset-history-filters]')) {
        _activeTripHistoryFilter.active = false;
    }
}, true);

window.addEventListener('lumen:vault-locked', () => {
    _activeTripHistoryFilter = { active: false, tripId: '', legId: 'all', expectedQuery: '' };
});

if (typeof window.renderTransactionHistory === 'function' && !window.renderTransactionHistory._tripScopeWrapped) {
    const _origRenderTransactionHistory = window.renderTransactionHistory;
    const wrappedRenderTxHistory = function () {
        const rawTrip = (typeof financeData === 'object' && financeData?.tripMode) ? financeData.tripMode : null;
        const cfg = (rawTrip && typeof normalizeTripConfig === 'function') ? normalizeTripConfig(rawTrip) : null;
        const curQ = (typeof historySearchQuery === 'string' ? historySearchQuery.trim().toLowerCase() : '');

        if (_activeTripHistoryFilter.active) {
            const sameTrip = Boolean(cfg && cfg.active && String(cfg.tripId || '') === _activeTripHistoryFilter.tripId);
            if (!sameTrip || curQ !== _activeTripHistoryFilter.expectedQuery) {
                _activeTripHistoryFilter.active = false;
            }
        }

        if (!_activeTripHistoryFilter.active || !cfg) {
            return _origRenderTransactionHistory.apply(this, arguments);
        }

        const scopeLegId = _activeTripHistoryFilter.legId || 'all';
        const origTransactions = financeData.transactions;
        let res;
        try {
            financeData.transactions = (Array.isArray(origTransactions) ? origTransactions : []).filter((t) =>
                _doesTxMatchActiveTripScope(t, cfg, scopeLegId)
            );
            res = _origRenderTransactionHistory.apply(this, arguments);
        } finally {
            financeData.transactions = origTransactions;
        }

        const paintIsolatedTripSummary = () => {
            if (!_activeTripHistoryFilter.active) return;
            const summaryEl = document.getElementById('history-tag-summary');
            if (!summaryEl) return;

            const listEl = document.getElementById('transaction-list');
            const visibleIds = new Set(
                Array.from(listEl?.querySelectorAll('li.history-item[data-action="edit-tx"][data-id]') || [])
                    .map((li) => String(li.getAttribute('data-id') || ''))
                    .filter((id) => id && !id.startsWith('v_'))
            );

            let myPartSum = 0;
            let groupGrossSum = 0;
            let expCount = 0;
            let advCount = 0;

            (origTransactions || []).forEach((t) => {
                if (!t || !visibleIds.has(String(t.id))) return;
                if (t.isTripSettlementAdvance) {
                    advCount += 1;
                    return;
                }
                if (t.type !== 'expense' || t.isAdjustment) return;
                const amt = Math.max(0, round2(t.status === 'pending' ? (t.budgetedAmount || t.amount || 0) : (t.amount || 0)));
                groupGrossSum = round2(groupGrossSum + amt);
                expCount += 1;

                if (cfg.isShared && t.isSharedTrip && typeof computeTripExpenseSplit === 'function') {
                    const defCompId = cfg.companions?.[0]?.id || 'trv_1';
                    const payerId = t.tripPayerId || (t.paidBy === 'companion' ? defCompId : 'me');
                    const sp = computeTripExpenseSplit({
                        amountCop: amt,
                        tripConfig: cfg,
                        payerId,
                        participantIds: Array.isArray(t.tripParticipants) ? t.tripParticipants : null,
                        customShares: (t.tripSplitShares && typeof t.tripSplitShares === 'object') ? t.tripSplitShares : null,
                        isSharedExpense: true
                    });
                    myPartSum = round2(myPartSum + round2(sp.myShare || 0));
                } else if (t.paidBy !== 'companion' && String(t.account || '') !== 'CxC_Gastos_Acompanante') {
                    myPartSum = round2(myPartSum + amt);
                }
            });

            const esc = window.escapeHtml || ((s) => String(s ?? ''));
            const legObj = scopeLegId !== 'all' ? (cfg.legs || []).find((l) => l.id === scopeLegId) : null;
            const titleScope = legObj ? `${cfg.name} · ${legObj.name}` : cfg.name;
            const totalVisible = visibleIds.size;

            let detailHtml = '<span style="color:var(--text-muted);">Sin gastos registrados en este viaje todavía</span>';
            if (expCount > 0) {
                if (cfg.isShared) {
                    detailHtml = `Tu parte: <strong class="negative privacy-sensitive">-${formatMoney(myPartSum)}</strong> · Grupo: <b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(groupGrossSum)}</b>`;
                } else {
                    detailHtml = `Total en este viaje: <strong class="negative privacy-sensitive">-${formatMoney(myPartSum)}</strong>`;
                }
            } else if (advCount > 0) {
                detailHtml = `<span style="color:var(--text-muted);">${advCount} abono${advCount === 1 ? '' : 's'} entre viajeros</span>`;
            }

            summaryEl.classList.remove('hidden');
            summaryEl.innerHTML = `
                <div style="min-width:0;">
                    <strong style="color:var(--accent); display:block;">Viaje activo · ${esc(titleScope)} (${totalVisible})</strong>
                    <div style="margin-top:2px; font-size:0.75rem;">${detailHtml}</div>
                </div>
                <button type="button" class="mini-action-btn" data-clear-trip-history-filter="1">✕ Ver todo</button>
            `;
        };

        paintIsolatedTripSummary();
        queueMicrotask(paintIsolatedTripSummary);
        return res;
    };
    wrappedRenderTxHistory._tripScopeWrapped = true;
    window.renderTransactionHistory = wrappedRenderTxHistory;
}

if (!window._lumenTripBackBound) {
    window._lumenTripBackBound = true;
    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#drawer-trip-mode')) {
            window._lumenTripOpenedFromDrawerAt = Date.now();
        } else if (ev.target?.closest?.('#back-trip-mode-btn')) {
            ev.stopPropagation();
            const tripModal = document.getElementById('trip-mode-modal');
            tripModal?.classList.add('hidden');
            if ((Date.now() - (window._lumenTripOpenedFromDrawerAt || 0)) < 600000 && tripModal?.dataset.returnDrawer === '1' && typeof openSideDrawer === 'function') {
                openSideDrawer();
            }
        }
    }, true);
}

window.setTripModalStep = (step) => {
    const tripModal = document.getElementById('trip-mode-modal');
    if (tripModal && (Date.now() - (window._lumenTripOpenedFromDrawerAt || 0)) < 1200) {
        tripModal.dataset.returnDrawer = '1';
    }
    const onboardView = document.getElementById('trip-onboarding-view');
    const formView = document.getElementById('trip-mode-form');
    const guideBtn = document.getElementById('btn-show-trip-guide');
    if (!onboardView || !formView) return;
    if (step === 'guide') {
        onboardView.classList.remove('hidden');
        formView.classList.add('hidden');
        if (guideBtn) guideBtn.classList.add('hidden');
    } else {
        onboardView.classList.add('hidden');
        formView.classList.remove('hidden');
        if (guideBtn) guideBtn.classList.remove('hidden');
    }
};

window.renderTripModeUI = () => {
    const allTripModals = document.querySelectorAll('#trip-mode-modal');
    if (allTripModals.length > 1) {
        for (let i = 1; i < allTripModals.length; i++) allTripModals[i].remove();
    }

    const rawTrip = financeData.tripMode || { active: false };
    const cfg = typeof normalizeTripConfig === 'function' ? normalizeTripConfig(rawTrip) : rawTrip;
    _resetTripFormDraft(cfg);
    window.setTripModalStep(cfg.active ? 'form' : 'guide');

    const activeEl = document.getElementById('trip-active-check');
    const nameEl = document.getElementById('trip-name-input');
    const budgetEl = document.getElementById('trip-budget-input');
    const isolateEl = document.getElementById('trip-isolate-check');
    const statsBox = document.getElementById('trip-modal-stats-box');

    const linkCheck = document.getElementById('trip-pocket-link-check');
    const linkBox = document.getElementById('trip-pocket-select-box');
    const pocketSelect = document.getElementById('trip-pocket-select');
    const pocketTriggerTxt = document.querySelector('#bento-trigger-trip-pocket-select .bento-trigger-text');

    const sharedCheck = document.getElementById('trip-shared-check');
    const sharedFields = document.getElementById('trip-shared-fields');
    const newTravelerInp = document.getElementById('trip-new-traveler-input');
    const sharedBalanceBox = document.getElementById('trip-modal-shared-balance-box');

    if (activeEl) activeEl.checked = !!cfg.active;
    if (nameEl) nameEl.value = cfg.active ? (cfg.name || '') : '';
    if (budgetEl) budgetEl.value = (cfg.active && cfg.budget > 0) ? formatNumberInput(cfg.budget) : '';
    if (isolateEl) isolateEl.checked = cfg.isolateBudget !== false;
    if (newTravelerInp) newTravelerInp.value = '';

    if (sharedCheck) sharedCheck.checked = !!(cfg.active && cfg.isShared);
    if (sharedFields) sharedFields.classList.toggle('hidden', !(cfg.active && cfg.isShared));

    _renderTripLegsDraftUI();
    _renderTripTravelersDraftUI();

    if (linkCheck && linkBox && pocketSelect) {
        linkCheck.checked = !!(cfg.active && cfg.linkedPocketId);
        linkBox.classList.toggle('hidden', !linkCheck.checked);

        const getMetrics = typeof computePocketMetrics === 'function'
            ? computePocketMetrics
            : (p) => ({ balance: Number(p.saved || p.balance || 0) });
        const cleanName = typeof stripLeadingEmoji === 'function'
            ? stripLeadingEmoji
            : (s) => String(s || '');
        const fmtAmount = typeof formatCompact === 'function'
            ? formatCompact
            : formatMoney;

        const escTr = window.escapeHtml || ((s) => String(s ?? ''));
        const escTrA = window.escapeAttr || escTr;
        let html = `<option value="">Selecciona un bolsillo...</option>`;
        if (Array.isArray(financeData.pockets) && financeData.pockets.length > 0) {
            financeData.pockets.forEach((p) => {
                const m = getMetrics(p);
                html += `<option value="${escTrA(p.id)}" ${String(cfg.linkedPocketId) === String(p.id) ? 'selected' : ''}>• ${escTr(cleanName(p.name))} (${fmtAmount(m.balance)} disp.)</option>`;
            });
        } else {
            html += `<option value="" disabled>No tienes bolsillos creados</option>`;
        }
        pocketSelect.innerHTML = html;

        if (pocketTriggerTxt) {
            const selOpt = pocketSelect.options[pocketSelect.selectedIndex];
            pocketTriggerTxt.textContent = (selOpt && selOpt.value) ? selOpt.textContent : 'Selecciona un bolsillo...';
        }

        pocketSelect.onchange = (e) => {
            const selectedId = e.target.value;
            if (pocketTriggerTxt) {
                const selOpt = pocketSelect.options[pocketSelect.selectedIndex];
                pocketTriggerTxt.textContent = (selOpt && selOpt.value) ? selOpt.textContent : 'Selecciona un bolsillo...';
            }
            if (selectedId && Array.isArray(financeData.pockets)) {
                const p = financeData.pockets.find((x) => String(x.id) === String(selectedId));
                if (p && budgetEl && _tripFormDraft.legs.length === 0) {
                    const m = getMetrics(p);
                    budgetEl.value = m.balance > 0 ? formatNumberInput(m.balance) : '';
                }
            }
        };

        linkCheck.onchange = (e) => {
            linkBox.classList.toggle('hidden', !e.target.checked);
            if (!e.target.checked) {
                pocketSelect.value = '';
                if (pocketTriggerTxt) pocketTriggerTxt.textContent = 'Selecciona un bolsillo...';
            }
        };
    }

    if (statsBox) {
        if (cfg.active && cfg.name) {
            const escTrSt = window.escapeHtml || ((s) => String(s ?? ''));
            const st = computeActiveTripStats({ tripConfig: cfg, legId: 'all' });
            statsBox.classList.remove('hidden');
            const groupExtra = (cfg.isShared && st.globalGroupSpent > st.globalMySpent + 0.01)
                ? `<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.7188rem; color:var(--text-muted); margin-top:4px;"><span>Gasto bruto del grupo:</span><strong class="privacy-sensitive">${_fmtTripMoneyHtml(st.globalGroupSpent)}</strong></div>`
                : '';
            statsBox.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem;">
                    <span>Tu parte en <b>#${escTrSt(cfg.tag)}</b> (${st.count} mov.):</span>
                    <strong class="negative privacy-sensitive">-${_fmtTripMoneyHtml(st.globalMySpent)}</strong>
                </div>
                ${groupExtra}
            `;
        } else {
            statsBox.classList.add('hidden');
            statsBox.innerHTML = '';
        }
    }

    if (sharedBalanceBox) {
        if (cfg.active && cfg.isShared && cfg.name && typeof computeTripGroupSettlement === 'function') {
            const escComp = window.escapeHtml || ((s) => String(s ?? ''));
            const sett = computeTripGroupSettlement(cfg);
            const modeTag = cfg.splitMode === 'custom' ? '% Personalizado' : 'Partes iguales';

            const rowsHtml = sett.balances.map((b) => {
                const netCls = b.netBalance > 0.01 ? 'positive' : (b.netBalance < -0.01 ? 'negative' : '');
                const sign = b.netBalance > 0.01 ? '+' : '';
                const pctLbl = String(round2(b.sharePct)).replace('.', ',');
                return `
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; margin-bottom:4px;">
                        <span>${escComp(b.isMe ? 'Tú' : b.name)} <small style="color:var(--text-muted);">(${pctLbl}%)</small></span>
                        <strong class="${netCls} privacy-sensitive">${sign}${_fmtTripMoneyHtml(b.netBalance)}</strong>
                    </div>`;
            }).join('');

            let verdictLine = '<span style="color:var(--text-muted);">Sin saldos pendientes entre viajeros.</span>';
            if (sett.myNetBalance > 0.01) {
                verdictLine = `<span class="positive">Saldo a tu favor: <b class="privacy-sensitive">+${formatMoney(sett.myNetBalance)}</b></span>`;
            } else if (sett.myNetBalance < -0.01) {
                verdictLine = `<span class="negative">Saldo por pagar: <b class="privacy-sensitive">${formatMoney(Math.abs(sett.myNetBalance))}</b></span>`;
            }

            sharedBalanceBox.classList.remove('hidden');
            sharedBalanceBox.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                    <span style="font-size:0.6562rem; font-weight:800; color:var(--accent); text-transform:uppercase; letter-spacing:0.4px;">Cruce en curso · ${modeTag}</span>
                    <div style="display:inline-flex; gap:5px;">
                        <button type="button" id="btn-trip-cfg-advance" class="mini-action-btn" style="font-size:0.625rem; padding:3px 8px;">+ Abono</button>
                        <button type="button" id="btn-trip-cfg-cruce" class="mini-action-btn" style="font-size:0.625rem; padding:3px 8px;">Detalle</button>
                    </div>
                </div>
                ${rowsHtml}
                <div style="font-size:0.75rem; padding-top:7px; margin-top:4px; border-top:1px dashed var(--accent-border); text-align:center;">
                    ${(sett.totalSharedSpent > 0 || sett.totalAdvances > 0) ? verdictLine : '<span style="color:var(--text-muted);">Sin gastos compartidos registrados aún.</span>'}
                </div>
            `;

            sharedBalanceBox.querySelector('#btn-trip-cfg-advance')?.addEventListener('click', () => window.openTripAdvanceModal?.());
            sharedBalanceBox.querySelector('#btn-trip-cfg-cruce')?.addEventListener('click', () => {
                window.openTripSettlementModal?.({ tripConfig: cfg, settlement: sett, previewOnly: true });
            });
        } else {
            sharedBalanceBox.classList.add('hidden');
            sharedBalanceBox.innerHTML = '';
        }
    }
};

document.getElementById('trip-shared-check')?.addEventListener('change', (e) => {
    document.getElementById('trip-shared-fields')?.classList.toggle('hidden', !e.target.checked);
    if (e.target.checked) {
        _renderTripTravelersDraftUI();
        setTimeout(() => document.getElementById('trip-new-traveler-input')?.focus(), 60);
    }
});

document.getElementById('btn-add-trip-leg')?.addEventListener('click', () => {
    const nameEl = document.getElementById('trip-name-input');
    const budgetEl = document.getElementById('trip-budget-input');
    const defUsdRate = typeof resolveTripCurrencyRateToCop === 'function'
        ? resolveTripCurrencyRateToCop('USD', 0, financeData?.tripMode)
        : 4150;

    _tripFormDraft.legs.push({
        id: `leg_${Date.now().toString(36)}_${_tripFormDraft.legs.length + 1}`,
        name: '',
        isGeneral: false,
        currency: 'USD',
        rateToCop: defUsdRate,
        budget: 0
    });
    _renderTripLegsDraftUI();
    setTimeout(() => {
        const inputs = document.querySelectorAll('#trip-legs-list .trip-leg-name-input');
        const lastInp = inputs[inputs.length - 1];
        if (lastInp) lastInp.focus();
        else nameEl?.focus();
    }, 40);
});

document.getElementById('trip-split-mode-segmented')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-trip-split-mode]');
    if (!btn) return;
    _tripFormDraft.splitMode = btn.getAttribute('data-trip-split-mode') === 'custom' ? 'custom' : 'equal';
    _renderTripTravelersDraftUI();
});

document.getElementById('btn-add-trip-traveler')?.addEventListener('click', () => {
    const inp = document.getElementById('trip-new-traveler-input');
    if (!inp) return;
    if (_appendDraftTravelerByName(inp.value)) {
        inp.value = '';
        inp.focus();
    }
});

document.getElementById('trip-new-traveler-input')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        const inp = e.currentTarget;
        if (_appendDraftTravelerByName(inp.value)) {
            inp.value = '';
        }
    }
});

// Eventos de navegación entre guía y formulario
document.addEventListener('click', (e) => {
    if (e.target.closest('#btn-continue-trip-setup')) {
        _resetTripFormDraft(null);
        window.setTripModalStep('form');
        const activeCheck = document.getElementById('trip-active-check');
        const nameEl = document.getElementById('trip-name-input');
        const budgetEl = document.getElementById('trip-budget-input');
        const isolateEl = document.getElementById('trip-isolate-check');
        const linkCheck = document.getElementById('trip-pocket-link-check');
        const linkBox = document.getElementById('trip-pocket-select-box');
        const sharedCheck = document.getElementById('trip-shared-check');
        const sharedFields = document.getElementById('trip-shared-fields');
        const newTrvInp = document.getElementById('trip-new-traveler-input');
        const statsBox = document.getElementById('trip-modal-stats-box');
        const sharedBalanceBox = document.getElementById('trip-modal-shared-balance-box');

        if (activeCheck) activeCheck.checked = true;
        if (nameEl) nameEl.value = '';
        if (budgetEl) budgetEl.value = '';
        if (isolateEl) isolateEl.checked = true;
        if (linkCheck) linkCheck.checked = false;
        if (linkBox) linkBox.classList.add('hidden');
        if (sharedCheck) sharedCheck.checked = false;
        if (sharedFields) sharedFields.classList.add('hidden');
        if (newTrvInp) newTrvInp.value = '';
        if (statsBox) { statsBox.classList.add('hidden'); statsBox.innerHTML = ''; }
        if (sharedBalanceBox) { sharedBalanceBox.classList.add('hidden'); sharedBalanceBox.innerHTML = ''; }
        _renderTripLegsDraftUI();
        _renderTripTravelersDraftUI();
        setTimeout(() => nameEl?.focus(), 80);
    } else if (e.target.closest('#btn-show-trip-guide')) {
        window.setTripModalStep('guide');
    }
});

// Guardar configuración del Modo Viaje (Multi-país, Grupo % / 100÷N, Activación y Desactivación)
document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'trip-mode-form') {
        e.preventDefault();
        e.stopImmediatePropagation();

        const prevTripRaw = financeData.tripMode ? JSON.parse(JSON.stringify(financeData.tripMode)) : { active: false };
        const prevCfg = typeof normalizeTripConfig === 'function' ? normalizeTripConfig(prevTripRaw) : prevTripRaw;

        const isActive = !!document.getElementById('trip-active-check')?.checked;
        const name = (document.getElementById('trip-name-input')?.value || '').trim();
        const singleBudget = parseMoneyInput(document.getElementById('trip-budget-input')?.value);
        const isolateBudget = !!document.getElementById('trip-isolate-check')?.checked;

        const linkCheck = !!document.getElementById('trip-pocket-link-check')?.checked;
        const pocketSelect = document.getElementById('trip-pocket-select');
        const linkedPocketId = (isActive && linkCheck && pocketSelect) ? pocketSelect.value : null;

        const isShared = !!(isActive && document.getElementById('trip-shared-check')?.checked);

        if (isActive && !name) {
            alert('Debes escribir un destino o nombre para el viaje.');
            return;
        }
        if (isActive && linkCheck && !linkedPocketId) {
            alert('Activaste la opción de vincular a un bolsillo, pero no has seleccionado ninguno.');
            return;
        }

        // Si dejó escrito un nombre en la caja de añadir viajero sin pulsar "+ Añadir", incorporarlo automáticamente
        const pendingTrvInput = document.getElementById('trip-new-traveler-input');
        if (isShared && pendingTrvInput && pendingTrvInput.value.trim()) {
            _appendDraftTravelerByName(pendingTrvInput.value.trim());
            pendingTrvInput.value = '';
        }

        const customRates = { ...(prevCfg.customRates || {}) };
        let cleanedLegs = [];
        if (isActive && _tripFormDraft.legs.length > 0) {
            for (let i = 0; i < _tripFormDraft.legs.length; i++) {
                const lg = _tripFormDraft.legs[i];
                const lgName = lg.isGeneral ? 'General / Vuelos' : String(lg.name || '').trim();
                if (!lgName) {
                    alert('Escribe el nombre de cada país o tramo añadido (o quita la fila vacía con ×).');
                    return;
                }
                const curr = String(lg.currency || 'COP').toUpperCase();
                const rate = curr === 'COP'
                    ? 1
                    : Math.max(0.0001, round2(Number(lg.rateToCop) || resolveTripCurrencyRateToCop(curr)));
                if (curr !== 'COP') customRates[curr] = rate;
                cleanedLegs.push({
                    id: lg.isGeneral ? 'leg_general' : lg.id,
                    name: lgName,
                    tag: lg.isGeneral ? `${getTripTagSlug(name)}_general` : getTripTagSlug(lgName),
                    isGeneral: Boolean(lg.isGeneral),
                    currency: curr,
                    rateToCop: rate,
                    budget: Math.max(0, round2(Number(lg.budget) || 0))
                });
            }
        }

        let validatedTravelers = [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }];
        if (isShared) {
            const companionsCount = _tripFormDraft.travelers.filter((t) => !t.isMe && String(t.name || '').trim()).length;
            if (companionsCount === 0) {
                alert('Añade al menos un acompañante o viajero para activar el reparto en grupo.');
                return;
            }
            const shareCheck = typeof validateTripTravelersShares === 'function'
                ? validateTripTravelersShares(_tripFormDraft.travelers, _tripFormDraft.splitMode)
                : { valid: true, totalPct: 100, travelers: _tripFormDraft.travelers };
            if (!shareCheck.valid) {
                alert(`La suma de porcentajes de los viajeros debe ser exactamente 100% (actual: ${String(shareCheck.totalPct).replace('.', ',')}%).`);
                return;
            }
            validatedTravelers = shareCheck.travelers;
        }

        const legsSum = round2(cleanedLegs.reduce((s, l) => s + l.budget, 0));
        if (isActive && cleanedLegs.length > 0 && singleBudget > 0 && legsSum > round2(singleBudget + 1)) {
            alert(`La suma de tus destinos (${formatMoney(legsSum)}) supera tu presupuesto total (${formatMoney(singleBudget)}). Toca "Ajustar destinos" o "Subir total" antes de guardar.`);
            return;
        }
        const finalBudget = cleanedLegs.length > 0 ? Math.max(singleBudget, legsSum) : singleBudget;
        const primaryComp = validatedTravelers.find((t) => !t.isMe)?.name || '';
        const keepSameTripHistory = Boolean(prevCfg.active && prevCfg.name === name);
        const nextTripId = keepSameTripHistory
            ? (prevCfg.tripId || '')
            : `trip_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const nextStartedAt = keepSameTripHistory
            ? (prevCfg.startedAt || Date.now())
            : Date.now();
        const preservedActiveLeg = (keepSameTripHistory && cleanedLegs.some((l) => l.id === prevCfg.activeLegId))
            ? prevCfg.activeLegId
            : (cleanedLegs.find((l) => !l.isGeneral)?.id || 'all');

        financeData.tripMode = isActive
            ? {
                active: true,
                tripId: nextTripId,
                startedAt: nextStartedAt,
                name,
                tag: getTripTagSlug(name),
                baseCurrency: 'COP',
                budget: finalBudget,
                isolateBudget,
                linkedPocketId,
                legs: cleanedLegs,
                activeLegId: cleanedLegs.length > 0 ? preservedActiveLeg : 'all',
                isShared,
                splitMode: isShared ? _tripFormDraft.splitMode : 'equal',
                travelers: validatedTravelers,
                companionName: isShared ? primaryComp : '',
                advances: keepSameTripHistory ? (prevCfg.advances || []) : [],
                customRates
            }
            : {
                active: false,
                tripId: '',
                startedAt: 0,
                name: '',
                tag: '',
                budget: 0,
                isolateBudget: true,
                linkedPocketId: null,
                legs: [],
                activeLegId: 'all',
                isShared: false,
                splitMode: 'equal',
                travelers: [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }],
                companionName: '',
                advances: [],
                customRates: {}
            };

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;

        try {
            document.getElementById('trip-mode-modal')?.classList.add('hidden');
            if (typeof forceCloseAllModals === 'function') forceCloseAllModals();
            if (typeof applyThemeUI === 'function') applyThemeUI();
            if (typeof renderTripModeBanner === 'function') renderTripModeBanner();
            if (typeof updateDashboard === 'function') updateDashboard();
        } catch (err) {
            console.error('Error actualizando UI de viaje:', err);
        }

        const scrollToTop = () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
            document.documentElement.scrollTop = 0;
            document.body.scrollTop = 0;
            document.querySelectorAll('.app-container, main').forEach((el) => { el.scrollTop = 0; });
        };
        scrollToTop();
        setTimeout(scrollToTop, 60);

        // Modal motivacional al activar viaje acompañado / en grupo (singular o plural natural)
        if (isActive && isShared && (!prevCfg.active || !prevCfg.isShared)) {
            setTimeout(() => {
                const welcomeModal = document.getElementById('trip-shared-welcome-modal');
                if (!welcomeModal) return;
                const escWel = window.escapeHtml || ((s) => String(s ?? ''));
                const badgeEl = welcomeModal.querySelector('.widget-badge');
                const companionsRaw = validatedTravelers.filter((t) => !t.isMe);
                const companionsNames = companionsRaw.map((t) => escWel(t.name));
                const isGroup = companionsRaw.length > 1;
                const safeCompNames = companionsNames.map((cn) => escWel(cn));
                const namesJoined = safeCompNames.length <= 2
                    ? safeCompNames.join(' y ')
                    : `${safeCompNames.slice(0, -1).join(', ')} y ${safeCompNames[safeCompNames.length - 1]}`;

                if (badgeEl) {
                    if (!isGroup) {
                        const p0 = Math.round(validatedTravelers[0].sharePct);
                        const p1 = Math.round(validatedTravelers[1].sharePct);
                        badgeEl.textContent = `Viaje compartido ${p0}/${p1}`;
                    } else {
                        badgeEl.textContent = `Viaje en grupo · ${validatedTravelers.length} personas`;
                    }
                }

                const descEl = document.getElementById('trip-shared-welcome-desc');
                if (descEl) {
                    descEl.innerHTML = isGroup
                        ? `Disfruta <b>${escWel(name)}</b> al máximo y anota los gastos que compartas con <b>${namesJoined}</b> para cuadrar cuentas sin enredos al regresar.`
                        : `Disfruta <b>${escWel(name)}</b> al máximo y anota los gastos que compartas con <b>${namesJoined}</b> para cuadrar cuentas fácil al regresar.`;
                }

                const tipEl = welcomeModal.querySelector('small');
                if (tipEl) {
                    tipEl.innerHTML = isGroup
                        ? 'En cada gasto podrás elegir con un toque quién pagó y quiénes participaron.'
                        : `En cada gasto podrás marcar con un toque si pagaste tú o <b>${safeCompNames[0] || 'tu acompañante'}</b>.`;
                }

                const closeWelBtn = document.getElementById('btn-close-trip-shared-welcome');
                if (closeWelBtn) closeWelBtn.onclick = () => welcomeModal.classList.add('hidden');
                welcomeModal.classList.remove('hidden');
            }, 180);
        }

        // Al desactivar un viaje que estaba activo: liquidación de grupo + sobrante de bolsillo
        if (prevCfg.active && !isActive) {
            const checkAndOpenLeftover = () => {
                if (!prevCfg.linkedPocketId) return;
                const pocket = (financeData.pockets || []).find((p) => String(p.id) === String(prevCfg.linkedPocketId));
                if (!pocket) return;
                const metrics = typeof computePocketMetrics === 'function'
                    ? computePocketMetrics(pocket)
                    : { balance: Number(pocket.saved || pocket.balance || 0) };

                if (metrics.balance > 0) {
                    setTimeout(() => window.openTripLeftoverModal(pocket, metrics.balance, prevCfg.name), 300);
                }
            };

            if (prevCfg.isShared && typeof computeTripGroupSettlement === 'function') {
                const sett = computeTripGroupSettlement(prevCfg);
                if (sett.totalSharedSpent > 0 || sett.totalAdvances > 0) {
                    setTimeout(() => {
                        window.openTripSettlementModal({
                            tripConfig: prevCfg,
                            settlement: sett,
                            previewOnly: false,
                            onComplete: checkAndOpenLeftover
                        });
                    }, 300);
                } else {
                    checkAndOpenLeftover();
                }
            } else {
                checkAndOpenLeftover();
            }
        }
    }
}, true);

// Modal rápido para registrar abonos parciales entre viajeros a mitad del viaje
window.openTripAdvanceModal = () => {
    if (window.LumenSecurity?.isVaultLocked?.() || !financeData?.tripMode?.active) return;
    const cfg = typeof normalizeTripConfig === 'function' ? normalizeTripConfig(financeData.tripMode) : null;
    if (!cfg || !cfg.isShared || cfg.travelers.length < 2) return;

    let modal = document.getElementById('trip-advance-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'trip-advance-modal';
        modal.className = 'modal hidden';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.style.cssText = 'z-index: 1418; align-items: center; justify-content: center; padding: 16px;';
        modal.innerHTML = `
            <div class="modal-content" style="width:100%; max-width:400px; margin:auto; border-radius:26px; padding:20px 18px;">
                <div class="modal-header" style="margin-bottom:12px;">
                    <div>
                        <h3 style="margin:0; font-size:1.0625rem; font-weight:800;">Abono entre viajeros</h3>
                        <small style="color:var(--text-muted); font-size:0.7188rem;">Adelantos o cruces parciales durante el viaje</small>
                    </div>
                    <button type="button" id="close-trip-advance-btn" class="mini-action-btn">Cerrar</button>
                </div>
                <form id="trip-advance-form" class="data-form">
                    <div class="form-row">
                        <div class="form-group">
                            <label for="trip-adv-from">¿Quién pagó?</label>
                            <select id="trip-adv-from"></select>
                        </div>
                        <div class="form-group">
                            <label for="trip-adv-to">¿Quién recibió?</label>
                            <select id="trip-adv-to"></select>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="trip-adv-amount">Monto abonado en COP ($)</label>
                        <input type="text" id="trip-adv-amount" class="money-input" inputmode="decimal" placeholder="Ej. 200.000" required>
                    </div>
                    <div id="trip-adv-bank-box" class="trip-bento-section" style="margin-bottom:12px;">
                        <div class="switch-row" style="margin-bottom:8px;">
                            <div>
                                <strong id="trip-adv-bank-title" style="font-size:0.75rem;">Impactar mi cuenta real</strong>
                                <small id="trip-adv-bank-sub" style="font-size:0.6562rem;">Actualiza tu saldo disponible al instante</small>
                            </div>
                            <label class="switch" style="transform:scale(0.85); transform-origin:right center; margin:0;"><input type="checkbox" id="trip-adv-sync-bank" checked><span class="slider"></span></label>
                        </div>
                        <select id="trip-adv-account"></select>
                    </div>
                    <div class="form-group">
                        <label for="trip-adv-note">Nota (opcional)</label>
                        <input type="text" id="trip-adv-note" placeholder="Ej. Abono alojamiento por transferencia">
                    </div>
                    <button type="submit" class="btn btn-primary" style="width:100%;">Registrar abono</button>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        modal.addEventListener('click', (ev) => {
            if (ev.target === modal || ev.target.closest('#close-trip-advance-btn')) {
                ev.stopPropagation();
                modal.classList.add('hidden');
            }
        });

        const amtInp = modal.querySelector('#trip-adv-amount');
        amtInp?.addEventListener('input', () => {
            if (typeof applyLiveDecimalFormatting === 'function') applyLiveDecimalFormatting(amtInp);
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const fromSel = modal.querySelector('#trip-adv-from');
    const toSel = modal.querySelector('#trip-adv-to');
    const bankBox = modal.querySelector('#trip-adv-bank-box');
    const bankTitle = modal.querySelector('#trip-adv-bank-title');
    const bankChk = modal.querySelector('#trip-adv-sync-bank');
    const accSel = modal.querySelector('#trip-adv-account');
    const amtInp = modal.querySelector('#trip-adv-amount');
    const noteInp = modal.querySelector('#trip-adv-note');

    const trvOpts = cfg.travelers.map((t) => `<option value="${escA(t.id)}">${esc(t.isMe ? 'Tú' : t.name)}</option>`).join('');
    if (fromSel) fromSel.innerHTML = trvOpts;
    if (toSel) toSel.innerHTML = trvOpts;

    const firstComp = cfg.companions[0]?.id || cfg.travelers[1]?.id || 'me';
    if (fromSel) fromSel.value = firstComp;
    if (toSel) toSel.value = 'me';
    if (amtInp) amtInp.value = '';
    if (noteInp) noteInp.value = '';
    if (bankChk) bankChk.checked = true;

    const liquidAccs = (financeData.customAccounts || []).filter((a) => a && !a.isDeleted && a.category === 'asset' && !String(a.id).startsWith('CxC_'));
    if (accSel) {
        const cleanTxt = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji : ((s) => String(s || ''));
        accSel.innerHTML = liquidAccs.map((a) => `<option value="${escA(a.id)}" ${a.isDefault ? 'selected' : ''}>${esc(cleanTxt(a.name))}</option>`).join('');
    }

    const syncBankVisibility = () => {
        const fVal = fromSel?.value || '';
        const tVal = toSel?.value || '';
        const involvesMe = (fVal === 'me' || tVal === 'me') && fVal !== tVal;
        bankBox?.classList.toggle('hidden', !involvesMe);
        if (involvesMe && bankTitle) {
            bankTitle.textContent = tVal === 'me' ? 'Sumar entrada a mi cuenta' : 'Descontar salida de mi cuenta';
        }
        if (accSel) accSel.disabled = !(bankChk?.checked);
    };

    if (fromSel) fromSel.onchange = syncBankVisibility;
    if (toSel) toSel.onchange = syncBankVisibility;
    if (bankChk) bankChk.onchange = syncBankVisibility;
    syncBankVisibility();

    const formEl = modal.querySelector('#trip-advance-form');
    if (formEl) {
        formEl.onsubmit = (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            const fId = fromSel?.value || '';
            const tId = toSel?.value || '';
            const amt = parseMoneyInput(amtInp?.value || '0');
            const note = (noteInp?.value || '').trim();
            if (!fId || !tId || fId === tId) {
                alert('El viajero que entrega y el que recibe deben ser distintos.');
                return;
            }
            if (amt <= 0) {
                alert('Ingresa un monto de abono mayor a $ 0.');
                return;
            }

            let linkedTxId = null;
            const involvesMe = fId === 'me' || tId === 'me';
            if (involvesMe && bankChk?.checked && accSel?.value) {
                const now = new Date();
                const txId = typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime()) : now.getTime();
                const fromName = cfg.travelers.find((x) => x.id === fId)?.name || 'Viajero';
                const toName = cfg.travelers.find((x) => x.id === tId)?.name || 'Viajero';
                const descBase = tId === 'me'
                    ? `Abono viaje ${cfg.name} recibido de ${fromName}`
                    : `Abono viaje ${cfg.name} enviado a ${toName}`;

                financeData.transactions.push({
                    id: txId,
                    monthId: getMonthId(now),
                    type: tId === 'me' ? 'income' : 'expense',
                    status: 'closed',
                    account: accSel.value,
                    description: note ? `${descBase} · ${note}` : descBase,
                    amount: round2(amt),
                    date: `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, 12:00`,
                    isAdjustment: true,
                    isTripIsolated: true,
                    isTripSettlementAdvance: true,
                    tripId: cfg.tripId || '',
                    tripName: cfg.name,
                    tripAdvanceFromId: fId,
                    tripAdvanceToId: tId,
                    tags: [cfg.tag]
                });
                linkedTxId = txId;
            }

            if (!Array.isArray(financeData.tripMode.advances)) financeData.tripMode.advances = [];
            financeData.tripMode.advances.push({
                id: `adv_${Date.now().toString(36)}`,
                fromId: fId,
                toId: tId,
                amountCop: round2(amt),
                date: new Date().toLocaleDateString('en-CA'),
                note,
                linkedTxId
            });

            localStorage.setItem('myFinances', JSON.stringify(financeData));
            modal.classList.add('hidden');
            if (typeof renderTripModeBanner === 'function') renderTripModeBanner();
            if (!document.getElementById('trip-mode-modal')?.classList.contains('hidden')) {
                window.renderTripModeUI?.();
            }
            if (!document.getElementById('trip-settlement-modal')?.classList.contains('hidden')) {
                const freshCfg = normalizeTripConfig(financeData.tripMode);
                window.openTripSettlementModal?.({
                    tripConfig: freshCfg,
                    settlement: computeTripGroupSettlement(freshCfg),
                    previewOnly: true
                });
            }
            if (typeof updateDashboard === 'function') updateDashboard();
        };
    }

    modal.classList.remove('hidden');
};

window.openTripSettlementModal = (params = {}) => {
    const {
        tripConfig = null,
        settlement = null,
        previewOnly = false,
        tripName = '',
        companionName = '',
        myShare = 0,
        compShare = 0,
        onComplete = null
    } = params;

    let modal = document.getElementById('trip-settlement-modal');
    if (modal && modal.dataset.shellV2 !== '1') {
        modal.remove();
        modal = null;
    }

    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'trip-settlement-modal';
        modal.dataset.shellV2 = '1';
        modal.className = 'modal hidden';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.style.cssText = 'z-index: 1385; align-items: center; justify-content: center; padding: 16px;';
        modal.innerHTML = `
            <div class="modal-content trip-sett-shell">
                <div class="trip-sett-header">
                    <div style="display:flex; align-items:center; gap:10px; min-width:0; flex:1;">
                        <span class="drawer-icon-box accent-box" style="width:36px; height:36px; border-radius:11px; flex-shrink:0;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                        </span>
                        <div style="min-width:0; flex:1;">
                            <h3 id="trip-settlement-title" style="margin:0; font-size:1.0312rem; font-weight:800; color:var(--text-main); line-height:1.2; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Cierre del viaje</h3>
                            <small id="trip-settlement-subtitle" style="display:block; font-size:0.7188rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;"></small>
                        </div>
                    </div>
                    <button type="button" id="btn-trip-settlement-top-close" class="btn-close-modal">Cerrar</button>
                </div>

                <div id="trip-settlement-scroll-body" class="trip-sett-body">
                    <div id="trip-settlement-verdict" class="trip-sett-verdict-card"></div>
                    <div id="trip-settlement-breakdown"></div>
                </div>

                <div class="trip-sett-footer">
                    <button type="button" id="btn-trip-settlement-confirm" class="btn btn-primary" style="width:100%;">Guardar en "Me debe"</button>
                    <button type="button" id="btn-trip-settlement-absorb" class="btn btn-secondary" style="width:100%;">Cerrar</button>
                    <small id="trip-settlement-note" class="trip-sett-note"></small>
                </div>
            </div>`;
        document.body.appendChild(modal);
    }

    // Construir liquidación unificada (compatible con llamadas 50/50 legadas y con grupo multi-viajero)
    let cfg = tripConfig ? (typeof normalizeTripConfig === 'function' ? normalizeTripConfig(tripConfig) : tripConfig) : null;
    let sett = settlement;

    if (!sett) {
        if (cfg && typeof computeTripGroupSettlement === 'function') {
            sett = computeTripGroupSettlement(cfg);
        } else {
            const cName = companionName || 'Acompañante';
            const tot = round2((Number(myShare) || 0) + (Number(compShare) || 0));
            const half = round2(tot / 2);
            const myNet = round2((Number(myShare) || 0) - half);
            cfg = {
                name: tripName || 'Viaje',
                tag: typeof getTripTagSlug === 'function' ? getTripTagSlug(tripName || 'viaje') : 'viaje',
                splitMode: 'equal',
                travelers: [
                    { id: 'me', name: 'Tú', isMe: true, sharePct: 50 },
                    { id: 'trv_1', name: cName, isMe: false, sharePct: 50 }
                ]
            };
            const minTrf = [];
            if (myNet > 0.01) {
                minTrf.push({ fromId: 'trv_1', fromName: cName, toId: 'me', toName: 'Tú', amount: myNet, involvesMe: true, directionForMe: 'collect' });
            } else if (myNet < -0.01) {
                minTrf.push({ fromId: 'me', fromName: 'Tú', toId: 'trv_1', toName: cName, amount: Math.abs(myNet), involvesMe: true, directionForMe: 'pay' });
            }
            sett = {
                totalSharedSpent: tot,
                totalAdvances: 0,
                myNetBalance: myNet,
                balances: [
                    { id: 'me', name: 'Tú', isMe: true, sharePct: 50, paidShared: round2(myShare), consumedShared: half, advancesSent: 0, advancesReceived: 0, netBalance: myNet },
                    { id: 'trv_1', name: cName, isMe: false, sharePct: 50, paidShared: round2(compShare), consumedShared: half, advancesSent: 0, advancesReceived: 0, netBalance: round2(-myNet) }
                ],
                minimumTransfers: minTrf,
                collectTransfersForMe: minTrf.filter((t) => t.directionForMe === 'collect'),
                payTransfersForMe: minTrf.filter((t) => t.directionForMe === 'pay'),
                peerTransfers: []
            };
        }
    }

    const titleEl = document.getElementById('trip-settlement-title');
    const subEl = document.getElementById('trip-settlement-subtitle');
    const scrollBodyEl = document.getElementById('trip-settlement-scroll-body');
    const breakdownEl = document.getElementById('trip-settlement-breakdown');
    const verdictEl = document.getElementById('trip-settlement-verdict');
    const confirmBtn = document.getElementById('btn-trip-settlement-confirm');
    const absorbBtn = document.getElementById('btn-trip-settlement-absorb');
    const topCloseBtn = document.getElementById('btn-trip-settlement-top-close');
    const noteEl = document.getElementById('trip-settlement-note');

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const effTripName = cfg?.name || tripName || 'Viaje';
    const trvCount = sett.balances?.length || 2;
    const modeTxt = cfg?.splitMode === 'custom' ? 'Por %' : 'Partes iguales';

    if (titleEl) titleEl.textContent = previewOnly ? 'Cruce del grupo' : 'Cierre del viaje';
    if (subEl) subEl.textContent = `${effTripName} · ${trvCount} personas (${modeTxt})`;

    const collectList = sett.collectTransfersForMe || [];
    const payList = sett.payTransfersForMe || [];
    const peerList = sett.peerTransfers || [];
    const myTransfers = [...collectList, ...payList];
    const totalToCollect = round2(collectList.reduce((s, x) => s + x.amount, 0));
    const totalToPay = round2(payList.reduce((s, x) => s + x.amount, 0));
    const totalShared = round2(sett.totalSharedSpent || 0);

    // 1. Tarjeta protagonista de veredicto sin líneas huérfanas
    verdictEl.className = 'trip-sett-verdict-card';
    if (totalToCollect > 0.01) {
        verdictEl.classList.add('is-collect');
        const kickerTxt = collectList.length === 1
            ? `Te debe ${esc(collectList[0].fromName)}`
            : `Saldo a tu favor · ${collectList.length} personas`;
        verdictEl.innerHTML = `
            <span class="trip-sett-verdict-kicker">${kickerTxt}</span>
            <strong class="trip-sett-verdict-amount privacy-sensitive">+${_fmtTripMoneyHtml(totalToCollect)}</strong>
            <span class="trip-sett-verdict-sub privacy-sensitive">Gasto compartido total: ${formatMoney(totalShared)}</span>
        `;
    } else if (totalToPay > 0.01) {
        verdictEl.classList.add('is-pay');
        const kickerTxt = payList.length === 1
            ? `Le debes a ${esc(payList[0].toName)}`
            : `Saldo por pagar · ${payList.length} personas`;
        verdictEl.innerHTML = `
            <span class="trip-sett-verdict-kicker">${kickerTxt}</span>
            <strong class="trip-sett-verdict-amount privacy-sensitive">-${_fmtTripMoneyHtml(totalToPay)}</strong>
            <span class="trip-sett-verdict-sub privacy-sensitive">Gasto compartido total: ${formatMoney(totalShared)}</span>
        `;
    } else {
        verdictEl.classList.add('is-collect');
        verdictEl.innerHTML = `
            <span class="trip-sett-verdict-kicker">Cuentas claras</span>
            <strong class="trip-sett-verdict-amount" style="font-size:1.0312rem;">¡Estás a paz y salvo con el grupo!</strong>
            <span class="trip-sett-verdict-sub privacy-sensitive">Gasto compartido total: ${formatMoney(totalShared)}</span>
        `;
    }

    // 2. Renderizador de filas de transferencia (1 línea limpia en móvil)
    const renderTransferRow = (tr) => {
        const rowCls = tr.involvesMe ? 'is-mine' : 'is-peer';
        const amtCls = tr.directionForMe === 'collect' ? 'positive' : (tr.directionForMe === 'pay' ? 'negative' : '');
        const sign = tr.directionForMe === 'collect' ? '+' : (tr.directionForMe === 'pay' ? '-' : '');
        const fromLbl = tr.fromId === 'me' ? 'Tú' : tr.fromName;
        const toLbl = tr.toId === 'me' ? 'Tú' : tr.toName;
        const subHint = tr.directionForMe === 'collect'
            ? 'Te transfiere a ti'
            : (tr.directionForMe === 'pay' ? 'Debes transferirle' : 'Pago directo entre ellos');
        return `
            <div class="trip-sett-transfer-row ${rowCls}">
                <div class="trip-sett-row-copy">
                    <strong>${esc(fromLbl)} → ${esc(toLbl)}</strong>
                    <small>${esc(subHint)}</small>
                </div>
                <strong class="${amtCls} privacy-sensitive" style="font-size:0.8438rem; flex-shrink:0;">${sign}${_fmtTripMoneyHtml(tr.amount)}</strong>
            </div>
        `;
    };

    const myTransfersTitle = totalToCollect > 0.01 && totalToPay <= 0.01
        ? `Tus cobros directos (${myTransfers.length})`
        : (totalToPay > 0.01 && totalToCollect <= 0.01
            ? `Tus pagos pendientes (${myTransfers.length})`
            : `Tus cruces directos (${myTransfers.length})`);

    const myTransfersHtml = myTransfers.length > 0
        ? `<div style="margin-bottom:10px;">
            <span class="trip-sec-kicker" style="display:block; margin:0 2px 6px 2px;">${myTransfersTitle}</span>
            <div class="trip-sett-transfer-list">${myTransfers.map(renderTransferRow).join('')}</div>
           </div>`
        : '';

    const openPeersByDefault = myTransfers.length === 0 || (myTransfers.length + peerList.length <= 3);
    const peerTransfersHtml = peerList.length > 0
        ? `<details class="trip-sett-accordion" style="margin-bottom:9px;" ${openPeersByDefault ? 'open' : ''}>
            <summary>
                <span>Pagos entre acompañantes (${peerList.length})</span>
                <span class="trip-sett-chev" aria-hidden="true">▾</span>
            </summary>
            <div class="trip-sett-accordion-body">
                <div class="trip-sett-transfer-list">${peerList.map(renderTransferRow).join('')}</div>
            </div>
           </details>`
        : '';

    const balancesHtml = (sett.balances || []).map((b) => {
        const netCls = b.netBalance > 0.01 ? 'positive' : (b.netBalance < -0.01 ? 'negative' : '');
        const sign = b.netBalance > 0.01 ? '+' : '';
        const pctStr = String(round2(b.sharePct)).replace('.', ',');
        const advDelta = round2((b.advancesSent || 0) - (b.advancesReceived || 0));
        const advNote = Math.abs(advDelta) > 0.01
            ? ` · Abonos ${advDelta > 0 ? '+' : ''}${formatCompact(advDelta)}`
            : '';
        return `
            <div class="trip-sett-balance-row">
                <div class="trip-sett-row-copy">
                    <strong>${esc(b.isMe ? 'Tú' : b.name)} · ${pctStr}%</strong>
                    <small class="privacy-sensitive">Pagó ${formatCompact(b.paidShared)} · Cuota ${formatCompact(b.consumedShared)}${esc(advNote)}</small>
                </div>
                <strong class="${netCls} privacy-sensitive" style="font-size:0.8125rem; flex-shrink:0;">${sign}${_fmtTripMoneyHtml(b.netBalance)}</strong>
            </div>
        `;
    }).join('');

    const openBalancesByDefault = (myTransfers.length === 0 && peerList.length === 0) || trvCount <= 2;
    const balancesAccordionHtml = `
        <details class="trip-sett-accordion" ${openBalancesByDefault ? 'open' : ''}>
            <summary>
                <span>Resumen por persona (${trvCount})</span>
                <span class="trip-sett-chev" aria-hidden="true">▾</span>
            </summary>
            <div class="trip-sett-accordion-body">
                <div class="trip-sett-balance-list">${balancesHtml}</div>
            </div>
        </details>
    `;

    breakdownEl.innerHTML = `${myTransfersHtml}${peerTransfersHtml}${balancesAccordionHtml}`;

    const finishFlow = () => {
        modal.classList.add('hidden');
        if (typeof onComplete === 'function') onComplete();
    };

    if (topCloseBtn) {
        topCloseBtn.onclick = () => {
            if (previewOnly) modal.classList.add('hidden');
            else finishFlow();
        };
    }

    if (previewOnly) {
        confirmBtn.classList.remove('hidden');
        confirmBtn.style.backgroundColor = 'var(--accent)';
        confirmBtn.style.borderColor = 'transparent';
        confirmBtn.textContent = '+ Registrar abono entre viajeros';
        confirmBtn.onclick = () => {
            modal.classList.add('hidden');
            window.openTripAdvanceModal?.();
        };
        absorbBtn.textContent = 'Listo';
        absorbBtn.onclick = () => modal.classList.add('hidden');
        if (noteEl) noteEl.textContent = 'Al cerrar el viaje podrás guardar tus cobros en "Me debe" con un toque.';
    } else if (totalToCollect > 0.01) {
        confirmBtn.classList.remove('hidden');
        confirmBtn.style.backgroundColor = 'var(--sem-income)';
        confirmBtn.style.borderColor = 'transparent';
        confirmBtn.textContent = collectList.length === 1
            ? 'Crear cobro en "Me debe"'
            : `Crear ${collectList.length} cobros en "Me debe"`;
        absorbBtn.textContent = 'No cobrar (asumir gasto)';
        if (noteEl) {
            noteEl.textContent = peerList.length > 0
                ? 'Solo se guardan tus cobros; los pagos entre acompañantes son informativos.'
                : 'Si eliges "No cobrar", lo que pagaste queda como gasto propio del viaje.';
        }

        confirmBtn.onclick = () => {
            const now = new Date();
            const dateStr = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, 12:00`;
            collectList.forEach((tr, idx) => {
                const cleanPerson = String(tr.fromName || 'Viajero').trim();
                const accId = 'CxC_' + cleanPerson.replace(/\s+/g, '_');
                if (!financeData.customAccounts.some((a) => a.id === accId)) {
                    financeData.customAccounts.push({
                        id: accId,
                        name: `Me debe: ${cleanPerson}`,
                        category: 'asset',
                        isDefault: false,
                        showWhenZero: true,
                        excludeFromLiquidity: true
                    });
                }
                const txId = typeof window.allocUniqueTxId === 'function'
                    ? window.allocUniqueTxId(now.getTime() + idx)
                    : (now.getTime() + idx);
                financeData.transactions.push({
                    id: txId,
                    monthId: getMonthId(now),
                    type: 'income',
                    status: 'closed',
                    account: accId,
                    description: `Liquidación viaje ${effTripName} (${cleanPerson})`,
                    amount: round2(tr.amount),
                    date: dateStr,
                    isAdjustment: true
                });
            });
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            if (typeof renderAccountSelects === 'function') renderAccountSelects();
            if (typeof updateDashboard === 'function') updateDashboard();
            finishFlow();
        };
        absorbBtn.onclick = () => finishFlow();
    } else if (totalToPay > 0.01) {
        confirmBtn.classList.remove('hidden');
        confirmBtn.style.backgroundColor = 'var(--sem-danger)';
        confirmBtn.style.borderColor = 'transparent';
        confirmBtn.textContent = payList.length === 1
            ? 'Registrar deuda por pagar'
            : `Registrar ${payList.length} deudas por pagar`;
        absorbBtn.textContent = 'Ya lo saldé (no registrar)';
        if (noteEl) {
            noteEl.textContent = 'Se creará un compromiso pendiente por cada saldo que debes al grupo.';
        }

        confirmBtn.onclick = () => {
            const now = new Date();
            const dateStr = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, 12:00`;
            const tripSlug = typeof getTripTagSlug === 'function' ? getTripTagSlug(effTripName) : 'viaje';
            const fallbackExpenseCat = (financeData.categories?.expense || []).find((c) => c.name.includes('Otros Gastos'))?.name || 'Otros Gastos';

            payList.forEach((tr, idx) => {
                const debtId = `Deuda_${now.getTime()}_${idx + 1}`;
                const cleanCreditor = String(tr.toName || 'Viajero').trim();
                financeData.customAccounts.push({
                    id: debtId,
                    name: cleanCreditor,
                    category: 'debt',
                    debtType: 'fixed',
                    isDefault: false,
                    showWhenZero: false,
                    hasCreditLimit: false,
                    creditLimit: 0,
                    debtOriginal: round2(tr.amount),
                    debtTotalQuotes: 1,
                    debtPaidQuotes: 0,
                    debtRate: 0,
                    debtRateType: 'monthly',
                    debtMonthlyPayment: round2(tr.amount),
                    payrollDeduction: false
                });
                const txId = typeof window.allocUniqueTxId === 'function'
                    ? window.allocUniqueTxId(now.getTime() + 10 + idx)
                    : (now.getTime() + 10 + idx);
                financeData.transactions.push({
                    id: txId,
                    monthId: getMonthId(now),
                    type: 'expense',
                    status: 'closed',
                    account: debtId,
                    category: fallbackExpenseCat,
                    subcategory: 'General',
                    description: `Liquidación viaje ${effTripName} (${cleanCreditor})`,
                    amount: round2(tr.amount),
                    tripName: effTripName,
                    isTripIsolated: true,
                    isTripSettlementRecord: true,
                    tags: [tripSlug],
                    date: dateStr,
                    isAdjustment: false
                });
            });
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            if (typeof renderAccountSelects === 'function') renderAccountSelects();
            if (typeof updateDashboard === 'function') updateDashboard();
            finishFlow();
        };
        absorbBtn.onclick = () => finishFlow();
    } else {
        confirmBtn.classList.add('hidden');
        absorbBtn.textContent = 'Continuar';
        if (noteEl) noteEl.textContent = 'No tienes saldos pendientes por cobrar ni pagar.';
        absorbBtn.onclick = () => finishFlow();
    }

    modal.classList.remove('hidden');
    if (scrollBodyEl) {
        scrollBodyEl.scrollTop = 0;
        requestAnimationFrame(() => { scrollBodyEl.scrollTop = 0; });
    }
};

window.openTripLeftoverModal = (pocket, remainingBalance, tripName) => {
    let modal = document.getElementById('trip-leftover-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'trip-leftover-modal';
        modal.className = 'modal hidden';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.style.cssText = 'z-index: 1390; align-items: center; justify-content: center; padding: 16px;';
        modal.innerHTML = `
            <div class="modal-content" style="width: 100%; max-width: 400px; height: auto; min-height: 0; margin: auto; border-radius: 24px; display: flex; flex-direction: column; gap: 14px; padding: 22px 18px 18px 18px;">
                <div style="text-align:center;">
                    <div style="width:48px; height:48px; border-radius:14px; background:var(--sem-income-soft); color:var(--sem-income); display:flex; align-items:center; justify-content:center; margin:0 auto 10px auto;">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z"/><path d="M2 9v1c0 1.1.9 2 2 2h1"/><path d="M16 11h.01"/></svg>
                    </div>
                    <h3 style="margin:0 0 5px 0; font-size:1.125rem; font-weight:800; color:var(--text-main); letter-spacing:-0.25px;">¡Te sobró dinero del viaje!</h3>
                    <p id="trip-leftover-desc" style="margin:0; font-size:0.7812rem; color:var(--text-muted); line-height:1.45;"></p>
                </div>

                <div class="form-group" style="margin:0;">
                    <label for="bento-trigger-trip-leftover-account-select">Destino del saldo sobrante</label>
                    <button type="button" id="bento-trigger-trip-leftover-account-select" class="bento-select-trigger" data-target-select="trip-leftover-account-select" aria-haspopup="listbox">
                        <span class="bento-trigger-text">Elegir cuenta o bolsillo...</span>
                        <svg class="bento-trigger-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                    <select id="trip-leftover-account-select" class="hidden" aria-hidden="true" tabindex="-1" aria-label="Destino del saldo sobrante">
                        <option value="">Elegir cuenta o bolsillo...</option>
                    </select>
                </div>

                <div style="display:flex; flex-direction:column; gap:8px;">
                    <button type="button" id="btn-trip-leftover-transfer" class="btn btn-primary" style="width:100%;">Transferir saldo →</button>
                    <button type="button" id="btn-trip-leftover-keep" class="btn btn-secondary" style="width:100%;">Conservar en el bolsillo</button>
                </div>
            </div>`;
        document.body.appendChild(modal);
    }

    const descEl = document.getElementById('trip-leftover-desc');
    const accSelect = document.getElementById('trip-leftover-account-select');
    const transferBtn = document.getElementById('btn-trip-leftover-transfer');
    const keepBtn = document.getElementById('btn-trip-leftover-keep');
    if (!descEl || !accSelect || !transferBtn || !keepBtn) return;

    const escLeft = window.escapeHtml || ((s) => String(s ?? ''));
    const escLeftA = window.escapeAttr || escLeft;
    const cleanPocketName = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(pocket.name) : pocket.name;
    descEl.innerHTML = `En tu bolsillo <b>${escLeft(cleanPocketName)}</b> quedaron <strong class="positive privacy-sensitive">${formatMoneyHtml(remainingBalance)}</strong> sin usar. ¿Qué deseas hacer con este saldo?`;

    const cleanText = (s) => typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(String(s || '')) : String(s || '');
    const getMetrics = typeof computePocketMetrics === 'function'
        ? computePocketMetrics
        : (p) => ({ balance: Number(p.saved || p.balance || 0) });

    const accountItems = [];
    const seenIds = new Set();

    if (Array.isArray(financeData.customAccounts)) {
        financeData.customAccounts.forEach(acc => {
            if (!acc || acc.isDeleted || acc.category !== 'asset' || String(acc.id).startsWith('CxC_')) return;
            if (!seenIds.has(String(acc.id))) {
                seenIds.add(String(acc.id));
                accountItems.push({ id: acc.id, name: cleanText(acc.name) });
            }
        });
    }

    const otherPockets = (financeData.pockets || []).filter(p => !p.isDeleted && String(p.id) !== String(pocket.id));

    let optionsHtml = `<option value="">Elegir cuenta o bolsillo...</option>`;
    if (accountItems.length > 0) {
        optionsHtml += `<optgroup label="Mis Cuentas">`;
        accountItems.forEach(acc => {
            optionsHtml += `<option value="${escLeftA(acc.id)}">${escLeft(acc.name)}</option>`;
        });
        optionsHtml += `</optgroup>`;
    }
    if (otherPockets.length > 0) {
        optionsHtml += `<optgroup label="Otros Bolsillos de Ahorro">`;
        otherPockets.forEach(p => {
            const m = getMetrics(p);
            optionsHtml += `<option value="${escLeftA(p.id)}">• ${escLeft(cleanText(p.name))} (${formatMoney(m.balance)})</option>`;
        });
        optionsHtml += `</optgroup>`;
    }
    accSelect.innerHTML = optionsHtml;
    accSelect.value = '';
    accSelect.dispatchEvent(new Event('change', { bubbles: true }));

    keepBtn.onclick = () => {
        modal.classList.add('hidden');
    };

    transferBtn.onclick = () => {
        const targetAccId = accSelect.value;
        if (!targetAccId) {
            alert('Por favor selecciona una cuenta o bolsillo destino para transferir el saldo.');
            return;
        }

        const now = new Date();
        const txId = typeof window.allocUniqueTxId === 'function' ? window.allocUniqueTxId(now.getTime()) : now.getTime();
        const formattedDate = `${now.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${now.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
        const newTx = {
            id: txId,
            monthId: getMonthId(now),
            type: 'transfer',
            status: 'closed',
            account: pocket.id,
            toAccount: targetAccId,
            amount: round2(remainingBalance),
            description: `Sobrante viaje ${tripName || ''} (${cleanPocketName})`.trim(),
            date: formattedDate,
            category: 'Transferencia',
            tags: [],
            isDeleted: false
        };

        if (typeof adjustPocketBalance === 'function') adjustPocketBalance(pocket.id, -round2(remainingBalance));
        const targetPocket = (financeData.pockets || []).find(p => String(p.id) === String(targetAccId));
        if (targetPocket && typeof adjustPocketBalance === 'function') adjustPocketBalance(targetPocket.id, round2(remainingBalance));

        financeData.transactions.push(newTx);
        localStorage.setItem('myFinances', JSON.stringify(financeData));

        modal.classList.add('hidden');
        if (typeof renderAccountSelects === 'function') renderAccountSelects();
        if (typeof updateDashboard === 'function') updateDashboard();
        if (typeof renderPocketsView === 'function') renderPocketsView();
        window.showLumenToast?.('Saldo sobrante transferido correctamente', 'success');
    };

    modal.classList.remove('hidden');
};
let tripUserOverrodeAccount = false;
            let _tripAccountPickerInteracted = false;
            let _isApplyingTripAccountDom = false;

let _txModalTripState = {
    initializedForSession: false,
    legId: 'all',
    isShared: true,
    payerId: 'me',
    participantIds: ['me'],
    lastMyAccountId: ''
};

const _getNormalizedActiveTrip = () => {
    if (window.LumenSecurity?.isVaultLocked?.() || typeof financeData !== 'object' || !financeData?.tripMode) {
        return { active: false, hasMultiLegs: false, legs: [], isShared: false, travelers: [{ id: 'me', name: 'Tú', isMe: true, sharePct: 100 }], companions: [] };
    }
    return typeof normalizeTripConfig === 'function'
        ? normalizeTripConfig(financeData.tripMode)
        : financeData.tripMode;
};

const _pickDefaultModalTripLeg = (cfg) => {
    if (!cfg || !cfg.active || !cfg.hasMultiLegs || !Array.isArray(cfg.legs) || cfg.legs.length === 0) {
        return null;
    }
    if (cfg.activeLegId && cfg.activeLegId !== 'all') {
        const explicit = cfg.legs.find((l) => l.id === cfg.activeLegId);
        if (explicit) return explicit;
    }
    return cfg.legs.find((l) => !l.isGeneral) || cfg.legs[0] || null;
};

const _exportActiveLegFxGlobals = (legObj) => {
    if (legObj && legObj.currency && legObj.currency !== 'COP') {
        window._activeTxTripLegId = legObj.id;
        window._activeTxTripLegCurrency = legObj.currency;
        window._activeTxTripLegRate = legObj.rateToCop || 1;
    } else {
        window._activeTxTripLegId = legObj ? legObj.id : '';
        window._activeTxTripLegCurrency = 'COP';
        window._activeTxTripLegRate = 1;
    }
};

window.resolveDefaultTripModalCurrency = () => {
    const allowMultileg = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('trip_multileg_group');
    const editId = document.getElementById('edit-id')?.value || '';
    const txType = (document.getElementById('type')?.value || document.getElementById('trans-type')?.value || 'expense').toLowerCase();
    const isExpense = txType === 'expense' || txType === 'gasto';
    const cfg = _getNormalizedActiveTrip();

    if (!allowMultileg || editId || !cfg.active || !isExpense || !cfg.hasMultiLegs) {
        _exportActiveLegFxGlobals(null);
        return 'COP';
    }

    const chosenLeg = (_txModalTripState.initializedForSession && _txModalTripState.legId)
        ? (cfg.legs.find((l) => l.id === _txModalTripState.legId) || _pickDefaultModalTripLeg(cfg))
        : _pickDefaultModalTripLeg(cfg);

    if (chosenLeg) {
        _txModalTripState.legId = chosenLeg.id;
        _exportActiveLegFxGlobals(chosenLeg);
        return chosenLeg.currency || 'COP';
    }

    _exportActiveLegFxGlobals(null);
    return 'COP';
};

const _syncAccountBentoTrigger = (accSelect, locked, customLabel = '') => {
    const triggerBtn = document.getElementById('bento-trigger-account');
    if (!triggerBtn) return;
    triggerBtn.disabled = Boolean(locked);
    triggerBtn.style.opacity = locked ? '0.72' : '1';
    triggerBtn.style.pointerEvents = locked ? 'none' : 'auto';
    const txtEl = triggerBtn.querySelector('.bento-trigger-text');
    if (txtEl) {
        const selectedOpt = accSelect?.options?.[accSelect.selectedIndex];
        txtEl.textContent = customLabel || (selectedOpt ? selectedOpt.textContent : 'Seleccionar...');
    }
};

const _syncTripTagsInTxModal = (cfg, legObj = null) => {
    const tagsInput = document.getElementById('trans-tags');
    if (!tagsInput || !cfg || !cfg.active || !cfg.name) return;

    const masterSlug = cfg.tag || getTripTagSlug(cfg.name);
    const allLegSlugs = new Set((cfg.legs || []).map((l) => String(l.tag || '').toLowerCase()).filter(Boolean));
    const currentTokens = String(tagsInput.value || '')
        .split(/\s+/)
        .map((tk) => tk.trim())
        .filter(Boolean);

    const preserved = [];
    const seenLower = new Set();
    currentTokens.forEach((tk) => {
        const cleanSlug = tk.replace(/^#+/, '').toLowerCase();
        if (!cleanSlug) return;
        if (cleanSlug !== masterSlug && allLegSlugs.has(cleanSlug)) return;
        if (!seenLower.has(cleanSlug)) {
            seenLower.add(cleanSlug);
            preserved.push(tk.startsWith('#') ? tk : `#${cleanSlug}`);
        }
    });

    if (!seenLower.has(masterSlug)) {
        preserved.push(`#${masterSlug}`);
        seenLower.add(masterSlug);
    }

    if (legObj && !legObj.isGeneral && legObj.tag) {
        const legSlug = String(legObj.tag).toLowerCase();
        if (legSlug && !seenLower.has(legSlug)) {
            preserved.push(`#${legSlug}`);
            seenLower.add(legSlug);
        }
    }

    tagsInput.value = preserved.join(' ').trim();
    if (typeof renderTxModalTagSuggestions === 'function') renderTxModalTagSuggestions();
};

const _renderTxTripLegSelectorBar = (cfg, isExpense, isNonTripEdit) => {
    const allowMultileg = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('trip_multileg_group');
    let legBar = document.getElementById('tx-trip-leg-selector-bar');
    if (legBar) legBar.setAttribute('data-min-mode', 'expert');
    if (!allowMultileg || !cfg.active || !cfg.hasMultiLegs || !isExpense || isNonTripEdit) {
        legBar?.classList.add('hidden');
        return;
    }

    if (!legBar) {
        legBar = document.createElement('div');
        legBar.id = 'tx-trip-leg-selector-bar';
        legBar.className = 'tx-trip-leg-bar';
        const heroCard = document.getElementById('tx-hero-amount-card');
        const typeRow = document.getElementById('tx-type-segmented')?.closest('.form-row, .form-group');
        if (heroCard) heroCard.insertAdjacentElement('beforebegin', legBar);
        else if (typeRow) typeRow.insertAdjacentElement('afterend', legBar);
    }

    if (!cfg.legs.some((l) => l.id === _txModalTripState.legId)) {
        const defLeg = _pickDefaultModalTripLeg(cfg);
        _txModalTripState.legId = defLeg ? defLeg.id : (cfg.legs[0]?.id || 'all');
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const isEditing = Boolean(document.getElementById('edit-id')?.value);

    legBar.innerHTML = `
        <small>Tramo</small>
        <div class="tx-trip-leg-select-pills" role="tablist" aria-label="País o tramo del gasto">
            ${cfg.legs.map((lg) => {
                const isAct = lg.id === _txModalTripState.legId;
                const fxSuffix = (!isEditing && lg.currency && lg.currency !== 'COP') ? ` · ${lg.currency}` : '';
                return `<button type="button" class="trip-banner-leg-pill${isAct ? ' active' : ''}" style="padding:4px 9px; font-size:0.6562rem;" data-tx-pick-leg="${escA(lg.id)}">${esc(lg.name + fxSuffix)}</button>`;
            }).join('')}
        </div>
    `;
    legBar.classList.remove('hidden');

    legBar.querySelectorAll('[data-tx-pick-leg]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            const pickedId = btn.getAttribute('data-tx-pick-leg') || '';
            const legObj = cfg.legs.find((l) => l.id === pickedId) || null;
            if (!legObj) return;

            _txModalTripState.legId = legObj.id;
            _syncTripTagsInTxModal(cfg, legObj);
            _renderTxTripLegSelectorBar(cfg, true, false);

            if (!document.getElementById('edit-id')?.value) {
                _exportActiveLegFxGlobals(legObj);
                if (typeof window.setActiveTxCurrency === 'function') {
                    window.setActiveTxCurrency(legObj.currency || 'COP', { preserveAmount: true, clearOnSwitch: false });
                }
            }
            if (typeof syncTripBudgetIsolationInModal === 'function') syncTripBudgetIsolationInModal();
        });
    });
};

const _updateTripTxSplitLivePreview = (cfgOverride = null) => {
    const sharedBox = document.getElementById('tx-shared-trip-controls');
    if (!sharedBox || sharedBox.classList.contains('hidden')) return;

    const cfg = cfgOverride || _getNormalizedActiveTrip();
    if (!cfg.active || !cfg.isShared) return;

    const previewEl = sharedBox.querySelector('#tx-trip-split-preview');
    const isSharedOn = Boolean(_txModalTripState.isShared);
    const amtCop = typeof window.getActiveTxAmountCop === 'function'
        ? window.getActiveTxAmountCop()
        : Math.max(0, round2(parseMoneyInput(document.getElementById('amount')?.value || '0')));

    const split = typeof computeTripExpenseSplit === 'function'
        ? computeTripExpenseSplit({
            amountCop: amtCop,
            tripConfig: cfg,
            payerId: isSharedOn ? _txModalTripState.payerId : 'me',
            participantIds: _txModalTripState.participantIds,
            isSharedExpense: isSharedOn
        })
        : null;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));

    // Actualizar porcentajes efectivos sobre cada chip de viajero
    sharedBox.querySelectorAll('[data-part-id]').forEach((chip) => {
        const trvId = chip.getAttribute('data-part-id');
        const trv = cfg.travelers.find((t) => t.id === trvId);
        if (!trv) return;
        const included = _txModalTripState.participantIds.includes(trvId);
        chip.classList.toggle('active', included);
        chip.classList.toggle('is-excluded', !included);
        const effPct = split ? Math.round(split.effectivePctByTraveler?.[trvId] || 0) : Math.round(trv.sharePct || 0);
        const shortName = trv.isMe ? 'Tú' : trv.name;
        chip.textContent = included ? `✓ ${shortName} ${effPct}%` : `${shortName} — excl.`;
    });

    if (!previewEl || !split) return;

    if (!isSharedOn) {
        previewEl.innerHTML = `<span>Gasto 100% personal</span><span>No entra al cruce del grupo</span>`;
        return;
    }

    if (amtCop <= 0) {
        const activeCount = split.participantIds.length;
        const modeTxt = cfg.splitMode === 'custom' ? '% acordado' : 'partes iguales';
        previewEl.innerHTML = `<span>Participan ${activeCount} de ${cfg.travelers.length}</span><span>Reparto por ${esc(modeTxt)}</span>`;
        return;
    }

    const payerObj = cfg.travelers.find((t) => t.id === split.payerId);
    const payerName = payerObj ? (payerObj.isMe ? 'Tú' : payerObj.name) : 'Viajero';
    let rightInfo = `<span class="privacy-sensitive">Grupo: <b style="color:var(--text-main);">${formatMoney(split.othersShare)}</b></span>`;
    if (split.payerId === 'me' && split.advancedByMeForOthers > 0) {
        rightInfo = `<span class="privacy-sensitive">Adelantas: <b class="positive">${formatMoney(split.advancedByMeForOthers)}</b></span>`;
    } else if (split.payerId !== 'me') {
        rightInfo = `<span class="privacy-sensitive">Pagó ${esc(payerName)}: <b style="color:var(--text-main);">${formatMoney(amtCop)}</b></span>`;
    }

    previewEl.innerHTML = `
        <span class="privacy-sensitive">Tu parte: <b style="color:var(--text-main);">${formatMoney(split.myShare)}</b></span>
        ${rightInfo}
    `;
};

const _applyTripPayerAccountLock = (cfg) => {
    const accSelect = document.getElementById('account') || document.getElementById('trans-account');
    if (!accSelect) return;

    const isSharedOn = Boolean(cfg.active && cfg.isShared && _txModalTripState.isShared);
    const payerId = isSharedOn ? (_txModalTripState.payerId || 'me') : 'me';
    const hiddenPayer = document.getElementById('tx-hidden-payer');
    if (hiddenPayer) {
        hiddenPayer.value = payerId === 'me' ? 'me' : 'companion';
        hiddenPayer.setAttribute('data-trip-payer-id', payerId);
    }

    _isApplyingTripAccountDom = true;
    try {
        if (isSharedOn && payerId !== 'me') {
            if (accSelect.value && accSelect.value !== 'CxC_Gastos_Acompanante') {
                _txModalTripState.lastMyAccountId = accSelect.value;
            }
            const payerObj = cfg.travelers.find((t) => t.id === payerId);
            const compName = payerObj?.name || cfg.companionName || 'Acompañante';
            const compLabel = `Pagó ${compName} (No descuenta tu saldo)`;
            let compOpt = accSelect.querySelector('option[value="CxC_Gastos_Acompanante"]');
            if (!compOpt) {
                compOpt = document.createElement('option');
                compOpt.value = 'CxC_Gastos_Acompanante';
                compOpt.textContent = compLabel;
                accSelect.insertBefore(compOpt, accSelect.firstChild);
            } else if (compOpt.textContent !== compLabel) {
                compOpt.textContent = compLabel;
            }
            if (accSelect.value !== 'CxC_Gastos_Acompanante') {
                accSelect.value = 'CxC_Gastos_Acompanante';
            }
            accSelect.style.opacity = '0.72';
            accSelect.style.pointerEvents = 'none';
            _syncAccountBentoTrigger(accSelect, true, compLabel);
        } else {
            const compOpt = accSelect.querySelector('option[value="CxC_Gastos_Acompanante"]');
            const hadCompOpt = Boolean(compOpt);
            if (compOpt) compOpt.remove();
            accSelect.style.opacity = '1';
            accSelect.style.pointerEvents = 'auto';

            if (hadCompOpt) {
                const restoreId = _txModalTripState.lastMyAccountId;
                if (restoreId && Array.from(accSelect.options).some((o) => String(o.value) === String(restoreId))) {
                    accSelect.value = restoreId;
                } else if (cfg.linkedPocketId && Array.from(accSelect.options).some((o) => String(o.value) === String(cfg.linkedPocketId))) {
                    accSelect.value = String(cfg.linkedPocketId);
                } else if (accSelect.options.length > 0) {
                    accSelect.selectedIndex = 0;
                }
                accSelect.dispatchEvent(new Event('change'));
            }
            _syncAccountBentoTrigger(accSelect, false);
        }
    } finally {
        queueMicrotask(() => { _isApplyingTripAccountDom = false; });
    }
};

const syncSharedTripPayerUI = () => {
    const tripTxModalEl = document.getElementById('transaction-modal');
    if (!tripTxModalEl) return;

    const cfg = _getNormalizedActiveTrip();
    const txType = (document.getElementById('type')?.value || document.getElementById('trans-type')?.value || 'expense').toLowerCase();
    const isExpense = txType === 'expense' || txType === 'gasto';
    const editId = document.getElementById('edit-id')?.value || '';
    const editedTx = editId ? (financeData.transactions || []).find((t) => String(t?.id) === String(editId)) : null;
    const isNonTripEdit = Boolean(
        editedTx &&
        cfg.active &&
        (typeof doesTxBelongToTrip === 'function'
            ? !doesTxBelongToTrip(editedTx, cfg)
            : (editedTx.tripName !== cfg.name && !(Array.isArray(editedTx.tags) && editedTx.tags.includes(cfg.tag))))
    );

    _renderTxTripLegSelectorBar(cfg, isExpense, isNonTripEdit);

    const ordinarySharedWrap = document.getElementById('shared-expense-wrapper');
    let sharedBox = document.getElementById('tx-shared-trip-controls');

    const allowGroupTrip = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('trip_multileg_group');
    const preserveCompanionEdit = Boolean(editedTx && editedTx.account === 'CxC_Gastos_Acompanante');
    if ((!allowGroupTrip && !preserveCompanionEdit) || !cfg.active || !cfg.isShared || !isExpense || isNonTripEdit) {
        if (sharedBox) {
            sharedBox.setAttribute('data-min-mode', 'expert');
            sharedBox.classList.add('hidden');
        }
        if (isExpense) ordinarySharedWrap?.classList.remove('hidden');
        const accSelect = document.getElementById('account') || document.getElementById('trans-account');
        if (accSelect) {
            accSelect.querySelector('option[value="CxC_Gastos_Acompanante"]')?.remove();
            accSelect.style.opacity = '1';
            accSelect.style.pointerEvents = 'auto';
            _syncAccountBentoTrigger(accSelect, false);
        }
        return;
    }

    // Evitar duplicar dos cajas de "Gasto compartido" cuando el viaje en grupo está activo
    if (ordinarySharedWrap) {
        ordinarySharedWrap.classList.add('hidden');
        const ordChk = document.getElementById('is-shared-expense');
        if (ordChk && ordChk.checked) {
            ordChk.checked = false;
            ordChk.dispatchEvent(new Event('change'));
        }
    }

    if (!sharedBox) {
        sharedBox = document.createElement('div');
        sharedBox.id = 'tx-shared-trip-controls';
        sharedBox.className = 'form-group';
        sharedBox.style.cssText = 'background:var(--accent-soft); border:1px dashed var(--accent-border); padding:11px 12px; border-radius:14px; margin-bottom:12px;';
        const anchorAfter = document.getElementById('tx-calculator-panel')
            || document.getElementById('tx-hero-amount-card')
            || document.getElementById('tx-type-segmented')?.closest('.form-row, .form-group');
        if (anchorAfter) anchorAfter.insertAdjacentElement('afterend', sharedBox);
    }

    const validIds = new Set(cfg.travelers.map((t) => t.id));
    if (!validIds.has(_txModalTripState.payerId)) _txModalTripState.payerId = 'me';
    _txModalTripState.participantIds = (_txModalTripState.participantIds || []).filter((id) => validIds.has(id));
    if (_txModalTripState.participantIds.length === 0) {
        _txModalTripState.participantIds = cfg.travelers.map((t) => t.id);
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const isSharedOn = Boolean(_txModalTripState.isShared);
    const headerBadge = cfg.travelers.length === 2
        ? `${Math.round(cfg.travelers[0].sharePct)}/${Math.round(cfg.travelers[1].sharePct)}`
        : `${cfg.travelers.length} viajeros`;

    sharedBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:${isSharedOn ? '9px' : '2px'};">
            <label style="margin:0; font-size:0.7188rem; font-weight:800; color:var(--text-main); display:flex; align-items:center; gap:6px;">
                <span style="color:var(--accent); display:inline-flex;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>
                <span>Gasto compartido (${esc(headerBadge)})</span>
            </label>
            <label class="switch" style="transform:scale(0.82); transform-origin:right center; margin:0;"><input type="checkbox" id="tx-is-shared-check" ${isSharedOn ? 'checked' : ''}><span class="slider"></span></label>
        </div>

        <div id="tx-shared-group-body" class="${isSharedOn ? '' : 'hidden'}">
            <small style="display:block; font-size:0.625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.35px; color:var(--text-muted); margin-bottom:5px;">¿Quién pagó la cuenta?</small>
            <div id="tx-paid-by-group" class="trip-chips-wrap" style="margin-bottom:9px;">
                ${cfg.travelers.map((trv) => {
                    const isAct = _txModalTripState.payerId === trv.id;
                    const lbl = trv.isMe ? 'Lo pagué yo' : `Pagó ${trv.name}`;
                    return `<button type="button" class="trip-payer-chip${isAct ? ' active' : ''}" data-payer-id="${escA(trv.id)}">${esc(lbl)}</button>`;
                }).join('')}
            </div>

            <small style="display:block; font-size:0.625rem; font-weight:800; text-transform:uppercase; letter-spacing:0.35px; color:var(--text-muted); margin-bottom:5px;">¿Para quiénes? (toca para excluir)</small>
            <div id="tx-trip-participants-group" class="trip-chips-wrap">
                ${cfg.travelers.map((trv) => {
                    const inc = _txModalTripState.participantIds.includes(trv.id);
                    return `<button type="button" class="trip-part-chip${inc ? ' active' : ' is-excluded'}" data-part-id="${escA(trv.id)}">${esc(trv.isMe ? 'Tú' : trv.name)}</button>`;
                }).join('')}
            </div>
        </div>

        <div id="tx-trip-split-preview" class="trip-tx-split-preview"></div>
        <input type="hidden" id="tx-hidden-payer" value="${_txModalTripState.payerId === 'me' ? 'me' : 'companion'}" data-trip-payer-id="${escA(_txModalTripState.payerId)}">
    `;

    sharedBox.classList.remove('hidden');

    sharedBox.querySelector('#tx-is-shared-check')?.addEventListener('change', (ev) => {
        _txModalTripState.isShared = Boolean(ev.target.checked);
        if (!_txModalTripState.isShared) {
            _txModalTripState.payerId = 'me';
        }
        syncSharedTripPayerUI();
        if (_txModalTripState.isShared && _txModalTripState.payerId === 'me') {
            applyTripTxDefaults(true);
        }
    });

    sharedBox.querySelectorAll('[data-payer-id]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            const nextPayer = btn.getAttribute('data-payer-id') || 'me';
            _txModalTripState.payerId = nextPayer;
            sharedBox.querySelectorAll('[data-payer-id]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-payer-id') === nextPayer);
            });
            _applyTripPayerAccountLock(cfg);
            if (nextPayer === 'me') {
                tripUserOverrodeAccount = false;
                applyTripTxDefaults(true);
            }
            _updateTripTxSplitLivePreview(cfg);
        });
    });

    sharedBox.querySelectorAll('[data-part-id]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
            ev.preventDefault();
            const trvId = btn.getAttribute('data-part-id') || '';
            if (!trvId) return;
            const cur = new Set(_txModalTripState.participantIds);
            if (cur.has(trvId)) {
                if (cur.size <= 1) return; // Siempre debe quedar al menos 1 beneficiario en el gasto
                cur.delete(trvId);
            } else {
                cur.add(trvId);
            }
            _txModalTripState.participantIds = cfg.travelers.map((t) => t.id).filter((id) => cur.has(id));
            _updateTripTxSplitLivePreview(cfg);
        });
    });

    _applyTripPayerAccountLock(cfg);
    _updateTripTxSplitLivePreview(cfg);
};

const applyTripTxDefaults = (force = false) => {
    const tripTxModalEl = document.getElementById('transaction-modal');
    if (!tripTxModalEl || tripTxModalEl.classList.contains('hidden')) return;

    const editId = document.getElementById('edit-id')?.value || '';
    const cfg = _getNormalizedActiveTrip();
    if (!cfg.active || !cfg.name) {
        syncSharedTripPayerUI();
        return;
    }

    if (editId) {
        syncSharedTripPayerUI();
        return;
    }

    const activeLegObj = cfg.hasMultiLegs
        ? (cfg.legs.find((l) => l.id === _txModalTripState.legId) || _pickDefaultModalTripLeg(cfg))
        : null;
    if (activeLegObj) _txModalTripState.legId = activeLegObj.id;

    // 1. Auto-etiquetado maestro (#viaje) + tramo (#pais)
    _syncTripTagsInTxModal(cfg, activeLegObj);
    syncSharedTripPayerUI();

    // Si pagó otro viajero del grupo, mantener bloqueado en CxC_Gastos_Acompanante
    if (cfg.isShared && _txModalTripState.isShared && _txModalTripState.payerId !== 'me') {
        return;
    }

    // 2. Cuenta predeterminada = Bolsillo vinculado (si el usuario no eligió otra cuenta manualmente)
    if (tripUserOverrodeAccount && !force) return;

    const txType = (document.getElementById('type')?.value || document.getElementById('trans-type')?.value || 'expense').toLowerCase();
    const accSelect = document.getElementById('account') || document.getElementById('trans-account');
    if ((txType === 'expense' || txType === 'gasto') && cfg.linkedPocketId && accSelect) {
        const pocket = (financeData.pockets || []).find((p) => !p.isDeleted && String(p.id) === String(cfg.linkedPocketId));
        if (pocket) {
            let opt = Array.from(accSelect.options).find((o) => String(o.value) === String(pocket.id));
            if (!opt) {
                const cleanName = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(pocket.name) : pocket.name;
                const metrics = typeof computePocketMetrics === 'function'
                    ? computePocketMetrics(pocket)
                    : { balance: Number(pocket.saved || pocket.balance || 0) };
                const fmtAmt = typeof formatCompact === 'function' ? formatCompact(metrics.balance) : formatMoney(metrics.balance);

                const group = document.createElement('optgroup');
                group.label = 'Bolsillo del Viaje';
                opt = document.createElement('option');
                opt.value = pocket.id;
                opt.textContent = `${cleanName} (${fmtAmt})`;
                group.appendChild(opt);
                accSelect.insertBefore(group, accSelect.firstChild);
            }

            if (String(accSelect.value) !== String(pocket.id)) {
                    _isApplyingTripAccountDom = true;
                    try {
                        accSelect.value = String(pocket.id);
                        accSelect.dispatchEvent(new Event('change'));
                    } finally {
                        queueMicrotask(() => { _isApplyingTripAccountDom = false; });
                    }
                }
            _syncAccountBentoTrigger(accSelect, false);
        }
    }
};

const _initTxModalTripSession = () => {
                tripUserOverrodeAccount = false;
                _tripAccountPickerInteracted = false;
    const cfg = _getNormalizedActiveTrip();
    const editId = document.getElementById('edit-id')?.value || '';
    const editedTx = editId ? (financeData?.transactions || []).find((t) => String(t?.id) === String(editId)) : null;

    const belongsToActiveTrip = Boolean(
        editedTx &&
        cfg.active &&
        (typeof doesTxBelongToTrip === 'function'
            ? doesTxBelongToTrip(editedTx, cfg)
            : (editedTx.tripName === cfg.name || (Array.isArray(editedTx.tags) && editedTx.tags.includes(cfg.tag))))
    );

    if (belongsToActiveTrip) {
        const defCompId = cfg.companions?.[0]?.id || 'me';
        _txModalTripState = {
            initializedForSession: true,
            legId: editedTx.tripLegId || ( _pickDefaultModalTripLeg(cfg)?.id || 'all'),
            isShared: Boolean(cfg.isShared && editedTx.isSharedTrip),
            payerId: editedTx.tripPayerId || (editedTx.paidBy === 'companion' ? defCompId : 'me'),
            participantIds: (Array.isArray(editedTx.tripParticipants) && editedTx.tripParticipants.length > 0)
                ? [...editedTx.tripParticipants]
                : cfg.travelers.map((t) => t.id),
            lastMyAccountId: (editedTx.account && editedTx.account !== 'CxC_Gastos_Acompanante') ? String(editedTx.account) : ''
        };
        _exportActiveLegFxGlobals(null);
    } else {
        const defLeg = _pickDefaultModalTripLeg(cfg);
        _txModalTripState = {
            initializedForSession: true,
            legId: defLeg ? defLeg.id : 'all',
            isShared: Boolean(cfg.active && cfg.isShared),
            payerId: 'me',
            participantIds: cfg.travelers.map((t) => t.id),
            lastMyAccountId: ''
        };
        const txType = (document.getElementById('type')?.value || 'expense').toLowerCase();
        if (!editId && cfg.active && (txType === 'expense' || txType === 'gasto') && defLeg) {
            _exportActiveLegFxGlobals(defLeg);
            if (typeof window.setActiveTxCurrency === 'function') {
                window.setActiveTxCurrency(defLeg.currency || 'COP', { preserveAmount: true, clearOnSwitch: false });
            }
        } else {
            _exportActiveLegFxGlobals(null);
        }
    }
};

const tripTxModal = document.getElementById('transaction-modal');
if (tripTxModal) {
    const bindAccountOverride = () => {
        const accSelect = document.getElementById('account') || document.getElementById('trans-account');
        if (accSelect && !accSelect.dataset.tripBound) {
                accSelect.dataset.tripBound = '1';
                document.addEventListener('click', (ev) => {
                    if (tripTxModal.classList.contains('hidden')) return;
                    if (ev.target?.closest?.('#bento-trigger-account, [data-target-select="account"], [data-lumen-cmd="selectTxAccountFromTip"], [data-apply-rec-id], [data-omni-sub-id]')) {
                        _tripAccountPickerInteracted = true;
                    }
                }, true);
                accSelect.addEventListener('change', (e) => {
                    if (!_isApplyingTripAccountDom && (e.isTrusted || _tripAccountPickerInteracted)) {
                        tripUserOverrodeAccount = true;
                        if (accSelect.value && accSelect.value !== 'CxC_Gastos_Acompanante') {
                            _txModalTripState.lastMyAccountId = accSelect.value;
                        }
                    }
                });
            const selectObserver = new MutationObserver(() => {
                if (_isApplyingTripAccountDom) return;
                if (tripTxModal.classList.contains('hidden') || tripUserOverrodeAccount) return;
                const liveCfg = _getNormalizedActiveTrip();
                if (liveCfg.active && liveCfg.isShared && _txModalTripState.isShared && _txModalTripState.payerId !== 'me') {
                    if (!accSelect.querySelector('option[value="CxC_Gastos_Acompanante"]')) {
                        _applyTripPayerAccountLock(liveCfg);
                    }
                    return;
                }
                applyTripTxDefaults();
            });
            selectObserver.observe(accSelect, { childList: true });
        }
    };

    document.addEventListener('lumen:tx-modal-open', () => {
        _initTxModalTripSession();
        bindAccountOverride();
        applyTripTxDefaults(true);
        setTimeout(() => applyTripTxDefaults(), 40);
        setTimeout(() => applyTripTxDefaults(), 120);
    });

    document.addEventListener('lumen:tx-modal-close', () => {
        tripUserOverrodeAccount = false;
        _txModalTripState.initializedForSession = false;
        _exportActiveLegFxGlobals(null);
    });
}

document.getElementById('amount')?.addEventListener('input', () => _updateTripTxSplitLivePreview());
document.addEventListener('lumen:tx-currency-preview-updated', () => _updateTripTxSplitLivePreview());

window.addEventListener('lumen:vault-locked', () => {
    tripUserOverrodeAccount = false;
    _txModalTripState = {
        initializedForSession: false,
        legId: 'all',
        isShared: true,
        payerId: 'me',
        participantIds: ['me'],
        lastMyAccountId: ''
    };
    document.getElementById('tx-trip-leg-selector-bar')?.remove();
    document.getElementById('tx-shared-trip-controls')?.remove();
});

['type', 'trans-type'].forEach((id) => {
    document.getElementById(id)?.addEventListener('change', () => {
        const tripTxModalEl = document.getElementById('transaction-modal');
        if (tripTxModalEl && !tripTxModalEl.classList.contains('hidden')) {
            tripUserOverrodeAccount = false;
            const nextType = (document.getElementById('type')?.value || 'expense').toLowerCase();
            if (nextType !== 'expense' && nextType !== 'gasto') {
                _exportActiveLegFxGlobals(null);
                if (typeof window.setActiveTxCurrency === 'function' && window.getActiveTxCurrency?.() !== 'COP') {
                    window.setActiveTxCurrency('COP', { preserveAmount: true, clearOnSwitch: false });
                }
            } else if (!document.getElementById('edit-id')?.value) {
                const cfg = _getNormalizedActiveTrip();
                const legObj = cfg.legs?.find((l) => l.id === _txModalTripState.legId) || _pickDefaultModalTripLeg(cfg);
                if (legObj) {
                    _exportActiveLegFxGlobals(legObj);
                    if (typeof window.setActiveTxCurrency === 'function') {
                        window.setActiveTxCurrency(legObj.currency || 'COP', { preserveAmount: true, clearOnSwitch: false });
                    }
                }
            }
            applyTripTxDefaults(true);
        }
    });
});

let tripSubmitSnapshot = null;
document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'transaction-form') {
        const sharedChkEl = document.getElementById('tx-is-shared-check');
        tripSubmitSnapshot = {
            editId: document.getElementById('edit-id')?.value || '',
            submittedType: (document.getElementById('type')?.value || 'expense').toLowerCase(),
            existingIds: new Set((financeData.transactions || []).map((t) => String(t.id))),
            isSharedChecked: sharedChkEl ? Boolean(sharedChkEl.checked) : Boolean(_txModalTripState.isShared),
            payerId: _txModalTripState.payerId || 'me',
            participantIds: Array.isArray(_txModalTripState.participantIds) ? [..._txModalTripState.participantIds] : ['me'],
            legId: _txModalTripState.legId || 'all',
            fxCurrency: typeof window.getActiveTxCurrency === 'function' ? window.getActiveTxCurrency() : 'COP',
            fxRate: typeof window.resolveActiveTxCurrencyRate === 'function' ? window.resolveActiveTxCurrencyRate() : 1,
            rawForeignAmount: parseMoneyInput(document.getElementById('amount')?.value || '0')
        };
    }
}, true);

document.addEventListener('submit', (e) => {
    if (e.target && e.target.id === 'transaction-form' && tripSubmitSnapshot) {
        const snapCtx = tripSubmitSnapshot;
        tripSubmitSnapshot = null;
        if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) return;

        const cfg = _getNormalizedActiveTrip();
        if (snapCtx.submittedType !== 'expense' || !cfg.active || !cfg.name) return;

        const masterSlug = cfg.tag || getTripTagSlug(cfg.name);
        const legObj = cfg.hasMultiLegs ? (cfg.legs.find((l) => l.id === snapCtx.legId) || null) : null;
        const allLegSlugs = new Set((cfg.legs || []).map((l) => String(l.tag || '').toLowerCase()).filter(Boolean));
        let touched = false;

        const stampTripMetadataOnTx = (tx) => {
            if (!tx || tx.type !== 'expense' || tx.isAdjustment || tx.isGmfTax || tx.linkedToTransfer || tx.isInterestCharge || tx.linkedSubscriptionId) {
                return;
            }
            tx.tripName = cfg.name;
            if (cfg.tripId) tx.tripId = cfg.tripId;
            if (cfg.isolateBudget !== false) tx.isTripIsolated = true;
            tx.tripLegId = legObj ? legObj.id : 'all';

            const prevTags = Array.isArray(tx.tags) ? tx.tags : [];
            const nextTags = prevTags.filter((tg) => {
                const low = String(tg || '').toLowerCase();
                return low === masterSlug || !allLegSlugs.has(low);
            });
            if (!nextTags.includes(masterSlug)) nextTags.push(masterSlug);
            if (legObj && !legObj.isGeneral && legObj.tag && !nextTags.includes(legObj.tag)) {
                nextTags.push(legObj.tag);
            }
            tx.tags = nextTags;

            if (!snapCtx.editId && snapCtx.fxCurrency && snapCtx.fxCurrency !== 'COP' && snapCtx.rawForeignAmount > 0) {
                tx.tripCurrency = snapCtx.fxCurrency;
                tx.tripForeignAmount = round2(snapCtx.rawForeignAmount);
                tx.tripExchangeRate = round2(snapCtx.fxRate);
            }

            if (cfg.isShared && snapCtx.isSharedChecked && typeof computeTripExpenseSplit === 'function') {
                const split = computeTripExpenseSplit({
                    amountCop: round2(tx.amount || 0),
                    tripConfig: cfg,
                    payerId: snapCtx.payerId,
                    participantIds: snapCtx.participantIds,
                    isSharedExpense: true
                });
                tx.isSharedTrip = true;
                tx.tripPayerId = split.payerId;
                tx.paidBy = split.paidByLegacy;
                tx.tripParticipants = [...split.participantIds];
                tx.tripSplitShares = { ...split.sharesByTraveler };
                if (split.accountOverride) {
                    tx.account = split.accountOverride;
                }
            } else {
                tx.isSharedTrip = false;
                delete tx.tripPayerId;
                delete tx.paidBy;
                delete tx.tripParticipants;
                delete tx.tripSplitShares;
            }
            touched = true;
        };

        if (snapCtx.editId) {
                const idMap = window._lumenLastEditedTxIdMap;
                const lookupEditId = (idMap && String(idMap.oldId) === String(snapCtx.editId) && (Date.now() - Number(idMap.at || 0)) < 2500)
                    ? String(idMap.newId)
                    : String(snapCtx.editId);
                const edited = (financeData.transactions || []).find((t) => String(t?.id) === lookupEditId);
            const matchesCurrentTrip = Boolean(
                edited &&
                (typeof doesTxBelongToTrip === 'function'
                    ? doesTxBelongToTrip(edited, cfg)
                    : (edited.tripName === cfg.name || (Array.isArray(edited.tags) && edited.tags.includes(masterSlug))))
            );
            if (matchesCurrentTrip) {
                stampTripMetadataOnTx(edited);
            }
        } else {
            (financeData.transactions || []).forEach((tx) => {
                if (!tx || snapCtx.existingIds.has(String(tx.id))) return;
                stampTripMetadataOnTx(tx);
            });
        }

        if (touched) {
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            if (typeof renderTripModeBanner === 'function') renderTripModeBanner();
            if (typeof updateDashboard === 'function') updateDashboard();
            if (typeof renderPocketsView === 'function') renderPocketsView();
        }
    }
}, false);



(() => {
    'use strict';

    const syncTripModeSurfaceByMode = () => {
        const allowGroup = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('trip_multileg_group');

        // 1. Guía de bienvenida de Modo Viaje: marcar el 4.º punto ("Varios destinos y gastos en grupo") como Experto
        document.querySelectorAll('#trip-onboarding-view .privacy-point-item').forEach((item) => {
            if (/varios\s+destinos|gastos\s+en\s+grupo/i.test(item.textContent || '')) {
                item.setAttribute('data-min-mode', 'expert');
            }
        });

        // 2. Secciones avanzadas del formulario y cajas de balance grupal
        ['trip-legs-section', 'trip-shared-section', 'trip-modal-shared-balance-box'].forEach((id) => {
            document.getElementById(id)?.setAttribute('data-min-mode', 'expert');
        });

        if (!allowGroup) {
            ['trip-leg-currency-modal', 'trip-advance-modal', 'trip-settlement-modal', 'trip-shared-welcome-modal'].forEach((id) => {
                document.getElementById(id)?.classList.add('hidden');
            });
        }

        // 3. Banner activo en Inicio: ocultar píldoras multi-tramo y acciones grupales fuera de Experto
        const banner = document.getElementById('active-trip-banner');
        if (banner) {
            banner.setAttribute('data-min-mode', 'intermediate');
            banner.querySelectorAll('.trip-banner-group-actions, .trip-banner-legs-strip, [data-trip-leg-filter]').forEach((el) => {
                el.setAttribute('data-min-mode', 'expert');
            });
        }
    };

    if (typeof window.renderTripModeBanner === 'function' && !window.renderTripModeBanner._modeWrapped) {
        const origBanner = window.renderTripModeBanner;
        const wrappedBanner = function (...args) {
            const res = origBanner.apply(this, args);
            syncTripModeSurfaceByMode();
            return res;
        };
        wrappedBanner._modeWrapped = true;
        window.renderTripModeBanner = wrappedBanner;
    }

    if (typeof window.openTripAdvanceModal === 'function' && !window.openTripAdvanceModal._modeGuarded) {
        const origAdv = window.openTripAdvanceModal;
        const guardedAdv = function (...args) {
            if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('trip_multileg_group')) return;
            return origAdv.apply(this, args);
        };
        guardedAdv._modeGuarded = true;
        window.openTripAdvanceModal = guardedAdv;
    }

    if (typeof window.openTripSettlementModal === 'function' && !window.openTripSettlementModal._modeGuarded) {
        const origSettle = window.openTripSettlementModal;
        const guardedSettle = function (...args) {
            if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('trip_multileg_group')) return;
            return origSettle.apply(this, args);
        };
        guardedSettle._modeGuarded = true;
        window.openTripSettlementModal = guardedSettle;
    }

    window.addEventListener('lumen:mode-changed', () => {
        syncTripModeSurfaceByMode();
        if (typeof window.renderTripModeBanner === 'function') window.renderTripModeBanner();
        if (!document.getElementById('transaction-modal')?.classList.contains('hidden')) {
            syncSharedTripPayerUI();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', syncTripModeSurfaceByMode, { once: true });
    } else {
        syncTripModeSurfaceByMode();
    }
})();

globalThis.LumenViewViajes = Object.freeze({
    renderTripModeBanner: window.renderTripModeBanner,
    clearActiveTripHistoryFilter: window.clearActiveTripHistoryFilter,
    openActiveTripExpensesInHistory: window.openActiveTripExpensesInHistory,
    setTripModalStep: window.setTripModalStep,
    renderTripModeUI: window.renderTripModeUI,
    openTripAdvanceModal: window.openTripAdvanceModal,
    openTripSettlementModal: window.openTripSettlementModal,
    openTripLeftoverModal: window.openTripLeftoverModal,
    resolveDefaultTripModalCurrency: window.resolveDefaultTripModalCurrency
});