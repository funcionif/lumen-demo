// ============================================================
// JS/VIEW-ANALITICA.JS — ANALÍTICA VISUAL, MATRIZ 12M Y SALUD FINANCIERA
// Propósito único: interfaz de los Módulos 1 (gráficos SVG, ritmo diario,
// dona de presupuesto, balance comparativo, etiquetas y gastos hormiga),
// 2 (control anual matricial 12M), 8 (salud financiera y pilares) y
// Fase 4 (siguiente mejor acción en #health-modal).
// ============================================================

// ============================================================
// FASE 4: RENDERIZADOR DE SIGUIENTE MEJOR ACCIÓN (#health-modal) Y MODAL CALIBRADOR POR MEDIANAS
// ============================================================
window.isHealthNbaEnabled = () => {
    if (typeof financeData === 'undefined' || !financeData) return true;
    return financeData.preferences?.showHealthNba !== false;
};

window.setHealthNbaEnabled = (enabled) => {
    if (window.LumenSecurity?.isVaultLocked?.()) return;
    if (typeof financeData === 'undefined' || !financeData) return;
    if (!financeData.preferences || typeof financeData.preferences !== 'object' || Array.isArray(financeData.preferences)) {
        financeData.preferences = {};
    }
    const nextVal = Boolean(enabled);
    financeData.preferences.showHealthNba = nextVal;
    try {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
    } catch (_) {}
    const prefToggle = document.getElementById('health-nba-pref-toggle');
    if (prefToggle) prefToggle.checked = nextVal;
    if (typeof window.renderHealthNextBestAction === 'function') {
        const mId = (typeof getMonthId === 'function' && typeof viewDate !== 'undefined') ? getMonthId(viewDate) : undefined;
        const snap = (typeof computeBalancesUpTo === 'function' && mId) ? computeBalancesUpTo(mId) : null;
        window.renderHealthNextBestAction(mId, snap);
    }
};

