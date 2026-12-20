// ============================================================
// JS/VIEW-SIMULADORES.JS — SIMULADORES, PROYECCIÓN, COMPRA DE CARTERA Y REPORTES
// Propósito único: interfaz de Módulos 11 (reportes PDF), 12 (proyección de
// efectivo día a día), 14 (asesor tarjeta, compra inteligente, simulador y
// comparador de créditos) y Fase 6 (compra de cartera y paquete contador DIAN).
// ============================================================

// 3. EXPORTACIÓN CIFRADA (.LUMEN-CSV) Y DESCIFRADO A EXCEL DEL "PAQUETE PARA EL CONTADOR"
const triggerLocalFileDownload = async (content, fileName, mimeType) => {
    const safeName = window.LumenSecurity?.sanitizeFileName
        ? window.LumenSecurity.sanitizeFileName(fileName, 'Paquete_Contador_Lumen.csv')
        : fileName;
    const blob = new Blob([content], { type: mimeType });

    if (typeof window.downloadLumenFile === 'function') {
        return window.downloadLumenFile({
            blob,
            fileName: safeName,
            mimeType,
            fallbackName: 'Paquete_Contador_Lumen.csv'
        });
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => { try { URL.revokeObjectURL(url); } catch (_) {} }, 10000);
    return { ok: true, method: 'blob-anchor', fileName: safeName };
};

window.exportAccountantDianPackageCsv = async (targetYearInput = null, { encrypted = true } = {}) => {
    if (window.LumenSecurity?.isVaultLocked?.()) {
        alert('Debes desbloquear la aplicación antes de exportar el paquete tributario.');
        return;
    }
    if (typeof buildAccountantTaxPackageData !== 'function' || typeof formatAccountantPackageToCsv !== 'function') return;
    const year = parseInt(targetYearInput || document.getElementById('param-tax-year')?.value, 10) || currentDate.getFullYear();

    try {
        const pkg = await buildAccountantTaxPackageData(year);
        const csvContent = formatAccountantPackageToCsv(pkg);
        const plainFileName = `Paquete_Contador_DIAN_${year}_Lumen.csv`;

        if (encrypted && typeof encryptTextPayloadAesGcm === 'function' && typeof window.openLumenBackupPasswordModal === 'function') {
            const password = await window.openLumenBackupPasswordModal({
                mode: 'export',
                title: `Cifrar Paquete Contador ${year}`,
                description: 'Crea una contraseña de al menos 6 caracteres para cifrar tu archivo <b>.lumen-csv</b>. Podrás desbloquearlo a Excel en cualquier momento desde Lumen.',
                labelText: 'Contraseña del reporte',
                submitText: 'Cifrar y descargar'
            });
            if (!password) return;

            const encryptedPayload = await encryptTextPayloadAesGcm(csvContent, password, { year, fileName: plainFileName });
            const dlEnc = await triggerLocalFileDownload(encryptedPayload, `Paquete_Contador_DIAN_${year}_Lumen.lumen-csv`, 'application/octet-stream');
            if (dlEnc?.method === 'ios-share-cancelled') return;

            const toast = document.createElement('div');
            toast.className = 'sw-toast';
            toast.style.gap = '7px';
            toast.innerHTML = `${renderIcon('lock', 15)}<span>Paquete cifrado ${year} exportado (${pkg.txCount} mov.)</span>`;
            document.body.appendChild(toast);
            setTimeout(() => toast.remove(), 2800);
            return;
        }

        const dlPlain = await triggerLocalFileDownload(csvContent, plainFileName, 'text/csv;charset=utf-8;');
        if (dlPlain?.method === 'ios-share-cancelled') return;
        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.style.gap = '7px';
        toast.innerHTML = `${renderIcon('check', 15)}<span>Paquete Contador ${year} exportado (${pkg.txCount} mov.)</span>`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2800);
    } catch (err) {
        alert(err?.message || 'No se pudo generar el Paquete para el Contador.');
    }
};

window.decryptAccountantLumenCsvFile = async (file) => {
    if (!file || typeof decryptTextPayloadAesGcm !== 'function' || typeof window.openLumenBackupPasswordModal !== 'function') return;
    try {
        if (file.size > 15 * 1024 * 1024) {
            alert('El archivo supera el tamaño máximo seguro (15 MB).');
            return;
        }
        const rawText = await file.text();
        const password = await window.openLumenBackupPasswordModal({
            mode: 'import',
            fileName: file.name,
            title: 'Desbloquear CSV cifrado',
            description: `Ingresa la contraseña con la que protegiste <b>${(window.escapeHtml || String)(file.name)}</b> para descargar el <b>.CSV</b> listo para Excel.`,
            labelText: 'Contraseña del archivo',
            submitText: 'Desbloquear .CSV'
        });
        if (!password) return;

        const { text, meta } = await decryptTextPayloadAesGcm(rawText, password);
        const outName = meta?.fileName || file.name.replace(/\.lumen-csv$/i, '.csv');
        const dlDec = await triggerLocalFileDownload(text, outName.endsWith('.csv') ? outName : `${outName}.csv`, 'text/csv;charset=utf-8;');
        if (dlDec?.method === 'ios-share-cancelled') return;

        const toast = document.createElement('div');
        toast.className = 'sw-toast';
        toast.style.gap = '7px';
        toast.innerHTML = `${renderIcon('check', 15)}<span>CSV descifrado listo para Excel</span>`;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2800);
    } catch (err) {
        alert(err?.message || 'Contraseña incorrecta o archivo .lumen-csv inválido.');
    }
};

const injectAccountantPackageCard = () => {
    const anchor = document.getElementById('interannual-tax-comp-box') || document.getElementById('renta-proj-details');
    if (!anchor) return;

    let card = document.getElementById('accountant-export-card');
    if (!card) {
        card = document.createElement('div');
        card.id = 'accountant-export-card';
        card.className = 'pe-section';
        card.style.cssText = 'margin-top:14px;';
        anchor.insertAdjacentElement('afterend', card);
    }

    const activeYear = parseInt(document.getElementById('param-tax-year')?.value, 10) || currentDate.getFullYear();
    card.innerHTML = `
        <div class="pe-section-head">
            <span class="pe-section-label">
                <span class="pe-sec-icon" style="background:var(--accent-soft); color:var(--accent);">
                    ${renderIcon('lock', 14)}
                </span>
                <span>Paquete para el Contador (${activeYear})</span>
            </span>
        </div>
        <p class="pe-section-desc">
            Exporta tus topes DIAN, ingresos, retenciones, 4×1000, consumos de tarjetas y saldos a 31 de diciembre protegido con contraseña.
        </p>

        <button type="button" id="btn-export-accountant-csv-enc" class="btn btn-primary" style="width:100%; font-size:0.7812rem; padding:11px 14px; display:flex; align-items:center; justify-content:center; gap:7px;">
            ${renderIcon('lock', 15)}
            <span>Exportar Protegido ${activeYear} (.lumen-csv)</span>
        </button>

        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <button type="button" id="btn-unlock-accountant-csv" class="btn btn-secondary" style="font-size:0.6875rem; font-weight:700; padding:9px 8px; display:flex; align-items:center; justify-content:center; gap:5px;">
                ${renderIcon('archive', 13)}
                <span>Abrir .lumen-csv</span>
            </button>
            <button type="button" id="btn-export-accountant-csv-plain" class="btn btn-secondary" style="font-size:0.6875rem; font-weight:700; padding:9px 8px; display:flex; align-items:center; justify-content:center; gap:5px;">
                ${renderIcon('receipt', 13)}
                <span>.CSV sin clave</span>
            </button>
        </div>
        <input type="file" id="input-unlock-accountant-csv" class="hidden">

        <small style="display:block; font-size:0.6562rem; color:var(--text-muted); line-height:1.38;">
            Incluye automáticamente todos los movimientos cerrados de ${activeYear}, incluso si ya cerraste ese año.
        </small>
        <div class="pe-callout is-warn">
            <div><b>Aviso:</b> Datos construidos según tus registros en Lumen. No reemplazan la información exógena oficial con la que la DIAN valida tu obligación de declarar.</div>
        </div>
    `;

    card.querySelector('#btn-export-accountant-csv-enc')?.addEventListener('click', () => {
        window.exportAccountantDianPackageCsv(activeYear, { encrypted: true });
    });
    card.querySelector('#btn-export-accountant-csv-plain')?.addEventListener('click', () => {
        window.exportAccountantDianPackageCsv(activeYear, { encrypted: false });
    });
    const fileInp = card.querySelector('#input-unlock-accountant-csv');
    card.querySelector('#btn-unlock-accountant-csv')?.addEventListener('click', () => fileInp?.click());
    fileInp?.addEventListener('change', (ev) => {
        const f = ev.target.files?.[0];
        if (f) window.decryptAccountantLumenCsvFile(f);
        ev.target.value = '';
    });
};

const rentaAnchorObsTarget = document.getElementById('renta-proj-details');
if (rentaAnchorObsTarget) {
    new MutationObserver(() => setTimeout(injectAccountantPackageCard, 30)).observe(rentaAnchorObsTarget, { childList: true });
    setTimeout(injectAccountantPackageCard, 120);
}

// 1. SIMULADOR DE COMPRA DE CARTERA CON TUS DEUDAS REALES
window.openPortfolioBuyoutModal = () => {
    if (typeof closeSideDrawer === 'function') closeSideDrawer();
    let modalEl = document.getElementById('portfolio-buyout-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'portfolio-buyout-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2635;';
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    ${SIM_BACK_BTN_HTML}
                    <div class="sim-sheet-head-copy">
                        <h3>Compra de Cartera</h3>
                        <small>Unifica tus tarjetas y créditos reales y valida si ahorras</small>
                    </div>
                    <button type="button" id="close-portfolio-buyout-btn" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>

                <div id="pbo-scroll-body" class="sim-sheet-body">
                    <details class="pe-ia-guide">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderIcon('help', 14)}
                                <span>¿Cuándo conviene una compra de cartera?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7188rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:6px;">
                            <span>• Un banco puede ofrecerte una <b style="color:var(--text-main);">tasa más baja</b>, pero alargar el plazo a 36 o 48 meses puede hacerte pagar más intereses en total.</span>
                            <span>• Selecciona tus deudas reales y compara tanto el <b style="color:var(--text-main);">alivio mensual</b> como el <b style="color:var(--text-main);">ahorro total</b> sumando seguros y comisiones.</span>
                        </div>
                    </details>

                    <section class="pe-section" aria-label="Deudas a recoger">
                        <div class="pe-section-head">
                            <span class="pe-section-label">1. Deudas a recoger</span>
                            <button type="button" id="btn-pbo-select-all" class="mini-action-btn" style="font-size:0.6875rem; padding:4px 10px; color:var(--accent-text, var(--accent)); font-weight:700;">Marcar todas</button>
                        </div>
                        <div id="pbo-debts-checklist" class="sim-check-list"></div>
                        <div id="pbo-selection-summary" class="sim-summary-strip"></div>
                    </section>

                    <section class="pe-section" aria-label="Condiciones de la oferta">
                        <div class="pe-section-head">
                            <span class="pe-section-label">2. Oferta del banco</span>
                        </div>
                        <div class="form-row" style="gap:10px;">
                            <div class="form-group">
                                <label for="pbo-months">Plazo (meses)</label>
                                <input type="number" id="pbo-months" min="1" max="180" value="24">
                            </div>
                            <div class="form-group">
                                <label>Modalidad tasa</label>
                                <div id="pbo-rate-type-seg" class="segmented-control sim-rate-seg" role="radiogroup">
                                    <button type="button" class="segmented-btn active" data-pbo-rt="annual">% E.A.</button>
                                    <button type="button" class="segmented-btn" data-pbo-rt="monthly">% M.V.</button>
                                </div>
                                <select id="pbo-rate-type" class="hidden" aria-hidden="true" tabindex="-1">
                                    <option value="annual" selected>% E.A.</option>
                                    <option value="monthly">% M.V.</option>
                                </select>
                            </div>
                        </div>
                        <div class="form-row" style="gap:10px;">
                            <div class="form-group">
                                <label for="pbo-rate">Tasa ofrecida (%)</label>
                                <input type="text" id="pbo-rate" inputmode="decimal" placeholder="Ej. 16,5">
                            </div>
                            <div class="form-group">
                                <label for="pbo-insurance">Seguro mensual ($)</label>
                                <input type="text" id="pbo-insurance" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="pbo-fee">Comisión / Estudio inicial ($, opcional)</label>
                            <input type="text" id="pbo-fee" class="money-input" inputmode="decimal" placeholder="0,00">
                        </div>
                    </section>

                    <div id="pbo-results-slot" style="display:flex; flex-direction:column; gap:12px;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        modalEl._syncPboRateSeg = (val) => {
            const next = val === 'monthly' ? 'monthly' : 'annual';
            const sel = modalEl.querySelector('#pbo-rate-type');
            if (sel) sel.value = next;
            modalEl.querySelectorAll('#pbo-rate-type-seg [data-pbo-rt]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-pbo-rt') === next);
            });
        };

        modalEl.addEventListener('click', (ev) => {
            if (ev.target === modalEl) { hasUnsavedChanges = false; modalEl.classList.add('hidden'); }
        });
        modalEl.querySelector('#close-portfolio-buyout-btn')?.addEventListener('click', () => {
            hasUnsavedChanges = false;
            modalEl.classList.add('hidden');
        });
        modalEl.querySelector('.sim-back-btn')?.addEventListener('click', (ev) => {
            ev.stopPropagation();
            handleSimBack(modalEl);
        });
    }

    let eligibleDebtsMap = new Map();

    const renderPortfolioBuyoutSelectionSummary = (selectedIds) => {
        let sumBox = document.getElementById('pbo-selection-summary');
        if (!sumBox) {
            const checklist = document.getElementById('pbo-debts-checklist');
            if (checklist) {
                sumBox = document.createElement('div');
                sumBox.id = 'pbo-selection-summary';
                sumBox.className = 'pbo-selection-summary-card';
                checklist.insertAdjacentElement('afterend', sumBox);
            }
        }
        if (!sumBox) return;

        const totalAvailable = eligibleDebtsMap.size;
        if (totalAvailable === 0) {
            sumBox.classList.add('hidden');
            return;
        }
        sumBox.classList.remove('hidden');

        let sumBal = 0, sumQuota = 0, weightedRateAcc = 0;
        selectedIds.forEach(id => {
            const d = eligibleDebtsMap.get(String(id));
            if (!d) return;
            sumBal = round2(sumBal + (d.balance || 0));
            sumQuota = round2(sumQuota + (d.currentQuota || 0));
            weightedRateAcc += (d.balance || 0) * (d.eaRate || 0);
        });
        const avgEa = sumBal > 0 ? round2(weightedRateAcc / sumBal) : 0;

        sumBox.innerHTML = `
            <div class="pbo-sel-top">
                <div>
                    <small>Deuda total seleccionada (${selectedIds.length} de ${totalAvailable})</small>
                    <strong class="${sumBal > 0 ? 'negative' : ''} privacy-sensitive">${formatMoney(sumBal)}</strong>
                </div>
            </div>
            <div class="pbo-sel-bottom">
                <span>Cuota actual: <b class="privacy-sensitive">${formatMoney(sumQuota)}/m</b></span>
                <span>Tasa prom.: <b>${String(avgEa).replace('.', ',')}% E.A.</b></span>
            </div>
        `;
    };

    const renderPortfolioBuyoutResults = () => {
        const slot = document.getElementById('pbo-results-slot');
        const allChecks = Array.from(document.querySelectorAll('#pbo-debts-checklist .pbo-debt-check'));
        const selectedIds = allChecks.filter(c => c.checked).map(c => c.value);
        const selectAllBtnRef = document.getElementById('btn-pbo-select-all');
        if (selectAllBtnRef && allChecks.length > 0) {
            selectAllBtnRef.textContent = selectedIds.length === allChecks.length ? 'Desmarcar' : 'Marcar todas';
        }

        renderPortfolioBuyoutSelectionSummary(selectedIds);

        if (!slot || typeof simulatePortfolioBuyout !== 'function') return;

        const months = parseInt(document.getElementById('pbo-months')?.value, 10) || 24;
        const rateType = document.getElementById('pbo-rate-type')?.value || 'annual';
        const rawRateText = String(document.getElementById('pbo-rate')?.value || '').trim().replace(',', '.');
        if (selectedIds.length === 0) {
            slot.innerHTML = `<div class="sim-empty-state"><small>Selecciona al menos una tarjeta o préstamo con saldo.</small></div>`;
            return;
        }
        if (rawRateText === '') {
            slot.innerHTML = `<div class="sim-empty-state"><small>Ingresa la tasa ofrecida por el banco para calcular tu nueva cuota y ahorro real.</small></div>`;
            return;
        }
        const rate = Math.max(0, Math.min(150, parseFloat(rawRateText) || 0));
        const ins = parseMoneyInput(document.getElementById('pbo-insurance')?.value);
        const fee = parseMoneyInput(document.getElementById('pbo-fee')?.value);

        const sim = simulatePortfolioBuyout({
            selectedIds,
            newRate: rate,
            newRateType: rateType,
            newMonths: months,
            monthlyInsurance: ins,
            originationFee: fee
        });

        if (!sim.valid) {
            const escReason = window.escapeHtml || ((s) => String(s ?? ''));
            slot.innerHTML = `<div class="sim-empty-state"><small>${escReason(sim.reason)}</small></div>`;
            return;
        }

        let verdictTone = 'is-danger';
        let verdictTitle = 'No conviene financieramente';
        let verdictDesc = `Pagarías <b>${formatMoney(Math.abs(sim.totalCostSavings))}</b> adicionales frente a seguir con tus deudas actuales.`;

        if (sim.verdict === 'ideal') {
            verdictTone = 'is-good';
            verdictTitle = 'Compra de cartera favorable';
            verdictDesc = `Bajas tu cuota en <b>${formatMoney(sim.monthlyCashflowSavings)}/mes</b> y ahorras <b>${formatMoney(sim.totalCostSavings)}</b> en costo total.`;
        } else if (sim.verdict === 'cheaper_higher_quota') {
            verdictTone = 'is-good';
            verdictTitle = 'Ahorras intereses, con cuota más alta';
            verdictDesc = `Ahorras <b>${formatMoney(sim.totalCostSavings)}</b> en total al acortar plazo, pero tu cuota sube <b>${formatMoney(Math.abs(sim.monthlyCashflowSavings))}/mes</b>.`;
        } else if (sim.verdict === 'cashflow_only') {
            verdictTone = 'is-warn';
            verdictTitle = 'Alivia flujo mensual, pero cuesta más en total';
            verdictDesc = `Liberas <b>${formatMoney(sim.monthlyCashflowSavings)}/mes</b> en caja, pero al extender a ${sim.newMonths} meses pagarías <b>${formatMoney(Math.abs(sim.totalCostSavings))}</b> extra en intereses y seguros.`;
        }

        slot.innerHTML = `
            <div class="pe-callout ${verdictTone}">
                <div style="min-width:0; flex:1;">
                    <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:3px;">${verdictTitle}</strong>
                    <span style="font-size:0.7188rem; color:var(--text-muted); line-height:1.42;">${verdictDesc}</span>
                </div>
            </div>

            <div class="sim-compare-grid">
                <div class="sim-compare-col">
                    <span class="extra-sim-tag neutral">Actual (${sim.selectedCount} · ~${sim.currentMaxMonths}m)</span>
                    <small style="font-size:0.625rem; color:var(--text-muted); margin-top:5px;">Cuota combinada</small>
                    <strong class="privacy-sensitive" style="font-size:0.9062rem; color:var(--text-main);">${formatMoney(sim.currentMonthlyQuota)}</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">Tasa prom.: <b style="color:var(--text-main);">${String(sim.weightedCurrentEA).replace('.', ',')}% E.A.</b></small>
                    <div class="sim-compare-foot">
                        <span style="color:var(--text-muted); display:block;">Total futuro est.</span>
                        <strong class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(sim.currentTotalCost)}</strong>
                    </div>
                </div>

                <div class="sim-compare-col ${sim.totalCostSavings > 0 ? 'is-recommended' : ''}">
                    <span class="extra-sim-tag">Nueva oferta (${sim.newMonths}m)</span>
                    <small style="font-size:0.625rem; color:var(--text-muted); margin-top:5px;">Nueva cuota</small>
                    <strong class="${sim.monthlyCashflowSavings >= 0 ? 'positive' : 'negative'} privacy-sensitive" style="font-size:0.9062rem;">${formatMoney(sim.newMonthlyQuota)}</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted); margin-top:2px;">Tasa: <b style="color:var(--text-main);">${String(sim.newEA).replace('.', ',')}% E.A.</b></small>
                    <div class="sim-compare-foot">
                        <span style="color:var(--text-muted); display:block;">Total con seguros</span>
                        <strong class="${sim.totalCostSavings >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoney(sim.newTotalCost)}</strong>
                    </div>
                </div>
            </div>

            <button type="button" id="btn-pbo-create-debt" class="btn btn-primary" style="width:100%;">
                Crear crédito con esta compra (${formatCompact(sim.totalBalance)})
            </button>
        `;

        slot.querySelector('#btn-pbo-create-debt')?.addEventListener('click', () => {
            modalEl.classList.add('hidden');
            if (typeof openCreateDebtWithPreset === 'function') {
                openCreateDebtWithPreset({
                    name: 'Compra de Cartera',
                    principal: sim.totalBalance,
                    periods: sim.newMonths,
                    rate: rate,
                    rateType: rateType,
                    monthlyQuota: sim.newMonthlyQuota
                });
            }
        });
    };

    const debtsList = typeof getRefinanceEligibleDebts === 'function' ? getRefinanceEligibleDebts() : [];
    eligibleDebtsMap = new Map(debtsList.map(d => [String(d.id), d]));
    const listBox = document.getElementById('pbo-debts-checklist');
    if (listBox) {
        const esc = window.escapeHtml || ((s) => String(s ?? ''));
        const escA = window.escapeAttr || esc;
        if (debtsList.length === 0) {
            listBox.innerHTML = `<div class="sim-empty-state"><small>No tienes tarjetas ni préstamos con saldo pendiente para unificar.</small></div>`;
        } else {
            listBox.innerHTML = debtsList.map(d => `
                <label class="sim-check-row">
                    <input type="checkbox" class="pbo-debt-check" value="${escA(d.id)}" checked>
                    <div style="flex:1; min-width:0;">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(d.name)}</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">Cuota: ${formatCompact(d.currentQuota)}/m · ${d.eaRate > 0 ? `${String(d.eaRate).replace('.', ',')}% E.A.` : '0% tasa'}</small>
                    </div>
                    <strong class="negative privacy-sensitive" style="font-size:0.8125rem; white-space:nowrap;">${formatCompact(d.balance)}</strong>
                </label>
            `).join('');
            listBox.querySelectorAll('.pbo-debt-check').forEach(chk => chk.addEventListener('change', renderPortfolioBuyoutResults));
        }
    }

    const selectAllBtn = document.getElementById('btn-pbo-select-all');
    if (selectAllBtn) {
        selectAllBtn.textContent = debtsList.length > 0 ? 'Desmarcar' : 'Marcar todas';
        selectAllBtn.onclick = () => {
            const checks = Array.from(document.querySelectorAll('#pbo-debts-checklist .pbo-debt-check'));
            const allChecked = checks.every(c => c.checked);
            checks.forEach(c => { c.checked = !allChecked; });
            selectAllBtn.textContent = allChecked ? 'Marcar todas' : 'Desmarcar';
            renderPortfolioBuyoutResults();
        };
    }

    const monthsEl = modalEl.querySelector('#pbo-months');
    if (monthsEl) monthsEl.value = '24';
    modalEl._syncPboRateSeg?.('annual');
    ['#pbo-rate', '#pbo-insurance', '#pbo-fee'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.value = '';
    });
    modalEl.querySelector('details')?.removeAttribute('open');
    const pboScroll = modalEl.querySelector('#pbo-scroll-body');
    if (pboScroll) pboScroll.scrollTop = 0;

    const pboSeg = modalEl.querySelector('#pbo-rate-type-seg');
    if (pboSeg) {
        pboSeg.onclick = (ev) => {
            const btn = ev.target.closest('[data-pbo-rt]');
            if (!btn) return;
            modalEl._syncPboRateSeg?.(btn.getAttribute('data-pbo-rt'));
            renderPortfolioBuyoutResults();
        };
    }

    ['#pbo-months', '#pbo-rate-type', '#pbo-rate', '#pbo-insurance', '#pbo-fee'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) {
            el.oninput = (e) => {
                if (el.classList.contains('money-input')) applyLiveDecimalFormatting(e.target);
                renderPortfolioBuyoutResults();
            };
            el.onchange = renderPortfolioBuyoutResults;
        }
    });

    rememberSimOrigin(modalEl);
    hasUnsavedChanges = false;
    modalEl.classList.remove('hidden');
    renderPortfolioBuyoutResults();
};

