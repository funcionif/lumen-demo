// ============================================================
// JS/VIEW-NOMINA.JS — NÓMINA, PRESTACIONES Y TRIBUTACIÓN COLOMBIA
// Propósito único: interfaz del Módulo 9 (parámetros UVT/SMMLV,
// radar de renta DIAN, comparador interanual, salario/prestaciones,
// aumentos retroactivos, simuladores de bono/negociación y libranzas).
// ============================================================

// ==========================================
// MÓDULO 9: NÓMINA, PRESTACIONES Y TRIBUTACIÓN COLOMBIA
// ==========================================
const getBaseTaxReference = (explicitYear = null) => {
                 const domYr = parseInt(document.getElementById('param-tax-year')?.value, 10);
                 const targetYr = parseInt(explicitYear, 10) || (domYr >= 2020 && domYr <= 2100 ? domYr : (getTaxParams()?.year || currentDate.getFullYear()));
                 if (typeof getBaseTaxDefaultsForYear === 'function') return getBaseTaxDefaultsForYear(targetYr);
                 const ref = (typeof DEFAULT_TAX_PARAMS_2026 !== 'undefined') ? DEFAULT_TAX_PARAMS_2026 : getTaxParams();
                 return { ...ref, year: targetYr };
             };

const updateTaxParamsHints = () => {
    const ref = getBaseTaxReference();
    const uvt = parseMoneyInput(document.getElementById('param-uvt')?.value) || ref.uvt;
    const smmlv = parseMoneyInput(document.getElementById('profile-smmlv')?.value) || ref.smmlv;
    const aux = parseMoneyInput(document.getElementById('profile-transport-aid')?.value) || ref.transportAid;
    const ex25Year = parseMoneyInput(document.getElementById('param-exempt25-annual-uvt')?.value) || ref.exempt25AnnualUvt;
    const g40Year = parseMoneyInput(document.getElementById('param-global40-annual-uvt')?.value) || ref.global40AnnualUvt;
    const prepMonth = parseMoneyInput(document.getElementById('param-prepaid-monthly-uvt')?.value) || ref.prepaidMonthlyUvt;
    const depMonth = parseMoneyInput(document.getElementById('param-dependents-monthly-uvt')?.value) || ref.dependentsMonthlyUvt;
    const housMonth = parseMoneyInput(document.getElementById('param-housing-monthly-uvt')?.value) || ref.housingMonthlyUvt;
    const volYear = parseMoneyInput(document.getElementById('param-voluntary-annual-uvt')?.value) || ref.voluntaryAnnualUvt;

    const setHint = (id, html) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
    };

    setHint('hint-exempt25-cop', `${(ex25Year / 12).toFixed(2).replace('.', ',')} UVT/mes <span style="white-space:nowrap; font-weight:700;">(${formatCompact((ex25Year / 12) * uvt)})</span>`);
    setHint('hint-global40-cop', `${(g40Year / 12).toFixed(2).replace('.', ',')} UVT/mes <span style="white-space:nowrap; font-weight:700;">(${formatCompact((g40Year / 12) * uvt)})</span>`);
    setHint('hint-prepaid-cop', `${round2(prepMonth * 12)} UVT/año <span style="white-space:nowrap; font-weight:700;">(${formatCompact(prepMonth * uvt)}/m)</span>`);
    setHint('hint-dependents-cop', `${round2(depMonth * 12)} UVT/año <span style="white-space:nowrap; font-weight:700;">(${formatCompact(depMonth * uvt)}/m)</span>`);
    setHint('hint-housing-cop', `${round2(housMonth * 12)} UVT/año <span style="white-space:nowrap; font-weight:700;">(${formatCompact(housMonth * uvt)}/m)</span>`);
    setHint('hint-voluntary-cop', `${(volYear / 12).toFixed(2).replace('.', ',')} UVT/mes <span style="white-space:nowrap; font-weight:700;">(${formatCompact((volYear / 12) * uvt)})</span>`);

    const ruleHint = document.getElementById('salary-transport-rule-hint');
    if (ruleHint) ruleHint.innerHTML = `<span style="white-space:nowrap;">Tope 2 SMMLV: <b style="color:var(--text-main);">${formatMoney(smmlv * 2)}</b></span> - <span style="white-space:nowrap;">Auxilio: <b style="color:var(--text-main);">${formatMoney(aux)}</b></span>`;
    const taxRuleHint = document.getElementById('tax-transport-rule-hint');
    if (taxRuleHint) taxRuleHint.innerHTML = ruleHint.innerHTML;
    const fspMult = parseMoneyInput(document.getElementById('param-fsp-smmlv')?.value) || ref.fspSmmlvThreshold || 4;
    const kpi1400 = document.getElementById('tax-kpi-renta-1400');
    const kpi2Sm  = document.getElementById('tax-kpi-smmlv-2');
    const kpi4Fsp = document.getElementById('tax-kpi-fsp-4');
    const fmtShortKpi = (v) => {
        const n = Math.abs(Number(v) || 0);
        if (n >= 1000000) return `$ ${(n / 1000000).toFixed(1).replace('.', ',')}M`;
        if (n >= 1000) return `$ ${Math.round(n / 1000)}k`;
        return `$ ${Math.round(n)}`;
    };
    const formYrNow = parseInt(document.getElementById('param-tax-year')?.value, 10) || ref.year || 2026;
                 const isRef27Now = typeof isRescateFiscalRegime === 'function' ? isRescateFiscalRegime(formYrNow) : (formYrNow >= 2027);
                 const declIngUvtNow = isRef27Now ? 1040 : 1400;
                 if (kpi1400) {
                     kpi1400.textContent = fmtShortKpi(uvt * declIngUvtNow);
                     const kpiLbl = kpi1400.previousElementSibling;
                     if (kpiLbl && kpiLbl.tagName === 'SMALL') {
                         kpiLbl.textContent = isRef27Now ? '1.040 UVT (Ing.)' : '1.400 UVT';
                     }
                 }
                 if (kpi2Sm)  kpi2Sm.textContent  = fmtShortKpi(smmlv * 2);
                 if (kpi4Fsp) kpi4Fsp.textContent = fmtShortKpi(smmlv * fspMult);
                 const menuBadge = document.getElementById('menu-tax-uvt-badge');
                 if (menuBadge) menuBadge.textContent = `UVT ${getTaxParams()?.year || 2026}`;

    if (typeof renderRentaProjection === 'function') renderRentaProjection();
};

let renderRentaProjection = () => {
    const year = parseInt(document.getElementById('param-tax-year')?.value, 10) || currentDate.getFullYear();
    const res = checkRentaDeclaration(year);
    const details = document.getElementById('renta-proj-details');
    if (!details) return;

    const badgeHtml = res.mustDeclare
        ? `<span class="widget-badge danger" style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap; flex-shrink:0;">${renderIcon('alert', 12)} Topes Excedidos</span>`
        : `<span class="widget-badge good" style="display:inline-flex; align-items:center; gap:4px; white-space:nowrap; flex-shrink:0;">${renderIcon('check', 12)} Exento (Proyectado)</span>`;

    const buildRow = (label, uvtTag, currentVal, limitVal, exceeds) => {
        const rawPct = limitVal > 0 ? (currentVal / limitVal) * 100 : 0;
        const pct = Math.round(rawPct);
        const barWidth = currentVal > 0 ? Math.min(100, Math.max(2.5, rawPct)) : 0;
        const valColor = exceeds ? 'var(--sem-danger)' : 'var(--text-main)';
        const barColor = exceeds
            ? 'var(--sem-danger)'
            : (pct >= 80 ? 'var(--sem-alert)' : 'var(--sem-income)');

        return `
            <div class="pe-renta-row${exceeds ? ' is-exceeded' : ''}">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                    <div style="min-width:0; flex:1;">
                        <span style="color:var(--text-main); font-weight:700; font-size:0.7812rem; display:block; line-height:1.25;">${label}</span>
                        <small style="color:var(--text-muted); font-size:0.6562rem; display:block; margin-top:2px;">Tope ${uvtTag}: <span style="white-space:nowrap;">${formatMoney(limitVal)}</span></small>
                    </div>
                    <div style="text-align:right; flex-shrink:0;">
                        <strong class="privacy-sensitive" style="color:${valColor}; display:block; font-size:0.8125rem; font-weight:800; white-space:nowrap; font-variant-numeric:tabular-nums;">${formatMoney(currentVal)}</strong>
                        <span style="display:inline-block; font-size:0.625rem; font-weight:700; color:${exceeds ? 'var(--sem-danger)' : 'var(--text-muted)'}; margin-top:1px;">${pct}% del tope</span>
                    </div>
                </div>
                <div style="width:100%; height:4px; background:var(--hover-bg); border-radius:99px; overflow:hidden; margin-top:7px;">
                    <div style="width:${barWidth}%; height:100%; background-color:${barColor}; border-radius:99px; transition:width 0.35s ease;"></div>
                </div>
            </div>
        `;
    };

    const sim = res.taxSimulation || {};
    const hasSalary = !!sim.hasSalaryConfig;
    const baseGravableUVT = hasSalary ? (sim.baseGravableUVT || 0) : 0;
    const baseGravableAnual = hasSalary ? (sim.baseGravableAnual || 0) : 0;
    const impuestoEstimado = hasSalary ? (sim.impuestoEstimado || 0) : 0;
    const retencionesEstimadas = hasSalary ? (sim.retencionesEstimadas || 0) : 0;
    const saldoAPagar = hasSalary ? (sim.saldoAPagar || 0) : 0;

    const isFavor = saldoAPagar < 0;
    const saldoColor = isFavor ? 'var(--positive)' : (saldoAPagar > 0 ? 'var(--negative)' : 'var(--text-main)');
    const uvtLabel = String(round2(baseGravableUVT)).replace('.', ',');

    const cedulaHtml = `
        <div style="margin-top:8px; padding:10px 11px; border-radius:12px; background:var(--card-bg); border:1px solid var(--border-color);">
            <strong style="display:flex; align-items:center; gap:6px; color:var(--text-main); margin-bottom:8px; font-size:0.7188rem; font-weight:800;">
                ${renderIcon('calculator', 14)} <span>Cálculo Cédula General (Art. 241 E.T.)</span>
            </strong>
            <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:5px; font-size:0.6875rem;">
                <span style="color:var(--text-muted);">Base Gravable <span style="white-space:nowrap;">(${uvtLabel} UVT):</span></span>
                <b style="white-space:nowrap; color:var(--text-main);">${formatMoney(baseGravableAnual)}</b>
            </div>
            <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:5px; font-size:0.6875rem;">
                <span style="color:var(--text-muted);">Impuesto Estimado:</span>
                <b class="negative" style="white-space:nowrap;">${formatMoney(impuestoEstimado)}</b>
            </div>
            <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:7px; font-size:0.6875rem;">
                <span style="color:var(--text-muted);">Retenciones Practicadas:</span>
                <b class="positive" style="white-space:nowrap;">${formatMoney(retencionesEstimadas)}</b>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:7px; border-top:1px dashed var(--border-color);">
                <span style="font-weight:800; font-size:0.75rem; color:var(--text-main);">Saldo a ${isFavor ? 'Favor' : 'Pagar'}:</span>
                <strong style="color:${saldoColor}; font-size:0.9375rem; font-weight:800; white-space:nowrap;">${formatMoney(Math.abs(saldoAPagar))}</strong>
            </div>
            ${!hasSalary ? `<small style="display:block; margin-top:5px; font-size:0.625rem; color:var(--text-muted);">Configura tu salario en Perfil para proyectar tu renta laboral.</small>` : ''}
        </div>
    `;

    const avisoHtml = `
        <div class="lumen-notice" role="note" style="margin-top:8px;">
            <svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            <div><b>Aviso referencial:</b> Estos son datos informativos proyectados únicamente según la información registrada manual y voluntariamente en Lumen. <b>NO</b> reemplazan la realidad económica ni la información exógena oficial con la que la DIAN u otras entidades validan tu obligación de declarar.</div>
        </div>
    `;

    details.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:10px; padding-bottom:9px; border-bottom:1px dashed var(--border-color);">
            <strong style="color:var(--accent); display:inline-flex; align-items:center; gap:6px; font-size:0.8438rem; font-weight:800;">
                ${renderIcon('file-text', 15)}
                <span>Proyección Renta ${year}</span>
            </strong>
            ${badgeHtml}
        </div>
        <div style="display:flex; flex-direction:column; gap:3px;">
            ${buildRow('Patrimonio Bruto', '4.500 UVT', res.current.patrimonio, res.limits.patrimonio, res.exceeds.patrimonio)}
            ${buildRow('Ingresos Totales', '1.400 UVT', res.current.ingresos, res.limits.ingresos, res.exceeds.ingresos)}
            ${buildRow('Consignaciones', '1.400 UVT', res.current.consignaciones, res.limits.consignaciones, res.exceeds.consignaciones)}
            ${buildRow('Consumos T. Crédito', '1.400 UVT', res.current.tarjetas, res.limits.tarjetas, res.exceeds.tarjetas)}
            ${buildRow('Total Compras', '1.400 UVT', res.current.compras, res.limits.compras, res.exceeds.compras)}
            ${cedulaHtml}
            ${avisoHtml}
        </div>
    `;

    if (typeof renderInterannualTaxComparator === 'function') {
        renderInterannualTaxComparator(year);
    }
    window.injectAccountantPackageCard?.();
};

const renderInterannualTaxComparator = (baseYearInput) => {
    const detailsAnchor = document.getElementById('renta-proj-details');
    if (!detailsAnchor || typeof compareInterannualPayrollAndTax !== 'function') return;

    const baseYear = parseInt(baseYearInput, 10) || currentDate.getFullYear();
    const simYear = baseYear + 1;
    const baseParams = {
        year: baseYear,
        uvt: parseMoneyInput(document.getElementById('param-uvt')?.value) || getTaxParams().uvt,
        smmlv: parseMoneyInput(document.getElementById('profile-smmlv')?.value) || getTaxParams().smmlv,
        transportAid: parseMoneyInput(document.getElementById('profile-transport-aid')?.value) || getTaxParams().transportAid
    };

    const storedNext = typeof getTaxParamsByYearMap === 'function' ? getTaxParamsByYearMap()[simYear] : null;
    const salCfg = (() => {
        try { return JSON.parse(localStorage.getItem('myFinancesSalary') || 'null'); } catch { return null; }
    })();
    const curBasic = round2(salCfg?.basicSalary || 0);

    let compBox = document.getElementById('interannual-tax-comp-box');
    const tabRentaLbl = document.getElementById('dian-tab-lbl-renta');
    const tabCompLbl  = document.getElementById('dian-tab-lbl-compare');
    if (tabRentaLbl) tabRentaLbl.textContent = `Renta ${baseYear}`;
    if (tabCompLbl)  tabCompLbl.textContent  = `${baseYear} vs. ${simYear}`;

    if (!compBox) {
        compBox = document.createElement('div');
        compBox.id = 'interannual-tax-comp-box';
        compBox.className = 'pe-section';
        const parentContainer = detailsAnchor.closest('section') || detailsAnchor;
        parentContainer.insertAdjacentElement('afterend', compBox);
    }

    const wasGuideOpen = !!compBox.querySelector('#ia-how-it-works-details')?.open;
    const simDefaults = typeof getBaseTaxDefaultsForYear === 'function' ? getBaseTaxDefaultsForYear(simYear) : null;
                 const defaultNextUvt = storedNext?.uvt || simDefaults?.uvt || Math.round(baseParams.uvt * 1.063);
                 const defaultNextSmmlv = storedNext?.smmlv || simDefaults?.smmlv || Math.round(baseParams.smmlv * 1.101);
                 const defaultNextAux = storedNext?.transportAid || simDefaults?.transportAid || Math.round(baseParams.transportAid * 1.101);
    const defaultNextBasic = curBasic > 0 ? curBasic : 0;

    compBox.innerHTML = `
        <div class="pe-stack" style="gap:12px;">
            <div class="pe-section-head">
                <span class="pe-section-label">
                    <span class="pe-sec-icon" style="background:rgba(139,92,246,0.14); color:#8b5cf6;">
                        ${renderIcon('scale', 14)}
                    </span>
                    <span>Comparador ${baseYear} vs. ${simYear}</span>
                </span>
                <span class="pe-section-meta">Simulación</span>
            </div>
            <p class="pe-section-desc">Simula cómo cambian tu neto mensual, Retefuente y topes DIAN cuando suben la UVT, el SMMLV o tu salario en <b>${simYear}</b>.</p>
            <details id="ia-how-it-works-details" class="pe-ia-guide" ${wasGuideOpen ? 'open' : ''}>
            <summary>
                <span style="display:inline-flex; align-items:center; gap:6px;">
                    ${renderIcon('help', 14)}
                    <span>¿Cómo funciona este comparador?</span>
                </span>
                <span style="color:var(--text-muted);">▾</span>
            </summary>
            <div style="margin-top:8px; padding-top:8px; border-top:1px solid var(--border-color); font-size:0.6875rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:6px;">
                <span>- <b>Efecto de la UVT y Ley de Rescate (2027+):</b> En 2027 entra el tramo del <b>9% desde 65 UVT</b>, bajan los topes exentos (<b>630 y 1.180 UVT</b>) y el tope de ingresos para declarar pasa a <b>1.040 UVT</b> (manteniendo 1.400 UVT en TC/consignaciones y 4.500 UVT en patrimonio).</span>
            <span>- <b>Efecto del SMMLV:</b> Redefine el tope de <b>2 SMMLV</b> (auxilio de transporte), los escalones de <b>Salud Progresiva (3, 4, 10 y 20 SMMLV)</b> y el umbral de <b>4 SMMLV</b> del Fondo de Solidaridad Pensional (FSP).</span>
                <span>- <b>Modo seguro de prueba:</b> Los escenarios rápidos y valores que escribas aquí <b>no alteran</b> tus finanzas actuales a menos que pulses el botón inferior y luego guardes arriba.</span>
            </div>
        </details>

        <div class="ia-presets-row">
                         <button type="button" class="pill-btn ia-preset-btn active" data-ia-preset="same_sal">Ley de Rescate 2027</button>
                         <button type="button" class="pill-btn ia-preset-btn" data-ia-preset="ipc_raise">+ Aumento IPC (+6%)</button>
                         <button type="button" class="pill-btn ia-preset-btn" data-ia-preset="smmlv_raise">+ Ajuste SMMLV (+10%)</button>
                     </div>

            <div class="form-row" style="margin-bottom:4px;">
                <div class="form-group" style="margin-bottom:8px;">
                    <label style="font-size:0.625rem;">UVT ${simYear} ($)</label>
                    <input type="text" id="ia-sim-uvt" class="money-input" inputmode="decimal" value="${formatNumberInput(defaultNextUvt)}">
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                    <label style="font-size:0.625rem;">SMMLV ${simYear} ($)</label>
                    <input type="text" id="ia-sim-smmlv" class="money-input" inputmode="decimal" value="${formatNumberInput(defaultNextSmmlv)}">
                </div>
            </div>

            <div class="form-row" style="margin-bottom:8px;">
                <div class="form-group" style="margin-bottom:8px;">
                    <label style="font-size:0.625rem;">Aux. Transporte ${simYear} ($)</label>
                    <input type="text" id="ia-sim-aux" class="money-input" inputmode="decimal" value="${formatNumberInput(defaultNextAux)}">
                </div>
                <div class="form-group" style="margin-bottom:8px;">
                    <label style="font-size:0.625rem;">Sueldo Básico ${simYear} ($)</label>
                    <input type="text" id="ia-sim-basic" class="money-input" inputmode="decimal" value="${defaultNextBasic > 0 ? formatNumberInput(defaultNextBasic) : ''}" placeholder="${curBasic > 0 ? '' : 'Configura en Perfil'}">
                </div>
            </div>

            <div id="ia-comp-results-slot"></div>

            <button type="button" id="btn-ia-adopt-params" class="btn btn-secondary" style="width:100%; margin-top:10px; padding:9px 12px; font-size:0.7188rem; font-weight:700;">
                Cargar estos valores de ${simYear} en Parámetros Legales
            </button>

            <div class="lumen-notice" role="note" style="margin-top:10px;">
                <svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                <div><b>Aviso referencial:</b> Los porcentajes y cifras de <b>${simYear}</b> son escenarios estimados para planeación personal. <b>NO</b> representan valores oficiales decretados por el Gobierno Nacional o la DIAN, ni constituyen asesoría laboral, contable o tributaria.</div>
            </div>
        </div>
    `;

    const uvtInp = compBox.querySelector('#ia-sim-uvt');
    const smmlvInp = compBox.querySelector('#ia-sim-smmlv');
    const auxInp = compBox.querySelector('#ia-sim-aux');
    const basicInp = compBox.querySelector('#ia-sim-basic');
    const resSlot = compBox.querySelector('#ia-comp-results-slot');

    const updateCompView = () => {
        const cmp = compareInterannualPayrollAndTax({
            baseYear,
            simYear,
            baseParams,
            simParams: {
                year: simYear,
                uvt: parseMoneyInput(uvtInp?.value) || defaultNextUvt,
                smmlv: parseMoneyInput(smmlvInp?.value) || defaultNextSmmlv,
                transportAid: parseMoneyInput(auxInp?.value) || defaultNextAux
            },
            salaryConfig: salCfg,
            simBasicSalary: parseMoneyInput(basicInp?.value) || curBasic,
            flowsYear: baseYear
        });

        let payrollHtml = `
        <div class="pe-callout" style="margin-bottom:10px;">
            <div>Configura tu salario en <b>Mi Salario y Proyecciones</b> para comparar también el efecto en tu Neto Mensual y Retefuente.</div>
        </div>
    `;

    if (cmp.hasSalary && cmp.payroll) {
        const p = cmp.payroll;
        const netDeltaTone = p.netDiff > 0 ? 'positive' : (p.netDiff < 0 ? 'negative' : '');
        const pensFspBase = round2((p.basePension || 0) + (p.baseFsp || 0) + (p.baseArl || 0));
        const pensFspSim  = round2((p.simPension || 0) + (p.simFsp || 0) + (p.simArl || 0));
        const hLbl = p.baseHealthRatePct !== p.simHealthRatePct
            ? `Salud (${String(p.baseHealthRatePct).replace('.', ',')}% → ${String(p.simHealthRatePct).replace('.', ',')}%)`
            : `Salud (${String(p.simHealthRatePct || 4).replace('.', ',')}%)`;
        const pfTag = p.isPublicForce ? ' · FF. MM.' : '';
        let alertsLine = '';
        if (p.lostTransportAid) alertsLine += `<small style="display:block; color:var(--sem-alert); font-size:0.6562rem; margin-top:4px;">Superas 2 SMMLV en ${simYear}: deja de aplicar el auxilio de transporte legal.</small>`;
        if (p.gainedTransportAid) alertsLine += `<small style="display:block; color:var(--sem-income); font-size:0.6562rem; margin-top:4px;">Con el nuevo tope de 2 SMMLV en ${simYear}, pasas a recibir auxilio de transporte.</small>`;
        if (p.crossedFsp) alertsLine += `<small style="display:block; color:var(--sem-alert); font-size:0.6562rem; margin-top:4px;">Cruzas 4 SMMLV en ${simYear}: se activa el Fondo de Solidaridad Pensional (1%).</small>`;
        if (p.freedFsp) alertsLine += `<small style="display:block; color:var(--sem-income); font-size:0.6562rem; margin-top:4px;">Con el nuevo SMMLV quedas bajo 4 SMMLV y te ahorras el aporte a FSP.</small>`;
        if (p.simRet <= 0) {
            const entryHint = p.simRetEntryGrossEst > 0 ? ` Con tu perfil actual aplicaría desde <b>${formatMoney(p.simRetEntryGrossEst)}</b> brutos/mes.` : '';
            alertsLine += `<small style="display:block; color:var(--text-muted); font-size:0.6562rem; margin-top:5px; line-height:1.4;"><b>Sin Retefuente en ${simYear}:</b> tu base depurada es <b>${String(p.simNumeroUVT).replace('.', ',')} UVT</b> (mínimo gravado: <b>${p.simMinRetUVT} UVT</b>${pfTag}).${entryHint}</small>`;
        } else if (p.baseRet <= 0 && p.simRet > 0) {
            alertsLine += `<small style="display:block; color:var(--sem-alert); font-size:0.6562rem; margin-top:5px; line-height:1.4;"><b>Entras a Retefuente en ${simYear}:</b> tu base depurada (<b>${String(p.simNumeroUVT).replace('.', ',')} UVT</b>) supera el nuevo piso de <b>${p.simMinRetUVT} UVT</b>.</small>`;
        }

        payrollHtml = `
        <div class="pe-ia-card">
            <div class="interannual-comp-grid pe-ia-head">
                <span>Desglose Nómina${pfTag}</span>
                <span style="text-align:right;">${baseYear}</span>
                <span style="text-align:right; color:var(--accent-text, var(--accent));">${simYear}</span>
            </div>
            <div class="interannual-comp-grid pe-ia-row">
                <span style="color:var(--text-muted);">Devengado bruto${(p.baseTransport > 0 || p.simTransport > 0) ? ' + Aux.' : ''}</span>
                <span class="privacy-sensitive" style="text-align:right;">${formatCompact(p.baseDevengado)}</span>
                <span class="privacy-sensitive" style="text-align:right; color:var(--text-main);">${formatCompact(p.simDevengado)}</span>
            </div>
            <div class="interannual-comp-grid pe-ia-row">
                <span style="color:var(--text-muted);">${hLbl}</span>
                <span class="privacy-sensitive" style="text-align:right;">-${formatCompact(p.baseHealth)}</span>
                <span class="privacy-sensitive" style="text-align:right; color:${p.healthDiff > 0 ? 'var(--sem-danger)' : 'var(--text-main)'};">-${formatCompact(p.simHealth)}</span>
            </div>
            <div class="interannual-comp-grid pe-ia-row">
                <span style="color:var(--text-muted);">Pensión${(p.baseFsp > 0 || p.simFsp > 0) ? ' + FSP' : ''}${p.simArl > 0 ? ' + ARL' : ''}</span>
                <span class="privacy-sensitive" style="text-align:right;">-${formatCompact(pensFspBase)}</span>
                <span class="privacy-sensitive" style="text-align:right; color:var(--text-main);">-${formatCompact(pensFspSim)}</span>
            </div>
            <div class="interannual-comp-grid pe-ia-row">
                <span style="color:var(--text-muted);">Retefuente (${String(p.simNumeroUVT).replace('.', ',')} UVT)</span>
                <span class="privacy-sensitive" style="text-align:right;">${p.baseRet > 0 ? '-' + formatCompact(p.baseRet) : '$ 0'}</span>
                <strong class="privacy-sensitive" style="text-align:right; color:${p.retDiff > 0 ? 'var(--sem-danger)' : 'var(--text-main)'};">${p.simRet > 0 ? '-' + formatCompact(p.simRet) : '$ 0'}</strong>
            </div>
            <div class="interannual-comp-grid pe-ia-row is-total">
                <strong style="color:var(--text-main);">Neto de Ley</strong>
                <span class="privacy-sensitive" style="text-align:right; font-weight:700; color:var(--text-main);">${formatCompact(p.baseGrossNet)}</span>
                <strong class="${netDeltaTone} privacy-sensitive" style="text-align:right;">${formatCompact(p.simGrossNet)}</strong>
            </div>
            ${p.payrollDeductions > 0 ? `
            <div class="interannual-comp-grid pe-ia-row">
                <span style="color:var(--text-muted);">(-) Libranzas / ahorro (igual)</span>
                <span class="privacy-sensitive" style="text-align:right;">-${formatCompact(p.payrollDeductions)}</span>
                <span class="privacy-sensitive" style="text-align:right;">-${formatCompact(p.payrollDeductions)}</span>
            </div>
            <div class="interannual-comp-grid pe-ia-row">
                <strong style="color:var(--text-main);">Neto en cuenta</strong>
                <span class="privacy-sensitive" style="text-align:right; font-weight:700;">${formatCompact(p.baseNet)}</span>
                <strong class="privacy-sensitive" style="text-align:right; color:var(--text-main);">${formatCompact(p.simNet)}</strong>
            </div>` : ''}
            <div class="pe-ia-effect">
                <span style="color:var(--text-muted);">Impacto neto por cambio legal</span>
                <strong class="${netDeltaTone} privacy-sensitive">${p.netDiff > 0 ? '+' : ''}${formatMoney(p.netDiff)}/mes <small style="font-weight:700; opacity:0.85;">(${p.netDiffAnnual > 0 ? '+' : ''}${formatCompact(p.netDiffAnnual)}/año)</small></strong>
            </div>
            ${alertsLine}
        </div>
    `;
}

const r = cmp.renta;
    resSlot.innerHTML = `
        ${payrollHtml}
        <div class="pe-ia-card" style="margin-bottom:0;">
            <div class="interannual-comp-grid pe-ia-head">
                <span>Topes Renta DIAN</span>
                <span style="text-align:right;">${baseYear}</span>
                <span style="text-align:right; color:var(--accent-text, var(--accent));">${simYear}</span>
            </div>
            <div class="interannual-comp-grid pe-ia-row">
                             <span style="color:var(--text-muted);">Ingresos (${r.ingresosUvtBase || 1400} → ${r.ingresosUvtSim || 1040} UVT)</span>
                             <span class="privacy-sensitive" style="text-align:right;">${formatCompact(r.flowLimitBase)}</span>
                             <strong class="privacy-sensitive" style="text-align:right; color:var(--text-main);">${formatCompact(r.flowLimitSim)}</strong>
                         </div>
                         <div class="interannual-comp-grid pe-ia-row">
                             <span style="color:var(--text-muted);">TC y Consig. (1.400 UVT)</span>
                             <span class="privacy-sensitive" style="text-align:right;">${formatCompact(r.tcFlowLimitBase || r.flowLimitBase)}</span>
                             <strong class="privacy-sensitive" style="text-align:right; color:var(--text-main);">${formatCompact(r.tcFlowLimitSim || r.flowLimitSim)}</strong>
                         </div>
            <div class="interannual-comp-grid pe-ia-row">
                <span style="color:var(--text-muted);">Patrimonio (4.500 UVT)</span>
                <span class="privacy-sensitive" style="text-align:right;">${formatCompact(r.patrimonioLimitBase)}</span>
                <strong class="privacy-sensitive" style="text-align:right; color:var(--text-main);">${formatCompact(r.patrimonioLimitSim)}</strong>
            </div>
            ${cmp.hasSalary ? `
            <div class="interannual-comp-grid pe-ia-row is-total">
                <span style="color:var(--text-main); font-weight:700;">Impuesto Cédula General</span>
                <span class="privacy-sensitive" style="text-align:right;">${formatCompact(r.impuestoBase)}</span>
                <strong class="privacy-sensitive" style="text-align:right; color:${r.impuestoSim > r.impuestoBase ? 'var(--sem-danger)' : 'var(--text-main)'};">${formatCompact(r.impuestoSim)}</strong>
            </div>` : ''}
        </div>
    `;
    };

    [uvtInp, smmlvInp, auxInp, basicInp].forEach(inp => inp?.addEventListener('input', updateCompView));

    compBox.querySelectorAll('.ia-preset-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            compBox.querySelectorAll('.ia-preset-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const mode = btn.getAttribute('data-ia-preset');
            if (mode === 'same_sal') {
                             if (uvtInp) uvtInp.value = formatNumberInput(defaultNextUvt);
                             if (smmlvInp) smmlvInp.value = formatNumberInput(defaultNextSmmlv);
                             if (auxInp) auxInp.value = formatNumberInput(defaultNextAux);
                             if (basicInp && curBasic > 0) basicInp.value = formatNumberInput(curBasic);
                         } else if (mode === 'ipc_raise') {
                             if (uvtInp) uvtInp.value = formatNumberInput(defaultNextUvt);
                             if (smmlvInp) smmlvInp.value = formatNumberInput(defaultNextSmmlv);
                             if (auxInp) auxInp.value = formatNumberInput(defaultNextAux);
                             if (basicInp && curBasic > 0) basicInp.value = formatNumberInput(Math.round(curBasic * 1.06));
                         } else if (mode === 'smmlv_raise') {
                             if (uvtInp) uvtInp.value = formatNumberInput(defaultNextUvt);
                             if (smmlvInp) smmlvInp.value = formatNumberInput(defaultNextSmmlv);
                             if (auxInp) auxInp.value = formatNumberInput(defaultNextAux);
                             if (basicInp && curBasic > 0) basicInp.value = formatNumberInput(Math.round(curBasic * 1.101));
                         }
            updateCompView();
        });
    });

    compBox.querySelector('#btn-ia-adopt-params')?.addEventListener('click', () => {
        if (document.getElementById('param-tax-year')) document.getElementById('param-tax-year').value = simYear;
        if (document.getElementById('param-uvt') && uvtInp) document.getElementById('param-uvt').value = uvtInp.value;
        if (document.getElementById('profile-smmlv') && smmlvInp) document.getElementById('profile-smmlv').value = smmlvInp.value;
        if (document.getElementById('profile-transport-aid') && auxInp) document.getElementById('profile-transport-aid').value = auxInp.value;
        updateTaxParamsHints();
        hasUnsavedChanges = false; document.getElementById('profile-dian-radar-view')?.classList.add('hidden'); document.getElementById('profile-tax-params-view')?.classList.remove('hidden'); window.setTaxParamsEditorialPane?.('base', true); window.syncProfileDynamicHeader?.();
    });

    updateCompView();
};

let renderTaxParamsUI = () => {
    const p = getTaxParams();
    if (document.getElementById('param-tax-year')) document.getElementById('param-tax-year').value = p.year || currentDate.getFullYear();
    if (document.getElementById('param-uvt')) document.getElementById('param-uvt').value = formatNumberInput(p.uvt);
    if (document.getElementById('profile-smmlv')) document.getElementById('profile-smmlv').value = formatNumberInput(p.smmlv);
    if (document.getElementById('profile-transport-aid')) document.getElementById('profile-transport-aid').value = formatNumberInput(p.transportAid);
    if (document.getElementById('param-exempt25-annual-uvt')) document.getElementById('param-exempt25-annual-uvt').value = formatNumberInput(p.exempt25AnnualUvt);
    if (document.getElementById('param-global40-annual-uvt')) document.getElementById('param-global40-annual-uvt').value = formatNumberInput(p.global40AnnualUvt);
    if (document.getElementById('param-prepaid-monthly-uvt')) document.getElementById('param-prepaid-monthly-uvt').value = formatNumberInput(p.prepaidMonthlyUvt);
    if (document.getElementById('param-dependents-monthly-uvt')) document.getElementById('param-dependents-monthly-uvt').value = formatNumberInput(p.dependentsMonthlyUvt);
    if (document.getElementById('param-housing-monthly-uvt')) document.getElementById('param-housing-monthly-uvt').value = formatNumberInput(p.housingMonthlyUvt);
    if (document.getElementById('param-voluntary-annual-uvt')) document.getElementById('param-voluntary-annual-uvt').value = formatNumberInput(p.voluntaryAnnualUvt);
    if (document.getElementById('param-non-salary-cap-pct')) document.getElementById('param-non-salary-cap-pct').value = formatNumberInput(p.nonSalaryCapPct);
    if (document.getElementById('param-fsp-smmlv')) document.getElementById('param-fsp-smmlv').value = formatNumberInput(p.fspSmmlvThreshold);
    updateTaxParamsHints();
};

['param-tax-year', 'param-uvt', 'profile-smmlv', 'profile-transport-aid', 'param-exempt25-annual-uvt', 'param-global40-annual-uvt', 'param-prepaid-monthly-uvt', 'param-dependents-monthly-uvt', 'param-housing-monthly-uvt', 'param-voluntary-annual-uvt', 'param-fsp-smmlv'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateTaxParamsHints);
    document.getElementById(id)?.addEventListener('change', updateTaxParamsHints);
});

document.getElementById('param-tax-year')?.addEventListener('change', (e) => {
                 const yr = parseInt(e.target.value, 10);
                 if (yr >= 2020 && yr <= 2100) {
                     const storedYr = typeof getTaxParamsByYearMap === 'function' ? getTaxParamsByYearMap()[yr] : null;
                     const nextP = storedYr || getBaseTaxReference(yr);
                     if (nextP) {
                         if (document.getElementById('param-uvt')) document.getElementById('param-uvt').value = formatNumberInput(nextP.uvt);
                         if (document.getElementById('profile-smmlv')) document.getElementById('profile-smmlv').value = formatNumberInput(nextP.smmlv);
                         if (document.getElementById('profile-transport-aid')) document.getElementById('profile-transport-aid').value = formatNumberInput(nextP.transportAid);
                         if (document.getElementById('param-exempt25-annual-uvt') && nextP.exempt25AnnualUvt) document.getElementById('param-exempt25-annual-uvt').value = formatNumberInput(nextP.exempt25AnnualUvt);
                         if (document.getElementById('param-global40-annual-uvt') && nextP.global40AnnualUvt) document.getElementById('param-global40-annual-uvt').value = formatNumberInput(nextP.global40AnnualUvt);
                         updateTaxParamsHints();
                     }
                 }
             });

document.getElementById('tax-params-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const ref = getBaseTaxReference();
    const posOrRef = (raw, fallback) => {
        const v = parseMoneyInput(raw);
        return v > 0 ? v : fallback;
    };
    saveTaxParams({
        year: Math.max(2020, Math.min(2100, parseInt(document.getElementById('param-tax-year')?.value, 10) || ref.year)),
        uvt: posOrRef(document.getElementById('param-uvt')?.value, ref.uvt),
        smmlv: posOrRef(document.getElementById('profile-smmlv')?.value, ref.smmlv),
        transportAid: Math.max(0, parseMoneyInput(document.getElementById('profile-transport-aid')?.value) || ref.transportAid),
        exempt25AnnualUvt: parseMoneyInput(document.getElementById('param-exempt25-annual-uvt')?.value) || ref.exempt25AnnualUvt,
        global40AnnualUvt: parseMoneyInput(document.getElementById('param-global40-annual-uvt')?.value) || ref.global40AnnualUvt,
        prepaidMonthlyUvt: parseMoneyInput(document.getElementById('param-prepaid-monthly-uvt')?.value) || ref.prepaidMonthlyUvt,
        dependentsMonthlyUvt: parseMoneyInput(document.getElementById('param-dependents-monthly-uvt')?.value) || ref.dependentsMonthlyUvt,
        housingMonthlyUvt: parseMoneyInput(document.getElementById('param-housing-monthly-uvt')?.value) || ref.housingMonthlyUvt,
        voluntaryAnnualUvt: parseMoneyInput(document.getElementById('param-voluntary-annual-uvt')?.value) || ref.voluntaryAnnualUvt,
        nonSalaryCapPct: parseMoneyInput(document.getElementById('param-non-salary-cap-pct')?.value) || ref.nonSalaryCapPct,
        fspSmmlvThreshold: parseMoneyInput(document.getElementById('param-fsp-smmlv')?.value) || ref.fspSmmlvThreshold
    });
    hasUnsavedChanges = false;
    updateTaxParamsHints();
    renderSalaryUI(false);

    document.querySelectorAll('.sw-toast').forEach(t => t.remove());
    const toast = document.createElement('div');
    toast.className = 'sw-toast';
    toast.style.gap = '7px';
    toast.style.whiteSpace = 'normal';
    toast.style.lineHeight = '1.3';
    toast.style.borderRadius = '16px';
    toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg><span>Parámetros legales guardados y cálculo actualizado</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2600);
});

document.getElementById('btn-reset-tax-params-2026')?.addEventListener('click', () => {
    window.openBentoConfirmModal({
        title: 'Restaurar parámetros legales',
        subtitle: 'UVT, SMMLV y topes DIAN',
        message: '¿Deseas restaurar la UVT, el SMMLV y los topes de deducciones a los valores base de referencia?',
        confirmText: 'Sí, restaurar',
        cancelText: 'Cancelar',
        danger: false,
        onConfirm: () => {
            saveTaxParams(getBaseTaxReference());
            renderTaxParamsUI();
            renderSalaryUI(false);
            hasUnsavedChanges = false;
            window.showLumenToast?.('Parámetros restaurados a valores base', 'success');
        }
    });
});

let quickIncomeContext = null;

const getCesantiasPockets = () => {
    return (financeData.pockets || []).filter(p => p.isCesantiasFund || /cesant/i.test(p.name));
};

const updateQuickIncomePreviews = () => {
    if (!quickIncomeContext) return;
    const amount = parseMoneyInput(document.getElementById('quick-income-amount')?.value);
    const benefitType = document.getElementById('quick-income-benefit-type')?.value || '';
    const cesMode = document.getElementById('quick-income-cesantias-mode')?.value || 'fund';
    const isFundTransfer = benefitType === 'cesantias' && cesMode === 'fund';

    const fundGroup = document.getElementById('quick-income-fund-group');
    const accGroup = document.getElementById('quick-income-account-group');
    const netSummary = document.getElementById('quick-income-net-summary');
    const submitBtn = document.getElementById('quick-income-submit-btn');

    if (isFundTransfer) {
        fundGroup?.classList.remove('hidden');
        accGroup?.classList.add('hidden');
        netSummary?.classList.add('hidden');
        if (submitBtn) submitBtn.innerText = 'Consignar al Fondo';

        const fundSel = document.getElementById('quick-income-fund-select');
        const newFundGroup = document.getElementById('quick-income-fund-new-group');
        const selectedFundId = fundSel?.value || 'new';
        if (selectedFundId === 'new') {
            newFundGroup?.classList.remove('hidden');
            if (document.getElementById('quick-income-fund-preview')) {
                document.getElementById('quick-income-fund-preview').innerText = formatMoney(amount);
            }
        } else {
            newFundGroup?.classList.add('hidden');
            const p = financeData.pockets.find(x => String(x.id) === String(selectedFundId));
            const curBal = p ? round2((p.principal || 0) + (p.yields || 0)) : 0;
            if (document.getElementById('quick-income-fund-preview')) {
                document.getElementById('quick-income-fund-preview').innerText = `${formatMoney(round2(curBal + amount))} (Antes: ${formatCompact(curBal)})`;
            }
        }
        return;
    }

    fundGroup?.classList.add('hidden');
    accGroup?.classList.remove('hidden');
    if (submitBtn) submitBtn.innerText = 'Confirmar Abono';

    if (!netSummary) return;
    const salStr = localStorage.getItem('myFinancesSalary');
    if (!salStr) {
        netSummary.classList.add('hidden');
        return;
    }

    const salCfg = typeof safeJsonParse === 'function' ? safeJsonParse(salStr, null) : (() => { try { return JSON.parse(salStr); } catch { return null; } })();
    if (!salCfg || typeof salCfg !== 'object') {
        netSummary.classList.add('hidden');
        return;
    }
    const escQi = window.escapeHtml || ((s) => String(s ?? ''));
    const m = calculateLaborMetrics(salCfg, currentDate);
    const period = document.getElementById('quick-income-period')?.value || 'M';
    const monthVal = document.getElementById('quick-income-month')?.value || getMonthId(currentDate);

    let periodLabel = 'Mes';
    let basePayrollNet = m.net;
    if (period === '1Q') {
        periodLabel = '1ra Quincena';
        basePayrollNet = m.net1Q;
    } else if (period === '2Q') {
        periodLabel = '2da Quincena';
        basePayrollNet = m.net2Q;
    }

    if (quickIncomeContext.isPayroll) {
        const ratio = (quickIncomeContext.isBiweeklyPayroll && (period === '1Q' || period === '2Q')) ? 0.5 : 1;
        const libranzaPeriodAmt = round2((m.payrollDebtDeductions || 0) * ratio);
        const savingsPeriodAmt = round2((m.payrollSavingsDeductions || 0) * ratio);
        const libranzaDebts = financeData.customAccounts.filter(a => a.category === 'debt' && a.payrollDeduction);
        const libranzaPockets = (financeData.pockets || []).filter(p => p.payrollDeduction && getPocketPayrollMonthlyQuota(p, currentDate) > 0);
        const prevCheck = document.getElementById('quick-income-apply-libranza');
        const wasChecked = prevCheck ? prevCheck.checked : true;

        let libranzaHtml = '';
        if ((libranzaPeriodAmt > 0 && libranzaDebts.length > 0) || (savingsPeriodAmt > 0 && libranzaPockets.length > 0)) {
            let rowsDetail = '';
            if (libranzaPeriodAmt > 0 && libranzaDebts.length > 0) {
                const debtNames = libranzaDebts.map(d => escQi(stripLeadingEmoji(d.name))).join(', ');
                rowsDetail += `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                        <span style="color:var(--text-muted);">Libranza deuda (${debtNames}):</span>
                        <strong class="negative">-${formatMoney(libranzaPeriodAmt)}</strong>
                    </div>`;
            }
            if (savingsPeriodAmt > 0 && libranzaPockets.length > 0) {
                const pocketNames = libranzaPockets.map(p => escQi(stripLeadingEmoji(p.name))).join(', ');
                rowsDetail += `
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px;">
                        <span style="color:var(--text-muted);">Ahorro nómina (${pocketNames}):</span>
                        <strong style="color:var(--accent);">-${formatMoney(savingsPeriodAmt)}</strong>
                    </div>`;
            }
            libranzaHtml = `
                <div style="margin-top:8px; padding-top:8px; border-top:1px dashed rgba(148,163,184,0.35);">
                    ${rowsDetail}
                    <label style="display:flex; align-items:center; gap:7px; font-size:0.6875rem; color:var(--text-main); cursor:pointer; font-weight:600; margin-top:4px;">
                        <input type="checkbox" id="quick-income-apply-libranza" ${wasChecked ? 'checked' : ''} style="width:15px; height:15px; accent-color:var(--positive);">
                        <span>Aplicar abonos automáticos a deudas y bolsillos</span>
                    </label>
                </div>`;
        }

        netSummary.classList.remove('hidden');
        netSummary.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="color:var(--text-muted);">Neto a consignar (${periodLabel} - ${monthVal}):</span>
                <strong class="positive" style="font-size:0.8438rem;">${formatMoney(amount)}</strong>
            </div>
            ${libranzaHtml}`;
    } else if (basePayrollNet > 0) {
        const totalPeriodNet = round2(basePayrollNet + amount);
        netSummary.classList.remove('hidden');
        netSummary.innerHTML = `
            <div style="display:flex; justify-content:space-between; margin-bottom:3px;">
                <span style="color:var(--text-muted);">Nómina base (${periodLabel}):</span>
                <b>${formatMoney(basePayrollNet)}</b>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:5px;">
                <span style="color:var(--text-muted);">(+) Este abono:</span>
                <b class="positive">+${formatMoney(amount)}</b>
            </div>
            <div style="display:flex; justify-content:space-between; padding-top:5px; border-top:1px dashed rgba(148,163,184,0.35);">
                <span style="font-weight:700;">Total Neto ${periodLabel} (${monthVal}):</span>
                <strong class="positive" style="font-size:0.8438rem;">${formatMoney(totalPeriodNet)}</strong>
            </div>`;
    } else {
        netSummary.classList.add('hidden');
    }
};

/* === FIX R92: UNIFIED LIBRANZA & CUSTOM CYCLE PAYDAYS === */
const applyPayrollLibranzas = (monthVal, periodVal, txDateObj, isBiweekly = false) => {
    const snap = computeBalancesUpTo(monthVal);
    const isBiSlot = Boolean(isBiweekly && (periodVal === '1Q' || periodVal === '2Q'));
    const quoteStep = isBiSlot ? 0.5 : 1;
    const appliedList = [];

    const _usedLibIds = new Set((financeData.transactions || []).map(x => Number(x?.id)));
    const _allocLibId = (seedMs) => {
        if (typeof globalThis.allocUniqueTxId === 'function') {
            const id = Number(globalThis.allocUniqueTxId(seedMs));
            _usedLibIds.add(id);
            return id;
        }
        let cand = Math.floor(Number(seedMs) || Date.now());
        while (_usedLibIds.has(cand)) cand += 1;
        _usedLibIds.add(cand);
        return cand;
    };

    const splitHalfExact = (fullVal) => {
        const clean = Math.max(0, round2(fullVal || 0));
        if (!isBiSlot) return clean;
        const h1 = round2(clean * 0.5);
        return periodVal === '2Q' ? round2(clean - h1) : h1;
    };

    const dateStr = `${txDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;
    const intCat = (financeData.categories?.expense || []).find(c => stripLeadingEmoji(c.name) === 'Cuotas / Intereses');
    const finCatName = intCat ? intCat.name : 'Cuotas / Intereses';
    let libSeq = 110;

    (financeData.customAccounts || [])
        .filter(a => a.category === 'debt' && a.payrollDeduction)
        .forEach((d) => {
            const bal = round2(snap.bals[d.id] || 0);
            if (bal <= 0.005) return;

            const qInfo = getDebtMonthlyQuotaBreakdown(d, bal, { monthId: monthVal, refDate: txDateObj });
            const cleanDebtName = stripLeadingEmoji(d.name);

            if (d.debtType !== 'revolving' && (qInfo.basePrincipal > 0 || qInfo.baseInterest > 0)) {
                const totalQuotes = Math.max(1, parseInt(d.debtTotalQuotes, 10) || 1);
                const paidQuotes = Math.max(0, Number(d.debtPaidQuotes) || 0);
                const appliedPrincipal = Math.min(qInfo.baseBal, splitHalfExact(qInfo.basePrincipal));
                const appliedInterest = splitHalfExact(qInfo.baseInterest);
                const appliedFixedFees = splitHalfExact(qInfo.baseFixedFees || 0);
                const totApplied = round2(appliedPrincipal + appliedInterest + appliedFixedFees);

                if (totApplied > 0) {
                    const nextPaidQuotes = Math.min(totalQuotes, round2(paidQuotes + quoteStep));
                    const dispQuoteNum = Math.min(totalQuotes, Math.ceil(nextPaidQuotes));
                    let intTxId = null, feeTxId = null;

                    if (appliedInterest > 0) {
                        intTxId = _allocLibId(txDateObj.getTime() + (libSeq++));
                        financeData.transactions.push({
                            id: intTxId,
                            monthId: monthVal,
                            type: 'expense',
                            status: 'closed',
                            account: d.id,
                            category: finCatName,
                            subcategory: 'General',
                            description: `Intereses Libranza (${cleanDebtName})`,
                            amount: appliedInterest,
                            date: dateStr,
                            isAdjustment: false,
                            isInterestCharge: true,
                            isPayrollLibranzaChild: true
                        });
                    }
                    if (appliedFixedFees > 0) {
                        feeTxId = _allocLibId(txDateObj.getTime() + (libSeq++));
                        financeData.transactions.push({
                            id: feeTxId,
                            monthId: monthVal,
                            type: 'expense',
                            status: 'closed',
                            account: d.id,
                            category: finCatName,
                            subcategory: 'General',
                            description: `Seguros / Cargos Libranza (${cleanDebtName})`,
                            amount: appliedFixedFees,
                            date: dateStr,
                            isAdjustment: false,
                            isExtraFeeCharge: true,
                            isPayrollLibranzaChild: true
                        });
                    }

                    const txId = _allocLibId(txDateObj.getTime() + (libSeq++));
                    financeData.transactions.push({
                        id: txId,
                        monthId: monthVal,
                        type: 'income',
                        status: 'closed',
                        account: d.id,
                        description: `Pago Cuota Libranza (${cleanDebtName} \u00b7 ${dispQuoteNum}/${totalQuotes})`,
                        amount: totApplied,
                        date: dateStr,
                        isAdjustment: true,
                        isPayrollLibranzaPayment: true,
                        isPayrollLibranzaChild: true
                    });

                    d.debtPaidQuotes = nextPaidQuotes;
                    appliedList.push({
                        txId, intTxId, feeTxId, debtId: d.id, quoteStep, name: d.name,
                        quota: totApplied, principal: appliedPrincipal, interest: appliedInterest, extraFees: appliedFixedFees,
                        quoteLabel: `${nextPaidQuotes}/${totalQuotes}`
                    });
                }
            }

            qInfo.subPurchases.forEach((p) => {
                const pAppliedPrincipal = Math.min(p.remCapital, splitHalfExact(p.nextPrincipal));
                const pAppliedInterest = splitHalfExact(p.nextInterest);
                const pAppliedFees = splitHalfExact(p.nextFianza || 0);
                const pTotApplied = round2(pAppliedPrincipal + pAppliedInterest + pAppliedFees);

                if (pTotApplied > 0) {
                    const nextSubPaid = Math.min(p.installments, round2((Number(p.tx.paidInstallments) || 0) + quoteStep));
                    const dispSubNum = Math.min(p.installments, Math.ceil(nextSubPaid));
                    let intTxId = null, feeTxId = null;

                    if (pAppliedInterest > 0) {
                        intTxId = _allocLibId(txDateObj.getTime() + (libSeq++));
                        financeData.transactions.push({
                            id: intTxId,
                            monthId: monthVal,
                            type: 'expense',
                            status: 'closed',
                            account: d.id,
                            category: finCatName,
                            subcategory: 'General',
                            description: `Intereses Libranza ${cleanDebtName} \u00b7 ${stripLeadingEmoji(p.tx.description)} (${dispSubNum}/${p.installments})`,
                            amount: pAppliedInterest,
                            date: dateStr,
                            isAdjustment: false,
                            isInterestCharge: true,
                            isPayrollLibranzaChild: true
                        });
                    }
                    if (pAppliedFees > 0) {
                        feeTxId = _allocLibId(txDateObj.getTime() + (libSeq++));
                        financeData.transactions.push({
                            id: feeTxId,
                            monthId: monthVal,
                            type: 'expense',
                            status: 'closed',
                            account: d.id,
                            category: finCatName,
                            subcategory: 'General',
                            description: `Fianza / Cargos Libranza ${cleanDebtName} \u00b7 ${stripLeadingEmoji(p.tx.description)}`,
                            amount: pAppliedFees,
                            date: dateStr,
                            isAdjustment: false,
                            isExtraFeeCharge: true,
                            isPayrollLibranzaChild: true
                        });
                    }

                    const txId = _allocLibId(txDateObj.getTime() + (libSeq++));
                    financeData.transactions.push({
                        id: txId,
                        monthId: monthVal,
                        type: 'income',
                        status: 'closed',
                        account: d.id,
                        description: `Pago Libranza: ${stripLeadingEmoji(p.tx.description)} (${dispSubNum}/${p.installments})`,
                        amount: pTotApplied,
                        date: dateStr,
                        isAdjustment: true,
                        isPayrollLibranzaPayment: true,
                        isPayrollLibranzaChild: true
                    });

                    p.tx.paidInstallments = nextSubPaid;
                    appliedList.push({
                        txId, intTxId, feeTxId, debtId: d.id, targetTxId: p.tx.id, quoteStep,
                        name: `${d.name} (${p.tx.description})`,
                        quota: pTotApplied, principal: pAppliedPrincipal, interest: pAppliedInterest, extraFees: pAppliedFees,
                        quoteLabel: `${nextSubPaid}/${p.installments}`
                    });
                }
            });
        });

    /* === FIX R91: APPLY PAYROLL POCKET SAVINGS === */
    const _usedPaySavIds = new Set((financeData.transactions || []).map(x => Number(x?.id)));
    const _allocPaySavId = (seedMs) => {
        if (typeof globalThis.allocUniqueTxId === 'function') {
            const id = Number(globalThis.allocUniqueTxId(seedMs));
            _usedPaySavIds.add(id);
            return id;
        }
        let cand = Math.floor(Number(seedMs) || Date.now());
        while (_usedPaySavIds.has(cand)) cand += 1;
        _usedPaySavIds.add(cand);
        return cand;
    };

    (financeData.pockets || [])
        .filter(p => p.payrollDeduction)
        .forEach((p, pIdx) => {
            const fullMonthlyQuota = getPocketPayrollMonthlyQuota(p, txDateObj);
            if (fullMonthlyQuota <= 0) return;

            const isBiSlot = Boolean(isBiweekly && (periodVal === '1Q' || periodVal === '2Q'));
            const firstHalf = round2(fullMonthlyQuota * 0.5);
            let appliedSavings = isBiSlot
                ? (periodVal === '2Q' ? round2(fullMonthlyQuota - firstHalf) : firstHalf)
                : fullMonthlyQuota;

            if (round2(p.goal || 0) > 0) {
                const curBal = round2((p.principal || 0) + (p.yields || 0));
                const remGoal = Math.max(0, round2(round2(p.goal) - curBal));
                appliedSavings = Math.min(remGoal, appliedSavings);
            }

            if (appliedSavings > 0) {
                const txId = _allocPaySavId(txDateObj.getTime() + 600 + pIdx);
                const dateStr = `${txDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`;

                adjustPocketBalance(p.id, appliedSavings);

                financeData.transactions.push({
                    id: txId,
                    monthId: monthVal,
                    type: 'income',
                    status: 'closed',
                    account: p.id,
                    description: `Ahorro N\u00f3mina: ${stripLeadingEmoji(p.name)}`,
                    amount: appliedSavings,
                    date: dateStr,
                    isAdjustment: true,
                    isPayrollSavingsDeposit: true,
                    isPayrollLibranzaChild: true
                });

                const newBal = round2((p.principal || 0) + (p.yields || 0));
                appliedList.push({
                    txId, pocketId: p.id, pocketAmt: appliedSavings, quoteStep: 0,
                    name: p.name, quota: appliedSavings, principal: appliedSavings, interest: 0,
                    quoteLabel: p.goal > 0 ? `${Math.min(100, Math.round((newBal / p.goal) * 100))}% meta` : 'Ahorro'
                });
            }
        });

    return appliedList;
};

const openQuickIncomeModal = ({
    title, subtitle, category, benefitType = '', description, amount,
    isBiweeklyPayroll = false, metrics = null, defaultMonth = '', defaultPeriod = '', defaultCesantiasMode = 'fund',
    linkedSubscriptionId = null, causationYear = null
}) => {
        if (!benefitType && typeof window.openOmniModal === 'function') {
        const salCfgNow = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
        const targetM = defaultMonth || getMonthId(currentDate);
        const isBiNow = Boolean(isBiweeklyPayroll || salCfgNow.frequency === 'biweekly');
        const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(targetM, salCfgNow, metrics) : null;
        let pCode = defaultPeriod || '';
        if (!pCode) {
            if (!isBiNow) {
                pCode = 'M';
            } else if (pSt && pSt.hasSalary && pSt.paid1Q && !pSt.paid2Q) {
                pCode = '2Q';
            } else if (pSt && pSt.hasSalary && !pSt.paid1Q && pSt.paid2Q) {
                pCode = '1Q';
            } else {
                const [ny, nm] = String(targetM).split('-').map(Number);
                const biDays = typeof window.getResolvedSalaryPayDays === 'function'
                    ? window.getResolvedSalaryPayDays({ ...salCfgNow, frequency: 'biweekly' }, ny || currentDate.getFullYear(), (nm || (currentDate.getMonth() + 1)) - 1)
                    : [15, 30];
                const bound = pSt?.splitBoundary || Math.floor(((biDays[0] || 15) + (biDays[1] || 30)) / 2);
                pCode = currentDate.getDate() <= bound ? '1Q' : '2Q';
            }
        }
        let chosenAmt = amount;
        if (pSt && pSt.hasSalary) {
            chosenAmt = pCode === '1Q' ? pSt.effNet1Q : (pCode === '2Q' ? pSt.effNet2Q : pSt.netAfterAdvances);
        } else if (isBiNow && metrics) {
            chosenAmt = pCode === '1Q' ? metrics.net1Q : metrics.net2Q;
        }
        const salCatObj = (financeData.categories?.income || []).find(c => stripLeadingEmoji(c.name) === 'Salario / N\u00F3mina');
        const catStr = `${salCatObj ? salCatObj.name : (category || 'Salario / N\u00F3mina')}::General`;
        const isFutureM = String(targetM) > String(getMonthId(currentDate));
        const finalDesc = isBiNow
            ? (String(description || '').includes(`(${pCode})`) ? description : `Pago N\u00F3mina (${pCode})`)
            : (description || 'Pago N\u00F3mina Mensual');
        document.getElementById('profile-modal')?.classList.add('hidden');
        document.getElementById('subscriptions-modal')?.classList.add('hidden');
        window.openOmniModal({
            type: 'income',
            title: title || 'Registrar Pago de N\u00F3mina',
            account: typeof getDefaultAccountId === 'function' ? getDefaultAccountId(true) : '',
            amount: chosenAmt > 0 ? chosenAmt : '',
            category: catStr,
            description: finalDesc, status: isFutureM ? 'pending' : 'closed', subscriptionId: linkedSubscriptionId || null, payrollPeriod: pCode, defaultMonth: targetM });
        return;
    }
    const qModal = document.getElementById('quick-income-modal');
    if (!qModal) return;
    qModal.style.zIndex = '2650';

    const escQm = window.escapeHtml || ((s) => String(s ?? ''));
    const escQmA = window.escapeAttr || escQm;
    const assetsAcc = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'asset' && !a.id.startsWith('CxC_')));
    if (assetsAcc.length === 0 && benefitType !== 'cesantias') {
        alert("Crea primero una cuenta de liquidez en 'Cuentas'.");
        return;
    }

    const accSelect = document.getElementById('quick-income-account');
    if (accSelect) {
        accSelect.innerHTML = assetsAcc.map(a => `<option value="${escQmA(a.id)}">${escQm(stripLeadingEmoji(a.name))}${a.isDefault ? ' ★' : ''}</option>`).join('');
        const defAsset = getDefaultAccountId(true);
        if (defAsset && assetsAcc.some(a => a.id === defAsset)) accSelect.value = defAsset;
    }

    const salCfg = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
    const isBiweekly = salCfg.frequency === 'biweekly';

    quickIncomeContext = { isPayroll: !benefitType, isBiweeklyPayroll, metrics, baseDescription: description, linkedSubscriptionId, causationYear };
    if (document.getElementById('quick-income-title')) document.getElementById('quick-income-title').innerText = title;
    if (document.getElementById('quick-income-subtitle')) document.getElementById('quick-income-subtitle').innerText = subtitle;
    if (document.getElementById('quick-income-category')) document.getElementById('quick-income-category').value = category;
    if (document.getElementById('quick-income-benefit-type')) document.getElementById('quick-income-benefit-type').value = benefitType;

    const monthInput = document.getElementById('quick-income-month');
    if (monthInput) monthInput.value = defaultMonth || getMonthId(currentDate);

    const periodSelect = document.getElementById('quick-income-period');
    const refreshQuickPeriodLabels = (preserveVal = true) => {
        if (!periodSelect) return;
        const mStr = document.getElementById('quick-income-month')?.value || getMonthId(currentDate);
        const [qy, qm] = mStr.split('-').map(Number);
        const rDays = window.getResolvedSalaryPayDays(
            { ...salCfg, frequency: isBiweekly ? 'biweekly' : 'monthly' },
            qy || currentDate.getFullYear(),
            (qm || (currentDate.getMonth() + 1)) - 1
        );
        const biDays = window.getResolvedSalaryPayDays(
            { ...salCfg, frequency: 'biweekly' },
            qy || currentDate.getFullYear(),
            (qm || (currentDate.getMonth() + 1)) - 1
        );
        const d1 = biDays[0] || 15;
        const d2 = biDays[1] || 30;
        const dM = rDays[0] || 30;
        const prev = preserveVal ? periodSelect.value : '';

        if (isBiweekly) {
            periodSelect.innerHTML = `<option value="1Q">1ra Quincena (Día ${d1})</option><option value="2Q">2da Quincena (Día ${d2})</option>`;
            const boundary = Math.floor((d1 + d2) / 2);
            periodSelect.value = (prev === '1Q' || prev === '2Q') ? prev : (defaultPeriod || (currentDate.getDate() <= boundary ? '1Q' : '2Q'));
        } else {
            periodSelect.innerHTML = `<option value="M">Pago Mensual (Día ${dM})</option><option value="1Q">1ra Quincena (Día ${d1})</option><option value="2Q">2da Quincena (Día ${d2})</option>`;
            periodSelect.value = (prev && ['M', '1Q', '2Q'].includes(prev)) ? prev : (defaultPeriod || 'M');
        }
    };
    refreshQuickPeriodLabels(false);
    quickIncomeContext.refreshQuickPeriodLabels = refreshQuickPeriodLabels;

    const cesModeGroup = document.getElementById('quick-income-cesantias-mode-group');
    const cesModeSelect = document.getElementById('quick-income-cesantias-mode');
    if (benefitType === 'cesantias') {
        cesModeGroup?.classList.remove('hidden');
        if (cesModeSelect) cesModeSelect.value = defaultCesantiasMode;

        const fundSel = document.getElementById('quick-income-fund-select');
        const existingFunds = getCesantiasPockets();
        if (fundSel) {
            let opts = existingFunds.map(f => `<option value="${escQmA(f.id)}">${escQm(stripLeadingEmoji(f.name))}${f.entity ? ` (${escQm(f.entity)})` : ''} - ${formatCompact(round2((f.principal || 0) + (f.yields || 0)))}</option>`).join('');
            opts += `<option value="new">+ Crear Fondo de Cesantías...</option>`;
            fundSel.innerHTML = opts;
            fundSel.value = existingFunds.length > 0 ? existingFunds[0].id : 'new';
        }
    } else {
        cesModeGroup?.classList.add('hidden');
    }

    const syncPayrollQuickAmount = () => {
        if (!quickIncomeContext?.isPayroll || !quickIncomeContext.metrics) return;
        const targetM = document.getElementById('quick-income-month')?.value || getMonthId(currentDate);
        const p = document.getElementById('quick-income-period')?.value || 'M';
        const pSt = typeof getPayrollMonthStatus === 'function'
            ? getPayrollMonthStatus(targetM, salCfg)
            : null;
        let chosenAmt = amount;
        if (pSt && pSt.hasSalary) {
            chosenAmt = p === '1Q' ? pSt.effNet1Q : (p === '2Q' ? pSt.effNet2Q : pSt.netAfterAdvances);
        } else if (quickIncomeContext.isBiweeklyPayroll) {
            chosenAmt = p === '1Q' ? quickIncomeContext.metrics.net1Q : quickIncomeContext.metrics.net2Q;
        }
        if (document.getElementById('quick-income-amount')) document.getElementById('quick-income-amount').value = formatNumberInput(chosenAmt);
        if (quickIncomeContext.isBiweeklyPayroll && document.getElementById('quick-income-desc')) {
            document.getElementById('quick-income-desc').value = `Pago Nómina (${p})`;
        }
    };

    if (quickIncomeContext.isPayroll && metrics) {
        syncPayrollQuickAmount();
        if (!isBiweeklyPayroll && document.getElementById('quick-income-desc')) {
            document.getElementById('quick-income-desc').value = description;
        }
    } else {
        if (document.getElementById('quick-income-amount')) document.getElementById('quick-income-amount').value = formatNumberInput(amount);
        if (document.getElementById('quick-income-desc')) document.getElementById('quick-income-desc').value = description;
    }

    quickIncomeContext.syncPayrollQuickAmount = syncPayrollQuickAmount;
    updateQuickIncomePreviews();
    hasUnsavedChanges = false;
    qModal.classList.remove('hidden');
};

document.getElementById('quick-income-period')?.addEventListener('change', () => {
    quickIncomeContext?.syncPayrollQuickAmount?.();
    updateQuickIncomePreviews();
});

document.getElementById('quick-income-month')?.addEventListener('change', () => { quickIncomeContext?.refreshQuickPeriodLabels?.(true); quickIncomeContext?.syncPayrollQuickAmount?.(); });

['quick-income-month', 'quick-income-amount', 'quick-income-cesantias-mode', 'quick-income-fund-select'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateQuickIncomePreviews);
    document.getElementById(id)?.addEventListener('change', updateQuickIncomePreviews);
});

document.getElementById('close-quick-income-btn')?.addEventListener('click', () => {
    hasUnsavedChanges = false;
    document.getElementById('quick-income-modal')?.classList.add('hidden');
});

document.getElementById('quick-income-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseMoneyInput(document.getElementById('quick-income-amount').value);
    const description = document.getElementById('quick-income-desc').value.trim();
    const categoryName = document.getElementById('quick-income-category').value || 'Salario / Nómina';
    const benefitType = document.getElementById('quick-income-benefit-type').value || '';
    const cesMode = document.getElementById('quick-income-cesantias-mode')?.value || 'fund';
    const monthVal = document.getElementById('quick-income-month')?.value || getMonthId(currentDate);
    const periodVal = document.getElementById('quick-income-period')?.value || 'M';

    if (amount <= 0) {
        alert("El monto debe ser mayor a $0.");
        return;
    }

    if (benefitType === 'cesantias' && cesMode === 'fund') {
        const fundSelVal = document.getElementById('quick-income-fund-select')?.value || 'new';
        let targetPocket = null;

        if (fundSelVal === 'new') {
            const entityName = document.getElementById('quick-income-fund-entity')?.value.trim() || '';
            targetPocket = {
                id: 'Pocket_Cesantias_' + Date.now(),
                name: 'Fondo de Cesantías',
                entity: entityName,
                goal: 0,
                startDate: currentDate.toLocaleDateString('en-CA'),
                targetDate: '',
                customQuota: 0,
                principal: amount,
                yields: 0,
                isCesantiasFund: true
            };
            financeData.pockets.push(targetPocket);
        } else {
            targetPocket = financeData.pockets.find(x => String(x.id) === String(fundSelVal));
            if (!targetPocket) return;
            targetPocket.isCesantiasFund = true;
            adjustPocketBalance(targetPocket.id, amount);
        }

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        hasUnsavedChanges = false;
        document.getElementById('quick-income-modal')?.classList.add('hidden');
        renderPocketsView();
        renderAccountSelects();
        renderSalaryUI(false);
        updateDashboard();

        const newTotal = round2((targetPocket.principal || 0) + (targetPocket.yields || 0));
        alert(`Cesantías por ${formatMoney(amount)} consignadas en ${targetPocket.name}${targetPocket.entity ? ` (${targetPocket.entity})` : ''}.\n\nSaldo acumulado total: ${formatMoney(newTotal)}`);
        return;
    }

    const accountId = document.getElementById('quick-income-account').value;
    if (!accountId) {
        alert("Selecciona una cuenta de destino.");
        return;
    }

    if (!financeData.categories.income.some(c => c.name === categoryName)) {
        financeData.categories.income.push({ name: categoryName, subcategories: [] });
    }

    const [yStr, mStr] = monthVal.split('-');
    const year = parseInt(yStr, 10);
    const monthIdx = parseInt(mStr, 10) - 1;
    const maxMonthDay = new Date(year, monthIdx + 1, 0).getDate();
    const salCfgForDay = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
    const resolvedForPeriod = typeof window.getResolvedSalaryPayDays === 'function'
        ? window.getResolvedSalaryPayDays(
            { ...salCfgForDay, frequency: (periodVal === '1Q' || periodVal === '2Q') ? 'biweekly' : 'monthly' },
            year,
            monthIdx
        )
        : (periodVal === '1Q' ? [15] : [Math.min(30, maxMonthDay)]);
    const rawTargetDay = periodVal === '1Q'
        ? (resolvedForPeriod[0] || 15)
        : (resolvedForPeriod[resolvedForPeriod.length - 1] || Math.min(30, maxMonthDay));
    const now = new Date();
    const cycleStart = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
    let effYear = year, effMonthIdx = monthIdx;
    if (cycleStart > 1 && rawTargetDay >= cycleStart) {
        const shifted = new Date(year, monthIdx - 1, 1);
        effYear = shifted.getFullYear();
        effMonthIdx = shifted.getMonth();
    }
    const effMaxDay = new Date(effYear, effMonthIdx + 1, 0).getDate();
    const isSameRealMonth = monthVal === getMonthId(now);
    const clampedRaw = Math.min(rawTargetDay, effMaxDay);
    const candidateDt = new Date(effYear, effMonthIdx, clampedRaw, now.getHours(), now.getMinutes(), now.getSeconds());
    const txDateObj = (isSameRealMonth && candidateDt > now && getMonthId(now) === monthVal)
        ? now
        : candidateDt;
    const isFutureMonth = monthVal > getMonthId(currentDate);
    const periodTag = periodVal === '1Q' ? ' (1Q)' : (periodVal === '2Q' ? ' (2Q)' : '');
    const finalDesc = description.includes('(1Q)') || description.includes('(2Q)') ? description : `${description}${periodTag}`;

    const newTx = {
        id: txDateObj.getTime() + Math.floor(Math.random() * 500),
        monthId: monthVal,
        type: 'income',
        status: isFutureMonth ? 'pending' : 'closed',
        account: accountId,
        category: categoryName,
        subcategory: 'General',
        description: finalDesc,
        amount,
        budgetedAmount: amount,
        date: `${txDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
        isAdjustment: false
    };

    if (benefitType) newTx.benefitType = benefitType;
    if (benefitType === 'vacaciones') {
        const salCfg = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
        const dailyBasic = (salCfg.basicSalary || 0) / 30;
        if (dailyBasic > 0) {
            const compDays = round2(amount / dailyBasic);
            const prevComp = round2(salCfg.vacDaysCompensated ?? salCfg.vacDaysComp ?? 0);
            const nextComp = Math.max(0, round2(prevComp + compDays));
            salCfg.vacDaysComp = nextComp;
            salCfg.vacDaysCompensated = nextComp;
            localStorage.setItem('myFinancesSalary', JSON.stringify(salCfg));
        }
    }

    const shouldApplyLibranza = !!quickIncomeContext?.isPayroll && (document.getElementById('quick-income-apply-libranza')?.checked !== false);
    let appliedLibranzas = [];

    if (shouldApplyLibranza) {
        if (isFutureMonth) {
            newTx.pendingLibranzas = true;
            newTx.payrollPeriod = periodVal;
            newTx.isBiweeklyPayroll = !!quickIncomeContext?.isBiweeklyPayroll;
        } else {
            appliedLibranzas = applyPayrollLibranzas(monthVal, periodVal, txDateObj, !!quickIncomeContext?.isBiweeklyPayroll);
            if (appliedLibranzas.length > 0) {
                newTx.linkedLibranzas = appliedLibranzas.map(l => ({
                    txId: l.txId, intTxId: l.intTxId, debtId: l.debtId, targetTxId: l.targetTxId,
                    pocketId: l.pocketId, pocketAmt: l.pocketAmt, quoteStep: l.quoteStep,
                    principal: l.principal, interest: l.interest, extraFees: l.extraFees
                }));
            }
        }
    }

    financeData.transactions.push(newTx);
    localStorage.setItem('myFinances', JSON.stringify(financeData));
    hasUnsavedChanges = false;
    document.getElementById('quick-income-modal')?.classList.add('hidden');
    if (quickIncomeContext?.isPayroll && !isFutureMonth && typeof window.triggerPayrollQuincenaAlert === 'function') {
        const txIsoDate = typeof toLocalIsoDateStr === 'function' ? toLocalIsoDateStr(txDateObj) : txDateObj.toLocaleDateString('en-CA');
        window.triggerPayrollQuincenaAlert(txIsoDate);
    }
    renderSalaryUI(false);
    renderPocketsView();
    updateDashboard();

    const statusMsg = isFutureMonth ? ' (programado para ese periodo)' : '';
    let libranzaMsg = '';
    if (appliedLibranzas.length > 0) {
        const details = appliedLibranzas.map(l => l.pocketId
            ? `- Ahorro ${stripLeadingEmoji(l.name)}: +${formatMoney(l.pocketAmt)} (${l.quoteLabel})`
            : `- Libranza ${stripLeadingEmoji(l.name)}: -${formatMoney(l.principal)} a capital (Cuota ${l.quoteLabel})`
        ).join('\n');
        libranzaMsg = `\n\nDescuentos aplicados automáticamente:\n${details}`;
    }
    alert(`✓ Ingreso de ${formatMoney(amount)} registrado en ${stripLeadingEmoji(getAccountObj(accountId).name)} para ${monthVal}${periodTag}${statusMsg}.${libranzaMsg}`);
});

const renderBonusSimulator = () => {
    const resultsBox = document.getElementById('sim-bonus-results');
    if (!resultsBox) return;
    const bonusAmt = parseMoneyInput(document.getElementById('sim-bonus-amount')?.value);
    const bonusType = document.getElementById('sim-bonus-type')?.value || 'non_salary';
    if (bonusAmt <= 0) {
        resultsBox.classList.add('hidden');
        resultsBox.innerHTML = '';
        return;
    }
    const salaryStr = localStorage.getItem('myFinancesSalary');
    const hasNonSalDOM = !!document.getElementById('profile-has-non-salary')?.checked;
    const nsItemsDOM = hasNonSalDOM ? getNonSalaryItemsFromDOM() : [];
    const parsedSalSim = salaryStr ? (typeof safeJsonParse === 'function' ? safeJsonParse(salaryStr, null) : (() => { try { return JSON.parse(salaryStr); } catch { return null; } })()) : null;
    const liveFreqSim = document.getElementById('profile-pay-frequency')?.value || parsedSalSim?.frequency || 'monthly';
    const config = (parsedSalSim && typeof parsedSalSim === 'object') ? parsedSalSim : {
        basicSalary: parseMoneyInput(document.getElementById('profile-basic-salary')?.value),
        frequency: liveFreqSim,
        payDay: document.getElementById('profile-pay-day')?.value || '30',
        biweeklyRetMode: document.getElementById('profile-biweekly-ret-mode')?.value || 'prorated',
        biweeklyLey1393Mode: document.getElementById('profile-biweekly-ley1393-mode')?.value || 'consolidated',
        hasNonSalary: hasNonSalDOM,
        nonSalaryItems: nsItemsDOM,
        nonSalary: summarizeNonSalaryForMonth(nsItemsDOM, hasNonSalDOM, currentDate, liveFreqSim).totalMonth,
        transportAuto: document.getElementById('profile-transport-auto')?.checked !== false,
        retProc: document.getElementById('profile-retefuente-proc')?.value || '1',
        retPct: parseMoneyInput(document.getElementById('profile-retefuente-pct')?.value) || 0,
        dedPrepaid: parseMoneyInput(document.getElementById('profile-ded-prepaid')?.value) || 0,
        dedHousing: parseMoneyInput(document.getElementById('profile-ded-housing')?.value) || 0,
        dedVoluntary: parseMoneyInput(document.getElementById('profile-ded-voluntary')?.value) || 0,
        dedDependents: !!document.getElementById('profile-ded-dependents')?.checked
    };
    const sim = simulateExtraBonus(config, bonusAmt, bonusType);
    const orderTag = sim.retOrder === 'first_payment' ? 'Primer pago' : 'En salario';
    const capTag = sim.retCapEval === 'annual' ? 'Tope Anual' : 'Tope Mensual';
    let alertsHtml = '';
    if (sim.retOrder === 'first_payment' && sim.salaryRetImpact > 0) {
        alertsHtml += `<div style="font-size:0.6562rem; color:var(--accent); margin-top:6px;">El bono consume primero el cupo exento; tu salario de fin de mes asumirá <b>+${formatMoney(sim.salaryRetImpact)}</b> de Retefuente.</div>`;
    }
    if (sim.triggeredLey1393) alertsHtml += `<div style="font-size:0.6562rem; color:#d97706; margin-top:6px; display:flex; align-items:flex-start; gap:5px;">${renderIcon('alert', 13)}<span><b>Ley 1393:</b> ${formatMoney(sim.deltaExcessLey1393)} suma a tu IBC.</span></div>`;
    if (sim.crossedFsp) alertsHtml += `<div style="font-size:0.6562rem; color:#d97706; margin-top:4px; display:flex; align-items:flex-start; gap:5px;">${renderIcon('alert', 13)}<span><b>Umbral FSP:</b> El bono activa aporte Solidaridad.</span></div>`;
    resultsBox.classList.remove('hidden');
    resultsBox.innerHTML = `<div class="glass-sub-box" style="font-size:0.6875rem;"><div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; padding-bottom:5px; border-bottom:1px dashed rgba(148,163,184,0.3);"><span style="color:var(--text-muted); font-size:0.625rem;">Regla aplicada:</span><span class="widget-badge" style="font-size:0.5938rem;">${orderTag} - ${capTag}</span></div><div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>Bono Bruto:</span><b>${formatMoney(sim.bonus)}</b></div><div style="display:flex; justify-content:space-between; margin-bottom:4px;"><span>(-) Salud/Pens/FSP:</span><span class="negative">-${formatMoney(sim.deltaSS)}</span></div><div style="display:flex; justify-content:space-between; margin-bottom:6px;"><span>(-) Retefuente en bono:</span><span class="negative">-${formatMoney(sim.deltaRet)}</span></div><div style="display:flex; justify-content:space-between; align-items:center; padding-top:6px; border-top:1px dashed rgba(148,163,184,0.35);"><div><span style="display:block; font-size:0.625rem; color:var(--text-muted);">Neto (Desc. ${String(sim.effectiveTaxRate).replace('.', ',')}%)</span><strong class="positive" style="font-size:0.9375rem;">${formatMoney(sim.netBonus)}</strong></div><button type="button" id="btn-reg-simulated-bonus" class="btn-confirm-pending" style="margin-top:0;">+ Registrar</button></div>${alertsHtml}</div>`;
    document.getElementById('btn-reg-simulated-bonus')?.addEventListener('click', () => {
        const salCat = financeData.categories.income.find(c => stripLeadingEmoji(c.name) === 'Salario / Nómina');
        openQuickIncomeModal({
            title: 'Registrar Bonificación',
            subtitle: 'Neto tras deducciones',
            category: salCat ? salCat.name : 'Salario / Nómina',
            description: bonusType === 'salary' ? 'Bonificación Salarial' : 'Bonificación Ocasional',
            amount: sim.netBonus
        });
    });
};
document.getElementById('sim-bonus-amount')?.addEventListener('input', renderBonusSimulator);
document.getElementById('sim-bonus-type')?.addEventListener('change', renderBonusSimulator);

const getLiveSalaryConfigForNegotiation = () => {
    const salaryStr = localStorage.getItem('myFinancesSalary');
    const parsed = salaryStr ? (typeof safeJsonParse === 'function' ? safeJsonParse(salaryStr, null) : (() => { try { return JSON.parse(salaryStr); } catch { return null; } })()) : null;
    const formBasic = parseCleanCOP(document.getElementById('profile-basic-salary')?.value);
    const baseObj = (parsed && typeof parsed === 'object') ? parsed : {};
    const isFormHydrated = formBasic > 0;
    const liveFreq = isFormHydrated
        ? (document.getElementById('profile-pay-frequency')?.value || baseObj.frequency || 'monthly')
        : (baseObj.frequency || document.getElementById('profile-pay-frequency')?.value || 'monthly');
    const livePayDay = isFormHydrated
        ? (document.getElementById('profile-pay-day')?.value || baseObj.payDay || '30')
        : (baseObj.payDay || '30');
    const liveBiRetMode = isFormHydrated
        ? (document.getElementById('profile-biweekly-ret-mode')?.value || baseObj.biweeklyRetMode || 'prorated')
        : (baseObj.biweeklyRetMode || 'prorated');
    const liveBiLey1393Mode = isFormHydrated
        ? (document.getElementById('profile-biweekly-ley1393-mode')?.value || baseObj.biweeklyLey1393Mode || 'consolidated')
        : (baseObj.biweeklyLey1393Mode || 'consolidated');
    const hasNonSalDOM = isFormHydrated && document.getElementById('profile-has-non-salary')
        ? !!document.getElementById('profile-has-non-salary').checked
        : !!baseObj.hasNonSalary;
    const nsItemsDOM = isFormHydrated
        ? (hasNonSalDOM ? getNonSalaryItemsFromDOM() : [])
        : (baseObj.nonSalaryItems || []);
    return {
        ...baseObj,
        basicSalary: isFormHydrated ? formBasic : round2(baseObj.basicSalary || 0),
        frequency: liveFreq,
        payDay: livePayDay,
        biweeklyRetMode: liveBiRetMode,
        biweeklyLey1393Mode: liveBiLey1393Mode,
        isIntegral: isFormHydrated && document.getElementById('profile-is-integral') ? !!document.getElementById('profile-is-integral').checked : !!baseObj.isIntegral,
        hasNonSalary: hasNonSalDOM,
        nonSalaryItems: nsItemsDOM,
        nonSalary: summarizeNonSalaryForMonth(nsItemsDOM, hasNonSalDOM, currentDate, liveFreq).totalMonth,
        transportAuto: document.getElementById('profile-transport-auto') ? document.getElementById('profile-transport-auto').checked !== false : (baseObj.transportAuto !== false),
        transportPayNet: document.getElementById('profile-transport-pay-net') ? document.getElementById('profile-transport-pay-net').checked !== false : (baseObj.transportPayNet !== false),
        transportInBenefits: document.getElementById('profile-transport-in-benefits') ? document.getElementById('profile-transport-in-benefits').checked !== false : (baseObj.transportInBenefits !== false),
        retProc: document.getElementById('profile-retefuente-proc')?.value || baseObj.retProc || '1',
        retPct: parseCleanCOP(document.getElementById('profile-retefuente-pct')?.value) || round2(baseObj.retPct || 0),
        dedPrepaid: parseCleanCOP(document.getElementById('profile-ded-prepaid')?.value) || round2(baseObj.dedPrepaid || 0),
        dedHousing: parseCleanCOP(document.getElementById('profile-ded-housing')?.value) || round2(baseObj.dedHousing || 0),
        dedVoluntary: parseCleanCOP(document.getElementById('profile-ded-voluntary')?.value) || round2(baseObj.dedVoluntary || 0),
        dedDependents: document.getElementById('profile-ded-dependents') ? !!document.getElementById('profile-ded-dependents').checked : !!baseObj.dedDependents,
                     dependentsCount: document.getElementById('profile-dependents-count') ? Math.max(1, Math.min(4, parseInt(document.getElementById('profile-dependents-count').value, 10) || 1)) : (baseObj.dependentsCount || 1),
                     workerType: document.getElementById('profile-worker-type') ? (document.getElementById('profile-worker-type').value === 'independent' ? 'independent' : 'employee') : (baseObj.workerType || 'employee'),
                     arlClass: document.getElementById('profile-arl-class') ? (parseInt(document.getElementById('profile-arl-class').value, 10) || 0) : (baseObj.arlClass || 0),
                     isPublicForce: document.getElementById('profile-is-public-force') ? !!document.getElementById('profile-is-public-force').checked : !!baseObj.isPublicForce,
                     dedElectronicInvoice: document.getElementById('profile-ded-electronic-inv') ? !!document.getElementById('profile-ded-electronic-inv').checked : !!baseObj.dedElectronicInvoice,
                     gmfEconomicCausality: document.getElementById('profile-gmf-causality') ? !!document.getElementById('profile-gmf-causality').checked : !!baseObj.gmfEconomicCausality
    };
};

const switchNegotiationModeAndKeepValue = (nextMode, preserveValue = false) => {
    const hiddenMode = document.getElementById('sim-neg-mode');
    if (!hiddenMode) return;
    hiddenMode.value = nextMode;
    document.querySelectorAll('#sim-neg-mode-segmented .segmented-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-neg-mode') === nextMode);
    });
    if (!preserveValue) {
        const amtInput = document.getElementById('sim-neg-amount');
        if (amtInput) amtInput.value = '';
    }
    renderNegotiationQuickChips();
    renderNegotiationSimulator();
};

const renderNegotiationQuickChips = () => {
    const chipsBox = document.getElementById('sim-neg-quick-chips');
    const labelEl = document.getElementById('sim-neg-amount-label');
    const inputEl = document.getElementById('sim-neg-amount');
    if (!chipsBox) return;

    const mode = document.getElementById('sim-neg-mode')?.value || 'from_net_total';
    const cfg = getLiveSalaryConfigForNegotiation();
    const curBasic = round2(cfg.basicSalary || 0);
    const curNet = curBasic > 0 ? calculateLaborMetrics({ ...cfg, basicSalary: curBasic, lastRaise: null, raiseSchedule: null }, currentDate).net : 0;

    const fmtChipCop = (val) => {
        if (typeof financeData !== 'undefined' && financeData?.useCompactNumbers) {
            return formatCompact(val);
        }
        const sym = financeData?.preferences?.showCurrencySymbol !== false ? '$\u00A0' : '';
        return `${sym}${Math.round(val).toLocaleString('es-CO')}`;
    };

    if (mode === 'from_net_total') {
        if (labelEl) labelEl.textContent = '¿A qué salario neto mensual quieres llegar? ($)';
        const stepSize = curNet >= 2500000 ? 500000 : 250000;
        const firstGoal = curNet > 0
            ? Math.ceil((curNet + stepSize * 0.3) / stepSize) * stepSize
            : 3000000;
        if (inputEl) inputEl.placeholder = `Ej. ${formatNumberInput(firstGoal)}`;
        const goals = [firstGoal, firstGoal + stepSize, firstGoal + stepSize * 2];
        chipsBox.innerHTML = goals.map(v => `
            <button type="button" class="mini-action-btn" data-neg-preset="${v}" style="padding:5px 10px; font-size:0.6875rem; font-weight:700;">
                Meta ${fmtChipCop(v)}
            </button>
        `).join('');
    } else if (mode === 'from_net_gain') {
        if (labelEl) labelEl.textContent = '¿Cuánto adicional quieres ganar libre al mes? ($)';
        if (inputEl) inputEl.placeholder = 'Ej. 500.000';
        const stepBase = curBasic > 0 ? Math.max(150000, Math.round((curBasic * 0.06) / 50000) * 50000) : 250000;
        const presets = [stepBase, stepBase * 2, stepBase * 3];
        chipsBox.innerHTML = presets.map(v => `
            <button type="button" class="mini-action-btn" data-neg-preset="${v}" style="padding:5px 10px; font-size:0.6875rem; font-weight:700;">
                +${fmtChipCop(v)} extra
            </button>
        `).join('');
    } else {
        if (labelEl) labelEl.textContent = 'Sueldo básico bruto ofrecido o a evaluar ($)';
        if (inputEl) inputEl.placeholder = curBasic > 0 ? `Ej. ${formatNumberInput(Math.round((curBasic * 1.12) / 10000) * 10000)}` : 'Ej. 5.500.000';
        if (curBasic > 0) {
            const pcts = [8, 12, 20];
            chipsBox.innerHTML = pcts.map(p => {
                const targetVal = Math.round((curBasic * (1 + p / 100)) / 1000) * 1000;
                return `<button type="button" class="mini-action-btn" data-neg-preset="${targetVal}" style="padding:5px 10px; font-size:0.6875rem; font-weight:700;">+${p}% (${fmtChipCop(targetVal)})</button>`;
            }).join('');
        } else {
            chipsBox.innerHTML = '';
        }
    }
};

const renderNegotiationSimulator = () => {
    const resultsBox = document.getElementById('sim-neg-results');
    if (!resultsBox) return;

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const mode = document.getElementById('sim-neg-mode')?.value || 'from_net_total';
    const rawVal = parseCleanCOP(document.getElementById('sim-neg-amount')?.value);
    if (rawVal <= 0 || typeof computeSalaryNegotiationSimulation !== 'function') {
        resultsBox.classList.add('hidden');
        resultsBox.innerHTML = '';
        return;
    }

    const cfg = getLiveSalaryConfigForNegotiation();
    if (round2(cfg.basicSalary || 0) <= 0) {
        resultsBox.classList.remove('hidden');
        resultsBox.innerHTML = `<div class="glass-sub-box" style="font-size:0.6875rem; color:var(--text-muted);">Configura primero tu <b>Sueldo Básico</b> arriba para calcular tu contraoferta exacta.</div>`;
        return;
    }

    const sim = computeSalaryNegotiationSimulation({ mode, inputAmount: rawVal, baseSalaryConfig: cfg });
    if (!sim) {
        resultsBox.classList.add('hidden');
        resultsBox.innerHTML = '';
        return;
    }

    if (sim.status === 'below_current_net') {
        resultsBox.classList.remove('hidden');
        resultsBox.innerHTML = `
            <div class="glass-sub-box" style="margin:0; padding:10px 12px; font-size:0.6875rem; line-height:1.45; border-color:rgba(245,158,11,0.35); background:rgba(245,158,11,0.07);">
                <strong style="color:#d97706; display:block; margin-bottom:3px;">Tu Salario Neto actual ya es ${formatMoney(sim.curMetrics.net)}</strong>
                <span style="color:var(--text-muted); display:block; margin-bottom:8px;">En <b>Neto Total</b> ingresa una meta superior a tu neto actual, o si buscabas sumar <b>+${formatMoney(rawVal)}</b> adicionales usa el botón abajo:</span>
                <button type="button" id="btn-switch-to-extra-net" class="mini-action-btn" style="color:var(--positive); border-color:rgba(16,185,129,0.35); font-weight:700;">Simular +${formatMoney(rawVal)} extra →</button>
            </div>
        `;
        document.getElementById('btn-switch-to-extra-net')?.addEventListener('click', () => {
            switchNegotiationModeAndKeepValue('from_net_gain', true);
        });
        return;
    }

    const pctSign = sim.basicDiff >= 0 ? '+' : '';
    const pctStr = `${pctSign}${String(sim.basicPct).replace('.', ',')}%`;
    const netSign = sim.netDiff >= 0 ? '+' : '';

    let modeHintBannerHtml = '';
    if (mode === 'from_net_gain' && rawVal > sim.curMetrics.net) {
        modeHintBannerHtml = `
            <div style="margin-bottom:8px; padding:7px 9px; border-radius:10px; background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.3); font-size:0.6562rem; line-height:1.35; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <span style="color:var(--text-muted);">Simulando <b>+${formatCompact(rawVal)} extra</b> (Neto ${formatCompact(sim.offerMetrics.net)}). ¿Querías <b>${formatCompact(rawVal)} netos en total</b>?</span>
                <button type="button" id="btn-switch-to-net-total" class="mini-action-btn" style="padding:4px 8px; font-size:0.625rem; font-weight:700; color:var(--accent); flex-shrink:0;">Ver Neto Total</button>
            </div>
        `;
    }

    let cliffBannerHtml = '';
    if (sim.fallsInCliffTrap && sim.breakEvenBasic) {
        cliffBannerHtml = `
            <div style="margin-top:8px; padding:8px 10px; border-radius:10px; background:rgba(239,68,68,0.09); border:1px solid rgba(239,68,68,0.3); font-size:0.6562rem; line-height:1.4;">
                <strong style="color:var(--negative); display:block; margin-bottom:2px;">Aumento con pérdida de liquidez mensual</strong>
                <span style="color:var(--text-muted);">Aunque el básico sube <b>+${formatMoney(sim.basicDiff)}</b>, tu pago neto cae <b class="negative">${formatMoney(sim.netDiff)}/mes</b>. Para no perder efectivo mensual debes pedir mínimo <b style="color:var(--text-main);">${formatMoney(sim.breakEvenBasic)}</b>.</span>
            </div>
        `;
    }

    const nonRedundantAlerts = Array.isArray(sim.legalAlerts)
        ? sim.legalAlerts.filter(al => !['crossed_fsp', 'fsp_step_up', 'art383_jump'].includes(al.code))
        : [];
    const alertsHtml = nonRedundantAlerts.length > 0
        ? `<div style="display:flex; flex-direction:column; gap:4px; margin-top:8px; padding-top:7px; border-top:1px dashed var(--border-color);">
            ${nonRedundantAlerts.map(al => {
                const col = al.kind === 'warn' ? '#d97706' : (al.kind === 'good' ? 'var(--positive)' : 'var(--accent)');
                return `<div style="font-size:0.6562rem; line-height:1.35;"><strong style="color:${col};">${esc(al.title)}:</strong> <span style="color:var(--text-muted);">${esc(al.detail)}</span></div>`;
            }).join('')}
        </div>`
        : '';

    let planBHtml = '';
    if (sim.nonSalaryAlt || sim.remoteAlt) {
        let itemsHtml = '';
        if (sim.nonSalaryAlt) {
            const ns = sim.nonSalaryAlt;
            const capBadge = ns.withinLey1393
                ? `<span class="widget-badge good" style="font-size:0.5625rem;">Dentro tope 40%</span>`
                : `<span class="widget-badge" style="font-size:0.5625rem; color:#d97706;">Excede tope 40%</span>`;
            itemsHtml += `
                <div style="padding:8px 9px; border-radius:10px; background:var(--card-bg); border:1px solid var(--border-color);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
                        <strong style="font-size:0.6875rem; color:var(--text-main);">Bono Fijo No Salarial (Art. 128)</strong>
                        ${capBadge}
                    </div>
                    <div style="font-size:0.6562rem; color:var(--text-muted); line-height:1.4;">
                        Un auxilio mensual de <b style="color:var(--positive);">${formatMoney(ns.requiredGross)}</b> te deja los mismos <b>+${formatMoney(ns.targetNetGain)}/mes</b> en cuenta${ns.grossSavedVsBasicRaise > 5000 ? ` (la empresa desembolsa <b>${formatMoney(ns.grossSavedVsBasicRaise)} menos</b> de bruto + ahorra prestaciones${(sim.offerMetrics.isReform2027 && !sim.offerMetrics.isIndependent && (sim.offerMetrics.employerExtraParafiscal23 || 0) > (sim.curMetrics.employerExtraParafiscal23 || 0)) ? ' y el 23% de aportes patronales sobre el exceso de 3 SMMLV' : ''})` : ''}.
                        ${ns.forfeitedAnnualBenefits > 0 ? `<span style="display:block; margin-top:2px; font-size:0.625rem; opacity:0.9;">Costo oculto para ti: no suma base para Primas, Cesantías ni Vacaciones (<b>-${formatMoney(ns.forfeitedAnnualBenefits)}/año</b>).</span>` : ''}
                    </div>
                </div>
            `;
        }
        if (sim.remoteAlt) {
            const rm = sim.remoteAlt;
            itemsHtml += `
                <div style="padding:8px 9px; border-radius:10px; background:var(--card-bg); border:1px solid var(--border-color);">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:3px;">
                        <strong style="font-size:0.6875rem; color:var(--text-main);">Equivalencia Trabajo Remoto</strong>
                        <span class="widget-badge" style="font-size:0.5625rem;">Tus datos 90d</span>
                    </div>
                    <div style="font-size:0.6562rem; color:var(--text-muted); line-height:1.4;">
                        Gastas ~<b>${formatMoney(rm.monthlyAvg)}/mes</b> en transporte y comidas de jornada. Negociar <b>2 días remotos/semana</b> libera ~<b class="positive">${formatMoney(rm.save2DaysWeek)}/mes</b> (equivale a un aumento bruto de <b>+${formatMoney(rm.equivGrossRaise2Days)}</b>).
                    </div>
                </div>
            `;
        }

        planBHtml = `
            <div style="margin-top:9px; padding-top:8px; border-top:1px dashed var(--border-color); display:flex; flex-direction:column; gap:6px;">
                <span style="font-size:0.625rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.3px;">Si dicen "No hay presupuesto salarial"</span>
                ${itemsHtml}
            </div>
        `;
    }

    const isSolvingGross = mode === 'from_net_total' || mode === 'from_net_gain';
    const heroTitle = isSolvingGross ? 'Básico Bruto que debes pedir' : 'Nuevo Neto Mensual en Cuenta';
    const heroValue = isSolvingGross ? formatMoney(sim.targetBasic) : formatMoney(sim.offerMetrics.net);
    const heroSub = isSolvingGross
        ? `Subida bruta: ${sim.basicDiff >= 0 ? '+' : ''}${formatMoney(sim.basicDiff)} (${pctStr})`
        : `Cambio en bolsillo: ${netSign}${formatMoney(sim.netDiff)}/mes`;

    resultsBox.classList.remove('hidden');
    resultsBox.innerHTML = `
        <div class="glass-sub-box" style="margin:0; padding:11px 12px; font-size:0.6875rem;">
            ${modeHintBannerHtml}
            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; padding-bottom:8px; border-bottom:1px dashed var(--border-color);">
                <div style="min-width:0;">
                    <span style="font-size:0.625rem; color:var(--text-muted); display:block;">${esc(heroTitle)}</span>
                    <strong class="${sim.fallsInCliffTrap ? 'negative' : 'positive'}" style="font-size:1.0312rem; font-weight:800; display:block; margin-top:1px; white-space:nowrap;">${heroValue}</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted); display:block; margin-top:1px;">${esc(heroSub)}</small>
                </div>
                ${sim.targetBasic > sim.curBasic ? `<button type="button" id="btn-use-neg-in-raise" class="btn-confirm-pending" style="margin-top:0; flex-shrink:0; white-space:nowrap;">Llevar a Aumento ↑</button>` : ''}
            </div>

            ${(() => {
                const fmtDedDelta = (d) => {
                    if (d > 0) return `<strong class="negative" style="white-space:nowrap;">-${formatMoney(d)}</strong>`;
                    if (d < 0) return `<strong class="positive" style="white-space:nowrap;">+${formatMoney(Math.abs(d))}</strong>`;
                    return `<span style="color:var(--text-muted); font-weight:700; white-space:nowrap;">$ 0,00</span>`;
                };

                const curFsp = round2(sim.curMetrics.fsp || 0);
                const newFsp = round2(sim.offerMetrics.fsp || 0);
                let fspSub = '';
                let fspRight = '';
                if (curFsp === 0 && newFsp === 0) {
                    fspSub = `A ${formatMoney(sim.fspMarginCOP)} del tope (${sim.fspThresholdSmmlv} SMMLV)`;
                    fspRight = `<span style="color:var(--text-muted); font-weight:700; white-space:nowrap;">No pagas ($ 0)</span>`;
                } else if (curFsp === 0 && newFsp > 0) {
                    fspSub = `<span style="color:#d97706;">Cruzas ${sim.fspThresholdSmmlv} SMMLV | 1% sobre tu IBC</span>`;
                    fspRight = `<strong class="negative" style="white-space:nowrap;">Sí, -${formatMoney(newFsp)}</strong>`;
                } else if (curFsp > 0 && newFsp === 0) {
                    fspSub = `<span style="color:var(--positive);">Bajas del tope de ${sim.fspThresholdSmmlv} SMMLV</span>`;
                    fspRight = `<strong class="positive" style="white-space:nowrap;">+${formatMoney(curFsp)}</strong>`;
                } else {
                    fspSub = `Ya activo: ${formatCompact(curFsp)} → ${formatCompact(newFsp)}`;
                    fspRight = fmtDedDelta(sim.deltaFsp);
                }

                const curRet = round2(sim.curMetrics.ret || 0);
            const newRet = round2(sim.offerMetrics.ret || 0);
            const uvtStr = String(sim.offerMetrics.numeroUVT || 0).replace('.', ',');
            const minRetUvt = sim.offerMetrics.isPublicForce ? 95 : (sim.offerMetrics.isReform2027 ? 65 : 95);
            const pfSuffix = sim.offerMetrics.isPublicForce ? ' · FF. MM.' : '';
            const curHRate = Number(sim.curMetrics.healthRatePct ?? (sim.curMetrics.isIndependent ? 12.5 : 4));
            const newHRate = Number(sim.offerMetrics.healthRatePct ?? (sim.offerMetrics.isIndependent ? 12.5 : 4));
            const fmtRate = (r) => String(r).replace('.', ',');
            const healthTitle = sim.offerMetrics.isIndependent
                ? (curHRate !== newHRate ? `Salud Indep. (${fmtRate(curHRate)}% → ${fmtRate(newHRate)}%)` : `Salud Indep. (${fmtRate(newHRate)}%)`)
                : (curHRate !== newHRate ? `Salud (${fmtRate(curHRate)}% → ${fmtRate(newHRate)}%)` : `Salud (${fmtRate(newHRate)}%)`);
            const pensionTitle = sim.offerMetrics.isIndependent ? 'Pensión Indep. (16%)' : 'Pensión (4%)';
            const deltaArl = round2((sim.offerMetrics.arl || 0) - (sim.curMetrics.arl || 0));
            const arlRowHtml = (sim.offerMetrics.isIndependent && ((sim.curMetrics.arl || 0) > 0 || (sim.offerMetrics.arl || 0) > 0))
                ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:5px; border-top:1px dashed var(--border-color);">
                    <div style="min-width:0;">
                        <span style="color:var(--text-main); font-weight:600;">ARL Riesgo ${sim.offerMetrics.arlClass} (${fmtRate(sim.offerMetrics.arlRatePct)}%)</span>
                        <small style="display:block; font-size:0.5938rem; color:var(--text-muted);">${formatCompact(sim.curMetrics.arl || 0)} → ${formatCompact(sim.offerMetrics.arl || 0)}</small>
                    </div>
                    ${fmtDedDelta(deltaArl)}
                </div>`
                : '';

            let retSub = '';
            let retRight = '';
            if (curRet === 0 && newRet === 0) {
                retSub = String(sim.offerMetrics.retProc) === '1'
                    ? `Base ${uvtStr} UVT (inicia > ${minRetUvt} UVT${pfSuffix})`
                    : 'Exento de retención';
                retRight = `<span style="color:var(--text-muted); font-weight:700; white-space:nowrap;">No pagas ($ 0)</span>`;
            } else if (curRet === 0 && newRet > 0) {
                const newBrPct = typeof getArt383MarginalRatePct === 'function'
                    ? getArt383MarginalRatePct(sim.offerMetrics.numeroUVT || 0, { isReform2027: sim.offerMetrics.isReform2027, isPublicForce: sim.offerMetrics.isPublicForce })
                    : 0;
                retSub = `<span style="color:#d97706;">Superas ${minRetUvt} UVT (${uvtStr} UVT${newBrPct > 0 ? ` · tramo ${newBrPct}%` : ''})</span>`;
                retRight = `<strong class="negative" style="white-space:nowrap;">Sí, -${formatMoney(newRet)}</strong>`;
            } else {
                const newBrPct = typeof getArt383MarginalRatePct === 'function'
                    ? getArt383MarginalRatePct(sim.offerMetrics.numeroUVT || 0, { isReform2027: sim.offerMetrics.isReform2027, isPublicForce: sim.offerMetrics.isPublicForce })
                    : 0;
                retSub = `${formatCompact(curRet)} → ${formatCompact(newRet)} (${uvtStr} UVT${newBrPct > 0 ? ` · ${newBrPct}%` : ''})`;
                retRight = fmtDedDelta(sim.deltaRet);
            }

                const fixedPayrollDed = round2((sim.offerMetrics.payrollDebtDeductions || 0) + (sim.offerMetrics.payrollSavingsDeductions || 0));
                const payrollDedRow = fixedPayrollDed > 0
                    ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.625rem; color:var(--text-muted);">
                        <span>Libranzas / ahorro nómina fijo:</span>
                        <span style="font-weight:700; white-space:nowrap;">-${formatMoney(fixedPayrollDed)}/mes</span>
                    </div>`
                    : '';

                return `
                    <div style="display:flex; flex-direction:column; gap:5px; margin-top:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span style="color:var(--text-muted); white-space:nowrap;">Básico:</span>
                            <b style="color:var(--text-main); white-space:nowrap;">${formatCompact(sim.curBasic)} → ${formatCompact(sim.targetBasic)}</b>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span style="color:var(--text-muted); white-space:nowrap;">Neto cuenta:</span>
                            <b class="${sim.netDiff >= 0 ? 'positive' : 'negative'}" style="white-space:nowrap;">${formatCompact(sim.curMetrics.net)} → ${formatCompact(sim.offerMetrics.net)}</b>
                        </div>
                        ${payrollDedRow}
                        ${sim.deltaTransport !== 0 ? `<div style="display:flex; justify-content:space-between; align-items:center; gap:8px;"><span style="color:var(--text-muted);">Aux. Transporte:</span><strong class="${sim.deltaTransport > 0 ? 'positive' : 'negative'}" style="white-space:nowrap;">${sim.deltaTransport > 0 ? '+' : '-'}${formatMoney(Math.abs(sim.deltaTransport))}</strong></div>` : ''}

                        <div style="margin:3px 0 2px 0; padding:8px 9px; border-radius:10px; background:var(--card-bg); border:1px solid var(--border-color); display:flex; flex-direction:column; gap:6px;">
                            <span style="font-size:0.5938rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.3px;">Impacto mensual en descuentos de ley</span>

                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                                <div style="min-width:0;">
                                    <span style="color:var(--text-main); font-weight:600;">${healthTitle}</span>
                                <small style="display:block; font-size:0.5938rem; color:var(--text-muted);">${formatCompact(sim.curMetrics.health)} → ${formatCompact(sim.offerMetrics.health)}</small>
                            </div>
                            ${fmtDedDelta(sim.deltaHealth)}
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:5px; border-top:1px dashed var(--border-color);">
                            <div style="min-width:0;">
                                <span style="color:var(--text-main); font-weight:600;">${pensionTitle}</span>
                                <small style="display:block; font-size:0.5938rem; color:var(--text-muted);">${formatCompact(sim.curMetrics.pension)} → ${formatCompact(sim.offerMetrics.pension)}</small>
                            </div>
                            ${fmtDedDelta(sim.deltaPension)}
                        </div>
                        ${arlRowHtml}

                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:5px; border-top:1px dashed var(--border-color);">
                                <div style="min-width:0;">
                                    <span style="color:var(--text-main); font-weight:600;">¿Fondo Solidaridad (FSP)?</span>
                                    <small style="display:block; font-size:0.5938rem; color:var(--text-muted); line-height:1.3;">${fspSub}</small>
                                </div>
                                ${fspRight}
                            </div>

                            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:5px; border-top:1px dashed var(--border-color);">
                                <div style="min-width:0;">
                                    <span style="color:var(--text-main); font-weight:600;">¿Retefuente?</span>
                                    <small style="display:block; font-size:0.5938rem; color:var(--text-muted); line-height:1.3;">${retSub}</small>
                                </div>
                                ${retRight}
                            </div>
                        </div>

                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:3px;">
                            <span style="color:var(--text-muted); white-space:nowrap;">Ganancia neta (${sim.basicDiff > 0 ? `efic. ${String(sim.netKeepPct).replace('.', ',')}%` : 'mes'}):</span>
                            <strong class="${sim.netDiff >= 0 ? 'positive' : 'negative'}" style="white-space:nowrap;">${netSign}${formatMoney(sim.netDiff)}/mes</strong>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <span style="color:var(--text-muted); white-space:nowrap;">Paquete anual (+Prest.):</span>
                            <strong class="${sim.annualTotalCompDiff >= 0 ? 'positive' : 'negative'}" style="white-space:nowrap;">${sim.annualTotalCompDiff >= 0 ? '+' : ''}${formatMoney(sim.annualTotalCompDiff)}/año</strong>
                        </div>
                    </div>
                `;
            })()}

            ${cliffBannerHtml}
            ${alertsHtml}
            ${planBHtml}
        </div>
    `;

    document.getElementById('btn-switch-to-net-total')?.addEventListener('click', () => {
        switchNegotiationModeAndKeepValue('from_net_total', true);
    });

    document.getElementById('btn-use-neg-in-raise')?.addEventListener('click', () => {
        const raiseInput = document.getElementById('raise-new-salary-input');
        const raiseAcc = document.getElementById('salary-raise-accordion');
        if (!raiseInput) return;
        window.setSalaryEditorialPane?.('config', false);
        raiseAcc?.setAttribute('open', 'open');
        raiseInput.value = formatNumberInput(sim.targetBasic);
        raiseInput.dispatchEvent(new Event('input', { bubbles: true }));
        requestAnimationFrame(() => raiseAcc?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    });
};

document.getElementById('sim-neg-mode-segmented')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-neg-mode]');
    if (!btn) return;
    const nextMode = btn.getAttribute('data-neg-mode');
    const hiddenMode = document.getElementById('sim-neg-mode');
    if (!hiddenMode || hiddenMode.value === nextMode) return;
    hiddenMode.value = nextMode;
    document.querySelectorAll('#sim-neg-mode-segmented .segmented-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-neg-mode') === nextMode);
    });
    const amtInput = document.getElementById('sim-neg-amount');
    if (amtInput) amtInput.value = '';
    renderNegotiationQuickChips();
    renderNegotiationSimulator();
});

document.getElementById('sim-neg-quick-chips')?.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-neg-preset]');
    if (!chip) return;
    const presetVal = parseFloat(chip.getAttribute('data-neg-preset')) || 0;
    const amtInput = document.getElementById('sim-neg-amount');
    if (amtInput && presetVal > 0) {
        amtInput.value = formatNumberInput(presetVal);
        renderNegotiationSimulator();
    }
});

document.getElementById('sim-neg-amount')?.addEventListener('input', renderNegotiationSimulator);
document.getElementById('salary-negotiation-accordion')?.addEventListener('toggle', (e) => {
    if (e.target.open) {
        renderNegotiationQuickChips();
        renderNegotiationSimulator();
    }
});

const toggleBiweeklyModeVisibility = () => {
    const freq = document.getElementById('profile-pay-frequency')?.value || 'monthly';
    const isBi = freq === 'biweekly';
    const biweeklyGroup = document.getElementById('biweekly-ret-mode-group');
    if (biweeklyGroup) biweeklyGroup.classList.toggle('hidden', !isBi);
    const hasNonSal = !!document.getElementById('profile-has-non-salary')?.checked;
    const ley1393Group = document.getElementById('biweekly-ley1393-mode-group');
    if (ley1393Group) ley1393Group.classList.toggle('hidden', !(isBi && hasNonSal));
};
document.getElementById('profile-pay-frequency')?.addEventListener('change', toggleBiweeklyModeVisibility);

// Respaldo defensivo solo si js/nomina-co.js no expuso getResolvedSalaryPayDays
if (typeof window.getResolvedSalaryPayDays !== 'function') {
    window.getResolvedSalaryPayDays = (config = {}, year = currentDate.getFullYear(), monthIdx = currentDate.getMonth()) => {
        if (typeof globalThis.LumenNominaCO?.getResolvedSalaryPayDays === 'function') {
            return globalThis.LumenNominaCO.getResolvedSalaryPayDays(config, year, monthIdx);
        }
        const norm = new Date(year, monthIdx, 1);
        const lastDay = new Date(norm.getFullYear(), norm.getMonth() + 1, 0).getDate();
        const isBiweekly = config?.frequency === 'biweekly';
        return isBiweekly ? [Math.min(15, lastDay), Math.min(30, lastDay)] : [Math.min(30, lastDay)];
    };
}

const syncCustomPayDaysUI = () => {
    const paySelect = document.getElementById('profile-pay-day');
    if (paySelect && !paySelect.querySelector('option[value="antepenultimate"]')) {
        const penOpt = paySelect.querySelector('option[value="penultimate"]');
        const newOpt = document.createElement('option');
        newOpt.value = 'antepenultimate';
        newOpt.textContent = 'Antepenúltimo día hábil';
        if (penOpt) paySelect.insertBefore(newOpt, penOpt);
        else paySelect.appendChild(newOpt);
    }

    const freq = document.getElementById('profile-pay-frequency')?.value || 'monthly';
    const payDayMode = paySelect?.value || '30';
    const group = document.getElementById('custom-pay-days-group');
    const day2Wrap = document.getElementById('custom-pay-day-2-wrap');
    const lbl1 = document.getElementById('label-custom-pay-day-1');
    const inp1 = document.getElementById('profile-custom-pay-day-1');
    const inp2 = document.getElementById('profile-custom-pay-day-2');

    // Sincronizar etiqueta visible del botón Bento de Día de Pago
    const bentoTrig = document.getElementById('bento-trigger-profile-pay-day');
    if (bentoTrig && paySelect) {
        const selOpt = paySelect.options[paySelect.selectedIndex];
        const txtSpan = bentoTrig.querySelector('.bento-trigger-text');
        if (selOpt && txtSpan) txtSpan.textContent = selOpt.textContent;
    }

    if (group) {
        const isCustom = payDayMode === 'custom';
        const isBiweekly = freq === 'biweekly';
        group.classList.toggle('hidden', !isCustom);
        if (day2Wrap) day2Wrap.classList.toggle('hidden', !(isCustom && isBiweekly));
        if (lbl1) lbl1.innerText = isBiweekly ? '1ra Quincena (1-31)' : 'Día de Pago (1-31)';
        if (inp1) inp1.placeholder = isBiweekly ? 'Ej. 5' : 'Ej. 28';
        if (inp2) inp2.placeholder = 'Ej. 20';
    }

    // Vista previa dinámica de fechas reales calculadas para este mes y el próximo
    const anchorRow = paySelect?.closest('.form-row') || paySelect?.closest('.form-group');
    if (anchorRow) {
        let hintEl = document.getElementById('salary-resolved-payday-hint');
        if (!hintEl) {
            hintEl = document.createElement('small');
            hintEl.id = 'salary-resolved-payday-hint';
            hintEl.style.cssText = 'display:block; font-size:0.6875rem; color:var(--text-muted); margin:-4px 0 12px 2px; line-height:1.35;';
            anchorRow.insertAdjacentElement('afterend', hintEl);
        }

        if (payDayMode === 'antepenultimate' || payDayMode === 'penultimate' || payDayMode === 'last') {
            const nowDt = new Date();
            const nextDt = new Date(nowDt.getFullYear(), nowDt.getMonth() + 1, 1);
            const tempCfg = { frequency: freq, payDay: payDayMode };
            const currDays = window.getResolvedSalaryPayDays(tempCfg, nowDt.getFullYear(), nowDt.getMonth());
            const nextDays = window.getResolvedSalaryPayDays(tempCfg, nextDt.getFullYear(), nextDt.getMonth());
            const fmtList = (days, y, m) => days.map(d => {
                const dt = new Date(y, m, d);
                const wd = dt.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '');
                const mo = dt.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
                return `${wd} ${d} ${mo}`;
            }).join(' y ');

            const ruleTag = (payDayMode === 'antepenultimate' || payDayMode === 'penultimate') ? ' <span class="widget-badge neutral" style="font-size:0.5938rem; padding:1px 6px; margin-left:2px;">Hábil CO</span>' : '';
            hintEl.style.cssText = 'display:flex; flex-wrap:wrap; align-items:center; gap:4px 8px; font-size:0.6875rem; color:var(--text-muted); margin:6px 0 12px 2px; line-height:1.4;';
            hintEl.classList.remove('hidden');
            hintEl.innerHTML = `<span>Este mes: <b style="color:var(--accent);">${fmtList(currDays, nowDt.getFullYear(), nowDt.getMonth())}</b></span><span>- </span><span>Próx.: <b style="color:var(--text-main);">${fmtList(nextDays, nextDt.getFullYear(), nextDt.getMonth())}</b></span>${ruleTag}`;
        } else {
            hintEl.classList.add('hidden');
            hintEl.innerHTML = '';
        }
    }
};
document.getElementById('profile-pay-day')?.addEventListener('change', syncCustomPayDaysUI);
document.getElementById('profile-pay-frequency')?.addEventListener('change', syncCustomPayDaysUI);
const syncProfileIntegralSalaryUI = (forcedChecked = null) => {
    const basicInp = document.getElementById('profile-basic-salary');
    if (!basicInp) return;
    const anchor = basicInp.closest('.form-row') || basicInp.closest('.form-group');
    if (!anchor) return;

    let card = document.getElementById('profile-integral-salary-card');
    if (!card) {
        card = document.createElement('div');
        card.id = 'profile-integral-salary-card';
        card.className = 'integral-salary-card hidden';
        card.innerHTML = `
            <label class="integral-salary-check-row">
                <input type="checkbox" id="profile-is-integral">
                <div class="integral-salary-copy">
                    <strong>Es Salario Integral (Art. 132 CST)</strong>
                    <small id="profile-integral-sub">Cotiza seguridad social sobre el 70% e incluye prima, cesantías e intereses en el 30% prestacional.</small>
                </div>
            </label>
        `;
        anchor.insertAdjacentElement('afterend', card);

        card.addEventListener('change', (ev) => {
            if (ev.target && ev.target.id === 'profile-is-integral') {
                syncProfileIntegralSalaryUI();
                if (typeof renderNegotiationSimulator === 'function') renderNegotiationSimulator();
                if (typeof renderBonusSimulator === 'function') renderBonusSimulator();
            }
        });
    }

    const chk = document.getElementById('profile-is-integral');
    const subEl = document.getElementById('profile-integral-sub');
    if (forcedChecked !== null && chk) {
        chk.checked = Boolean(forcedChecked);
    }

    const params = typeof getTaxParams === 'function' ? getTaxParams() : { smmlv: 1750905 };
    const smmlv = round2(params?.smmlv || 1750905);
    const min13 = round2(smmlv * 13);
    const curBasic = parseCleanCOP(basicInp.value);

    if (curBasic < min13) {
        card.classList.add('hidden');
        if (chk) chk.checked = false;
        return;
    }

    card.classList.remove('hidden');
    const isChecked = Boolean(chk?.checked);
    const ibc70 = Math.min(round2(curBasic * 0.70), round2(smmlv * 25));
    const factor30 = round2(curBasic * 0.30);

    if (subEl) {
        subEl.innerHTML = isChecked
            ? `IBC Seguridad Social (70%): <b class="privacy-sensitive">${formatMoney(ibc70)}</b> · Factor prestacional (30%): <b class="privacy-sensitive">${formatMoney(factor30)}</b>. Prima y cesantías quedan en $ 0; vacaciones al 100%.`
            : `Detectamos ≥ 13 SMMLV (${formatMoney(min13)}). Márcalo si tu contrato está pactado como Salario Integral.`;
    }
};

document.getElementById('profile-basic-salary')?.addEventListener('input', () => syncProfileIntegralSalaryUI());

const salSectionObsEl = document.getElementById('profile-salary-view');
if (salSectionObsEl) {
    new MutationObserver(() => {
        if (!salSectionObsEl.classList.contains('hidden')) {
            syncCustomPayDaysUI();
            syncProfileIntegralSalaryUI();
        }
    }).observe(salSectionObsEl, { attributes: true, attributeFilter: ['class'] });
}

let renderSalaryUI = (shouldSyncBudget = false) => {
    const salaryStr = localStorage.getItem('myFinancesSalary'); if (!salaryStr) { syncProfileIntegralSalaryUI(false); return; }
    const config = typeof safeJsonParse === 'function'
        ? safeJsonParse(salaryStr, null)
        : (() => { try { return JSON.parse(salaryStr); } catch (_) { return null; } })();
    if (!config || typeof config !== 'object') return;
    if (document.getElementById('profile-basic-salary') && document.activeElement !== document.getElementById('profile-basic-salary')) {
        document.getElementById('profile-basic-salary').value = config.basicSalary ? formatNumberInput(config.basicSalary) : '';
    }
    syncProfileIntegralSalaryUI(Boolean(config.isIntegral));
    
    // Migración automática si tenía un valor único anterior y sincronización de la lista dinámica
    if (!Array.isArray(config.nonSalaryItems)) {
        config.nonSalaryItems = config.nonSalary > 0
            ? [{ id: 'ns_legacy', name: 'Bonos / No Salarial', amount: round2(config.nonSalary), month: 'all', taxable: true }]
            : [];
    }
    const hasNonSal = config.hasNonSalary !== undefined ? !!config.hasNonSalary : config.nonSalaryItems.length > 0;
    const hasNonSalCheck = document.getElementById('profile-has-non-salary');
    if (hasNonSalCheck) hasNonSalCheck.checked = hasNonSal;
    if (document.getElementById('profile-transport-auto')) document.getElementById('profile-transport-auto').checked = config.transportAuto !== false;
    if (document.getElementById('profile-transport-pay-net')) document.getElementById('profile-transport-pay-net').checked = config.transportPayNet !== false;
    if (document.getElementById('profile-transport-in-benefits')) document.getElementById('profile-transport-in-benefits').checked = config.transportInBenefits !== false;
    if (document.getElementById('profile-ded-prepaid')) document.getElementById('profile-ded-prepaid').value = config.dedPrepaid ? formatNumberInput(config.dedPrepaid) : '';
    if (document.getElementById('profile-ded-housing')) document.getElementById('profile-ded-housing').value = config.dedHousing ? formatNumberInput(config.dedHousing) : '';
    if (document.getElementById('profile-ded-voluntary')) document.getElementById('profile-ded-voluntary').value = config.dedVoluntary ? formatNumberInput(config.dedVoluntary) : '';
    if (document.getElementById('profile-ded-dependents')) document.getElementById('profile-ded-dependents').checked = !!config.dedDependents;
    const vacTakenEl = document.getElementById('profile-vac-days-taken');
    if (vacTakenEl && document.activeElement !== vacTakenEl) {
        vacTakenEl.value = config.vacDaysTaken ?? 0;
    }
    const vacCompEl = document.getElementById('profile-vac-days-comp');
    if (vacCompEl && document.activeElement !== vacCompEl) {
        vacCompEl.value = config.vacDaysCompensated ?? config.vacDaysComp ?? 0;
    }
    const activeProc = config.retProc !== undefined ? String(config.retProc) : '1';
    if (document.getElementById('profile-retefuente-proc')) {
        document.getElementById('profile-retefuente-proc').value = activeProc;
        if (activeProc === '2') {
            document.getElementById('proc2-pct-group')?.classList.remove('hidden');
            if (document.getElementById('profile-retefuente-pct')) document.getElementById('profile-retefuente-pct').value = config.retPct ? formatNumberInput(config.retPct) : '';
        } else {
            document.getElementById('proc2-pct-group')?.classList.add('hidden');
        }
    }
    if (config.startDate && document.getElementById('profile-start-date')) document.getElementById('profile-start-date').value = config.startDate;
    if (document.getElementById('profile-pay-frequency')) document.getElementById('profile-pay-frequency').value = config.frequency || 'monthly';
    if (document.getElementById('profile-pay-day')) document.getElementById('profile-pay-day').value = config.payDay || '30';
    if (document.getElementById('profile-custom-pay-day-1')) {
        document.getElementById('profile-custom-pay-day-1').value = config.customPayDay1 || (config.frequency === 'biweekly' ? 15 : 30);
    }
    if (document.getElementById('profile-custom-pay-day-2')) {
        document.getElementById('profile-custom-pay-day-2').value = config.customPayDay2 || 30;
    }
    if (document.getElementById('profile-biweekly-ret-mode')) document.getElementById('profile-biweekly-ret-mode').value = config.biweeklyRetMode || 'prorated';
    const biLeySel = document.getElementById('profile-biweekly-ley1393-mode');
    if (biLeySel) {
        biLeySel.value = config.biweeklyLey1393Mode === 'per_cut_reconcile' ? 'per_cut_reconcile' : 'consolidated';
        if (typeof window.syncBentoSelect === 'function') {
            try { window.syncBentoSelect(biLeySel); } catch (_e) {}
        }
    }
    if (document.getElementById('profile-sync-budget')) document.getElementById('profile-sync-budget').checked = config.syncBudget !== false;
    toggleBiweeklyModeVisibility();
    syncCustomPayDaysUI();
    renderNonSalaryItemsUI(config.nonSalaryItems, hasNonSal, currentDate);

    const compDays = round2(config.vacDaysCompensated || config.vacDaysComp || 0);
    const effectiveVacationConfig = {
        ...config,
        _combinedVacDays: true,
        vacDaysComp: compDays,
        vacDaysTaken: round2((config.vacDaysTaken || 0) + compDays)
    };
    const metrics = calculateLaborMetrics(effectiveVacationConfig, currentDate), tabMonthly = document.getElementById('salary-tab-monthly');
    if (tabMonthly) {
        const isBiweekly = config.frequency === 'biweekly';
        
        const totalDev = round2(metrics.basic + metrics.nonSalary + metrics.effectiveTransport);
        document.getElementById('colilla-basic').innerText = formatMoney(metrics.basic);
        document.getElementById('colilla-non-salary').innerText = formatMoney(metrics.nonSalary);
        document.getElementById('colilla-transport').innerText = formatMoney(metrics.effectiveTransport);
        document.getElementById('colilla-total-dev').innerText = formatMoney(totalDev);

        const totalDed = round2(metrics.health + metrics.pension + metrics.fsp + metrics.ret);
        document.getElementById('colilla-health').innerText = `-${formatMoney(metrics.health)}`;
        document.getElementById('colilla-pension').innerText = `-${formatMoney(metrics.pension)}`;
        document.getElementById('colilla-fsp').innerText = `-${formatMoney(metrics.fsp)}`;
        document.getElementById('colilla-ret').innerText = `-${formatMoney(metrics.ret)}`;
        document.getElementById('colilla-total-ded').innerText = `-${formatMoney(totalDed)}`;
        
        const fspPctCalc = (metrics.ibc > 0 && metrics.fsp > 0) ? round2((metrics.fsp / metrics.ibc) * 100) : 0;
        const fspLabel = document.getElementById('colilla-fsp-label');
        if (fspLabel) fspLabel.innerText = `FSP (${String(fspPctCalc).replace('.', ',')}%):`;
        
        const retLabel = document.getElementById('colilla-ret-label');
        if (retLabel) retLabel.innerText = metrics.retProc === '0' ? 'Retefuente (Exenta):' : `Retefuente (${String(metrics.numeroUVT || 0).replace('.', ',')} UVT):`;

        const mId = getMonthId(currentDate);
        let advances = 0;
        financeData.transactions.forEach(t => {
            if (!t.isDeleted && getTxMonthId(t) === mId && t.type === 'income' && stripLeadingEmoji(t.category) === 'Salario / Nómina' && t.subcategory === 'Anticipo' && t.status !== 'pending') {
                advances = round2(advances + round2(t.amount));
            }
        });
        const advContainer = document.getElementById('salary-advances-container');
        if (advContainer) {
            if (advances > 0) {
                advContainer.innerHTML = `<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:12px; padding:9px 12px; background:rgba(239, 68, 68, 0.08); border:1px dashed rgba(239, 68, 68, 0.3); border-radius:12px;"><div style="min-width:0;"><span style="display:block; font-size:0.7188rem; color:var(--text-main); font-weight:600;">Anticipos registrados este mes</span><small style="display:block; font-size:0.625rem; color:var(--text-muted);">Ya descontados del saldo a recibir arriba</small></div><strong class="negative" style="font-size:0.8438rem; white-space:nowrap; flex-shrink:0;">-${formatMoney(advances)}</strong></div>`;
            } else {
                advContainer.innerHTML = '';
            }
        }

        const dedBox = document.getElementById('salary-payroll-deductions-box');
        const dedList = document.getElementById('salary-payroll-deductions-list');
        const escSal = window.escapeHtml || ((s) => String(s ?? ''));
        let dedHtml = '';
        
        financeData.customAccounts.forEach(acc => {
            if (acc.category === 'debt' && acc.payrollDeduction && currentBalances[acc.id] > 0) {
                const qInfo = getDebtMonthlyQuotaBreakdown(acc, currentBalances[acc.id]);
                dedHtml += `<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.6875rem;"><span style="color:var(--text-muted); display:inline-flex; align-items:center; gap:5px;">${renderIcon('briefcase', 12)} ${escSal(stripLeadingEmoji(acc.name))}</span><strong class="negative">-${formatMoney(qInfo.totalQuota)}</strong></div>`;
            }
        });
        
        (financeData.pockets || []).forEach(p => {
            if (p.payrollDeduction) {
                const q = getPocketPayrollMonthlyQuota(p, currentDate);
                if (q > 0) dedHtml += `<div style="display:flex; justify-content:space-between; align-items:center; font-size:0.6875rem;"><span style="color:var(--text-muted); display:inline-flex; align-items:center; gap:5px;">${renderIcon('piggy', 12)} ${escSal(stripLeadingEmoji(p.name))}</span><strong style="color:var(--accent);">-${formatMoney(q)}</strong></div>`;
            }
        });

        if (dedBox && dedList) {
            if (dedHtml) {
                dedBox.classList.remove('hidden');
                dedList.innerHTML = dedHtml;
            } else {
                dedBox.classList.add('hidden');
            }
        }

        let alertsHtml = '';
        if (metrics.excessNonSalary > 0) {
            alertsHtml += `<div style="background:rgba(245,158,11,0.12); border:1px solid rgba(245,158,11,0.3); border-radius:10px; padding:8px 10px; margin-bottom:12px; font-size:0.6875rem; color:#d97706; display:flex; align-items:flex-start; gap:6px;">${renderIcon('alert', 14)}<span><b>Ley 1393 (${metrics.params.nonSalaryCapPct}%):</b> Tus bonos exceden el tope en <b>${formatMoney(metrics.excessNonSalary)}</b>, tu IBC sube a <b>${formatMoney(metrics.ibc)}</b>.</span></div>`;
        }
        if (isBiweekly) {
            const [d1, d2] = window.getResolvedSalaryPayDays(config, currentDate.getFullYear(), currentDate.getMonth());
            const nsBreakCard = typeof globalThis.resolveNonSalaryMonthBreakdown === 'function'
                ? globalThis.resolveNonSalaryMonthBreakdown(effectiveVacationConfig, currentDate.getMonth())
                : null;
            const ns1Q = round2(metrics.nonSalary1Q ?? nsBreakCard?.total1Q ?? 0);
            const ns2Q = round2(metrics.nonSalary2Q ?? nsBreakCard?.total2Q ?? 0);
            const hasAnyNs = (ns1Q > 0 || ns2Q > 0);
            const h1Q = round2(metrics.health1Q ?? ((metrics.health || 0) / 2));
            const h2Q = round2(metrics.health2Q ?? ((metrics.health || 0) - h1Q));
            const p1Q = round2(metrics.pension1Q ?? ((metrics.pension || 0) / 2));
            const p2Q = round2(metrics.pension2Q ?? ((metrics.pension || 0) - p1Q));
            const f1Q = round2(metrics.fsp1Q ?? ((metrics.fsp || 0) / 2));
            const f2Q = round2(metrics.fsp2Q ?? ((metrics.fsp || 0) - f1Q));
            const arl1QVal = round2(metrics.arl1Q ?? ((metrics.arl || 0) / 2));
            const arl2QVal = round2(metrics.arl2Q ?? ((metrics.arl || 0) - arl1QVal));
            const ss1QVal = round2(metrics.ss1Q ?? (h1Q + p1Q + f1Q + arl1QVal));
            const ss2QVal = round2(metrics.ss2Q ?? (h2Q + p2Q + f2Q + arl2QVal));
            const isAsymQ = Math.abs(ns1Q - ns2Q) >= 1 || Math.abs(ss1QVal - ss2QVal) >= 1;
            const totBiNet = round2((metrics.net1Q || 0) + (metrics.net2Q || 0));
            const q1SharePct = totBiNet > 0 ? Math.round(((metrics.net1Q || 0) / totBiNet) * 100) : 50;
            const biBadgeLabel = isAsymQ
                ? `${q1SharePct}% / ${100 - q1SharePct}%${metrics.biweeklyRetMode === 'second_half' ? ' · Ret. 2Q' : ''}`
                : (metrics.biweeklyRetMode === 'second_half' ? 'Ret. en 2Q' : '50% / 50%');
            const fmtDedLine = (label, val) => {
                const v = round2(val || 0);
                const valHtml = v < 0
                    ? `<span class="positive">+${formatMoney(Math.abs(v))} dev.</span>`
                    : (v > 0 ? `<span class="negative">-${formatMoney(v)}</span>` : formatMoney(0));
                return `<small style="font-size:0.5938rem; margin-top:2px; color:var(--text-muted); display:block; font-variant-numeric:tabular-nums;">${label}: ${valHtml}</small>`;
            };
            const basic1QVal = round2((metrics.basic || 0) / 2);
            const basic2QVal = round2((metrics.basic || 0) - basic1QVal);
            const transpTotal = round2(metrics.effectiveTransport || 0);
            const transp1QVal = round2(transpTotal / 2);
            const transp2QVal = round2(transpTotal - transp1QVal);
            const debtDedTot = round2(metrics.payrollDebtDeductions || 0);
            const savDedTot = round2(metrics.payrollSavingsDeductions || 0);
            const payDedTot = round2(debtDedTot + savDedTot);
            const payDed1Q = round2(payDedTot / 2);
            const payDed2Q = round2(payDedTot - payDed1Q);
            const payDedLabel = (debtDedTot > 0 && savDedTot > 0)
                ? 'Desc. nómina'
                : (debtDedTot > 0 ? 'Libranzas' : 'Ahorro nómina');
            const fmtAddLine = (label, val) => `<small style="font-size:0.5938rem; margin-top:2px; color:var(--text-muted); display:block; font-variant-numeric:tabular-nums;">${label}: <span style="color:var(--text-main); font-weight:700;">${formatMoney(val)}</span></small>`;
            const sal1Line = fmtAddLine('Salario', basic1QVal) + (transpTotal > 0 ? fmtAddLine('Aux. transp.', transp1QVal) : '');
            const sal2Line = fmtAddLine('Salario', basic2QVal) + (transpTotal > 0 ? fmtAddLine('Aux. transp.', transp2QVal) : '');
            const ns1Line = hasAnyNs ? fmtAddLine('No salarial', ns1Q) : '';
            const ns2Line = hasAnyNs ? fmtAddLine('No salarial', ns2Q) : '';
            const hasFspAny = Math.abs(metrics.fsp || 0) >= 0.01 || Math.abs(f1Q) >= 0.01 || Math.abs(f2Q) >= 0.01;
            const hasArlAny = Math.abs(metrics.arl || 0) >= 0.01 || Math.abs(arl1QVal) >= 0.01 || Math.abs(arl2QVal) >= 0.01;
            const ss1Lines = fmtDedLine('Salud', h1Q) + fmtDedLine('Pensión', p1Q) + (hasFspAny ? fmtDedLine('FSP', f1Q) : '') + (hasArlAny ? fmtDedLine('ARL', arl1QVal) : '');
            const ss2Lines = fmtDedLine('Salud', h2Q) + fmtDedLine('Pensión', p2Q) + (hasFspAny ? fmtDedLine('FSP', f2Q) : '') + (hasArlAny ? fmtDedLine('ARL', arl2QVal) : '');
            const lib1Line = payDedTot > 0 ? fmtDedLine(payDedLabel, payDed1Q) : '';
            const lib2Line = payDedTot > 0 ? fmtDedLine(payDedLabel, payDed2Q) : '';
            const rec2Q = round2(metrics.ley1393SsReconcile2Q || 0);
            let reconcileNoteHtml = '';
            if (metrics.biweeklyLey1393Mode === 'per_cut_reconcile' && Math.abs(rec2Q) >= 1) {
                const ssMonthTot = round2((metrics.health || 0) + (metrics.pension || 0) + (metrics.fsp || 0) + (metrics.arl || 0));
                reconcileNoteHtml = rec2Q > 0
                    ? `<div style="margin-top:8px; padding-top:7px; border-top:1px dashed rgba(148,163,184,0.3); font-size:0.625rem; color:var(--positive); line-height:1.35;"><b>Ajuste Ley 1393 en 2Q:</b> +${formatMoney(rec2Q)} a favor en Seg. Social tras consolidar el mes (PILA total: ${formatMoney(ssMonthTot)}).</div>`
                    : `<div style="margin-top:8px; padding-top:7px; border-top:1px dashed rgba(148,163,184,0.3); font-size:0.625rem; color:#d97706; line-height:1.35;"><b>Ajuste PILA en 2Q:</b> +${formatMoney(Math.abs(rec2Q))} en Seg. Social al consolidar el mes (PILA total: ${formatMoney(ssMonthTot)}).</div>`;
            }
            alertsHtml += `<div class="glass-sub-box" style="margin-bottom:12px; border-color:rgba(139,92,246,0.3); padding:10px 12px;"><div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;"><span style="font-size:0.7188rem; font-weight:700; color:var(--accent); display:inline-flex; align-items:center; gap:5px;">${renderIcon('calendar', 13)} Distribución Quincenal</span><span class="widget-badge" style="font-size:0.5938rem;">${biBadgeLabel}</span></div><div class="debt-metrics-grid" style="margin-bottom:0;"><div class="debt-metric-cell"><small>1ra Quincena (Día ${d1})</small><strong class="positive">${formatMoney(metrics.net1Q)}</strong><div class="sal-q-breakdown">${sal1Line}${ns1Line}${ss1Lines}${fmtDedLine('Retefuente', metrics.ret1Q)}${lib1Line}</div></div><div class="debt-metric-cell"><small>2da Quincena (Día ${d2})</small><strong class="positive">${formatMoney(metrics.net2Q)}</strong><div class="sal-q-breakdown">${sal2Line}${ns2Line}${ss2Lines}${fmtDedLine('Retefuente', metrics.ret2Q)}${lib2Line}</div></div></div>${reconcileNoteHtml}</div>`;
        }
        const alertsContainer = document.getElementById('salary-dynamic-alerts');
        if (alertsContainer) alertsContainer.innerHTML = alertsHtml;

        const depBody = document.getElementById('salary-ret-depuration-body');
        if (depBody) {
            depBody.innerHTML = `
                <div style="display:flex; justify-content:space-between;"><span>Ingresos Brutos Laborales:</span><b>${formatMoney(metrics.ingresosBrutos)}</b></div>
                <div style="display:flex; justify-content:space-between;"><span>(-) Salud/Pens/FSP:</span><span class="negative">-${formatMoney(metrics.incrngo)}</span></div>
                <div style="display:flex; justify-content:space-between; border-top:1px dashed rgba(148,163,184,0.3); padding-top:3px;"><span>Renta Líquida:</span><b>${formatMoney(metrics.rentaLiquida)}</b></div>
                <div style="display:flex; justify-content:space-between;"><span>(-) Alivios Art.387 + AFC:</span><span class="positive">-${formatMoney(round2(metrics.totalDeduccionesArt387 + metrics.dedVoluntary))}</span></div>
                <div style="display:flex; justify-content:space-between;"><span>(-) Renta Exenta 25%:</span><span class="positive">-${formatMoney(metrics.exempt25)}</span></div>
                <div style="display:flex; justify-content:space-between;"><span>Beneficios Limitados (Tope 40%):</span><b>-${formatMoney(metrics.beneficiosLimitados)}</b></div>
                <div style="display:flex; justify-content:space-between; border-top:1px solid rgba(148,163,184,0.3); padding-top:4px; color:var(--accent);"><span>Base Gravable (${String(metrics.numeroUVT).replace('.', ',')} UVT):</span><b>${formatMoney(metrics.baseGravable)}</b></div>
                <div style="display:flex; justify-content:space-between;"><span>Retención Mensual (${String(metrics.effectiveRetPct).replace('.', ',')}%):</span><b class="${metrics.ret > 0 ? 'negative' : ''}">${formatMoney(metrics.ret)}</b></div>
                ${metrics.retPrima > 0 ? `<div style="display:flex; justify-content:space-between; color:var(--negative);"><span>Retención Prima Semestral:</span><b>${formatMoney(metrics.retPrima)}</b></div>` : ''}
            `;
        }

        const netToReceive = Math.max(0, round2(metrics.net - advances));
        const calcNetEl = document.getElementById('calc-net-salary');
        if (calcNetEl) {
            calcNetEl.innerText = formatMoney(netToReceive);
            const netTitleSpan = calcNetEl.previousElementSibling;
            if (netTitleSpan) {
                netTitleSpan.innerText = advances > 0 ? 'Neto Restante a Recibir' : 'Salario Neto Base';
            }
        }
        if (document.getElementById('calc-pay-frequency-label')) {
            const baseFreqText = isBiweekly
                ? (metrics.net1Q === metrics.net2Q ? `Quincenal (${formatCompact(metrics.net1Q)} c/u)` : `1Q: ${formatCompact(metrics.net1Q)} - 2Q: ${formatCompact(metrics.net2Q)}`)
                : 'Pago mensual';
            document.getElementById('calc-pay-frequency-label').innerText = advances > 0
                ? `${baseFreqText} - Base: ${formatMoney(metrics.net)}`
                : baseFreqText;
        }

        const btnCopy = document.getElementById('btn-copy-colilla');
        if (btnCopy) {
            const newBtnCopy = btnCopy.cloneNode(true);
            btnCopy.parentNode.replaceChild(newBtnCopy, btnCopy);
            
            newBtnCopy.addEventListener('click', async () => {
                const showCopyToast = () => {
                    const toast = document.createElement('div');
                    toast.className = 'sw-toast';
                    toast.style.gap = '7px';
                    toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="m9 14 2 2 4-4"/></svg><span>Colilla copiada al portapapeles</span>`;
                    document.body.appendChild(toast);
                    setTimeout(() => toast.remove(), 2400);
                };

                const txt = `COLILLA DE PAGO ESTIMADA\n\nDEVENGADOS:\nSueldo Básico: ${formatMoney(metrics.basic)}\nNo Salarial: ${formatMoney(metrics.nonSalary)}\nAux. Transporte: ${formatMoney(metrics.effectiveTransport)}\nTotal Devengado: ${formatMoney(totalDev)}\n\nDEDUCCIONES:\nSalud: -${formatMoney(metrics.health)}\nPensión: -${formatMoney(metrics.pension)}\nFSP: -${formatMoney(metrics.fsp)}\nRetefuente: -${formatMoney(metrics.ret)}\nTotal Ley: -${formatMoney(totalDed)}\n\nLIBRANZAS Y AHORRO:\nDeudas: -${formatMoney(metrics.payrollDebtDeductions)}\nAhorros: -${formatMoney(metrics.payrollSavingsDeductions)}\n\nNETO A PAGAR: ${formatMoney(metrics.net)}\nAnticipos descontados: -${formatMoney(advances)}\n\nTOTAL A RECIBIR: ${formatMoney(netToReceive)}`;
                try {
                    if (navigator.clipboard && window.isSecureContext) {
                        await navigator.clipboard.writeText(txt);
                        showCopyToast();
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
                    showCopyToast();
                } catch (err) {
                    prompt('Tu navegador bloqueó el portapapeles. Copia este texto manualmente:', txt);
                }
                document.body.removeChild(tmp);
            });
        }

        const btnReg = document.getElementById('btn-quick-register-payroll');
        if (btnReg) {
            const newBtnReg = btnReg.cloneNode(true);
            btnReg.parentNode.replaceChild(newBtnReg, btnReg);
            newBtnReg.addEventListener('click', () => {
                if (metrics.net <= 0) { alert("Configura un sueldo básico mayor a $0."); return; }
                const salCat = financeData.categories.income.find(c => stripLeadingEmoji(c.name) === 'Salario / Nómina');
                const catValue = salCat ? `${salCat.name}::General` : 'Salario / Nómina::General';
                openQuickIncomeModal({ 
                    title: 'Registrar Pago de Nómina', 
                    subtitle: isBiweekly ? 'Selecciona la quincena y cuenta' : 'Abono de salario neto', 
                    category: catValue, 
                    description: 'Pago Nómina', 
                    amount: netToReceive, 
                    isBiweeklyPayroll: isBiweekly, 
                    metrics 
                });
            });
        }
    }

    const renderPartialPill = (anchorEl, pillId, paidInfo, verb = 'Parcial') => {
        if (!anchorEl) return;
        let pill = document.getElementById(pillId);
        if (!paidInfo || paidInfo.total <= 0) {
            if (pill) pill.remove();
            return;
        }
        if (!pill) {
            pill = document.createElement('small');
            pill.id = pillId;
            anchorEl.insertAdjacentElement('afterend', pill);
        }
        pill.style.cssText = 'display:inline-block; width:fit-content; margin-top:0.25rem; margin-bottom:0.25rem; padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.5rem 0.5rem 0.25rem; background:var(--sem-alert-soft); border:none; border-left:3px solid var(--sem-alert); color:var(--sem-alert); font-size:0.625rem; font-weight:700; line-height:1.3; font-variant-numeric:tabular-nums lining-nums;';
        const monthTag = paidInfo.label ? ` (${paidInfo.label})` : '';
        pill.innerHTML = `${verb}: <span style="white-space:nowrap;">${formatMoney(paidInfo.total)}</span>${monthTag}`;
    };

    const primaJunNeta = metrics.halfPrimaJunNeta ?? metrics.halfPrimaNeta;
    const primaDecNeta = metrics.halfPrimaDecNeta ?? metrics.halfPrimaNeta;
    const primaJunRem = Math.max(0, round2(primaJunNeta - (metrics.paidPrimaJun?.total || 0)));
    const primaDecRem = Math.max(0, round2(primaDecNeta - (metrics.paidPrimaDec?.total || 0)));
    const cesantiasAnnualProj = metrics.projCesantiasAnnual !== undefined ? metrics.projCesantiasAnnual : metrics.projCesantiasBase;
    const cesantiasRem = Math.max(0, round2(cesantiasAnnualProj - (metrics.paidCesantias?.total || 0)));
    const annualIntereses = metrics.projAnnualIntereses !== undefined ? metrics.projAnnualIntereses : round2(cesantiasAnnualProj * 0.12);
    const interesesRem = Math.max(0, round2(annualIntereses - (metrics.paidIntereses?.total || 0)));
    const vacAnualBruta = round2(metrics.basic / 2);
    const vacUsedYear = round2(metrics.totalVacUsedAmount || 0);
    const vacAnualRem = Math.max(0, round2(vacAnualBruta - vacUsedYear));

    const totalPrestacionesNetas = round2(primaJunRem + primaDecRem + cesantiasRem + interesesRem);
    const totalPrestacionesPagadas = round2(
        (metrics.paidPrimaJun?.total || 0) +
        (metrics.paidPrimaDec?.total || 0) +
        (metrics.paidCesantias?.total || 0) +
        (metrics.paidIntereses?.total || 0)
    );

    const projTotalEl = document.getElementById('proj-prima-total');
    if (projTotalEl) {
        projTotalEl.innerText = formatMoney(totalPrestacionesNetas);
        renderPartialPill(projTotalEl, 'proj-total-paid-pill', { total: totalPrestacionesPagadas, label: '' }, 'Ya recibido en el año');
    }

    const projJunEl = document.getElementById('proj-prima-junio');
    if (projJunEl) {
        projJunEl.innerText = formatMoney(primaJunRem);
        renderPartialPill(projJunEl, 'proj-prima-junio-pill', metrics.paidPrimaJun, primaJunRem === 0 ? 'Pagada' : 'Parcial');
    }
    const btnJun = document.getElementById('btn-reg-prima-junio');
    if (btnJun) btnJun.innerText = (primaJunRem === 0 && (metrics.paidPrimaJun?.total || 0) > 0) ? '✓ Pagada' : '+ Registrar';

    const projDecEl = document.getElementById('proj-prima-dic');
    if (projDecEl) {
        projDecEl.innerText = formatMoney(primaDecRem);
        renderPartialPill(projDecEl, 'proj-prima-dic-pill', metrics.paidPrimaDec, primaDecRem === 0 ? 'Pagada' : 'Parcial');
    }
    const btnDec = document.getElementById('btn-reg-prima-dic');
    if (btnDec) btnDec.innerText = (primaDecRem === 0 && (metrics.paidPrimaDec?.total || 0) > 0) ? '✓ Pagada' : '+ Registrar';

    const projCesEl = document.getElementById('proj-cesantias');
    if (projCesEl) {
        projCesEl.innerText = formatMoney(cesantiasRem);
        const cesSubLeft = projCesEl.parentElement?.previousElementSibling?.querySelector('small');
        renderPartialPill(cesSubLeft || projCesEl, 'proj-cesantias-pill', metrics.paidCesantias, cesantiasRem === 0 ? 'Consignada' : 'Parcial');
    }
    const btnCes = document.getElementById('btn-reg-proj-cesantias');
    if (btnCes) btnCes.innerText = (cesantiasRem === 0 && (metrics.paidCesantias?.total || 0) > 0) ? '✓ Consignada' : '+ Consignar';

    const projIntEl = document.getElementById('proj-intereses');
    if (projIntEl) {
        projIntEl.innerText = formatMoney(interesesRem);
        const intSubLeft = projIntEl.parentElement?.previousElementSibling?.querySelector('small');
        renderPartialPill(intSubLeft || projIntEl, 'proj-intereses-pill', metrics.paidIntereses, interesesRem === 0 ? 'Pagados' : 'Parcial');
    }
    const btnInt = document.getElementById('btn-reg-proj-intereses');
    if (btnInt) btnInt.innerText = (interesesRem === 0 && (metrics.paidIntereses?.total || 0) > 0) ? '✓ Pagados' : '+ Registrar';

    const buildVacStatusTag = () => {
        const parts = [];
        if ((metrics.vacTakenAmount || 0) > 0) {
            parts.push(`Disfrutados (${metrics.pureTakenDays}d): <span style="white-space:nowrap;">${formatMoney(metrics.vacTakenAmount)}</span>`);
        }
        if ((metrics.paidVacaciones?.total || 0) > 0) {
            const mTag = metrics.paidVacaciones.label ? ` (${metrics.paidVacaciones.label})` : '';
            parts.push(`Parcial: <span style="white-space:nowrap;">${formatMoney(metrics.paidVacaciones.total)}</span>${mTag}`);
        } else if ((metrics.vacCompAmount || 0) > 0) {
            parts.push(`Compensados (${metrics.vacDaysComp}d): <span style="white-space:nowrap;">${formatMoney(metrics.vacCompAmount)}</span>`);
        }
        return parts.join(' - ');
    };
    const vacPillHtml = buildVacStatusTag();

    const projVacEl = document.getElementById('proj-vacaciones');
    if (projVacEl) {
        projVacEl.innerText = formatMoney(vacAnualRem);
        const vacSubLeft = projVacEl.previousElementSibling?.querySelector('small');
        const anchor = vacSubLeft || projVacEl;
        let pill = document.getElementById('proj-vacaciones-pill');
        if (!vacPillHtml) {
            if (pill) pill.remove();
        } else {
            if (!pill) {
                pill = document.createElement('small');
                pill.id = 'proj-vacaciones-pill';
                anchor.insertAdjacentElement('afterend', pill);
            }
            pill.style.cssText = 'display:inline-block; width:fit-content; margin-top:0.25rem; margin-bottom:0.125rem; padding:0.1875rem 0.5625rem 0.1875rem 0.4375rem; border-radius:0.25rem 0.5rem 0.5rem 0.25rem; background:var(--sem-alert-soft); border:none; border-left:3px solid var(--sem-alert); color:var(--sem-alert); font-size:0.625rem; font-weight:700; line-height:1.35; font-variant-numeric:tabular-nums lining-nums;';
            pill.innerHTML = vacPillHtml;
        }
    }

    if (document.getElementById('liq-days-year')) document.getElementById('liq-days-year').innerText = `${metrics.daysYear} ${Number(metrics.daysYear) === 1 ? 'día' : 'días'}`;
    if (document.getElementById('liq-days-semester')) document.getElementById('liq-days-semester').innerText = `${metrics.daysSemester} ${Number(metrics.daysSemester) === 1 ? 'día' : 'días'}`;

    if (document.getElementById('liq-prima')) document.getElementById('liq-prima').innerText = formatMoney(metrics.liqPrima);
    const liqPrimaSub = document.getElementById('liq-prima-sub');
    if (liqPrimaSub) {
        liqPrimaSub.innerHTML = metrics.usedPrimaAverage ? `Base promedio semestral: <span style="white-space:nowrap; font-weight:700;">${formatMoney(metrics.primaBase)}</span>` : 'Del semestre en curso';
        renderPartialPill(liqPrimaSub, 'liq-prima-paid-pill', metrics.paidPrimaActiveSem, metrics.liqPrima === 0 ? 'Pagada' : 'Parcial semestre');
    }
    const btnLiqPrima = document.getElementById('btn-reg-liq-prima');
    if (btnLiqPrima) btnLiqPrima.innerText = (metrics.liqPrima === 0 && (metrics.paidPrimaActiveSem?.total || 0) > 0) ? '✓ Pagada' : '+ Registrar';

    if (document.getElementById('liq-cesantias')) document.getElementById('liq-cesantias').innerText = formatMoney(metrics.liqCesantias);
    const liqCesSub = document.getElementById('liq-cesantias-sub');
    if (liqCesSub) {
        liqCesSub.innerHTML = metrics.usedCesantiasAverage ? `Base promedio anual (Art. 253): <span style="white-space:nowrap; font-weight:700;">${formatMoney(metrics.cesantiasBase)}</span>` : 'Acumuladas este año';
        renderPartialPill(liqCesSub, 'liq-cesantias-paid-pill', metrics.paidCesantias, metrics.liqCesantias === 0 ? 'Pagada' : 'Parcial');
    }
    const btnLiqCes = document.getElementById('btn-reg-liq-cesantias');
    if (btnLiqCes) btnLiqCes.innerText = (metrics.liqCesantias === 0 && (metrics.paidCesantias?.total || 0) > 0) ? '✓ Pagada' : '+ Registrar';

    const liqIntEl = document.getElementById('liq-intereses');
    if (liqIntEl) {
        liqIntEl.innerText = formatMoney(metrics.liqIntereses);
        const liqIntSub = liqIntEl.closest('.liq-item-card')?.querySelector('small');
        renderPartialPill(liqIntSub, 'liq-intereses-paid-pill', metrics.paidIntereses, metrics.liqIntereses === 0 ? 'Pagado' : 'Parcial');
    }
    const btnLiqInt = document.getElementById('btn-reg-liq-intereses');
    if (btnLiqInt) btnLiqInt.innerText = (metrics.liqIntereses === 0 && (metrics.paidIntereses?.total || 0) > 0) ? '✓ Pagado' : '+ Registrar';

    if (document.getElementById('liq-vacaciones')) document.getElementById('liq-vacaciones').innerText = formatMoney(metrics.liqVacaciones);
    const liqVacHint = document.getElementById('liq-vac-summary-hint');
    if (liqVacHint) {
        liqVacHint.innerHTML = `<span style="white-space:nowrap;">Causados: ${metrics.vacDaysEarned}d</span> - <span style="white-space:nowrap;">Pendientes: ${metrics.vacDaysPending}d</span>`;
        let pill = document.getElementById('liq-vacaciones-paid-pill');
        if (!vacPillHtml) {
            if (pill) pill.remove();
        } else {
            if (!pill) {
                pill = document.createElement('small');
                pill.id = 'liq-vacaciones-paid-pill';
                pill.style.cssText = 'display:inline-block; margin-top:3px; margin-bottom:2px; padding:2px 7px; border-radius:6px; background:rgba(245, 158, 11, 0.12); border:1px solid rgba(245, 158, 11, 0.28); color:#d97706; font-size:0.625rem; font-weight:700; line-height:1.35;';
                liqVacHint.insertAdjacentElement('afterend', pill);
            }
            pill.innerHTML = vacPillHtml;
        }
    }

    if (document.getElementById('liq-total')) document.getElementById('liq-total').innerText = formatMoney(round2(metrics.liqPrima + metrics.liqCesantias + metrics.liqIntereses + metrics.liqVacaciones));

    const legalBox = document.getElementById('legal-average-reminder-box');
    const legalContent = document.getElementById('legal-average-reminder-content');
    if (legalBox && legalContent) {
        const hasAnyAverage = metrics.usedPrimaAverage || metrics.usedCesantiasAverage;
        if (hasAnyAverage) legalBox.setAttribute('open', '');
        const currMonthlyBase = round2(metrics.basic + metrics.benefitsTransport);
        const retroTag = metrics.isRetroApplied ? ' con retroactivo' : '';

        const primaFormula = (metrics.semWeighted?.usedAverage && metrics.oldMonthlyBase > 0)
            ? `Base = ((${formatMoney(metrics.oldMonthlyBase)} × ${metrics.semWeighted.oldDays}d) + (${formatMoney(currMonthlyBase)} × ${metrics.semWeighted.newDays}d)) ÷ ${metrics.daysSemester}d = <b style="color:var(--text-main);">${formatMoney(metrics.primaBase)}</b><br>Prima = (${formatMoney(metrics.primaBase)} × ${metrics.daysSemester}d) ÷ 360 = <b class="positive">${formatMoney(metrics.liqPrima)}</b>`
            : `Base vigente = <b style="color:var(--text-main);">${formatMoney(metrics.primaBase)}</b><br>Prima = (${formatMoney(metrics.primaBase)} × ${metrics.daysSemester}d) ÷ 360 = <b class="positive">${formatMoney(metrics.liqPrima)}</b>`;

        const cesFormula = (metrics.yearWeighted?.usedAverage && metrics.oldMonthlyBase > 0)
            ? `Base = ((${formatMoney(metrics.oldMonthlyBase)} × ${metrics.yearWeighted.oldDays}d) + (${formatMoney(currMonthlyBase)} × ${metrics.yearWeighted.newDays}d)) ÷ ${metrics.daysYear}d = <b style="color:var(--text-main);">${formatMoney(metrics.cesantiasBase)}</b><br>Cesantías = (${formatMoney(metrics.cesantiasBase)} × ${metrics.daysYear}d) ÷ 360 = <b class="positive">${formatMoney(metrics.liqCesantias)}</b>`
            : `Base vigente = <b style="color:var(--text-main);">${formatMoney(metrics.cesantiasBase)}</b><br>Cesantías = (${formatMoney(metrics.cesantiasBase)} × ${metrics.daysYear}d) ÷ 360 = <b class="positive">${formatMoney(metrics.liqCesantias)}</b>`;

        const intFormula = `Intereses = (${formatMoney(metrics.liqCesantias)} × ${metrics.daysYear}d × 12%) ÷ 360 = <b class="positive">${formatMoney(metrics.liqIntereses)}</b>`;
        const vacFormula = `Vacaciones = (${formatMoney(metrics.basic)} × ${metrics.vacDaysPending}d) ÷ 30 = <b class="positive">${formatMoney(metrics.liqVacaciones)}</b>`;

        legalContent.innerHTML = `
            <div style="padding:8px 10px; margin-bottom:8px; border-radius:10px; background:var(--card-bg); border:1px solid var(--border-color);">
                <strong style="display:block; color:var(--text-main); font-size:0.6875rem; margin-bottom:3px;">1. Prima de Servicios (Art. 306 CST · Semestre${retroTag})</strong>
                <span style="display:block; font-size:0.6562rem; line-height:1.45;">${primaFormula}</span>
                <small style="display:block; margin-top:3px; font-size:0.625rem; color:var(--accent);">Proyección cierre Dic. (180d): Base ${formatMoney(metrics.projPrimaDecBase)}</small>
            </div>
            <div style="padding:8px 10px; margin-bottom:8px; border-radius:10px; background:var(--card-bg); border:1px solid var(--border-color);">
                <strong style="display:block; color:var(--text-main); font-size:0.6875rem; margin-bottom:3px;">2. Cesantías e Intereses (Art. 253 CST · Variación &lt; 3 meses)</strong>
                <span style="display:block; font-size:0.6562rem; line-height:1.45;">${cesFormula}<br>${intFormula}</span>
                <small style="display:block; margin-top:3px; font-size:0.625rem; color:var(--accent);">Proyección cierre Año (360d): Base ${formatMoney(metrics.projCesantiasBase)}</small>
            </div>
            <div style="padding:8px 10px; border-radius:10px; background:var(--card-bg); border:1px solid var(--border-color);">
                <strong style="display:block; color:var(--text-main); font-size:0.6875rem; margin-bottom:3px;">3. Vacaciones (Art. 192 CST · Último salario sin promediar)</strong>
                <span style="display:block; font-size:0.6562rem; line-height:1.45;">${vacFormula}</span>
            </div>
        `;
    }
    
    document.getElementById('salary-results-box')?.classList.remove('hidden');

    const bindBenefitBtn = (btnId, opts) => {
        const btn = document.getElementById(btnId);
        if (!btn) return;
        btn.onclick = () => {
            if (opts.amount <= 0) { alert("El saldo disponible para esta prestación es $0."); return; }
            openQuickIncomeModal(opts);
        };
    };
    bindBenefitBtn('btn-reg-prima-junio', { title: 'Registrar Prima Junio', subtitle: 'Prima 1er semestre', category: 'Prima de Servicios', benefitType: 'prima', description: `Prima (Junio ${metrics.currentYear})`, amount: primaJunRem, defaultMonth: `${metrics.currentYear}-06`, defaultPeriod: config.frequency === 'biweekly' ? '2Q' : 'M' });
    bindBenefitBtn('btn-reg-prima-dic', { title: 'Registrar Prima Diciembre', subtitle: 'Prima 2do semestre', category: 'Prima de Servicios', benefitType: 'prima', description: `Prima (Dic ${metrics.currentYear})`, amount: primaDecRem, defaultMonth: `${metrics.currentYear}-12`, defaultPeriod: config.frequency === 'biweekly' ? '1Q' : 'M' });
    bindBenefitBtn('btn-reg-proj-cesantias', { title: 'Consignar Cesantías Anuales', subtitle: `Año ${metrics.currentYear} - Fondo de Cesantías`, category: 'Cesantías e Intereses', benefitType: 'cesantias', description: `Cesantías Anuales (${metrics.currentYear})`, amount: cesantiasRem, defaultCesantiasMode: 'fund' });
    bindBenefitBtn('btn-reg-proj-intereses', { title: 'Registrar Int. de Cesantías', subtitle: 'Pago anual directo', category: 'Cesantías e Intereses', benefitType: 'intereses_cesantias', description: `Intereses sobre Cesantías (${metrics.currentYear})`, amount: interesesRem, defaultMonth: `${metrics.currentYear}-01`, defaultPeriod: config.frequency === 'biweekly' ? '2Q' : 'M' });
    bindBenefitBtn('btn-reg-liq-prima', { title: 'Prima Proporcional', subtitle: `Causada a hoy (${metrics.daysSemester}d)`, category: 'Prima de Servicios', benefitType: 'prima', description: `Prima Prop. (${metrics.daysSemester}d)`, amount: metrics.liqPrima });
    bindBenefitBtn('btn-reg-liq-cesantias', { title: 'Cesantías Proporcionales', subtitle: `Causadas a hoy (${metrics.daysYear}d)`, category: 'Cesantías e Intereses', benefitType: 'cesantias', description: `Cesantías Prop. (${metrics.daysYear}d)`, amount: metrics.liqCesantias, defaultCesantiasMode: 'fund' });
    bindBenefitBtn('btn-reg-liq-intereses', { title: 'Int. Cesantías Prop.', subtitle: `Causados a hoy (${metrics.daysYear}d)`, category: 'Cesantías e Intereses', benefitType: 'intereses_cesantias', description: `Intereses Prop. (${metrics.daysYear}d)`, amount: metrics.liqIntereses });
    bindBenefitBtn('btn-reg-liq-vacaciones', { title: 'Vacaciones Compensadas', subtitle: `Pendientes a hoy (${metrics.vacDaysPending}d)`, category: 'Vacaciones', benefitType: 'vacaciones', description: `Vacaciones Compensadas (${metrics.vacDaysPending}d)`, amount: metrics.liqVacaciones });
    renderBonusSimulator();

    const defaultMonthStr = getMonthId(currentDate);
    if (document.getElementById('raise-effective-month') && !document.getElementById('raise-effective-month').value) {
        document.getElementById('raise-effective-month').value = defaultMonthStr;
    }
    if (document.getElementById('raise-retro-from-month') && !document.getElementById('raise-retro-from-month').value) {
        document.getElementById('raise-retro-from-month').value = defaultMonthStr;
    }
    if (document.getElementById('raise-retro-pay-month') && !document.getElementById('raise-retro-pay-month').value) {
        document.getElementById('raise-retro-pay-month').value = defaultMonthStr;
    }

    const raiseBanner = document.getElementById('last-raise-banner');
    const raiseText = document.getElementById('last-raise-text');
    const raiseSubtext = document.getElementById('last-raise-subtext');
    if (raiseBanner && raiseText) {
        if (config.lastRaise && config.lastRaise.diff > 0) {
            raiseBanner.classList.remove('hidden');
            raiseBanner.style.display = 'block';
            raiseText.innerText = `+${formatMoney(config.lastRaise.diff)} (+${String(config.lastRaise.pct).replace('.', ',')}%)`;
            if (raiseSubtext) {
                const effLabel = config.lastRaise.effectiveMonth ? `Aplica desde ${config.lastRaise.effectiveMonth}${config.lastRaise.effectivePeriod && config.lastRaise.effectivePeriod !== 'M' ? ` (${config.lastRaise.effectivePeriod})` : ''}` : config.lastRaise.date;
                const retroLabel = (config.lastRaise.isRetro && config.lastRaise.retroNetAmount > 0) ? ` - Retroactivo: +${formatMoney(config.lastRaise.retroNetAmount)} en ${config.lastRaise.retroPayMonth}` : '';
                raiseSubtext.innerText = `${effLabel}${retroLabel}`;
            }
        } else {
            raiseBanner.classList.add('hidden');
            raiseBanner.style.display = 'none';
        }
    }

    if (shouldSyncBudget && config.syncBudget !== false) {
        const currM = currentDate.getMonth();
        const sched = config.raiseSchedule || null;

        let effYear = currentDate.getFullYear();
        let effMonthIdx = 0;
        let effPeriod = 'M';
        const hasRaiseSched = !!(sched && sched.effectiveMonth && sched.effectiveMonth.includes('-'));

        if (hasRaiseSched) {
            const [ey, em] = sched.effectiveMonth.split('-').map(Number);
            effYear = ey;
            effMonthIdx = em - 1;
            effPeriod = sched.effectivePeriod || 'M';
        }

        const normCat = (str) => {
            const clean = typeof stripLeadingEmoji === 'function' ? stripLeadingEmoji(str) : String(str || '').replace(/^[^\w\s]+/, '').trim();
            return typeof normalizeCategoryName === 'function'
                ? normalizeCategoryName(clean)
                : clean.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
        };

        const resolveAndCleanIncomeCat = (baseName, insertIdx) => {
            const targetNorm = normCat(baseName);
            const matches = financeData.categories.income.filter(c => normCat(c.name) === targetNorm);
            let survivor = matches.find(c => c.name.trim() === baseName) || matches[0];

            if (!survivor) {
                survivor = { name: baseName, subcategories: [] };
                financeData.categories.income.splice(Math.min(insertIdx, financeData.categories.income.length), 0, survivor);
            }

            let inheritedBudget = financeData.categoryBudgets[survivor.name] || null;
            matches.forEach(dup => {
                if (dup === survivor) return;
                if (!inheritedBudget && financeData.categoryBudgets[dup.name]) {
                    inheritedBudget = financeData.categoryBudgets[dup.name];
                }
                (financeData.transactions || []).forEach(t => {
                    if (t.type === 'income' && t.category === dup.name) t.category = survivor.name;
                });
                delete financeData.categoryBudgets[dup.name];
                const dupIdx = financeData.categories.income.indexOf(dup);
                if (dupIdx !== -1) financeData.categories.income.splice(dupIdx, 1);
            });

            return { catName: survivor.name, prevCfg: inheritedBudget };
        };

        const currYear = currentDate.getFullYear();
        const nextYear = currYear + 1;

        const extractYearMonths = (rawCfg, targetY, fallbackVal = 0) => {
            if (!rawCfg) return Array(12).fill(fallbackVal);
            if (typeof rawCfg === 'number') return Array(12).fill(rawCfg);
            if (rawCfg.byYear && rawCfg.byYear[targetY]) {
                const yCfg = rawCfg.byYear[targetY];
                if (typeof yCfg === 'number') return Array(12).fill(yCfg);
                if (yCfg.isMonthly && Array.isArray(yCfg.months)) return [...yCfg.months];
                return Array(12).fill(yCfg.general || fallbackVal);
            }
            if (rawCfg.isMonthly && Array.isArray(rawCfg.months)) return [...rawCfg.months];
            return Array(12).fill(rawCfg.general || fallbackVal);
        };

        const computeYearSalaryArray = (targetY, existingMonths, preservePast) => {
            const arr = [...existingMonths];
            for (let m = 0; m < 12; m++) {
                // Proteger meses cerrados del año actual
                if (preservePast && targetY === currYear && m < currM) continue;

                const mDate = new Date(targetY, m, 15);
                const monthMetrics = calculateLaborMetrics(effectiveVacationConfig, mDate);

                if (!hasRaiseSched || targetY > effYear || (targetY === effYear && m > effMonthIdx)) {
                    arr[m] = monthMetrics.net;
                } else if (targetY === effYear && m === effMonthIdx) {
                    if (effPeriod === '2Q' && sched && sched.oldNet1Q > 0) {
                        arr[m] = round2(sched.oldNet1Q + monthMetrics.net2Q);
                    } else {
                        arr[m] = monthMetrics.net;
                    }
                } else if (hasRaiseSched && config.lastRaise?.oldBasic > 0) {
                    const oldBasicMetrics = calculateLaborMetrics(
                        { ...effectiveVacationConfig, basicSalary: config.lastRaise.oldBasic },
                        mDate
                    );
                    arr[m] = oldBasicMetrics.net;
                }

                if (metrics.startObj.getFullYear() === targetY && m < metrics.startObj.getMonth()) {
                    arr[m] = 0;
                } else if (metrics.startObj.getFullYear() > targetY) {
                    arr[m] = 0;
                }
            }

            if (sched && sched.isRetro && sched.retroNetAmount > 0 && sched.retroPayMonth) {
                const [rpy, rpm] = sched.retroPayMonth.split('-').map(Number);
                if (rpy === targetY && rpm >= 1 && rpm <= 12 && (!preservePast || targetY > currYear || (rpm - 1) >= currM)) {
                    arr[rpm - 1] = round2(arr[rpm - 1] + sched.retroNetAmount);
                }
            }
            return arr;
        };

        const { catName: salCatName, prevCfg: oldSalCfg } = resolveAndCleanIncomeCat('Salario / Nómina', 0);
        const salMonthsCurr = computeYearSalaryArray(currYear, extractYearMonths(oldSalCfg, currYear, 0), true);
        const salMonthsNext = computeYearSalaryArray(nextYear, extractYearMonths(oldSalCfg, nextYear, 0), false);

        const existingSalByYear = (oldSalCfg && typeof oldSalCfg === 'object' && oldSalCfg.byYear) ? { ...oldSalCfg.byYear } : {};
        existingSalByYear[currYear] = { isMonthly: true, general: metrics.net, months: salMonthsCurr };
        existingSalByYear[nextYear] = { isMonthly: true, general: metrics.net, months: salMonthsNext };
        financeData.categoryBudgets[salCatName] = {
            byYear: existingSalByYear,
            isMonthly: true,
            general: metrics.net,
            months: salMonthsCurr
        };

        const computeYearPrimaArray = (targetY, existingMonths, preservePast) => {
            const arr = [...existingMonths];
            const junEnd = new Date(targetY, 5, 30);
            const decEnd = new Date(targetY, 11, 30);
            const yMetrics = targetY === currYear
                ? metrics
                : calculateLaborMetrics(effectiveVacationConfig, new Date(targetY, 11, 30));

            if (!preservePast || targetY > currYear || 5 >= currM) {
                arr[5] = metrics.startObj <= junEnd ? round2(yMetrics.halfPrimaJunNeta || 0) : 0;
            }
            if (!preservePast || targetY > currYear || 11 >= currM) {
                arr[11] = metrics.startObj <= decEnd ? round2(yMetrics.halfPrimaDecNeta || 0) : 0;
            }
            return arr;
        };

        const { catName: primaCatName, prevCfg: oldPrimaCfg } = resolveAndCleanIncomeCat('Prima de Servicios', 1);
        const primaMonthsCurr = computeYearPrimaArray(currYear, extractYearMonths(oldPrimaCfg, currYear, 0), true);
        const primaMonthsNext = computeYearPrimaArray(nextYear, extractYearMonths(oldPrimaCfg, nextYear, 0), false);

        const existingPrimaByYear = (oldPrimaCfg && typeof oldPrimaCfg === 'object' && oldPrimaCfg.byYear) ? { ...oldPrimaCfg.byYear } : {};
        existingPrimaByYear[currYear] = { isMonthly: true, general: 0, months: primaMonthsCurr };
        existingPrimaByYear[nextYear] = { isMonthly: true, general: 0, months: primaMonthsNext };
        financeData.categoryBudgets[primaCatName] = {
            byYear: existingPrimaByYear,
            isMonthly: true,
            general: 0,
            months: primaMonthsCurr
        };
        localStorage.setItem('myFinances', JSON.stringify(financeData)); 
        renderCategoryOptions(document.getElementById('type')?.value || 'expense');
    }

    if (typeof window.ensureSalaryRecurringSyncSwitch === 'function') {
        window.ensureSalaryRecurringSyncSwitch();
    }
    if (typeof window.syncPayrollToRecurring === 'function') {
        const hasExistingAuto = (financeData.subscriptions || []).some(s => s && s.isPayrollAuto);
        if (shouldSyncBudget || !hasExistingAuto) {
            window.syncPayrollToRecurring(effectiveVacationConfig, metrics);
        }
    }
};

window.ensureSalaryRecurringSyncSwitch = () => {
    const budgetCheck = document.getElementById('profile-sync-budget');
    const budgetRow = budgetCheck?.closest('.switch-row') || budgetCheck?.parentElement;
    if (!budgetRow) return;
    if (!financeData.preferences) financeData.preferences = {};
    const isEnabled = financeData.preferences.syncSalaryRecurring !== false;

    let row = document.getElementById('profile-sync-recurring-row');
    if (!row) {
        row = document.createElement('label');
        row.id = 'profile-sync-recurring-row';
        row.className = 'switch-row';
        row.style.marginTop = '8px';
        row.innerHTML = `
            <div>
                <strong>Sincronizar con Recurrentes y Calendario</strong>
                <small>Programa tu nómina en días hábiles, primas, intereses y consignación anual de cesantías</small>
            </div>
            <span class="switch"><input type="checkbox" id="profile-sync-recurring"><span class="slider"></span></span>
        `;
        budgetRow.insertAdjacentElement('afterend', row);
        row.querySelector('#profile-sync-recurring')?.addEventListener('change', (ev) => {
            if (!financeData.preferences) financeData.preferences = {};
            financeData.preferences.syncSalaryRecurring = !!ev.target.checked;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
            renderSalaryUI(true);
            if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
            updateDashboard();
        });
    }
    const recCheck = document.getElementById('profile-sync-recurring');
    if (recCheck) recCheck.checked = isEnabled;
};

window.syncPayrollToRecurring = (salConfig = null, precalcMetrics = null) => {
    if (window.LumenSecurity?.isVaultLocked?.() || !financeData) return;
    if (!Array.isArray(financeData.subscriptions)) financeData.subscriptions = [];

    const cfg = salConfig || (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null) : null);
    const syncEnabled = financeData.preferences?.syncSalaryRecurring !== false;

    if (!cfg || Number(cfg.basicSalary) <= 0 || !syncEnabled || typeof calculateLaborMetrics !== 'function') {
        let changed = false;
        financeData.subscriptions.forEach(s => {
            if (s && s.isPayrollAuto && s.status === 'active') {
                s.status = 'paused';
                changed = true;
            }
        });
        if (changed) localStorage.setItem('myFinances', JSON.stringify(financeData));
        return;
    }

    const compDays = round2(cfg.vacDaysCompensated || cfg.vacDaysComp || 0);
    const effCfg = cfg._combinedVacDays
        ? cfg
        : { ...cfg, _combinedVacDays: true, vacDaysComp: compDays, vacDaysTaken: round2((cfg.vacDaysTaken || 0) + compDays) };
    const m = precalcMetrics || calculateLaborMetrics(effCfg, currentDate);
    if (!m || m.basic <= 0) return;

    const findOrCreateIncCat = (baseName) => {
        if (!Array.isArray(financeData.categories?.income)) return baseName;
        const norm = (str) => normalizeCategoryName(stripLeadingEmoji(str || ''));
        const hit = financeData.categories.income.find(c => norm(c.name) === norm(baseName));
        if (hit) return hit.name;
        financeData.categories.income.push({ name: baseName, subcategories: [] });
        return baseName;
    };

    const salCat = findOrCreateIncCat('Salario / Nómina');
    const primaCat = findOrCreateIncCat('Prima de Servicios');
    const cesCat = findOrCreateIncCat('Cesantías e Intereses');
    const defAcc = getDefaultAccountId(true);
    const currYear = currentDate.getFullYear();
    const currMonthIdx = currentDate.getMonth();
    const currMonthId = getMonthId(currentDate);
    const pSt = typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(currMonthId, effCfg, m) : null;
    const isBiweekly = effCfg.frequency === 'biweekly';

    const fmtIso = (yr, mIdx, dayNum) => {
        const probe = new Date(yr, mIdx, 1);
        const maxD = new Date(probe.getFullYear(), probe.getMonth() + 1, 0).getDate();
        const clamped = Math.max(1, Math.min(dayNum, maxD));
        return `${probe.getFullYear()}-${String(probe.getMonth() + 1).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
    };

    const resolveSalarySlot = (slotKey) => {
        const subIdForSlot = slotKey === '1Q' ? 'AutoPay_Salary_1Q' : (slotKey === '2Q' ? 'AutoPay_Salary_2Q' : 'AutoPay_Salary_M');
        const existingSub = financeData.subscriptions.find(s => s && String(s.id) === subIdForSlot);
        const existingNextMonth = String(existingSub?.nextBillingDate || '').slice(0, 7);
        const advancedInSameEvalMonth = Boolean(
            !salConfig &&
            existingSub &&
            existingSub.payrollEvalMonth === currMonthId &&
            existingNextMonth > currMonthId
        );
        const txPaidNow = pSt && pSt.hasSalary
            ? (slotKey === '1Q' ? !!pSt.paid1Q : (slotKey === '2Q' ? !!pSt.paid2Q : !!pSt.paidMonthly))
            : false;
        const slotPaidNow = txPaidNow || advancedInSameEvalMonth || (!salConfig && String(existingSub?.lastPaidMonthId || '') >= currMonthId);

        let targetProbe = slotPaidNow ? new Date(currYear, currMonthIdx + 1, 1) : new Date(currYear, currMonthIdx, 1);
        let ty = targetProbe.getFullYear();
        let tm = targetProbe.getMonth();
        let rDays = window.getResolvedSalaryPayDays(effCfg, ty, tm);
        let day = slotKey === '2Q' ? (rDays[1] || rDays[0] || 30) : (rDays[0] || (slotKey === '1Q' ? 15 : 30));
        if (typeof getMonthId === 'function') {
            let stepGuard = 0;
            while (stepGuard < 2) {
                const maxCandD = new Date(ty, tm + 1, 0).getDate();
                const candCycle = getMonthId(new Date(ty, tm, Math.min(day, maxCandD), 12, 0, 0));
                const tooEarly = slotPaidNow ? (candCycle <= currMonthId) : (candCycle < currMonthId);
                if (!tooEarly) break;
                stepGuard++;
                targetProbe = new Date(ty, tm + 1, 1);
                ty = targetProbe.getFullYear();
                tm = targetProbe.getMonth();
                rDays = window.getResolvedSalaryPayDays(effCfg, ty, tm);
                day = slotKey === '2Q' ? (rDays[1] || rDays[0] || 30) : (rDays[0] || (slotKey === '1Q' ? 15 : 30));
            }
        }
        const nextIso = fmtIso(ty, tm, day);
        const maxTargetD = new Date(ty, tm + 1, 0).getDate();
        const targetCycleId = typeof getMonthId === 'function'
            ? getMonthId(new Date(ty, tm, Math.min(day, maxTargetD), 12, 0, 0))
            : nextIso.slice(0, 7);
        const isSameCurrMonth = (ty === currYear && tm === currMonthIdx);
        const targetMObj = isSameCurrMonth
            ? m
            : calculateLaborMetrics(effCfg, new Date(ty, tm, 15));
        const targetPSt = isSameCurrMonth
            ? pSt
            : (typeof getPayrollMonthStatus === 'function' ? getPayrollMonthStatus(targetCycleId, effCfg, targetMObj) : null);
        const baseAmt = Math.max(0, round2(slotKey === '1Q' ? targetMObj.net1Q : (slotKey === '2Q' ? targetMObj.net2Q : targetMObj.net)));
        let amt = baseAmt;
        if (targetPSt && targetPSt.hasSalary && targetPSt.advancesTotal > 0) {
            amt = slotKey === '1Q' ? targetPSt.effNet1Q : (slotKey === '2Q' ? targetPSt.effNet2Q : targetPSt.netAfterAdvances);
        }
        const cleanAmt = Math.max(0, round2(amt));
        return {
            nextBillingDate: nextIso,
            payrollBillingMonth: nextIso.slice(0, 7),
            payrollEvalMonth: currMonthId,
            amount: cleanAmt,
            payrollBaseAmount: baseAmt,
            appliedAdvanceOffset: Math.max(0, round2(baseAmt - cleanAmt)),
            lastPaidMonthId: slotPaidNow ? currMonthId : ''
        };
    };

    const upsertAutoSub = (id, payload) => {
        const existingIdx = financeData.subscriptions.findIndex(s => String(s.id) === String(id));
        if (payload.amount <= 0) {
            if (existingIdx !== -1) financeData.subscriptions[existingIdx].status = 'paused';
            return;
        }
        if (existingIdx !== -1) {
            const prev = financeData.subscriptions[existingIdx];
            financeData.subscriptions[existingIdx] = {
                ...prev,
                ...payload,
                accountId: payload.isPatrimonialOnly ? '' : (prev.accountId || defAcc),
                autoPay: payload.isPatrimonialOnly ? false : !!prev.autoPay,
                autoPayConfiguredAt: payload.isPatrimonialOnly ? '' : (prev.autoPayConfiguredAt || ''),
                reminderDays: Number.isFinite(Number(prev.reminderDays)) ? prev.reminderDays : payload.reminderDays,
                status: prev.status === 'paused' && prev._pausedByUser ? 'paused' : 'active'
            };
        } else {
            financeData.subscriptions.push({
                id,
                currency: 'COP',
                accountId: payload.isPatrimonialOnly ? '' : defAcc,
                subcategory: 'General',
                reserveInBudget: false,
                prorateMode: 'billing_month',
                autoPay: false,
                autoPayConfiguredAt: '',
                status: 'active',
                ...payload
            });
        }
    };

    const deactivateAutoSub = (id) => {
        const hit = financeData.subscriptions.find(s => String(s.id) === String(id));
        if (hit && hit.status === 'active') hit.status = 'paused';
    };

    // 1. Nómina Mensual o Quincenal (1Q / 2Q)
    if (isBiweekly) {
        deactivateAutoSub('AutoPay_Salary_M');
        const s1 = resolveSalarySlot('1Q');
        const s2 = resolveSalarySlot('2Q');
        upsertAutoSub('AutoPay_Salary_1Q', {
            type: 'income', name: 'Pago Nómina (1Q)', amount: s1.amount, payrollBaseAmount: s1.payrollBaseAmount,
            appliedAdvanceOffset: s1.appliedAdvanceOffset, cycle: 'monthly',
            nextBillingDate: s1.nextBillingDate, payrollBillingMonth: s1.payrollBillingMonth, payrollEvalMonth: s1.payrollEvalMonth,
            lastPaidMonthId: s1.lastPaidMonthId,
            category: salCat, reminderDays: 1, isPayrollAuto: true, payrollKind: 'salary_1q', isPatrimonialOnly: false
        });
        upsertAutoSub('AutoPay_Salary_2Q', {
            type: 'income', name: 'Pago Nómina (2Q)', amount: s2.amount, payrollBaseAmount: s2.payrollBaseAmount,
            appliedAdvanceOffset: s2.appliedAdvanceOffset, cycle: 'monthly',
            nextBillingDate: s2.nextBillingDate, payrollBillingMonth: s2.payrollBillingMonth, payrollEvalMonth: s2.payrollEvalMonth,
            lastPaidMonthId: s2.lastPaidMonthId,
            category: salCat, reminderDays: 1, isPayrollAuto: true, payrollKind: 'salary_2q', isPatrimonialOnly: false
        });
    } else {
        deactivateAutoSub('AutoPay_Salary_1Q');
        deactivateAutoSub('AutoPay_Salary_2Q');
        const sm = resolveSalarySlot('M');
        upsertAutoSub('AutoPay_Salary_M', {
            type: 'income', name: 'Pago Nómina', amount: sm.amount, payrollBaseAmount: sm.payrollBaseAmount,
            appliedAdvanceOffset: sm.appliedAdvanceOffset, cycle: 'monthly',
            nextBillingDate: sm.nextBillingDate, payrollBillingMonth: sm.payrollBillingMonth, payrollEvalMonth: sm.payrollEvalMonth,
            lastPaidMonthId: sm.lastPaidMonthId,
            category: salCat, reminderDays: 2, isPayrollAuto: true, payrollKind: 'salary_m', isPatrimonialOnly: false
        });
    }

    // 2. Prima de Junio y Prima de Diciembre (Art. 306 CST)
    const primaJunAmtCurr = round2(m.halfPrimaJunNeta ?? m.halfPrimaNeta ?? 0);
    const primaJunPaid = (m.paidPrimaJun?.total || 0) >= Math.max(1, primaJunAmtCurr - 500);
    const junYear = (primaJunPaid || currMonthIdx > 6 || m.startObj > new Date(currYear, 5, 30)) ? (currYear + 1) : currYear;
    const junMetrics = junYear === currYear ? m : calculateLaborMetrics(effCfg, new Date(junYear, 5, 30));
    const junDays = window.getResolvedSalaryPayDays(effCfg, junYear, 5);
    const junDay = Math.min(30, junDays[junDays.length - 1] || 30);
    upsertAutoSub('AutoPay_Prima_Jun', {
        type: 'income', name: 'Prima de Junio', amount: round2(junMetrics.halfPrimaJunNeta ?? junMetrics.halfPrimaNeta ?? 0),
        cycle: 'annual', nextBillingDate: fmtIso(junYear, 5, junDay), lastPaidMonthId: primaJunPaid && junYear > currYear ? `${currYear}-06` : '',
        category: primaCat, reminderDays: 5, isPayrollAuto: true, payrollKind: 'prima_jun', defaultPeriod: isBiweekly ? '2Q' : 'M', isPatrimonialOnly: false
    });

    const primaDecAmtCurr = round2(m.halfPrimaDecNeta ?? m.halfPrimaNeta ?? 0);
    const primaDecPaid = (m.paidPrimaDec?.total || 0) >= Math.max(1, primaDecAmtCurr - 500);
    const decYear = (primaDecPaid || m.startObj > new Date(currYear, 11, 30)) ? (currYear + 1) : currYear;
    const decMetrics = decYear === currYear ? m : calculateLaborMetrics(effCfg, new Date(decYear, 11, 30));
    upsertAutoSub('AutoPay_Prima_Dec', {
        type: 'income', name: 'Prima de Diciembre', amount: round2(decMetrics.halfPrimaDecNeta ?? decMetrics.halfPrimaNeta ?? 0),
        cycle: 'annual', nextBillingDate: `${decYear}-12-20`, lastPaidMonthId: primaDecPaid && decYear > currYear ? `${currYear}-12` : '',
        category: primaCat, reminderDays: 5, isPayrollAuto: true, payrollKind: 'prima_dec', defaultPeriod: isBiweekly ? '1Q' : 'M', isPatrimonialOnly: false
    });

    // 3. Intereses sobre Cesantías (Ley 52 de 1975 · máx. 31 de enero)
    const workedPriorYear = m.startObj <= new Date(currYear - 1, 11, 30);
    const paidPriorInt = (financeData.transactions || []).some(t =>
        !t.isDeleted && !t.isAdjustment && t.type === 'income' && isTxClosed(t) &&
        String(getTxMonthId(t)).startsWith(`${currYear}-`) &&
        (t.benefitType === 'intereses_cesantias' || t.benefitType === 'intereses_cesantias_prior_year' || (/cesant/i.test(t.category || '') && /interes|12%/i.test(`${t.subcategory || ''} ${t.description || ''}`)))
    );
    const intTargetYear = (workedPriorYear && currMonthIdx <= 1 && !paidPriorInt) ? currYear : (currYear + 1);
    const intCausationYear = intTargetYear - 1;
    const intRefMetrics = intCausationYear === currYear ? m : calculateLaborMetrics(effCfg, new Date(intCausationYear, 11, 30));
    const intRemCurrYear = intCausationYear === currYear
        ? Math.max(0, round2((intRefMetrics.projAnnualIntereses ?? round2((intRefMetrics.projCesantiasBase || 0) * 0.12)) - (intRefMetrics.paidIntereses?.total || 0)))
        : round2((intRefMetrics.liqCesantias || intRefMetrics.projCesantiasBase || 0) * 0.12);
    upsertAutoSub('AutoPay_Intereses_Ces', {
        type: 'income', name: 'Intereses de Cesantías (12%)', amount: intRemCurrYear,
        cycle: 'annual', nextBillingDate: `${intTargetYear}-01-31`, lastPaidMonthId: paidPriorInt && intTargetYear > currYear ? `${currYear}-01` : '',
        category: cesCat, reminderDays: 5, isPayrollAuto: true, payrollKind: 'intereses_ces', causationYear: intCausationYear, defaultPeriod: isBiweekly ? '2Q' : 'M', isPatrimonialOnly: false
    });

    // 4. Consignación Anual a Fondo de Cesantías (Ley 50/1990 Art. 99 · máx. 14 de febrero · Hito patrimonial no líquido)
    const consignedPriorCes = (financeData.transactions || []).some(t =>
        !t.isDeleted && isTxClosed(t) &&
        (t.isCesantiasFundDeposit || t.benefitType === 'cesantias' || t.benefitType === 'cesantias_prior_year') &&
        (Number(t.benefitCausationYear) === (currYear - 1) || String(getTxMonthId(t)).startsWith(`${currYear}-02`) || String(getTxMonthId(t)).startsWith(`${currYear}-01`))
    );
    const cesTargetYear = (workedPriorYear && currMonthIdx <= 2 && !consignedPriorCes) ? currYear : (currYear + 1);
    const cesCausationYear = cesTargetYear - 1;
    const cesRefMetrics = cesCausationYear === currYear ? m : calculateLaborMetrics(effCfg, new Date(cesCausationYear, 11, 30));
    const cesAmt = cesCausationYear === currYear
        ? Math.max(0, round2((cesRefMetrics.projCesantiasAnnual ?? cesRefMetrics.projCesantiasBase ?? 0) - (cesRefMetrics.paidCesantias?.total || 0)))
        : round2(cesRefMetrics.liqCesantias || cesRefMetrics.projCesantiasBase || 0);
    upsertAutoSub('AutoPay_Cesantias_Fund', {
        type: 'income', name: 'Consignación Cesantías (Fondo)', amount: cesAmt,
        cycle: 'annual', nextBillingDate: `${cesTargetYear}-02-14`, lastPaidMonthId: consignedPriorCes && cesTargetYear > currYear ? `${currYear}-02` : '',
        category: cesCat, reminderDays: 7, isPayrollAuto: true, payrollKind: 'cesantias', causationYear: cesCausationYear, isPatrimonialOnly: true
    });

    localStorage.setItem('myFinances', JSON.stringify(financeData));
};

// Sincronización viva e idempotente de Anticipos de Nómina hacia Recurrentes y Pendientes (POR CONFIRMAR)
window.syncPayrollAdvancesToRecurringAndPending = (refDate = currentDate) => {
    if (window.LumenSecurity?.isVaultLocked?.() || !financeData) return false;
    let mutated = false;

    const salCfgRaw = typeof safeJsonParse === 'function'
        ? safeJsonParse(localStorage.getItem('myFinancesSalary'), null)
        : null;
    const hasSalCfg = Boolean(salCfgRaw && Number(salCfgRaw.basicSalary) > 0 && typeof calculateLaborMetrics === 'function');
    let effCfg = null;
    if (hasSalCfg) {
        const compDays = round2(salCfgRaw.vacDaysCompensated || salCfgRaw.vacDaysComp || 0);
        effCfg = salCfgRaw._combinedVacDays
            ? salCfgRaw
            : { ...salCfgRaw, _combinedVacDays: true, vacDaysComp: compDays, vacDaysTaken: round2((salCfgRaw.vacDaysTaken || 0) + compDays) };
    }

    const currMonthId = getMonthId(refDate);
    const statusCache = new Map();
    const getMonthSt = (mId) => {
        if (!hasSalCfg || typeof getPayrollMonthStatus !== 'function') return null;
        if (!statusCache.has(mId)) {
            const [my, mm] = String(mId || currMonthId).split('-').map(Number);
            const refMDate = (my && mm) ? new Date(my, mm - 1, 15, 12, 0, 0) : refDate;
            const mObj = calculateLaborMetrics(effCfg, refMDate);
            statusCache.set(mId, {
                metrics: mObj,
                status: getPayrollMonthStatus(mId, effCfg, mObj)
            });
        }
        return statusCache.get(mId);
    };

    // 1. Recurrentes automáticos de Nómina (AutoPay_Salary_M / 1Q / 2Q)
    if (hasSalCfg && financeData.preferences?.syncSalaryRecurring !== false && Array.isArray(financeData.subscriptions)) {
        const salarySubs = financeData.subscriptions.filter(s =>
            s && s.isPayrollAuto && !s.isPatrimonialOnly &&
            (s.payrollKind === 'salary_m' || s.payrollKind === 'salary_1q' || s.payrollKind === 'salary_2q')
        );

        salarySubs.forEach(sub => {
            if (sub.status === 'paused' && sub._pausedByUser) return;
            const pk = String(sub.payrollKind || '');
            const slotKey = pk === 'salary_1q' ? '1Q' : (pk === 'salary_2q' ? '2Q' : 'M');
            const dueMonthId = (sub.nextBillingDate && /^\d{4}-\d{2}/.test(String(sub.nextBillingDate)))
                ? String(sub.nextBillingDate).slice(0, 7)
                : currMonthId;

            const entry = getMonthSt(dueMonthId);
            if (!entry || !entry.status?.hasSalary) return;
            const pSt = entry.status;
            const baseAmt = Math.max(0, round2(
                slotKey === '1Q' ? pSt.baseNet1Q : (slotKey === '2Q' ? pSt.baseNet2Q : pSt.baseNet)
            ));
            const slotPaid = slotKey === '1Q' ? !!pSt.paid1Q : (slotKey === '2Q' ? !!pSt.paid2Q : !!pSt.paidMonthly);
            const nextAmt = slotPaid
                ? baseAmt
                : Math.max(0, round2(
                    slotKey === '1Q' ? pSt.effNet1Q : (slotKey === '2Q' ? pSt.effNet2Q : pSt.netAfterAdvances)
                ));
            const advOffset = slotPaid ? 0 : Math.max(0, round2(baseAmt - nextAmt));

            if (
                Math.abs(round2(sub.amount || 0) - nextAmt) > 0.005 ||
                Math.abs(round2(sub.payrollBaseAmount || 0) - baseAmt) > 0.005 ||
                Math.abs(round2(sub.appliedAdvanceOffset || 0) - advOffset) > 0.005
            ) {
                sub.amount = nextAmt;
                sub.payrollBaseAmount = baseAmt;
                sub.appliedAdvanceOffset = advOffset;
                mutated = true;
            }

            if (!slotPaid && advOffset > 0 && nextAmt <= 0) {
                if (sub.status !== 'paused') {
                    sub.status = 'paused';
                    sub._pausedByAdvance = true;
                    mutated = true;
                }
            } else if (sub._pausedByAdvance && nextAmt > 0 && !sub._pausedByUser) {
                sub.status = 'active';
                delete sub._pausedByAdvance;
                mutated = true;
            }
        });
    }

    // 2. Movimientos Pendientes de Nómina (POR CONFIRMAR en Movimientos)
    if (Array.isArray(financeData.transactions)) {
        const isPendingMainPayroll = (t) => {
            if (!t || t.isDeleted || t.isAdjustment || t.type !== 'income' || t.status !== 'pending') return false;
            if (t.benefitType || (typeof isTxPayrollAdvance === 'function' && isTxPayrollAdvance(t))) return false;
            const norm = (str) => typeof normalizeCategoryName === 'function'
                ? normalizeCategoryName(stripLeadingEmoji(str || ''))
                : String(str || '').toLowerCase();
            const text = `${norm(t.category)} ${norm(t.subcategory)} ${norm(t.description)}`;
            if (!/\b(salario|nomina|quincena|sueldo)\b/.test(text)) return false;
            if (/\b(prima|cesantia|vacacion|bono|bonificacion|retroactivo|liquidacion|anticipo|adelanto)\b/.test(text)) return false;
            return true;
        };

        const pendingByMonth = new Map();
        financeData.transactions.forEach(t => {
            if (!isPendingMainPayroll(t)) return;
            const mId = getTxMonthId(t);
            if (!mId) return;
            if (!pendingByMonth.has(mId)) pendingByMonth.set(mId, []);
            pendingByMonth.get(mId).push(t);
        });

        pendingByMonth.forEach((txsInMonth, mId) => {
            const entry = getMonthSt(mId);
            const pSt = entry?.status || null;
            const isBiweekly = Boolean(pSt?.hasSalary && pSt.isBiweekly);
            const splitBoundary = pSt?.splitBoundary || 15;

            let fallbackAdvTotal = 0;
            if (!pSt || !pSt.hasSalary) {
                financeData.transactions.forEach(t => {
                    if (!t || t.isDeleted || !isTxClosed(t) || getTxMonthId(t) !== mId) return;
                    if (typeof isTxPayrollAdvance === 'function' && isTxPayrollAdvance(t)) {
                        fallbackAdvTotal = round2(fallbackAdvTotal + round2(t.amount || 0));
                    }
                });
            }

            const slotPools = isBiweekly
                ? {
                    '1Q': Math.max(0, round2((pSt.baseNet1Q || 0) - (pSt.effNet1Q || 0))),
                    '2Q': Math.max(0, round2((pSt.baseNet2Q || 0) - (pSt.effNet2Q || 0)))
                }
                : {
                    'M': pSt?.hasSalary ? Math.max(0, round2(pSt.advancesTotal || 0)) : fallbackAdvTotal
                };

            const expectedNetBySlot = pSt?.hasSalary
                ? { '1Q': pSt.effNet1Q, '2Q': pSt.effNet2Q, 'M': pSt.netAfterAdvances }
                : null;

            const resolveTxSlot = (tx) => {
                if (!isBiweekly) return 'M';
                if (tx.payrollPeriod === '1Q' || /\(1Q\)/i.test(String(tx.description || ''))) return '1Q';
                if (tx.payrollPeriod === '2Q' || /\(2Q\)/i.test(String(tx.description || ''))) return '2Q';
                const dt = typeof getTxEffectiveDateObj === 'function'
                    ? getTxEffectiveDateObj(tx, refDate)
                    : new Date(Number(tx.id) || Date.now());
                return dt.getDate() <= splitBoundary ? '1Q' : '2Q';
            };

            const sorted = [...txsInMonth].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
            sorted.forEach(tx => {
                const slot = resolveTxSlot(tx);
                const availAdv = Math.max(0, round2(slotPools[slot] || 0));
                const curAmt = Math.max(0, round2(tx.amount || 0));
                const curBud = Math.max(0, round2(tx.budgetedAmount || curAmt));

                if (tx.payrollBaseAmount === undefined) {
                    const expectedAfter = expectedNetBySlot ? round2(expectedNetBySlot[slot] || 0) : null;
                    const alreadyDiscounted = availAdv > 0 && expectedAfter !== null && Math.abs(curAmt - expectedAfter) <= 100;
                    tx.payrollBaseAmount = alreadyDiscounted ? round2(curAmt + availAdv) : curAmt;
                    tx.payrollBaseBudgetedAmount = alreadyDiscounted ? round2(curBud + availAdv) : curBud;
                    mutated = true;
                } else if (tx._lastSyncedPayrollNet !== undefined && Math.abs(curAmt - round2(tx._lastSyncedPayrollNet)) > 0.01) {
                    const prevOffset = Math.max(0, round2(tx.appliedAdvanceOffset || 0));
                    tx.payrollBaseAmount = round2(curAmt + prevOffset);
                    tx.payrollBaseBudgetedAmount = round2(curBud + prevOffset);
                    mutated = true;
                }

                const baseAmt = Math.max(0, round2(tx.payrollBaseAmount || 0));
                const baseBud = Math.max(0, round2(tx.payrollBaseBudgetedAmount || baseAmt));
                const appliedAdv = Math.min(baseAmt, availAdv);
                slotPools[slot] = Math.max(0, round2(availAdv - appliedAdv));

                const nextAmt = Math.max(0, round2(baseAmt - appliedAdv));
                const nextBud = Math.max(0, round2(baseBud - Math.min(baseBud, appliedAdv)));

                if (
                    Math.abs(curAmt - nextAmt) > 0.005 ||
                    Math.abs(curBud - nextBud) > 0.005 ||
                    Math.abs(round2(tx.appliedAdvanceOffset || 0) - appliedAdv) > 0.005 ||
                    tx._lastSyncedPayrollNet === undefined ||
                    Math.abs(round2(tx._lastSyncedPayrollNet) - nextAmt) > 0.005
                ) {
                    tx.amount = nextAmt;
                    tx.budgetedAmount = nextBud;
                    tx.appliedAdvanceOffset = appliedAdv;
                    tx._lastSyncedPayrollNet = nextAmt;
                    mutated = true;
                }
            });
        });
    }

    if (mutated) {
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        if (typeof window.renderSubscriptionsView === 'function' && !document.getElementById('subscriptions-modal')?.classList.contains('hidden')) {
            window.renderSubscriptionsView();
        }
    }
    return mutated;
};

// Conciliación automática al confirmar desde quick-income-form (Nómina, Primas, Intereses y Fondo de Cesantías)
document.getElementById('quick-income-form')?.addEventListener('submit', () => {
    setTimeout(() => {
        if (window.LumenSecurity?.isVaultLocked?.() || !financeData || !Array.isArray(financeData.subscriptions)) return;
        const benefitType = document.getElementById('quick-income-benefit-type')?.value || '';
        const cesMode = document.getElementById('quick-income-cesantias-mode')?.value || 'fund';
        const monthVal = document.getElementById('quick-income-month')?.value || getMonthId(currentDate);
        const periodVal = document.getElementById('quick-income-period')?.value || 'M';
        const amt = parseMoneyInput(document.getElementById('quick-income-amount')?.value);
        if (amt <= 0) return;

        let targetSub = quickIncomeContext?.linkedSubscriptionId
            ? financeData.subscriptions.find(s => String(s.id) === String(quickIncomeContext.linkedSubscriptionId))
            : null;

        if (!targetSub) {
            const mNum = parseInt(String(monthVal).split('-')[1], 10) || 1;
            let expectedId = '';
            if (!benefitType) expectedId = periodVal === '1Q' ? 'AutoPay_Salary_1Q' : (periodVal === '2Q' ? 'AutoPay_Salary_2Q' : 'AutoPay_Salary_M');
            else if (benefitType === 'prima') expectedId = mNum <= 6 ? 'AutoPay_Prima_Jun' : 'AutoPay_Prima_Dec';
            else if (benefitType === 'intereses_cesantias') expectedId = 'AutoPay_Intereses_Ces';
            else if (benefitType === 'cesantias') expectedId = 'AutoPay_Cesantias_Fund';
            if (expectedId) targetSub = financeData.subscriptions.find(s => String(s.id) === expectedId && s.status === 'active') || null;
        }

        const txYear = parseInt(String(monthVal).slice(0, 4), 10) || currentDate.getFullYear();
        const effCausationYear = Number(quickIncomeContext?.causationYear || targetSub?.causationYear) || (benefitType === 'cesantias' || benefitType === 'intereses_cesantias' ? (parseInt(String(monthVal).split('-')[1], 10) <= 3 ? txYear - 1 : txYear) : txYear);

        if (benefitType === 'cesantias' && cesMode === 'fund') {
            const cesPockets = typeof getCesantiasPockets === 'function' ? getCesantiasPockets() : [];
            const chosenId = document.getElementById('quick-income-fund-select')?.value;
            const targetPocket = cesPockets.find(p => String(p.id) === String(chosenId)) || cesPockets[cesPockets.length - 1];
            if (targetPocket) {
                const now = new Date();
                const alreadyLogged = (financeData.transactions || []).some(t =>
                    !t.isDeleted && t.isCesantiasFundDeposit &&
                    (t._loggedAt ? (now.getTime() - t._loggedAt) < 4000 : Math.abs(now.getTime() - Number(t.id)) < 4000)
                );
                if (!alreadyLogged) {
                    const prevSubDate = targetSub?.nextBillingDate || `${monthVal}-14`;
                    const [cY, cM] = String(monthVal || '').split('-').map(Number);
                    const cycleStart = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
                    const safeDay = (cycleStart > 1 && 14 >= cycleStart) ? Math.max(1, cycleStart - 1) : 14;
                    const cesDateObj = (monthVal === getMonthId(now) || !cY || !cM)
                        ? now
                        : new Date(cY, cM - 1, safeDay, 12, 0, 0);
                    const safeCesId = typeof window.allocUniqueTxId === 'function'
                        ? window.allocUniqueTxId(cesDateObj.getTime())
                        : (cesDateObj.getTime() + Math.floor(Math.random() * 300));

                    financeData.transactions.push({
                        id: safeCesId,
                        _loggedAt: now.getTime(),
                        monthId: monthVal,
                        type: 'transfer',
                        status: 'closed',
                        account: 'Empleador_Cesantias',
                        _accLabel: 'Empleador',
                        toAccount: targetPocket.id,
                        category: 'Cesantías e Intereses',
                        subcategory: 'Fondo de Cesantías',
                        description: `Consignación Cesantías (${effCausationYear})`,
                        amount: amt,
                        date: `${cesDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${cesDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
                        isAdjustment: true,
                        isCesantiasFundDeposit: true,
                        benefitType: effCausationYear < txYear ? 'cesantias_prior_year' : 'cesantias',
                        benefitCausationYear: effCausationYear,
                        linkedSubscriptionId: targetSub?.id || undefined,
                        prevSubscriptionBillingDate: targetSub ? prevSubDate : undefined
                    });
                }
            }
        } else {
            const lastTx = (financeData.transactions || [])[financeData.transactions.length - 1];
            if (lastTx && !lastTx.isDeleted && lastTx.monthId === monthVal && Math.abs(round2(lastTx.amount) - amt) < 1) {
                if (benefitType === 'intereses_cesantias' && effCausationYear < txYear) {
                    lastTx.benefitType = 'intereses_cesantias_prior_year';
                    lastTx.benefitCausationYear = effCausationYear;
                }
                if (targetSub && !lastTx.linkedSubscriptionId) {
                    lastTx.linkedSubscriptionId = targetSub.id;
                    lastTx.prevSubscriptionBillingDate = targetSub.nextBillingDate;
                }
            }
        }

        if (targetSub && monthVal <= getMonthId(currentDate)) {
            if (!targetSub.nextBillingDate || targetSub.nextBillingDate.startsWith(monthVal) || targetSub.nextBillingDate <= `${monthVal}-31`) {
                targetSub.lastPaidMonthId = monthVal;
                advanceSubscriptionNextDate(targetSub, targetSub.nextBillingDate);
            }
        }

        localStorage.setItem('myFinances', JSON.stringify(financeData));
        if (typeof renderSubscriptionsView === 'function') renderSubscriptionsView();
        updateDashboard();
    }, 30);
});

document.getElementById('profile-vac-days-taken')?.addEventListener('input', (e) => {
    const raw = localStorage.getItem('myFinancesSalary');
    let parsed = null;
    if (typeof safeJsonParse === 'function') {
        parsed = safeJsonParse(raw, {});
    } else {
        try { parsed = JSON.parse(raw || '{}'); } catch (_) { parsed = {}; }
    }
    const config = (parsed && typeof parsed === 'object') ? parsed : {};
    config.vacDaysTaken = Math.max(0, round2(parseFloat(e.target.value) || 0));
    localStorage.setItem('myFinancesSalary', JSON.stringify(config));
    renderSalaryUI(false);
});

document.getElementById('profile-vac-days-comp')?.addEventListener('input', (e) => {
    const raw = localStorage.getItem('myFinancesSalary');
    let parsed = null;
    if (typeof safeJsonParse === 'function') {
        parsed = safeJsonParse(raw, {});
    } else {
        try { parsed = JSON.parse(raw || '{}'); } catch (_) { parsed = {}; }
    }
    const config = (parsed && typeof parsed === 'object') ? parsed : {};
    const compDays = Math.max(0, round2(parseFloat(e.target.value) || 0));
    config.vacDaysComp = compDays;
    config.vacDaysCompensated = compDays;
    localStorage.setItem('myFinancesSalary', JSON.stringify(config));
    renderSalaryUI(false);
});

// Aumento de Sueldo con Vigencia y Retroactivo
let isSyncingRaise = false;

const parseCleanCOP = (val) => {
    if (typeof parseMoneyInput === 'function') return parseMoneyInput(val);
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number') return round2(val);
    const clean = String(val).replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
    return round2(parseFloat(clean) || 0);
};

const computeRaiseSimulation = (newBasic) => {
    const prevConfig = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
    const formBasic = parseCleanCOP(document.getElementById('profile-basic-salary')?.value);
    const currentBasic = (formBasic === newBasic && prevConfig.lastRaise?.oldBasic > 0)
        ? round2(prevConfig.lastRaise.oldBasic)
        : formBasic;

    return computeSalaryRaiseSimulation({
        currentBasic,
        newBasic,
        baseSalaryConfig: prevConfig,
        effMonth: document.getElementById('raise-effective-month')?.value,
        effPeriod: document.getElementById('raise-effective-period')?.value || 'M',
        isRetro: !!document.getElementById('raise-is-retro')?.checked,
        retroFromMonth: document.getElementById('raise-retro-from-month')?.value,
        retroFromPeriod: document.getElementById('raise-retro-from-period')?.value || 'M',
        retroPayMonth: document.getElementById('raise-retro-pay-month')?.value,
        retroPayPeriod: document.getElementById('raise-retro-pay-period')?.value || 'M'
    });
};

const renderSalaryRaisePreview = (newBasic) => {
    const previewBox = document.getElementById('raise-preview-box');
    if (!previewBox) return;

    const sim = computeRaiseSimulation(newBasic);
    if (!sim) {
        previewBox.classList.add('hidden');
        previewBox.innerHTML = '';
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const isIncrease = sim.diff > 0;
    const keepBadgeHtml = isIncrease
        ? (sim.netKeepPct > 0
            ? `<span class="widget-badge ${sim.netKeepPct >= 75 ? 'good' : ''}" style="font-size:0.5938rem; margin-left:4px;">Libre ${String(sim.netKeepPct).replace('.', ',')}%</span>`
            : `<span class="widget-badge danger" style="font-size:0.5938rem; margin-left:4px;">Caída neta</span>`)
        : '';

    const annualRowHtml = Number.isFinite(sim.annualTotalPackageDiff) && sim.annualTotalPackageDiff !== 0
        ? `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:4px; font-size:0.6562rem;">
                <span style="color:var(--text-muted);">Paquete anual (+Primas/Ces./Vac.):</span>
                <strong class="${sim.annualTotalPackageDiff >= 0 ? 'positive' : 'negative'} privacy-sensitive" style="white-space:nowrap; flex-shrink:0;">${sim.annualTotalPackageDiff >= 0 ? '+' : ''}${formatMoneyHtml(sim.annualTotalPackageDiff)}/año</strong>
            </div>`
        : '';

    const legalAlertsHtml = Array.isArray(sim.legalAlerts) && sim.legalAlerts.length > 0
        ? `<div style="display:flex; flex-direction:column; gap:4px; margin-top:6px; padding-top:6px; border-top:1px dashed var(--border-color);">
            ${sim.legalAlerts.map(al => {
                const col = al.kind === 'warn' ? 'var(--sem-alert)' : (al.kind === 'good' ? 'var(--sem-income)' : 'var(--accent)');
                return `<div style="font-size:0.6562rem; line-height:1.35; color:${col};"><b>${esc(al.title)}:</b> <span style="color:var(--text-muted);">${esc(al.detail)}</span></div>`;
            }).join('')}
        </div>`
        : '';

    let retroHtml = '';
    if (sim.isRetro) {
        if (sim.retroHalfMonths > 0 && sim.retroNetAmount > 0) {
            const monthsEq = sim.retroHalfMonths / 2;
            const periodText = `${sim.retroHalfMonths} quincena${sim.retroHalfMonths !== 1 ? 's' : ''} (${String(monthsEq).replace('.', ',')} mes${monthsEq !== 1 ? 'es' : ''})`;
            retroHtml = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:6px; padding-top:5px; border-top:1px dashed var(--accent-border); color:var(--accent);">
                    <span style="display:inline-flex; align-items:center; gap:5px; min-width:0;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg><span>Retroactivo (${periodText}):</span></span>
                    <strong class="privacy-sensitive" style="white-space:nowrap;">+${formatMoneyHtml(sim.retroNetAmount)}</strong>
                </div>`;
        } else {
            retroHtml = `<div style="display:flex; align-items:flex-start; gap:6px; margin-top:6px; font-size:0.6562rem; color:var(--sem-alert);"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; margin-top:1px;"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><span>La fecha retroactiva debe ser anterior a la fecha en que aplica el aumento.</span></div>`;
        }
    }

    const dHealth = round2(sim.newMetrics.health - sim.currentMetrics.health);
    const dPension = round2(sim.newMetrics.pension - sim.currentMetrics.pension);
    const dFsp = round2(sim.newMetrics.fsp - sim.currentMetrics.fsp);
    const dRet = round2(sim.newMetrics.ret - sim.currentMetrics.ret);
    const fmtSmallDed = (d, curV, newV) => {
        if (curV === 0 && newV === 0) return `<span style="color:var(--text-muted);">No ($ 0)</span>`;
        if (d > 0) return `<span class="negative privacy-sensitive">-${formatMoney(d)}</span>`;
        if (d < 0) return `<span class="positive privacy-sensitive">+${formatMoney(Math.abs(d))}</span>`;
        return `<span style="color:var(--text-muted);">$ 0,00</span>`;
    };

    previewBox.classList.remove('hidden');
    previewBox.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:4px;">
            <span style="color:var(--text-muted);">Diferencia bruta:</span>
            <strong class="${isIncrease ? 'positive' : 'negative'} privacy-sensitive" style="white-space:nowrap; flex-shrink:0;">${isIncrease ? '+' : ''}${formatMoneyHtml(sim.diff)} (${isIncrease ? '+' : ''}${String(sim.pct).replace('.', ',')}%)</strong>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
            <span style="color:var(--text-muted);">Nuevo neto mensual:</span>
            <strong class="privacy-sensitive" style="color:var(--text-main); white-space:nowrap; flex-shrink:0;">${formatMoneyHtml(sim.newMetrics.net)}</strong>
        </div>
        <div style="padding:7px 9px; margin-bottom:6px; border-radius:10px; background:var(--surface-card); border:1px solid var(--border-color); display:grid; grid-template-columns:1fr 1fr; gap:4px 10px; font-size:0.6562rem;">
            <div style="display:flex; justify-content:space-between; gap:4px;"><span style="color:var(--text-muted);">Salud:</span><b>${fmtSmallDed(dHealth, sim.currentMetrics.health, sim.newMetrics.health)}</b></div>
            <div style="display:flex; justify-content:space-between; gap:4px;"><span style="color:var(--text-muted);">Pensión:</span><b>${fmtSmallDed(dPension, sim.currentMetrics.pension, sim.newMetrics.pension)}</b></div>
            <div style="display:flex; justify-content:space-between; gap:4px;"><span style="color:var(--text-muted);">FSP:</span><b>${fmtSmallDed(dFsp, sim.currentMetrics.fsp, sim.newMetrics.fsp)}</b></div>
            <div style="display:flex; justify-content:space-between; gap:4px;"><span style="color:var(--text-muted);">Retef.:</span><b>${fmtSmallDed(dRet, sim.currentMetrics.ret, sim.newMetrics.ret)}</b></div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-top:6px; border-top:1px dashed var(--border-color);">
            <span style="color:var(--text-muted); white-space:nowrap;">Aumento en bolsillo:</span>
            <div style="text-align:right; white-space:nowrap; flex-shrink:0;">
                <strong class="${sim.netDiff >= 0 ? 'positive' : 'negative'} privacy-sensitive">${sim.netDiff >= 0 ? '+' : ''}${formatMoneyHtml(sim.netDiff)}/mes</strong>${keepBadgeHtml}
            </div>
        </div>
        ${annualRowHtml}
        ${legalAlertsHtml}
        ${retroHtml}
    `;
};

document.getElementById('raise-is-retro')?.addEventListener('change', (e) => {
    const fields = document.getElementById('raise-retro-fields');
    if (e.target.checked) fields?.classList.remove('hidden');
    else fields?.classList.add('hidden');
    renderSalaryRaisePreview(parseCleanCOP(document.getElementById('raise-new-salary-input')?.value));
});

document.getElementById('raise-effective-month')?.addEventListener('change', (e) => {
    const payMonthEl = document.getElementById('raise-retro-pay-month');
    if (payMonthEl && e.target.value) payMonthEl.value = e.target.value;
    renderSalaryRaisePreview(parseCleanCOP(document.getElementById('raise-new-salary-input')?.value));
});

['raise-effective-period', 'raise-retro-from-month', 'raise-retro-from-period', 'raise-retro-pay-month', 'raise-retro-pay-period'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => {
        renderSalaryRaisePreview(parseCleanCOP(document.getElementById('raise-new-salary-input')?.value));
    });
});

document.getElementById('raise-new-salary-input')?.addEventListener('input', (e) => {
    if (isSyncingRaise) return;
    isSyncingRaise = true;
    const currentBasic = parseCleanCOP(document.getElementById('profile-basic-salary')?.value);
    const newBasic = parseCleanCOP(e.target.value);
    const pctInput = document.getElementById('raise-pct-input');

    if (currentBasic > 0 && newBasic > 0) {
        const pct = round2(((newBasic - currentBasic) / currentBasic) * 100);
        if (pctInput) pctInput.value = pct !== 0 ? String(pct).replace('.', ',') : '';
        renderSalaryRaisePreview(newBasic);
    } else {
        if (pctInput) pctInput.value = '';
        renderSalaryRaisePreview(0);
    }
    isSyncingRaise = false;
});

document.getElementById('raise-pct-input')?.addEventListener('input', (e) => {
    if (isSyncingRaise) return;
    isSyncingRaise = true;
    const currentBasic = parseCleanCOP(document.getElementById('profile-basic-salary')?.value);
    const pct = parseCleanCOP(e.target.value);
    const newSalInput = document.getElementById('raise-new-salary-input');

    if (currentBasic > 0 && pct !== 0) {
        const newBasic = round2(currentBasic * (1 + pct / 100));
        if (newSalInput) newSalInput.value = formatNumberInput(newBasic);
        renderSalaryRaisePreview(newBasic);
    } else {
        if (newSalInput) newSalInput.value = '';
        renderSalaryRaisePreview(0);
    }
    isSyncingRaise = false;
});

const NON_SALARY_MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const ensureNonSalaryPeriodicityStyles = () => {
    if (document.getElementById('ns-periodicity-styles')) return;
    const st = document.createElement('style');
    st.id = 'ns-periodicity-styles';
    st.textContent = `
        .non-salary-item-row .ns-row-bottom {
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
            gap: 8px !important;
            width: 100%;
        }
        .non-salary-item-row .ns-month-wrap {
            width: 100% !important;
            min-width: 0 !important;
            flex: none !important;
        }
        .non-salary-item-row .ns-month-wrap .bento-select-trigger {
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            box-sizing: border-box;
        }
        .non-salary-item-row .ns-month-wrap select.ns-item-month {
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
            box-sizing: border-box;
        }
        .non-salary-item-row .ns-month-wrap .bento-trigger-text {
            flex: 1 1 auto;
            min-width: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            text-align: left;
        }
        .non-salary-item-row .ns-month-wrap .bento-trigger-chevron {
            flex-shrink: 0;
        }
        .non-salary-item-row .ns-taxable-pill {
            width: 100% !important;
            max-width: 100% !important;
            justify-content: flex-start !important;
            box-sizing: border-box;
            margin: 0 !important;
        }
        .ns-quincena-target-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            flex-wrap: wrap;
            gap: 6px;
            margin-top: 8px;
            padding: 6px 8px;
            border-radius: 10px;
            background: var(--surface-subtle, rgba(148, 163, 184, 0.08));
            border: 1px solid var(--border-color);
        }
        .ns-quincena-target-bar.hidden { display: none !important; }
        .ns-q-chip-group { display: flex; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
        .ns-q-chip {
            appearance: none;
            border: 1px solid var(--border-color);
            background: transparent;
            color: var(--text-muted);
            font-size: 0.6875rem;
            font-weight: 700;
            padding: 4px 8px;
            border-radius: 8px;
            cursor: pointer;
            transition: all 0.15s ease;
            white-space: nowrap;
        }
        .ns-q-chip.active {
            background: rgba(16, 185, 129, 0.14);
            color: var(--accent-text, var(--accent, #059669));
            border-color: var(--accent, #10b981);
        }
        .ns-period-hint {
            margin-top: 6px;
            font-size: 0.6875rem;
            color: var(--text-muted);
            font-weight: 500;
            line-height: 1.35;
        }
    `;
    document.head.appendChild(st);
};

const getLiveFormPaySchedule = (refDate = currentDate) => {
    const saved = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
    const freqEl = document.getElementById('profile-pay-frequency');
    const payDayEl = document.getElementById('profile-pay-day');
    const c1El = document.getElementById('profile-custom-pay-day-1');
    const c2El = document.getElementById('profile-custom-pay-day-2');

    const frequency = freqEl?.value || saved.frequency || 'monthly';
    const isBiweekly = frequency === 'biweekly';
    const payDay = payDayEl?.value || saved.payDay || '30';

    let c1 = parseInt(c1El?.value, 10);
    let c2 = parseInt(c2El?.value, 10);
    if (!Number.isFinite(c1)) c1 = Number.isFinite(parseInt(saved.customPayDay1, 10)) ? parseInt(saved.customPayDay1, 10) : (isBiweekly ? 15 : 30);
    if (!Number.isFinite(c2)) c2 = Number.isFinite(parseInt(saved.customPayDay2, 10)) ? parseInt(saved.customPayDay2, 10) : 30;
    c1 = Math.min(31, Math.max(1, c1));
    c2 = Math.min(31, Math.max(1, c2));
    if (isBiweekly) {
        if (c1 === c2) c2 = c1 < 31 ? c1 + 1 : Math.max(1, c1 - 1);
        if (c1 > c2) [c1, c2] = [c2, c1];
    }

    const tempCfg = { frequency, payDay, customPayDay1: c1, customPayDay2: c2 };
    const refYear = (refDate instanceof Date ? refDate : currentDate).getFullYear();
    const resolveForMonth = (mIdx) => {
        if (typeof window.getResolvedSalaryPayDays === 'function') {
            return window.getResolvedSalaryPayDays(tempCfg, refYear, mIdx);
        }
        const maxD = new Date(refYear, mIdx + 1, 0).getDate();
        return isBiweekly ? [Math.min(15, maxD), Math.min(30, maxD)] : [Math.min(30, maxD)];
    };

    let pairTag = 'Días 15 y 30';
    let q1Tag = 'Día 15';
    let q2Tag = 'Día 30';
    let mFixedTag = 'Día 30';

    if (payDay === 'custom') {
        pairTag = `Días ${c1} y ${c2}`;
        q1Tag = `Día ${c1}`;
        q2Tag = `Día ${c2}`;
        mFixedTag = `Día ${c1}`;
    } else if (payDay === 'last') {
        pairTag = '15 y Fin mes';
        q1Tag = 'Día 15';
        q2Tag = 'Fin mes';
        mFixedTag = 'Último día';
    } else if (payDay === 'penultimate') {
        pairTag = '15 y Penúlt. hábil';
        q1Tag = 'Día 15';
        q2Tag = 'Penúlt. hábil';
        mFixedTag = 'Penúlt. hábil';
    } else if (payDay === 'antepenultimate') {
        pairTag = '15 y Antepenúlt. hábil';
        q1Tag = 'Día 15';
        q2Tag = 'Antepenúlt. hábil';
        mFixedTag = 'Antepenúlt. hábil';
    }

    return { frequency, isBiweekly, payDay, customPayDay1: c1, customPayDay2: c2, pairTag, q1Tag, q2Tag, mFixedTag, resolveForMonth };
};

const buildNonSalaryMonthOptionsHTML = (sched, selectedValue = 'all') => {
    if (sched.isBiweekly) {
        return [
            `<option value="biweekly_each" ${selectedValue === 'biweekly_each' ? 'selected' : ''}>Cada quincena (${sched.pairTag})</option>`,
            `<option value="all_1q" ${selectedValue === 'all_1q' ? 'selected' : ''}>Mensual fijo · 1Q (${sched.q1Tag})</option>`,
            `<option value="all_2q" ${selectedValue === 'all_2q' ? 'selected' : ''}>Mensual fijo · 2Q (${sched.q2Tag})</option>`,
            `<option value="all_split" ${selectedValue === 'all_split' ? 'selected' : ''}>Mensual fijo · 50/50 (${sched.pairTag})</option>`,
            ...NON_SALARY_MONTH_NAMES.map((mName, idx) => `<option value="${idx}" ${selectedValue === String(idx) ? 'selected' : ''}>Solo en ${mName}</option>`)
        ].join('');
    }
    return [
        `<option value="all" ${selectedValue === 'all' ? 'selected' : ''}>Cada mes (Fijo · ${sched.mFixedTag})</option>`,
        ...NON_SALARY_MONTH_NAMES.map((mName, idx) => {
            const dM = sched.resolveForMonth(idx)[0] || 30;
            return `<option value="${idx}" ${selectedValue === String(idx) ? 'selected' : ''}>Solo en ${mName} (Día ${dM})</option>`;
        })
    ].join('');
};

const resolveSelectValueForRowState = (sched, monthVal, periodMode) => {
    const normM = (monthVal === undefined || monthVal === null || monthVal === '') ? 'all' : String(monthVal);
    const isRecurring = normM === 'all' || normM === 'biweekly_each' || normM === 'all_1q' || normM === 'all_2q' || normM === 'all_split';
    if (!isRecurring) return normM;
    if (!sched.isBiweekly) return 'all';
    if (periodMode === 'each_quincena') return 'biweekly_each';
    if (periodMode === 'monthly_1q') return 'all_1q';
    if (periodMode === 'monthly_2q') return 'all_2q';
    return 'all_split';
};

const refreshSingleNonSalaryRowMeta = (row, sched = getLiveFormPaySchedule(currentDate)) => {
    if (!row) return;
    const sel = row.querySelector('.ns-item-month');
    const amtInp = row.querySelector('.ns-item-amount');
    const qBar = row.querySelector('.ns-quincena-target-bar');
    const hintEl = row.querySelector('.ns-period-hint');
    const selVal = sel?.value || 'all';
    const amt = parseCleanCOP(amtInp?.value);

    const isSpecificMonth = /^\d+$/.test(selVal) && Number(selVal) >= 0 && Number(selVal) <= 11;
    const mIdx = isSpecificMonth ? Number(selVal) : currentDate.getMonth();
    const mName = NON_SALARY_MONTH_NAMES[mIdx] || '';
    const mDays = sched.resolveForMonth(mIdx);
    const d1 = mDays[0] || 15;
    const d2 = mDays[1] || mDays[0] || 30;

    if (amtInp) {
        if (sched.isBiweekly && selVal === 'biweekly_each') amtInp.placeholder = 'Valor por quincena ($)';
        else if (isSpecificMonth) amtInp.placeholder = `Valor en ${mName} ($)`;
        else amtInp.placeholder = 'Valor mensual ($)';
    }

    let qTarget = row.dataset.quincenaTarget || '2Q';
    if (qTarget !== '1Q' && qTarget !== '2Q' && qTarget !== 'split') qTarget = '2Q';

    if (qBar) {
        const showQBar = sched.isBiweekly && isSpecificMonth;
        qBar.classList.toggle('hidden', !showQBar);
        const btn1 = qBar.querySelector('[data-q-target="1Q"]');
        const btn2 = qBar.querySelector('[data-q-target="2Q"]');
        const btnS = qBar.querySelector('[data-q-target="split"]');
        if (btn1) btn1.textContent = `1Q · Día ${d1}`;
        if (btn2) btn2.textContent = `2Q · Día ${d2}`;
        if (btnS) btnS.textContent = '50 / 50';
        [btn1, btn2, btnS].forEach(btn => {
            if (!btn) return;
            const act = btn.dataset.qTarget === qTarget;
            btn.classList.toggle('active', act);
            btn.setAttribute('aria-pressed', act ? 'true' : 'false');
        });
    }

    if (hintEl) {
        if (sched.isBiweekly) {
            if (selVal === 'biweekly_each') {
                hintEl.textContent = amt > 0
                    ? `Recibes ${formatMoney(amt)} en cada corte (${sched.pairTag}) | Consolidado mes: ${formatMoney(round2(amt * 2))}`
                    : `Se paga en ambos cortes (${sched.pairTag}) | El motor consolida ×2 al mes`;
            } else if (selVal === 'all_1q') {
                hintEl.textContent = `100% en 1ra Quincena (${sched.q1Tag}) | 2da Quincena: $ 0`;
            } else if (selVal === 'all_2q') {
                hintEl.textContent = `100% en 2da Quincena (${sched.q2Tag}) | 1ra Quincena: $ 0`;
            } else if (selVal === 'all_split') {
                hintEl.textContent = amt > 0
                    ? `50% en 1Q (${formatMoney(round2(amt / 2))} · ${sched.q1Tag}) y 50% en 2Q (${formatMoney(round2(amt - round2(amt / 2)))} · ${sched.q2Tag})`
                    : `Divide el valor mensual mitad en ${sched.q1Tag} y mitad en ${sched.q2Tag}`;
            } else if (isSpecificMonth) {
                if (qTarget === '1Q') hintEl.textContent = `Entra completo en la 1ra Quincena de ${mName} (Día ${d1})`;
                else if (qTarget === '2Q') hintEl.textContent = `Entra completo en la 2da Quincena de ${mName} (Día ${d2})`;
                else hintEl.textContent = `Se divide 50/50 entre Día ${d1} y Día ${d2} de ${mName}`;
            }
        } else {
            if (isSpecificMonth) {
                hintEl.textContent = `Entra en el pago de ${mName} (Día ${d1})`;
            } else {
                hintEl.textContent = `Se suma en cada pago mensual (${sched.mFixedTag})`;
            }
        }
    }
};

const getNonSalaryItemsFromDOM = () => {
    const rows = document.querySelectorAll('#non-salary-items-list .non-salary-item-row');
    const sched = getLiveFormPaySchedule(currentDate);
    const items = [];
    rows.forEach((row, idx) => {
        const rawName = (row.querySelector('.ns-item-name')?.value || '').trim();
        const amount = parseCleanCOP(row.querySelector('.ns-item-amount')?.value);
        const selVal = row.querySelector('.ns-item-month')?.value || 'all';
        const taxable = !!row.querySelector('.ns-item-taxable')?.checked;

        let month = 'all';
        let periodMode = 'monthly_split';
        let quincenaTarget = 'split';

        if (sched.isBiweekly) {
            if (selVal === 'biweekly_each') {
                month = 'all';
                periodMode = 'each_quincena';
                quincenaTarget = 'both';
            } else if (selVal === 'all_1q') {
                month = 'all';
                periodMode = 'monthly_1q';
                quincenaTarget = '1Q';
            } else if (selVal === 'all_2q') {
                month = 'all';
                periodMode = 'monthly_2q';
                quincenaTarget = '2Q';
            } else if (selVal === 'all_split' || selVal === 'all') {
                month = 'all';
                periodMode = 'monthly_split';
                quincenaTarget = 'split';
            } else {
                month = selVal;
                periodMode = 'single_month';
                const rq = row.dataset.quincenaTarget;
                quincenaTarget = (rq === '1Q' || rq === '2Q' || rq === 'split') ? rq : '2Q';
            }
        } else {
            if (selVal === 'all' || selVal === 'biweekly_each' || selVal === 'all_1q' || selVal === 'all_2q' || selVal === 'all_split') {
                month = 'all';
                periodMode = 'monthly_split';
                quincenaTarget = 'split';
            } else {
                month = selVal;
                periodMode = 'single_month';
                const rq = row.dataset.quincenaTarget;
                quincenaTarget = (rq === '1Q' || rq === '2Q' || rq === 'split') ? rq : '2Q';
            }
        }

        if (amount > 0 || rawName.length > 0) {
            items.push({
                id: row.dataset.itemId || `ns_${Date.now()}_${idx}`,
                name: rawName || `Concepto ${idx + 1}`,
                amount,
                month,
                periodMode,
                quincenaTarget,
                taxable
            });
        }
    });
    return items;
};

const summarizeNonSalaryForMonth = (items = [], hasNonSalary = true, refDate = currentDate, freqOverride = null) => {
    if (!hasNonSalary || !Array.isArray(items)) {
        return { totalMonth: 0, taxableMonth: 0, total1Q: 0, total2Q: 0, taxable1Q: 0, taxable2Q: 0, activeCount: 0 };
    }
    const freq = freqOverride || getLiveFormPaySchedule(refDate).frequency;
    if (typeof globalThis.resolveNonSalaryMonthBreakdown === 'function') {
        const res = globalThis.resolveNonSalaryMonthBreakdown({ frequency: freq, hasNonSalary, nonSalaryItems: items }, refDate.getMonth());
        return {
            totalMonth: res.total,
            taxableMonth: res.taxable,
            total1Q: res.total1Q,
            total2Q: res.total2Q,
            taxable1Q: res.taxable1Q,
            taxable2Q: res.taxable2Q,
            activeCount: res.activeCount
        };
    }
    const mIdx = String(refDate.getMonth());
    let totalMonth = 0, taxableMonth = 0, activeCount = 0;
    items.forEach(it => {
        const rawAmt = round2(it.amount || 0);
        if (rawAmt <= 0) return;
        if (it.month === 'all' || String(it.month) === mIdx) {
            const effAmt = (it.month === 'all' && it.periodMode === 'each_quincena') ? round2(rawAmt * 2) : rawAmt;
            totalMonth = round2(totalMonth + effAmt);
            if (it.taxable !== false) taxableMonth = round2(taxableMonth + effAmt);
            activeCount++;
        }
    });
    const half = round2(totalMonth / 2);
    return { totalMonth, taxableMonth, total1Q: half, total2Q: round2(totalMonth - half), taxable1Q: round2(taxableMonth / 2), taxable2Q: round2(taxableMonth - round2(taxableMonth / 2)), activeCount };
};

const syncNonSalaryToggleBtnState = (isExpanded) => {
    const toggleBtn = document.getElementById('btn-toggle-non-salary-list');
    const list = document.getElementById('non-salary-items-list');
    if (!toggleBtn || !list) return;

    const totalRows = list.children.length;
    if (totalRows === 0) {
        toggleBtn.classList.add('hidden');
        return;
    }
    toggleBtn.classList.remove('hidden');
    toggleBtn.innerText = isExpanded ? 'Ocultar ▴' : `Mostrar (${totalRows}) ▾`;
};

const updateNonSalaryMonthSummaryBadge = () => {
    const summaryEl = document.getElementById('non-salary-month-summary');
    if (!summaryEl) return;
    const sched = getLiveFormPaySchedule(currentDate);
    const hasNonSal = !!document.getElementById('profile-has-non-salary')?.checked;
    const items = getNonSalaryItemsFromDOM();
    const validCount = items.filter(it => round2(it.amount) > 0).length;
    const { totalMonth, total1Q, total2Q } = summarizeNonSalaryForMonth(items, hasNonSal, currentDate, sched.frequency);
    const monthName = NON_SALARY_MONTH_NAMES[currentDate.getMonth()];
    const splitInfo = (sched.isBiweekly && totalMonth > 0)
        ? ` <span style="opacity:0.85;">(1Q: <span style="white-space:nowrap;">${formatMoney(total1Q)}</span> · 2Q: <span style="white-space:nowrap;">${formatMoney(total2Q)}</span>)</span>`
        : '';
    summaryEl.innerHTML = `${validCount} guardado${validCount !== 1 ? 's' : ''} - ${monthName}: <span style="white-space:nowrap;">${formatMoney(totalMonth)}</span>${splitInfo}`;
};

const syncNonSalaryRowsWithPaySchedule = ({ convertAmountsOnFreqSwitch = false } = {}) => {
    ensureNonSalaryPeriodicityStyles();
    const list = document.getElementById('non-salary-items-list');
    if (!list) return;
    const sched = getLiveFormPaySchedule(currentDate);
    const rows = list.querySelectorAll('.non-salary-item-row');

    rows.forEach(row => {
        const sel = row.querySelector('.ns-item-month');
        const amtInp = row.querySelector('.ns-item-amount');
        if (!sel) return;

        let monthVal = row.dataset.monthVal || 'all';
        let periodMode = row.dataset.periodMode || (sched.isBiweekly ? 'monthly_split' : 'monthly_split');
        const amt = parseCleanCOP(amtInp?.value);

        if (convertAmountsOnFreqSwitch) {
            if (!sched.isBiweekly && monthVal === 'all') {
                if (periodMode === 'each_quincena') {
                    if (amt > 0 && amtInp) {
                        amtInp.value = formatNumberInput(round2(amt * 2));
                        row.dataset.scaledFromEachQuincena = '1';
                    }
                    periodMode = 'monthly_split';
                } else if (periodMode === 'monthly_1q' || periodMode === 'monthly_2q') {
                    row.dataset.savedBiweeklyMode = periodMode;
                    periodMode = 'monthly_split';
                }
            } else if (sched.isBiweekly && monthVal === 'all') {
                if (row.dataset.scaledFromEachQuincena === '1') {
                    if (amt > 0 && amtInp) amtInp.value = formatNumberInput(round2(amt / 2));
                    delete row.dataset.scaledFromEachQuincena;
                    periodMode = 'each_quincena';
                } else if (row.dataset.savedBiweeklyMode) {
                    periodMode = row.dataset.savedBiweeklyMode;
                    delete row.dataset.savedBiweeklyMode;
                } else if (amt <= 0 && !(row.querySelector('.ns-item-name')?.value || '').trim()) {
                    periodMode = 'each_quincena';
                }
            }
        }

        row.dataset.monthVal = monthVal;
        row.dataset.periodMode = periodMode;

        const targetSelVal = resolveSelectValueForRowState(sched, monthVal, periodMode);
        sel.innerHTML = buildNonSalaryMonthOptionsHTML(sched, targetSelVal);
        sel.value = targetSelVal;
        if (typeof window.syncBentoSelect === 'function') {
            try { window.syncBentoSelect(sel); } catch (_e) {}
        }
        refreshSingleNonSalaryRowMeta(row, sched);
    });

    updateNonSalaryMonthSummaryBadge();
};

const createNonSalaryItemRowHTML = (item = {}) => {
    ensureNonSalaryPeriodicityStyles();
    const escNsA = window.escapeAttr || ((s) => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
    const sched = getLiveFormPaySchedule(currentDate);
    const id = escNsA(item.id || `ns_${Date.now()}_${Math.floor(Math.random() * 1000)}`);
    const name = escNsA(item.name || '');
    const amountVal = item.amount > 0 ? formatNumberInput(item.amount) : '';

    const rawMonth = item.month !== undefined ? String(item.month) : 'all';
    const normMonth = (rawMonth === 'biweekly_each' || rawMonth === 'all_1q' || rawMonth === 'all_2q' || rawMonth === 'all_split') ? 'all' : rawMonth;
    const isNewBlank = !!item._isNewDefault;

    let periodMode = item.periodMode || (
        rawMonth === 'biweekly_each' ? 'each_quincena' :
        rawMonth === 'all_1q' ? 'monthly_1q' :
        rawMonth === 'all_2q' ? 'monthly_2q' :
        normMonth === 'all' ? (isNewBlank && sched.isBiweekly ? 'each_quincena' : 'monthly_split') : 'single_month'
    );
    let qTarget = item.quincenaTarget || (
        periodMode === 'monthly_1q' ? '1Q' :
        periodMode === 'monthly_2q' ? '2Q' :
        normMonth !== 'all' ? (isNewBlank ? '2Q' : 'split') : '2Q'
    );
    if (qTarget !== '1Q' && qTarget !== '2Q' && qTarget !== 'split') qTarget = '2Q';

    const selectedVal = resolveSelectValueForRowState(sched, normMonth, periodMode);
    const monthOptions = buildNonSalaryMonthOptionsHTML(sched, selectedVal);
    const isTaxable = item.taxable !== false;

    const isSpecificMonth = /^\d+$/.test(normMonth) && Number(normMonth) >= 0 && Number(normMonth) <= 11;
    const mDays = sched.resolveForMonth(isSpecificMonth ? Number(normMonth) : currentDate.getMonth());
    const d1 = mDays[0] || 15;
    const d2 = mDays[1] || mDays[0] || 30;
    const showQBar = sched.isBiweekly && isSpecificMonth;
    const amtPlaceholder = (sched.isBiweekly && selectedVal === 'biweekly_each')
        ? 'Valor por quincena ($)'
        : (isSpecificMonth ? `Valor en ${NON_SALARY_MONTH_NAMES[Number(normMonth)] || 'el mes'} ($)` : 'Valor mensual ($)');

    return `
        <div class="non-salary-item-row" data-item-id="${id}" data-month-val="${escNsA(normMonth)}" data-period-mode="${escNsA(periodMode)}" data-quincena-target="${escNsA(qTarget)}">
            <div class="ns-row-top">
                <input type="text" class="ns-item-name" value="${name}" placeholder="Concepto (Ej. Prima extralegal)" aria-label="Descripción del concepto no salarial" autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false" data-1p-ignore="true" data-lpignore="true" data-form-type="other">
                <button type="button" class="btn-remove-ns-item" title="Eliminar concepto" aria-label="Eliminar concepto">✕</button>
            </div>
            <input type="text" class="ns-item-amount money-input" inputmode="decimal" value="${amountVal}" placeholder="${escNsA(amtPlaceholder)}" aria-label="Valor del concepto no salarial" autocomplete="off" autocorrect="off" spellcheck="false" data-1p-ignore="true" data-lpignore="true" data-form-type="other">
            <div class="ns-row-bottom">
                <div class="ns-month-wrap">
                    <select class="ns-item-month" data-bento-compact="1" aria-label="Periodicidad o mes del concepto">
                        ${monthOptions}
                    </select>
                </div>
                <label class="ns-taxable-pill">
                    <input type="checkbox" class="ns-item-taxable" ${isTaxable ? 'checked' : ''}>
                    <span>Base Retefuente</span>
                </label>
            </div>
            <div class="ns-quincena-target-bar ${showQBar ? '' : 'hidden'}" role="group" aria-label="Quincena de pago del concepto">
                <span style="font-size:0.6875rem; font-weight:700; color:var(--text-muted); white-space:nowrap;">Pago en:</span>
                <div class="ns-q-chip-group">
                    <button type="button" class="ns-q-chip ${qTarget === '1Q' ? 'active' : ''}" data-q-target="1Q" aria-pressed="${qTarget === '1Q' ? 'true' : 'false'}">1Q · Día ${d1}</button>
                    <button type="button" class="ns-q-chip ${qTarget === '2Q' ? 'active' : ''}" data-q-target="2Q" aria-pressed="${qTarget === '2Q' ? 'true' : 'false'}">2Q · Día ${d2}</button>
                    <button type="button" class="ns-q-chip ${qTarget === 'split' ? 'active' : ''}" data-q-target="split" aria-pressed="${qTarget === 'split' ? 'true' : 'false'}">50 / 50</button>
                </div>
            </div>
            <div class="ns-period-hint"></div>
        </div>
    `;
};

const renderNonSalaryItemsUI = (items = [], hasNonSalary = false, refDate = currentDate) => {
    const section = document.getElementById('non-salary-section');
    const list = document.getElementById('non-salary-items-list');
    if (!section || !list) return;

    section.classList.toggle('hidden', !hasNonSalary);
    const hasSavedItems = Array.isArray(items) && items.some(it => round2(it.amount) > 0);
    const itemsToRender = items.length > 0 ? items : [{ id: `ns_${Date.now()}`, name: '', amount: 0, month: 'all', taxable: true, _isNewDefault: true }];
    list.innerHTML = itemsToRender.map(it => createNonSalaryItemRowHTML(it)).join('');

    const schedNow = getLiveFormPaySchedule(refDate);
    list.querySelectorAll('.non-salary-item-row').forEach(row => refreshSingleNonSalaryRowMeta(row, schedNow));

    const shouldExpand = !hasSavedItems;
    list.classList.toggle('hidden', !shouldExpand);
    syncNonSalaryToggleBtnState(shouldExpand);
    updateNonSalaryMonthSummaryBadge();

    // Re-sincroniza tras terminar renderSalaryUI en caso de que frecuencia/días personalizados se asignen líneas después
    queueMicrotask(() => syncNonSalaryRowsWithPaySchedule({ convertAmountsOnFreqSwitch: false }));
};

document.getElementById('btn-toggle-non-salary-list')?.addEventListener('click', () => {
    const list = document.getElementById('non-salary-items-list');
    if (!list) return;
    const willExpand = list.classList.contains('hidden');
    list.classList.toggle('hidden', !willExpand);
    syncNonSalaryToggleBtnState(willExpand);
});

document.getElementById('profile-has-non-salary')?.addEventListener('change', (e) => {
    const section = document.getElementById('non-salary-section');
    const list = document.getElementById('non-salary-items-list');
    if (e.target.checked) {
        section?.classList.remove('hidden');
        if (list && list.children.length === 0) {
            list.insertAdjacentHTML('beforeend', createNonSalaryItemRowHTML({ name: '', amount: 0, month: 'all', taxable: true, _isNewDefault: true }));
            refreshSingleNonSalaryRowMeta(list.lastElementChild, getLiveFormPaySchedule(currentDate));
        }
        list?.classList.remove('hidden');
        syncNonSalaryToggleBtnState(true);
    } else {
        section?.classList.add('hidden');
    }
    toggleBiweeklyModeVisibility();
    updateNonSalaryMonthSummaryBadge();
});

document.getElementById('btn-add-non-salary-item')?.addEventListener('click', () => {
    const list = document.getElementById('non-salary-items-list');
    if (!list) return;
    list.classList.remove('hidden');
    list.insertAdjacentHTML('beforeend', createNonSalaryItemRowHTML({ name: '', amount: 0, month: 'all', taxable: true, _isNewDefault: true }));
    refreshSingleNonSalaryRowMeta(list.lastElementChild, getLiveFormPaySchedule(currentDate));
    syncNonSalaryToggleBtnState(true);
    updateNonSalaryMonthSummaryBadge();
    const newRow = list.lastElementChild;
    const nameInp = newRow?.querySelector('.ns-item-name');
    requestAnimationFrame(() => {
        const scroller = list.closest('.profile-body') || document.getElementById('profile-salary-view');
        if (scroller && newRow) {
            const targetTop = Math.max(0, newRow.offsetTop - 96);
            try { scroller.scrollTo({ top: targetTop, behavior: 'smooth' }); } catch (_e) { scroller.scrollTop = targetTop; }
        }
        if (nameInp) {
            try { nameInp.focus({ preventScroll: true }); } catch (_e) { try { nameInp.focus(); } catch (_e2) {} }
        }
        if ((window.scrollY || 0) !== 0) { try { window.scrollTo(0, 0); } catch (_e) {} }
    });
});

document.getElementById('non-salary-items-list')?.addEventListener('click', (e) => {
    const removeBtn = e.target.closest('.btn-remove-ns-item');
    if (!removeBtn) return;
    const row = removeBtn.closest('.non-salary-item-row');
    const list = document.getElementById('non-salary-items-list');
    if (row && list) {
        row.remove();
        if (list.children.length === 0) {
            const toggle = document.getElementById('profile-has-non-salary');
            if (toggle) toggle.checked = false;
            document.getElementById('non-salary-section')?.classList.add('hidden');
        } else {
            syncNonSalaryToggleBtnState(!list.classList.contains('hidden'));
        }
        updateNonSalaryMonthSummaryBadge();
    }
});

document.getElementById('non-salary-items-list')?.addEventListener('click', (e) => {
    const qChip = e.target.closest('.ns-q-chip');
    if (!qChip) return;
    const row = qChip.closest('.non-salary-item-row');
    if (!row) return;
    row.dataset.quincenaTarget = qChip.dataset.qTarget || '2Q';
    refreshSingleNonSalaryRowMeta(row, getLiveFormPaySchedule(currentDate));
    updateNonSalaryMonthSummaryBadge();
    row.dispatchEvent(new Event('change', { bubbles: true }));
});

document.getElementById('non-salary-items-list')?.addEventListener('input', (e) => {
    const row = e.target.closest?.('.non-salary-item-row');
    if (row) {
        if (e.target.classList?.contains('ns-item-amount')) delete row.dataset.scaledFromEachQuincena;
        refreshSingleNonSalaryRowMeta(row, getLiveFormPaySchedule(currentDate));
    }
    updateNonSalaryMonthSummaryBadge();
});

document.getElementById('non-salary-items-list')?.addEventListener('change', (e) => {
    const row = e.target.closest?.('.non-salary-item-row');
    if (row && e.target.classList?.contains('ns-item-month')) {
        const val = e.target.value || 'all';
        if (val === 'biweekly_each') {
            row.dataset.monthVal = 'all';
            row.dataset.periodMode = 'each_quincena';
        } else if (val === 'all_1q') {
            row.dataset.monthVal = 'all';
            row.dataset.periodMode = 'monthly_1q';
            row.dataset.quincenaTarget = '1Q';
        } else if (val === 'all_2q') {
            row.dataset.monthVal = 'all';
            row.dataset.periodMode = 'monthly_2q';
            row.dataset.quincenaTarget = '2Q';
        } else if (val === 'all_split' || val === 'all') {
            row.dataset.monthVal = 'all';
            row.dataset.periodMode = 'monthly_split';
        } else {
            row.dataset.monthVal = val;
            row.dataset.periodMode = 'single_month';
            if (!['1Q', '2Q', 'split'].includes(row.dataset.quincenaTarget)) {
                row.dataset.quincenaTarget = '2Q';
            }
        }
        delete row.dataset.scaledFromEachQuincena;
        delete row.dataset.savedBiweeklyMode;
        refreshSingleNonSalaryRowMeta(row, getLiveFormPaySchedule(currentDate));
    }
    updateNonSalaryMonthSummaryBadge();
});

document.getElementById('profile-pay-frequency')?.addEventListener('change', () => {
    syncNonSalaryRowsWithPaySchedule({ convertAmountsOnFreqSwitch: true });
});
document.getElementById('profile-pay-day')?.addEventListener('change', () => {
    syncNonSalaryRowsWithPaySchedule({ convertAmountsOnFreqSwitch: false });
});
['profile-custom-pay-day-1', 'profile-custom-pay-day-2'].forEach(inpId => {
    const el = document.getElementById(inpId);
    if (!el) return;
    el.addEventListener('input', () => syncNonSalaryRowsWithPaySchedule({ convertAmountsOnFreqSwitch: false }));
    el.addEventListener('change', () => syncNonSalaryRowsWithPaySchedule({ convertAmountsOnFreqSwitch: false }));
});

const buildSalaryConfigFromForm = (prevConfig = {}, customRaiseSchedule = null) => {
    const newBasic = parseCleanCOP(document.getElementById('profile-basic-salary').value);
    const oldBasic = round2(prevConfig.basicSalary || 0);
    let lastRaise = prevConfig.lastRaise || null;
    const raiseSchedule = customRaiseSchedule || prevConfig.raiseSchedule || null;

    if (oldBasic > 0 && newBasic > oldBasic) {
        const diff = round2(newBasic - oldBasic);
        const pct = round2((diff / oldBasic) * 100);
        lastRaise = {
            date: currentDate.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }),
            oldBasic, newBasic, diff, pct,
            effectiveMonth: raiseSchedule?.effectiveMonth || getMonthId(currentDate),
            effectivePeriod: raiseSchedule?.effectivePeriod || 'M',
            isRetro: !!raiseSchedule?.isRetro,
            retroFromMonth: raiseSchedule?.retroFromMonth || '',
            retroFromPeriod: raiseSchedule?.retroFromPeriod || 'M',
            retroPayMonth: raiseSchedule?.retroPayMonth || '',
            retroNetAmount: raiseSchedule?.retroNetAmount || 0
        };
    }

    const hasNonSalary = !!document.getElementById('profile-has-non-salary')?.checked;
    const nonSalaryItems = hasNonSalary ? getNonSalaryItemsFromDOM() : [];
    const { totalMonth: activeNonSalaryTotal } = summarizeNonSalaryForMonth(nonSalaryItems, hasNonSalary, currentDate);

    return {
        basicSalary: newBasic,
        isIntegral: Boolean(document.getElementById('profile-is-integral')?.checked),
        hasNonSalary,
        nonSalaryItems,
        nonSalary: activeNonSalaryTotal,
        transportAuto: document.getElementById('profile-transport-auto')?.checked !== false,
        transportPayNet: document.getElementById('profile-transport-pay-net')?.checked !== false,
        transportInBenefits: document.getElementById('profile-transport-in-benefits')?.checked !== false,
        retProc: document.getElementById('profile-retefuente-proc')?.value || '1',
        retPct: parseCleanCOP(document.getElementById('profile-retefuente-pct')?.value),
        dedPrepaid: parseCleanCOP(document.getElementById('profile-ded-prepaid')?.value),
        dedHousing: parseCleanCOP(document.getElementById('profile-ded-housing')?.value),
        dedVoluntary: parseCleanCOP(document.getElementById('profile-ded-voluntary')?.value),
        dedDependents: !!document.getElementById('profile-ded-dependents')?.checked,
        vacDaysTaken: Math.max(0, round2(parseFloat(document.getElementById('profile-vac-days-taken')?.value) || 0)),
        ...(() => {
            const compVal = Math.max(0, round2(parseFloat(document.getElementById('profile-vac-days-comp')?.value) || 0));
            return { vacDaysComp: compVal, vacDaysCompensated: compVal };
        })(),
        startDate: document.getElementById('profile-start-date').value,
        frequency: document.getElementById('profile-pay-frequency').value,
        payDay: document.getElementById('profile-pay-day').value,
        ...(() => {
            const freqVal = document.getElementById('profile-pay-frequency').value;
            let c1 = parseInt(document.getElementById('profile-custom-pay-day-1')?.value, 10);
            let c2 = parseInt(document.getElementById('profile-custom-pay-day-2')?.value, 10);
            c1 = Number.isFinite(c1) ? Math.min(31, Math.max(1, c1)) : (freqVal === 'biweekly' ? 15 : 30);
            c2 = Number.isFinite(c2) ? Math.min(31, Math.max(1, c2)) : 30;
            if (freqVal === 'biweekly') {
                if (c1 === c2) c2 = c1 < 31 ? c1 + 1 : c1 - 1;
                if (c1 > c2) [c1, c2] = [c2, c1];
            }
            return { customPayDay1: c1, customPayDay2: c2 };
        })(),
        biweeklyRetMode: document.getElementById('profile-biweekly-ret-mode')?.value || 'prorated',
        biweeklyLey1393Mode: document.getElementById('profile-biweekly-ley1393-mode')?.value || 'consolidated',
        syncBudget: document.getElementById('profile-sync-budget')?.checked,
        lastRaise, raiseSchedule
    };
};

const showSalaryRaiseResultModal = ({ newBasic, sim, retroTxCreated }) => {
    let modal = document.getElementById('salary-raise-result-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'salary-raise-result-modal';
        modal.className = 'modal hidden';
        modal.style.zIndex = '2620';
        modal.innerHTML = `
            <div class="modal-content" style="max-width: 390px;">
                <div class="modal-header" style="margin-bottom: 12px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span class="drawer-icon-box positive-box" style="width: 36px; height: 36px; flex-shrink: 0;">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>
                        </span>
                        <div>
                            <h3 style="margin: 0; color: var(--text-main); font-size: 1.0312rem; font-weight: 800;">¡Aumento aplicado!</h3>
                            <small style="color: var(--text-muted); font-size: 0.6875rem;">Presupuesto y nómina actualizados</small>
                        </div>
                    </div>
                    <button type="button" id="close-salary-raise-modal-btn" class="btn-close-modal">Cerrar</button>
                </div>

                <div id="salary-raise-result-body" class="glass-sub-box" style="margin-bottom: 14px; display: flex; flex-direction: column; gap: 9px; font-size: 0.7812rem;"></div>

                <button type="button" id="btn-done-salary-raise-modal" class="btn btn-primary" style="width: 100%;">Entendido</button>
            </div>
        `;
        document.body.appendChild(modal);

        const closeModal = () => modal.classList.add('hidden');
        modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
        modal.querySelector('#close-salary-raise-modal-btn')?.addEventListener('click', closeModal);
        modal.querySelector('#btn-done-salary-raise-modal')?.addEventListener('click', closeModal);
    }

    const pctSign = sim.diff >= 0 ? '+' : '';
    const pctText = `${pctSign}${String(sim.pct).replace('.', ',')}%`;
    const effText = `${sim.effMonth}${sim.effPeriod !== 'M' ? ` (${sim.effPeriod})` : ''}`;

    let retroHtml = '';
    if (sim.isRetro && sim.retroNetAmount > 0) {
        const retroPeriod = `${sim.retroPayMonth}${sim.retroPayPeriod !== 'M' ? ` (${sim.retroPayPeriod})` : ''}`;
        retroHtml = `
            <div style="padding-top: 9px; border-top: 1px dashed var(--border-color); display: flex; flex-direction: column; gap: 3px;">
                <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                    <span style="color: var(--text-muted); font-weight: 600;">Retroactivo (${retroPeriod}):</span>
                    <strong class="positive privacy-sensitive" style="white-space: nowrap;">+${formatMoneyHtml(sim.retroNetAmount)}</strong>
                </div>
                ${retroTxCreated ? `<small style="font-size: 0.6562rem; color: var(--accent); font-weight: 600;">Programado como pendiente en tu historial.</small>` : ''}
            </div>
        `;
    }

    const bodyEl = document.getElementById('salary-raise-result-body');
    if (bodyEl) {
        bodyEl.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
                <span style="color: var(--text-muted); font-weight: 600;">Nuevo sueldo:</span>
                <div style="text-align: right;">
                    <strong class="privacy-sensitive" style="color: var(--text-main); font-size: 0.875rem; white-space: nowrap;">${formatMoneyHtml(newBasic)}</strong>
                    <span class="widget-badge ${sim.diff >= 0 ? 'good' : 'danger'}" style="font-size: 0.625rem; margin-left: 4px;">${pctText}</span>
                </div>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-top: 9px; border-top: 1px dashed var(--border-color);">
                <span style="color: var(--text-muted); font-weight: 600;">Vigencia:</span>
                <strong style="color: var(--text-main);">Desde ${effText}</strong>
            </div>
            ${retroHtml}
        `;
    }

    modal.classList.remove('hidden');
};

document.getElementById('btn-apply-salary-raise')?.addEventListener('click', () => {
    const prevConfig = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
    const newBasic = parseCleanCOP(document.getElementById('raise-new-salary-input')?.value);
    const sim = computeRaiseSimulation(newBasic);

    if (!sim) {
        document.querySelectorAll('.sw-toast').forEach(t => t.remove());
        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.style.cssText = 'gap: 7px; z-index: 3000; background: var(--negative); box-shadow: 0 8px 24px rgba(239, 68, 68, 0.35);';
        toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg><span>Ingresa un nuevo sueldo básico válido</span>`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2500);
        return;
    }

    const raiseSchedule = {
        effectiveMonth: sim.effMonth, effectivePeriod: sim.effPeriod,
        oldNet: sim.currentMetrics.net, oldNet1Q: sim.currentMetrics.net1Q, oldNet2Q: sim.currentMetrics.net2Q,
        isRetro: sim.isRetro, retroFromMonth: sim.retroFromMonth, retroFromPeriod: sim.retroFromPeriod,
        retroPayMonth: sim.retroPayMonth, retroPayPeriod: sim.retroPayPeriod, retroNetAmount: sim.retroNetAmount
    };

    document.getElementById('profile-basic-salary').value = formatNumberInput(newBasic);
    const syncCheck = document.getElementById('profile-sync-budget');
    if (syncCheck) syncCheck.checked = true;

    const config = typeof window._enrichSalaryConfigWithReformFields === 'function' ? window._enrichSalaryConfigWithReformFields(buildSalaryConfigFromForm({ ...prevConfig, basicSalary: sim.currentBasic }, raiseSchedule), prevConfig) : buildSalaryConfigFromForm({ ...prevConfig, basicSalary: sim.currentBasic }, raiseSchedule);
    localStorage.setItem('myFinancesSalary', JSON.stringify(config));

    const createRetroTx = !!document.getElementById('raise-retro-create-tx')?.checked;
    let retroTxCreated = false;
    if (sim.isRetro && sim.retroNetAmount > 0 && createRetroTx) {
        const existingSal = financeData.categories.income.find(c => normalizeCategoryName(stripLeadingEmoji(c.name)) === normalizeCategoryName('Salario / Nómina'));
        const salCatName = existingSal ? existingSal.name : 'Salario / Nómina';
        if (!existingSal) {
            financeData.categories.income.unshift({ name: salCatName, subcategories: [] });
        }
        const [py, pm] = sim.retroPayMonth.split('-').map(Number);
        const maxDay = new Date(py, pm, 0).getDate();
        const retroDays = window.getResolvedSalaryPayDays(
            { ...config, frequency: (sim.retroPayPeriod === '1Q' || sim.retroPayPeriod === '2Q') ? 'biweekly' : 'monthly' },
            py,
            pm - 1
        );
        const payDay = sim.retroPayPeriod === '1Q' ? (retroDays[0] || 15) : (retroDays[retroDays.length - 1] || Math.min(30, maxDay));
        const now = new Date();
        const retroCycleStart = typeof getMonthStartDay === 'function' ? getMonthStartDay() : 1;
        const retroProbe = (retroCycleStart > 1 && payDay >= retroCycleStart) ? new Date(py, pm - 2, 1) : new Date(py, pm - 1, 1);
        const retroMaxD = new Date(retroProbe.getFullYear(), retroProbe.getMonth() + 1, 0).getDate();
        const txDateObj = new Date(retroProbe.getFullYear(), retroProbe.getMonth(), Math.min(payDay, retroMaxD), now.getHours(), now.getMinutes(), now.getSeconds());
        const periodTag = sim.retroPayPeriod === '1Q' ? ' (1Q)' : (sim.retroPayPeriod === '2Q' ? ' (2Q)' : '');

        financeData.transactions.push({
            id: txDateObj.getTime() + Math.floor(Math.random() * 500),
            monthId: sim.retroPayMonth,
            type: 'income',
            status: 'pending',
            account: getDefaultAccountId(true),
            category: salCatName,
            subcategory: 'General',
            description: `Retroactivo Aumento Sueldo (${sim.retroFromMonth} a ${sim.effMonth})${periodTag}`,
            amount: sim.retroNetAmount,
            budgetedAmount: sim.retroNetAmount,
            date: `${txDateObj.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' })}, ${txDateObj.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}`,
            isAdjustment: false
        });
        localStorage.setItem('myFinances', JSON.stringify(financeData));
        retroTxCreated = true;
    }

    document.activeElement?.blur();
    document.getElementById('raise-pct-input').value = '';
    document.getElementById('raise-new-salary-input').value = '';
    if (document.getElementById('raise-is-retro')) document.getElementById('raise-is-retro').checked = false;
    document.getElementById('raise-retro-fields')?.classList.add('hidden');
    document.getElementById('raise-preview-box')?.classList.add('hidden');
    document.getElementById('salary-raise-accordion')?.removeAttribute('open');

    hasUnsavedChanges = false;
    renderSalaryUI(true);
    updateDashboard();
    showSalaryRaiseResultModal({ newBasic, sim, retroTxCreated });
});

document.getElementById('salary-config-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const prevConfig = (typeof safeJsonParse === 'function' ? safeJsonParse(localStorage.getItem('myFinancesSalary'), {}) : {}) || {};
    const config = typeof window._enrichSalaryConfigWithReformFields === 'function' ? window._enrichSalaryConfigWithReformFields(buildSalaryConfigFromForm(prevConfig), prevConfig) : buildSalaryConfigFromForm(prevConfig);
    localStorage.setItem('myFinancesSalary', JSON.stringify(config));
    if (config.isIntegral && config.syncBudget && Array.isArray(financeData?.categories?.income)) {
        const primaCat = financeData.categories.income.find(c => normalizeCategoryName(stripLeadingEmoji(c.name || '')) === normalizeCategoryName('Prima de Servicios'));
        if (primaCat) {
            primaCat.limit = 0;
            primaCat.isMonthly = false;
            primaCat.months = [];
            delete primaCat.byYear;
            localStorage.setItem('myFinances', JSON.stringify(financeData));
        }
    }
    hasUnsavedChanges = false;
    renderSalaryUI(true);
    updateDashboard();

    if (config.syncBudget) {
        document.querySelectorAll('.sw-toast').forEach(t => t.remove());
        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.style.gap = '7px';
        toast.style.whiteSpace = 'normal';
        toast.style.lineHeight = '1.3';
        toast.style.borderRadius = '16px';
        toast.innerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg><span>Salario calculado y actualizado en tu Presupuesto</span>`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2600);
    }
});

const switchSalaryTab = (tabName) => {
    ['monthly', 'annual', 'liquidation'].forEach(t => {
        const btn = document.getElementById(`tab-btn-salary-${t}`), panel = document.getElementById(`salary-tab-${t}`);
        if (t === tabName) { btn?.classList.add('active'); panel?.classList.remove('hidden'); }
        else { btn?.classList.remove('active'); panel?.classList.add('hidden'); }
    });
};
document.getElementById('tab-btn-salary-monthly')?.addEventListener('click', () => switchSalaryTab('monthly'));
document.getElementById('tab-btn-salary-annual')?.addEventListener('click', () => switchSalaryTab('annual'));
document.getElementById('tab-btn-salary-liquidation')?.addEventListener('click', () => switchSalaryTab('liquidation'));

// ============================================================
// ADAPTACIÓN PROGRESIVA DE MI SALARIO POR MODO (v2.3.1)
// Intermedio: ingreso base para Libre Seguro Hoy · Experto: motor CO completo
// ============================================================
const syncSalaryViewByMode = () => {
    const view = document.getElementById('profile-salary-view');
    if (!view) return;

    const isFullPayroll = typeof window.hasLumenFeature === 'function'
        ? window.hasLumenFeature('profile_salary_full')
        : true;

    const markExpert = (el) => {
        if (!el) return;
        const protect = new Set(['profile-salary-view', 'salary-config-form', 'salary-results-box', 'salary-tab-monthly']);
        if (protect.has(el.id)) return;
        if (el.getAttribute('data-min-mode') !== 'expert') {
            el.setAttribute('data-min-mode', 'expert');
        }
    };

    // Contenedores directos exclusivos de Modo Experto
    [
        'shortcut-to-tax-params-btn',
        'last-raise-banner',
        'salary-raise-accordion',
        'profile-integral-salary-card',
        'biweekly-ret-mode-group',
        'non-salary-section',
        'salary-transport-rule-hint',
        'proc2-pct-group',
        'tab-btn-salary-annual',
        'tab-btn-salary-liquidation',
        'salary-tab-annual',
        'salary-tab-liquidation',
        'salary-advances-container',
        'salary-payroll-deductions-box',
        'btn-copy-colilla',
        'legal-average-reminder-box',
        'salary-negotiation-accordion'
    ].forEach((id) => markExpert(document.getElementById(id)));

    // Campos cuyas filas/tarjetas padre son exclusivas de Modo Experto
    [
        'profile-start-date',
        'profile-has-non-salary',
        'profile-transport-auto',
        'profile-transport-pay-net',
        'profile-transport-in-benefits',
        'profile-retefuente-proc',
        'profile-ded-prepaid',
        'profile-ded-housing',
        'profile-ded-voluntary',
        'profile-ded-dependents',
        'sim-bonus-amount'
    ].forEach((id) => {
        const el = document.getElementById(id);
        const host = el?.closest('details, .switch-row, .pe-flat-row, .form-group');
        markExpert(host || el);
    });

    // Depuración de retefuente y acordeón de simulador de bono
    const retDep = document.getElementById('salary-ret-depuration-body');
    if (retDep) markExpert(retDep.closest('details, .glass-sub-box') || retDep);
    const bonusInp = document.getElementById('sim-bonus-amount');
    if (bonusInp) markExpert(bonusInp.closest('details, .glass-sub-box, .pe-section'));

    // Ocultar contenedores .glass-sub-box / details de deducciones si todos sus controles son Experto
    view.querySelectorAll('#salary-config-form details, #salary-config-form .glass-sub-box').forEach((box) => {
        if (box.querySelector('#profile-basic-salary, #profile-pay-frequency, #profile-pay-day, #profile-sync-budget')) return;
        const inputs = Array.from(box.querySelectorAll('input, select'));
        if (inputs.length > 0 && inputs.every((inp) => inp.closest('[data-min-mode="expert"]'))) {
            markExpert(box);
        }
    });

    // Si el usuario baja a Intermedio estando en pestaña Anual o Liquidación, volver a la pestaña Mensual
    if (!isFullPayroll) {
        const monthlyTab = document.getElementById('salary-tab-monthly');
        if (monthlyTab && monthlyTab.classList.contains('hidden')) {
            document.getElementById('tab-btn-salary-monthly')?.click();
        }
    }

    // Banner discreto en Intermedio para activar el motor completo de Nómina CO en 1 toque
    let upsell = document.getElementById('salary-intermediate-mode-note');
    if (!upsell) {
        upsell = document.createElement('div');
        upsell.id = 'salary-intermediate-mode-note';
        upsell.setAttribute('data-max-mode', 'intermediate');
        upsell.className = 'lumen-mode-safety-note';
        upsell.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px;';
        upsell.innerHTML = `
            <span style="min-width:0; flex:1;">
                <strong style="display:block; color:var(--text-main); margin-bottom:2px;">Vista simplificada (Modo Intermedio)</strong>
                Usa tu ingreso base para <b>Libre Seguro Hoy</b>. Para Retefuente Art. 383, Salario Integral, primas y liquidación, activa Modo Experto.
            </span>
            <button type="button" class="mini-action-btn" data-lumen-cmd="switchLumenModeFlow" data-lumen-args='["expert"]' style="flex-shrink:0; font-weight:800; color:var(--accent);">Experto</button>
        `;
        const form = document.getElementById('salary-config-form');
        if (form && form.parentElement) {
            form.parentElement.insertBefore(upsell, form);
        }
    }
};

window.addEventListener('lumen:mode-changed', syncSalaryViewByMode);
const _origRenderSalaryUIV231 = renderSalaryUI;
const wrappedRenderSalaryUI = (shouldSyncBudget = false) => {
    const res = _origRenderSalaryUIV231(shouldSyncBudget);
    syncSalaryViewByMode();
    return res;
};
document.getElementById('menu-salary-btn')?.addEventListener('click', () => {
    requestAnimationFrame(syncSalaryViewByMode);
});
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', syncSalaryViewByMode, { once: true });
} else {
    syncSalaryViewByMode();
}

globalThis.LumenViewNomina = Object.freeze({ renderTaxParamsUI, renderRentaProjection, renderSalaryUI: wrappedRenderSalaryUI, syncSalaryViewByMode, openQuickIncomeModal, applyPayrollLibranzas, parseCleanCOP, renderBonusSimulator, getResolvedSalaryPayDays: window.getResolvedSalaryPayDays, ensureSalaryRecurringSyncSwitch: window.ensureSalaryRecurringSyncSwitch, syncPayrollToRecurring: window.syncPayrollToRecurring, syncPayrollAdvancesToRecurringAndPending: window.syncPayrollAdvancesToRecurringAndPending });
window.addEventListener('lumen:vault-locked', () => {
    ["payroll-deductions-list","non-salary-items-list"].forEach((id) => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
    ["salary-raise-modal","extra-bonus-modal"].forEach((id) => { document.getElementById(id)?.classList.add('hidden'); });
});


// ============================================================
// REFORMA TRIBUTARIA (LEY DE RESCATE ECONOMICO 2027):
// VINCULO LABORAL, FUERZA PUBLICA, DIVIDENDOS, DESGLOSE Y FLUJO PUSH
// ============================================================
(() => {
    const TRANSITION_KEY = 'lumen_tax_transition_2027_v1';
    const esc = (s) => (typeof window.escapeHtml === 'function' ? window.escapeHtml(s) : String(s ?? ''));

    const isActiveTaxYear2027 = () => {
        const p = typeof getTaxParams === 'function' ? getTaxParams() : { year: 2026 };
        return typeof isRescateFiscalRegime === 'function' ? isRescateFiscalRegime(p) : (Number(p?.year) >= 2027);
    };

    const REFORM_DISCLAIMER_HTML = `
        <div class="lumen-notice" role="note" style="margin:0;">
            <svg class="lumen-notice-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            <div><b>Aviso referencial:</b> Se recomienda verificar y confirmar los valores oficiales definitivos (resolución UVT de la DIAN, decretos de salario mínimo y auxilio de transporte, y sanción presidencial) antes de liquidar pagos o declaraciones. Estos cálculos son estimaciones informativas basadas en tus registros en Lumen y <b>NO</b> constituyen asesoría laboral, contable ni tributaria.</div>
        </div>
    `;

    window._enrichSalaryConfigWithReformFields = (baseCfg, prevCfg = {}) => {
        const on2027 = isActiveTaxYear2027();
        if (!on2027) {
            return {
                ...baseCfg,
                dependentsCount: baseCfg.dependentsCount || prevCfg.dependentsCount || 1,
                workerType: prevCfg.workerType || baseCfg.workerType || 'employee',
                arlClass: prevCfg.arlClass ?? baseCfg.arlClass ?? 0,
                isPublicForce: Boolean(prevCfg.isPublicForce ?? baseCfg.isPublicForce),
                dedElectronicInvoice: Boolean(prevCfg.dedElectronicInvoice ?? baseCfg.dedElectronicInvoice),
                gmfEconomicCausality: Boolean(prevCfg.gmfEconomicCausality ?? baseCfg.gmfEconomicCausality)
            };
        }
        return {
            ...baseCfg,
            dependentsCount: document.getElementById('profile-dependents-count')
                ? Math.max(1, Math.min(4, parseInt(document.getElementById('profile-dependents-count').value, 10) || 1))
                : (baseCfg.dependentsCount || prevCfg.dependentsCount || 1),
            workerType: document.getElementById('profile-worker-type')
                ? (document.getElementById('profile-worker-type').value === 'independent' ? 'independent' : 'employee')
                : (baseCfg.workerType || prevCfg.workerType || 'employee'),
            arlClass: document.getElementById('profile-arl-class')
                ? (parseInt(document.getElementById('profile-arl-class').value, 10) || 0)
                : (baseCfg.arlClass ?? prevCfg.arlClass ?? 0),
            isPublicForce: document.getElementById('profile-is-public-force')
                ? !!document.getElementById('profile-is-public-force').checked
                : Boolean(baseCfg.isPublicForce ?? prevCfg.isPublicForce),
            dedElectronicInvoice: document.getElementById('profile-ded-electronic-inv')
                ? !!document.getElementById('profile-ded-electronic-inv').checked
                : Boolean(baseCfg.dedElectronicInvoice ?? prevCfg.dedElectronicInvoice),
            gmfEconomicCausality: document.getElementById('profile-gmf-causality')
                ? !!document.getElementById('profile-gmf-causality').checked
                : Boolean(baseCfg.gmfEconomicCausality ?? prevCfg.gmfEconomicCausality)
        };
    };

    const readTransitionState = () => {
        try { return JSON.parse(localStorage.getItem(TRANSITION_KEY) || 'null'); } catch (_) { return null; }
    };
    const writeTransitionState = (obj) => {
        try { localStorage.setItem(TRANSITION_KEY, JSON.stringify(obj)); } catch (_) {}
    };

    const ensureReformSalaryFieldsDOM = () => {
        const basicInp = document.getElementById('profile-basic-salary');
        const formEl = document.getElementById('salary-config-form');
        if (!basicInp || !formEl) return;

        if (!document.getElementById('lumen-worker-regime-box')) {
            const basicGroup = basicInp.closest('.form-group') || basicInp.parentElement;
            const box = document.createElement('div');
            box.id = 'lumen-worker-regime-box';
            box.className = 'hidden';
            box.style.cssText = 'margin-bottom:10px; display:flex; flex-direction:column; gap:10px;';
            box.innerHTML = `
                <input type="hidden" id="profile-worker-type" value="employee">
                <div class="lumen-worker-seg" id="profile-worker-type-segmented" role="tablist" aria-label="Tipo de vínculo">
                    <button type="button" class="lumen-worker-seg-btn active" data-worker-type="employee">Asalariado (Contrato)</button>
                    <button type="button" class="lumen-worker-seg-btn" data-worker-type="independent">Contratista / Indep.</button>
                </div>
                <div id="profile-public-force-row" class="lumen-salary-flat-switch">
                    <div style="min-width:0; flex:1;">
                        <strong style="display:block; font-size:0.7812rem; color:var(--text-main);">Régimen Fuerza Pública (FF. MM. / Policía)</strong>
                        <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35; margin-top:1px;">Exento del nuevo tramo del 9% en Retefuente (65 a 95 UVT) y Renta (720 a 1.090 UVT)</small>
                    </div>
                    <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="profile-is-public-force"><span class="slider"></span></label>
                </div>
                <div id="profile-indep-arl-wrap" class="lumen-reform-indep-box hidden">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <label for="profile-arl-class" style="font-size:0.6875rem; font-weight:700; color:var(--text-main); margin:0;">Riesgo ARL a tu cargo</label>
                        <select id="profile-arl-class" class="tx-payroll-period-sel" style="min-width:148px;">
                            <option value="0">0% (Sin ARL / Empresa)</option>
                            <option value="1">Riesgo I (0,522%)</option>
                            <option value="2">Riesgo II (1,044%)</option>
                            <option value="3">Riesgo III (2,436%)</option>
                            <option value="4">Riesgo IV (4,350%)</option>
                            <option value="5">Riesgo V (6,960%)</option>
                        </select>
                    </div>
                    <small style="font-size:0.6406rem; color:var(--text-muted); line-height:1.38;">
                        IBC sobre el <b>40%</b> (mín. 1 SMMLV) · Salud 12,5% a 14% · Pensión 16% · Sin costos ni gastos (Art. 383 E.T.). Desde <b>abril de 2027</b> el contratante retiene y gira tu PILA.
                    </small>
                </div>
            `;
            basicGroup?.insertAdjacentElement('beforebegin', box);

            box.querySelector('#profile-worker-type-segmented')?.addEventListener('click', (ev) => {
                const btn = ev.target.closest('[data-worker-type]');
                if (!btn) return;
                const mode = btn.getAttribute('data-worker-type') === 'independent' ? 'independent' : 'employee';
                syncReformSalaryControlsState({ workerType: mode });
                if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
                if (typeof renderNegotiationSimulator === 'function') renderNegotiationSimulator();
                if (typeof renderBonusSimulator === 'function') renderBonusSimulator();
            });
            box.querySelector('#profile-is-public-force')?.addEventListener('change', () => {
                if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
                if (typeof renderNegotiationSimulator === 'function') renderNegotiationSimulator();
                if (typeof renderBonusSimulator === 'function') renderBonusSimulator();
            });
            box.querySelector('#profile-arl-class')?.addEventListener('change', () => {
                if (typeof hasUnsavedChanges !== 'undefined') hasUnsavedChanges = true;
                if (typeof renderNegotiationSimulator === 'function') renderNegotiationSimulator();
                if (typeof renderBonusSimulator === 'function') renderBonusSimulator();
            });
        }

        if (!document.getElementById('lumen-reform-special-tax-box')) {
            const depChk = document.getElementById('profile-ded-dependents');
            const depRow = depChk?.closest('.switch')?.parentElement
                || depChk?.closest('.switch-row, .form-group')
                || depChk?.parentElement
                || formEl.querySelector('button[type="submit"]');

            if (depRow) {
                const spBox = document.createElement('div');
                spBox.id = 'lumen-reform-special-tax-box';
                spBox.className = 'hidden';
                spBox.style.cssText = 'display:flex; flex-direction:column; gap:0; margin-top:6px;';
                spBox.innerHTML = `
                    <div id="profile-dependents-count-row" class="lumen-reform-tax-row hidden">
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Número de dependientes (Renta Anual)</strong>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35;">Deducción adicional Art. 336 E.T. (hasta 4 · 40 UVT por dependiente en 2027+)</small>
                        </div>
                        <select id="profile-dependents-count" class="tx-payroll-period-sel" style="width:74px; flex-shrink:0;">
                            <option value="1">1</option>
                            <option value="2">2</option>
                            <option value="3">3</option>
                            <option value="4">4</option>
                        </select>
                    </div>
                    <div class="lumen-reform-tax-row">
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Deducción 1% Factura Electrónica (Renta)</strong>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35;">Descuenta en Radar DIAN el 1% de tus compras con medios electrónicos (máx. 240 UVT/año)</small>
                        </div>
                        <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="profile-ded-electronic-inv"><span class="slider"></span></label>
                    </div>
                    <div class="lumen-reform-tax-row">
                        <div style="min-width:0; flex:1;">
                            <strong style="display:block; font-size:0.75rem; color:var(--text-main);">4×1000 con causalidad económica (2027+)</strong>
                            <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.35;">Aplica el 50% del GMF como descuento directo del impuesto si tiene relación de causalidad</small>
                        </div>
                        <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="profile-gmf-causality"><span class="slider"></span></label>
                    </div>
                `;
                if (depRow.tagName === 'BUTTON') depRow.insertAdjacentElement('beforebegin', spBox);
                else depRow.insertAdjacentElement('afterend', spBox);

                depChk?.addEventListener('change', () => {
                    document.getElementById('profile-dependents-count-row')?.classList.toggle('hidden', !depChk.checked);
                });
            }
        }
    };

    const syncReformSalaryControlsState = (cfgOverride = null) => {
        ensureReformSalaryFieldsDOM();
        const on2027 = isActiveTaxYear2027();
        const topBox = document.getElementById('lumen-worker-regime-box');
        const taxBox = document.getElementById('lumen-reform-special-tax-box');
        const basicLbl = document.getElementById('profile-basic-salary')?.closest('.form-group')?.querySelector('label');

        // Mientras siga activo 2026, ocultar por completo las divisiones y checks de 2027 (vista 2026 intacta)
        topBox?.classList.toggle('hidden', !on2027);
        taxBox?.classList.toggle('hidden', !on2027);
        if (!on2027) {
            if (basicLbl) basicLbl.textContent = 'Sueldo Básico ($)';
            return;
        }

        const stored = (() => { try { return JSON.parse(localStorage.getItem('myFinancesSalary') || '{}') || {}; } catch (_) { return {}; } })();
        const src = { ...stored, ...(cfgOverride || {}) };
        const wType = src.workerType === 'independent' ? 'independent' : 'employee';

        const wInp = document.getElementById('profile-worker-type');
        if (wInp) wInp.value = wType;
        document.querySelectorAll('#profile-worker-type-segmented [data-worker-type]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-worker-type') === wType);
        });

        if (basicLbl) basicLbl.textContent = wType === 'independent' ? 'Honorarios Mensuales Brutos ($)' : 'Sueldo Básico ($)';

        document.getElementById('profile-indep-arl-wrap')?.classList.toggle('hidden', wType !== 'independent');
        document.getElementById('profile-public-force-row')?.classList.toggle('hidden', wType === 'independent');
        if (wType === 'independent') {
            document.getElementById('profile-integral-salary-card')?.classList.add('hidden');
            const pfChk = document.getElementById('profile-is-public-force');
            if (pfChk) pfChk.checked = false;
        }

        if (cfgOverride === null || cfgOverride.arlClass !== undefined) {
            const arlSel = document.getElementById('profile-arl-class');
            if (arlSel) arlSel.value = String(src.arlClass ?? 0);
        }
        if (cfgOverride === null || cfgOverride.isPublicForce !== undefined) {
            const pfEl = document.getElementById('profile-is-public-force');
            if (pfEl) pfEl.checked = Boolean(src.isPublicForce && wType !== 'independent');
        }
        if (cfgOverride === null || cfgOverride.dedElectronicInvoice !== undefined) {
            const feEl = document.getElementById('profile-ded-electronic-inv');
            if (feEl) feEl.checked = Boolean(src.dedElectronicInvoice);
        }
        if (cfgOverride === null || cfgOverride.gmfEconomicCausality !== undefined) {
            const gmfEl = document.getElementById('profile-gmf-causality');
            if (gmfEl) gmfEl.checked = Boolean(src.gmfEconomicCausality);
        }
        const depChk = document.getElementById('profile-ded-dependents');
        const depCntSel = document.getElementById('profile-dependents-count');
        if (depCntSel && (cfgOverride === null || cfgOverride.dependentsCount !== undefined)) {
            depCntSel.value = String(Math.max(1, Math.min(4, parseInt(src.dependentsCount, 10) || 1)));
        }
        document.getElementById('profile-dependents-count-row')?.classList.toggle('hidden', !depChk?.checked);
    };

    const decoratePayslipWithReformMeta = () => {
        const salCfg = (() => { try { return JSON.parse(localStorage.getItem('myFinancesSalary') || 'null'); } catch (_) { return null; } })();
        if (!salCfg || !(Number(salCfg.basicSalary) > 0) || typeof calculateLaborMetrics !== 'function') return;
        const m = calculateLaborMetrics(salCfg, currentDate);
        const hEl = document.getElementById('colilla-health');
        const hLbl = hEl?.previousElementSibling;
        if (hLbl) {
            const rStr = String(m.healthRatePct ?? 4).replace('.', ',');
            hLbl.textContent = m.isIndependent ? `Salud Indep. (${rStr}%)` : `Salud (${rStr}%)`;
        }
        const pEl = document.getElementById('colilla-pension');
        const pLbl = pEl?.previousElementSibling;
        if (pLbl) {
            const pStr = String(m.pensionRatePct ?? 4).replace('.', ',');
            pLbl.textContent = m.isIndependent ? `Pensión Indep. (${pStr}%)` : `Pensión (${pStr}%)`;
        }

        let arlRow = document.getElementById('colilla-arl-dynamic-row');
        if (m.isIndependent && m.arl > 0 && pEl?.parentElement) {
            if (!arlRow) {
                arlRow = document.createElement('div');
                arlRow.id = 'colilla-arl-dynamic-row';
                arlRow.style.cssText = pEl.parentElement.style.cssText || 'display:flex; justify-content:space-between; align-items:center; font-size:0.75rem; padding:4px 0;';
                pEl.parentElement.insertAdjacentElement('afterend', arlRow);
            }
            arlRow.classList.remove('hidden');
            arlRow.innerHTML = `<span style="color:var(--text-muted);">ARL Riesgo ${m.arlClass} (${String(m.arlRatePct).replace('.', ',')}%)</span><strong class="negative privacy-sensitive">-${formatMoney(m.arl)}</strong>`;
        } else if (arlRow) {
            arlRow.classList.add('hidden');
        }

        const alertsBox = document.getElementById('salary-dynamic-alerts');
        if (alertsBox) {
            let banner = document.getElementById('lumen-reform-colilla-note');
            const notes = [];
            if (m.isReform2027) {
                if (m.isPublicForce) {
                    notes.push('Régimen Fuerza Pública activo: exento del tramo del 9% (65 a 95 UVT mensual y 720 a 1.090 UVT anual).');
                } else if (!m.isIndependent && m.healthRatePct > 4) {
                    notes.push(`Ley de Rescate 2027: cotización progresiva a salud del ${String(m.healthRatePct).replace('.', ',')}% sobre tu IBC.`);
                }
                if (m.isIndependent) {
                    notes.push(m.isPilaWithheldByClient
                        ? 'Desde abril 2027: tu contratante retiene de los honorarios y gira vía PILA Salud, Pensión, FSP y ARL.'
                        : 'Ene–Mar 2027: pagas tu PILA directamente; desde el 1 de abril de 2027 la retendrá tu contratante.');
                }
            }
            if (notes.length > 0) {
                if (!banner) {
                    banner = document.createElement('div');
                    banner.id = 'lumen-reform-colilla-note';
                    banner.style.cssText = 'margin-top:8px; padding:8px 11px; border-radius:11px; background:var(--surface-subtle); border:1px solid var(--border-color); font-size:0.6875rem; color:var(--text-muted); line-height:1.4;';
                    alertsBox.appendChild(banner);
                }
                banner.innerHTML = notes.map((n) => `<div>- ${esc(n)}</div>`).join('');
            } else if (banner) {
                banner.remove();
            }
        }
    };

    const decorateRentaProjectionReformCard = () => {
        const host = document.getElementById('renta-proj-details');
        if (!host || typeof checkRentaDeclaration !== 'function') return;
        const year = parseInt(document.getElementById('param-tax-year')?.value, 10) || getTaxParams()?.year || currentDate.getFullYear();
        const res = checkRentaDeclaration(year);
        const sim = res.taxSimulation || {};

        if (res.isReform2027) {
            host.querySelectorAll('.pe-renta-row').forEach((row) => {
                const titleSpan = row.querySelector('span');
                const subSmall = row.querySelector('small');
                if (titleSpan && /ingresoss+brutos/i.test(titleSpan.textContent || '') && subSmall) {
                    subSmall.innerHTML = `Tope 1.040 UVT: <span style="white-space:nowrap;">${formatMoney(res.limits.ingresos)}</span>`;
                }
            });
        }

        let extraCard = document.getElementById('renta-reform-breakdown-card');
        if (!extraCard) {
            extraCard = document.createElement('div');
            extraCard.id = 'renta-reform-breakdown-card';
            extraCard.style.cssText = 'margin-top:10px; padding:11px 13px; border-radius:14px; background:var(--surface-subtle); border:1px solid var(--border-color); font-size:0.7188rem; display:flex; flex-direction:column; gap:6px;';
            host.appendChild(extraCard);
        }

        const regBadge = res.isReform2027
            ? `<span class="widget-badge" style="font-size:0.6094rem;">Ley de Rescate · ${year}</span>`
            : `<span class="widget-badge neutral" style="font-size:0.6094rem;">Ley 2277 · ${year}</span>`;

        const rows = [];
        if (res.isReform2027) {
            rows.push(`<div style="display:flex; justify-content:space-between; gap:8px;"><span style="color:var(--text-muted);">Umbral Renta Líquida Gravable (720 UVT):</span><strong class="${res.exceeds.rentaGravable ? 'negative' : ''} privacy-sensitive">${formatMoney(sim.baseGravableAnual || 0)} / ${formatCompact(res.limits.rentaGravable)}</strong></div>`);
        }
        rows.push(`<div style="display:flex; justify-content:space-between; gap:8px;"><span style="color:var(--text-muted);">Dividendos registrados (<i>Rendimientos › Dividendos</i>):</span><strong class="privacy-sensitive">${formatMoney(sim.dividendosBrutos || 0)}</strong></div>`);
        if ((sim.dividendosBrutos || 0) > 0 || res.isReform2027) {
            const divRuleLbl = res.isReform2027 ? 'Cédula Dividendos (0% ≤ 300 UVT · 10% exceso)' : 'Impuesto Dividendos est.';
            rows.push(`<div style="display:flex; justify-content:space-between; gap:8px;"><span style="color:var(--text-muted);">${divRuleLbl}:</span><strong class="privacy-sensitive">${formatMoney(sim.impuestoDividendos || 0)}</strong></div>`);
        }
        if ((sim.dedFacturaElectronicaAnual || 0) > 0) {
            rows.push(`<div style="display:flex; justify-content:space-between; gap:8px;"><span style="color:var(--text-muted);">Alivio 1% Factura Electrónica (máx. 240 UVT):</span><strong class="positive privacy-sensitive">-${formatMoney(sim.dedFacturaElectronicaAnual)}</strong></div>`);
        }

        extraCard.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding-bottom:5px; border-bottom:1px solid var(--border-color);">
                <strong style="color:var(--text-main); font-size:0.7344rem;">Régimen y Cédulas Aplicadas</strong>
                ${regBadge}
            </div>
            ${rows.join('')}
        `;
    };

    const renderTaxTransitionBannerInParams = () => {
        const yearInp = document.getElementById('param-tax-year');
        const section = yearInp?.closest('section');
        if (!section) return;

        let strip = document.getElementById('lumen-tax-transition-strip');
        if (!strip) {
            strip = document.createElement('div');
            strip.id = 'lumen-tax-transition-strip';
            strip.style.cssText = 'margin-bottom:12px; padding:10px 12px; border-radius:13px; background:var(--accent-soft); border:1px solid var(--accent-border); display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;';
            section.insertBefore(strip, section.firstElementChild?.nextSibling || section.firstChild);
        }

        const activeP = typeof getTaxParams === 'function' ? getTaxParams() : { year: 2026 };
        const on2027 = isActiveTaxYear2027();

        if (on2027) {
            strip.innerHTML = `
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Vigencia ${activeP.year} activa · Ley de Rescate Económico</strong>
                    <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">Tus parámetros 2026 siguen guardados para consultar Renta 2026 y Contador.</small>
                </div>
                <button type="button" id="btn-open-tax-transition-inline" class="mini-action-btn" style="font-size:0.6875rem; font-weight:800; padding:6px 10px; flex-shrink:0;">Revisar 2027</button>
            `;
        } else {
            strip.innerHTML = `
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.75rem; color:var(--text-main);">Cambio de año 2027 · Ley de Rescate Económico</strong>
                    <small style="display:block; font-size:0.6562rem; color:var(--text-muted);">Hoy operas con 2026 (Ley 2277). Confirma aquí cuándo activar UVT, SMMLV y nómina 2027.</small>
                </div>
                <button type="button" id="btn-open-tax-transition-inline" class="btn btn-primary" style="min-height:32px; padding:6px 11px; font-size:0.6875rem; font-weight:800; border-radius:10px; flex-shrink:0;">Revisar y activar</button>
            `;
        }
        strip.querySelector('#btn-open-tax-transition-inline')?.addEventListener('click', () => window.openTaxYearTransitionModal({ manual: true }));

        if (!document.getElementById('lumen-tax-params-official-disclaimer')) {
            const discWrap = document.createElement('div');
            discWrap.id = 'lumen-tax-params-official-disclaimer';
            discWrap.style.cssText = 'margin-top:10px;';
            discWrap.innerHTML = REFORM_DISCLAIMER_HTML;
            section.appendChild(discWrap);
        }
    };

    // 2. EXPERIENCIA STORY DE 4 SLIDES: BIENVENIDA Y TRANSICION 2027 (ESTILO RESUMEN DEL MES + MODO VIAJE)
    window.openTaxYearTransitionModal = (opts = {}) => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        document.getElementById('lumen-tax-transition-modal')?.remove();
        document.getElementById('lumen-push-sim-2027')?.remove();

        const curP = typeof getTaxParams === 'function' ? getTaxParams() : { year: 2026, uvt: 52374, smmlv: 1750905, transportAid: 249095 };
        const p27 = typeof getTaxParamsForYear === 'function' ? getTaxParamsForYear(2027) : { year: 2027, uvt: 55673, smmlv: 1927746, transportAid: 294254 };
        const salCfg = (() => { try { return JSON.parse(localStorage.getItem('myFinancesSalary') || 'null'); } catch (_) { return null; } })();
        const hasSal = Boolean(salCfg && Number(salCfg.basicSalary) > 0);
        const isIndepUser = salCfg?.workerType === 'independent';

        const totalSlides = 4;
        let activeSlide = Math.max(0, Math.min(totalSlides - 1, Number(opts?.initialSlide) || 0));
        const stepLabels = [
            'Paso 1 de 4 · Bienvenida 2027',
            'Paso 2 de 4 · Qué cambia en 2027',
            'Paso 3 de 4 · Tu bolsillo',
            'Paso 4 de 4 · Confirmar valores'
        ];

        const modal = document.createElement('div');
        modal.id = 'lumen-tax-transition-modal';
        modal.className = 'modal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'lumen-tr27-slide1-title');
        modal.style.cssText = 'z-index: 3150; align-items: center; justify-content: center; padding: 14px;';

        modal.innerHTML = `
            <div class="modal-content lumen-tr27-story-shell">
                <div class="lumen-tr27-story-top">
                    <div class="lumen-tr27-bars" role="tablist" aria-label="Progreso transición 2027">
                        <button type="button" class="lumen-tr27-bar is-active" data-tr27-go="0" aria-label="Slide 1"></button>
                        <button type="button" class="lumen-tr27-bar" data-tr27-go="1" aria-label="Slide 2"></button>
                        <button type="button" class="lumen-tr27-bar" data-tr27-go="2" aria-label="Slide 3"></button>
                        <button type="button" class="lumen-tr27-bar" data-tr27-go="3" aria-label="Slide 4"></button>
                    </div>
                    <div class="lumen-tr27-top-row">
                        <span id="lumen-tr27-step-pill" class="lumen-tr27-step-pill">${stepLabels[0]}</span>
                        <button type="button" id="btn-close-tax-tr-x" class="sim-close-x" aria-label="Cerrar">✕</button>
                    </div>
                </div>

                <div class="lumen-tr27-story-body" id="lumen-tr27-story-scroll">
                    <!-- SLIDE 1: PORTADA ESTILO MODO VIAJE ACOMPAÑADO -->
                    <div class="lumen-tr27-slide" data-tr27-slide="0">
                        <div class="lumen-tr27-hero-center">
                            <span class="lumen-tr27-hero-emblem" aria-hidden="true">
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="m9 16 2 2 4-4"/></svg>
                            </span>
                            <span class="widget-badge" style="margin-top:2px;">Ley de Rescate Económico · 2027</span>
                            <h3 id="lumen-tr27-slide1-title">¡Bienvenido a 2027 en Lumen!</h3>
                            <p>El nuevo año fiscal trae cambios en <b>nómina, salud, Retefuente y Renta DIAN</b>. Antes de mover un solo peso en tus cálculos, te explicamos qué cambia y <b>tú decides cuándo activarlo</b>.</p>
                        </div>

                        <div class="lumen-tr27-safe-card">
                            <span class="lumen-tr27-safe-ico" aria-hidden="true">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                            </span>
                            <div style="min-width:0; flex:1; font-size:0.7344rem; color:var(--text-main); line-height:1.42;">
                                <strong style="display:block; margin-bottom:2px;">Tu cierre de 2026 queda 100% blindado</strong>
                                <span style="color:var(--text-muted);">Tus parámetros 2026 (Ley 2277) se conservan guardados para tu Declaración de Renta 2026 y el Paquete del Contador.</span>
                            </div>
                        </div>

                        <div class="lumen-tr27-safe-card">
                            <span class="lumen-tr27-safe-ico" style="background:var(--accent-soft); color:var(--accent);" aria-hidden="true">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                            </span>
                            <div style="min-width:0; flex:1; font-size:0.7344rem; color:var(--text-main); line-height:1.42;">
                                <strong style="display:block; margin-bottom:2px;">A tu ritmo, sin cambios forzados</strong>
                                <span style="color:var(--text-muted);">Si prefieres esperar tu primera colilla o los decretos oficiales, puedes posponer este aviso o mantener 2026 por ahora.</span>
                            </div>
                        </div>
                    </div>

                    <!-- SLIDE 2: QUÉ CAMBIA EN LA REFORMA (ESTILO ONBOARDING MODO VIAJE) -->
                    <div class="lumen-tr27-slide hidden" data-tr27-slide="1">
                        <div style="text-align:center; padding:0 4px;">
                            <h3 style="margin:0 0 5px 0; font-size:1.125rem; font-weight:800; color:var(--text-main); letter-spacing:-0.25px;">4 cambios clave que trae 2027</h3>
                            <p style="margin:0; font-size:0.75rem; color:var(--text-muted); line-height:1.42;">Resumen claro de lo que se habilita en Lumen cuando confirmes la vigencia 2027:</p>
                        </div>

                        <div class="privacy-points-list" style="margin:0;">
                            <div class="privacy-point-item" style="align-items:flex-start;">
                                <span class="privacy-point-icon" style="background:var(--sem-income-soft); color:var(--sem-income); margin-top:2px;">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
                                </span>
                                <div class="privacy-point-text">
                                    <strong>Salud progresiva (4% a 6,5%)</strong>
                                    <small>Hasta <b>3 SMMLV</b> ($ 5,78 M) sigues pagando <b>4%</b>. Por encima sube gradualmente por escalones hasta <b>6,5%</b> (y 12,5% a 14% en independientes).</small>
                                </div>
                            </div>
                            <div class="privacy-point-item" style="align-items:flex-start;">
                                <span class="privacy-point-icon" style="background:var(--sem-alert-soft); color:var(--sem-alert); margin-top:2px;">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
                                </span>
                                <div class="privacy-point-text">
                                    <strong>Retefuente desde 65 UVT (tramo 9%)</strong>
                                    <small>Inicia un nuevo tramo del <b>9%</b> entre 65 y 95 UVT (<b>exento para Fuerza Pública</b>) y bajan los topes anuales de exención a <b>630 y 1.180 UVT</b>.</small>
                                </div>
                            </div>
                            <div class="privacy-point-item" style="align-items:flex-start;">
                                <span class="privacy-point-icon" style="background:var(--accent-soft); color:var(--accent); margin-top:2px;">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>
                                </span>
                                <div class="privacy-point-text">
                                    <strong>Renta DIAN 2027 y Dividendos (10%)</strong>
                                    <small>El tope de ingresos brutos para declarar baja a <b>1.040 UVT</b>, dependientes pasa a <b>40 UVT</b> y tus dividendos (<i>Rendimientos › Dividendos</i>) tributan aparte al <b>10%</b> sobre 300 UVT.</small>
                                </div>
                            </div>
                            <div class="privacy-point-item" style="align-items:flex-start;">
                                <span class="privacy-point-icon" style="background:var(--surface-subtle); color:var(--text-main); border:1px solid var(--border-color); margin-top:2px;">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                                </span>
                                <div class="privacy-point-text">
                                    <strong>Modo Contratista y PILA (abril 2027)</strong>
                                    <small>Al activar 2027 se habilita en <i>Configurar Nómina</i> la opción de <b>Contratista / Independiente</b> (IBC 40%, ARL y retención de PILA desde abril) y el check de <b>Fuerza Pública</b>.</small>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- SLIDE 3: TU IMPACTO PERSONAL EN VIVO -->
                    <div class="lumen-tr27-slide hidden" data-tr27-slide="2">
                        <div style="text-align:center; padding:0 4px;">
                            <h3 style="margin:0 0 4px 0; font-size:1.125rem; font-weight:800; color:var(--text-main); letter-spacing:-0.25px;">Así impacta TU bolsillo en 2027</h3>
                            <p style="margin:0; font-size:0.7344rem; color:var(--text-muted); line-height:1.4;">Comparativa en vivo manteniendo tu mismo sueldo y libranzas actuales:</p>
                        </div>

                        <div id="tr27-slide3-impact-slot"></div>

                        <div id="tr27-pf-toggle-row" class="lumen-reform-regime-card ${(!hasSal || isIndepUser) ? 'hidden' : ''}" style="background:var(--surface-subtle); padding:9px 11px;">
                            <div style="min-width:0; flex:1;">
                                <strong style="display:block; font-size:0.7344rem; color:var(--text-main);">Régimen Fuerza Pública (FF. MM. / Policía)</strong>
                                <small style="display:block; font-size:0.6406rem; color:var(--text-muted); line-height:1.32;">Actívalo aquí para simular la exención del tramo del 9%</small>
                            </div>
                            <label class="switch" style="flex-shrink:0;"><input type="checkbox" id="tr27-pf-chk" ${salCfg?.isPublicForce ? 'checked' : ''}><span class="slider"></span></label>
                        </div>

                        <div id="tr27-live-salary-preview" class="lumen-tr27-card ${hasSal ? '' : 'hidden'}"></div>
                        <div id="tr27-live-ret-explain" class="lumen-tr27-ret-note ${hasSal ? '' : 'hidden'}"></div>
                    </div>

                    <!-- SLIDE 4: REVISAR VALORES BASE, DISCLAIMER Y CONFIRMAR -->
                    <div class="lumen-tr27-slide hidden" data-tr27-slide="3">
                        <div style="text-align:center; padding:0 4px;">
                            <h3 style="margin:0 0 4px 0; font-size:1.125rem; font-weight:800; color:var(--text-main); letter-spacing:-0.25px;">Confirma los indicadores de 2027</h3>
                            <p style="margin:0; font-size:0.7344rem; color:var(--text-muted); line-height:1.4;">Puedes editar cualquiera de estos valores si el decreto o la resolución DIAN cambian:</p>
                        </div>

                        <div style="padding:11px 12px; border-radius:14px; background:var(--surface-subtle); border:1px solid var(--border-color); display:flex; flex-direction:column; gap:8px;">
                            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
                                <strong style="font-size:0.75rem; color:var(--text-main);">Indicadores base 2027</strong>
                                <small id="tr27-min-pack-hint" style="font-size:0.6406rem; font-weight:700; color:var(--text-muted);"></small>
                            </div>
                            <div class="form-row" style="gap:8px; margin:0;">
                                <div class="form-group" style="margin:0;">
                                    <label for="tr27-uvt-inp" style="font-size:0.6562rem;">UVT 2027 ($)</label>
                                    <input type="text" id="tr27-uvt-inp" class="money-input" inputmode="decimal" value="${formatNumberInput(p27.uvt)}">
                                </div>
                                <div class="form-group" style="margin:0;">
                                    <label for="tr27-smmlv-inp" style="font-size:0.6562rem;">SMMLV 2027 ($)</label>
                                    <input type="text" id="tr27-smmlv-inp" class="money-input" inputmode="decimal" value="${formatNumberInput(p27.smmlv)}">
                                </div>
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="tr27-aux-inp" style="font-size:0.6562rem;">Auxilio de transporte 2027 ($)</label>
                                <input type="text" id="tr27-aux-inp" class="money-input" inputmode="decimal" value="${formatNumberInput(p27.transportAid)}">
                            </div>
                        </div>

                        <div id="tr27-slide4-live-badge" class="${hasSal ? '' : 'hidden'}" style="padding:9px 11px; border-radius:12px; background:var(--surface-card); border:1px solid var(--border-color); font-size:0.7188rem;"></div>

                        ${REFORM_DISCLAIMER_HTML}
                    </div>
                </div>

                <div class="lumen-tr27-story-foot" id="lumen-tr27-story-foot">
                    <div id="tr27-foot-step-nav" class="lumen-tr27-nav-row">
                        <button type="button" id="btn-tr27-prev" class="btn btn-secondary hidden" style="flex:0 0 auto; padding:10px 14px; font-size:0.7812rem;">← Anterior</button>
                        <button type="button" id="btn-tr27-next" class="btn btn-primary" style="flex:1; font-weight:800; font-size:0.8125rem;">Ver qué cambia →</button>
                    </div>
                    <div id="tr27-foot-final-actions" class="hidden" style="display:flex; flex-direction:column; gap:8px;">
                        <button type="button" id="btn-confirm-tr27-now" class="btn btn-primary" style="width:100%; font-weight:800;">
                            Confirmar y activar vigencia 2027
                        </button>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                            <button type="button" id="btn-snooze-tr27" class="btn btn-secondary" style="font-size:0.7344rem; padding:9px 8px;">
                                Recordar en 3 días
                            </button>
                            <button type="button" id="btn-keep-2026-tr27" class="btn btn-secondary" style="font-size:0.7344rem; padding:9px 8px;">
                                Mantener 2026
                            </button>
                        </div>
                    </div>
                    <button type="button" id="btn-tr27-skip-subtle" style="background:none; border:none; color:var(--text-muted); font-size:0.7031rem; font-weight:700; padding:2px 4px; cursor:pointer; align-self:center;">
                        Decidir más tarde (mantener 2026)
                    </button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        const uvtEl = modal.querySelector('#tr27-uvt-inp');
        const smEl  = modal.querySelector('#tr27-smmlv-inp');
        const auxEl = modal.querySelector('#tr27-aux-inp');
        const pfEl  = modal.querySelector('#tr27-pf-chk');
        const minPackEl = modal.querySelector('#tr27-min-pack-hint');
        const impactSlot = modal.querySelector('#tr27-slide3-impact-slot');
        const prevBox = modal.querySelector('#tr27-live-salary-preview');
        const retExplainBox = modal.querySelector('#tr27-live-ret-explain');
        const slide4Badge = modal.querySelector('#tr27-slide4-live-badge');
        const scrollBody = modal.querySelector('#lumen-tr27-story-scroll');

        const nextBtnLabels = [
            'Ver qué cambia →',
            'Ver impacto en mi bolsillo →',
            'Revisar valores y confirmar →'
        ];

        const goToSlide = (idx) => {
            activeSlide = Math.max(0, Math.min(totalSlides - 1, idx));
            modal.querySelectorAll('.lumen-tr27-slide').forEach((sl) => {
                const sNum = Number(sl.getAttribute('data-tr27-slide'));
                sl.classList.toggle('hidden', sNum !== activeSlide);
            });
            modal.querySelectorAll('.lumen-tr27-bar').forEach((bar) => {
                const bNum = Number(bar.getAttribute('data-tr27-go'));
                bar.classList.toggle('is-active', bNum === activeSlide);
                bar.classList.toggle('is-done', bNum < activeSlide);
            });
            const pill = modal.querySelector('#lumen-tr27-step-pill');
            if (pill) pill.textContent = stepLabels[activeSlide] || '';

            const isLast = activeSlide === totalSlides - 1;
            const navRow = modal.querySelector('#tr27-foot-step-nav');
            const finalBox = modal.querySelector('#tr27-foot-final-actions');
            const skipBtn = modal.querySelector('#btn-tr27-skip-subtle');
            const prevBtn = modal.querySelector('#btn-tr27-prev');
            const nextBtn = modal.querySelector('#btn-tr27-next');

            if (navRow) navRow.classList.toggle('hidden', isLast);
            if (finalBox) {
                finalBox.classList.toggle('hidden', !isLast);
                finalBox.style.display = isLast ? 'flex' : 'none';
            }
            if (skipBtn) skipBtn.classList.toggle('hidden', isLast);
            if (prevBtn) prevBtn.classList.toggle('hidden', activeSlide === 0);
            if (nextBtn && !isLast) nextBtn.textContent = nextBtnLabels[activeSlide] || 'Siguiente →';
            if (scrollBody) scrollBody.scrollTop = 0;
        };

        const refreshLivePreview = () => {
            const u27 = parseMoneyInput(uvtEl?.value) || p27.uvt;
            const s27 = parseMoneyInput(smEl?.value) || p27.smmlv;
            const a27Raw = parseMoneyInput(auxEl?.value);
            const a27 = (auxEl && String(auxEl.value || '').trim() !== '') ? a27Raw : p27.transportAid;
            if (minPackEl) minPackEl.textContent = `SMMLV + Aux.: ${formatMoney(s27 + a27)}`;

            if (!hasSal) {
                if (impactSlot) {
                    impactSlot.innerHTML = `
                        <div class="lumen-tr27-safe-card">
                            <span class="lumen-tr27-safe-ico" style="background:var(--accent-soft); color:var(--accent);">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
                            </span>
                            <div style="min-width:0; flex:1; font-size:0.7344rem; color:var(--text-muted); line-height:1.45;">
                                <strong style="display:block; color:var(--text-main); margin-bottom:2px;">Aún no tienes salario configurado</strong>
                                Cuando actives 2027, Lumen actualizará automáticamente tu <b>Radar DIAN</b> (tope ingresos 1.040 UVT = ${formatMoney(u27 * 1040)}), <b>4×1000 exento</b> (350 UVT = ${formatMoney(u27 * 350)}) y <b>Dividendos al 10%</b>.
                            </div>
                        </div>
                    `;
                }
                return;
            }
            if (!prevBox || typeof compareInterannualPayrollAndTax !== 'function') return;

            const effSalCfg = { ...salCfg, isPublicForce: Boolean(!isIndepUser && pfEl?.checked) };
            const cmp = compareInterannualPayrollAndTax({
                baseYear: 2026,
                simYear: 2027,
                baseParams: typeof getTaxParamsForYear === 'function' ? getTaxParamsForYear(2026) : curP,
                simParams: { ...p27, year: 2027, taxRegime: 'rescate2027', uvt: u27, smmlv: s27, transportAid: a27 },
                salaryConfig: effSalCfg,
                simBasicSalary: effSalCfg.basicSalary
            });
            const p = cmp?.payroll;
            if (!p) return;

            const d = p.netDiff;
            const heroToneCls = d < 0 ? 'is-neg' : 'is-good';
            const deltaTone = d < 0 ? 'negative' : 'positive';
            const pensFsp26 = round2((p.basePension || 0) + (p.baseFsp || 0) + (p.baseArl || 0));
            const pensFsp27 = round2((p.simPension || 0) + (p.simFsp || 0) + (p.simArl || 0));
            const healthLabel = p.baseHealthRatePct !== p.simHealthRatePct
                ? `Salud (${String(p.baseHealthRatePct).replace('.', ',')}% → ${String(p.simHealthRatePct).replace('.', ',')}%)`
                : `Salud (${String(p.simHealthRatePct || 4).replace('.', ',')}%)`;
            const pensLabel = `Pensión${(p.baseFsp > 0 || p.simFsp > 0) ? ' + FSP' : (p.isIndependent ? ' (16%)' : ' (4%)')}${p.simArl > 0 ? ' + ARL' : ''}`;
            const minRetCop = round2(p.simMinRetUVT * u27);

            if (impactSlot) {
                impactSlot.innerHTML = `
                    <div class="lumen-tr27-impact-hero ${heroToneCls}">
                        <div style="min-width:0;">
                            <small style="display:block; font-size:0.6562rem; font-weight:700; color:var(--text-muted);">Impacto real del cambio a 2027</small>
                            <strong class="${deltaTone} privacy-sensitive" style="display:block; font-size:1.1875rem; font-weight:800; letter-spacing:-0.3px; margin-top:2px;">${d > 0 ? '+' : ''}${formatMoney(d)}/mes</strong>
                        </div>
                        <div style="text-align:right; flex-shrink:0;">
                            <small style="display:block; font-size:0.625rem; color:var(--text-muted);">Retefuente 2027</small>
                            <strong class="${p.simRet > 0 ? 'negative' : 'positive'} privacy-sensitive" style="font-size:0.8125rem; font-weight:800;">${p.simRet > 0 ? '-' + formatMoney(p.simRet) : 'No aplica ($ 0)'}</strong>
                        </div>
                    </div>
                `;
            }

            const causeParts = [];
            if (p.transportDiff !== 0) causeParts.push(`Aux. transporte ${p.transportDiff > 0 ? '+' : ''}${formatMoney(p.transportDiff)}`);
            if (p.healthDiff !== 0) causeParts.push(`Salud progresiva ${p.healthDiff > 0 ? '-' : '+'}${formatMoney(Math.abs(p.healthDiff))}`);
            if (p.fspDiff !== 0) causeParts.push(`FSP ${p.fspDiff > 0 ? '-' : '+'}${formatMoney(Math.abs(p.fspDiff))}`);
            if (p.retDiff !== 0) causeParts.push(`Retefuente ${p.retDiff > 0 ? '-' : '+'}${formatMoney(Math.abs(p.retDiff))}`);
            const causeSummaryHtml = causeParts.length > 0
                ? `<div><b>¿Por qué cambia tu neto?</b> ${causeParts.join(' · ')}.</div>`
                : `<div><b>¿Por qué tu neto queda igual?</b> Tu ingreso está bajo 3 SMMLV (${formatMoney(s27 * 3)}, salud sigue en 4%) y tu base gravable no supera el piso de Retefuente.</div>`;

            let retExplainHtml = '';
            if (p.simRet <= 0) {
                const entryTxt = p.simRetEntryGrossEst > 0
                    ? ` Con tu perfil actual empezaría desde <b>${formatMoney(p.simRetEntryGrossEst)}</b> brutos/mes.`
                    : '';
                retExplainHtml = `<div><b>¿Te aplica Retefuente en 2027? No ($ 0):</b> tu base gravable depurada es <b>${String(p.simNumeroUVT).replace('.', ',')} UVT</b> (${formatMoney(p.simTaxableCOP)}), por debajo del piso de <b>${p.simMinRetUVT} UVT</b> (${formatMoney(minRetCop)})${p.isPublicForce ? ' de Fuerza Pública' : ''}.${entryTxt}</div>`;
            } else if (p.baseRet <= 0 && p.simRet > 0) {
                retExplainHtml = `<div><b>¿Te aplica Retefuente en 2027? Sí (-${formatMoney(p.simRet)}/mes):</b> tu base gravable depurada (<b>${String(p.simNumeroUVT).replace('.', ',')} UVT</b>) supera el nuevo piso de <b>${p.simMinRetUVT} UVT</b> (${formatMoney(minRetCop)}).</div>`;
            } else {
                retExplainHtml = `<div><b>Retefuente 2027:</b> base depurada de <b>${String(p.simNumeroUVT).replace('.', ',')} UVT</b> → <b>-${formatMoney(p.simRet)}/mes</b> (${p.retDiff >= 0 ? '+' : ''}${formatMoney(p.retDiff)} vs. 2026).</div>`;
            }

            const fmtCell = (val) => (typeof formatMoneyHtml === 'function' ? formatMoneyHtml(val) : formatMoney(val));
            const fmtNegCell = (val) => (val > 0 ? fmtCell(-Math.abs(val)) : fmtCell(0));

            prevBox.innerHTML = `
                <table class="lumen-tr27-table" aria-label="Desglose mensual 2026 vs 2027">
                    <thead>
                        <tr>
                            <th>Desglose mensual</th>
                            <th>2026</th>
                            <th>2027</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Devengado bruto${(p.baseTransport > 0 || p.simTransport > 0) ? ' + Aux.' : ''}</td>
                            <td class="privacy-sensitive">${fmtCell(p.baseDevengado)}</td>
                            <td class="privacy-sensitive">${fmtCell(p.simDevengado)}</td>
                        </tr>
                        <tr>
                            <td>${healthLabel}</td>
                            <td class="privacy-sensitive">${fmtNegCell(p.baseHealth)}</td>
                            <td class="privacy-sensitive" style="color:${p.healthDiff > 0 ? 'var(--sem-danger)' : 'var(--text-main)'};">${fmtNegCell(p.simHealth)}</td>
                        </tr>
                        <tr>
                            <td>${pensLabel}</td>
                            <td class="privacy-sensitive">${fmtNegCell(pensFsp26)}</td>
                            <td class="privacy-sensitive">${fmtNegCell(pensFsp27)}</td>
                        </tr>
                        <tr>
                            <td>Retefuente (${String(p.simNumeroUVT).replace('.', ',')} UVT)</td>
                            <td class="privacy-sensitive">${fmtNegCell(p.baseRet)}</td>
                            <td class="privacy-sensitive" style="font-weight:700; color:${p.retDiff > 0 ? 'var(--sem-danger)' : 'var(--text-main)'};">${fmtNegCell(p.simRet)}</td>
                        </tr>
                        <tr class="is-subtotal">
                            <td>Neto de Ley</td>
                            <td class="privacy-sensitive">${fmtCell(p.baseGrossNet)}</td>
                            <td class="privacy-sensitive">${fmtCell(p.simGrossNet)}</td>
                        </tr>
                        ${p.payrollDeductions > 0 ? `
                        <tr>
                            <td>Libranzas / ahorro</td>
                            <td class="privacy-sensitive">${fmtNegCell(p.payrollDeductions)}</td>
                            <td class="privacy-sensitive">${fmtNegCell(p.payrollDeductions)}</td>
                        </tr>
                        <tr class="is-total">
                            <td>Neto en cuenta</td>
                            <td class="privacy-sensitive">${fmtCell(p.baseNet)}</td>
                            <td class="privacy-sensitive">${fmtCell(p.simNet)}</td>
                        </tr>` : ''}
                    </tbody>
                </table>
            `;

            if (retExplainBox) retExplainBox.innerHTML = `${causeSummaryHtml}${retExplainHtml}`;
            if (slide4Badge) {
                slide4Badge.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span style="color:var(--text-muted); font-weight:700;">Con estos valores, tu impacto 2027:</span>
                        <strong class="${deltaTone} privacy-sensitive" style="white-space:nowrap;">${d > 0 ? '+' : ''}${formatMoney(d)}/mes</strong>
                    </div>
                    <small style="display:block; color:var(--text-muted); font-size:0.6406rem; margin-top:2px;">
                        Base depurada: <b>${String(p.simNumeroUVT).replace('.', ',')} UVT</b> (piso ${p.simMinRetUVT} UVT = ${formatMoney(minRetCop)}) · Salud: <b>${String(p.simHealthRatePct).replace('.', ',')}%</b>
                    </small>
                `;
            }
        };

        // Navegación por botones, barras superiores y gesto táctil (swipe)
        modal.querySelectorAll('[data-tr27-go]').forEach((b) => {
            b.addEventListener('click', () => goToSlide(Number(b.getAttribute('data-tr27-go')) || 0));
        });
        modal.querySelector('#btn-tr27-prev')?.addEventListener('click', () => goToSlide(activeSlide - 1));
        modal.querySelector('#btn-tr27-next')?.addEventListener('click', () => goToSlide(activeSlide + 1));

        let touchStartX = 0, touchStartY = 0;
        scrollBody?.addEventListener('touchstart', (ev) => {
            const t = ev.changedTouches?.[0];
            if (!t) return;
            touchStartX = t.clientX;
            touchStartY = t.clientY;
        }, { passive: true });
        scrollBody?.addEventListener('touchend', (ev) => {
            const t = ev.changedTouches?.[0];
            if (!t) return;
            const dx = t.clientX - touchStartX;
            const dy = t.clientY - touchStartY;
            if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
                if (dx < 0 && activeSlide < totalSlides - 1) goToSlide(activeSlide + 1);
                else if (dx > 0 && activeSlide > 0) goToSlide(activeSlide - 1);
            }
        }, { passive: true });

        [uvtEl, smEl, auxEl].forEach((inp) => inp?.addEventListener('input', refreshLivePreview));
        pfEl?.addEventListener('change', refreshLivePreview);
        refreshLivePreview();
        goToSlide(activeSlide);

        const closeTrModal = () => modal.remove();

        modal.querySelector('#btn-confirm-tr27-now')?.addEventListener('click', () => {
            if (hasSal && !isIndepUser && pfEl) {
                try {
                    const curSal = JSON.parse(localStorage.getItem('myFinancesSalary') || '{}') || {};
                    curSal.isPublicForce = Boolean(pfEl.checked);
                    localStorage.setItem('myFinancesSalary', JSON.stringify(curSal));
                } catch (_) {}
            }
            const a27Raw = parseMoneyInput(auxEl?.value);
            const a27Val = (auxEl && String(auxEl.value || '').trim() !== '') ? a27Raw : p27.transportAid;
            if (typeof confirmTaxYearTransitionTo2027 === 'function') {
                confirmTaxYearTransitionTo2027({
                    uvt: parseMoneyInput(uvtEl?.value) || p27.uvt,
                    smmlv: parseMoneyInput(smEl?.value) || p27.smmlv,
                    transportAid: a27Val,
                    targetYear: 2027
                });
            }
            closeTrModal();
            syncReformSalaryControlsState();
            if (typeof renderTaxParamsUI === 'function') renderTaxParamsUI();
            if (typeof renderSalaryUI === 'function') renderSalaryUI(true);
            if (typeof updateDashboard === 'function') updateDashboard();
            window.syncNativeLocalNotifications?.();
            window.showLumenToast?.('Vigencia 2027 (Ley de Rescate) activada · 2026 guardado en historial', 'success');
        });

        modal.querySelector('#btn-snooze-tr27')?.addEventListener('click', () => {
            const snz = new Date();
            snz.setDate(snz.getDate() + 3);
            const iso = `${snz.getFullYear()}-${String(snz.getMonth() + 1).padStart(2, '0')}-${String(snz.getDate()).padStart(2, '0')}`;
            writeTransitionState({ status: 'snoozed', snoozeUntilIso: iso, updatedAt: new Date().toISOString() });
            closeTrModal();
            window.syncNativeLocalNotifications?.();
            window.showLumenToast?.('Te volveremos a avisar en 3 días', 'info');
        });

        const keep2026Action = () => {
            writeTransitionState({ status: 'keep2026', updatedAt: new Date().toISOString() });
            closeTrModal();
            window.syncNativeLocalNotifications?.();
            window.showLumenToast?.('Se mantiene 2026 activo. Puedes cambiarlo cuando quieras en Parámetros Legales.', 'info');
        };
        modal.querySelector('#btn-keep-2026-tr27')?.addEventListener('click', keep2026Action);
        modal.querySelector('#btn-tr27-skip-subtle')?.addEventListener('click', closeTrModal);
        modal.querySelector('#btn-close-tax-tr-x')?.addEventListener('click', closeTrModal);
        modal.addEventListener('click', (e) => { if (e.target === modal) closeTrModal(); });
    };

    // 3. VISTA PREVIA EN VIVO DE LA EXPERIENCIA PUSH 2027 (ABRE DIRECTO EL STORY DE 4 SLIDES)
    window.previewTax2027PushFlow = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        window.playLumenTxSound?.('income', true);
        window.openTaxYearTransitionModal({ fromPush: true, initialSlide: 0 });
    };

    const maybeAutoPrompt2027Transition = () => {
        if (window.LumenSecurity?.isVaultLocked?.() || document.body?.classList?.contains('app-locked')) return;
        if (typeof financeData !== 'undefined' && financeData?.isDemoMode) return;
        if (!localStorage.getItem('myFinancesAuth')) return;

        const now = new Date();
        if (now.getFullYear() < 2027) return;
        if (isActiveTaxYear2027()) return;

        const st = readTransitionState();
        const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        if (st?.status === 'confirmed' || st?.status === 'keep2026') return;
        if (st?.status === 'snoozed' && st.snoozeUntilIso && todayIso < st.snoozeUntilIso) return;
        if (document.getElementById('lumen-tax-transition-modal')) return;
        if (typeof isAnyModalOpen === 'function' && isAnyModalOpen()) return;

        window.openTaxYearTransitionModal({ auto: true });
    };

    const origRenderSalaryUI = typeof wrappedRenderSalaryUI === 'function'
        ? wrappedRenderSalaryUI
        : (typeof renderSalaryUI === 'function' ? renderSalaryUI : null);
    if (origRenderSalaryUI && !origRenderSalaryUI._reform2027Wrapped) {
        const wrappedSal = function (...args) {
            const salCfg = (() => { try { return JSON.parse(localStorage.getItem('myFinancesSalary') || '{}') || {}; } catch (_) { return {}; } })();
            syncReformSalaryControlsState(salCfg);
            const out = origRenderSalaryUI.apply(this, args);
            decoratePayslipWithReformMeta();
            return out;
        };
        wrappedSal._reform2027Wrapped = true;
        renderSalaryUI = wrappedSal;
        window.renderSalaryUI = wrappedSal;
    }

    const origRenderRenta = typeof renderRentaProjection === 'function' ? renderRentaProjection : null;
    if (origRenderRenta && !origRenderRenta._reform2027Wrapped) {
        const wrappedRenta = function (...args) {
            const out = origRenderRenta.apply(this, args);
            decorateRentaProjectionReformCard();
            return out;
        };
        wrappedRenta._reform2027Wrapped = true;
        renderRentaProjection = wrappedRenta;
        window.renderRentaProjection = wrappedRenta;
    }

    const origRenderTaxParams = typeof renderTaxParamsUI === 'function' ? renderTaxParamsUI : null;
    if (origRenderTaxParams && !origRenderTaxParams._reform2027Wrapped) {
        const wrappedTaxP = function (...args) {
            const out = origRenderTaxParams.apply(this, args);
            renderTaxTransitionBannerInParams();
            syncReformSalaryControlsState();
            return out;
        };
        wrappedTaxP._reform2027Wrapped = true;
        renderTaxParamsUI = wrappedTaxP;
        window.renderTaxParamsUI = wrappedTaxP;
    }

    if (globalThis.LumenViewNomina && typeof globalThis.LumenViewNomina === 'object') {
        const lvDesc = Object.getOwnPropertyDescriptor(globalThis, 'LumenViewNomina');
        if (!lvDesc || lvDesc.writable) {
            globalThis.LumenViewNomina = Object.freeze({
                ...globalThis.LumenViewNomina,
                renderTaxParamsUI,
                renderRentaProjection,
                renderSalaryUI
            });
        }
    }

    const bootReformUi = () => {
        if (typeof ensureDividendsIncomeSubcategory === 'function' && typeof financeData === 'object' && financeData && !window.LumenSecurity?.isVaultLocked?.()) {
            ensureDividendsIncomeSubcategory(financeData);
        }
        syncReformSalaryControlsState();
        renderTaxTransitionBannerInParams();
        decoratePayslipWithReformMeta();
        setTimeout(maybeAutoPrompt2027Transition, 1100);
    };

    document.getElementById('tax-params-form')?.addEventListener('submit', () => {
        setTimeout(() => {
            renderTaxTransitionBannerInParams();
            syncReformSalaryControlsState();
        }, 10);
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootReformUi, { once: true });
    } else {
        setTimeout(bootReformUi, 120);
    }

    if (document.body) {
        new MutationObserver(() => {
            if (!document.body.classList.contains('app-locked') && !window.LumenSecurity?.isVaultLocked?.()) {
                if (typeof ensureDividendsIncomeSubcategory === 'function' && typeof financeData === 'object' && financeData) {
                    ensureDividendsIncomeSubcategory(financeData);
                }
                syncReformSalaryControlsState();
                setTimeout(maybeAutoPrompt2027Transition, 950);
            }
        }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }

    window.addEventListener('lumen:vault-locked', () => {
        document.getElementById('lumen-tax-transition-modal')?.remove();
        document.getElementById('lumen-push-sim-2027')?.remove();
    });
})();

// === ADAPTADOR VISUAL-VIEWPORT TECLADO iOS EN #profile-modal (NOMINA / PERFIL) ===
(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    const isIosTouch = /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
        (navigator.platform === "MacIntel" && (navigator.maxTouchPoints || 0) > 1);
    if (!isIosTouch || !window.visualViewport) return;

    let profVvRaf = null;
    const resetOrigin = () => {
        if ((window.scrollY || 0) !== 0 || (document.documentElement?.scrollTop || 0) !== 0) {
            try { window.scrollTo(0, 0); } catch (_e) {}
            if (document.documentElement) document.documentElement.scrollTop = 0;
            if (document.body) document.body.scrollTop = 0;
        }
    };

    const clearProfVv = (modalEl) => {
        if (!modalEl) return;
        modalEl.removeAttribute("data-prof-vv");
        modalEl.removeAttribute("data-prof-ios-kb");
        modalEl.style.removeProperty("--prof-vv-top");
        modalEl.style.removeProperty("--prof-vv-height");
    };

    const syncProfVv = () => {
        profVvRaf = null;
        const modalEl = document.getElementById("profile-modal");
        if (!modalEl || modalEl.classList.contains("hidden")) {
            clearProfVv(modalEl);
            return;
        }
        const vv = window.visualViewport;
        if (!vv) return;
        const layoutH = window.innerHeight || document.documentElement?.clientHeight || vv.height;
        const activeEl = document.activeElement;
        const hasFocusedInput = Boolean(
            activeEl && modalEl.contains(activeEl) &&
            (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.tagName === "SELECT")
        );
        const kbHeight = Math.max(0, layoutH - vv.height);
        const kbOpen = hasFocusedInput && kbHeight > 95;

        if (!kbOpen) {
            clearProfVv(modalEl);
            return;
        }

        resetOrigin();
        modalEl.setAttribute("data-prof-vv", "1");
        modalEl.setAttribute("data-prof-ios-kb", "1");
        modalEl.style.setProperty("--prof-vv-top", `${Math.max(0, Math.round(vv.offsetTop))}px`);
        modalEl.style.setProperty("--prof-vv-height", `${Math.max(240, Math.round(vv.height))}px`);

        if (activeEl) {
            const scroller = activeEl.closest(".profile-body, .profile-menu-list");
            if (scroller) {
                const sr = scroller.getBoundingClientRect();
                const ir = activeEl.getBoundingClientRect();
                if (ir.bottom > sr.bottom - 18 || ir.top < sr.top + 12) {
                    const delta = (ir.top - sr.top) - Math.max(36, (sr.height * 0.32));
                    scroller.scrollTop = Math.max(0, scroller.scrollTop + delta);
                }
            }
        }
    };

    const queueProfVv = () => {
        if (profVvRaf) return;
        profVvRaf = requestAnimationFrame(syncProfVv);
    };

    window.visualViewport.addEventListener("resize", queueProfVv, { passive: true });
    window.visualViewport.addEventListener("scroll", queueProfVv, { passive: true });
    document.addEventListener("focusin", (ev) => {
        const pm = document.getElementById("profile-modal");
        if (pm && !pm.classList.contains("hidden") && pm.contains(ev.target)) {
            setTimeout(queueProfVv, 45);
            setTimeout(queueProfVv, 180);
        }
    }, true);
    document.addEventListener("focusout", () => {
        setTimeout(queueProfVv, 80);
    }, true);
})();