window.renderHealthNextBestAction = (monthId = getMonthId(viewDate), snapOverride = null) => {
    const hModal = document.getElementById('health-modal');
    if (!hModal) return;

    let slot = document.getElementById('health-nba-slot');
    if (!slot) {
        const tipBox = document.getElementById('health-tip-box');
        const fallbackAnchor = document.querySelector('#health-modal .health-pillars-grid');
        slot = document.createElement('div');
        slot.id = 'health-nba-slot';
        if (tipBox && tipBox.parentElement) {
            tipBox.insertAdjacentElement('beforebegin', slot);
        } else if (fallbackAnchor && fallbackAnchor.parentElement) {
            fallbackAnchor.insertAdjacentElement('afterend', slot);
        } else {
            hModal.querySelector('.modal-content')?.appendChild(slot);
        }

        slot.addEventListener('click', (ev) => {
            const dismissBtn = ev.target.closest('[data-nba-dismiss]');
            if (dismissBtn) {
                ev.preventDefault();
                ev.stopPropagation();
                if (window.LumenSecurity?.isVaultLocked?.()) return;
                window.setHealthNbaEnabled?.(false);
                window.showLumenToast?.('Sugerencia oculta · Reactívala en Mi Perfil › Copiloto Lumi', 'info');
                return;
            }
            const cmdBtn = ev.target.closest('.lumi-action-btn[data-lumen-cmd]');
            if (!cmdBtn) return;
            if (window.LumenSecurity?.isVaultLocked?.()) {
                ev.preventDefault();
                ev.stopPropagation();
                return;
            }
            hasUnsavedChanges = false;
            hModal.classList.add('hidden');
        });
    }

    slot.setAttribute('data-min-mode', 'expert');
    const allowNba = typeof window.hasLumenFeature !== 'function' || window.hasLumenFeature('health_goals_nba');
    const userAllowsNba = typeof window.isHealthNbaEnabled === 'function' ? window.isHealthNbaEnabled() : (financeData?.preferences?.showHealthNba !== false);
    if (!allowNba || !userAllowsNba || window.LumenSecurity?.isVaultLocked?.() || typeof evaluateNextBestAction !== 'function') {
        slot.innerHTML = '';
        slot.classList.add('hidden');
        return;
    }

    const nba = evaluateNextBestAction({ monthId, snap: snapOverride });
    const act = nba?.primaryAction;
    if (!act) {
        slot.innerHTML = '';
        slot.classList.add('hidden');
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const renderParts = (parts) => {
        if (typeof window.renderLumiPartsHtml === 'function') return window.renderLumiPartsHtml(parts);
        return (Array.isArray(parts) ? parts : []).map(p => {
            if (!p) return '';
            if (p.t === 'money') return `<span class="privacy-sensitive">${esc(p.compact ? formatCompact(p.v) : formatMoney(p.v))}</span>`;
            if (p.t === 'strong') return `<strong style="color:var(--text-main);">${esc(p.v)}</strong>`;
            return esc(p.v);
        }).join('');
    };

    const toneMap = {
        critical: { accent: 'var(--sem-danger)', badgeCls: 'danger' },
        warn: { accent: 'var(--sem-alert)', badgeCls: 'warn' },
        good: { accent: 'var(--sem-income)', badgeCls: 'good' },
        calm: { accent: 'var(--accent)', badgeCls: '' }
    };
    const toneMeta = toneMap[act.tone] || toneMap.calm;

    const safeBtns = (Array.isArray(act.actions) ? act.actions : [])
        .filter(b => b && b.cmd && b.label && (!window.LumenSecurity?.isAllowedCommand || window.LumenSecurity.isAllowedCommand(b.cmd)))
        .slice(0, 2);

    const actionsHtml = safeBtns.length > 0
        ? `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:10px;">${safeBtns.map(b => `
            <button type="button" class="lumi-action-btn" style="display:inline-flex; align-items:center; gap:5px; ${b.variant === 'primary' ? 'background-color:var(--accent); color:var(--accent-ink); border-color:transparent; font-weight:800;' : ''}" data-lumen-cmd="${escA(b.cmd)}" data-lumen-args="${escA(JSON.stringify(b.args || []))}">
                ${typeof renderIcon === 'function' ? renderIcon(b.icon || 'layers', 12) : ''}
                <span>${esc(b.label)}</span>
            </button>
        `).join('')}</div>`
        : '';

    const impactHtml = (Array.isArray(act.impactParts) && act.impactParts.length > 0)
        ? `<div style="display:flex; align-items:center; gap:6px; margin-top:8px; padding:7px 10px; border-radius:10px; background:var(--surface-subtle); font-size:0.6875rem; font-weight:700; color:var(--text-main);">${typeof renderIcon === 'function' ? renderIcon('trending-up', 12) : ''}<span>${renderParts(act.impactParts)}</span></div>`
        : '';

    slot.classList.remove('hidden');
    slot.innerHTML = `
        <div class="card" style="padding:13px 14px; margin-bottom:4px; border-left:3.5px solid ${toneMeta.accent};">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:5px;">
                <span style="display:inline-flex; align-items:center; gap:5px; font-size:0.6562rem; font-weight:800; text-transform:uppercase; letter-spacing:0.4px; color:${toneMeta.accent};">${typeof renderIcon === 'function' ? renderIcon(act.icon || 'layers', 13) : ''}<span>Siguiente mejor acción</span></span>
                <div style="display:inline-flex; align-items:center; gap:6px; flex-shrink:0;">
                    ${act.badge ? `<span class="widget-badge ${toneMeta.badgeCls}" style="font-size:0.5938rem; padding:2px 8px;">${esc(act.badge)}</span>` : ''}
                    <button type="button" data-nba-dismiss="1" aria-label="Ocultar siguiente mejor acción" title="Ocultar sugerencia" style="width:22px; height:22px; border-radius:7px; border:1px solid var(--border-color, rgba(148,163,184,0.22)); background:var(--surface-subtle, rgba(148,163,184,0.1)); color:var(--text-muted); font-size:0.72rem; font-weight:700; line-height:1; display:inline-flex; align-items:center; justify-content:center; cursor:pointer; padding:0;">✕</button>
                </div>
            </div>
            <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main); margin-bottom:3px; line-height:1.35;">${renderParts(act.titleParts)}</strong>
            <div style="font-size:0.7188rem; color:var(--text-muted); line-height:1.42;">${renderParts(act.bodyParts)}</div>
            ${impactHtml}
            ${actionsHtml}
        </div>
    `;
};

// ==========================================
// MÓDULO 8: SALUD FINANCIERA Y CAPACIDAD DE ENDEUDAMIENTO
// ==========================================
const updateHealthTrend = () => {
    const trendEl = document.getElementById('health-trend-indicator');
    if (!trendEl) return;
    trendEl.setAttribute('data-min-mode', 'intermediate');
    if (typeof window.hasLumenFeature === 'function' && !window.hasLumenFeature('health_pillars')) {
        trendEl.innerHTML = '';
        return;
    }

    const currentMonthId = getMonthId(viewDate);
    const currSnap = computeBalancesUpTo(currentMonthId);
    const currentHealth = calculateFinancialHealth(currentMonthId, currSnap);

    let [y, m] = currentMonthId.split('-').map(Number);
    m -= 1;
    if (m === 0) { m = 12; y -= 1; }
    const prevMonthId = `${y}-${String(m).padStart(2, '0')}`;

    const prevSnap = computeBalancesUpTo(prevMonthId);
    const prevHealth = calculateFinancialHealth(prevMonthId, prevSnap);
    const diff = currentHealth.scores.global - prevHealth.scores.global;

    if (currentHealth.isNeutral || prevHealth.isNeutral) {
        trendEl.innerHTML = '';
    } else if (diff > 0) {
        trendEl.innerHTML = `<span class="health-trend-pill is-up"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg><span>+${diff} pts vs. mes ant.</span></span>`;
    } else if (diff < 0) {
        trendEl.innerHTML = `<span class="health-trend-pill is-down"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg><span>${diff} pts vs. mes ant.</span></span>`;
    } else {
        trendEl.innerHTML = `<span class="health-trend-pill"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><line x1="5" y1="12" x2="19" y2="12"/></svg><span>Igual al mes anterior</span></span>`;
    }
};

document.getElementById('widget-financial-health')?.addEventListener('click', () => {
    const hModal = document.getElementById('health-modal');
    if (!hModal) return;
    const monthId = getMonthId(viewDate), currSnap = computeBalancesUpTo(monthId), hData = calculateFinancialHealth(monthId, currSnap);
    updateHealthTrend();

    document.getElementById('health-modal-score').innerText = hData.isNeutral ? '--' : hData.scores.global;
    const badgeEl = document.getElementById('health-modal-badge');
    if (badgeEl) {
        if (hData.isNeutral) { badgeEl.innerText = 'Faltan datos'; badgeEl.className = 'widget-badge neutral'; }
        else if (hData.scores.global >= 80) { badgeEl.innerText = 'Excelente'; badgeEl.className = 'widget-badge good'; }
        else if (hData.scores.global >= 50) { badgeEl.innerText = 'Estable'; badgeEl.className = 'widget-badge warn'; }
        else { badgeEl.innerText = 'Riesgo Alto'; badgeEl.className = 'widget-badge danger'; }
    }
    document.getElementById('pillar-score-flow').innerText = `${hData.scores.flow}/100`;
    document.getElementById('pillar-score-liquidity').innerText = `${hData.scores.liquidity}/100`;
    document.getElementById('pillar-score-debt').innerText = `${hData.scores.debt}/100`;
    document.getElementById('pillar-score-networth').innerText = `${hData.scores.networth}/100`;
    document.getElementById('health-goal-margin').value = hData.goals.margin;
    document.getElementById('health-goal-liquidity').value = hData.goals.liquidity;
    document.getElementById('health-goal-debt').value = hData.goals.debt;
    document.getElementById('health-goal-networth').value = hData.goals.networth;

    const cap = computeDetailedBorrowingCapacity(monthId);
    const { totalFixedExpenses, healthyDebtLimit, freeCashFlow, mathAvailableDebt, visualQuota } = cap;

    const usageBadgeEl = document.getElementById('cap-usage-badge');
    const isOverCap = cap.usedPct > cap.maxPct;
    const isNearCap = !isOverCap && cap.usedPct > (cap.maxPct - 10);
    if (usageBadgeEl) {
        usageBadgeEl.innerText = `${String(cap.usedPct).replace('.', ',')}% / ${cap.maxPct}%`;
        usageBadgeEl.className = `widget-badge ${isOverCap ? 'danger' : (isNearCap ? 'warn' : 'good')}`;
    }

    const ratio = cap.maxPct > 0 ? Math.min(100, (cap.usedPct / cap.maxPct) * 100) : 0;
    const barEl = document.getElementById('cap-usage-bar');
    if (barEl) {
        barEl.style.width = `${ratio}%`;
        barEl.style.backgroundColor = isOverCap ? 'var(--sem-danger)' : (isNearCap ? 'var(--sem-alert)' : 'var(--sem-income)');
    }

    document.getElementById('cap-income-label').innerText = cap.incomeSource + ':';
    const baseIncEl = document.getElementById('cap-base-income');
    if (baseIncEl) baseIncEl.innerHTML = formatMoneyHtml(cap.baseIncome);

    const fixedExpEl = document.getElementById('cap-fixed-expenses');
    if (fixedExpEl) fixedExpEl.innerHTML = `-${formatMoneyHtml(totalFixedExpenses)}`;

    const healthyLimEl = document.getElementById('cap-healthy-limit');
    if (healthyLimEl) healthyLimEl.innerHTML = formatMoneyHtml(healthyDebtLimit);

    const committedEl = document.getElementById('cap-committed-quota');
    if (committedEl) committedEl.innerHTML = `-${formatMoneyHtml(cap.committedMonthly)}`;

    const availEl = document.getElementById('cap-available-quota');
    if (availEl) {
        availEl.innerHTML = formatMoneyHtml(visualQuota);
        availEl.className = `privacy-sensitive ${visualQuota >= 0 ? 'positive' : 'negative'}`;
    }

    let backedNoteEl = document.getElementById('cap-third-party-backed-note');
    const committedRow = document.getElementById('cap-committed-quota')?.parentElement;
    if (round2(cap.thirdPartyBackedMonthly || 0) > 0 && committedRow) {
        if (!backedNoteEl) {
            backedNoteEl = document.createElement('div');
            backedNoteEl.id = 'cap-third-party-backed-note';
            backedNoteEl.style.cssText = 'font-size:0.6562rem; color:var(--sem-income); font-weight:700; margin:2px 0 6px 0; text-align:right;';
            committedRow.insertAdjacentElement('afterend', backedNoteEl);
        }
        backedNoteEl.classList.remove('hidden');
        backedNoteEl.innerHTML = `↳ Incluye <span class="privacy-sensitive">${formatMoney(cap.thirdPartyBackedMonthly)}</span>/mes respaldados por terceros (A Favor)`;
    } else if (backedNoteEl) {
        backedNoteEl.classList.add('hidden');
    }

    const estEl = document.getElementById('cap-loan-estimate');
    if (estEl) {
        if (cap.baseIncome <= 0) {
            estEl.innerHTML = `<div style="display:flex; align-items:flex-start; gap:8px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg><span>Configura tu <b>Salario</b> o registra ingresos para calcular tu capacidad real.</span></div>`;
            estEl.style.borderLeftColor = 'var(--text-muted)';
        } else if (visualQuota > 0) {
            const loan24 = cap.loan24 > 0 ? cap.loan24 : round2(visualQuota * ((1 - Math.pow(1.015, -24)) / 0.015));
            const loan36 = cap.loan36 > 0 ? cap.loan36 : round2(visualQuota * ((1 - Math.pow(1.015, -36)) / 0.015));
            estEl.innerHTML = `<div style="display:flex; align-items:flex-start; gap:8px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--sem-income)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg><span>Según tu flujo libre, los bancos te prestarían de forma segura aprox. <b class="privacy-sensitive" style="color:var(--text-main); white-space:nowrap;">${formatCompact(loan24)}</b> (a 24 meses) o <b class="privacy-sensitive" style="color:var(--text-main); white-space:nowrap;">${formatCompact(loan36)}</b> (a 36 meses).</span></div>`;
            estEl.style.borderLeftColor = 'var(--sem-income)';
        } else if (freeCashFlow < 0 && mathAvailableDebt > 0) {
            estEl.innerHTML = `<div style="display:flex; align-items:flex-start; gap:8px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--sem-danger)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><span>Tu límite bancario da espacio, pero <b>tu flujo de caja real es negativo</b> debido a tus altos gastos fijos. No tomes más deuda.</span></div>`;
            estEl.style.borderLeftColor = 'var(--sem-danger)';
        } else {
            estEl.innerHTML = `<div style="display:flex; align-items:flex-start; gap:8px;"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--sem-danger)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><span>Tu endeudamiento supera los estándares bancarios (déficit de <b class="privacy-sensitive" style="color:var(--text-main); white-space:nowrap;">${formatMoney(Math.abs(mathAvailableDebt))}</b> frente al tope del ${cap.maxPct}%).</span></div>`;
            estEl.style.borderLeftColor = 'var(--sem-danger)';
        }
    }

    if (typeof window.renderHealthNextBestAction === 'function') {
        window.renderHealthNextBestAction(monthId, currSnap);
    }

    const circleEl = document.getElementById('health-modal-circle');
    if (circleEl) {
        circleEl.style.stroke = hData.isNeutral
            ? 'var(--hero-muted)'
            : (hData.scores.global < 50 ? 'var(--sem-danger)' : (hData.scores.global < 80 ? 'var(--sem-alert)' : 'var(--hero-accent)'));
        setTimeout(() => {
            circleEl.style.strokeDashoffset = 263.9 - (263.9 * (hData.isNeutral ? 0 : hData.scores.global) / 100);
        }, 120);
    }
    window.syncHealthModalModeUI?.(hData);
    hModal.classList.remove('hidden');
});

window.showHealthTip = (pillar) => {
    const tipBox = document.getElementById('health-tip-box');
    const monthId = getMonthId(viewDate);
    const currSnap = computeBalancesUpTo(monthId);
    const hData = calculateFinancialHealth(monthId, currSnap);
    if (!tipBox) return;
    tipBox.classList.remove('hidden');

    const m = hData.metrics;
    const privMoney = (v) => `<b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(v)}</b>`;
    const liqStr = privMoney(currSnap.assetsTotal + currSnap.allPocketsTotal);
    const expStr = privMoney(m.effectiveExp || 0);
    const incStr = privMoney(m.effectiveInc || 0);
    const debtStr = privMoney(m.monthlyDebtPayments || 0);
    const assetsStr = privMoney(m.totalAssets || 0);
    const liabStr = privMoney(m.totalLiabilities || 0);
    const freeFlow = privMoney((m.effectiveInc || 0) - (m.effectiveExp || 0));
    const netStr = privMoney(m.netWorth || 0);

    const tips = {
        flow: {
            t: 'Flujo de Caja',
            d: `Ingreso base evaluado: ${incStr}.<br>Gasto base evaluado: ${expStr}.<br>Flujo libre estimado: ${freeFlow}.<br><br>Tu margen actual es <b style="color:var(--text-main);">${m.margin}%</b> (Meta: ${hData.goals.margin}%).`
        },
        liquidity: {
            t: 'Liquidez (Reserva)',
            d: `Fondo disponible para emergencias: ${liqStr} (Cuentas + Bolsillos, sin CxC).<br>Base proyectada (Presupuesto/Real + Cuotas): ${expStr}.<br><br>Tu dinero en caja alcanza para cubrir <b style="color:var(--text-main);">${m.monthsReserve} meses</b> (${m.daysReserve} días) de tus obligaciones (Meta: ${hData.goals.liquidity}m).`
        },
        debt: {
            t: 'Carga de Deuda',
            d: `Cuotas mensuales comprometidas: ${debtStr}.<br>Ingreso base evaluado: ${incStr}.<br><br>Tus deudas consumen el <b style="color:var(--text-main);">${m.debtBurden}%</b> de tu ingreso mensual (Tope: ${hData.goals.debt}%).`
        },
        networth: {
            t: 'Patrimonio Neto',
            d: `Total Activos (Cuentas, Bolsillos, Fijos): ${assetsStr}.<br>Total Pasivos (Deudas y Tarjetas): ${liabStr}.<br><br>Tu Patrimonio consolidado (Activos menos Pasivos) es de ${netStr}.`
        }
    };

    const iconWarn = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--sem-danger)" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    const iconTip = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--sem-alert)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>`;
    const iconOk = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--sem-income)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    const wrapCta = (icon, text) => `<span style="display:flex; align-items:flex-start; gap:8px; color:var(--text-main);">${icon}<span>${text}</span></span>`;

    let cta = '';
    if (pillar === 'flow') {
        if (m.margin < 0) cta = wrapCta(iconWarn, "¡Ojo! Está saliendo más plata de la que te entra. Ponle freno a los gastos hormiga y cancela suscripciones que casi no uses hasta equilibrarte.");
        else if (m.margin < hData.goals.margin) cta = wrapCta(iconTip, "Te sobra un poquito a fin de mes, ¡bien! Pero aún no llegas a tu meta de ahorro. Intenta bajarle un poco a salidas o domicilios para guardar más.");
        else cta = wrapCta(iconOk, "¡Vas súper bien! Estás gastando menos de lo que ganas y te queda plata libre. Mueve ese sobrante a tus bolsillos antes de que se gaste solo.");
    } else if (pillar === 'liquidity') {
        if (m.monthsReserve < 1) cta = wrapCta(iconWarn, "Estás sin salvavidas: si hoy ocurre un imprevisto (salud, moto o trabajo), te tocaría pedir prestado. Tu prioridad #1 es ahorrar al menos para cubrir 1 mes de gastos.");
        else if (m.monthsReserve < hData.goals.liquidity) cta = wrapCta(iconTip, "Ya tienes un pequeño colchón para imprevistos, pero todavía es cortico. Sigue alimentando tus bolsillos poco a poco hasta completar tu meta de tranquilidad.");
        else cta = wrapCta(iconOk, "¡Tranquilidad total! Tienes respaldo suficiente para cubrir varios meses sin afán. Ahora sí puedes usar lo que te sobra para salir de deudas o invertir.");
    } else if (pillar === 'debt') {
        if (m.debtBurden >= 60) cta = wrapCta(iconWarn, "¡Alerta roja de deudas! Casi todo tu sueldo se va pagando cuotas. Guarda las tarjetas de crédito ya mismo y concéntrate en matar primero la deuda que te cobra más intereses.");
        else if (m.debtBurden > hData.goals.debt) cta = wrapCta(iconTip, "Tus cuotas están algo pesadas, pero todavía las controlas. No saques nada nuevo a cuotas y, si te entra un dinero extra, abónalo directo a bajar la deuda.");
        else cta = wrapCta(iconOk, "¡Deudas bajo control! Tus cuotas no ahogan tu quincena. Sigue así y procura pagar todo con tarjeta a 1 sola cuota para no regalarle intereses al banco.");
    } else if (pillar === 'networth') {
        if (m.netWorth < 0) cta = wrapCta(iconWarn, "Hoy debes más plata de la que tienes ahorrada o en bienes. No te endeudes para comprar cosas nuevas; enfócate primero en bajar esas deudas hasta quedar en ceros.");
        else cta = wrapCta(iconOk, "¡Estás en verde! Lo que tienes vale más que lo que debes. Estás construyendo respaldo real; sigue ahorrando sin descuidar tus cuotas.");
    }

    const ctaHtml = `<div style="margin-top:12px; padding:11px 12px; background:var(--surface-card); border:1px solid var(--border-color); border-left:3.5px solid var(--accent); border-radius:11px; font-size:0.7188rem; line-height:1.42;">
        ${cta}
    </div>`;

    document.getElementById('health-tip-title').innerText = tips[pillar].t;
    document.getElementById('health-tip-desc').innerHTML = tips[pillar].d + ctaHtml;
};

document.getElementById('health-goals-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const clampGoal = (val, min, max, fallback) => {
        const num = parseFloat(String(val ?? '').replace(',', '.'));
        return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : fallback;
    };
    financeData.healthGoals = {
        margin: clampGoal(document.getElementById('health-goal-margin')?.value, 1, 90, 15),
        liquidity: clampGoal(document.getElementById('health-goal-liquidity')?.value, 0.5, 36, 3),
        debt: clampGoal(document.getElementById('health-goal-debt')?.value, 5, 55, 30),
        networth: clampGoal(document.getElementById('health-goal-networth')?.value, 1, 100, 10)
    };
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;
    updateDashboard();
    document.getElementById('widget-financial-health')?.click();

    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    toast.style.gap = '7px';
    toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg><span>Metas actualizadas</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2400);
});