const injectPortfolioBuyoutEntryPoints = () => {
    // 1. En el menú lateral > Asesores Inteligentes
    const compareBtn = document.getElementById('drawer-credit-compare');
    if (compareBtn && !document.getElementById('drawer-portfolio-buyout')) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'drawer-portfolio-buyout';
        btn.className = 'drawer-sub-item';
        btn.innerHTML = `
            <span class="drawer-icon-box" style="background:rgba(14, 165, 233, 0.14); color:#0ea5e9;">${renderIcon('repeat', 15)}</span>
            <span>Compra de Cartera</span>
        `;
        btn.addEventListener('click', () => {
            if (typeof closeSideDrawer === 'function') closeSideDrawer();
            if (typeof attemptCloseModals === 'function' && attemptCloseModals()) {
                window.openPortfolioBuyoutModal();
            }
        });
        compareBtn.insertAdjacentElement('afterend', btn);
    }

    // 2. Acceso rápido a ancho completo debajo de la tarjeta Hero de Deuda Vigente
    const plannerBtn = document.getElementById('open-debt-planner-btn');
    if (plannerBtn && !document.getElementById('open-portfolio-buyout-from-debts')) {
        const quickBtn = document.createElement('button');
        quickBtn.type = 'button';
        quickBtn.id = 'open-portfolio-buyout-from-debts';
        quickBtn.className = 'btn btn-secondary';
        quickBtn.style.cssText = 'width:100%; margin:0 0 12px 0; min-height:40px; padding:9px 14px; border-radius:14px; font-size:0.7812rem; font-weight:700; display:flex; align-items:center; justify-content:center; gap:7px;';
        quickBtn.innerHTML = `${renderIcon('repeat', 14)}<span>Simular Compra de Cartera</span>`;
        quickBtn.addEventListener('click', () => window.openPortfolioBuyoutModal());

        const summaryBox = plannerBtn.closest('.lumen-hero-card, .budget-summary-box, .reconcile-box, .glass-sub-box') || plannerBtn.parentElement;
        if (summaryBox && summaryBox !== plannerBtn) {
            summaryBox.insertAdjacentElement('afterend', quickBtn);
        } else {
            plannerBtn.insertAdjacentElement('afterend', quickBtn);
        }
    }
};

injectPortfolioBuyoutEntryPoints();
setTimeout(injectPortfolioBuyoutEntryPoints, 450);

// ==========================================
// MÓDULO 11: GENERADORES DE REPORTES EJECUTIVOS PDF
// ==========================================
const basePrintStyles = `
    @page { size: letter; margin: 10mm 12mm; }
    #print-report-container { padding: 10mm 12mm !important; box-sizing: border-box !important; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
    .print-header { border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 20px; }
    .print-header h1 { margin: 0; font-size: 18pt; font-weight: 800; color: #111; }
    .print-header p { margin: 5px 0 0 0; font-size: 10pt; color: #444; }
    .print-section { margin-bottom: 25px; }
    .print-section-title { font-size: 12pt; font-weight: 700; border-bottom: 1px solid #ccc; padding-bottom: 5px; margin-bottom: 10px; text-transform: uppercase; color: #333; break-after: avoid; page-break-after: avoid; }
    .print-table { width: 100%; border-collapse: collapse; font-size: 10pt; margin-bottom: 15px; }
    .print-table thead { display: table-header-group; }
    .print-table tr { break-inside: avoid; page-break-inside: avoid; }
    .print-table th { background: #f4f6f9; padding: 6px; text-align: left; border-bottom: 2px solid #ccc; font-weight: bold; color: #111; }
    .print-table td { padding: 6px; border-bottom: 1px solid #eee; color: #222; }
    .print-table tr:nth-child(even) { background-color: #fafafa; }
    .print-text-right { text-align: right !important; white-space: nowrap; }
    .print-positive { color: #059669 !important; font-weight: bold; }
    .print-negative { color: #dc2626 !important; font-weight: bold; }
    .print-footer { text-align:center; font-size:8pt; color:#888; margin-top:40px; border-top:1px solid #ddd; padding-top:10px; }
`;

let pdfPrivacyRestoreState = { active: false, safetyTimer: null };

const restorePrivacyAfterPrint = () => {
    if (!pdfPrivacyRestoreState.active) return;
    pdfPrivacyRestoreState.active = false;
    if (pdfPrivacyRestoreState.safetyTimer) {
        clearTimeout(pdfPrivacyRestoreState.safetyTimer);
        pdfPrivacyRestoreState.safetyTimer = null;
    }
    localStorage.setItem('myFinancesPrivacyMode', 'true');
    if (typeof isPrivacyMode !== 'undefined') isPrivacyMode = true;
};

const invokeSafeWindowPrint = () => {
    if (pdfPrivacyRestoreState.safetyTimer) {
        clearTimeout(pdfPrivacyRestoreState.safetyTimer);
        pdfPrivacyRestoreState.safetyTimer = null;
    }
    if (pdfPrivacyRestoreState.active) {
        window.addEventListener('afterprint', restorePrivacyAfterPrint, { once: true });
        // Respaldo para WebViews que no disparan afterprint
        pdfPrivacyRestoreState.safetyTimer = setTimeout(restorePrivacyAfterPrint, 3000);
    }
    setTimeout(() => window.print(), 120);
};

const preparePrivacyModeForPdf = () => {
    const wasPrivate = localStorage.getItem('myFinancesPrivacyMode') === 'true' || (typeof isPrivacyMode !== 'undefined' && isPrivacyMode === true);
    if (wasPrivate) {
        pdfPrivacyRestoreState.active = true;
        localStorage.setItem('myFinancesPrivacyMode', 'false');
        if (typeof isPrivacyMode !== 'undefined') isPrivacyMode = false;
        if (pdfPrivacyRestoreState.safetyTimer) clearTimeout(pdfPrivacyRestoreState.safetyTimer);
        pdfPrivacyRestoreState.safetyTimer = setTimeout(restorePrivacyAfterPrint, 1500);
    }
};

['btn-generate-pdf-report', 'btn-print-liquidation-report', 'btn-print-pdf-report'].forEach(btnId => {
    document.getElementById(btnId)?.addEventListener('click', preparePrivacyModeForPdf, true);
});

const triggerSafePdfPrint = (htmlContent) => {
    const rc = document.getElementById('print-report-container');
    if (!rc) return;
    rc.innerHTML = `<style>${basePrintStyles}</style>${htmlContent}`;
    invokeSafeWindowPrint();
};

document.getElementById('btn-generate-pdf-report')?.addEventListener('click', () => {
    const rc = document.getElementById('print-report-container');
    if (!rc) return;
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const monthId = getMonthId(viewDate), snap = computeBalancesUpTo(monthId), flow = getMonthlyFlow(monthId, false);
    const [pdfY, pdfM] = monthId.split('-').map(Number);
    const visFA = snap.visibleFixedAssetsTotal !== undefined ? snap.visibleFixedAssetsTotal : snap.fixedAssetsTotal;
    
    const expRows = [];
    let totalPtto = 0, totalReal = 0;
    (financeData.categories.expense || []).filter(c => !c.isArchived).forEach(cat => {
        const ptto = getCategoryLimitForMonth(cat, (pdfM || 1) - 1, pdfY || viewDate.getFullYear());
        let rawReal = 0, refOff = 0;
        financeData.transactions.forEach(t => {
            if (t.isDeleted || t.isTripIsolated || (t.isSharedTrip && t.paidBy === 'companion') || getTxMonthId(t) !== monthId || t.isAdjustment || !isTxClosed(t)) return;
            if (t.type === 'expense' && t.category === cat.name) rawReal = round2(rawReal + round2(t.amount));
            else if (t.type === 'income' && typeof isTxRefundAdjustment === 'function' && isTxRefundAdjustment(t) && t.refundCategory === cat.name) refOff = round2(refOff + round2(t.amount));
        });
        const real = Math.max(0, round2(rawReal - refOff));
        totalPtto = round2(totalPtto + ptto);
        totalReal = round2(totalReal + real);
        if (ptto > 0 || real > 0) {
            const v = calculateBudgetVariance('expense', real, ptto);
            const vHtml = ptto === 0 ? '-' : `<span class="${v.isFavorable ? 'print-positive' : 'print-negative'}">${String(v.pct).replace('.', ',')}%</span>`;
            expRows.push(`<tr><td>${esc(cleanCatName(cat.name))}</td><td class="print-text-right">${formatMoney(ptto)}</td><td class="print-text-right">${formatMoney(real)}</td><td class="print-text-right">${vHtml}</td></tr>`);
        }
    });

    let txHtml = '';
    const txs = financeData.transactions.filter(t => !t.isDeleted && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === monthId && isTxClosed(t)).sort((a, b) => b.id - a.id);
    txs.forEach(t => {
        const effD = typeof getTxEffectiveDateObj === 'function' ? getTxEffectiveDateObj(t, currentDate) : new Date(t.id);
        const dStr = effD.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit' });
        const isCreditSale = typeof isCreditSaleTx === 'function' && isCreditSaleTx(t);
        const isRealizedCollection = t.type === 'transfer' && String(t.account || '').startsWith('CxC_') && round2(t.realizedIncomeAmt || 0) > 0;
        const typeStr = isCreditSale
            ? 'Venta al cobro'
            : (t.isCxcWriteOff
                ? 'Condonación'
                : (isRealizedCollection
                    ? 'Cobro (Ingreso)'
                    : (t.type === 'income' ? 'Ingreso' : (t.type === 'expense' ? 'Gasto' : 'Transferencia'))));
        const color = isCreditSale || t.isCxcWriteOff
            ? ''
            : (isRealizedCollection || t.type === 'income' ? 'print-positive' : (t.type === 'expense' ? 'print-negative' : ''));
        const sign = isCreditSale || t.isCxcWriteOff
            ? ''
            : (isRealizedCollection || t.type === 'income' ? '+' : (t.type === 'expense' ? '-' : ''));
        const classLabel = t.type === 'transfer'
            ? `${stripLeadingEmoji(getAccountObj(t.account).name)} → ${stripLeadingEmoji(getAccountObj(t.toAccount).name)}${isRealizedCollection ? ` (${cleanCatName(t.realizedCategory || 'Ingreso')})` : ''}`
            : cleanCatName(t.category || stripLeadingEmoji(getAccountObj(t.account).name));
        txHtml += `<tr><td>${esc(dStr)}</td><td>${typeStr}</td><td>${esc(classLabel)}</td><td>${esc(stripLeadingEmoji(t.description))}</td><td class="print-text-right ${color}">${sign}${formatMoney(t.amount)}</td></tr>`;
    });

    const cxcBalanceRowHtml = snap.cxcTotal > 0
        ? `<tr><td style="padding-left:18px; color:#555;">• Incluye A Favor (Por Cobrar):</td><td class="print-text-right">${formatMoney(snap.cxcTotal)}</td></tr>`
        : '';

    rc.innerHTML = `<style>${basePrintStyles}</style>
        <div class="print-header">
            <h1>Extracto Financiero Mensual</h1>
            <p><strong>Titular:</strong> ${esc(authData ? authData.name : 'Usuario')} | <strong>Periodo:</strong> ${esc(formatMonthName(viewDate))} | <strong>Generado el:</strong> ${currentDate.toLocaleDateString('es-CO')} ${currentDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</p>
        </div>
        <div class="print-section"><div class="print-section-title">1. Resumen de Flujo de Caja</div>
            <table class="print-table">
                <tr><td>Total Ingresos Realizados:</td><td class="print-text-right print-positive">${formatMoney(flow.inc)}</td></tr>
                <tr><td>Total Egresos Realizados:</td><td class="print-text-right print-negative">-${formatMoney(flow.exp)}</td></tr>
                <tr><td><strong>Flujo Neto del Mes:</strong></td><td class="print-text-right ${flow.net >= 0 ? 'print-positive' : 'print-negative'}">${formatMoney(flow.net)}</td></tr>
            </table>
        </div>
        <div class="print-section"><div class="print-section-title">2. Hoja de Balance General (Acumulado)</div>
            <table class="print-table">
                <tr><td>Total Activos (Liquidez, Por Cobrar, Bolsillos, Fijos):</td><td class="print-text-right print-positive">${formatMoney(round2(snap.assetsTotal + visFA + snap.pocketsTotal + snap.cxcTotal))}</td></tr>
                ${cxcBalanceRowHtml}
                <tr><td>Total Pasivos (Deudas, Tarjetas):</td><td class="print-text-right print-negative">-${formatMoney(snap.liabilitiesTotal)}</td></tr>
                <tr style="background:#f4f6f9;"><td><strong>Patrimonio Neto Total:</strong></td><td class="print-text-right ${snap.netWorth >= 0 ? 'print-positive' : 'print-negative'}">${formatMoney(snap.netWorth)}</td></tr>
            </table>
        </div>
        <div class="print-section"><div class="print-section-title">3. Ejecución Presupuestal de Gastos</div>
            <table class="print-table">
                <thead><tr><th>Categoría</th><th class="print-text-right">Presupuestado</th><th class="print-text-right">Real Ejecutado</th><th class="print-text-right">Desviación</th></tr></thead>
                <tbody>${expRows.length > 0 ? expRows.join('') : '<tr><td colspan="4" style="text-align:center;">Sin ejecución</td></tr>'}</tbody>
                <tfoot><tr><th>TOTAL</th><th class="print-text-right">${formatMoney(totalPtto)}</th><th class="print-text-right print-negative">${formatMoney(totalReal)}</th><th></th></tr></tfoot>
            </table>
        </div>
        <div class="print-section"><div class="print-section-title">4. Bitácora de Movimientos</div>
            <table class="print-table">
                <thead><tr><th>Día</th><th>Tipo</th><th>Clasificación</th><th>Descripción</th><th class="print-text-right">Valor</th></tr></thead>
                <tbody>${txHtml.length > 0 ? txHtml : '<tr><td colspan="5" style="text-align:center;">Sin movimientos este mes</td></tr>'}</tbody>
            </table>
        </div>
        <div class="print-footer">Documento informativo generado localmente sin conexión a servidores. Lumen (Función IF) v2.3.0.</div>`;
    invokeSafeWindowPrint();
});

