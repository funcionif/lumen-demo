// ============================================================
// JS/VIEW-PUNTAJE-CREDITICIO.JS — INTERFAZ DE PERFIL CREDITICIO ESTIMADO
// Propósito único: modal de 4 dimensiones (Mi puntaje, Diagnóstico, Simulador
// interactivo y Plan de mejora), entrada en Asesores Inteligentes y tarjeta
// resumen integrada en Salud Financiera (#health-modal).
// Estética: Minimalismo Editorial Mate (superficies sólidas, Montserrat, SVG).
// ============================================================
(() => {
    'use strict';

    const esc = (s) => (typeof window.escapeHtml === 'function' ? window.escapeHtml(s) : String(s ?? ''));
    const escA = (s) => (typeof window.escapeAttr === 'function' ? window.escapeAttr(s) : esc(s));
    const ico = (name, size = 15) => (typeof renderIcon === 'function' ? renderIcon(name, size) : '');

    const INFO_SVG_13 = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0; margin-top:1px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
    const BACK_SVG_18 = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>';

    let _lastOrigin = null;
    let _activeTab = 'score';
    let _simState = {
        extraCardPayment: 0,
        consolidateCardsToLoan: false,
        consolidationMonths: '',
        consolidationRateEA: '',
        monthlyQuotaDelta: 0,
        monthlyIncomeDelta: 0,
        resolveOverdues: false,
        activePreset: ''
    };

    const _resetSimState = () => {
        _simState = {
            extraCardPayment: 0,
            consolidateCardsToLoan: false,
            consolidationMonths: '',
            consolidationRateEA: '',
            monthlyQuotaDelta: 0,
            monthlyIncomeDelta: 0,
            resolveOverdues: false,
            activePreset: ''
        };
    };

    const _captureOrigin = () => {
        const lumiModal = document.getElementById('lumen-assistant-modal');
        if (lumiModal && !lumiModal.classList.contains('hidden')) {
            _lastOrigin = { type: 'modal', id: 'lumen-assistant-modal' };
            return;
        }
        const drawer = document.getElementById('side-drawer');
        if (drawer && !drawer.classList.contains('closed')) {
            _lastOrigin = { type: 'drawer' };
            return;
        }
        const healthModal = document.getElementById('health-modal');
        if (healthModal && !healthModal.classList.contains('hidden')) {
            _lastOrigin = { type: 'modal', id: 'health-modal' };
            return;
        }
        _lastOrigin = null;
    };

    const _handleBack = (modalEl) => {
        modalEl.classList.add('hidden');
        if (_lastOrigin?.type === 'drawer' && typeof window.openSideDrawer === 'function') {
            window.openSideDrawer();
        } else if (_lastOrigin?.type === 'modal' && _lastOrigin.id) {
            document.getElementById(_lastOrigin.id)?.classList.remove('hidden');
        }
    };

    const _scoreToScalePct = (scoreVal) => {
        const min = 150;
        const max = 950;
        const clamped = Math.max(min, Math.min(max, Number(scoreVal) || min));
        return Math.round(((clamped - min) / (max - min)) * 1000) / 10;
    };

    const _renderScaleBarHtml = (evalObj) => {
        if (!evalObj || !evalObj.hasData) return '';
        const centerPct = _scoreToScalePct(evalObj.centerScore);
        const minPct = _scoreToScalePct(evalObj.minScore);
        const maxPct = _scoreToScalePct(evalObj.maxScore);
        const rangeW = Math.max(2, Math.round((maxPct - minPct) * 10) / 10);

        return `
            <div class="pcs-scale-wrap" aria-label="Escala referencial de 150 a 950">
                <div class="pcs-scale-track">
                    <span class="pcs-seg pcs-seg-low" style="width:43.75%;"></span>
                    <span class="pcs-seg pcs-seg-mid" style="width:25%;"></span>
                    <span class="pcs-seg pcs-seg-high" style="width:31.25%;"></span>
                    ${evalObj.showRangePrimary ? `<span class="pcs-range-band" style="left:${minPct}%; width:${rangeW}%;"></span>` : ''}
                    <span class="pcs-scale-pin" style="left:${centerPct}%;"></span>
                </div>
                <div class="pcs-scale-labels">
                    <span>150</span>
                    <span>500</span>
                    <span>700</span>
                    <span>950</span>
                </div>
            </div>
        `;
    };

    const _renderDisclaimerHtml = () => `
        <div class="lumen-notice pcs-disclaimer-strip" role="note">
            ${INFO_SVG_13}
            <span><b>Estimación matemática local (150–950):</b> calculada únicamente con los registros ingresados manual y voluntariamente en Lumen. No consulta centrales de riesgo, no reemplaza reportes oficiales ni garantiza aprobación bancaria.</span>
        </div>
    `;

    const _renderTabScore = (evalObj) => {
        if (!evalObj.hasData) {
            return `
                <div class="sim-empty-state">
                    <span class="sim-empty-icon">${ico('shield', 20)}</span>
                    <strong>Sin productos de crédito registrados</strong>
                    <small>${esc(evalObj.missingHints?.[0] || 'Registra al menos una tarjeta de crédito o préstamo en Lumen para obtener tu perfil crediticio estimado.')}</small>
                </div>
                ${_renderDisclaimerHtml()}
            `;
        }

        const m = evalObj.metrics;
        const cal = evalObj.calibration;
        const headlineScore = evalObj.showRangePrimary
            ? `${evalObj.minScore} – ${evalObj.maxScore}`
            : `${evalObj.centerScore}`;
        const subRangeText = evalObj.showRangePrimary
            ? `Central referencial: ${evalObj.centerScore} / 950`
            : `Rango referencial: ${evalObj.minScore} – ${evalObj.maxScore} / 950`;

        const curYear = new Date().getFullYear();
        const calMissingCount = (!cal.externalPaymentStatus ? 1 : 0) + (cal.oldestProductYear === null ? 1 : 0) + (cal.recentInquiries90d === null ? 1 : 0);

        return `
            <section class="lumen-hero-card pcs-hero-card" aria-label="Puntaje crediticio estimado">
                <div class="hero-kicker-row">
                    <span class="hero-kicker" style="margin:0;">PERFIL CREDITICIO ESTIMADO</span>
                    <span class="hero-status-pill">Precisión ${esc(evalObj.precisionLevel)} · ${evalObj.completenessPct}%</span>
                </div>

                <div class="pcs-hero-main-row">
                    <div>
                        <div class="pcs-hero-score privacy-sensitive">${headlineScore}</div>
                        <div class="pcs-hero-sub">${esc(subRangeText)}</div>
                    </div>
                    <span class="pcs-band-pill is-${escA(evalObj.band.tone)}">${esc(evalObj.band.label)}</span>
                </div>

                ${_renderScaleBarHtml(evalObj)}
            </section>

            <div class="pcs-kpi-strip">
                <div class="pcs-kpi-cell">
                    <small>Uso de cupos</small>
                    <strong class="${m.totalRevolvingLimit > 0 ? (m.utilPct > 70 ? 'negative' : (m.utilPct <= 30 ? 'positive' : '')) : ''}">${m.totalRevolvingLimit > 0 ? `${String(m.utilPct).replace('.', ',')}%` : 'Sin cupo'}</strong>
                </div>
                <div class="pcs-kpi-cell">
                    <small>Carga mensual</small>
                    <strong class="${m.baseIncome > 0 ? (m.burdenPct > m.maxHealthyPct ? 'negative' : 'positive') : ''}">${m.baseIncome > 0 ? `${String(m.burdenPct).replace('.', ',')}%` : 'Sin ingreso'}</strong>
                </div>
                <div class="pcs-kpi-cell">
                    <small>Puntualidad</small>
                    <strong class="${m.overdueLiabilities.length > 0 ? 'negative' : 'positive'}">${m.overdueLiabilities.length > 0 ? (m.overdueLiabilities.length === 1 ? '1 atraso' : `${m.overdueLiabilities.length} atrasos`) : 'Al día'}</strong>
                </div>
            </div>

            <details class="pe-accordion pcs-cal-accordion" id="pcs-calibration-details">
                <summary class="pe-accordion-sum">
                    <span class="pe-section-label" style="display:inline-flex; align-items:center; gap:6px;">
                        ${ico('sliders', 14)}
                        <span>Calibración opcional (3 datos externos${calMissingCount > 0 ? ` · ${calMissingCount} pendiente${calMissingCount === 1 ? '' : 's'}` : ' · Completa'})</span>
                    </span>
                    <span class="pe-accordion-chev" aria-hidden="true">▾</span>
                </summary>
                <div class="pe-accordion-body">
                    <p style="margin:0 0 9px 0; font-size:0.7031rem; color:var(--text-muted); line-height:1.42;">
                        Lumen nunca inventa antecedentes externos. Si completas estos datos opcionales, la estimación reduce el margen de incertidumbre; si los dejas vacíos, se mantiene el rango referencial.
                    </p>
                    <div class="form-group" style="margin-bottom:8px;">
                        <label for="pcs-cal-ext-status">Estado de pagos fuera de Lumen (servicios, créditos no registrados)</label>
                        <select id="pcs-cal-ext-status" class="rst-native-select">
                            <option value="" ${!cal.externalPaymentStatus ? 'selected' : ''}>Sin indicar (mantener rango amplio)</option>
                            <option value="on_time" ${cal.externalPaymentStatus === 'on_time' ? 'selected' : ''}>Todo al día, sin moras recientes</option>
                            <option value="late_lt30" ${cal.externalPaymentStatus === 'late_lt30' ? 'selected' : ''}>Mora reciente menor a 30 días</option>
                            <option value="late_30_60" ${cal.externalPaymentStatus === 'late_30_60' ? 'selected' : ''}>Mora entre 30 y 60 días</option>
                            <option value="report_90plus" ${cal.externalPaymentStatus === 'report_90plus' ? 'selected' : ''}>Mora superior a 60 días o reporte vigente</option>
                        </select>
                    </div>
                    <div class="form-row" style="gap:10px;">
                        <div class="form-group">
                            <label for="pcs-cal-oldest-year">Año de tu producto más antiguo</label>
                            <input type="number" id="pcs-cal-oldest-year" min="1970" max="${curYear}" placeholder="Ej. 2019" value="${cal.oldestProductYear !== null ? cal.oldestProductYear : ''}">
                        </div>
                        <div class="form-group">
                            <label for="pcs-cal-inquiries">Solicitudes de crédito (90d)</label>
                            <input type="number" id="pcs-cal-inquiries" min="0" max="30" placeholder="Ej. 0" value="${cal.recentInquiries90d !== null ? cal.recentInquiries90d : ''}">
                        </div>
                    </div>
                    <small style="display:block; margin:-4px 0 8px 0; font-size:0.6562rem; color:var(--text-muted); line-height:1.35;">
                        <b>Solicitudes (90d):</b> cuántas veces pediste tarjetas, préstamos o cupos en los últimos 3 meses (generan consultas en centrales de riesgo).
                    </small>
                    <div style="display:flex; gap:8px;">
                        <button type="button" id="btn-pcs-save-cal" class="btn btn-primary" style="flex:1; min-height:38px; font-size:0.75rem;">Guardar calibración</button>
                        <button type="button" id="btn-pcs-clear-cal" class="btn btn-secondary" style="min-height:38px; padding:0 12px; font-size:0.7188rem;">Limpiar</button>
                    </div>
                </div>
            </details>

            <div class="pcs-quick-nav-row">
                <button type="button" class="btn btn-primary" data-pcs-go-tab="simulator" style="flex:1; min-height:40px; font-size:0.7656rem;">
                    ${ico('trending-up', 14)}<span>Simular escenarios</span>
                </button>
                <button type="button" class="btn btn-secondary" data-pcs-go-tab="diagnosis" style="min-height:40px; padding:0 13px; font-size:0.75rem;">
                    Ver 4 factores
                </button>
            </div>

            ${_renderDisclaimerHtml()}
        `;
    };

    const _renderTabDiagnosis = (evalObj) => {
        if (!evalObj.hasData) {
            return `
                <div class="sim-empty-state">
                    <span class="sim-empty-icon">${ico('chart', 18)}</span>
                    <strong>Diagnóstico pendiente de productos</strong>
                    <small>Agrega tus tarjetas o créditos para analizar los 4 factores de tu perfil.</small>
                </div>
                ${_renderDisclaimerHtml()}
            `;
        }

        const m = evalObj.metrics;
        const toneColor = (t) => (t === 'good' ? 'var(--sem-income, var(--positive))' : (t === 'danger' ? 'var(--sem-danger, var(--negative))' : 'var(--sem-alert, #d97706)'));
        const toneSoft = (t) => (t === 'good' ? 'var(--sem-income-soft, rgba(16,185,129,0.12))' : (t === 'danger' ? 'var(--sem-danger-soft, rgba(239,68,68,0.12))' : 'var(--sem-alert-soft, rgba(245,158,11,0.14))'));

        const cardsHtml = evalObj.factors.map(f => `
            <article class="pcs-factor-card">
                <div class="pcs-factor-head">
                    <span class="entity-icon-box" style="width:32px; height:32px; border-radius:10px; --entity-soft:${toneSoft(f.tone)}; --entity-fg:${toneColor(f.tone)};">
                        ${ico(f.icon, 15)}
                    </span>
                    <div style="flex:1; min-width:0;">
                        <strong class="pcs-factor-title">${esc(f.title)}</strong>
                        <small class="pcs-factor-weight">Peso orientativo: ${f.weightPct} %</small>
                    </div>
                    <strong class="pcs-factor-score" style="color:${toneColor(f.tone)};">${f.score100}<small>/100</small></strong>
                </div>
                <div class="pcs-factor-bar-track">
                    <div class="pcs-factor-bar-fill" style="width:${f.score100}%; background-color:${toneColor(f.tone)};"></div>
                </div>
                <p class="pcs-factor-summary">${esc(f.summary)}</p>
            </article>
        `).join('');

        const revBreakdownHtml = m.revolvingLines.length > 0 ? `
            <section class="pcs-section-box">
                <strong class="pcs-box-title">Utilización por tarjeta / cupo</strong>
                <div class="pcs-lines-list">
                    ${m.revolvingLines.map(line => {
                        const lTone = line.utilPct >= 85 ? 'danger' : (line.utilPct > 30 ? 'warn' : 'good');
                        return `
                            <div class="pcs-line-row">
                                <div class="pcs-line-top">
                                    <span>${esc(line.name)}</span>
                                    <strong style="color:${toneColor(lTone)};">${String(line.utilPct).replace('.', ',')}%</strong>
                                </div>
                                <div class="pcs-line-sub privacy-sensitive">
                                    Usado ${formatCompact(line.debt)} de ${formatCompact(line.limit)}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </section>
        ` : '';

        const missingHtml = evalObj.missingHints.length > 0 ? `
            <section class="pcs-section-box">
                <strong class="pcs-box-title">Factores que amplían el rango actual</strong>
                <div style="display:flex; flex-direction:column; gap:5px; font-size:0.7031rem; color:var(--text-muted); line-height:1.4;">
                    ${evalObj.missingHints.map(h => `<span>• ${esc(h)}</span>`).join('')}
                </div>
            </section>
        ` : '';

        return `
            <div class="pcs-factors-grid">${cardsHtml}</div>
            ${revBreakdownHtml}
            ${missingHtml}
            ${_renderDisclaimerHtml()}
        `;
    };

    const _renderTabSimulator = (evalObj) => {
        if (!evalObj.hasData) {
            return `
                <div class="sim-empty-state">
                    <span class="sim-empty-icon">${ico('trending-up', 18)}</span>
                    <strong>Simulador sin pasivos activos</strong>
                    <small>Cuando tengas al menos una tarjeta o préstamo registrado podrás simular abonos, reducciones de uso y consolidaciones aquí.</small>
                </div>
                ${_renderDisclaimerHtml()}
            `;
        }

        const m = evalObj.metrics;
        const simRes = simulateCreditScoreScenario({
            extraCardPayment: _simState.extraCardPayment,
            consolidateCardsToLoan: _simState.consolidateCardsToLoan,
            consolidationMonths: _simState.consolidationMonths ? parseInt(_simState.consolidationMonths, 10) : 24,
            consolidationRateEA: _simState.consolidationRateEA !== '' ? parseFloat(String(_simState.consolidationRateEA).replace(',', '.')) : null,
            monthlyQuotaDelta: _simState.monthlyQuotaDelta,
            monthlyIncomeDelta: _simState.monthlyIncomeDelta,
            resolveOverdues: _simState.resolveOverdues,
            baselineOverride: evalObj
        });

        const base = simRes.baseline;
        const proj = simRes.simulated;
        const delta = simRes.deltaCenter;
        const hasAnySimInput = _simState.extraCardPayment > 0
            || _simState.consolidateCardsToLoan
            || _simState.monthlyQuotaDelta !== 0
            || _simState.monthlyIncomeDelta !== 0
            || _simState.resolveOverdues;

        const baseLabel = base.showRangePrimary ? `${base.minScore}–${base.maxScore}` : `${base.centerScore}`;
        const projLabel = proj.showRangePrimary ? `${proj.minScore}–${proj.maxScore}` : `${proj.centerScore}`;
        const deltaText = delta > 0 ? `+${delta} pts est.` : (delta < 0 ? `${delta} pts est.` : 'Sin variación');
        const deltaCls = delta > 0 ? 'is-good' : (delta < 0 ? 'is-danger' : 'is-neutral');

        const canShow30Chip = m.totalRevolvingLimit > 0 && m.amountToReach30Pct > 1000;
        const canShowFullPayChip = m.totalRevolvingDebtWithLimit > 1000;
        const canShowConsolidateChip = m.totalRevolvingDebtWithLimit > 1000;
        const hasAnyOverdueOrExtLate = m.overdueLiabilities.length > 0 || (evalObj.calibration.externalPaymentStatus && evalObj.calibration.externalPaymentStatus !== 'on_time');

        const changesHtml = simRes.changes.length > 0 ? `
            <section class="pcs-section-box">
                <strong class="pcs-box-title">Qué cambia y por qué</strong>
                <div class="pcs-changes-list">
                    ${simRes.changes.map(ch => {
                        const sign = ch.ptsImpact > 0 ? '+' : '';
                        const cTone = ch.ptsImpact > 0 ? 'var(--sem-income, var(--positive))' : (ch.ptsImpact < 0 ? 'var(--sem-danger, var(--negative))' : 'var(--text-muted)');
                        return `
                            <div class="pcs-change-item">
                                <div class="pcs-change-top">
                                    <strong>${esc(ch.title)}</strong>
                                    <span style="color:${cTone}; font-weight:800;">${ch.from100} → ${ch.to100}/100 (${sign}${ch.ptsImpact} pts)</span>
                                </div>
                                <p>${esc(ch.why)}</p>
                            </div>
                        `;
                    }).join('')}
                </div>
            </section>
        ` : (hasAnySimInput ? `
            <section class="pcs-section-box">
                <p style="margin:0; font-size:0.7188rem; color:var(--text-muted); line-height:1.4;">
                    Con los parámetros actuales el escenario mantiene tu puntaje en el mismo nivel. Prueba un abono mayor o consolidar cupos rotativos para observar el impacto.
                </p>
            </section>
        ` : '');

        return `
            <div class="pcs-compare-grid">
                <div class="pcs-compare-card">
                    <span class="pcs-compare-kicker">Actual</span>
                    <strong class="pcs-compare-val privacy-sensitive">${baseLabel}</strong>
                    <small class="pcs-compare-band">${esc(base.band.label)}</small>
                </div>
                <div class="pcs-compare-card is-simulated">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%;">
                        <span class="pcs-compare-kicker">Escenario simulado</span>
                        <span class="pcs-delta-pill ${deltaCls}">${esc(deltaText)}</span>
                    </div>
                    <strong class="pcs-compare-val privacy-sensitive" style="color:var(--accent);">${projLabel}</strong>
                    <small class="pcs-compare-band">${esc(proj.band.label)}</small>
                </div>
            </div>

            <section class="pcs-section-box" aria-label="Escenarios rápidos">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:7px;">
                    <strong class="pcs-box-title" style="margin:0;">Prueba un escenario (no modifica tus datos)</strong>
                    ${hasAnySimInput ? `<button type="button" id="btn-pcs-sim-reset" class="mini-action-btn" style="font-size:0.6562rem; padding:3px 9px;">Restablecer</button>` : ''}
                </div>

                ${(canShow30Chip || canShowFullPayChip || canShowConsolidateChip) ? `
                    <div class="form-group" style="margin:0 0 8px 0;">
                        <select id="pcs-sim-preset-select" class="rst-native-select" aria-label="Elegir escenario rápido">
                            <option value="" ${!_simState.activePreset ? 'selected' : ''}>Elegir escenario rápido...</option>
                            ${canShow30Chip ? `<option value="util30" ${_simState.activePreset === 'util30' ? 'selected' : ''}>Bajar tarjetas al 30% (${formatCompact(m.amountToReach30Pct)})</option>` : ''}
                            ${canShowFullPayChip ? `<option value="pay100" ${_simState.activePreset === 'pay100' ? 'selected' : ''}>Saldar tarjetas (${formatCompact(m.totalRevolvingDebtWithLimit)})</option>` : ''}
                            ${canShowConsolidateChip ? `<option value="consolidate" ${_simState.activePreset === 'consolidate' ? 'selected' : ''}>Consolidar tarjetas a préstamo</option>` : ''}
                        </select>
                    </div>
                ` : ''}

                ${m.totalRevolvingLimit > 0 ? `
                    <div class="form-group" style="margin-top:8px; margin-bottom:8px;">
                        <label for="pcs-sim-card-pay">Abono extra simulado a tarjetas / cupos ($)</label>
                        <input type="text" id="pcs-sim-card-pay" class="money-input" inputmode="decimal" placeholder="0,00" value="${_simState.extraCardPayment > 0 ? formatNumberInput(_simState.extraCardPayment) : ''}">
                        <small style="display:block; margin-top:2px; font-size:0.6562rem; color:var(--text-muted);">Uso proyectado: <b>${String(proj.metrics.utilPct).replace('.', ',')}%</b> (actual ${String(base.metrics.utilPct).replace('.', ',')}%)</small>
                    </div>

                    <label class="rst-inline-check" style="margin-bottom:8px;">
                        <input type="checkbox" id="pcs-sim-consolidate" ${_simState.consolidateCardsToLoan ? 'checked' : ''}>
                        <span>Simular consolidación de tarjetas en préstamo fijo (Compra de Cartera)</span>
                    </label>

                    <div id="pcs-sim-cons-fields" class="form-row ${_simState.consolidateCardsToLoan ? '' : 'hidden'}" style="gap:10px; margin-bottom:8px;">
                        <div class="form-group" style="margin-bottom:0;">
                            <label for="pcs-sim-cons-months">Plazo préstamo (meses)</label>
                            <input type="number" id="pcs-sim-cons-months" min="3" max="120" placeholder="Ej. 24" value="${escA(_simState.consolidationMonths)}">
                        </div>
                        <div class="form-group" style="margin-bottom:0;">
                            <label for="pcs-sim-cons-rate">Tasa préstamo (% E.A.)</label>
                            <input type="text" id="pcs-sim-cons-rate" inputmode="decimal" placeholder="Ej. 16,5" value="${escA(_simState.consolidationRateEA)}">
                        </div>
                    </div>
                ` : ''}

                <div class="form-row" style="gap:10px;">
                    <div class="form-group" style="margin-bottom:0;">
                        <label for="pcs-sim-quota-relief">Bajar cuotas al mes ($)</label>
                        <input type="text" id="pcs-sim-quota-relief" class="money-input" inputmode="decimal" placeholder="0,00" value="${_simState.monthlyQuotaDelta < 0 ? formatNumberInput(Math.abs(_simState.monthlyQuotaDelta)) : ''}">
                    </div>
                    <div class="form-group" style="margin-bottom:0;">
                        <label for="pcs-sim-income-add">Ingreso adicional / mes ($)</label>
                        <input type="text" id="pcs-sim-income-add" class="money-input" inputmode="decimal" placeholder="0,00" value="${_simState.monthlyIncomeDelta > 0 ? formatNumberInput(_simState.monthlyIncomeDelta) : ''}">
                    </div>
                </div>

                ${hasAnyOverdueOrExtLate ? `
                    <label class="rst-inline-check" style="margin-top:8px;">
                        <input type="checkbox" id="pcs-sim-resolve-overdue" ${_simState.resolveOverdues ? 'checked' : ''}>
                        <span>Simular obligaciones vencidas puestas 100 % al día</span>
                    </label>
                ` : ''}
            </section>

            ${changesHtml}
            ${_renderDisclaimerHtml()}
        `;
    };

    const _renderTabPlan = (evalObj) => {
        if (!evalObj.hasData || !Array.isArray(evalObj.plan) || evalObj.plan.length === 0) {
            return `
                <div class="sim-empty-state">
                    <span class="sim-empty-icon">${ico('award', 18)}</span>
                    <strong>Sin acciones pendientes</strong>
                    <small>Registra tus tarjetas o créditos para generar tu plan priorizado de mejora.</small>
                </div>
                ${_renderDisclaimerHtml()}
            `;
        }

        const planHtml = evalObj.plan.map((item, idx) => {
            const isInternal = item.cmd === '__INTERNAL_GO_CALIBRATE__';
            const btnAttrs = isInternal
                ? `data-pcs-go-calibrate="1"`
                : `data-lumen-cmd="${escA(item.cmd)}" data-lumen-args='${escA(JSON.stringify(item.args || []))}' data-pcs-close-on-action="1"`;
            return `
                <article class="pcs-plan-card">
                    <div class="pcs-plan-head">
                        <span class="pcs-plan-step">#${idx + 1}</span>
                        <strong class="pcs-plan-title">${esc(item.title)}</strong>
                        <span class="pcs-impact-pill is-${escA(item.tone)}">${esc(item.impactLabel)}</span>
                    </div>
                    <p class="pcs-plan-desc">${esc(item.desc)}</p>
                    <button type="button" class="btn btn-secondary pcs-plan-cta" ${btnAttrs}>
                        <span>${esc(item.ctaLabel)}</span>
                        <span aria-hidden="true">›</span>
                    </button>
                </article>
            `;
        }).join('');

        return `
            <div class="pcs-plan-list">${planHtml}</div>
            ${_renderDisclaimerHtml()}
        `;
    };

    const renderCreditScoreModalContent = () => {
        const modalEl = document.getElementById('credit-score-modal');
        const bodySlot = document.getElementById('pcs-tab-body-slot');
        if (!modalEl || !bodySlot || typeof evaluateEstimatedCreditScore !== 'function') return;

        modalEl.querySelectorAll('#pcs-tabs-seg [data-pcs-tab]').forEach(btn => {
            const active = btn.getAttribute('data-pcs-tab') === _activeTab;
            btn.classList.toggle('active', active);
            btn.setAttribute('aria-selected', active ? 'true' : 'false');
        });

        const evalObj = evaluateEstimatedCreditScore(currentDate);
        if (_activeTab === 'score') bodySlot.innerHTML = _renderTabScore(evalObj);
        else if (_activeTab === 'diagnosis') bodySlot.innerHTML = _renderTabDiagnosis(evalObj);
        else if (_activeTab === 'simulator') bodySlot.innerHTML = _renderTabSimulator(evalObj);
        else bodySlot.innerHTML = _renderTabPlan(evalObj);

        bodySlot.querySelectorAll('[data-pcs-go-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                _activeTab = btn.getAttribute('data-pcs-go-tab') || 'score';
                renderCreditScoreModalContent();
            });
        });

        bodySlot.querySelectorAll('[data-pcs-go-calibrate]').forEach(btn => {
            btn.addEventListener('click', () => {
                _activeTab = 'score';
                renderCreditScoreModalContent();
                const det = document.getElementById('pcs-calibration-details');
                if (det) {
                    det.open = true;
                    det.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            });
        });

        bodySlot.querySelectorAll('[data-pcs-close-on-action]').forEach(btn => {
            btn.addEventListener('click', () => {
                modalEl.classList.add('hidden');
            });
        });

        bodySlot.querySelector('#btn-pcs-save-cal')?.addEventListener('click', () => {
            const extStatus = bodySlot.querySelector('#pcs-cal-ext-status')?.value || '';
            const oldestYear = bodySlot.querySelector('#pcs-cal-oldest-year')?.value || '';
            const inqVal = bodySlot.querySelector('#pcs-cal-inquiries')?.value || '';
            saveCreditScoreCalibration({
                externalPaymentStatus: extStatus,
                oldestProductYear: oldestYear !== '' ? parseInt(oldestYear, 10) : null,
                recentInquiries90d: inqVal !== '' ? parseInt(inqVal, 10) : null
            });
            renderCreditScoreModalContent();
            window.renderCreditScoreHealthSummaryCard?.();
            window.showLumenToast?.('Calibración guardada localmente', 'check');
        });

        bodySlot.querySelector('#btn-pcs-clear-cal')?.addEventListener('click', () => {
            clearCreditScoreCalibration();
            renderCreditScoreModalContent();
            window.renderCreditScoreHealthSummaryCard?.();
            window.showLumenToast?.('Calibración limpiada · Volviendo a rango referencial', 'info');
        });

        if (_activeTab === 'simulator') {
            bodySlot.querySelector('#btn-pcs-sim-reset')?.addEventListener('click', () => {
                _resetSimState();
                renderCreditScoreModalContent();
            });

            bodySlot.querySelector('#pcs-sim-preset-select')?.addEventListener('change', (ev) => {
                const p = String(ev.target.value || '');
                const m = evalObj.metrics;
                _resetSimState();
                _simState.activePreset = p;
                if (p === 'util30') {
                    _simState.extraCardPayment = m.amountToReach30Pct;
                } else if (p === 'pay100') {
                    _simState.extraCardPayment = m.totalRevolvingDebtWithLimit;
                } else if (p === 'consolidate') {
                    _simState.consolidateCardsToLoan = true;
                }
                renderCreditScoreModalContent();
            });

            const bindMoneySim = (sel, setter) => {
                const inp = bodySlot.querySelector(sel);
                if (!inp) return;
                inp.addEventListener('change', () => {
                    _simState.activePreset = '';
                    setter(parseMoneyInput(inp.value));
                    renderCreditScoreModalContent();
                });
                inp.addEventListener('input', (ev) => {
                    if (typeof applyLiveDecimalFormatting === 'function') applyLiveDecimalFormatting(ev.target);
                });
            };

            bindMoneySim('#pcs-sim-card-pay', (v) => { _simState.extraCardPayment = v; });
            bindMoneySim('#pcs-sim-quota-relief', (v) => { _simState.monthlyQuotaDelta = v > 0 ? -v : 0; });
            bindMoneySim('#pcs-sim-income-add', (v) => { _simState.monthlyIncomeDelta = v; });

            bodySlot.querySelector('#pcs-sim-consolidate')?.addEventListener('change', (ev) => {
                _simState.activePreset = '';
                _simState.consolidateCardsToLoan = !!ev.target.checked;
                renderCreditScoreModalContent();
            });
            bodySlot.querySelector('#pcs-sim-cons-months')?.addEventListener('change', (ev) => {
                _simState.consolidationMonths = String(ev.target.value || '').trim();
                renderCreditScoreModalContent();
            });
            bodySlot.querySelector('#pcs-sim-cons-rate')?.addEventListener('change', (ev) => {
                _simState.consolidationRateEA = String(ev.target.value || '').trim();
                renderCreditScoreModalContent();
            });
            bodySlot.querySelector('#pcs-sim-resolve-overdue')?.addEventListener('change', (ev) => {
                _simState.resolveOverdues = !!ev.target.checked;
                renderCreditScoreModalContent();
            });
        }
    };

    window.openCreditScoreModal = (initialTab = 'score') => {
        if (window.LumenSecurity?.isVaultLocked?.()) return;
        _captureOrigin();
        window.LumenAppCdtLumi?.cancelPendingLumiReply?.(false);
        document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
        if (typeof closeSideDrawer === 'function') closeSideDrawer();

        let modalEl = document.getElementById('credit-score-modal');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'credit-score-modal';
            modalEl.className = 'modal hidden';
            modalEl.setAttribute('role', 'dialog');
            modalEl.setAttribute('aria-modal', 'true');
            modalEl.style.cssText = 'z-index: 2638;';
            modalEl.innerHTML = `
                <div class="modal-content sim-modal-shell">
                    <div class="sim-sheet-head">
                        <button type="button" id="back-credit-score-btn" class="sim-back-btn" aria-label="Volver" title="Volver">${BACK_SVG_18}</button>
                        <div class="sim-sheet-head-copy">
                            <h3>Perfil Crediticio Estimado</h3>
                            <small>Escala referencial 150–950 · 100 % local en tu equipo</small>
                        </div>
                        <button type="button" id="close-credit-score-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                    </div>

                    <div id="pcs-scroll-body" class="sim-sheet-body">
                        <div id="pcs-tabs-seg" class="segmented-control pcs-tabs-4col" role="tablist" aria-label="Dimensiones del perfil crediticio">
                            <button type="button" class="segmented-btn active" role="tab" data-pcs-tab="score" aria-selected="true">Mi puntaje</button>
                            <button type="button" class="segmented-btn" role="tab" data-pcs-tab="diagnosis" aria-selected="false">Diagnóstico</button>
                            <button type="button" class="segmented-btn" role="tab" data-pcs-tab="simulator" aria-selected="false">Simulador</button>
                            <button type="button" class="segmented-btn" role="tab" data-pcs-tab="plan" aria-selected="false">Plan</button>
                        </div>

                        <div id="pcs-tab-body-slot" class="pcs-tab-body-slot"></div>
                    </div>
                </div>
            `;
            document.body.appendChild(modalEl);

            modalEl.addEventListener('click', (ev) => {
                if (ev.target === modalEl) modalEl.classList.add('hidden');
            });
            modalEl.querySelector('#close-credit-score-btn')?.addEventListener('click', () => modalEl.classList.add('hidden'));
            modalEl.querySelector('#back-credit-score-btn')?.addEventListener('click', (ev) => {
                ev.stopPropagation();
                _handleBack(modalEl);
            });
            modalEl.querySelector('#pcs-tabs-seg')?.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-pcs-tab]');
                if (!btn) return;
                _activeTab = btn.getAttribute('data-pcs-tab') || 'score';
                renderCreditScoreModalContent();
            });
        }

        _activeTab = ['score', 'diagnosis', 'simulator', 'plan'].includes(initialTab) ? initialTab : 'score';
        _resetSimState();
        const scrollEl = modalEl.querySelector('#pcs-scroll-body');
        if (scrollEl) scrollEl.scrollTop = 0;

        modalEl.classList.remove('hidden');
        renderCreditScoreModalContent();
    };

    window.openCreditScoreFlow = (initialTab = 'score') => {
        const wasLumiOpen = Boolean(document.getElementById('lumen-assistant-modal') && !document.getElementById('lumen-assistant-modal').classList.contains('hidden'));
        window.LumenAppCdtLumi?.cancelPendingLumiReply?.(false);
        document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
        if (typeof closeSideDrawer === 'function') closeSideDrawer();
        if (typeof attemptCloseModals === 'function' && !attemptCloseModals()) return;
        window.openCreditScoreModal(initialTab);
        if (wasLumiOpen) _lastOrigin = { type: 'modal', id: 'lumen-assistant-modal' };
    };

    window.renderCreditScoreHealthSummaryCard = () => {
        const hModal = document.getElementById('health-modal');
        if (!hModal || typeof evaluateEstimatedCreditScore !== 'function') return;

        const allowed = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('credit_score_estimator');
        let slot = document.getElementById('health-credit-score-card-slot');
        if (!slot) {
            const anchor = document.getElementById('health-nba-slot') || hModal.querySelector('.health-pillars-grid');
            if (!anchor || !anchor.parentElement) return;
            slot = document.createElement('div');
            slot.id = 'health-credit-score-card-slot';
            anchor.insertAdjacentElement('afterend', slot);
        }

        if (!allowed || window.LumenSecurity?.isVaultLocked?.()) {
            slot.innerHTML = '';
            slot.classList.add('hidden');
            return;
        }

        const ev = evaluateEstimatedCreditScore(currentDate);
        slot.classList.remove('hidden');
        const scoreDisp = ev.hasData
            ? (ev.showRangePrimary ? `${ev.minScore} – ${ev.maxScore}` : `${ev.centerScore} / 950`)
            : 'Sin productos';

        slot.innerHTML = `
            <button type="button" id="btn-health-open-credit-score" class="pcs-health-entry-card">
                <div class="pcs-health-entry-left">
                    <span class="entity-icon-box" style="width:34px; height:34px; border-radius:10px; --entity-soft:var(--accent-soft, rgba(14,165,233,0.12)); --entity-fg:var(--accent);">
                        ${ico('shield', 16)}
                    </span>
                    <div style="min-width:0; text-align:left;">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main);">Perfil Crediticio Estimado</strong>
                        <small style="display:block; font-size:0.6719rem; color:var(--text-muted);">${ev.hasData ? `${esc(ev.band.label)} · Precisión ${esc(ev.precisionLevel)} · Simulador` : 'Escala referencial 150–950 (local)'}</small>
                    </div>
                </div>
                <div class="pcs-health-entry-right">
                    <strong class="privacy-sensitive" style="font-size:0.8438rem; color:var(--text-main);">${esc(scoreDisp)}</strong>
                    <span aria-hidden="true" style="color:var(--text-muted); font-size:0.95rem;">›</span>
                </div>
            </button>
        `;
        slot.querySelector('#btn-health-open-credit-score')?.addEventListener('click', () => {
            window.openCreditScoreModal('score');
        });
    };

    const injectCreditScoreEntryPoint = () => {
        window.LumenViewSimuladores?.setupSmartAdvisorsDrawer?.();
        window.LumenViewSimuladores?.injectPortfolioBuyoutEntryPoints?.();
        const allowed = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('credit_score_estimator');
        const anchorBtn = document.getElementById('drawer-debt-refinance') || document.getElementById('drawer-portfolio-buyout') || document.getElementById('drawer-credit-compare');
        let btn = document.getElementById('drawer-credit-score');
        if (anchorBtn && !btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.id = 'drawer-credit-score';
            btn.className = 'drawer-sub-item';
            btn.innerHTML = `
                <span class="drawer-icon-box" style="background:rgba(14, 165, 233, 0.14); color:#0ea5e9;">${ico('shield', 15)}</span>
                <span>Perfil Crediticio (150–950)</span>
            `;
            btn.addEventListener('click', () => {
                if (typeof closeSideDrawer === 'function') closeSideDrawer();
                if (typeof attemptCloseModals === 'function' && attemptCloseModals()) {
                    window.openCreditScoreModal('score');
                }
            });
            anchorBtn.insertAdjacentElement('afterend', btn);
        } else if (btn && anchorBtn && btn.previousElementSibling !== anchorBtn) {
            anchorBtn.insertAdjacentElement('afterend', btn);
        }
        btn?.classList.toggle('hidden', !allowed);
    };

    const hookHealthSummaryRender = () => {
        const orig = window.renderHealthNextBestAction;
        if (typeof orig === 'function' && !orig._creditScoreHooked) {
            const wrapped = function (...args) {
                const res = orig.apply(this, args);
                window.renderCreditScoreHealthSummaryCard?.();
                return res;
            };
            wrapped._creditScoreHooked = true;
            window.renderHealthNextBestAction = wrapped;
        }
    };

    const syncDynamicAdvisorChevrons = () => {
        const refSub = document.getElementById('drawer-credit-compare') || document.getElementById('drawer-card-advisor');
        const refArrow = refSub?.lastElementChild;
        const hasNativeArrow = Boolean(refArrow && refArrow.tagName === 'SPAN' && !refArrow.classList.contains('drawer-icon-box') && (refArrow.textContent.trim() === '›' || refArrow.querySelector('svg')));
        ['drawer-portfolio-buyout', 'drawer-debt-refinance', 'drawer-credit-score'].forEach(id => {
            const btn = document.getElementById(id);
            if (!btn || btn.dataset.arrowSynced === '1') return;
            btn.dataset.arrowSynced = '1';
            if (hasNativeArrow) {
                btn.appendChild(refArrow.cloneNode(true));
            } else {
                const sp = document.createElement('span');
                sp.className = 'drawer-sub-arrow';
                sp.setAttribute('aria-hidden', 'true');
                sp.style.cssText = 'margin-left:auto; color:var(--text-muted); font-weight:700;';
                sp.textContent = '›';
                btn.appendChild(sp);
            }
        });
    };

    const bindLumiOverlayTransitionGuard = () => {
        if (window._lumenLumiActionOverlayGuardBound) return;
        window._lumenLumiActionOverlayGuardBound = true;
        document.addEventListener('click', (ev) => {
            const actBtn = ev.target?.closest?.('#lumen-assistant-modal .lumi-action-btn[data-lumen-cmd]');
            if (!actBtn) return;
            const cmd = actBtn.getAttribute('data-lumen-cmd') || '';
            if (!cmd || cmd === 'openLumiPulseTopic') return;
            window.LumenAppCdtLumi?.cancelPendingLumiReply?.(false);
            document.getElementById('lumen-assistant-modal')?.classList.add('hidden');
        }, false);
    };

    const boot = () => {
        injectCreditScoreEntryPoint();
        syncDynamicAdvisorChevrons();
        bindLumiOverlayTransitionGuard();
        hookHealthSummaryRender();
        window.renderCreditScoreHealthSummaryCard?.();
    };

    boot();
    setTimeout(boot, 450);

    window.addEventListener('lumen:mode-changed', boot);
    window.addEventListener('lumen:vault-locked', () => {
        const modalEl = document.getElementById('credit-score-modal');
        if (modalEl) modalEl.classList.add('hidden');
        const bodySlot = document.getElementById('pcs-tab-body-slot');
        if (bodySlot) bodySlot.innerHTML = '';
        const hSlot = document.getElementById('health-credit-score-card-slot');
        if (hSlot) { hSlot.innerHTML = ''; hSlot.classList.add('hidden'); }
        _resetSimState();
    });

    globalThis.LumenViewPuntajeCrediticio = Object.freeze({
        openCreditScoreModal: window.openCreditScoreModal,
        openCreditScoreFlow: window.openCreditScoreFlow,
        renderCreditScoreHealthSummaryCard: window.renderCreditScoreHealthSummaryCard
    });
})();