// (#widget-savings-goals gestionado de forma unica en app.js via openSavingsSection)
document.getElementById('dashboard-budget-widget')?.addEventListener('click', () => { if (!isDashboardEditMode && attemptCloseModals()) { window.switchMainTab?.('budget'); } });
document.getElementById('btn-copy-liquidation')?.addEventListener('click', async () => {
    const showLiqToast = () => {
        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.style.gap = '7px';
        toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="m9 14 2 2 4-4"/></svg><span>Liquidación copiada al portapapeles</span>`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2400);
    };

    const txt = `Liquidación Estimada a Hoy:\n- Prima Prop.: ${document.getElementById('liq-prima')?.innerText}\n- Cesantías Prop.: ${document.getElementById('liq-cesantias')?.innerText}\n- Int. Cesantías: ${document.getElementById('liq-intereses')?.innerText}\n- Vacaciones Pend.: ${document.getElementById('liq-vacaciones')?.innerText}\n- TOTAL NETO: ${document.getElementById('liq-total')?.innerText}`;
    try {
        if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(txt);
            showLiqToast();
            return;
        }
    } catch (err) {}

    const tmp = document.createElement('textarea');
    tmp.value = txt;
    tmp.setAttribute('readonly', '');
    tmp.style.position = 'fixed';
    tmp.style.top = '0';
    tmp.style.left = '0';
    tmp.style.opacity = '0';
    document.body.appendChild(tmp);
    tmp.focus();
    tmp.select();
    tmp.setSelectionRange(0, tmp.value.length);
    try {
        document.execCommand('copy');
        showLiqToast();
    } catch (err) {
        window.openBentoCopyFallbackModal?.(txt);
    }
    document.body.removeChild(tmp);
});

// ==========================================
// MÓDULO 1: ANALÍTICA VISUAL (GRÁFICOS SVG Y COMPARATIVAS)
// ==========================================
const formatSvgAxisVal = (amount) => {
    if (localStorage.getItem('myFinancesPrivacyMode') === 'true') return amount < 0 ? '-****' : '****';
    const clean = round2(amount || 0);
    if (Math.abs(clean) < 1) return '$0';
    const sign = clean < 0 ? '-' : '';
    const abs = Math.abs(clean);
    if (abs >= 1000000) {
        const mVal = abs >= 10000000 ? (abs / 1000000).toFixed(1) : (abs / 1000000).toFixed(1);
        return `${sign}$${mVal.replace(/\.0$/, '').replace('.', ',')}M`;
    }
    if (abs >= 1000) {
        return `${sign}$${Math.round(abs / 1000)}k`;
    }
    return `${sign}$${Math.round(abs)}`;
};

const renderNetWorthChart = (baseDate, prevDate, prevSnap, currSnap) => {
    const chartContainer = document.getElementById('networth-chart-container');
    if (!chartContainer) return;

    const months = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
        const snap = i === 0 ? currSnap : computeBalancesUpTo(getMonthId(d));
        const visFA = snap.visibleFixedAssetsTotal !== undefined ? snap.visibleFixedAssetsTotal : snap.fixedAssetsTotal;
        months.push({
            label: getShortMonthLabel(d),
            assets: round2(snap.assetsTotal + (snap.cxcTotal || 0) + visFA + snap.pocketsTotal),
            liabilities: -snap.liabilitiesTotal,
            net: snap.netWorth
        });
    }

    const realMax = Math.max(...months.flatMap(m => [m.assets, m.liabilities, m.net, 0]));
    const realMin = Math.min(...months.flatMap(m => [m.assets, m.liabilities, m.net, 0]));
    const maxVal = realMax > 0 ? realMax : (realMin < 0 ? 0 : 1000);
    const minVal = realMin < 0 ? realMin : 0;
    const range = (maxVal - minVal) || 1;

    const W = 340, H = 135, padL = 52, padR = 12, padT = 14, padB = 22;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const getX = (idx) => padL + (idx / (months.length - 1)) * plotW;
    const getY = (val) => padT + ((maxVal - val) / range) * plotH;
    const zeroY = getY(0);
    const topLabelY = padT + 4;
    const botLabelY = H - padB;
    const showZeroTick = Math.abs((zeroY + 3) - topLabelY) >= 12 && Math.abs(botLabelY - (zeroY + 3)) >= 12;

    const buildSmoothPath = (pts) => {
        if (pts.length === 0) return '';
        let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
        for (let i = 0; i < pts.length - 1; i++) {
            const p0 = pts[i], p1 = pts[i + 1];
            const cx = ((p0.x + p1.x) / 2).toFixed(1);
            d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
        }
        return d;
    };

    const netPts = months.map((m, i) => ({ x: getX(i), y: getY(m.net) }));
    const assetsPts = months.map((m, i) => ({ x: getX(i), y: getY(m.assets) }));
    const liabPts = months.map((m, i) => ({ x: getX(i), y: getY(m.liabilities) }));
    const netCurve = buildSmoothPath(netPts);

    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Evolución del patrimonio neto en los últimos 6 meses" style="display:block; height:auto; font-variant-numeric:tabular-nums;">
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="var(--border-color)" stroke-dasharray="3,3"/>
        <line x1="${padL}" y1="${zeroY}" x2="${W - padR}" y2="${zeroY}" stroke="var(--border-color)" stroke-width="1"/>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="var(--border-color)" stroke-dasharray="3,3"/>
        <text x="${padL - 5}" y="${topLabelY}" text-anchor="end" font-size="9" fill="var(--text-muted)">${formatSvgAxisVal(maxVal)}</text>
        ${showZeroTick ? `<text x="${padL - 5}" y="${zeroY + 3}" text-anchor="end" font-size="9" fill="var(--text-muted)">$0</text>` : ''}
        <text x="${padL - 5}" y="${botLabelY}" text-anchor="end" font-size="9" fill="var(--text-muted)">${formatSvgAxisVal(minVal)}</text>
        <path d="${buildSmoothPath(assetsPts)}" fill="none" stroke="var(--sem-income)" stroke-width="1.6" stroke-opacity="0.8"/>
        <path d="${buildSmoothPath(liabPts)}" fill="none" stroke="var(--sem-danger)" stroke-width="1.6" stroke-opacity="0.8"/>
        <path d="${netCurve}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round"/>`;

    months.forEach((m, i) => {
        const x = getX(i);
        const isLast = i === months.length - 1;
        svg += `
            <circle cx="${x}" cy="${getY(m.net)}" r="${isLast ? 4.2 : 2.8}" fill="var(--accent)" stroke="var(--surface-card)" stroke-width="1.5"/>
            <text x="${x}" y="${H - 5}" text-anchor="middle" font-size="9.5" font-weight="${isLast ? '700' : '500'}" fill="${isLast ? 'var(--text-main)' : 'var(--text-muted)'}">${m.label}</text>
        `;
    });
    chartContainer.innerHTML = svg + `</svg>`;

    if (document.getElementById('nw-prev-col')) document.getElementById('nw-prev-col').innerText = getShortMonthLabel(prevDate);
    if (document.getElementById('nw-curr-col')) document.getElementById('nw-curr-col').innerText = getShortMonthLabel(baseDate);
    const nwBody = document.getElementById('nw-comp-body');
    if (nwBody) {
        const prevVisFA = prevSnap.visibleFixedAssetsTotal !== undefined ? prevSnap.visibleFixedAssetsTotal : prevSnap.fixedAssetsTotal;
        const currVisFA = currSnap.visibleFixedAssetsTotal !== undefined ? currSnap.visibleFixedAssetsTotal : currSnap.fixedAssetsTotal;
        const prevTotAssets = round2(prevSnap.assetsTotal + (prevSnap.cxcTotal || 0) + prevVisFA + prevSnap.pocketsTotal);
        const currTotAssets = round2(currSnap.assetsTotal + (currSnap.cxcTotal || 0) + currVisFA + currSnap.pocketsTotal);
        nwBody.innerHTML = `
            <tr><td><i class="dot" style="background:var(--sem-income);"></i>Activos</td><td class="privacy-sensitive">${formatMoneyHtml(prevTotAssets)}</td><td class="positive privacy-sensitive">${formatMoneyHtml(currTotAssets)}</td></tr>
            <tr><td><i class="dot" style="background:var(--sem-danger);"></i>Pasivos</td><td class="privacy-sensitive">${formatMoneyHtml(-prevSnap.liabilitiesTotal)}</td><td class="negative privacy-sensitive">${formatMoneyHtml(-currSnap.liabilitiesTotal)}</td></tr>
            <tr><td><i class="dot" style="background:var(--accent);"></i>Patrimonio</td><td class="privacy-sensitive">${formatMoneyHtml(prevSnap.netWorth)}</td><td class="privacy-sensitive">${formatMoneyHtml(currSnap.netWorth)}</td></tr>
        `;
    }
};

const renderDailySummary = () => {
    const chartContainer = document.getElementById('daily-chart-container');
    if (!chartContainer) return;

    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() - i);
        const dayStr = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(d) : d.toLocaleDateString('en-CA');
        let inc = 0, exp = 0, ref = 0;
        financeData.transactions.forEach(t => {
            if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || t.isAdjustment || t.type === 'transfer' || !isTxClosed(t)) return;
            if (typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t)) return;
            const effDate = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, currentDate) : new Date(t.id);
            const txDayStr = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(effDate) : effDate.toLocaleDateString('en-CA');
            if (txDayStr === dayStr) {
                if (t.type === 'income') {
                    if (typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t)) ref = round2(ref + round2(t.amount));
                    else inc = round2(inc + round2(t.amount));
                } else if (t.type === 'expense') {
                    exp = round2(exp + round2(t.amount));
                }
            }
        });
        const netDay = round2(inc + ref - exp);
        const visualExp = Math.max(0, round2(exp - ref));
        days.push({ label: d.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', ''), inc, exp: visualExp, net: netDay });
    }

    const maxVal = Math.max(...days.flatMap(d => [d.inc, d.exp]), 1000);
    const W = 340, H = 100, padL = 10, padR = 10, padT = 16, padB = 20, baseY = padT + (H - padT - padB);
    const colW = (W - padL - padR) / 7, barW = 12;

    const fmtDailyLabel = (val) => {
        if (typeof formatSvgAxisVal === 'function') return formatSvgAxisVal(val);
        if (localStorage.getItem('myFinancesPrivacyMode') === 'true') return '**';
        return formatCompact(val);
    };
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Resumen diario de ingresos y gastos en los últimos 7 días" style="display:block; height:auto; font-variant-numeric:tabular-nums;"><line x1="${padL}" y1="${baseY}" x2="${W - padR}" y2="${baseY}" stroke="var(--border-color)" stroke-width="1"/>`;
    days.forEach((d, i) => {
        const cx = padL + colW * i + colW / 2;
        const hInc = (d.inc / maxVal) * (H - padT - padB);
        const hExp = (d.exp / maxVal) * (H - padT - padB);
        if (d.inc > 0) svg += `<rect x="${cx - barW - 1}" y="${baseY - hInc}" width="${barW}" height="${Math.max(3, hInc)}" rx="3" fill="var(--sem-income)"/>`;
        if (d.exp > 0) {
            svg += `<rect x="${cx + 1}" y="${baseY - hExp}" width="${barW}" height="${Math.max(3, hExp)}" rx="3" fill="var(--sem-danger)"/>`;
            svg += `<text x="${cx}" y="${Math.max(10, baseY - Math.max(hInc, hExp) - 3)}" text-anchor="middle" font-size="8.5" fill="var(--text-muted)">${fmtDailyLabel(d.exp)}</text>`;
        }
        svg += `<text x="${cx}" y="${H - 4}" text-anchor="middle" font-size="9.5" fill="var(--text-muted)">${d.label}</text>`;
    });
    chartContainer.innerHTML = svg + `</svg>`;

    let sum30 = 0;
    const thirtyDaysStart = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate() - 29, 0, 0, 0, 0).getTime();
    const todayEnd = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate(), 23, 59, 59, 999).getTime();
    financeData.transactions.forEach(t => {
        if (!t.isDeleted && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && !t.isAdjustment && t.type !== 'transfer' && isTxClosed(t)) {
            const effMs = (typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, currentDate) : new Date(t.id)).getTime();
            if (effMs >= thirtyDaysStart && effMs <= todayEnd) {
                sum30 = round2(sum30 + (t.type === 'income' ? round2(t.amount) : -round2(t.amount)));
            }
        }
    });

    const avg7 = round2(days.reduce((s, d) => round2(s + d.net), 0) / 7);
    const avg30 = round2(sum30 / 30);
    const avg7El = document.getElementById('avg-7-days');
    const avg30El = document.getElementById('avg-30-days');
    if (avg7El) { avg7El.innerHTML = formatMoneyHtml(avg7); avg7El.className = `privacy-sensitive ${avg7 >= 0 ? 'positive' : 'negative'}`; }
    if (avg30El) { avg30El.innerHTML = formatMoneyHtml(avg30); avg30El.className = `privacy-sensitive ${avg30 >= 0 ? 'positive' : 'negative'}`; }
};