const getActiveReceivableAccountsForPdf = () => {
    return sortAlphabeticallyWithDefault(
        (financeData.customAccounts || []).filter(a => a && String(a.id).startsWith('CxC_') && round2(currentBalances[a.id] || 0) > 0)
    );
};

window.printReceivablesPdf = (selectedIds = null) => {
    const activeAll = getActiveReceivableAccountsForPdf();
    const idFilter = Array.isArray(selectedIds) && selectedIds.length > 0
        ? new Set(selectedIds.map(String))
        : null;
    const targets = idFilter
        ? activeAll.filter(a => idFilter.has(String(a.id)))
        : activeAll;

    if (targets.length === 0) {
        alert('No hay deudas a favor con saldo pendiente para generar el soporte PDF.');
        return;
    }

    preparePrivacyModeForPdf();

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const isSingle = targets.length === 1;
    const singleDebtorName = isSingle
        ? esc(stripLeadingEmoji(targets[0].name).replace(/^Me debe:\s*/i, '').trim())
        : '';
    const docTitle = isSingle ? 'ESTADO DE CUENTA POR COBRAR' : 'DEUDAS A FAVOR Y COBROS PENDIENTES';

    let html = `
        <div class="print-header" style="align-items:center;">
            <div style="display:flex; flex-direction:column; gap:6px;">
                <div style="display:inline-flex; align-items:center; gap:9px;">
                    <svg width="36" height="36" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" style="flex-shrink:0; display:block;" aria-hidden="true">
                        <defs>
                            <linearGradient id="lumenPdfCxcGrad" gradientUnits="userSpaceOnUse" x1="28" y1="16" x2="82" y2="84">
                                <stop offset="0%" stop-color="#00C49F"/>
                                <stop offset="50%" stop-color="#0033AA"/>
                                <stop offset="100%" stop-color="#00C49F"/>
                            </linearGradient>
                        </defs>
                        <path d="M 48 74 L 48 24 A 10 10 0 0 0 28 24 L 28 54 A 12 12 0 0 0 40 66 L 76 66 A 10 10 0 0 1 76 86 L 60 86 A 12 12 0 0 1 48 74 Z" stroke="url(#lumenPdfCxcGrad)" stroke-width="10.5" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                    <strong style="font-family:'Montserrat',sans-serif; font-size:23pt; font-weight:800; letter-spacing:-0.9px; color:#0B0F19; line-height:1;">Lumen</strong>
                </div>
                <div style="font-family:'Montserrat',sans-serif; font-size:9.5pt; font-weight:800; letter-spacing:0.4px; color:#0f172a; text-transform:uppercase;">
                    ${docTitle} <small style="font-size:8.5pt; font-weight:600; color:#64748b; text-transform:none; letter-spacing:0;">• por Función IF</small>
                </div>
            </div>
            <div class="print-meta">
                <p><strong>Titular:</strong> ${esc(authData ? authData.name : 'Usuario')}</p>
                ${isSingle ? `<p><strong>Deudor:</strong> ${singleDebtorName}</p>` : `<p><strong>Deudores incluidos:</strong> ${targets.length}</p>`}
                <p><strong>Generado:</strong> ${currentDate.toLocaleDateString('es-CO')} a las ${currentDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</p>
            </div>
        </div>`;

    let totalSelected = 0;

    targets.forEach(acc => {
        const bal = round2(currentBalances[acc.id] || 0);
        if (bal <= 0) return;
        totalSelected = round2(totalSelected + bal);
        const nameClean = esc(stripLeadingEmoji(acc.name).replace(/^Me debe:\s*/i, '').trim());
        const cxcMeta = typeof getCxcAccountSummary === 'function' ? getCxcAccountSummary(acc.id, bal, currentDate) : null;
        const metaLineParts = [];
        if (cxcMeta?.originSubtitle) metaLineParts.push(esc(cxcMeta.originSubtitle));
        if (cxcMeta?.dueInfo?.hasDueDate) metaLineParts.push(esc(cxcMeta.dueInfo.label));
        const metaLineHtml = metaLineParts.length > 0
            ? `<p style="margin:-4px 0 8px 0; font-size:9pt; color:#555;">${metaLineParts.join(' • ')}</p>`
            : '';

        let txHtml = '';
        const accTxs = (financeData.transactions || [])
            .filter(t => !t.isDeleted && isTxClosed(t) && (t.account === acc.id || t.toAccount === acc.id))
            .sort((a, b) => b.id - a.id);

        accTxs.forEach(t => {
            const safeDate = esc((t.date || '').split(',')[0]);
            const safeDesc = esc(stripLeadingEmoji(t.description));
            const isCharge = (t.type === 'transfer' && t.toAccount === acc.id) || (t.type === 'income' && t.account === acc.id);
            const isPayment = (t.type === 'transfer' && t.account === acc.id) || (t.type === 'expense' && t.account === acc.id);
            if (isCharge) {
                let concept = 'Préstamo / Cargo por cobrar';
                if (typeof isBridgeCreditTx === 'function' && isBridgeCreditTx(t)) {
                    const srcLiab = getAccountObj(t.linkedLiabilityId || t.account);
                    const instCnt = Math.max(1, parseInt(t.installments, 10) || 1);
                    const qTag = instCnt > 1 ? ` • ${t.paidInstallments || 0}/${instCnt}c` : ' • 1c';
                    const wTag = t.cxcWaiveInterest ? ' • Solo capital' : '';
                    concept = `Cupo / Crédito: ${esc(stripLeadingEmoji(srcLiab.name))}${qTag}${wTag}`;
                } else if (typeof isCreditSaleTx === 'function' && isCreditSaleTx(t)) {
                    concept = `Venta / Servicio (${esc(cleanCatName(t.category || 'Otros Ingresos'))})`;
                }
                txHtml += `<tr><td>${safeDate}</td><td>${concept}</td><td>${safeDesc}</td><td class="print-text-right"><span class="print-negative">-${formatMoney(t.amount)}</span></td></tr>`;
            }
            if (isPayment) {
                const toObj = t.toAccount ? getAccountObj(t.toAccount) : null;
                const intAssumed = round2(t.thirdPartyInterestAssumed || 0);
                let concept = 'Abono recibido';
                if (t.isCxcWriteOff) {
                    concept = 'Saldo condonado / incobrable';
                } else if (toObj && isLiabilityCategory(toObj.category)) {
                    concept = `Pago directo a ${esc(stripLeadingEmoji(toObj.name))}${intAssumed > 0 ? ` (+${formatMoney(intAssumed)} interés)` : ''}`;
                } else if (round2(t.realizedIncomeAmt || 0) > 0) {
                    concept = `Abono recibido (Ingreso: ${formatMoney(t.realizedIncomeAmt)})`;
                } else if (intAssumed > 0) {
                    concept = `Abono + ${formatMoney(intAssumed)} interés cubierto`;
                }
                txHtml += `<tr><td>${safeDate}</td><td>${concept}</td><td>${safeDesc}</td><td class="print-text-right"><span class="${t.isCxcWriteOff ? '' : 'print-positive'}">${t.isCxcWriteOff ? '' : '+'}${formatMoney(t.amount)}</span></td></tr>`;
            }
        });

        html += `
        <div class="print-section"><div class="print-section-title">Detalle de Deudor: ${nameClean}</div>
            ${metaLineHtml}
            <table class="print-table">
                <thead><tr><th style="width:15%;">Fecha</th><th style="width:30%;">Concepto</th><th style="width:35%;">Descripción</th><th class="print-text-right" style="width:20%;">Valor</th></tr></thead>
                <tbody>${txHtml || '<tr><td colspan="4" style="text-align:center;">Sin movimientos detallados</td></tr>'}</tbody>
                <tfoot><tr><td colspan="3" style="font-weight:700; text-align:right;">SALDO PENDIENTE POR COBRAR:</td><td class="print-text-right"><span class="print-positive" style="font-size:11pt;">${formatMoney(bal)}</span></td></tr></tfoot>
            </table>
        </div>`;
    });

    if (targets.length > 1) {
        html += `
        <div class="print-section" style="margin-top:8px;">
            <table class="print-table">
                <tfoot>
                    <tr>
                        <td style="font-weight:800; text-align:right; font-size:10.5pt;">TOTAL SELECCIONADO POR COBRAR (${targets.length} DEUDORES):</td>
                        <td class="print-text-right" style="width:22%;"><span class="print-positive" style="font-size:12pt;">${formatMoney(totalSelected)}</span></td>
                    </tr>
                </tfoot>
            </table>
        </div>`;
    }

    html += `<div class="print-footer">Soporte de gastos compartidos y préstamos informales. Lumen (Función IF).</div>`;
    triggerSafePdfPrint(html);
};

window.openReceivablesPdfPickerModal = () => {
    const activeList = getActiveReceivableAccountsForPdf();
    if (activeList.length === 0) {
        alert('No tienes deudas a favor con saldo pendiente para generar soporte PDF.');
        return;
    }
    if (activeList.length === 1) {
        window.printReceivablesPdf([activeList[0].id]);
        return;
    }

    let modalEl = document.getElementById('cxc-pdf-picker-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'cxc-pdf-picker-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.style.cssText = 'z-index: 2660; align-items: flex-end; justify-content: center; padding: 0;';
        document.body.appendChild(modalEl);

        let backdropDown = false;
        modalEl.addEventListener('pointerdown', (e) => { backdropDown = (e.target === modalEl); });
        modalEl.addEventListener('click', (e) => {
            if (e.target === modalEl && backdropDown) {
                e.stopPropagation();
                modalEl.classList.add('hidden');
            }
            backdropDown = false;
        });
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;

    const rowsHtml = activeList.map((acc) => {
        const bal = round2(currentBalances[acc.id] || 0);
        const cleanDebtor = esc(stripLeadingEmoji(acc.name).replace(/^Me debe:\s*/i, '').trim());
        const safeId = escA(acc.id);
        const txCount = (financeData.transactions || []).filter(
            t => !t.isDeleted && isTxClosed(t) && (t.account === acc.id || t.toAccount === acc.id)
        ).length;

        return `
            <div class="cxc-pdf-pick-row" style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:11px 12px; border-radius:14px; background:var(--card-inner-bg); border:1px solid var(--border-color);">
                <label style="display:flex; align-items:center; gap:10px; min-width:0; flex:1; cursor:pointer; margin:0;">
                    <input type="checkbox" class="cxc-pdf-check" value="${safeId}" data-bal="${bal}" style="width:19px; height:19px; accent-color:var(--positive); cursor:pointer; flex-shrink:0; margin:0;">
                    <div style="min-width:0; flex:1;">
                        <strong style="display:block; font-size:0.8438rem; font-weight:800; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${cleanDebtor}</strong>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted); font-weight:600; margin-top:1px;">
                            <span class="positive privacy-sensitive" style="font-weight:800;">${formatMoney(bal)}</span> • ${txCount} mov${txCount === 1 ? '' : 's'}.
                        </small>
                    </div>
                </label>
                <button type="button" class="mini-action-btn" data-single-cxc-pdf="${safeId}" style="flex-shrink:0; padding:6px 10px; border-radius:10px; font-size:0.6875rem; font-weight:800; color:var(--positive); border:1px solid color-mix(in srgb, var(--positive) 35%, var(--border-color)); background:var(--positive-bg);">
                    Solo este
                </button>
            </div>
        `;
    }).join('');

    modalEl.innerHTML = `
        <div class="bento-picker-sheet" style="max-width:460px; max-height:85dvh;">
            <div class="bento-picker-handle"></div>
            <div class="bento-picker-header" style="padding-bottom:10px;">
                <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                    <span class="drawer-icon-box" style="width:36px; height:36px; border-radius:11px; background:var(--positive-bg); color:var(--positive); flex-shrink:0;">
                        ${renderIcon('receipt', 17)}
                    </span>
                    <div style="min-width:0;">
                        <h3 style="margin:0; font-size:max(16px, 1rem); font-weight:800; color:var(--text-main);">Soporte PDF por Cobrar</h3>
                        <small style="display:block; font-size:0.6875rem; color:var(--text-muted);">Elige a quién deseas generarle el estado de cuenta</small>
                    </div>
                </div>
                <button type="button" id="btn-close-cxc-pdf-picker" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
            </div>

            <div class="bento-picker-scroll" style="padding-top:12px; gap:10px;">
                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                    <small id="cxc-pdf-sel-summary" style="font-size:0.7188rem; font-weight:700; color:var(--text-muted);">Marca uno o varios deudores</small>
                    <button type="button" id="btn-toggle-all-cxc-pdf" class="mini-action-btn" style="padding:5px 10px; border-radius:99px; font-size:0.6875rem; font-weight:800; color:var(--accent);">Marcar todas</button>
                </div>

                <div style="display:flex; flex-direction:column; gap:8px;">
                    ${rowsHtml}
                </div>

                <div style="display:grid; grid-template-columns:1fr 1.45fr; gap:10px; margin-top:4px; padding-top:10px; border-top:1px solid var(--border-color);">
                    <button type="button" id="btn-cxc-pdf-all-direct" class="btn btn-secondary" style="padding:12px 10px; border-radius:13px; font-size:0.7812rem; font-weight:800;">
                        Todos (${activeList.length})
                    </button>
                    <button type="button" id="btn-cxc-pdf-confirm-sel" class="btn btn-primary" disabled style="padding:12px 12px; border-radius:13px; font-size:0.8125rem; font-weight:800; opacity:0.5;">
                        Selecciona un deudor
                    </button>
                </div>
            </div>
        </div>
    `;

    const checks = Array.from(modalEl.querySelectorAll('.cxc-pdf-check'));
    const toggleAllBtn = modalEl.querySelector('#btn-toggle-all-cxc-pdf');
    const confirmBtn = modalEl.querySelector('#btn-cxc-pdf-confirm-sel');
    const summaryEl = modalEl.querySelector('#cxc-pdf-sel-summary');

    const syncSelectionUI = () => {
        const chosen = checks.filter(c => c.checked);
        const count = chosen.length;
        const allChecked = count === checks.length && checks.length > 0;
        const sumBal = round2(chosen.reduce((s, c) => s + (parseFloat(c.getAttribute('data-bal')) || 0), 0));

        if (toggleAllBtn) toggleAllBtn.textContent = allChecked ? 'Desmarcar' : 'Marcar todas';
        if (summaryEl) {
            summaryEl.innerHTML = count > 0
                ? `${count} seleccionado${count === 1 ? '' : 's'} • <b class="positive privacy-sensitive">${formatMoney(sumBal)}</b>`
                : 'Marca uno o varios deudores';
        }
        if (confirmBtn) {
            confirmBtn.disabled = count === 0;
            confirmBtn.style.opacity = count === 0 ? '0.5' : '1';
            confirmBtn.textContent = count > 0 ? `Generar PDF (${count})` : 'Selecciona un deudor';
        }
    };

    checks.forEach(c => c.addEventListener('change', syncSelectionUI));

    toggleAllBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const shouldCheck = !checks.every(c => c.checked);
        checks.forEach(c => { c.checked = shouldCheck; });
        syncSelectionUI();
    });

    modalEl.querySelectorAll('[data-single-cxc-pdf]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const targetId = btn.getAttribute('data-single-cxc-pdf');
            modalEl.classList.add('hidden');
            if (targetId) window.printReceivablesPdf([targetId]);
        });
    });

    modalEl.querySelector('#btn-cxc-pdf-all-direct')?.addEventListener('click', (e) => {
        e.stopPropagation();
        modalEl.classList.add('hidden');
        window.printReceivablesPdf(activeList.map(a => a.id));
    });

    confirmBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const selectedIds = checks.filter(c => c.checked).map(c => c.value);
        if (selectedIds.length === 0) return;
        modalEl.classList.add('hidden');
        window.printReceivablesPdf(selectedIds);
    });

    modalEl.querySelector('#btn-close-cxc-pdf-picker')?.addEventListener('click', (e) => {
        e.stopPropagation();
        modalEl.classList.add('hidden');
    });

    syncSelectionUI();
    modalEl.classList.remove('hidden');
};

document.getElementById('btn-print-cxc-report')?.addEventListener('click', () => {
    window.openReceivablesPdfPickerModal();
});

document.getElementById('btn-print-liquidation-report')?.addEventListener('click', () => {
    const salaryStr = localStorage.getItem('myFinancesSalary');
    if (!salaryStr) return;
    const rawCfg = typeof safeJsonParse === 'function' ? safeJsonParse(salaryStr, null) : (() => { try { return JSON.parse(salaryStr); } catch { return null; } })();
    if (!rawCfg || typeof rawCfg !== 'object') return;
    const compDays = round2(rawCfg.vacDaysCompensated ?? rawCfg.vacDaysComp ?? 0);
    const config = {
        ...rawCfg,
        _combinedVacDays: true,
        vacDaysComp: compDays,
        vacDaysTaken: round2((rawCfg.vacDaysTaken || 0) + compDays)
    };
    const m = calculateLaborMetrics(config, currentDate);
    
    const html = `
        <div class="print-header">
            <div class="print-brand">
                <div class="print-brand-icon">
                    ${renderIcon('briefcase', 24)}
                </div>
                <div>
                    <h1>ANÁLISIS LABORAL Y LIQUIDACIÓN</h1>
                    <span>Función IF • Lumen</span>
                </div>
            </div>
            <div class="print-meta">
            <p><strong>Empleado:</strong> ${(window.escapeHtml || ((s) => String(s ?? '')))(authData ? authData.name : 'Usuario')}</p>
            <p><strong>Generado:</strong> ${currentDate.toLocaleDateString('es-CO')} a las ${currentDate.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</p>
            </div>
        </div>
        
        <div class="print-section"><div class="print-section-title">1. Resumen Salarial Mensual</div>
            <table class="print-table">
                <tr><td>${m.isIntegral ? 'Salario Integral (70% IBC / 30% Prestacional):' : 'Sueldo Básico:'}</td><td class="print-text-right">${formatMoney(m.basic)}</td></tr>
                <tr><td>Ingreso No Salarial / Bonos (Tope Ley 1393: ${m.params.nonSalaryCapPct}%):</td><td class="print-text-right">${formatMoney(m.nonSalary)}</td></tr>
                <tr><td>Auxilio de Transporte Efectivo (Legal):</td><td class="print-text-right">${formatMoney(m.effectiveTransport)}</td></tr>
                <tr><td>Deducciones de Ley (Salud, Pensión, FSP):</td><td class="print-text-right"><span class="print-negative">-${formatMoney(m.health + m.pension + m.fsp)}</span></td></tr>
                <tr><td>Retención en la Fuente (UVT ${m.params.year}):</td><td class="print-text-right"><span class="print-negative">-${formatMoney(m.ret)}</span></td></tr>
                <tr><td>Libranzas y Ahorros Descontados por Nómina:</td><td class="print-text-right"><span class="print-negative">-${formatMoney(round2((m.payrollDebtDeductions || 0) + (m.payrollSavingsDeductions || 0)))}</span></td></tr>
                <tr style="background:#f8fafc;"><td style="font-weight:800;">SALARIO NETO EFECTIVO (A Recibir):</td><td class="print-text-right"><span class="print-positive" style="font-size:12pt;">${formatMoney(m.net)}</span></td></tr>
            </table>
        </div>

        <div class="print-section"><div class="print-section-title">2. Proyección de Prestaciones Sociales (Proporcional a la fecha)</div>
            <table class="print-table">
                <thead><tr><th style="width:38%;">Concepto Legal</th><th style="width:25%;">Base de Cálculo</th><th style="width:20%;">Tiempo Causado</th><th class="print-text-right" style="width:17%;">Valor</th></tr></thead>
                <tbody>
                    <tr><td>Prima de Servicios (Semestre en curso)</td><td>${formatMoney(m.primaBase)}</td><td>${m.daysSemester} días</td><td class="print-text-right"><span class="print-positive">${formatMoney(m.liqPrima)}</span></td></tr>
                    <tr><td>Cesantías (Año en curso)</td><td>${formatMoney(m.cesantiasBase)}</td><td>${m.daysYear} días</td><td class="print-text-right"><span class="print-positive">${formatMoney(m.liqCesantias)}</span></td></tr>
                    <tr><td>Intereses de Cesantías (12% Anual)</td><td>${formatMoney(m.liqCesantias)} (Cesantías)</td><td>${m.daysYear} días</td><td class="print-text-right"><span class="print-positive">${formatMoney(m.liqIntereses)}</span></td></tr>
                    <tr><td>Vacaciones Pendientes (Causadas - Tomadas)</td><td>${formatMoney(m.basic)}</td><td>${m.vacDaysPending} días</td><td class="print-text-right"><span class="print-positive">${formatMoney(m.liqVacaciones)}</span></td></tr>
                </tbody>
                <tfoot><tr><td colspan="3" style="font-weight:700; text-align:right;">TOTAL LIQUIDACIÓN SIMULADA AL CORTE:</td><td class="print-text-right"><span class="print-positive" style="font-size:12pt;">${formatMoney(m.liqPrima + m.liqCesantias + m.liqIntereses + m.liqVacaciones)}</span></td></tr></tfoot>
            </table>
        </div>
        
        <div class="print-footer">Cálculos tributarios y laborales basados en parámetros de ${m.params.year} ingresados por el usuario. Son estimaciones referenciales de Lumen (Función IF).</div>`;
    
    triggerSafePdfPrint(html);
});

window.generateExecutivePdfReport = () => {
    const printBox = document.getElementById('print-report-container');
    if (!printBox) return;

    const viewMonthId = getMonthId(viewDate);
    const periodTitle = formatMonthName(viewDate);
    const snap = computeBalancesUpTo(viewMonthId);
    const flow = getMonthlyFlow(viewMonthId, false);
    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const userName = esc((authData && authData.name) ? authData.name : 'Usuario');
    const todayStr = new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });

    const monthTxs = financeData.transactions
        .filter(t => !t.isDeleted && !(t.isSharedTrip && t.paidBy === 'companion') && getTxMonthId(t) === viewMonthId && isTxClosed(t))
        .sort((a, b) => b.id - a.id);

    const regularAccountRows = financeData.customAccounts
        .filter(a => !a.id.startsWith('CxC_') && Math.abs(round2(snap.bals[a.id] || 0)) > 0)
        .map(a => {
            const bal = round2(snap.bals[a.id] || 0);
            const isLiab = isLiabilityCategory(a.category);
            const catLabel = a.category === 'credit_card' ? 'Tarjeta de Crédito' : (a.category === 'debt' ? 'Préstamo / Deuda' : 'Liquidez');
            return `<tr>
                <td>${esc(stripLeadingEmoji(a.name))}</td>
                <td>${catLabel}</td>
                <td class="print-text-right ${isLiab ? 'print-negative' : 'print-positive'}">${isLiab ? '-' : ''}${formatMoney(bal)}</td>
            </tr>`;
        }).join('');

    const cxcPdfRow = snap.cxcTotal > 0
        ? `<tr><td>A Favor (Por Cobrar)</td><td>Cartera por cobrar</td><td class="print-text-right print-positive">${formatMoney(snap.cxcTotal)}</td></tr>`
        : '';
    const accountsRows = regularAccountRows + cxcPdfRow;

    const txRows = monthTxs.length === 0
        ? `<tr><td colspan="5" class="print-text-center">Sin movimientos cerrados en este periodo.</td></tr>`
        : monthTxs.map(t => {
            const isCreditSale = typeof isCreditSaleTx === 'function' && isCreditSaleTx(t);
            const isRealizedCollection = t.type === 'transfer' && String(t.account || '').startsWith('CxC_') && round2(t.realizedIncomeAmt || 0) > 0;
            const sign = (isCreditSale || t.isCxcWriteOff) ? '' : ((t.type === 'income' || isRealizedCollection) ? '+' : (t.type === 'expense' ? '-' : ''));
            const cls = (isCreditSale || t.isCxcWriteOff) ? '' : ((t.type === 'income' || isRealizedCollection) ? 'print-positive' : (t.type === 'expense' ? 'print-negative' : ''));
            const tagsStr = Array.isArray(t.tags) && t.tags.length > 0 ? ` [${t.tags.map(tg => '#' + esc(tg)).join(' ')}]` : '';
            const catStr = esc(
                isCreditSale
                    ? `Venta al cobro (${cleanCatName(t.category || 'Otros Ingresos')})`
                    : (t.isCxcWriteOff
                        ? 'Condonación / Incobrable'
                        : (isRealizedCollection
                            ? `Cobro • ${cleanCatName(t.realizedCategory || 'Ingreso')}`
                            : (t.type === 'transfer' ? 'Transferencia' : cleanCatName(t.category || 'General'))))
            );
            const accStr = t.type === 'transfer'
                ? `${esc(stripLeadingEmoji(getAccountObj(t.account).name))} → ${esc(stripLeadingEmoji(getAccountObj(t.toAccount).name))}`
                : esc(stripLeadingEmoji(getAccountObj(t.account).name));
            return `<tr>
                <td>${esc(t.date || '')}</td>
                <td>${esc(stripLeadingEmoji(t.description))}${tagsStr}</td>
                <td>${catStr}</td>
                <td>${accStr}</td>
                <td class="print-text-right ${cls}">${sign}${formatMoney(t.amount)}</td>
            </tr>`;
        }).join('');

    printBox.innerHTML = `
        <style>${basePrintStyles}</style>
        <div class="print-header">
            <div class="print-brand">
                <div class="print-brand-icon">IF</div>
                <div>
                    <h1>Lumen</h1>
                    <span>Estado de Cuenta Mensual • Local-First</span>
                </div>
            </div>
            <div class="print-meta">
                <p>Titular: <strong>${userName}</strong></p>
                <p>Periodo: <strong style="text-transform:capitalize;">${esc(periodTitle)}</strong></p>
                <p>Generado: <strong>${esc(todayStr)}</strong></p>
            </div>
        </div>

        <div class="print-kpi-grid">
            <div class="print-kpi-box">
                <small>Ingresos del Mes</small>
                <strong class="print-positive">+${formatMoney(flow.inc)}</strong>
            </div>
            <div class="print-kpi-box">
                <small>Gastos del Mes</small>
                <strong class="print-negative">-${formatMoney(flow.exp)}</strong>
            </div>
            <div class="print-kpi-box">
                <small>Flujo Neto</small>
                <strong class="${flow.net >= 0 ? 'print-positive' : 'print-negative'}">${flow.net >= 0 ? '+' : ''}${formatMoney(flow.net)}</strong>
            </div>
            <div class="print-kpi-box">
                <small>Patrimonio Neto</small>
                <strong>${formatMoney(snap.netWorth)}</strong>
            </div>
        </div>

        <div class="print-section">
            <div class="print-section-title">Resumen de Cuentas y Obligaciones</div>
            <table class="print-table">
                <thead><tr><th>Cuenta / Producto</th><th>Tipo</th><th class="print-text-right">Saldo al Corte</th></tr></thead>
                <tbody>${accountsRows || '<tr><td colspan="3" class="print-text-center">Sin saldos registrados.</td></tr>'}</tbody>
            </table>
        </div>

        <div class="print-section">
            <div class="print-section-title">Detalle de Movimientos (${monthTxs.length})</div>
            <table class="print-table">
                <thead><tr><th>Fecha</th><th>Descripción</th><th>Categoría</th><th>Cuenta</th><th class="print-text-right">Monto</th></tr></thead>
                <tbody>${txRows}</tbody>
            </table>
        </div>

        <div class="print-footer">
            Documento informativo generado localmente sin conexión a servidores. Lumen (Función IF) v2.3.0.
        </div>
    `;

    invokeSafeWindowPrint();
};

document.getElementById('btn-print-pdf-report')?.addEventListener('click', () => {
    generateExecutivePdfReport();
});

// ==========================================
// MÓDULO 12: PROYECCIÓN DE EFECTIVO DÍA POR DÍA
// ==========================================
let cashProjectionHorizon = 'eom';

const ensureCashProjectionModal = () => {
    let modalEl = document.getElementById('cash-projection-modal');
    if (modalEl) return modalEl;

    modalEl = document.createElement('div');
    modalEl.id = 'cash-projection-modal';
    modalEl.className = 'modal hidden';
    modalEl.innerHTML = `
        <div class="modal-content cash-proj-modal-box">
            <div class="sim-sheet-head">
                <button type="button" id="back-cash-proj-btn" class="sim-back-btn" aria-label="Volver" title="Volver">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
                </button>
                <div class="sim-sheet-head-copy">
                    <h3>Proyección de Efectivo</h3>
                    <small>Anticipa cómo evolucionará tu liquidez</small>
                </div>
                <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
            </div>

            <div style="margin-bottom:10px; flex-shrink:0;">
                <div id="cash-proj-horizon-pills" class="filter-pills-row" style="margin-bottom:0;">
                    <button type="button" class="pill-btn active" data-proj-horizon="eom">Fin de mes</button>
                    <button type="button" class="pill-btn" data-proj-horizon="15d">15 días</button>
                    <button type="button" class="pill-btn" data-proj-horizon="30d">30 días</button>
                    <button type="button" class="pill-btn" data-proj-horizon="60d">60 días</button>
                </div>
                <select id="cash-proj-horizon-select" class="hidden" aria-hidden="true" tabindex="-1">
                    <option value="eom">Hasta fin de este mes</option>
                    <option value="15d">Próximos 15 días</option>
                    <option value="30d">Próximos 30 días</option>
                    <option value="60d">Próximos 60 días</option>
                </select>
            </div>

            <div class="cash-proj-hero">
                <div>
                    <span class="hero-kicker" style="margin:0 0 2px 0;">Efectivo proyectado</span>
                    <small id="cash-proj-range-label" style="font-size:0.6875rem; font-weight:600;"></small>
                </div>
                <strong id="cash-proj-final-val" class="privacy-sensitive" style="font-size:1.3125rem; font-weight:800; color:var(--hero-accent); font-variant-numeric:tabular-nums;">$ 0,00</strong>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-shrink:0; padding:0 4px;">
                <strong style="font-size:0.7812rem; color:var(--text-main);">Movimientos y saldo por fecha</strong>
                <small style="font-size:0.6562rem; color:var(--text-muted);">Toca un día para ver detalle</small>
            </div>

            <div id="cash-proj-timeline-body" class="cash-proj-timeline-wrap"></div>

            <div id="cash-proj-summary-box" class="cash-proj-summary"></div>
        </div>
    `;

    document.body.appendChild(modalEl);

    modalEl.addEventListener('click', (e) => {
        if (e.target === modalEl) modalEl.classList.add('hidden');
    });
    modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => {
        modalEl.classList.add('hidden');
    });
    modalEl.querySelector('#cash-proj-horizon-pills')?.addEventListener('click', (e) => {
        const pill = e.target.closest('[data-proj-horizon]');
        if (!pill) return;
        const val = pill.getAttribute('data-proj-horizon') || 'eom';
        cashProjectionHorizon = val;
        const selEl = modalEl.querySelector('#cash-proj-horizon-select');
        if (selEl) selEl.value = val;
        modalEl.querySelectorAll('#cash-proj-horizon-pills [data-proj-horizon]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-proj-horizon') === val);
        });
        renderCashProjectionView();
    });
    modalEl.querySelector('#cash-proj-horizon-select')?.addEventListener('change', (e) => {
        cashProjectionHorizon = e.target.value;
        modalEl.querySelectorAll('#cash-proj-horizon-pills [data-proj-horizon]').forEach((b) => {
            b.classList.toggle('active', b.getAttribute('data-proj-horizon') === cashProjectionHorizon);
        });
        renderCashProjectionView();
    });

    return modalEl;
};