const applyUnassignedRefundToCatMap = (totalsMap, rawPool) => {
    const pool = round2(rawPool || 0);
    if (pool <= 0 || !totalsMap) return;
    const keys = Object.keys(totalsMap).filter(k => round2(totalsMap[k] || 0) > 0);
    if (keys.length === 0) return;
    const gross = round2(keys.reduce((s, k) => s + round2(totalsMap[k]), 0));
    if (pool >= gross) {
        keys.forEach(k => delete totalsMap[k]);
        return;
    }
    keys.sort((a, b) => totalsMap[a] - totalsMap[b]);
    let remPool = pool;
    keys.forEach((k, idx) => {
        const curVal = round2(totalsMap[k]);
        const share = (idx === keys.length - 1)
            ? remPool
            : Math.min(curVal, round2(pool * (curVal / gross)));
        remPool = Math.max(0, round2(remPool - share));
        const nextVal = Math.max(0, round2(curVal - share));
        if (nextVal <= 0) delete totalsMap[k];
        else totalsMap[k] = nextVal;
    });
};

const renderBudgetDonut = (viewMonthId, totalMonthlyExpense) => {
    const donutBox = document.getElementById('budget-donut-container');
    const legendList = document.getElementById('budget-legend-list');
    if (!donutBox || !legendList) return;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const totalsByCat = {};
    const refundsByCat = {};
    let unassignedRefund = 0;
    let donutSum = 0;
    const notExcludedStats = (t) => !(typeof isTxExcludedFromGlobalStats === 'function' && isTxExcludedFromGlobalStats(t));
    financeData.transactions
        .filter(t => !t.isDeleted && notExcludedStats(t) && !(t.isSharedTrip && t.paidBy === 'companion') && !t.isTripIsolated && !t.isCxcWriteOff && !String(t.account || '').startsWith('CxC_') && getTxMonthId(t) === viewMonthId && t.type === 'expense' && !t.isAdjustment && isTxClosed(t))
        .forEach(t => {
            const cat = cleanCatName(t.category || '') || 'Otros Gastos';
            const amt = round2(t.amount);
            totalsByCat[cat] = round2((totalsByCat[cat] || 0) + amt);
        });
    financeData.transactions
        .filter(t => !t.isDeleted && notExcludedStats(t) && !t.isTripIsolated && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === viewMonthId && t.type === 'income' && !t.isAdjustment && isTxClosed(t) && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t))
        .forEach(t => {
            const rAmt = round2(t.amount);
            if (rAmt <= 0) return;
            if (t.refundCategory) {
                const cat = cleanCatName(t.refundCategory) || 'Otros Gastos';
                refundsByCat[cat] = round2((refundsByCat[cat] || 0) + rAmt);
            } else {
                unassignedRefund = round2(unassignedRefund + rAmt);
            }
        });
    Object.keys(refundsByCat).forEach(cat => {
        const cur = round2(totalsByCat[cat] || 0);
        const ref = round2(refundsByCat[cat] || 0);
        if (ref >= cur) {
            unassignedRefund = round2(unassignedRefund + round2(ref - cur));
            delete totalsByCat[cat];
        } else {
            totalsByCat[cat] = round2(cur - ref);
        }
    });
    applyUnassignedRefundToCatMap(totalsByCat, unassignedRefund);
    donutSum = round2(Object.values(totalsByCat).reduce((s, v) => s + v, 0));

    const sorted = Object.entries(totalsByCat).sort((a, b) => b[1] - a[1]);
    const denom = donutSum > 0 ? donutSum : totalMonthlyExpense;

    if (sorted.length === 0 || denom <= 0) {
        donutBox.innerHTML = `<svg viewBox="0 0 100 100" width="100%" role="img" aria-label="Sin gastos registrados este mes" style="display:block; height:auto;"><circle cx="50" cy="50" r="36" fill="none" stroke="var(--border-color)" stroke-width="14"/><text x="50" y="53" text-anchor="middle" font-size="10" fill="var(--text-muted)">Sin gastos</text></svg>`;
        legendList.innerHTML = `<span style="color:var(--text-muted); font-size:0.7188rem;">Registra gastos este mes.</span>`;
        return;
    }

    const expenseCatalog = financeData.categories?.expense || [];
    const R = 36, C = 2 * Math.PI * R;
    let offset = 0;
    let svg = `<svg viewBox="0 0 100 100" width="100%" role="img" aria-label="Distribución de gastos por categoría" style="display:block; height:auto; transform: rotate(-90deg);">`;
    const legendParts = [];

    sorted.forEach(([catName, amt], idx) => {
        const pct = (amt / denom) * 100;
        const dash = (pct / 100) * C;
        const cleanRaw = cleanCatName(catName);
        const catObj = expenseCatalog.find(c => cleanCatName(c.name || '') === cleanRaw);
        const fallbackColor = categoryColors[idx % categoryColors.length];
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(catObj, catObj?.name || cleanRaw)
            : { solid: fallbackColor };
        const color = tokens.solid;

        svg += `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${escA(color)}" stroke-width="15" stroke-dasharray="${dash} ${C}" stroke-dashoffset="${-offset}"/>`;
        offset += dash;
        if (idx < 5) {
            legendParts.push(`<div class="donut-legend-item"><div class="donut-legend-left"><i class="dot" style="background:${escA(color)};"></i><span>${esc(cleanRaw)}</span></div><strong style="flex-shrink:0; font-variant-numeric:tabular-nums lining-nums;">${pct.toFixed(0)}%</strong></div>`);
        }
    });

    donutBox.innerHTML = svg + `</svg>`;
    legendList.innerHTML = legendParts.join('');
};

let analyticsHideZeroAccounts = false;
let analyticsBsFilter = 'all';