const renderCashProjectionView = () => {
    const modalEl = ensureCashProjectionModal();
    const sel = modalEl.querySelector('#cash-proj-horizon-select');
    if (sel) sel.value = cashProjectionHorizon;

    const eomDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0);
    const eomOpt = sel?.querySelector('option[value="eom"]');
    if (eomOpt) {
        eomOpt.textContent = `Hasta ${eomDate.getDate()} ${getShortMonthLabel(eomDate).toLowerCase()}. (Fin de mes)`;
    }

    const data = computeCashProjectionData(cashProjectionHorizon);
    const fmtValHtml = (v) => formatMoneyHtml(v);
    const fmtDayShort = (d) => `${d.getDate()} ${getShortMonthLabel(d).toLowerCase()}.`;
    const fmtWeekday = (d) => {
        const w = d.toLocaleDateString('es-CO', { weekday: 'long' });
        return w.charAt(0).toUpperCase() + w.slice(1);
    };

    const finalEl = modalEl.querySelector('#cash-proj-final-val');
    if (finalEl) {
        finalEl.innerHTML = fmtValHtml(data.endBalance);
        finalEl.classList.add('privacy-sensitive');
        finalEl.style.color = data.endBalance >= 0 ? 'var(--hero-accent)' : 'var(--sem-danger)';
    }

    const rangeEl = modalEl.querySelector('#cash-proj-range-label');
    if (rangeEl) rangeEl.textContent = `${fmtDayShort(data.today)} – ${fmtDayShort(data.endDate)}`;

    const bodyEl = modalEl.querySelector('#cash-proj-timeline-body');
    if (bodyEl) {
        const dayParts = [`
            <div class="cash-proj-item" style="cursor:default;">
                <div class="cash-proj-left">
                    <div class="cash-proj-date-col">
                        <strong style="display:block; font-size:0.8125rem; color:var(--text-main);">Hoy</strong>
                        <small style="font-size:0.6562rem; color:var(--text-muted);">${fmtDayShort(data.today)}</small>
                    </div>
                    <div class="cash-proj-flows-col">
                        <span style="color:var(--text-muted); font-weight:600;">Efectivo disponible</span>
                    </div>
                </div>
                <div class="cash-proj-right">
                    <strong class="privacy-sensitive" style="font-size:0.875rem; color:${data.startBalance < 0 ? 'var(--sem-danger)' : 'var(--text-main)'};">${fmtValHtml(data.startBalance)}</strong>
                    <small style="font-size:0.625rem; color:var(--text-muted);">Saldo inicial</small>
                </div>
            </div>
        `];

        if (data.sortedDays.length === 0) {
            dayParts.push(`<div class="extra-widget-empty" style="padding:28px 12px;">No hay ingresos ni pagos programados en este rango de fechas.</div>`);
        } else {
            const escProj = window.escapeHtml || ((s) => String(s ?? ''));
            data.sortedDays.forEach((day, idx) => {
                const incItems = day.items.filter(i => i.type === 'income');
                const expItems = day.items.filter(i => i.type === 'expense');
                const isLowest = day.dateStr === data.lowestDateStr && data.lowestBalance < data.startBalance;
                const balColor = day.endBalance < 0 ? 'var(--sem-danger)' : (isLowest ? 'var(--sem-alert)' : 'var(--text-main)');

                const flowsHtml = [
                    ...incItems.map(i => `<span class="positive privacy-sensitive">+ ${fmtValHtml(i.amount)}</span>`),
                    ...expItems.map(i => `<span class="negative privacy-sensitive">− ${fmtValHtml(i.amount)}</span>`)
                ].join('');

                const detailId = `cash-proj-det-${idx}`;
                const detailsRows = day.items.map(i => `
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                        <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">• ${escProj(i.label)}</span>
                        <b class="${i.type === 'income' ? 'positive' : 'negative'} privacy-sensitive" style="flex-shrink:0;">${i.type === 'income' ? '+' : '−'}${fmtValHtml(i.amount)}</b>
                    </div>
                `).join('');

                dayParts.push(`
                    <div style="border-bottom:1px solid var(--border-color);">
                        <div class="cash-proj-item ${isLowest ? 'is-lowest' : ''}" style="border-bottom:none; cursor:pointer;" data-cash-proj-toggle="${detailId}">
                            <div class="cash-proj-left">
                                <div class="cash-proj-date-col">
                                    <strong style="display:block; font-size:0.8125rem; color:var(--text-main);">${fmtDayShort(day.dateObj)}</strong>
                                    <small style="font-size:0.6562rem; color:var(--text-muted);">${fmtWeekday(day.dateObj)}</small>
                                </div>
                                <div class="cash-proj-flows-col">${flowsHtml}</div>
                            </div>
                            <div class="cash-proj-right">
                                <strong class="privacy-sensitive" style="font-size:0.875rem; color:${balColor};">${fmtValHtml(day.endBalance)}</strong>
                                ${isLowest
                                    ? `<span class="widget-badge ${day.endBalance < 0 ? 'danger' : 'warn'}" style="font-size:0.5625rem; padding:1px 6px;">Punto bajo</span>`
                                    : `<small style="font-size:0.625rem; color:var(--text-muted);">Saldo</small>`}
                            </div>
                        </div>
                        <div id="${detailId}" class="cash-proj-day-details hidden" style="margin:0 6px 10px 6px;">${detailsRows}</div>
                    </div>
                `);
            });
        }
        bodyEl.innerHTML = dayParts.join('');
        bodyEl.onclick = (ev) => {
            const row = ev.target.closest('[data-cash-proj-toggle]');
            if (row) document.getElementById(row.getAttribute('data-cash-proj-toggle'))?.classList.toggle('hidden');
        };
    }

    const summaryEl = modalEl.querySelector('#cash-proj-summary-box');
    if (summaryEl) {
        const isNegLow = data.lowestBalance < 0;
        const lowColor = isNegLow ? 'var(--sem-danger)' : 'var(--accent)';
        const [ly, lm, ld] = data.lowestDateStr.split('-').map(Number);
        const lowDateObj = new Date(ly, lm - 1, ld);
        const lowDateLabel = fmtDayShort(lowDateObj);

        summaryEl.innerHTML = `
            <div class="cash-proj-kpi-pair">
                <div class="cash-proj-kpi-card">
                    <small style="display:block; font-size:0.6562rem; color:var(--text-muted); font-weight:700;">Por recibir</small>
                    <strong class="positive privacy-sensitive" style="font-size:0.875rem;">${fmtValHtml(data.totalIn)}</strong>
                </div>
                <div class="cash-proj-kpi-card">
                    <small style="display:block; font-size:0.6562rem; color:var(--text-muted); font-weight:700;">Por pagar</small>
                    <strong class="negative privacy-sensitive" style="font-size:0.875rem;">${fmtValHtml(data.totalOut)}</strong>
                </div>
            </div>
            <div class="cash-proj-lowest-bar ${isNegLow ? 'is-negative' : ''}">
                <div>
                    <strong style="display:block; color:var(--text-main); font-size:0.75rem;">Punto más bajo</strong>
                    <small style="font-size:0.6562rem; color:var(--text-muted);">El ${lowDateLabel}${isNegLow ? ' · Déficit de caja' : ''}</small>
                </div>
                <strong class="privacy-sensitive" style="font-size:0.9375rem; color:${lowColor};">${fmtValHtml(data.lowestBalance)}</strong>
            </div>
        `;
    }
};

window.openCashProjectionModal = () => {
    const modalEl = ensureCashProjectionModal();
    renderCashProjectionView();
    modalEl.classList.remove('hidden');
};


// ==========================================
// MÓDULO 14: ASESORES INTELIGENTES Y SIMULADORES DE CRÉDITO
// ==========================================
const setupSmartAdvisorsDrawer = () => {
    if (document.getElementById('drawer-advisors-group')) return;
    const anchorGroup = document.getElementById('drawer-savings-group') || document.getElementById('drawer-pockets');
    if (!anchorGroup || !anchorGroup.parentNode) return;

    const groupDiv = document.createElement('div');
    groupDiv.id = 'drawer-advisors-group';
    groupDiv.className = 'drawer-accordion-group';

    const templateTrigger = document.querySelector('#side-drawer .drawer-accordion-trigger');
    let triggerBtn;

    if (templateTrigger) {
        triggerBtn = templateTrigger.cloneNode(true);
        ['id', 'data-orig-label', 'data-direct-target-id', 'data-min-mode', 'data-max-mode', 'aria-expanded'].forEach((attr) => {
            triggerBtn.removeAttribute(attr);
        });
        triggerBtn.dataset.origLabel = 'Asesores Inteligentes';
        triggerBtn.setAttribute('data-target', 'drawer-advisors-sublist');
        const iconBox = triggerBtn.querySelector('.drawer-icon-box');
        if (iconBox) {
            iconBox.style.background = 'color-mix(in srgb, var(--accent) 15%, transparent)';
            iconBox.style.color = 'var(--accent)';
            iconBox.innerHTML = renderIcon('calculator', 17);
        }
        triggerBtn.querySelectorAll('span, div').forEach(el => {
            if (!el.classList.contains('drawer-icon-box') && !el.classList.contains('drawer-chevron') && el.children.length === 0 && el.textContent.trim()) {
                el.textContent = 'Asesores Inteligentes';
            }
        });
        const chev = triggerBtn.querySelector('.drawer-chevron');
        if (chev) chev.style.transform = 'rotate(-90deg)';
    } else {
        triggerBtn = document.createElement('button');
        triggerBtn.type = 'button';
        triggerBtn.className = 'drawer-item drawer-accordion-trigger';
        triggerBtn.setAttribute('data-target', 'drawer-advisors-sublist');
        triggerBtn.innerHTML = `
            <span style="display:inline-flex; align-items:center; gap:12px;">
                <span class="drawer-icon-box" style="background:color-mix(in srgb, var(--accent) 15%, transparent); color:var(--accent);">${renderIcon('calculator', 17)}</span>
                <span>Asesores Inteligentes</span>
            </span>
            <span class="drawer-chevron" style="font-size:0.6875rem; color:var(--text-muted); transition:transform 0.2s; transform:rotate(-90deg);">▼</span>
        `;
    }

    const subList = document.createElement('div');
    subList.id = 'drawer-advisors-sublist';
    subList.className = 'drawer-accordion-content hidden';
    subList.innerHTML = `
        <button type="button" id="drawer-card-advisor" class="drawer-sub-item">
            <span class="drawer-icon-box" style="background:rgba(59, 130, 246, 0.14); color:#3b82f6;">${renderIcon('card', 15)}</span>
            <span>¿Con qué tarjeta pago?</span>
        </button>
        <button type="button" id="drawer-smart-purchase" class="drawer-sub-item">
            <span class="drawer-icon-box" style="background:rgba(16, 185, 129, 0.14); color:var(--positive);">${renderIcon('shield', 15)}</span>
            <span>Compra Inteligente</span>
        </button>
        <button type="button" id="drawer-credit-sim" class="drawer-sub-item">
            <span class="drawer-icon-box" style="background:rgba(239, 68, 68, 0.14); color:var(--negative);">${renderIcon('scale', 15)}</span>
            <span>Simulador de Crédito</span>
        </button>
        <button type="button" id="drawer-credit-compare" class="drawer-sub-item">
            <span class="drawer-icon-box" style="background:rgba(139, 92, 246, 0.14); color:#8b5cf6;">${renderIcon('arrow-up-right', 15)}</span>
            <span>Banco A vs. Banco B</span>
        </button>
        <button type="button" id="drawer-savings-calc" class="drawer-sub-item">
            <span class="drawer-icon-box" style="background:rgba(16, 185, 129, 0.14); color:var(--positive);">${renderIcon('trending-up', 15)}</span>
            <span>Calculadora de Ahorro</span>
        </button>
        <button type="button" id="drawer-gmf-calc" class="drawer-sub-item">
            <span class="drawer-icon-box" style="background:rgba(245, 158, 11, 0.14); color:#d97706;">${renderIcon('coins', 15)}</span>
            <span>Calculadora del 4×1000</span>
        </button>
        <button type="button" id="drawer-month-recap" class="drawer-sub-item">
            <span class="drawer-icon-box" style="background:rgba(245, 158, 11, 0.14); color:#d97706;">${renderIcon('award', 15)}</span>
            <span>Resumen del Mes</span>
        </button>
    `;

    groupDiv.appendChild(triggerBtn);
    groupDiv.appendChild(subList);
    anchorGroup.insertAdjacentElement('afterend', groupDiv);
};

// Navegación "<" compartida para los 5 Asesores Inteligentes y Simuladores
let _lumenLastSimOrigin = null;
if (!window._lumenSimOriginTrackerInit) {
    window._lumenSimOriginTrackerInit = true;
    document.addEventListener('click', (ev) => {
        const t = ev.target;
        if (!t || typeof t.closest !== 'function') return;
        if (t.closest('#side-drawer')) {
            const drawer = document.getElementById('side-drawer');
            if (drawer && !drawer.classList.contains('closed')) {
                _lumenLastSimOrigin = { type: 'drawer', at: Date.now() };
            }
            return;
        }
        const ownerModal = t.closest('.modal');
        if (ownerModal && !ownerModal.classList.contains('hidden')) {
            const simIds = new Set(['card-advisor-modal', 'smart-purchase-modal', 'credit-simulator-modal', 'credit-compare-modal', 'portfolio-buyout-modal']);
            if (ownerModal.id && !simIds.has(ownerModal.id)) {
                _lumenLastSimOrigin = { type: 'modal', id: ownerModal.id, at: Date.now() };
            }
        }
    }, true);
}

const SIM_BACK_BTN_HTML = `<button type="button" class="sim-back-btn" aria-label="Volver" title="Volver"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>`;

function rememberSimOrigin(modalEl) {
    if (!modalEl) return;
    if (_lumenLastSimOrigin && (Date.now() - _lumenLastSimOrigin.at) < 900) {
        modalEl._simReturnOrigin = { ..._lumenLastSimOrigin };
    } else {
        modalEl._simReturnOrigin = null;
    }
}

function handleSimBack(modalEl) {
    if (!modalEl) return;
    hasUnsavedChanges = false;
    modalEl.classList.add('hidden');
    const origin = modalEl._simReturnOrigin;
    if (origin?.type === 'drawer' && typeof openSideDrawer === 'function') {
        openSideDrawer();
    } else if (origin?.type === 'modal' && origin.id) {
        document.getElementById(origin.id)?.classList.remove('hidden');
    }
}

window.openCardAdvisorModal = () => {
    let modalEl = document.getElementById('card-advisor-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'card-advisor-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    ${SIM_BACK_BTN_HTML}
                    <div class="sim-sheet-head-copy">
                        <h3>¿Con qué tarjeta pago hoy?</h3>
                        <small>Compara días de gracia, cupo y exoneración de manejo</small>
                    </div>
                    <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>
                <div class="sim-sheet-body">
                    <div class="sim-controls-block">
                        <div class="form-group">
                            <label for="card-adv-amount">Monto de la compra ($, opcional)</label>
                            <input type="text" id="card-adv-amount" class="money-input sim-money-input" inputmode="decimal" placeholder="Ej. 250.000">
                        </div>
                        <div class="form-group">
                            <label>Número de cuotas</label>
                            <div id="card-adv-inst-chips" class="sim-chips-strip" role="radiogroup" aria-label="Número de cuotas">
                                <button type="button" class="sim-chip active" data-adv-inst="1">1 cuota</button>
                                <button type="button" class="sim-chip" data-adv-inst="2">2</button>
                                <button type="button" class="sim-chip" data-adv-inst="3">3</button>
                                <button type="button" class="sim-chip" data-adv-inst="6">6</button>
                                <button type="button" class="sim-chip" data-adv-inst="12">12</button>
                                <button type="button" class="sim-chip" data-adv-inst="24">24</button>
                            </div>
                            <select id="card-adv-installments" class="hidden" aria-hidden="true" tabindex="-1">
                                <option value="1" selected>1 cuota (Contado)</option>
                                <option value="2">2 cuotas</option>
                                <option value="3">3 cuotas</option>
                                <option value="6">6 cuotas</option>
                                <option value="12">12 cuotas</option>
                                <option value="24">24 cuotas</option>
                            </select>
                        </div>
                    </div>
                    <div id="card-adv-results-list" class="sim-card-list"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);
        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.add('hidden'); });
        modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.querySelector('.sim-back-btn')?.addEventListener('click', (e) => { e.stopPropagation(); handleSimBack(modalEl); });
        modalEl.querySelector('#card-adv-amount')?.addEventListener('input', renderCardAdvisorResults);
        modalEl.querySelector('#card-adv-installments')?.addEventListener('change', renderCardAdvisorResults);
        modalEl.querySelector('#card-adv-inst-chips')?.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-adv-inst]');
            if (!chip) return;
            const val = chip.getAttribute('data-adv-inst') || '1';
            const sel = document.getElementById('card-adv-installments');
            if (sel) sel.value = val;
            modalEl.querySelectorAll('#card-adv-inst-chips .sim-chip').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-adv-inst') === val);
            });
            renderCardAdvisorResults();
        });
    }
    const selVal = String(document.getElementById('card-adv-installments')?.value || '1');
    modalEl.querySelectorAll('#card-adv-inst-chips .sim-chip').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-adv-inst') === selVal);
    });
    rememberSimOrigin(modalEl);
    renderCardAdvisorResults();
    modalEl.classList.remove('hidden');
};

const renderCardAdvisorResults = () => {
    const listEl = document.getElementById('card-adv-results-list');
    if (!listEl) return;

    const amt = parseMoneyInput(document.getElementById('card-adv-amount')?.value);
    const inst = parseInt(document.getElementById('card-adv-installments')?.value, 10) || 1;
    const { cards } = evaluateBestCreditCardForPurchase(amt, inst, currentDate);

    if (cards.length === 0) {
        listEl.innerHTML = `
            <div class="sim-empty-state">
                <span class="sim-empty-icon">${renderIcon('card', 18)}</span>
                <strong>Sin tarjetas registradas</strong>
                <small>Agrega tus tarjetas de crédito para comparar días de gracia, cupo y cuota de manejo.</small>
            </div>
        `;
        return;
    }

    const esc = window.escapeHtml || ((s) => String(s ?? ''));
    const escA = window.escapeAttr || esc;
    const allCustomAccs = financeData.customAccounts || [];

    const bestStarSvg = '<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';

    listEl.innerHTML = cards.map((c, idx) => {
        const isBest = idx === 0 && c.hasEnoughCredit;
        const badgeHtml = !c.hasEnoughCredit
            ? `<span class="widget-badge danger" style="font-size:0.5938rem; flex-shrink:0;">Cupo insuficiente</span>`
            : (isBest
                ? `<span class="widget-badge good" style="font-size:0.5938rem; flex-shrink:0; display:inline-flex; align-items:center; gap:4px;">${bestStarSvg}<span>Mejor opción hoy</span></span>`
                : `<span class="widget-badge neutral" style="font-size:0.5938rem; flex-shrink:0;">#${idx + 1}</span>`);

        const cardObj = allCustomAccs.find(a => String(a.id) === String(c.id));
        const tokens = window.LumenTheme?.resolveEntityTokens
            ? window.LumenTheme.resolveEntityTokens(cardObj, c.id || c.name)
            : { solid: 'var(--accent)' };

        const hasZeroInterest = inst === 1 || (c.reasons || []).some(r => /sin interés|0%/i.test(r));
        const graceLabel = hasZeroInterest ? 'Plazo sin interés' : 'Primer pago';

        const cleanReasons = (c.reasons || []).map(r => {
            const match = r.match(/^\d+\s*días hasta el pago\s*\(([^)]+)\)/i);
            if (match) {
                const cutoffText = match[1].trim();
                return cutoffText.charAt(0).toUpperCase() + cutoffText.slice(1);
            }
            return r;
        }).filter(Boolean);

        const wrapCls = isBest
            ? 'sim-card-winner'
            : `sim-card-row${!c.hasEnoughCredit ? ' is-disabled' : ''}`;
        const ctaCls = isBest ? 'btn btn-primary' : 'btn btn-secondary';

        return `
            <article class="${wrapCls}">
                <div class="sim-card-head">
                    <strong class="sim-card-name">
                        <span class="accounts-legend-dot" style="width:9px; height:9px; background-color:${escA(tokens.solid)};"></span>
                        <span>${esc(c.name)}</span>
                    </strong>
                    ${badgeHtml}
                </div>
                <div class="sim-card-metrics">
                    <div class="sim-card-metric">
                        <small>${graceLabel}</small>
                        <strong style="color:var(--accent-text, var(--accent));">${c.daysToPayment} días <span style="font-weight:600; color:var(--text-muted); font-size:0.7188rem;">· ${esc(c.payDateStr)}</span></strong>
                    </div>
                    <div class="sim-card-metric is-right">
                        <small>Disponible</small>
                        <strong class="${c.hasEnoughCredit ? 'positive' : 'negative'} privacy-sensitive">${formatCompact(c.available)}</strong>
                    </div>
                </div>
                ${cleanReasons.length > 0 ? `
                    <div class="sim-card-reasons">
                        ${cleanReasons.map(r => `<span${/\$/.test(r) ? ' class="privacy-sensitive"' : ''}>${esc(r)}</span>`).join('')}
                    </div>
                ` : ''}
                ${c.hasEnoughCredit ? `
                    <button type="button" class="${ctaCls}" data-adv-use-card="${escA(c.id)}" style="width:100%; min-height:40px; padding:8px 12px; font-size:0.7812rem;">
                        Registrar gasto con ${esc(c.name)}
                    </button>
                ` : ''}
            </article>
        `;
    }).join('');

    listEl.onclick = (ev) => {
        const btn = ev.target.closest('[data-adv-use-card]');
        if (!btn) return;
        const chosenCardId = btn.getAttribute('data-adv-use-card');
        document.getElementById('card-advisor-modal')?.classList.add('hidden');
        openOmniModal({ type: 'expense', account: chosenCardId, amount: amt > 0 ? amt : '', installments: inst });
    };
};

window.openSmartPurchaseModal = () => {
    let modalEl = document.getElementById('smart-purchase-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'smart-purchase-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    ${SIM_BACK_BTN_HTML}
                    <div class="sim-sheet-head-copy">
                        <h3>Compra Inteligente</h3>
                        <small>Evalúa horas de trabajo, caja e intereses antes de comprar</small>
                    </div>
                    <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>

                <div class="sim-sheet-body">
                    <div class="sim-controls-block">
                        <div class="form-group">
                            <label for="sp-sim-amount">¿Cuánto cuesta lo que quieres comprar? ($)</label>
                            <input type="text" id="sp-sim-amount" class="money-input sim-money-input" inputmode="decimal" placeholder="Ej. 450.000">
                        </div>

                        <div class="form-group">
                            <label>Medio de pago</label>
                            <div id="sp-sim-method-chips" class="sim-chips-strip" role="radiogroup" aria-label="Medio de pago"></div>
                            <select id="sp-sim-method" class="hidden" aria-hidden="true" tabindex="-1"></select>
                        </div>

                        <div class="form-group hidden" id="sp-sim-inst-group">
                            <label>Cuotas</label>
                            <div id="sp-sim-inst-chips" class="sim-chips-strip" role="radiogroup" aria-label="Número de cuotas">
                                <button type="button" class="sim-chip active" data-sp-inst="1">1 cuota</button>
                                <button type="button" class="sim-chip" data-sp-inst="2">2</button>
                                <button type="button" class="sim-chip" data-sp-inst="3">3</button>
                                <button type="button" class="sim-chip" data-sp-inst="6">6</button>
                                <button type="button" class="sim-chip" data-sp-inst="12">12</button>
                                <button type="button" class="sim-chip" data-sp-inst="24">24</button>
                                <button type="button" class="sim-chip" data-sp-inst="36">36</button>
                            </div>
                            <select id="sp-sim-installments" class="hidden" aria-hidden="true" tabindex="-1">
                                <option value="1" selected>1 cuota</option>
                                <option value="2">2 cuotas</option>
                                <option value="3">3 cuotas</option>
                                <option value="6">6 cuotas</option>
                                <option value="12">12 cuotas</option>
                                <option value="24">24 cuotas</option>
                                <option value="36">36 cuotas</option>
                            </select>
                        </div>
                    </div>

                    <div id="sp-sim-results-box" style="display:flex; flex-direction:column; gap:12px;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);
        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.add('hidden'); });
        modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.querySelector('.sim-back-btn')?.addEventListener('click', (e) => { e.stopPropagation(); handleSimBack(modalEl); });
        modalEl.querySelector('#sp-sim-amount')?.addEventListener('input', renderSmartPurchaseResults);
        modalEl.querySelector('#sp-sim-method')?.addEventListener('change', renderSmartPurchaseResults);
        modalEl.querySelector('#sp-sim-installments')?.addEventListener('change', renderSmartPurchaseResults);

        modalEl.querySelector('#sp-sim-method-chips')?.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-sp-method]');
            if (!chip) return;
            const val = chip.getAttribute('data-sp-method') || 'cash';
            const sel = document.getElementById('sp-sim-method');
            if (sel) sel.value = val;
            modalEl.querySelectorAll('#sp-sim-method-chips .sim-chip').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-sp-method') === val);
            });
            renderSmartPurchaseResults();
        });

        modalEl.querySelector('#sp-sim-inst-chips')?.addEventListener('click', (e) => {
            const chip = e.target.closest('[data-sp-inst]');
            if (!chip) return;
            const val = chip.getAttribute('data-sp-inst') || '1';
            const sel = document.getElementById('sp-sim-installments');
            if (sel) sel.value = val;
            modalEl.querySelectorAll('#sp-sim-inst-chips .sim-chip').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-sp-inst') === val);
            });
            renderSmartPurchaseResults();
        });
    }

    const methodSel = modalEl.querySelector('#sp-sim-method');
    const methodChips = modalEl.querySelector('#sp-sim-method-chips');
    if (methodSel) {
        const prevMethod = methodSel.value || 'cash';
        const escSpM = window.escapeHtml || ((s) => String(s ?? ''));
        const escSpMA = window.escapeAttr || escSpM;
        const cards = sortAlphabeticallyWithDefault(financeData.customAccounts.filter(a => a.category === 'credit_card'));
        const opts = [
            { value: 'cash', label: 'Efectivo / Débito' },
            ...cards.map(c => ({ value: `card::${c.id}`, label: stripLeadingEmoji(c.name) }))
        ];
        methodSel.innerHTML = opts.map(o => `<option value="${escSpMA(o.value)}">${escSpM(o.label)}</option>`).join('');
        const nextMethod = opts.some(o => o.value === prevMethod) ? prevMethod : 'cash';
        methodSel.value = nextMethod;

        if (methodChips) {
            methodChips.innerHTML = opts.map(o => `
                <button type="button" class="sim-chip${o.value === nextMethod ? ' active' : ''}" data-sp-method="${escSpMA(o.value)}">${escSpM(o.label)}</button>
            `).join('');
        }
    }

    const curInst = String(modalEl.querySelector('#sp-sim-installments')?.value || '1');
    modalEl.querySelectorAll('#sp-sim-inst-chips .sim-chip').forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-sp-inst') === curInst);
    });

    rememberSimOrigin(modalEl);
    renderSmartPurchaseResults();
    modalEl.classList.remove('hidden');
};

const renderSmartPurchaseResults = () => {
    const box = document.getElementById('sp-sim-results-box');
    if (!box) return;

    const amt = parseMoneyInput(document.getElementById('sp-sim-amount')?.value);
    const rawMethod = document.getElementById('sp-sim-method')?.value || 'cash';
    const isCard = rawMethod.startsWith('card::');
    const cardId = isCard ? rawMethod.replace('card::', '') : '';
    const instGroup = document.getElementById('sp-sim-inst-group');
    if (instGroup) instGroup.classList.toggle('hidden', !isCard);

    const inst = isCard ? (parseInt(document.getElementById('sp-sim-installments')?.value, 10) || 1) : 1;
    const res = simulateSmartPurchase({
        amount: amt,
        installments: inst,
        paymentMethod: isCard ? 'credit_card' : 'cash',
        cardId
    });

    if (res.amount <= 0) {
        box.innerHTML = `
            <div class="sim-empty-state">
                <span class="sim-empty-icon">${renderIcon('sparkles', 18)}</span>
                <strong>Calcula el impacto real</strong>
                <small>Escribe el precio arriba para ver cuántas horas de trabajo te cuesta y cómo afecta tu caja.</small>
            </div>
        `;
        return;
    }

    let priorLowest = 0;
    if (typeof computeCashProjectionData === 'function') {
        const baseCash30 = computeCashProjectionData('30d');
        priorLowest = round2(baseCash30?.lowestBalance ?? 0);
    }

    let verdictTitle = res.verdictTitle;
    if (res.lowestAfter < 0 && priorLowest < 0) {
        if (Math.abs(res.lowestAfter - priorLowest) < 1) {
            verdictTitle = isCard
                ? 'Aviso: tu caja a 30 días ya venía en déficit (esta tarjeta no resta efectivo hoy)'
                : 'Aviso: tu caja proyectada a 30 días ya presentaba déficit previo';
        } else {
            verdictTitle = 'Alerta: tu caja a 30 días ya estaba en déficit y esta compra lo amplía';
        }
    }

    let recommendationHtml = '';
    let recommendedInst = null;
    if (isCard && inst === 1 && (res.safeAfter < 0 || res.lowestAfter < 0)) {
        const candidateTerms = [2, 3, 6, 12, 24, 36];
        const targetLowest = priorLowest >= 0 ? 0 : priorLowest;
        let bestFit = null;

        for (const cand of candidateTerms) {
            const candRes = simulateSmartPurchase({
                amount: amt,
                installments: cand,
                paymentMethod: 'credit_card',
                cardId
            });
            if (candRes.safeAfter >= 0 && candRes.lowestAfter >= targetLowest) {
                bestFit = { inst: cand, res: candRes };
                break;
            }
        }

        if (bestFit) {
            recommendedInst = bestFit.inst;
            const interestNote = bestFit.res.isZeroInterest
                ? 'Sin intereses (0%)'
                : `Total con intereses: <span class="privacy-sensitive">${formatMoney(bestFit.res.totalCost)}</span>`;

            recommendationHtml = `
                <div class="pe-callout is-good" style="flex-direction:column; gap:10px;">
                    <div style="font-size:0.75rem; line-height:1.42; color:var(--text-main);">
                        <strong style="display:block; color:var(--sem-income); margin-bottom:2px;">Alternativa recomendada: diferir a ${bestFit.inst} cuotas</strong>
                        <span style="color:var(--text-muted);">Cuota estimada: <b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(bestFit.res.monthlyQuota)}/mes</b> · ${interestNote}</span>
                    </div>
                    <button type="button" id="btn-sp-apply-rec" class="btn btn-secondary" style="width:100%; min-height:38px; padding:7px 12px; font-size:0.75rem; color:var(--sem-income);">
                        Simular a ${bestFit.inst} cuotas
                    </button>
                </div>
            `;
        } else {
            const reliefRes = simulateSmartPurchase({
                amount: amt,
                installments: 12,
                paymentMethod: 'credit_card',
                cardId
            });
            recommendedInst = 12;
            recommendationHtml = `
                <div class="pe-callout is-warn" style="flex-direction:column; gap:10px;">
                    <div style="font-size:0.7188rem; line-height:1.42; color:var(--text-muted);">
                        <strong style="color:var(--sem-alert); display:block; margin-bottom:2px;">Impacto alto frente a tu Libre Seguro actual</strong>
                        <span>Incluso diferido, supera tu margen libre del mes. A <b>12 cuotas</b> bajarías el golpe mensual de <span class="privacy-sensitive">${formatMoney(amt)}</span> a <b class="privacy-sensitive" style="color:var(--text-main);">${formatMoney(reliefRes.monthlyQuota)}/mes</b> (Total: <span class="privacy-sensitive">${formatMoney(reliefRes.totalCost)}</span>).</span>
                    </div>
                    <button type="button" id="btn-sp-apply-rec" class="btn btn-secondary" style="width:100%; min-height:38px; padding:7px 12px; font-size:0.75rem; color:var(--sem-alert);">
                        Ver simulación a 12 cuotas
                    </button>
                </div>
            `;
        }
    }

    const verdictTone = (res.verdict === 'good' || res.verdict === 'safe' || res.verdict === 'ok')
        ? 'is-good'
        : ((res.verdict === 'bad' || res.verdict === 'danger') ? 'is-danger' : 'is-warn');

    const lifeHtml = res.hasSalary
        ? `<strong style="display:block; font-size:0.9062rem; color:var(--accent-text, var(--accent)); white-space:nowrap;">${String(res.workHoursCost).replace('.', ',')} horas</strong><small style="display:block; font-size:0.6562rem; font-weight:600; color:var(--text-muted); margin-top:1px; white-space:nowrap;">${String(res.workDaysCost).replace('.', ',')} días laborales</small>`
        : `<small style="font-size:0.6875rem; font-weight:600; color:var(--text-muted);">Configura tu nómina en Perfil</small>`;

    const infoBtn = (targetId, label) => `
        <button type="button" class="sim-info-btn" aria-label="Explicación ${label}" data-sp-toggle="${targetId}">i</button>
    `;

    box.innerHTML = `
        <div class="pe-callout ${verdictTone}">
            <div style="min-width:0; flex:1;">
                <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:3px; line-height:1.32;">${verdictTitle}</strong>
                <small style="display:block; color:var(--text-muted); font-size:0.6875rem;">Evaluado con ${(window.escapeHtml || ((s) => String(s ?? '')))(res.methodLabel)}${res.installments > 1 ? ` a ${res.installments} cuotas` : ''}</small>
            </div>
        </div>

        <div class="sim-metric-list">
            <div class="sim-metric-item">
                <div class="sim-metric-row">
                    <span class="sim-metric-lbl">
                        <span>Costo en tiempo de vida</span>
                        ${infoBtn('sp-help-life', 'Costo en tiempo de vida')}
                    </span>
                    <div class="sim-metric-val">${lifeHtml}</div>
                </div>
                <div id="sp-help-life" class="sim-info-note hidden">
                    Divide el precio entre el valor real de tu hora laboral (calculado desde tu salario neto en Nómina) para mostrarte cuánto tiempo de trabajo te cuesta pagarlo.
                </div>
            </div>

            <div class="sim-metric-item">
                <div class="sim-metric-row">
                    <span class="sim-metric-lbl">
                        <span>Libre Seguro tras compra</span>
                        ${infoBtn('sp-help-safe', 'Libre Seguro tras compra')}
                    </span>
                    <strong class="sim-metric-val ${res.safeAfter >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoneyHtml(res.safeAfter)}</strong>
                </div>
                <div id="sp-help-safe" class="sim-info-note hidden">
                    Es el dinero que te sobra este mes tras cubrir gastos pendientes, presupuesto restante y cuotas de deudas. Si queda en negativo, comprometes dinero ya asignado.
                </div>
            </div>

            <div class="sim-metric-item">
                <div class="sim-metric-row">
                    <span class="sim-metric-lbl">
                        <span>Punto más bajo en caja (30d)</span>
                        ${infoBtn('sp-help-cash', 'Punto más bajo caja')}
                    </span>
                    <strong class="sim-metric-val ${res.lowestAfter >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoneyHtml(res.lowestAfter)}</strong>
                </div>
                <div id="sp-help-cash" class="sim-info-note hidden">
                    Proyecta día a día tu efectivo disponible durante los próximos 30 días cruzando fechas de pago de nómina, tarjetas y suscripciones.
                </div>
            </div>

            ${isCard && res.installments > 1 ? `
                <div class="sim-metric-item">
                    <div class="sim-metric-row">
                        <span class="sim-metric-lbl">Cuota mensual y total</span>
                        <div class="sim-metric-val">
                            <strong class="privacy-sensitive" style="display:block; color:var(--text-main); white-space:nowrap;">${formatMoneyHtml(res.monthlyQuota)}/mes</strong>
                            <small style="display:block; font-size:0.6875rem; font-weight:600; color:var(--text-muted); margin-top:1px; white-space:nowrap;">Total: <b class="${res.isZeroInterest ? 'positive' : 'negative'} privacy-sensitive">${formatMoney(res.totalCost)}</b></small>
                        </div>
                    </div>
                </div>
            ` : ''}
        </div>

        ${recommendationHtml}
    `;

    box.querySelectorAll('[data-sp-toggle]').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-sp-toggle');
            if (targetId) document.getElementById(targetId)?.classList.toggle('hidden');
        });
    });

    if (recommendedInst) {
        box.querySelector('#btn-sp-apply-rec')?.addEventListener('click', () => {
            const instSel = document.getElementById('sp-sim-installments');
            if (instSel) {
                instSel.value = String(recommendedInst);
                document.querySelectorAll('#sp-sim-inst-chips .sim-chip').forEach((b) => {
                    b.classList.toggle('active', b.getAttribute('data-sp-inst') === String(recommendedInst));
                });
                renderSmartPurchaseResults();
            }
        });
    }
};

const openCreateDebtWithPreset = ({ name = '', principal = 0, periods = 12, rate = 0, rateType = 'annual', monthlyQuota = 0 }) => {
    document.getElementById('credit-simulator-modal')?.classList.add('hidden');
    document.getElementById('credit-compare-modal')?.classList.add('hidden');
    if (attemptCloseModals()) {
        const debtsModal = document.getElementById('debts-modal');
        debtsModal?.classList.remove('hidden');
        let totalLoansDebt = 0;
        financeData.customAccounts.forEach(acc => {
            if (acc.category === 'debt' && currentBalances[acc.id] > 0) totalLoansDebt = round2(totalLoansDebt + currentBalances[acc.id]);
        });
        renderDebtsBreakdown(currentBalances, totalLoansDebt);

        const debtForm = document.getElementById('new-debt-form');
        const detailsWrap = debtForm?.closest('details');
        if (detailsWrap) detailsWrap.open = true;

        const debtTypeEl = document.getElementById('new-debt-type');
        if (debtTypeEl) {
            debtTypeEl.value = 'fixed';
            debtTypeEl.dispatchEvent(new Event('change'));
        }

        if (name && document.getElementById('new-debt-name')) document.getElementById('new-debt-name').value = name;
        if (document.getElementById('new-debt-original')) document.getElementById('new-debt-original').value = formatNumberInput(principal);
        if (document.getElementById('new-debt-current')) document.getElementById('new-debt-current').value = formatNumberInput(principal);
        if (document.getElementById('new-debt-total-quotes')) document.getElementById('new-debt-total-quotes').value = String(periods);
        if (document.getElementById('new-debt-paid-quotes')) document.getElementById('new-debt-paid-quotes').value = '0';
        if (document.getElementById('new-debt-rate')) document.getElementById('new-debt-rate').value = formatNumberInput(rate);
        if (document.getElementById('new-debt-rate-type')) document.getElementById('new-debt-rate-type').value = rateType;
        if (document.getElementById('new-debt-monthly-payment')) document.getElementById('new-debt-monthly-payment').value = formatNumberInput(monthlyQuota);
        setTimeout(() => document.getElementById('new-debt-name')?.focus(), 100);
    }
};