const renderAnalyticsBalanceSheet = (balances, netWorth, snap) => {
    const analyticsContainer = document.getElementById('analytics-widgets-container');
    if (!analyticsContainer) return;

    let cardEl = document.getElementById('analytics-balancesheet-card');
    if (!cardEl) {
        const siblingCard = analyticsContainer.querySelector('[data-analytics-id]');
        const baseClasses = siblingCard
            ? siblingCard.className.replace(/\bedit-mode\b/g, '').trim()
            : 'chart-card';
        cardEl = document.createElement('div');
        cardEl.id = 'analytics-balancesheet-card';
        cardEl.className = baseClasses;
        cardEl.setAttribute('data-analytics-id', 'analytics-balancesheet');
        analyticsContainer.appendChild(cardEl);
        applyWidgetOrder();
    }

    const [bsY, bsM] = getMonthId(viewDate).split('-').map(Number);
    const bsStartDay = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
    const prevPeriodProbe = new Date(bsY, bsM - 2, 1);
    const prevMonthId = `${prevPeriodProbe.getFullYear()}-${String(prevPeriodProbe.getMonth() + 1).padStart(2, '0')}`;
    const prevCloseDate = bsStartDay > 1
        ? new Date(bsY, bsM - 2, bsStartDay - 1)
        : new Date(bsY, bsM - 1, 0);
    const prevSnap = computeBalancesUpTo(prevMonthId);
    const prevBals = prevSnap.bals || {};

    const isViewingRealCurrMonth = getMonthId(viewDate) === getMonthId(currentDate);
    const currDisplayDate = isViewingRealCurrMonth
        ? currentDate
        : (bsStartDay > 1 ? new Date(bsY, bsM - 1, bsStartDay - 1) : new Date(bsY, bsM, 0));

    const fmtColDate = (d) => `${d.getDate()} ${d.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '')}. ${String(d.getFullYear()).slice(-2)}`;

    const snapVisFA = snap.visibleFixedAssetsTotal !== undefined ? snap.visibleFixedAssetsTotal : snap.fixedAssetsTotal;
    const prevVisFA = prevSnap.visibleFixedAssetsTotal !== undefined ? prevSnap.visibleFixedAssetsTotal : prevSnap.fixedAssetsTotal;
    const totalAssets = round2(snap.assetsTotal + (snap.cxcTotal || 0) + snapVisFA + snap.pocketsTotal);
    const prevTotalAssets = round2(prevSnap.assetsTotal + (prevSnap.cxcTotal || 0) + prevVisFA + prevSnap.pocketsTotal);
    const totalLiabilities = round2(snap.liabilitiesTotal);
    const prevTotalLiabilities = round2(prevSnap.liabilitiesTotal);
    const prevNetWorth = round2(prevSnap.netWorth);
    const netDiff = round2(netWorth - prevNetWorth);

    const solvencyPct = totalAssets > 0
        ? Math.max(0, 100 - Math.round((totalLiabilities / totalAssets) * 100))
        : (totalLiabilities > 0 ? 0 : 100);

    const totalVolume = round2(totalAssets + totalLiabilities);
    const posBarPct = totalVolume > 0 ? Math.round((totalAssets / totalVolume) * 100) : 50;
    const negBarPct = totalVolume > 0 ? Math.max(0, 100 - posBarPct) : 50;

    let hiddenCount = 0;

    const buildDeltaPill = (diff, isLiab = false) => {
        if (Math.abs(diff) < 0.01) {
            return `<span class="bs-delta-pill neutral">Sin cambio</span>`;
        }
        const isFavorable = isLiab ? diff < 0 : diff > 0;
        const pillCls = isFavorable ? 'good' : 'bad';
        const netImpact = isLiab ? -diff : diff;
        const signStr = netImpact > 0 ? '+' : '−';
        return `<span class="bs-delta-pill ${pillCls} privacy-sensitive">${signStr}${formatMoney(Math.abs(netImpact))}</span>`;
    };

    const buildCompareRowHtml = ({ nameText, iconHtml, iconColor, starTag = '', prevRaw, currRaw, isLiab = false, shareTotal = 0, clickAttr = '' }) => {
        const prevVal = round2(prevRaw || 0);
        const currVal = round2(currRaw || 0);
        const diff = round2(currVal - prevVal);

        const prevDisplay = isLiab && prevVal > 0 ? -prevVal : prevVal;
        const currDisplay = isLiab && currVal > 0 ? -currVal : currVal;
        const mainColor = isLiab ? 'var(--sem-danger)' : 'var(--sem-income)';

        const sharePct = shareTotal > 0 && currVal > 0 ? Math.round((currVal / shareTotal) * 100) : 0;
        const shareHtml = sharePct > 0 ? `<span class="bs-share-inline">· ${sharePct}%</span>` : '';

        return `
            <div class="bs-row-compare" ${clickAttr}>
                <div class="bs-row-top">
                    <div class="bs-cell-name">
                        <span class="bs-inline-icon" style="color:${iconColor};">${iconHtml}</span>
                        <span class="bs-cell-name-text">${nameText}${starTag}</span>
                        ${shareHtml}
                    </div>
                    ${buildDeltaPill(diff, isLiab)}
                </div>
                <div class="bs-row-bottom">
                    <span class="bs-cell-prev privacy-sensitive">${formatMoneyHtml(prevDisplay)}</span>
                    <span class="bs-cell-arrow-sep">→</span>
                    <span class="bs-cell-curr-main privacy-sensitive" style="color:${mainColor};">
                        <span>${formatMoneyHtml(currDisplay)}</span>
                    </span>
                </div>
            </div>
        `;
    };

    const assets = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_')));
    const cxcAccounts = financeData.customAccounts.filter(a => a.id.startsWith('CxC_'));
    const cards = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'credit_card'));
    const debts = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'debt' && (round2(balances[a.id] || 0) > 0 || round2(prevBals[a.id] || 0) > 0)));

    const escBs = window.escapeHtml || ((s) => String(s ?? ''));
    const escBsA = window.escapeAttr || escBs;
    const rawAssetItems = [];
    assets.forEach(acc => {
        const bal = round2(balances[acc.id] || 0);
        const pBal = round2(prevBals[acc.id] || 0);
        const isZero = Math.abs(bal) < 0.01 && Math.abs(pBal) < 0.01;
        if (analyticsHideZeroAccounts && isZero) { hiddenCount++; return; }
        if (analyticsBsFilter === 'changed' && Math.abs(bal - pBal) < 0.01) return;
        rawAssetItems.push({
            nameText: escBs(stripLeadingEmoji(acc.name)),
            iconHtml: getAccountIcon(acc.category),
            iconColor: 'var(--accent)',
            starTag: acc.isDefault ? ' ★' : '',
            prevRaw: pBal,
            currRaw: bal,
            clickAttr: `data-bs-acc-id="${escBsA(acc.id)}"`
        });
    });

    const cxcCurrTotal = round2(cxcAccounts.reduce((sum, a) => sum + Math.max(0, round2(balances[a.id] || 0)), 0));
    const cxcPrevTotal = round2(cxcAccounts.reduce((sum, a) => sum + Math.max(0, round2(prevBals[a.id] || 0)), 0));
    if ((cxcCurrTotal > 0 || cxcPrevTotal > 0) && (analyticsBsFilter !== 'changed' || Math.abs(cxcCurrTotal - cxcPrevTotal) >= 0.01)) {
        rawAssetItems.push({
            nameText: 'Deudas a Favor',
            iconHtml: renderIcon('users', 15),
            iconColor: 'var(--positive)',
            prevRaw: cxcPrevTotal,
            currRaw: cxcCurrTotal,
            clickAttr: `data-bs-special="receivables"`
        });
    }

    if ((snap.pocketsTotal > 0 || prevSnap.pocketsTotal > 0) && (analyticsBsFilter !== 'changed' || Math.abs(snap.pocketsTotal - prevSnap.pocketsTotal) >= 0.01)) {
        rawAssetItems.push({
            nameText: 'Bolsillos de Ahorro',
            iconHtml: renderIcon('piggy', 15),
            iconColor: 'var(--positive)',
            prevRaw: prevSnap.pocketsTotal,
            currRaw: snap.pocketsTotal,
            clickAttr: `data-bs-special="pockets"`
        });
    }

    if ((snap.visibleFixedAssetsTotal > 0 || prevSnap.visibleFixedAssetsTotal > 0) && (analyticsBsFilter !== 'changed' || Math.abs(snap.visibleFixedAssetsTotal - prevSnap.visibleFixedAssetsTotal) >= 0.01)) {
        rawAssetItems.push({
            nameText: 'Activos Fijos',
            iconHtml: renderIcon('diamond', 15),
            iconColor: 'var(--accent)',
            prevRaw: prevSnap.visibleFixedAssetsTotal,
            currRaw: snap.visibleFixedAssetsTotal,
            clickAttr: `data-bs-special="assets"`
        });
    }

    const visibleAssetsShareBase = round2(rawAssetItems.reduce((s, it) => s + Math.max(0, it.currRaw), 0));
    const excludedAssetsDiff = round2(totalAssets - visibleAssetsShareBase);

    const assetsRowsHtml = rawAssetItems.length > 0
        ? rawAssetItems.map(it => buildCompareRowHtml({ ...it, isLiab: false, shareTotal: visibleAssetsShareBase })).join('')
        : `<div style="padding:10px 2px;"><small style="color:var(--text-muted); font-size:0.6875rem;">${analyticsBsFilter === 'changed' ? 'Sin cambios en activos este periodo.' : 'Sin activos con saldo en este periodo.'}</small></div>`;

    const excludedNoteHtml = (analyticsBsFilter === 'all' && excludedAssetsDiff >= 1)
        ? `<div data-bs-special="assets" style="padding:8px 2px 9px 2px; font-size:0.6562rem; color:var(--text-muted); display:flex; justify-content:space-between; align-items:center; border-top:1px dashed rgba(148,163,184,0.2); cursor:pointer;"><span>Activos fijos no listados ›</span><b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(excludedAssetsDiff)}</b></div>`
        : '';

    const allLiabilitiesList = [...cards, ...debts];
    const rawLiabItems = [];
    allLiabilitiesList.forEach(acc => {
        const bal = round2(balances[acc.id] || 0);
        const pBal = round2(prevBals[acc.id] || 0);
        const isZero = Math.abs(bal) < 0.01 && Math.abs(pBal) < 0.01;
        if (analyticsHideZeroAccounts && isZero) { hiddenCount++; return; }
        if (analyticsBsFilter === 'changed' && Math.abs(bal - pBal) < 0.01) return;
        rawLiabItems.push({
            nameText: escBs(stripLeadingEmoji(acc.name)),
            iconHtml: getAccountIcon(acc.category),
            iconColor: 'var(--accent)',
            starTag: acc.isDefault ? ' ★' : '',
            prevRaw: pBal,
            currRaw: bal,
            clickAttr: `data-bs-acc-id="${escBsA(acc.id)}"`
        });
    });

    const liabRowsHtml = rawLiabItems.length > 0
        ? rawLiabItems.map(it => buildCompareRowHtml({ ...it, isLiab: true, shareTotal: totalLiabilities })).join('')
        : `<div style="padding:10px 2px;"><small style="color:var(--text-muted); font-size:0.6875rem;">${analyticsBsFilter === 'changed' ? 'Sin cambios en pasivos este periodo.' : 'Sin pasivos con saldo en este periodo.'}</small></div>`;

    const showAssetsSection = analyticsBsFilter !== 'liabilities';
    const showLiabSection = analyticsBsFilter !== 'assets' && (allLiabilitiesList.length > 0 || totalLiabilities > 0 || prevTotalLiabilities > 0);

    const netColor = netWorth >= 0 ? 'var(--positive)' : 'var(--negative)';
    const zeroBtnLabel = analyticsHideZeroAccounts
        ? `${renderIcon('eye', 12)} ${hiddenCount > 0 ? `+${hiddenCount}` : 'Ver $0'}`
        : `${renderIcon('eye-off', 12)} Ocultar $0`;

    const assetsDiff = round2(totalAssets - prevTotalAssets);
    const liabDiff = round2(totalLiabilities - prevTotalLiabilities);

    const filterPills = [
        { id: 'all', label: 'Todos' },
        { id: 'changed', label: 'Con cambios' },
        { id: 'assets', label: 'Activos' },
        { id: 'liabilities', label: 'Pasivos' }
    ];

    cardEl.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">
            <div>
                <h4 style="margin:0; font-size:0.9375rem; font-weight:800; color:var(--text-main);">Hoja de Balance</h4>
                <small style="font-size:0.6562rem; color:var(--text-muted); font-weight:600;">Cierre anterior vs. corte actual</small>
            </div>
            <button type="button" id="toggle-analytics-zero-btn" class="btn-sm btn-secondary ${analyticsHideZeroAccounts ? 'active' : ''}" style="border-radius:12px; font-size:0.6562rem; font-weight:700; padding:4px 9px; height:26px; display:inline-flex; align-items:center; gap:4px; flex-shrink:0;">
                ${zeroBtnLabel}
            </button>
        </div>

        <div class="bs-hero-box">
            <div class="bs-hero-top">
                <div>
                    <span class="hero-kicker" style="margin-bottom:3px;">Patrimonio Neto Actual</span>
                    <div class="bs-hero-amount privacy-sensitive" style="color:var(--hero-ink);">${formatMoneyHtml(netWorth)}</div>
                </div>
                ${buildDeltaPill(netDiff, false)}
            </div>
            <div class="bs-hero-meta-row">
                <span>Cierre ${fmtColDate(prevCloseDate)}: <b class="privacy-sensitive">${formatMoney(prevNetWorth)}</b></span>
                <span>Solvencia: <b>${solvencyPct}%</b></span>
            </div>
            <div class="bs-ratio-track" title="Proporción Activos vs. Pasivos">
                <div class="bs-ratio-seg-pos" style="width:${posBarPct}%;"></div>
                <div class="bs-ratio-seg-neg" style="width:${negBarPct}%;"></div>
            </div>
            <div class="sim-hero-legend">
                <span><i class="sim-legend-dot" style="background:var(--hero-accent, #00C49F);"></i>Activos ${posBarPct}%</span>
                <span><i class="sim-legend-dot" style="background:var(--sem-danger);"></i>Pasivos ${negBarPct}%</span>
            </div>
        </div>

        <div class="bs-filter-strip">
            ${filterPills.map(fp => `<button type="button" class="pill-btn ${analyticsBsFilter === fp.id ? 'active' : ''}" data-bs-filter="${fp.id}">${fp.label}</button>`).join('')}
        </div>

        <div class="bs-timeline-bar">
            <span>Cierre: ${fmtColDate(prevCloseDate)}</span>
            <span>Corte: ${fmtColDate(currDisplayDate)}</span>
        </div>

        ${showAssetsSection ? `
            <div class="bs-section-card">
                <div class="bs-section-head">
                    <div class="bs-section-head-top">
                        <span class="bs-section-title" style="color:var(--positive);">Activos</span>
                        ${buildDeltaPill(assetsDiff, false)}
                    </div>
                    <div class="bs-section-head-bottom">
                        <span class="bs-cell-prev privacy-sensitive">${formatMoneyHtml(prevTotalAssets)}</span>
                        <span class="bs-cell-arrow-sep">→</span>
                        <span class="bs-cell-curr-main privacy-sensitive" style="color:var(--positive); font-size:0.8438rem;">
                            <span>${formatMoneyHtml(totalAssets)}</span>
                            ${Math.abs(assetsDiff) >= 0.01 ? `<span style="color:${assetsDiff > 0 ? 'var(--positive)' : 'var(--negative)'}; font-size:0.7188rem; font-weight:900;">${assetsDiff > 0 ? '↑' : '↓'}</span>` : ''}
                        </span>
                    </div>
                </div>
                <div>${assetsRowsHtml}</div>
                ${excludedNoteHtml}
            </div>
        ` : ''}

        ${showLiabSection ? `
            <div class="bs-section-card">
                <div class="bs-section-head">
                    <div class="bs-section-head-top">
                        <span class="bs-section-title" style="color:var(--negative);">Pasivos</span>
                        ${buildDeltaPill(liabDiff, true)}
                    </div>
                    <div class="bs-section-head-bottom">
                        <span class="bs-cell-prev privacy-sensitive">${formatMoneyHtml(prevTotalLiabilities > 0 ? -prevTotalLiabilities : 0)}</span>
                        <span class="bs-cell-arrow-sep">→</span>
                        <span class="bs-cell-curr-main privacy-sensitive" style="color:var(--negative); font-size:0.8438rem;">
                            <span>${formatMoneyHtml(totalLiabilities > 0 ? -totalLiabilities : 0)}</span>
                            ${Math.abs(liabDiff) >= 0.01 ? `<span style="color:${liabDiff < 0 ? 'var(--positive)' : 'var(--negative)'}; font-size:0.7188rem; font-weight:900;">${liabDiff > 0 ? '↑' : '↓'}</span>` : ''}
                        </span>
                    </div>
                </div>
                <div>${liabRowsHtml}</div>
            </div>
        ` : ''}
    `;

    cardEl.querySelector('#toggle-analytics-zero-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        analyticsHideZeroAccounts = !analyticsHideZeroAccounts;
        renderAnalyticsBalanceSheet(currentBalances, netWorth, snap);
    });

    cardEl.querySelectorAll('[data-bs-filter]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            analyticsBsFilter = btn.getAttribute('data-bs-filter') || 'all';
            renderAnalyticsBalanceSheet(currentBalances, netWorth, snap);
        });
    });

    cardEl.querySelectorAll('[data-bs-acc-id]').forEach(row => {
        row.addEventListener('click', () => {
            const accId = row.getAttribute('data-bs-acc-id');
            if (accId && attemptCloseModals()) openAccountDetail(accId, 'analytics');
        });
    });

    cardEl.querySelectorAll('[data-bs-special]').forEach(row => {
        row.addEventListener('click', () => {
            const target = row.getAttribute('data-bs-special');
            if (!attemptCloseModals()) return;
            if (target === 'receivables') openReceivablesModal();
            else if (target === 'pockets') { document.getElementById('pockets-modal')?.classList.remove('hidden'); renderPocketsView(); }
            else if (target === 'assets') { document.getElementById('assets-modal')?.classList.remove('hidden'); renderAssetsBreakdown(); }
        });
    });
};

let analyticsTagsScope = 'all';

window.renderAnalyticsTagsCard = () => {
    const container = document.getElementById('analytics-tags-list');
    const scopeBtn = document.getElementById('toggle-analytics-tags-scope');
    if (!container) return;

    if (scopeBtn) {
        scopeBtn.innerText = analyticsTagsScope === 'all' ? 'Histórico Total' : 'Mes Actual';
    }

    const activeMonthId = getMonthId(viewDate);
            const tagStats = {};
            const isClosedFn = typeof isTxClosed === 'function' ? isTxClosed : ((x) => x.status !== 'pending');
            financeData.transactions.forEach(t => {
                if (!t || t.isDeleted || t.isAdjustment || !isClosedFn(t) || (t.isSharedTrip && t.paidBy === 'companion') || !Array.isArray(t.tags) || t.tags.length === 0) return;
                if (t.type === 'income' && ((typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) || String(t.account || '').startsWith('CxC_'))) return;
                if (t.type === 'expense' && (t.isCxcWriteOff || String(t.account || '').startsWith('CxC_'))) return;
                const effMId = (t.type === 'income' && !t.isRefund && typeof getTxBudgetMonthId === 'function')
                    ? getTxBudgetMonthId(t)
                    : getTxMonthId(t);
                if (analyticsTagsScope === 'month' && effMId !== activeMonthId) return;

                const amt = round2(t.amount || 0);
                const isRef = t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t);
                const realizedTrInc = t.type === 'transfer' ? round2(t.realizedIncomeAmt || 0) : 0;
                t.tags.forEach(rawTag => {
                    const tg = String(rawTag).toLowerCase().trim();
                    if (!tg) return;
                    if (!tagStats[tg]) tagStats[tg] = { tag: tg, inc: 0, rawExp: 0, ref: 0, exp: 0, count: 0 };
                    tagStats[tg].count++;
                    if (isRef) tagStats[tg].ref = round2(tagStats[tg].ref + amt);
                    else if (t.type === 'income') tagStats[tg].inc = round2(tagStats[tg].inc + amt);
                    else if (t.type === 'expense') tagStats[tg].rawExp = round2(tagStats[tg].rawExp + amt);
                    else if (realizedTrInc > 0) tagStats[tg].inc = round2(tagStats[tg].inc + realizedTrInc);
                });
            });

            const list = Object.values(tagStats).map(item => {
                item.exp = Math.max(0, round2(item.rawExp - item.ref));
                return item;
            }).sort((a, b) => (b.count - a.count) || ((b.exp + b.inc + b.ref) - (a.exp + a.inc + a.ref)));
if (list.length === 0) {
    const emptyMsg = analyticsTagsScope === 'month'
        ? 'No hay movimientos etiquetados en este mes. Toca <b>Mes Actual</b> para ver el histórico.'
        : 'Aún no tienes movimientos etiquetados. Escribe <b>#vacaciones</b> o <b>#proyecto</b> en el campo Etiquetas al guardar.';
    container.innerHTML = `<span style="color:var(--text-muted); font-size:0.7188rem; line-height:1.4;">${emptyMsg}</span>`;
    return;
}

const esc = window.escapeHtml || ((s) => String(s ?? ''));
const escA = window.escapeAttr || esc;
const buildTagRowHtml = (item) => {
                let rightHtml = '';
                if (item.inc === 0 && item.rawExp === 0 && item.ref > 0) {
                    rightHtml = `<strong class="positive privacy-sensitive" style="font-size:0.8125rem;">Reemb. ${formatMoney(item.ref)}</strong>`;
                } else if (item.inc > 0 && item.exp > 0) {
                    rightHtml = `<span class="positive privacy-sensitive" style="font-size:0.7188rem; font-weight:700;">+${formatCompact(item.inc)}</span> <span style="color:var(--text-muted);">/</span> <span class="negative privacy-sensitive" style="font-size:0.7188rem; font-weight:700;">-${formatCompact(item.exp)}</span>`;
                } else if (item.inc > 0) {
                    rightHtml = `<strong class="positive privacy-sensitive" style="font-size:0.8125rem;">+${formatMoney(item.inc)}</strong>`;
                } else {
                    rightHtml = `<strong class="negative privacy-sensitive" style="font-size:0.8125rem;">${item.exp > 0 ? '-' : ''}${formatMoney(item.exp)}</strong>`;
                }
    return `
        <div class="bs-row" style="padding:8px 6px;" data-lumen-cmd="filterByTxTag" data-lumen-args="${escA(JSON.stringify([item.tag]))}" data-lumen-close="1">
            <div style="min-width:0;">
                <span style="color:var(--accent); font-weight:800; font-size:0.8125rem;">#${esc(item.tag)}</span>
                <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">${item.count} movimiento${item.count !== 1 ? 's' : ''}</small>
            </div>
            <div style="text-align:right; flex-shrink:0;">${rightHtml}</div>
        </div>
    `;
};

const topTags = list.slice(0, 3);
const extraTags = list.slice(3);
const extraHtml = extraTags.length > 0 ? `
    <details class="analytics-tags-more">
        <summary class="analytics-tags-more-sum">
            <span>Ver ${extraTags.length} etiqueta${extraTags.length === 1 ? '' : 's'} más</span>
            <span class="analytics-tags-more-chev" aria-hidden="true">▾</span>
        </summary>
        <div class="analytics-tags-more-body">
            ${extraTags.map(buildTagRowHtml).join('')}
        </div>
    </details>