window.openCreditSimulatorModal = () => {
    let modalEl = document.getElementById('credit-simulator-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'credit-simulator-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    ${SIM_BACK_BTN_HTML}
                    <div class="sim-sheet-head-copy">
                        <h3>Simulador de Crédito</h3>
                        <small>Proyecta cuotas, intereses y valida tu capacidad real</small>
                    </div>
                    <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>

                <div id="csim-view-single" class="sim-sheet-body">
                    <details class="pe-ia-guide">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderIcon('help', 14)}
                                <span>¿Cómo funciona este simulador?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); display:flex; flex-direction:column; gap:8px; font-size:0.7188rem; color:var(--text-muted); line-height:1.45;">
                            <span>• <strong style="color:var(--text-main);">Cuota fija (Francés):</strong> al inicio pagas mayor proporción de intereses y conforme avanza el plazo abonas más a capital.</span>
                            <span>• <strong style="color:var(--text-main);">Conversión Colombia:</strong> si ingresas tasa Efectiva Anual (% E.A.), se convierte automáticamente a tasa mensual (% M.V.).</span>
                            <span>• <strong style="color:var(--text-main);">Validación real:</strong> cruza la cuota resultante contra tu capacidad de endeudamiento y tu flujo libre tras gastos fijos.</span>
                            <button type="button" id="btn-csim-load-example" class="btn btn-secondary" style="width:100%; min-height:38px; padding:7px 12px; font-size:0.75rem; margin-top:2px;">
                                Probar ejemplo ($ 10.000.000 a 24 meses)
                            </button>
                        </div>
                    </details>

                    <div class="sim-controls-block">
                        <div class="sim-preset-grid">
                            <button type="button" class="sim-chip" data-csim-preset="libre">Libre Inversión</button>
                            <button type="button" class="sim-chip" data-csim-preset="vehiculo">Vehículo</button>
                            <button type="button" class="sim-chip" data-csim-preset="vivienda">Vivienda</button>
                            <button type="button" class="sim-chip" data-csim-preset="max">Cupo máximo</button>
                        </div>

                        <div class="form-group">
                            <label for="csim-amount">Monto a solicitar ($)</label>
                            <input type="text" id="csim-amount" class="money-input sim-money-input" inputmode="decimal" placeholder="Ej. 10.000.000">
                        </div>

                        <div class="form-row" style="gap:10px;">
                            <div class="form-group">
                                <label for="csim-months">Plazo (meses)</label>
                                <input type="number" id="csim-months" min="1" max="360" placeholder="Ej. 24">
                            </div>
                            <div class="form-group">
                                <label>Modalidad tasa</label>
                                <div id="csim-rate-type-seg" class="segmented-control sim-rate-seg" role="radiogroup" aria-label="Modalidad tasa">
                                    <button type="button" class="segmented-btn active" data-csim-rt="annual">% E.A.</button>
                                    <button type="button" class="segmented-btn" data-csim-rt="monthly">% M.V.</button>
                                </div>
                                <select id="csim-rate-type" class="hidden" aria-hidden="true" tabindex="-1">
                                    <option value="annual" selected>% E.A.</option>
                                    <option value="monthly">% M.V.</option>
                                </select>
                            </div>
                        </div>

                        <div class="form-row" style="gap:10px;">
                            <div class="form-group">
                                <label for="csim-rate">Tasa de interés (%)</label>
                                <input type="text" id="csim-rate" inputmode="decimal" placeholder="Ej. 22">
                            </div>
                            <div class="form-group">
                                <label for="csim-insurance">Seguro mensual ($)</label>
                                <input type="text" id="csim-insurance" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>

                        <div class="form-group">
                            <label for="csim-extra">Abono extra mensual ($, opcional)</label>
                            <input type="text" id="csim-extra" class="money-input" inputmode="decimal" placeholder="Reduce plazo e intereses">
                        </div>
                    </div>

                    <div id="csim-results-box" style="display:flex; flex-direction:column; gap:12px;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        const syncCsimRateSeg = (val) => {
            const next = val === 'monthly' ? 'monthly' : 'annual';
            const sel = modalEl.querySelector('#csim-rate-type');
            if (sel) sel.value = next;
            modalEl.querySelectorAll('#csim-rate-type-seg [data-csim-rt]').forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-csim-rt') === next);
            });
        };
        modalEl._syncCsimRateSeg = syncCsimRateSeg;

        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.add('hidden'); });
        modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.querySelector('.sim-back-btn')?.addEventListener('click', (e) => { e.stopPropagation(); handleSimBack(modalEl); });

        modalEl.querySelector('#csim-rate-type-seg')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-csim-rt]');
            if (!btn) return;
            syncCsimRateSeg(btn.getAttribute('data-csim-rt'));
            renderCreditSimulatorResults();
        });

        ['#csim-amount', '#csim-months', '#csim-rate-type', '#csim-rate', '#csim-insurance', '#csim-extra'].forEach(sel => {
            const el = modalEl.querySelector(sel);
            el?.addEventListener('input', renderCreditSimulatorResults);
            el?.addEventListener('change', renderCreditSimulatorResults);
        });

        modalEl.querySelector('#btn-csim-load-example')?.addEventListener('click', (e) => {
            modalEl.querySelector('#csim-amount').value = formatNumberInput(10000000);
            modalEl.querySelector('#csim-months').value = '24';
            syncCsimRateSeg('annual');
            modalEl.querySelector('#csim-rate').value = '22';
            modalEl.querySelector('#csim-insurance').value = formatNumberInput(15000);
            modalEl.querySelector('#csim-extra').value = formatNumberInput(100000);
            e.target.closest('details')?.removeAttribute('open');
            renderCreditSimulatorResults();
        });

        modalEl.querySelectorAll('[data-csim-preset]').forEach(chip => {
            chip.addEventListener('click', () => {
                const preset = chip.getAttribute('data-csim-preset');
                const amtEl = modalEl.querySelector('#csim-amount');
                const monthsEl = modalEl.querySelector('#csim-months');
                const typeEl = modalEl.querySelector('#csim-rate-type');
                const rateEl = modalEl.querySelector('#csim-rate');

                modalEl.querySelectorAll('[data-csim-preset]').forEach((b) => {
                    b.classList.toggle('active', b === chip);
                });

                if (preset === 'libre') {
                    monthsEl.value = '24'; syncCsimRateSeg('annual'); rateEl.value = '22';
                } else if (preset === 'vehiculo') {
                    monthsEl.value = '48'; syncCsimRateSeg('annual'); rateEl.value = '16,5';
                } else if (preset === 'vivienda') {
                    monthsEl.value = '120'; syncCsimRateSeg('annual'); rateEl.value = '11,5';
                } else if (preset === 'max') {
                    if (!monthsEl.value) monthsEl.value = '24';
                    if (!rateEl.value) { syncCsimRateSeg('annual'); rateEl.value = '22'; }
                    const probe = simulateCreditLoan({
                        principal: 1000000,
                        periods: parseInt(monthsEl.value, 10) || 24,
                        rate: parseFloat((rateEl.value || '0').replace(',', '.')) || 0,
                        rateType: typeEl.value,
                        monthlyInsurance: parseMoneyInput(modalEl.querySelector('#csim-insurance')?.value)
                    });
                    if (probe.maxAffordablePrincipal > 0) {
                        amtEl.value = formatNumberInput(probe.maxAffordablePrincipal);
                    } else {
                        alert('Tu capacidad de endeudamiento actual no tiene cupo libre disponible para un nuevo crédito.');
                    }
                }
                renderCreditSimulatorResults();
                if (preset !== 'max' && !amtEl.value) amtEl.focus();
            });
        });
    }

    ['#csim-amount', '#csim-months', '#csim-rate', '#csim-insurance', '#csim-extra'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.value = '';
    });
    modalEl._syncCsimRateSeg?.('annual');
    modalEl.querySelectorAll('[data-csim-preset]').forEach((b) => b.classList.remove('active'));
    modalEl.querySelector('details')?.removeAttribute('open');
    const scrollBody = modalEl.querySelector('#csim-view-single');
    if (scrollBody) scrollBody.scrollTop = 0;

    rememberSimOrigin(modalEl);
    modalEl.classList.remove('hidden');
    try { renderCreditSimulatorResults(); } catch (err) { console.error('Error en Simulador de Crédito:', err); }
};

window.openCreditCompareModal = () => {
    let modalEl = document.getElementById('credit-compare-modal');
    if (!modalEl) {
        modalEl = document.createElement('div');
        modalEl.id = 'credit-compare-modal';
        modalEl.className = 'modal hidden';
        modalEl.setAttribute('role', 'dialog');
        modalEl.setAttribute('aria-modal', 'true');
        modalEl.innerHTML = `
            <div class="modal-content sim-modal-shell">
                <div class="sim-sheet-head">
                    ${SIM_BACK_BTN_HTML}
                    <div class="sim-sheet-head-copy">
                        <h3>Banco A vs. Banco B</h3>
                        <small>Compara ofertas y descubre cuál cuesta menos en total</small>
                    </div>
                    <button type="button" class="sim-close-x btn-close-modal" aria-label="Cerrar">✕</button>
                </div>

                <div id="csim-view-compare" class="sim-sheet-body">
                    <details class="pe-ia-guide">
                        <summary>
                            <span style="display:inline-flex; align-items:center; gap:6px;">
                                ${renderIcon('help', 14)}
                                <span>¿Qué compara esta herramienta?</span>
                            </span>
                            <span style="color:var(--text-muted);">▾</span>
                        </summary>
                        <div style="margin-top:9px; padding-top:9px; border-top:1px solid var(--border-color); font-size:0.7188rem; color:var(--text-muted); line-height:1.45; display:flex; flex-direction:column; gap:7px;">
                            <span>• A veces un banco ofrece una tasa más baja pero cobra un <b style="color:var(--text-main);">seguro costoso</b> o un <b style="color:var(--text-main);">estudio inicial</b> que encarece el préstamo.</span>
                            <span>• Aquí sumamos <b style="color:var(--text-main);">capital + intereses + seguros + comisiones</b> para revelarte el costo real de cada oferta.</span>
                            <button type="button" id="btn-ccmp-load-example" class="btn btn-secondary" style="width:100%; min-height:38px; padding:7px 12px; font-size:0.75rem; margin-top:2px;">
                                Probar ejemplo comparativo ($ 15.000.000)
                            </button>
                        </div>
                    </details>

                    <div class="sim-controls-block">
                        <div class="form-group">
                            <label for="ccmp-amount">Monto del crédito a cotizar ($)</label>
                            <input type="text" id="ccmp-amount" class="money-input sim-money-input" inputmode="decimal" placeholder="Ej. 15.000.000">
                        </div>

                        <div id="ccmp-offer-tabs" class="segmented-control" role="tablist" aria-label="Elegir entidad para editar">
                            <button type="button" class="segmented-btn active" role="tab" data-ccmp-tab="a" aria-selected="true">Entidad A</button>
                            <button type="button" class="segmented-btn" role="tab" data-ccmp-tab="b" aria-selected="false">Entidad B</button>
                        </div>

                        <div id="ccmp-pane-a" class="sim-offer-pane">
                            <div class="form-group">
                                <label for="ccmp-a-name">Nombre entidad A</label>
                                <input type="text" id="ccmp-a-name" placeholder="Banco A" style="font-weight:700;">
                            </div>
                            <div class="form-row" style="gap:10px;">
                                <div class="form-group">
                                    <label for="ccmp-a-months">Plazo (meses)</label>
                                    <input type="number" id="ccmp-a-months" min="1" max="360" placeholder="Ej. 24">
                                </div>
                                <div class="form-group">
                                    <label>Modalidad</label>
                                    <div id="ccmp-a-rate-seg" class="segmented-control sim-rate-seg" role="radiogroup">
                                        <button type="button" class="segmented-btn active" data-ccmp-rt="a:annual">% E.A.</button>
                                        <button type="button" class="segmented-btn" data-ccmp-rt="a:monthly">% M.V.</button>
                                    </div>
                                    <select id="ccmp-a-rate-type" class="hidden" aria-hidden="true" tabindex="-1">
                                        <option value="annual" selected>% E.A.</option>
                                        <option value="monthly">% M.V.</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-row" style="gap:10px;">
                                <div class="form-group">
                                    <label for="ccmp-a-rate">Tasa (%)</label>
                                    <input type="text" id="ccmp-a-rate" inputmode="decimal" placeholder="Ej. 19,5">
                                </div>
                                <div class="form-group">
                                    <label for="ccmp-a-ins">Seguro/mes ($)</label>
                                    <input type="text" id="ccmp-a-ins" class="money-input" inputmode="decimal" placeholder="0,00">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="ccmp-a-fee">Estudio / Comisión inicial ($, opcional)</label>
                                <input type="text" id="ccmp-a-fee" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>

                        <div id="ccmp-pane-b" class="sim-offer-pane hidden">
                            <div class="form-group">
                                <label for="ccmp-b-name">Nombre entidad B</label>
                                <input type="text" id="ccmp-b-name" placeholder="Banco B" style="font-weight:700;">
                            </div>
                            <div class="form-row" style="gap:10px;">
                                <div class="form-group">
                                    <label for="ccmp-b-months">Plazo (meses)</label>
                                    <input type="number" id="ccmp-b-months" min="1" max="360" placeholder="Ej. 36">
                                </div>
                                <div class="form-group">
                                    <label>Modalidad</label>
                                    <div id="ccmp-b-rate-seg" class="segmented-control sim-rate-seg" role="radiogroup">
                                        <button type="button" class="segmented-btn active" data-ccmp-rt="b:annual">% E.A.</button>
                                        <button type="button" class="segmented-btn" data-ccmp-rt="b:monthly">% M.V.</button>
                                    </div>
                                    <select id="ccmp-b-rate-type" class="hidden" aria-hidden="true" tabindex="-1">
                                        <option value="annual" selected>% E.A.</option>
                                        <option value="monthly">% M.V.</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-row" style="gap:10px;">
                                <div class="form-group">
                                    <label for="ccmp-b-rate">Tasa (%)</label>
                                    <input type="text" id="ccmp-b-rate" inputmode="decimal" placeholder="Ej. 22,5">
                                </div>
                                <div class="form-group">
                                    <label for="ccmp-b-ins">Seguro/mes ($)</label>
                                    <input type="text" id="ccmp-b-ins" class="money-input" inputmode="decimal" placeholder="0,00">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="ccmp-b-fee">Estudio / Comisión inicial ($, opcional)</label>
                                <input type="text" id="ccmp-b-fee" class="money-input" inputmode="decimal" placeholder="0,00">
                            </div>
                        </div>
                    </div>

                    <div id="ccmp-results-box" style="display:flex; flex-direction:column; gap:12px;"></div>
                </div>
            </div>
        `;
        document.body.appendChild(modalEl);

        const setOfferTab = (key) => {
            const target = key === 'b' ? 'b' : 'a';
            modalEl.querySelector('#ccmp-pane-a')?.classList.toggle('hidden', target !== 'a');
            modalEl.querySelector('#ccmp-pane-b')?.classList.toggle('hidden', target !== 'b');
            modalEl.querySelectorAll('#ccmp-offer-tabs [data-ccmp-tab]').forEach((b) => {
                const act = b.getAttribute('data-ccmp-tab') === target;
                b.classList.toggle('active', act);
                b.setAttribute('aria-selected', act ? 'true' : 'false');
            });
        };

        const syncCompareRateSeg = (side, val) => {
            const next = val === 'monthly' ? 'monthly' : 'annual';
            const sel = modalEl.querySelector(`#ccmp-${side}-rate-type`);
            if (sel) sel.value = next;
            modalEl.querySelectorAll(`#ccmp-${side}-rate-seg [data-ccmp-rt]`).forEach((b) => {
                b.classList.toggle('active', b.getAttribute('data-ccmp-rt') === `${side}:${next}`);
            });
        };

        const syncCompareTabLabels = () => {
            const aLbl = (modalEl.querySelector('#ccmp-a-name')?.value || '').trim() || 'Entidad A';
            const bLbl = (modalEl.querySelector('#ccmp-b-name')?.value || '').trim() || 'Entidad B';
            const aReady = Boolean((modalEl.querySelector('#ccmp-a-months')?.value || '').trim() || (modalEl.querySelector('#ccmp-a-rate')?.value || '').trim());
            const bReady = Boolean((modalEl.querySelector('#ccmp-b-months')?.value || '').trim() || (modalEl.querySelector('#ccmp-b-rate')?.value || '').trim());
            const tabA = modalEl.querySelector('[data-ccmp-tab="a"]');
            const tabB = modalEl.querySelector('[data-ccmp-tab="b"]');
            if (tabA) tabA.textContent = aReady ? `${aLbl} ✓` : aLbl;
            if (tabB) tabB.textContent = bReady ? `${bLbl} ✓` : bLbl;
        };

        modalEl._setOfferTab = setOfferTab;
        modalEl._syncCompareRateSeg = syncCompareRateSeg;
        modalEl._syncCompareTabLabels = syncCompareTabLabels;

        modalEl.addEventListener('click', (e) => { if (e.target === modalEl) modalEl.classList.add('hidden'); });
        modalEl.querySelector('.btn-close-modal')?.addEventListener('click', () => modalEl.classList.add('hidden'));
        modalEl.querySelector('.sim-back-btn')?.addEventListener('click', (e) => { e.stopPropagation(); handleSimBack(modalEl); });

        modalEl.querySelector('#ccmp-offer-tabs')?.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-ccmp-tab]');
            if (btn) setOfferTab(btn.getAttribute('data-ccmp-tab'));
        });

        ['a', 'b'].forEach((side) => {
            modalEl.querySelector(`#ccmp-${side}-rate-seg`)?.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-ccmp-rt]');
                if (!btn) return;
                const [, val] = String(btn.getAttribute('data-ccmp-rt') || '').split(':');
                syncCompareRateSeg(side, val);
                renderCreditCompareResults();
            });
        });

        ['#ccmp-amount', '#ccmp-a-name', '#ccmp-a-months', '#ccmp-a-rate-type', '#ccmp-a-rate', '#ccmp-a-ins', '#ccmp-a-fee', '#ccmp-b-name', '#ccmp-b-months', '#ccmp-b-rate-type', '#ccmp-b-rate', '#ccmp-b-ins', '#ccmp-b-fee'].forEach(sel => {
            const el = modalEl.querySelector(sel);
            const onUpd = () => { syncCompareTabLabels(); renderCreditCompareResults(); };
            el?.addEventListener('input', onUpd);
            el?.addEventListener('change', onUpd);
        });

        modalEl.querySelector('#btn-ccmp-load-example')?.addEventListener('click', (e) => {
            modalEl.querySelector('#ccmp-amount').value = formatNumberInput(15000000);
            modalEl.querySelector('#ccmp-a-name').value = 'Banco A';
            modalEl.querySelector('#ccmp-a-months').value = '24';
            syncCompareRateSeg('a', 'annual');
            modalEl.querySelector('#ccmp-a-rate').value = '19,5';
            modalEl.querySelector('#ccmp-a-ins').value = formatNumberInput(28000);
            modalEl.querySelector('#ccmp-a-fee').value = formatNumberInput(180000);

            modalEl.querySelector('#ccmp-b-name').value = 'Banco B';
            modalEl.querySelector('#ccmp-b-months').value = '24';
            syncCompareRateSeg('b', 'annual');
            modalEl.querySelector('#ccmp-b-rate').value = '21,2';
            modalEl.querySelector('#ccmp-b-ins').value = '0';
            modalEl.querySelector('#ccmp-b-fee').value = '0';

            e.target.closest('details')?.removeAttribute('open');
            syncCompareTabLabels();
            renderCreditCompareResults();
        });
    }

    ['#ccmp-amount', '#ccmp-a-name', '#ccmp-a-months', '#ccmp-a-rate', '#ccmp-a-ins', '#ccmp-a-fee', '#ccmp-b-name', '#ccmp-b-months', '#ccmp-b-rate', '#ccmp-b-ins', '#ccmp-b-fee'].forEach(sel => {
        const el = modalEl.querySelector(sel);
        if (el) el.value = '';
    });
    modalEl._syncCompareRateSeg?.('a', 'annual');
    modalEl._syncCompareRateSeg?.('b', 'annual');
    modalEl._setOfferTab?.('a');
    modalEl._syncCompareTabLabels?.();
    modalEl.querySelector('details')?.removeAttribute('open');
    const scrollBody = modalEl.querySelector('#csim-view-compare');
    if (scrollBody) scrollBody.scrollTop = 0;

    rememberSimOrigin(modalEl);
    modalEl.classList.remove('hidden');
    try { renderCreditCompareResults(); } catch (err) { console.error('Error en Comparador de Crédito:', err); }
};

const renderCreditSimulatorResults = () => {
    const box = document.getElementById('csim-results-box');
    if (!box) return;

    if (typeof simulateCreditLoan !== 'function') {
        box.innerHTML = `<div class="pe-callout is-warn">Falta actualizar <b>core.js</b> con <code>simulateCreditLoan</code>.</div>`;
        return;
    }

    const principal = parseMoneyInput(document.getElementById('csim-amount')?.value);
    const periods = parseInt(document.getElementById('csim-months')?.value, 10) || 12;
    const rateType = document.getElementById('csim-rate-type')?.value || 'annual';
    const rate = parseFloat((document.getElementById('csim-rate')?.value || '0').replace(',', '.')) || 0;
    const monthlyInsurance = parseMoneyInput(document.getElementById('csim-insurance')?.value);
    const extraMonthly = parseMoneyInput(document.getElementById('csim-extra')?.value);

    const res = simulateCreditLoan({ principal, periods, rate, rateType, monthlyInsurance, extraMonthly });

    if (res.principal <= 0) {
        box.innerHTML = `
            <div class="sim-empty-state">
                <span class="sim-empty-icon">${renderIcon('scale', 18)}</span>
                <strong>Tu simulación aparecerá aquí</strong>
                <small>Ingresa monto, plazo y tasa —o elige un escenario arriba— para proyectar tu cuota y validar capacidad.</small>
            </div>
        `;
        return;
    }

    const viabilityTone = (res.viability === 'good' || res.viability === 'safe' || res.viability === 'ok')
        ? 'is-good'
        : ((res.viability === 'bad' || res.viability === 'danger') ? 'is-danger' : 'is-warn');

    const extraBannerHtml = res.savedMonths > 0 ? `
        <div class="pe-callout is-good">
            <div>
                <strong style="display:block; color:var(--sem-income); margin-bottom:2px;">Con abono extra de ${formatMoney(res.extraMonthly)}/mes</strong>
                <span>Terminas <b>${res.savedMonths} ${res.savedMonths === 1 ? 'mes' : 'meses'} antes</b> (en ${res.accelMonths}m) y ahorras <b class="positive privacy-sensitive">${formatMoney(res.savedInterest)}</b> en intereses.</span>
            </div>
        </div>
    ` : '';

    const hasIns = round2(res.monthlyInsurance || 0) > 0;
const simBaseDate = new Date();
const rowsHtml = res.schedule.map((r) => {
    const dt = new Date(simBaseDate.getFullYear(), simBaseDate.getMonth() + r.period, 1);
    const mShort = `${getShortMonthLabel(dt)} ${String(dt.getFullYear()).slice(-2)}`;
    const totalPay = round2(r.payment + (res.monthlyInsurance || 0));
    const intPlusIns = round2(r.interest + (res.monthlyInsurance || 0));
    return `
        <article class="lumen-amort-card">
            <div class="lumen-amort-top">
                <div class="lumen-amort-left">
                    <span class="lumen-amort-pill">${mShort}</span>
                    <strong class="lumen-amort-title">Cuota ${r.period} de ${res.periods}</strong>
                </div>
                <div class="lumen-amort-pay">
                    <small>Pago Tot.</small>
                    <strong class="privacy-sensitive">${formatMoneyHtml(totalPay)}</strong>
                </div>
            </div>
            <div class="lumen-amort-grid">
                <div class="lumen-amort-cell">
                    <small>Capital</small>
                    <strong class="positive privacy-sensitive">${formatMoneyHtml(r.principal)}</strong>
                </div>
                <div class="lumen-amort-cell is-center">
                    <small>${hasIns ? 'Int. + Seg.' : 'Interés'}</small>
                    <strong class="negative privacy-sensitive">${formatMoneyHtml(intPlusIns)}</strong>
                </div>
                <div class="lumen-amort-cell is-right">
                    <small>Saldo</small>
                    <strong class="is-accent privacy-sensitive">${formatMoneyHtml(r.balance)}</strong>
                </div>
            </div>
        </article>
    `;
}).join('');

    box.innerHTML = `
        <section class="lumen-hero-card" style="margin:0; padding:15px 16px;" aria-label="Cuota mensual estimada">
            <div class="hero-kicker-row">
                <span class="hero-kicker" style="margin:0;">Cuota mensual estimada</span>
                <span class="hero-status-pill">${String(res.effectiveMonthlyRatePct).replace('.', ',')}% M.V. · ${String(res.effectiveAnnualRatePct).replace('.', ',')}% E.A.</span>
            </div>
            <div class="hero-amount privacy-sensitive" style="font-size:1.5rem; margin-top:4px; color:var(--hero-ink);">
                ${formatMoneyHtml(res.totalMonthlyQuota)}<span style="font-size:0.7812rem; font-weight:600; opacity:0.78;"> / mes</span>
            </div>
            <div class="sim-hero-bar">
                <div class="sim-hero-bar-cap" style="width:${res.principalPct}%;"></div>
                <div class="sim-hero-bar-int" style="width:${res.extraCostPct}%;"></div>
            </div>
            <div class="sim-hero-legend">
                <span><i class="sim-legend-dot" style="background:var(--hero-accent, #00C49F);"></i>Capital ${res.principalPct}%</span>
                <span><i class="sim-legend-dot" style="background:var(--sem-danger);"></i>Intereses y seguros ${res.extraCostPct}%</span>
            </div>
        </section>

        <div class="pe-callout ${viabilityTone}">
            <div style="min-width:0; flex:1;">
                <strong style="display:block; font-size:0.8125rem; color:var(--text-main); margin-bottom:2px;">${res.viabilityTitle}</strong>
                ${res.cap.baseIncome > 0 ? `
                    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:4px 10px; font-size:0.6875rem; color:var(--text-muted); margin-top:4px;">
                        <span>Endeudamiento: <b style="color:var(--text-main);">${String(res.cap.usedPct).replace('.', ',')}% → ${String(res.newDebtBurdenPct).replace('.', ',')}%</b></span>
                        <span>Flujo libre: <b class="${res.remainingFreeCashFlow >= 0 ? 'positive' : 'negative'} privacy-sensitive">${formatMoney(res.remainingFreeCashFlow)}</b></span>
                    </div>
                ` : ''}
            </div>
        </div>

        ${extraBannerHtml}

        <div class="sim-metric-list">
            <div class="sim-metric-item">
                <div class="sim-metric-row">
                    <span class="sim-metric-lbl">Monto solicitado</span>
                    <strong class="sim-metric-val privacy-sensitive">${formatMoneyHtml(res.principal)}</strong>
                </div>
            </div>
            <div class="sim-metric-item">
                <div class="sim-metric-row">
                    <span class="sim-metric-lbl">Intereses + Seguros</span>
                    <strong class="sim-metric-val negative privacy-sensitive">${formatMoneyHtml(round2(res.totalInterest + res.totalInsurance))}</strong>
                </div>
            </div>
            <div class="sim-metric-item">
                <div class="sim-metric-row">
                    <span class="sim-metric-lbl" style="color:var(--text-main); font-weight:800;">Total a pagar</span>
                    <strong class="sim-metric-val privacy-sensitive" style="font-size:0.9375rem;">${formatMoneyHtml(res.totalCost)}</strong>
                </div>
            </div>
        </div>

        <button type="button" id="btn-csim-create-debt" class="btn btn-primary" style="width:100%;">
            + Crear este préstamo en mis Deudas
        </button>

        <details class="pe-accordion">
            <summary class="pe-accordion-sum">
                <span class="pe-section-label">Plan de amortización (${res.periods} cuotas)</span>
                <span class="pe-accordion-chev" aria-hidden="true">▾</span>
            </summary>
            <div class="pe-accordion-body" style="padding:10px;">
                <div class="lumen-amort-list">${rowsHtml}</div>
            </div>
        </details>
        `;

    box.querySelector('#btn-csim-create-debt')?.addEventListener('click', () => {
        openCreateDebtWithPreset({
            principal: res.principal,
            periods: res.periods,
            rate: res.rate,
            rateType: res.rateType,
            monthlyQuota: res.totalMonthlyQuota
        });
    });
};

const renderCreditCompareResults = () => {
    const box = document.getElementById('ccmp-results-box');
    if (!box) return;

    if (typeof compareCreditOffers !== 'function') {
        box.innerHTML = `<div class="pe-callout is-warn">Falta actualizar <b>core.js</b> con <code>compareCreditOffers</code>.</div>`;
        return;
    }

    const principal = parseMoneyInput(document.getElementById('ccmp-amount')?.value);
    const aMonthsRaw = (document.getElementById('ccmp-a-months')?.value || '').trim();
    const bMonthsRaw = (document.getElementById('ccmp-b-months')?.value || '').trim();
    const aRateRaw = (document.getElementById('ccmp-a-rate')?.value || '').trim();
    const bRateRaw = (document.getElementById('ccmp-b-rate')?.value || '').trim();
    const aIns = parseMoneyInput(document.getElementById('ccmp-a-ins')?.value);
    const bIns = parseMoneyInput(document.getElementById('ccmp-b-ins')?.value);
    const aFee = parseMoneyInput(document.getElementById('ccmp-a-fee')?.value);
    const bFee = parseMoneyInput(document.getElementById('ccmp-b-fee')?.value);

    const hasAnyOfferData = !!(aMonthsRaw || bMonthsRaw || aRateRaw || bRateRaw || aIns > 0 || bIns > 0 || aFee > 0 || bFee > 0);

    const emptyHtml = `
        <div class="sim-empty-state">
            <span class="sim-empty-icon">${renderIcon('scale', 18)}</span>
            <strong>Comparativa lista para calcular</strong>
            <small>Ingresa el monto y completa las condiciones en <b>Entidad A</b> y <b>Entidad B</b> para descubrir cuál sale más económica.</small>
        </div>
    `;

    if (principal <= 0 || !hasAnyOfferData) {
        box.innerHTML = emptyHtml;
        return;
    }

    const cmp = compareCreditOffers({
        principal,
        offerA: {
            name: document.getElementById('ccmp-a-name')?.value,
            periods: aMonthsRaw,
            rateType: document.getElementById('ccmp-a-rate-type')?.value,
            rate: (aRateRaw || '0').replace(',', '.'),
            monthlyInsurance: aIns,
            upfrontFee: aFee
        },
        offerB: {
            name: document.getElementById('ccmp-b-name')?.value,
            periods: bMonthsRaw,
            rateType: document.getElementById('ccmp-b-rate-type')?.value,
            rate: (bRateRaw || '0').replace(',', '.'),
            monthlyInsurance: bIns,
            upfrontFee: bFee
        }
    });

    if (!cmp.valid) {
        box.innerHTML = emptyHtml;
        return;
    }

    const escCmp = window.escapeHtml || ((s) => String(s ?? ''));
    const { resA, resB, winner, totalSavings, monthlyDiff, higherQuotaWarning } = cmp;
    const winOffer = winner === 'B' ? resB : resA;
    const safeWinName = escCmp(winOffer.name);

    let bannerTitle = 'Ambas ofertas cuestan exactamente lo mismo';
    let bannerSub = `Costo total: ${formatMoney(resA.totalCost)} en ambas opciones.`;
    if (winner === 'A' || winner === 'B') {
        bannerTitle = `Conviene más ${safeWinName}`;
        bannerSub = `Ahorras ${formatMoney(totalSavings)} en el costo total real del crédito.`;
    }

    const quotaNoteHtml = higherQuotaWarning ? `
        <div style="margin-top:5px; font-size:0.6875rem; color:var(--sem-alert); font-weight:600;">
            Nota: ${safeWinName} cuesta menos en total, pero su cuota mensual es ${formatMoney(monthlyDiff)} más alta por el plazo.
        </div>
    ` : '';

    const extrasA = round2(resA.totalInsurance + resA.upfrontFee);
    const extrasB = round2(resB.totalInsurance + resB.upfrontFee);

    box.innerHTML = `
        <div class="pe-callout ${winner === 'tie' ? '' : 'is-good'}">
            <div style="min-width:0; flex:1;">
                <strong style="display:block; font-size:0.8438rem; color:var(--text-main); margin-bottom:2px;">${bannerTitle}</strong>
                <span style="font-size:0.7188rem; color:var(--text-muted);">${bannerSub}</span>
                ${quotaNoteHtml}
            </div>
        </div>

        <div class="pe-ia-card" style="margin-bottom:0;">
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-bottom:8px; border-bottom:1px solid var(--border-color); font-size:0.7188rem; font-weight:800;">
                <span style="color:var(--accent-text, var(--accent)); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escCmp(resA.name)}</span>
                <span style="text-align:right; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escCmp(resB.name)}</span>
            </div>

            <div class="pe-ia-row" style="display:block;">
                <div style="font-size:0.6562rem; color:var(--text-muted); font-weight:600; margin-bottom:3px;">Cuota mensual</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.8125rem; font-variant-numeric:tabular-nums;">
                    <strong class="privacy-sensitive" style="white-space:nowrap; color:${resA.monthlyQuota <= resB.monthlyQuota ? 'var(--sem-income)' : 'var(--text-main)'};">${formatCompact(resA.monthlyQuota)}</strong>
                    <strong class="privacy-sensitive" style="text-align:right; white-space:nowrap; color:${resB.monthlyQuota <= resA.monthlyQuota ? 'var(--sem-income)' : 'var(--text-main)'};">${formatCompact(resB.monthlyQuota)}</strong>
                </div>
            </div>

            <div class="pe-ia-row" style="display:block;">
                <div style="font-size:0.6562rem; color:var(--text-muted); font-weight:600; margin-bottom:3px;">Tasa efectiva (% E.A.)</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.7812rem; font-variant-numeric:tabular-nums;">
                    <span style="white-space:nowrap; color:var(--text-main); font-weight:700;">${String(resA.effectiveAnnualRatePct).replace('.', ',')}%</span>
                    <span style="text-align:right; white-space:nowrap; color:var(--text-main); font-weight:700;">${String(resB.effectiveAnnualRatePct).replace('.', ',')}%</span>
                </div>
            </div>

            <div class="pe-ia-row" style="display:block;">
                <div style="font-size:0.6562rem; color:var(--text-muted); font-weight:600; margin-bottom:3px;">Total intereses</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.7812rem; font-variant-numeric:tabular-nums;">
                    <span class="negative privacy-sensitive" style="white-space:nowrap; font-weight:700;">${formatCompact(resA.totalInterest)}</span>
                    <span class="negative privacy-sensitive" style="text-align:right; white-space:nowrap; font-weight:700;">${formatCompact(resB.totalInterest)}</span>
                </div>
            </div>

            <div class="pe-ia-row" style="display:block;">
                <div style="font-size:0.6562rem; color:var(--text-muted); font-weight:600; margin-bottom:3px;">Seguros y comisiones</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.7812rem; font-variant-numeric:tabular-nums;">
                    <span class="privacy-sensitive" style="white-space:nowrap; color:var(--text-main); font-weight:600;">${formatCompact(extrasA)}</span>
                    <span class="privacy-sensitive" style="text-align:right; white-space:nowrap; color:var(--text-main); font-weight:600;">${formatCompact(extrasB)}</span>
                </div>
            </div>

            <div class="pe-ia-row is-total" style="display:block;">
                <div style="font-size:0.6875rem; color:var(--text-main); font-weight:800; margin-bottom:3px;">Costo total real</div>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; font-size:0.875rem; font-weight:800; font-variant-numeric:tabular-nums;">
                    <span class="privacy-sensitive" style="white-space:nowrap; color:${winner === 'A' ? 'var(--sem-income)' : 'var(--text-main)'};">${formatCompact(resA.totalCost)}</span>
                    <span class="privacy-sensitive" style="text-align:right; white-space:nowrap; color:${winner === 'B' ? 'var(--sem-income)' : 'var(--text-main)'};">${formatCompact(resB.totalCost)}</span>
                </div>
            </div>
        </div>

        <button type="button" id="btn-ccmp-adopt-winner" class="btn btn-primary" style="width:100%;">
            + Crear préstamo con ${safeWinName}
        </button>
    `;

    box.querySelector('#btn-ccmp-adopt-winner')?.addEventListener('click', () => {
        openCreateDebtWithPreset({
            name: winOffer.name,
            principal: cmp.principal,
            periods: winOffer.periods,
            rate: winOffer.rate,
            rateType: winOffer.rateType,
            monthlyQuota: winOffer.monthlyQuota
        });
    });
};



globalThis.LumenViewSimuladores = Object.freeze({
    printReceivablesPdf: window.printReceivablesPdf,
    openReceivablesPdfPickerModal: window.openReceivablesPdfPickerModal,
    generateExecutivePdfReport: window.generateExecutivePdfReport,
    openCashProjectionModal: window.openCashProjectionModal,
    setupSmartAdvisorsDrawer,
    openCardAdvisorModal: window.openCardAdvisorModal,
    openSmartPurchaseModal: window.openSmartPurchaseModal,
    openCreditSimulatorModal: window.openCreditSimulatorModal,
    openCreditCompareModal: window.openCreditCompareModal,
    openPortfolioBuyoutModal: window.openPortfolioBuyoutModal,
    exportAccountantDianPackageCsv: window.exportAccountantDianPackageCsv,
    decryptAccountantLumenCsvFile: window.decryptAccountantLumenCsvFile
});