` : '';

container.innerHTML = topTags.map(buildTagRowHtml).join('') + extraHtml;
};

document.getElementById('toggle-analytics-tags-scope')?.addEventListener('click', (e) => {
    e.stopPropagation();
    analyticsTagsScope = analyticsTagsScope === 'all' ? 'month' : 'all';
    renderAnalyticsTagsCard();
});

let antExpenseThresholdPref = 35000;

let antLeakPeriodPref = null;

const renderAnalyticsAntExpensesCard = () => {
    const analyticsContainer = document.getElementById('analytics-widgets-container');
    if (!analyticsContainer) return;

    let cardEl = document.getElementById('analytics-ant-card');
    if (!cardEl) {
        const siblingCard = analyticsContainer.querySelector('[data-analytics-id]');
        const baseClasses = siblingCard
            ? siblingCard.className.replace(/\bedit-mode\b/g, '').trim()
            : 'chart-card';
        cardEl = document.createElement('div');
        cardEl.id = 'analytics-ant-card';
        cardEl.className = baseClasses;
        cardEl.setAttribute('data-analytics-id', 'analytics-ant');
        analyticsContainer.appendChild(cardEl);
        applyWidgetOrder();
    }

    const viewMonthId = getMonthId(viewDate);
    const data = typeof evaluateExpenseLeaks90d === 'function'
        ? evaluateExpenseLeaks90d({ monthId: viewMonthId, refDate: currentDate, smallTxThreshold: antExpenseThresholdPref })
        : null;
    if (!data || data.status === 'locked') return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const activeMode = antLeakPeriodPref || data.recommendedMode || 'month';
    const snap = activeMode === '90d' ? data.avg90d : data.month;
    const is90d = activeMode === '90d';
    const unitSuffix = is90d ? '/mes' : '';

    const breakdownHtml = snap.items.length > 0
        ? snap.items.map((it, idx) => `
            <div style="padding:7px 0; ${idx > 0 ? 'border-top:1px dashed var(--border-color);' : ''} display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                <div style="min-width:0;">
                    <div style="display:flex; align-items:center; gap:5px; flex-wrap:wrap;">
                        <strong style="font-size:0.75rem; color:var(--text-main);">${esc(it.title)}</strong>
                        ${it.badge ? `<span class="widget-badge good" style="font-size:0.5625rem; padding:1px 6px;">${esc(it.badge)}</span>` : ''}
                    </div>
                    <small style="display:block; font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">${esc(it.subtitle)}</small>
                </div>
                <strong class="negative" style="font-size:0.75rem; white-space:nowrap; flex-shrink:0;">${formatMoney(it.amount)}${unitSuffix}</strong>
            </div>
        `).join('')
        : `<small style="display:block; color:var(--text-muted); font-size:0.7188rem; padding:4px 0;">No se detectaron cuotas de manejo, 4x1000 ni compras pequeñas ${is90d ? 'en los últimos 90 días' : 'en este mes'}.</small>`;

    const topAntHtml = snap.topAntItems.length > 0 ? `
        <div style="margin-top:8px; padding:8px 10px; border-radius:11px; background:var(--hover-bg);">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px;">
                <span style="font-size:0.625rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.3px;">Principales gastos hormiga</span>
                <small style="font-size:0.625rem; color:var(--text-muted);">${is90d ? 'Total últimos 90 días' : 'Este mes'}</small>
            </div>
            ${snap.topAntItems.map((it, idx) => `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:4px 0; ${idx > 0 ? 'border-top:1px dashed var(--border-color);' : ''} font-size:0.7188rem;">
                    <span style="min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; padding-right:8px;">
                        <b style="color:var(--text-main);">${esc(it.label)}</b> <small style="color:var(--text-muted);">(${it.count === 1 ? '1 vez' : `${it.count} veces`})</small>
                    </span>
                    <strong style="color:var(--text-main); flex-shrink:0;">${formatMoney(it.total)}</strong>
                </div>
            `).join('')}
        </div>
    ` : '';

    const avoidableBannerHtml = snap.avoidableBankTotal > 0 ? `
        <div style="margin-top:9px; padding:9px 11px; border-radius:12px; background:rgba(16, 185, 129, 0.08); border:1px solid rgba(16, 185, 129, 0.25); display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <div style="min-width:0; font-size:0.6875rem; line-height:1.4;">
                <strong style="color:var(--positive); display:block;">Ahorro sin cambiar hábitos: ${formatMoney(snap.avoidableBankTotal)}/mes</strong>
                <span style="color:var(--text-muted);">Eliminando ${esc(snap.avoidableLabels.join(' y '))} conservas <b>${formatMoney(snap.avoidableBankAnnual)}</b> al año${snap.debtImpact ? ` (o ahorras <b>${formatMoney(snap.debtImpact.extraInterestSaved)}</b> extra en tus deudas)` : ''}.</span>
            </div>
            ${snap.debtImpact ? `<button type="button" id="btn-inject-leaks-to-debt" data-inject-extra="${snap.avoidableBankTotal}" class="btn-confirm-pending" style="margin-top:0; flex-shrink:0; white-space:nowrap;">Simular</button>` : ''}
        </div>
    ` : '';

    const hikesHtml = data.relevantSubHikes.length > 0 ? `
        <div style="margin-top:9px; padding:9px 11px; border-radius:12px; background:rgba(245, 158, 11, 0.09); border:1px solid rgba(245, 158, 11, 0.28);">
            <strong style="display:block; font-size:0.6875rem; color:#d97706; margin-bottom:4px;">Pagos recurrentes que subieron (≥ 10%)</strong>
            ${data.relevantSubHikes.map(h => `
                <div style="display:flex; justify-content:space-between; font-size:0.6875rem; color:var(--text-main); margin-top:2px; gap:8px;">
                    <span style="min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">• ${esc(h.name)}</span>
                    <b class="negative" style="white-space:nowrap; flex-shrink:0;">+${formatMoney(h.delta)} (+${Math.round(h.pctIncrease)}%)</b>
                </div>
            `).join('')}
        </div>
    ` : '';

    cardEl.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:9px;">
            <div style="min-width:0;">
                <h4 style="margin:0; font-size:0.9375rem; font-weight:800; color:var(--text-main);">Fugas y Gastos Hormiga</h4>
                <small style="font-size:0.6562rem; color:var(--text-muted); font-weight:600;">Manejo, 4x1000 y compras ≤ ${formatCompact(data.threshold)}</small>
            </div>
            <select id="ant-threshold-select" data-bento-compact="1" aria-label="Tope de Gastos Hormiga">
                <option value="20000" ${antExpenseThresholdPref === 20000 ? 'selected' : ''}>≤ $ 20k</option>
                <option value="35000" ${antExpenseThresholdPref === 35000 ? 'selected' : ''}>≤ $ 35k</option>
                <option value="50000" ${antExpenseThresholdPref === 50000 ? 'selected' : ''}>≤ $ 50k</option>
            </select>
        </div>

        <div class="segmented-control" id="ant-period-segmented" style="grid-template-columns:1fr 1fr; margin-bottom:10px;">
            <button type="button" class="segmented-btn ${!is90d ? 'active' : ''}" data-ant-period="month" style="font-size:0.6875rem;">
                <span>Este mes</span>
            </button>
            <button type="button" class="segmented-btn ${is90d ? 'active' : ''}" data-ant-period="90d" style="font-size:0.6875rem;">
                <span>Prom. 90 días</span>
            </button>
        </div>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-bottom:10px;">
            <div style="background:var(--hover-bg); padding:10px 12px; border-radius:12px;">
                <small style="font-size:0.625rem; color:var(--text-muted); font-weight:700; display:block;">${is90d ? 'Promedio mensual' : 'Total este mes'}</small>
                <strong class="negative" style="font-size:0.9062rem;">${formatMoneyHtml(snap.totalMonthly)}</strong>
            </div>
            <div style="background:var(--hover-bg); padding:10px 12px; border-radius:12px;">
                <small style="font-size:0.625rem; color:var(--text-muted); font-weight:700; display:block;">Proyección anual (×12)</small>
                <strong style="font-size:0.9062rem; color:#d97706;">${formatMoneyHtml(snap.annualProjection)}</strong>
            </div>
        </div>

        <div>${breakdownHtml}</div>
        ${topAntHtml}
        ${avoidableBannerHtml}
        ${hikesHtml}
    `;

    cardEl.querySelector('#ant-threshold-select')?.addEventListener('change', (e) => {
        antExpenseThresholdPref = parseInt(e.target.value, 10) || 35000;
        renderAnalyticsAntExpensesCard();
    });

    cardEl.querySelector('#ant-period-segmented')?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-ant-period]');
        if (!btn) return;
        const nextMode = btn.getAttribute('data-ant-period');
        if (nextMode === 'month' || nextMode === '90d') {
            antLeakPeriodPref = nextMode;
            renderAnalyticsAntExpensesCard();
        }
    });

    cardEl.querySelector('#btn-inject-leaks-to-debt')?.addEventListener('click', (e) => {
        const amt = parseFloat(e.currentTarget.getAttribute('data-inject-extra')) || 0;
        if (amt <= 0) return;
        const extraInput = document.getElementById('planner-extra-monthly');
        if (extraInput) extraInput.value = formatNumberInput(Math.round(amt));
        document.getElementById('debt-planner-modal')?.classList.remove('hidden');
        if (typeof renderDebtPlanner === 'function') renderDebtPlanner();
    });
};

// ==========================================
// MÓDULO 2: CONTROL ANUAL MATRICIAL (12M)
// ==========================================
const renderAnnualControlTable = () => {
    const container = document.getElementById('annual-control-view');
    if (!container) return;

    if (document.getElementById('annual-year-title')) {
        document.getElementById('annual-year-title').innerText = annualViewYear;
    }

    const shortMonths = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const { incPtto, incReal, expPtto, expReal, incRows, expRows } = computeAnnualControlMatrix(annualViewYear);
    const escAnn = window.escapeHtml || ((s) => String(s ?? ''));
    const escAnnA = window.escapeAttr || escAnn;

    const fmtAnnual = (val) => {
        if (isPrivacyMode) return val < 0 ? '-****' : '****';
        if (financeData.useCompactNumbers && Math.abs(val) >= 1000) return formatCompact(val);
        const isNeg = val < 0;
        const absVal = Math.round(Math.abs(val));
        const numStr = absVal.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
        return (isNeg ? '-$' : '$') + numStr;
    };

    const parts = [];

    if (annualViewTab === 'summary') {
        let totIncP = 0, totIncR = 0, totExpP = 0, totExpR = 0;
        for (let i = 0; i < 12; i++) {
            totIncP = round2(totIncP + incPtto[i]);
            totIncR = round2(totIncR + incReal[i]);
            totExpP = round2(totExpP + expPtto[i]);
            totExpR = round2(totExpR + expReal[i]);
        }
        const totNetP = round2(totIncP - totExpP);
        const totNetR = round2(totIncR - totExpR);

        parts.push(`
            <section class="lumen-hero-card" aria-label="Balance total anual ${escAnnA(annualViewYear)}">
                <span class="hero-kicker">Flujo neto · Año ${escAnn(annualViewYear)}</span>
                <strong class="hero-amount privacy-sensitive" style="color:${totNetR < 0 ? 'var(--sem-danger)' : 'var(--hero-ink)'};">${fmtAnnual(totNetR)}</strong>
                <div class="annual-hero-grid">
                    <div class="annual-hero-cell">
                        <small>Ingresos</small>
                        <strong class="privacy-sensitive" style="color:var(--sem-income);">${fmtAnnual(totIncR)}</strong>
                        <span class="privacy-sensitive">Ptto: ${fmtAnnual(totIncP)}</span>
                    </div>
                    <div class="annual-hero-cell">
                        <small>Egresos</small>
                        <strong class="privacy-sensitive" style="color:var(--sem-danger);">${fmtAnnual(totExpR)}</strong>
                        <span class="privacy-sensitive">Ptto: ${fmtAnnual(totExpP)}</span>
                    </div>
                    <div class="annual-hero-cell">
                        <small>Neto ptto.</small>
                        <strong class="privacy-sensitive">${fmtAnnual(totNetP)}</strong>
                        <span>12 meses</span>
                    </div>
                </div>
            </section>

            <div class="annual-grid-head">
                <div>Mes</div>
                <div style="text-align:right;">Ptto</div>
                <div style="text-align:right;">Real</div>
                <div style="text-align:right;">Dif.</div>
            </div>
        `);

        for (let i = 0; i < 12; i++) {
            const netR = round2(incReal[i] - expReal[i]);
            const netP = round2(incPtto[i] - expPtto[i]);
            const diffInc = round2(incReal[i] - incPtto[i]);
            const diffExp = round2(expReal[i] - expPtto[i]);
            const diffNet = round2(netR - netP);
            const currM = currentDate.getMonth();
            const currY = currentDate.getFullYear();
            const isFutureAndEmpty = annualViewYear >= currY && (annualViewYear > currY || i > currM) && incPtto[i] === 0 && expPtto[i] === 0 && incReal[i] === 0 && expReal[i] === 0;

            if (!isFutureAndEmpty) {
                parts.push(`
                    <article class="annual-month-card">
                        <h4>${shortMonths[i]} ${escAnn(annualViewYear)}</h4>
                        <div class="annual-grid-row">
                            <span style="color:var(--text-muted); font-weight:600;">Ingresos</span>
                            <span class="privacy-sensitive" style="color:var(--text-muted);">${fmtAnnual(incPtto[i])}</span>
                            <strong class="positive privacy-sensitive">${fmtAnnual(incReal[i])}</strong>
                            <span class="privacy-sensitive ${diffInc >= 0 ? 'positive' : 'negative'}" style="font-weight:700;">${diffInc >= 0 ? '+' : ''}${fmtAnnual(diffInc)}</span>
                        </div>
                        <div class="annual-grid-row">
                            <span style="color:var(--text-muted); font-weight:600;">Egresos</span>
                            <span class="privacy-sensitive" style="color:var(--text-muted);">${fmtAnnual(expPtto[i])}</span>
                            <strong class="negative privacy-sensitive">${fmtAnnual(expReal[i])}</strong>
                            <span class="privacy-sensitive ${diffExp <= 0 ? 'positive' : 'negative'}" style="font-weight:700;">${diffExp > 0 ? '+' : ''}${fmtAnnual(diffExp)}</span>
                        </div>
                        <div class="annual-grid-row is-net">
                            <strong style="color:var(--text-main);">Neto</strong>
                            <span class="privacy-sensitive" style="color:var(--text-muted); font-weight:600;">${fmtAnnual(netP)}</span>
                            <strong class="privacy-sensitive ${netR >= 0 ? 'positive' : 'negative'}">${fmtAnnual(netR)}</strong>
                            <span class="privacy-sensitive ${diffNet >= 0 ? 'positive' : 'negative'}" style="font-weight:800;">${diffNet >= 0 ? '+' : ''}${fmtAnnual(diffNet)}</span>
                        </div>
                    </article>`);
            }
        }
    } else {
        const isInc = annualViewTab === 'income';
        const arrP = isInc ? incPtto : expPtto;
        const arrR = isInc ? incReal : expReal;
        const rows = isInc ? incRows : expRows;
        const catalog = financeData.categories?.[isInc ? 'income' : 'expense'] || [];
        const mainColor = isInc ? 'var(--sem-income)' : 'var(--sem-danger)';
        const kicker = isInc ? `Total ingresos · ${annualViewYear}` : `Total egresos · ${annualViewYear}`;

        let totP = 0, totR = 0;
        for (let i = 0; i < 12; i++) {
            totP = round2(totP + arrP[i]);
            totR = round2(totR + arrR[i]);
        }

        parts.push(`
            <section class="lumen-hero-card" aria-label="${escAnnA(kicker)}">
                <span class="hero-kicker">${escAnn(kicker)}</span>
                <strong class="hero-amount privacy-sensitive" style="color:${mainColor};">${fmtAnnual(totR)}</strong>
                <div class="hero-divider" style="margin:12px 0 10px 0;"></div>
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:0.75rem;">
                    <span style="color:var(--hero-muted); font-weight:600;">Presupuestado anual</span>
                    <strong class="privacy-sensitive" style="color:var(--hero-ink); font-size:0.8438rem; font-weight:800;">${fmtAnnual(totP)}</strong>
                </div>
            </section>
        `);

        rows.forEach(r => {
            let catTotP = 0, catTotR = 0;
            for (let i = 0; i < 12; i++) {
                catTotP = round2(catTotP + r.pttoArr[i]);
                catTotR = round2(catTotR + r.realArr[i]);
            }
            if (catTotP === 0 && catTotR === 0) return;

            const cleanRaw = cleanCatName(r.name);
            const catNameLabel = escAnn(cleanRaw);
            const catObj = catalog.find(c => cleanCatName(c.name || '') === cleanRaw);
            const tokens = window.LumenTheme?.resolveEntityTokens
                ? window.LumenTheme.resolveEntityTokens(catObj, catObj?.name || cleanRaw)
                : { softBg: isInc ? 'var(--sem-income-soft)' : 'var(--sem-danger-soft)', fgOnCard: mainColor };
            const iconHtml = getCategoryIcon(r.name, isInc ? 'income' : 'expense');

            const monthsHtml = [];
            for (let i = 0; i < 12; i++) {
                if (r.pttoArr[i] === 0 && r.realArr[i] === 0) continue;
                monthsHtml.push(`
                    <div class="annual-cat-month-row">
                        <span style="color:var(--text-muted); font-weight:600;">${shortMonths[i]}</span>
                        <span class="privacy-sensitive" style="color:var(--text-muted);">Ptto: ${fmtAnnual(r.pttoArr[i])}</span>
                        <strong class="privacy-sensitive" style="color:${mainColor};">${fmtAnnual(r.realArr[i])}</strong>
                    </div>`);
            }

            parts.push(`
                <details class="changelog-accordion" style="margin-bottom:9px;">
                    <summary style="align-items:center;">
                        <span style="display:flex; align-items:center; gap:10px; flex:1; min-width:0;">
                            <span class="entity-icon-box" style="width:32px; height:32px; border-radius:10px; --entity-soft:${escAnnA(tokens.softBg)}; --entity-fg:${escAnnA(tokens.fgOnCard)};">${iconHtml}</span>
                            <div style="display:flex; flex-direction:column; min-width:0; line-height:1.3;">
                                <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:800;">${catNameLabel}</span>
                                <small class="privacy-sensitive" style="font-size:0.6562rem; color:var(--text-muted); font-weight:600; margin-top:2px;">Ptto anual: ${fmtAnnual(catTotP)}</small>
                            </div>
                        </span>
                        <div style="display:flex; align-items:center; gap:8px; flex-shrink:0;">
                            <strong class="privacy-sensitive" style="color:${mainColor}; font-size:0.875rem; font-weight:800;">${fmtAnnual(catTotR)}</strong>
                            <span style="color:var(--text-muted); font-size:0.6875rem;">▾</span>
                        </div>
                    </summary>
                    <div style="margin-top:8px; padding-top:4px; border-top:1px dashed var(--border-color);">
                        ${monthsHtml.join('')}
                    </div>
                </details>`);
        });
    }

    container.innerHTML = parts.join('');
};

document.getElementById('open-annual-from-budget-btn')?.addEventListener('click', () => {
    annualViewYear = viewDate.getFullYear();
    document.getElementById('annual-control-modal')?.classList.remove('hidden');
    renderAnnualControlTable();
});
document.getElementById('open-annual-from-analytics-btn')?.addEventListener('click', () => {
    annualViewYear = viewDate.getFullYear();
    document.getElementById('annual-control-modal')?.classList.remove('hidden');
    renderAnnualControlTable();
});
document.getElementById('annual-prev-year')?.addEventListener('click', () => { annualViewYear--; renderAnnualControlTable(); });
document.getElementById('annual-next-year')?.addEventListener('click', () => { annualViewYear++; renderAnnualControlTable(); });

document.querySelectorAll('#annual-filter-pills .pill-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('#annual-filter-pills .pill-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        annualViewTab = btn.getAttribute('data-annual-tab') || 'summary';
        renderAnnualControlTable();
    });
});



if (!window._lumenAnalyticsBackBound) {
    window._lumenAnalyticsBackBound = true;
    document.addEventListener('click', (ev) => {
        if (ev.target?.closest?.('#drawer-analytics')) {
            const m = document.getElementById('analytics-modal');
            if (m) m.dataset.returnDrawer = '1';
        } else if (ev.target?.closest?.('#back-analytics-modal-btn')) {
            ev.stopPropagation();
            const m = document.getElementById('analytics-modal');
            m?.classList.add('hidden');
            if (m?.dataset.returnDrawer === '1' && typeof openSideDrawer === 'function') {
                openSideDrawer();
            }
        }
    }, true);
}

// ============================================================
// SALUD FINANCIERA PROGRESIVA (2 / 3 / 4 PILARES) Y ANALÍTICA POR MODO (v2.3.1)
// ============================================================
(() => {
    'use strict';

    const getActiveModeRank = () => {
        if (window.LumenModes?.getRank && window.LumenModes?.getMode) {
            return window.LumenModes.getRank(window.LumenModes.getMode());
        }
        const raw = document.documentElement.getAttribute('data-lumen-mode') || 'expert';
        return raw === 'essential' ? 1 : (raw === 'intermediate' ? 2 : 3);
    };

    const setMinMode = (el, minMode) => {
        if (el && el.getAttribute('data-min-mode') !== minMode) {
            el.setAttribute('data-min-mode', minMode);
        }
    };

    // 1. Adaptar window.calculateFinancialHealth al modo activo (2 / 3 / 4 pilares) conservando rawScores
    const baseCalcHealth = window.LumenEstadisticas?.calculateFinancialHealth || window.calculateFinancialHealth;
    if (typeof baseCalcHealth === 'function' && !window.calculateFinancialHealth?._modeHealthWrapped) {
        const wrappedCalcHealth = function (monthId, snap, opts = {}) {
            const rawRes = baseCalcHealth.call(this, monthId, snap);
            if (!rawRes || typeof rawRes !== 'object') return rawRes;

            const rank = opts?.forceFullPillars ? 3 : getActiveModeRank();
            const rawScores = { ...(rawRes.scores || {}) };
            const activePillars = rank === 1
                ? ['flow', 'liquidity']
                : (rank === 2 ? ['flow', 'liquidity', 'debt'] : ['flow', 'liquidity', 'debt', 'networth']);

            let modeGlobal = rawScores.global || 0;
            if (!rawRes.isNeutral) {
                const sum = activePillars.reduce((acc, key) => acc + (Number(rawScores[key]) || 0), 0);
                modeGlobal = Math.round(sum / activePillars.length);
            }

            return {
                ...rawRes,
                activePillars,
                rawScores,
                scores: {
                    ...rawScores,
                    global: modeGlobal
                }
            };
        };
        wrappedCalcHealth._modeHealthWrapped = true;
        window.calculateFinancialHealth = wrappedCalcHealth;
    }

    // 2. Simplificar jerga técnica en consejos de pilares cuando el usuario está en Modo Esencial
    const baseShowHealthTip = window.showHealthTip;
    if (typeof baseShowHealthTip === 'function' && !baseShowHealthTip._modeTipWrapped) {
        const wrappedShowTip = function (pillar) {
            const rank = getActiveModeRank();
            let safePillar = pillar || 'flow';
            if (rank === 1 && (safePillar === 'debt' || safePillar === 'networth')) {
                safePillar = 'flow';
            } else if (rank === 2 && safePillar === 'networth') {
                safePillar = 'debt';
            }

            const out = baseShowHealthTip.call(this, safePillar);
            window._lastActiveHealthPillar = safePillar;

            if (rank === 1) {
                const descEl = document.getElementById('health-tip-desc');
                if (descEl && descEl.innerHTML) {
                    descEl.innerHTML = descEl.innerHTML
                        .replace(/\s*\(Cuentas\s*\+\s*Bolsillos,\s*sin\s*CxC\)/gi, ' (Cuentas y Bolsillos)')
                        .replace(/\s*\(Presupuesto\/Real\s*\+\s*Cuotas\)/gi, '')
                        .replace(/\s*\(Meta:\s*[^)]+\)/gi, '');
                }
            }
            return out;
        };
        wrappedShowTip._modeTipWrapped = true;
        window.showHealthTip = wrappedShowTip;
    }

    const findModalSectionHost = (innerEl, modalRoot) => {
        if (!innerEl || !modalRoot) return null;
        let cur = innerEl;
        while (
            cur.parentElement &&
            cur.parentElement !== modalRoot &&
            !cur.parentElement.classList?.contains('modal-content') &&
            !cur.parentElement.classList?.contains('sim-sheet-body')
        ) {
            if (cur.parentElement.querySelector?.('#pillar-score-flow')) break;
            cur = cur.parentElement;
        }
        return cur.querySelector?.('#pillar-score-flow') ? null : cur;
    };

    // 3. Sincronizar micro-pilares y tira de cupo en el widget de Inicio (#widget-financial-health)
    const syncDashboardHealthWidgetModeUI = () => {
        const rank = getActiveModeRank();
        setMinMode(document.getElementById('open-annual-from-analytics-btn'), 'expert');

        const widget = document.getElementById('widget-financial-health');
        if (!widget) return;

        setMinMode(widget.querySelector('#dash-health-capacity-strip'), 'expert');

        const cells = Array.from(widget.querySelectorAll('.lw-pillar-item, .health-pillar-cell, .health-mini-pillar-cell'));
        cells.forEach((cell) => {
            const txt = (cell.textContent || '').trim().toLowerCase();
            cell.style.gridColumn = '';
            if (/patrimonio/.test(txt)) {
                setMinMode(cell, 'expert');
            } else if (/deuda/.test(txt)) {
                setMinMode(cell, 'intermediate');
                if (rank === 2) cell.style.gridColumn = '1 / -1';
            }
        });
    };

    // 4. Sincronizar #health-modal (pilares, tendencia, capacidad, NBA y formulario de metas)
    const syncHealthModalModeUI = (hDataOverride = null) => {
        syncDashboardHealthWidgetModeUI();
        const hModal = document.getElementById('health-modal');
        if (!hModal) return;

        const rank = getActiveModeRank();
        setMinMode(document.getElementById('health-trend-indicator'), 'intermediate');
        setMinMode(document.getElementById('health-nba-slot'), 'expert');
        setMinMode(document.getElementById('health-nba-pref-card'), 'expert');

        const debtScoreEl = document.getElementById('pillar-score-debt');
        const nwScoreEl = document.getElementById('pillar-score-networth');
        const debtCard = debtScoreEl?.closest('.health-pillar-btn, button') || debtScoreEl?.parentElement;
        const nwCard = nwScoreEl?.closest('.health-pillar-btn, button') || nwScoreEl?.parentElement;

        if (debtCard) {
            setMinMode(debtCard, 'intermediate');
            debtCard.style.gridColumn = rank === 2 ? '1 / -1' : '';
        }
        if (nwCard) {
            setMinMode(nwCard, 'expert');
            nwCard.style.gridColumn = '';
        }

        const capHost = findModalSectionHost(document.getElementById('cap-usage-badge'), hModal);
        if (capHost) setMinMode(capHost, 'expert');

        const goalsForm = document.getElementById('health-goals-form');
        setMinMode(goalsForm, 'expert');
        const goalsHost = findModalSectionHost(goalsForm, hModal);
        if (goalsHost) setMinMode(goalsHost, 'expert');

        // Seleccionar automáticamente el pilar activo con mayor oportunidad de mejora
        const hData = hDataOverride || (
            !window.LumenSecurity?.isVaultLocked?.() && typeof window.calculateFinancialHealth === 'function'
                ? window.calculateFinancialHealth(getMonthId(viewDate), computeBalancesUpTo(getMonthId(viewDate)))
                : null
        );
        if (hData && typeof window.showHealthTip === 'function') {
            const allowed = rank === 1
                ? ['flow', 'liquidity']
                : (rank === 2 ? ['flow', 'liquidity', 'debt'] : ['flow', 'liquidity', 'debt', 'networth']);
            const prevPillar = window._lastActiveHealthPillar;
            const chosen = (prevPillar && allowed.includes(prevPillar))
                ? prevPillar
                : allowed.slice().sort((a, b) => (Number(hData.scores?.[a]) || 0) - (Number(hData.scores?.[b]) || 0))[0];
            window.showHealthTip(chosen || 'flow');
        }
    };

    window.syncDashboardHealthWidgetModeUI = syncDashboardHealthWidgetModeUI;
    window.syncHealthModalModeUI = syncHealthModalModeUI;

    if (typeof window.updateDashboard === 'function' && !window.updateDashboard._healthModeWrapped) {
        const origUpd = window.updateDashboard;
        const wrappedUpd = function (...args) {
            const res = origUpd.apply(this, args);
            syncDashboardHealthWidgetModeUI();
            return res;
        };
        wrappedUpd._healthModeWrapped = true;
        window.updateDashboard = wrappedUpd;
    }

    window.addEventListener('lumen:mode-changed', () => {
        syncDashboardHealthWidgetModeUI();
        const hModal = document.getElementById('health-modal');
        if (hModal && !hModal.classList.contains('hidden')) {
            document.getElementById('widget-financial-health')?.click();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => syncDashboardHealthWidgetModeUI(), { once: true });
    } else {
        syncDashboardHealthWidgetModeUI();
    }
})();

globalThis.LumenViewAnalitica = Object.freeze({
    formatSvgAxisVal,
    renderNetWorthChart,
    renderDailySummary,
    applyUnassignedRefundToCatMap,
    renderBudgetDonut,
    renderAnalyticsBalanceSheet,
    renderAnalyticsTagsCard: window.renderAnalyticsTagsCard,
    renderAnalyticsAntExpensesCard,
    renderAnnualControlTable,
    updateHealthTrend,
    showHealthTip: window.showHealthTip,
    renderHealthNextBestAction: window.renderHealthNextBestAction
});
window.addEventListener('lumen:vault-locked', () => {
    ["analytics-charts-container","expenses-category-list"].forEach((id) => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
    ["analytics-modal","expenses-modal"].forEach((id) => { document.getElementById(id)?.classList.add('hidden'); });
});
